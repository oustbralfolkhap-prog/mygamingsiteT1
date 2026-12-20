const express = require('express');
const crypto = require('crypto');
const { protect } = require('../middleware/auth');
const financialLimiter = require('../middleware/financialLimiter');
const { PaymentConfirmation, ScoreTransaction, BonusSettings, Referral } = require('../models/index');
const User = require('../models/User');
const { notifyUser } = require('../config/notifications');
const { getIO } = require('../config/socket');
const { createCheckoutSession, verifyWebhookSignature, getCloverCredentials } = require('../config/clover');
const { processTierDepositBonus } = require('../config/depositBonus');
const router = express.Router();

// Sane product-level bounds on a single card deposit -- independent of
// Clover's own platform ceiling ($999,999.99 per their docs). Easy to tune;
// not something Clover requires, just what makes sense for this site.
const MIN_DEPOSIT_USD = 5;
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

// Lets the Wallet page hide Card/Google Pay/Apple Pay from the available
// methods list entirely when Clover hasn't been set up yet, instead of
// showing buttons that would just fail at checkout-session creation.
router.get('/status', protect, async (req, res) => {
  try {
    const { merchantId, privateToken } = await getCloverCredentials();
    res.json({ success: true, data: { configured: !!(merchantId && privateToken) } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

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

    const ticketId = `TRX-${Date.now().toString(36).slice(-5).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const amountCents = Math.round(amount * 100);

    // No redirectUrls: the payment opens in a separate tab (see WalletView.vue),
    // and the webhook -- not this redirect -- is what actually credits the
    // balance and notifies the player, live in their original tab or via a
    // persisted notification if they've already closed everything. Clover's
    // own post-payment screen on that second tab is enough; nothing in the
    // app reads the session id this would have carried back anyway.
    const session = await createCheckoutSession({
      amountCents,
      customer: {
        email: req.user.email,
        ...splitCustomerName(req.user)
      }
    });

    const confirmation = await PaymentConfirmation.create({
      userId: req.user._id,
      ticketId,
      amount,
      method,
      status: 'pending',
      priority: amount >= 1000 ? 'urgent' : 'standard',
      // Snapshot of the player's real KYC status at the moment of this
      // specific deposit -- see routes/payments.js's identical field for why
      // this isn't a live join to their current status.
      kycVerified: req.user.kycStatus === 'approved',
      cloverCheckoutSessionId: session.checkoutSessionId
    });

    // Live push to any admin currently on the Link Payments screen -- see
    // LinkPayments.vue's socket listener. Mirrors routes/payments.js's
    // 'payment_submitted' emit for the manual-review queue.
    try {
      getIO().to('room:payments').emit('link_payment_submitted', {
        ...confirmation.toObject(),
        userId: { _id: req.user._id, name: req.user.name, username: req.user.username, vipTier: req.user.vipTier, email: req.user.email }
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
    }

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

  if (!verifyWebhookSignature(req.rawBody, signatureHeader, secret)) {
    console.error('[CLOVER WEBHOOK] Rejected -- invalid or missing signature', {
      hasSecret: !!secret,
      hasSignatureHeader: !!signatureHeader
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

    // Live push so an admin sitting on the Link Payments screen sees the
    // pending->approved/rejected flip instantly instead of only on refresh,
    // and so every other admin page can toast it too (see AppLayout.vue) --
    // amount/method/ticketId are included since that global toast has no
    // other copy of this payment to read them from.
    try {
      getIO().to('room:payments').emit('link_payment_updated', {
        _id: payment._id,
        status: resolvedStatus,
        amount: payment.amount,
        method: payment.method,
        ticketId: payment.ticketId
      });
    } catch (socketErr) {
      console.error('[SOCKET EMIT ERROR]', socketErr.message);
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
  const isBonusDeposit = payment.amount < 5;
  if (isBonusDeposit) {
    await User.findByIdAndUpdate(payment.userId, { $inc: { bonusBalance: payment.amount } });
  } else {
    await User.findByIdAndUpdate(payment.userId, { $inc: { depositBalance: payment.amount, walletWithdrawPrincipal: payment.amount } });
  }

  await ScoreTransaction.create({
    userId: payment.userId,
    amount: payment.amount,
    type: isBonusDeposit ? 'bonus' : 'deposit',
    reference: payment.ticketId,
    status: 'completed',
    notes: isBonusDeposit ? 'Card deposit below $5 credited as Bonus' : 'Card deposit via Clover'
  });

  await notifyUser(payment.userId, {
    type: 'deposit_approved',
    tone: 'success',
    title: 'Deposit Approved',
    message: `Your deposit of $${payment.amount.toFixed(2)} has been added to your ${isBonusDeposit ? 'bonus' : 'deposit'} balance.`,
    amount: payment.amount
  });

  const depositorBefore = await User.findById(payment.userId).select('hasReceivedDepositBonus referredBy vipTier').lean();

  // Tier-system bonus + auto-upgrade runs on EVERY approved deposit (unlike
  // the first-deposit-only block below) -- see config/depositBonus.js.
  await processTierDepositBonus({
    userId: payment.userId,
    paymentAmount: payment.amount,
    method: payment.method,
    ticketId: payment.ticketId,
    previousVipTier: depositorBefore.vipTier,
    isFirstDeposit: !depositorBefore.hasReceivedDepositBonus
  });

  if (!depositorBefore.hasReceivedDepositBonus) {
    const bonusSettings = await BonusSettings.getSettings();
    const roundMoney = (n) => Math.round(n * 100) / 100;

    if (bonusSettings.depositBonusEnabled && bonusSettings.depositBonusPercent > 0) {
      const depositBonusAmount = roundMoney(payment.amount * bonusSettings.depositBonusPercent / 100);
      await User.findByIdAndUpdate(payment.userId, { $inc: { bonusBalance: depositBonusAmount } });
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
        await User.findByIdAndUpdate(referral.referrerId, { $inc: { bonusBalance: referralBonusAmount } });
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
