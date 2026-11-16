const express = require('express');
const crypto = require('crypto');
const { protect } = require('../middleware/auth');
const financialLimiter = require('../middleware/financialLimiter');
const { PaymentConfirmation, ScoreTransaction, BonusSettings, Referral } = require('../models/index');
const User = require('../models/User');
const { notifyUser } = require('../config/notifications');
const { createCheckoutSession, verifyWebhookSignature, diagnoseWebhookSignatureFailure, getCloverCredentials } = require('../config/clover');
const router = express.Router();

// Sane product-level bounds on a single card deposit -- independent of
// Clover's own platform ceiling ($999,999.99 per their docs). Easy to tune;
// not something Clover requires, just what makes sense for this site.
const MIN_DEPOSIT_USD = 1; // TEMP: lowered from 5 for live testing small payments -- revert before going live for real
const MAX_DEPOSIT_USD = 2000;

// firstName/lastName are optional on User (only `name` is required), so
// plenty of accounts -- especially older ones, or anyone who signed up via
// Google OAuth before these fields existed -- have `name` set but not the
// split fields. Falling back to just dumping the whole name into firstName
// left lastName blank for those users; splitting on the first space instead
// reliably sends both fields to Clover whenever we have anything at all.
function splitCustomerName(user) {
  if (user.firstName || user.lastName) {
    return { firstName: user.firstName || undefined, lastName: user.lastName || undefined };
  }
  const full = (user.name || '').trim();
  if (!full) return { firstName: undefined, lastName: undefined };
  const spaceIdx = full.indexOf(' ');
  if (spaceIdx === -1) return { firstName: full, lastName: undefined };
  return { firstName: full.slice(0, spaceIdx), lastName: full.slice(spaceIdx + 1).trim() || undefined };
}

// Create a Hosted Checkout session for a card deposit. Records a 'pending'
// PaymentConfirmation BEFORE redirecting the customer anywhere, keyed by
// Clover's checkoutSessionId -- that's the only thing the webhook will hand
// back to us later, so without this row created up front the webhook would
// have no way to know which user/amount it belongs to.
const CLOVER_DEPOSIT_METHODS = ['card', 'google_pay', 'apple_pay'];

router.post('/checkout-session', protect, financialLimiter, async (req, res) => {
  try {
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount < MIN_DEPOSIT_USD || amount > MAX_DEPOSIT_USD) {
      return res.status(400).json({
        success: false,
        message: `Deposit amount must be between $${MIN_DEPOSIT_USD} and $${MAX_DEPOSIT_USD}.`
      });
    }
    // Which button the player actually clicked (Card/Google Pay/Apple Pay) --
    // purely a label for transaction history, doesn't change the Clover
    // request at all (there's no API parameter to force a specific payment
    // method; Clover's own hosted page decides what to show). Falls back to
    // 'card' for any unrecognized/missing value rather than rejecting the
    // request outright over a cosmetic field.
    const method = CLOVER_DEPOSIT_METHODS.includes(req.body.method) ? req.body.method : 'card';

    const ticketId = `TRX-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
    const amountCents = Math.round(amount * 100);

    const frontendUrl = (process.env.FRONTEND_URL || '').split(',')[0].trim();
    // Clover rejects non-HTTPS redirect URLs outright ("must be valid and
    // https only if defined"), which plain http://localhost:5173 in local
    // dev always fails -- so redirectUrls is only sent once FRONTEND_URL is
    // actually https (i.e. once deployed), and simply omitted otherwise
    // (Clover then just has no post-payment redirect for that session,
    // which is fine for dev/testing since the webhook is the real signal
    // anyway). Clover substitutes these literal {PLACEHOLDER} tokens itself
    // on redirect -- see "redirecting-customers" docs. Note: if redirect
    // URLs are also configured on the Clover Merchant Dashboard, those take
    // precedence over what we send here.
    const redirectUrls = frontendUrl.startsWith('https://') ? {
      success: `${frontendUrl}/wallet?clover_result=success&session_id={CHECKOUT_SESSION_ID}`,
      failure: `${frontendUrl}/wallet?clover_result=failure&error_code={ERROR_CODE}`
    } : undefined;

    const session = await createCheckoutSession({
      amountCents,
      customer: {
        email: req.user.email,
        ...splitCustomerName(req.user)
      },
      redirectUrls
    });

    await PaymentConfirmation.create({
      userId: req.user._id,
      ticketId,
      amount,
      method,
      status: 'pending',
      priority: amount >= 1000 ? 'urgent' : 'standard',
      kycVerified: true,
      cloverCheckoutSessionId: session.checkoutSessionId
    });

    res.status(201).json({
      success: true,
      data: {
        href: session.href,
        ticketId,
        checkoutSessionId: session.checkoutSessionId,
        expirationTime: session.expirationTime
      }
    });
  } catch (error) {
    console.error('[CLOVER CHECKOUT SESSION ERROR]', error.response?.data || error.message);
    res.status(500).json({ success: false, message: 'Could not start card payment. Please try again or use another method.' });
  }
});

// Lets the frontend resume the "waiting for payment" UI after a page
// refresh or revisit, instead of relying on in-memory state that a reload
// would wipe out. Only returns a session if it hasn't expired (Clover
// sessions live 15 minutes; a little slack is kept here for clock drift/
// webhook lag rather than matching that exactly).
router.get('/pending-session', protect, async (req, res) => {
  try {
    const cutoff = new Date(Date.now() - 20 * 60 * 1000);
    const pending = await PaymentConfirmation.findOne({
      userId: req.user._id,
      method: { $in: ['clover', ...CLOVER_DEPOSIT_METHODS] },
      status: 'pending',
      createdAt: { $gte: cutoff }
    }).sort({ createdAt: -1 }).lean();

    res.json({ success: true, data: pending || null });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// Clover's docs never say whether clicking "Generate" on the dashboard's
// webhook form does a live reachability check against the URL before
// accepting it. If it does and that check is a plain GET (common for this
// kind of "is this endpoint even up" probe), the POST-only route below
// would 404 it and could silently block the URL from ever being saved --
// cheap to rule that failure mode out entirely with a no-op 200 here, since
// it reveals nothing sensitive either way.
router.get('/webhook', (req, res) => {
  console.log('[CLOVER WEBHOOK] Reachability check (GET) received', {
    userAgent: req.headers['user-agent'],
    ip: req.ip
  });
  res.status(200).json({ success: true });
});

// Clover Hosted Checkout webhook -- the ONLY thing that actually credits a
// balance for a card deposit (never the success/failure redirect, which is
// just UX and proves nothing server-side). Mounted with no `protect`
// middleware since Clover's servers call this directly, not a logged-in
// browser -- authenticity instead comes entirely from the signature check
// below. req.rawBody is populated globally in server.js's express.json()
// verify callback.
//
// NOTE: Clover's docs describe this payload only in prose ("Status: APPROVED
// or DECLINED, ... Data: Checkout Session UUID"), never with a verbatim JSON
// example, so the exact key casing is unconfirmed. Parsing below is
// deliberately case-insensitive at the top level to tolerate that, and the
// full raw payload is logged so the real shape can be confirmed/adjusted
// against the first live webhook delivery.
router.post('/webhook', async (req, res) => {
  const { webhookSecret: secret } = await getCloverCredentials();
  const signatureHeader = req.headers['clover-signature'];

  // Logged unconditionally, before the signature check, so a rejected
  // request (including Clover's own dashboard "Test" button) still leaves
  // a full trail -- otherwise a failure would show nothing in the logs at
  // all beyond the one-line rejection below.
  console.log('[CLOVER WEBHOOK] Incoming request', {
    userAgent: req.headers['user-agent'],
    contentType: req.headers['content-type'],
    ip: req.ip,
    bodyLength: req.rawBody ? req.rawBody.length : 0,
    hasSignatureHeader: !!signatureHeader,
    hasSecretConfigured: !!secret
  });

  if (!verifyWebhookSignature(req.rawBody, signatureHeader, secret)) {
    const reason = diagnoseWebhookSignatureFailure(req.rawBody, signatureHeader, secret);
    console.error('[CLOVER WEBHOOK] Rejected --', reason, {
      signatureHeader: signatureHeader || null,
      bodyPreview: (req.rawBody ? req.rawBody.toString('utf8') : '').slice(0, 500)
    });
    return res.status(401).json({ success: false, message: 'Invalid signature' });
  }

  // Logged before any parsing so the raw shape is captured even if the
  // lookup below turns out to need adjusting once a real payload is seen.
  console.log('[CLOVER WEBHOOK] Verified payload:', JSON.stringify(req.body));

  try {
    const normalized = {};
    for (const [k, v] of Object.entries(req.body || {})) {
      normalized[k.toLowerCase()] = v;
    }
    const status = String(normalized.status || '').toUpperCase();
    const checkoutSessionId = normalized.data || normalized.checkoutsessionid;
    const cloverPaymentId = normalized.id;

    if (!checkoutSessionId) {
      console.error('[CLOVER WEBHOOK] No checkout session id found in payload, cannot correlate:', req.body);
      return res.status(200).json({ success: true }); // ack so Clover doesn't retry forever on an unparseable event
    }

    // Atomically claim the pending->resolved transition, same guard pattern
    // as the manual admin approval route, so a retried webhook delivery
    // (Clover may redeliver) can't double-credit the same deposit.
    const resolvedStatus = status === 'APPROVED' ? 'approved' : status === 'DECLINED' ? 'rejected' : null;
    if (!resolvedStatus) {
      console.error('[CLOVER WEBHOOK] Unrecognized status, ignoring:', status);
      return res.status(200).json({ success: true });
    }

    const payment = await PaymentConfirmation.findOneAndUpdate(
      { cloverCheckoutSessionId: checkoutSessionId, status: 'pending' },
      { status: resolvedStatus, reviewedAt: new Date(), cloverPaymentId },
      { new: true }
    );

    if (!payment) {
      // Either already processed (duplicate webhook delivery) or we never
      // saw a matching session -- both are safe/expected to just ack.
      console.log('[CLOVER WEBHOOK] No matching pending payment for session', checkoutSessionId);
      return res.status(200).json({ success: true });
    }

    if (resolvedStatus === 'approved') {
      await creditCloverDeposit(payment);
    } else {
      await notifyUser(payment.userId, {
        type: 'deposit_rejected',
        tone: 'error',
        title: 'Deposit Declined',
        message: `Your card deposit of $${payment.amount.toFixed(2)} was declined.`,
        amount: payment.amount
      });
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('[CLOVER WEBHOOK ERROR]', error);
    // Still ack with 200 -- we've logged it for manual follow-up; returning
    // an error here would just cause Clover to redeliver a payload that's
    // already failed once for the same reason.
    res.status(200).json({ success: false });
  }
});

// Mirrors routes/admin.js's PATCH /payments/:id approval logic (base deposit
// credit + first-time deposit bonus + referral bonus) for the Clover webhook
// path, which has no staff actor to drive that route directly. Kept as a
// separate, self-contained copy rather than a shared helper so a change here
// can never accidentally alter the manual-approval path used by every other
// payment method -- if the bonus rules ever change, both places need
// updating together.
async function creditCloverDeposit(payment) {
  const isFreeplay = payment.amount < 5;
  if (isFreeplay) {
    await User.findByIdAndUpdate(payment.userId, { $inc: { freeplayBalance: payment.amount } });
  } else {
    await User.findByIdAndUpdate(payment.userId, { $inc: { depositBalance: payment.amount } });
  }

  await ScoreTransaction.create({
    userId: payment.userId,
    amount: payment.amount,
    type: isFreeplay ? 'bonus' : 'deposit',
    reference: payment.ticketId,
    status: 'completed',
    notes: isFreeplay ? 'Card deposit below $5 credited as Freeplay' : 'Card deposit via Clover'
  });

  await notifyUser(payment.userId, {
    type: 'deposit_approved',
    tone: 'success',
    title: 'Deposit Approved',
    message: `Your deposit of $${payment.amount.toFixed(2)} has been added to your ${isFreeplay ? 'freeplay' : 'deposit'} balance.`,
    amount: payment.amount
  });

  const depositorBefore = await User.findById(payment.userId).select('hasReceivedDepositBonus referredBy').lean();
  if (!depositorBefore.hasReceivedDepositBonus) {
    const bonusSettings = await BonusSettings.getSettings();
    const roundMoney = (n) => Math.round(n * 100) / 100;

    if (bonusSettings.depositBonusEnabled && bonusSettings.depositBonusPercent > 0) {
      const depositBonusAmount = roundMoney(payment.amount * bonusSettings.depositBonusPercent / 100);
      await User.findByIdAndUpdate(payment.userId, { $inc: { depositBalance: depositBonusAmount } });
      await ScoreTransaction.create({
        userId: payment.userId,
        amount: depositBonusAmount,
        type: 'deposit_bonus',
        reference: payment.ticketId,
        status: 'completed',
        notes: `First-time deposit bonus (${bonusSettings.depositBonusPercent}% of $${payment.amount.toFixed(2)})`
      });
      await notifyUser(payment.userId, {
        type: 'deposit_bonus',
        tone: 'success',
        title: 'Deposit Bonus Credited!',
        message: `You earned a $${depositBonusAmount.toFixed(2)} first-deposit bonus (${bonusSettings.depositBonusPercent}% match)!`,
        amount: depositBonusAmount
      });
    }

    await User.findByIdAndUpdate(payment.userId, { hasReceivedDepositBonus: true });

    if (depositorBefore.referredBy) {
      const referral = await Referral.findOneAndUpdate(
        { referredUserId: payment.userId, status: 'pending' },
        { status: 'completed', completedAt: new Date() },
        { new: true }
      );
      if (referral && bonusSettings.referralBonusEnabled && bonusSettings.referralBonusPercent > 0) {
        const referralBonusAmount = roundMoney(payment.amount * bonusSettings.referralBonusPercent / 100);
        await User.findByIdAndUpdate(referral.referrerId, { $inc: { depositBalance: referralBonusAmount } });
        referral.bonusAmount = referralBonusAmount;
        await referral.save();
        await ScoreTransaction.create({
          userId: referral.referrerId,
          amount: referralBonusAmount,
          type: 'referral_bonus',
          reference: payment.ticketId,
          status: 'completed',
          notes: `Referral bonus (${bonusSettings.referralBonusPercent}%) for referred user's first deposit`
        });
        await notifyUser(referral.referrerId, {
          type: 'referral_bonus',
          tone: 'success',
          title: 'Referral Bonus Earned!',
          message: `Your referral just made their first deposit -- you earned $${referralBonusAmount.toFixed(2)}!`,
          amount: referralBonusAmount
        });
      }
    }
  }
}

module.exports = router;
