const express = require('express');
const passport = require('passport');
const jwt = require('jsonwebtoken');
const { protect, requireRole } = require('../middleware/auth');
const { AuditLog, ChatThread, ChatMessage } = require('../models/index');
const User = require('../models/User');
const { sendOtpEmail, sendWelcomeEmail } = require('../config/mail');
const { generateUniqueReferralCode, linkReferral, encodeOAuthState, parseOAuthState } = require('../config/referral');
const { validatePassword } = require('../config/passwordPolicy');
const { validateUsername } = require('../config/usernamePolicy');
const { loginLimiter, passwordResetLimiter, authLimiter } = require('../middleware/authAttemptLimiter');
const { verifyTurnstileToken } = require('../config/turnstile');

const router = express.Router();

const generateToken = (userId, tokenVersion = 0) => {
  return jwt.sign({ id: userId, tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d'
  });
};

// Resolves a client-supplied guest token back to the real, currently-valid
// guest User it belongs to -- verified server-side (never trusted as a bare
// id), so a malicious caller can't target someone else's guest chat by
// guessing/passing an arbitrary user id. Returns null for anything
// missing/expired/tampered/not-actually-a-guest, which callers should treat
// as "nothing to do here", never as a reason to fail login/registration.
async function resolveGuestFromToken(guestToken) {
  if (!guestToken) return null;
  try {
    const decoded = jwt.verify(guestToken, process.env.JWT_SECRET);
    const guest = await User.findById(decoded.id);
    return (guest && guest.isGuest) ? guest : null;
  } catch (e) {
    return null;
  }
}

// Called only when an account becomes verified for the very first time
// (completing registration) -- re-homes the guest's chat thread(s) and
// messages onto the brand new account so their pre-signup conversation with
// support carries over, then removes the now-redundant guest account.
async function mergeGuestChatHistoryOnRegister(guestToken, realUserId) {
  const guest = await resolveGuestFromToken(guestToken);
  if (!guest || guest._id.toString() === realUserId.toString()) return;

  await ChatThread.updateMany({ userId: guest._id }, { userId: realUserId });
  await ChatMessage.updateMany({ senderId: guest._id }, { senderId: realUserId });
  await User.findByIdAndDelete(guest._id);
}

// Called when logging into an ALREADY-EXISTING account while a guest chat
// session was active (e.g. someone chatted as a guest, then remembered they
// already have an account and logged straight in instead of registering) --
// per product decision, the guest conversation is thrown away rather than
// merged, so the now-logged-in user only ever sees their own account's real
// chat history. The guest account itself is deleted either way.
async function discardGuestChatHistoryOnLogin(guestToken) {
  const guest = await resolveGuestFromToken(guestToken);
  if (!guest) return;

  const threads = await ChatThread.find({ userId: guest._id }, '_id').lean();
  const threadIds = threads.map(t => t._id);
  if (threadIds.length) await ChatMessage.deleteMany({ threadId: { $in: threadIds } });
  await ChatThread.deleteMany({ userId: guest._id });
  await User.findByIdAndDelete(guest._id);
}

// SMTP/API Connection Test Route — sends a real email via a paid third-party
// API, so it must never be reachable unauthenticated.
router.get('/test-smtp', protect, requireRole('superadmin'), async (req, res) => {
  try {
    const axios = require('axios');
    const fromAddress = process.env.SMTP_FROM || '"Fortune Palace Lounge" <no-reply@fortunepalace.us>';
    
    console.log("ℹ️ [DIAGNOSTICS] Testing Resend HTTP API connection with API Key...");
    
    const response = await axios.post('https://api.resend.com/emails', {
      from: fromAddress,
      to: ['superadmin@fortunepalace.us'],
      subject: 'Diagnostics HTTP API Connection Test',
      html: '<p>Testing Resend REST API connection from live server.</p>'
    }, {
      headers: {
        'Authorization': `Bearer ${process.env.SMTP_PASS}`,
        'Content-Type': 'application/json'
      }
    });

    return res.json({
      success: true,
      message: "Resend HTTP API connection verified successfully on live!",
      resendId: response.data.id,
      config: {
        from: fromAddress,
        hasPass: !!process.env.SMTP_PASS
      }
    });
  } catch (error) {
    const errorData = error.response?.data || error.message;
    console.error("❌ [DIAGNOSTICS] API test failed:", errorData);
    return res.status(500).json({
      success: false,
      message: "Resend HTTP API verification failed on live server.",
      error: errorData,
      config: {
        hasPass: !!process.env.SMTP_PASS
      }
    });
  }
});

// ─── Register with Email & Password ──────────────────────────────────────────
router.post('/register', authLimiter, async (req, res) => {
  try {
    const { username, email, password, confirmPassword, referralCode } = req.body;

    const usernameError = validateUsername(username);
    if (usernameError) {
      return res.status(400).json({ success: false, message: usernameError });
    }
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Password and Confirm Password must match.' });
    }

    const trimmedUsername = username.trim().toLowerCase();
    const trimmedEmail = email.trim().toLowerCase();

    // Check unique username/email in a single round trip
    const existing = await User.findOne({ $or: [{ username: trimmedUsername }, { email: trimmedEmail }] }, 'username email').lean();
    if (existing) {
      if (existing.username === trimmedUsername) {
        return res.status(400).json({ success: false, message: 'Username is already taken.' });
      }
      return res.status(400).json({ success: false, message: 'An account with this email address already exists.' });
    }

    // Every account gets its own shareable referral code, regardless of
    // whether they were referred by someone else.
    const ownReferralCode = await generateUniqueReferralCode();

    // Create the unverified user
    const user = new User({
      name: username.trim(),
      username: trimmedUsername,
      email: trimmedEmail,
      password, // hashed dynamically in User.js pre-save hook
      authProvider: 'email',
      isEmailVerified: false,
      referralCode: ownReferralCode
    });

    const otp = user.generateEmailOtp();
    await user.save();

    // If they arrived via someone else's referral link, resolve and record
    // it now (see config/referral.js) -- silently ignored if the code
    // doesn't match anyone, so a stale/mistyped code never blocks
    // registration itself. The actual bonus is only paid once this new
    // user's first deposit is approved (see routes/admin.js).
    const referral = await linkReferral(user._id, referralCode);

    // Send/Print OTP (Asynchronously in background to avoid blocking the HTTP response)
    sendOtpEmail(user.email, otp);

    await AuditLog.create({
      actorId: user._id,
      actorEmail: user.email,
      action: 'USER_REGISTER_PENDING',
      entityType: 'User',
      entityId: user._id,
      metadata: { email: user.email, referredBy: referral?.referrerId },
      status: 'success'
    });

    res.status(201).json({
      success: true,
      pendingVerification: true,
      email: user.email,
      message: 'Verification code sent to your email.'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Verify OTP ──────────────────────────────────────────────────────────────
router.post('/verify-otp', authLimiter, async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ success: false, message: 'Email and verification code are required.' });
    }

    // Generic error for both "no such account" and "wrong code" so this
    // endpoint can't be used to enumerate which emails have a pending
    // registration.
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired verification code.' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ success: false, message: 'This account has already been verified.' });
    }

    const otpCheck = user.verifyEmailOtp(otp);
    if (!otpCheck.valid) {
      await user.save(); // persist the incremented attempt counter
      return res.status(400).json({ success: false, message: otpCheck.reason });
    }

    // Verify user and clear OTP fields
    user.isEmailVerified = true;
    user.emailOtp = undefined;
    user.emailOtpExpires = undefined;
    user.emailOtpAttempts = 0;
    // One-time signup bonus: 1 free spin, granted on verification rather
    // than at /register so a fake/unconfirmed email can't farm spins.
    user.spinsAvailable = (user.spinsAvailable || 0) + 1;
    await user.save();

    // Send welcome email asynchronously in background
    sendWelcomeEmail(user.email, user.name);

    // This is the account's first-ever verification -- i.e. registration
    // completing -- so any guest chat from before signing up carries over.
    await mergeGuestChatHistoryOnRegister(req.body.guestToken, user._id);

    const token = generateToken(user._id, user.tokenVersion);

    await AuditLog.create({
      actorId: user._id,
      actorEmail: user.email,
      action: 'USER_REGISTER_VERIFIED',
      entityType: 'User',
      entityId: user._id,
      status: 'success'
    });

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        permissions: user.permissions,
        vipTier: user.vipTier,
        lifetimeDepositTotal: user.lifetimeDepositTotal,
        depositBalance: user.depositBalance,
        freeplayBalance: user.freeplayBalance,
        walletWithdrawPrincipal: user.walletWithdrawPrincipal,
        kycStatus: user.kycStatus,
        hasReceivedDepositBonus: user.hasReceivedDepositBonus
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Resend OTP ──────────────────────────────────────────────────────────────
router.post('/resend-otp', authLimiter, async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }

    // Generic response regardless of whether the account exists, so this
    // can't be used to enumerate registered/pending emails.
    const user = await User.findOne({ email: email.toLowerCase() });
    if (user && !user.isEmailVerified) {
      const otp = user.generateEmailOtp();
      await user.save();
      // Send/Print OTP (Asynchronously in background to avoid blocking the HTTP response)
      sendOtpEmail(user.email, otp);
    }

    res.json({ success: true, message: 'If this email has a pending registration, a new verification code has been sent.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Login with Email & Password ─────────────────────────────────────────────
router.post('/login', loginLimiter, async (req, res) => {
  try {
    const { email, password, turnstileToken } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Turnstile is only rendered on the admin panel's login screen (not the
    // player-facing one, by product decision) -- so only enforce it for
    // staff/superadmin accounts. Checked before the lockout/password logic
    // below so a bot that never solves the widget doesn't even burn one of
    // the account's limited failed-attempt slots.
    if (user.role === 'staff' || user.role === 'superadmin') {
      const captchaOk = await verifyTurnstileToken(turnstileToken, req.ip);
      if (!captchaOk) {
        return res.status(400).json({ success: false, message: 'Captcha verification failed. Please try again.' });
      }
    }

    // Account-level lockout (see User.js registerFailedLogin/isLoginLocked) --
    // checked before the password compare so a locked account can't be
    // guessed through even if the attacker happens to have the right
    // password, and so this doesn't itself count as another failed attempt.
    if (user.isLoginLocked()) {
      if (user.accountLocked) {
        return res.status(423).json({
          success: false,
          accountLocked: true,
          message: 'This account has been locked after too many failed login attempts. Please contact an administrator to reset your password.'
        });
      }
      const minsLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      return res.status(423).json({
        success: false,
        message: `Too many failed login attempts. This account is temporarily locked -- try again in ${minsLeft} minute${minsLeft === 1 ? '' : 's'}.`
      });
    }

    // Google-only signups who do not have a password configured yet
    if (!user.password) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      await user.registerFailedLogin();
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    // Correct password proves this wasn't a guess -- clear any accumulated
    // failed attempts now, even if the email-verification/status checks below
    // still block the login itself.
    await user.resetFailedLogins();

    // Block a banned/suspended account from ever getting a fresh token in
    // the first place, not just from using an already-issued one (see
    // middleware/auth.js's protect for that side of the same check).
    if (user.status === 'banned') {
      return res.status(403).json({ success: false, message: 'This account has been banned.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ success: false, message: 'This account has been suspended. Contact support for assistance.' });
    }

    // Enforce Rule: If email is not verified yet, block login and redirect to verify OTP!
    if (!user.isEmailVerified) {
      const otp = user.generateEmailOtp();
      await user.save();
      
      // Send/Print OTP (Asynchronously in background to avoid blocking the HTTP response)
      sendOtpEmail(user.email, otp);

      return res.status(200).json({
        success: false,
        pendingVerification: true,
        email: user.email,
        message: 'Please verify your email before logging in. A code was sent.'
      });
    }

    // Logging into an account that already existed before this guest chat
    // session -- per product decision, the guest conversation is discarded
    // rather than merged, so they only ever see their own account's history.
    await discardGuestChatHistoryOnLogin(req.body.guestToken);

    const token = generateToken(user._id, user.tokenVersion);

    await AuditLog.create({
      actorId: user._id,
      actorEmail: user.email,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      metadata: { provider: 'email' },
      status: 'success'
    });

    res.json({
      success: true,
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        permissions: user.permissions,
        vipTier: user.vipTier,
        lifetimeDepositTotal: user.lifetimeDepositTotal,
        depositBalance: user.depositBalance,
        freeplayBalance: user.freeplayBalance,
        walletWithdrawPrincipal: user.walletWithdrawPrincipal,
        kycStatus: user.kycStatus,
        hasReceivedDepositBonus: user.hasReceivedDepositBonus
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Google OAuth ─────────────────────────────────────────────────────────────
router.get('/google', (req, res, next) => {
  const redirect = req.query.redirect || '';
  const ref = req.query.ref || '';
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    state: encodeOAuthState({ redirect, ref })
  })(req, res, next);
});

router.get('/google/callback',
  (req, res, next) => {
    const envOrigins = process.env.FRONTEND_URL
      ? process.env.FRONTEND_URL.split(',').map(o => o.trim())
      : [];
    const defaultFrontendUrl = envOrigins[0] || 'http://localhost:5173';
    passport.authenticate('google', {
      session: false,
      failureRedirect: `${defaultFrontendUrl}/login?error=auth_failed`
    })(req, res, next);
  },
  async (req, res) => {
    try {
      const envOrigins = process.env.FRONTEND_URL
        ? process.env.FRONTEND_URL.split(',').map(o => o.trim())
        : [];
      const defaultFrontendUrl = envOrigins[0] || 'http://localhost:5173';

      // Same enforcement as the email/password login path -- a banned/
      // suspended account must not get a fresh token via Google either.
      if (req.user.status === 'banned' || req.user.status === 'suspended') {
        return res.redirect(`${defaultFrontendUrl}/login?error=account_${req.user.status}`);
      }

      const token = generateToken(req.user._id, req.user.tokenVersion);

      await AuditLog.create({
        actorId: req.user._id,
        actorEmail: req.user.email,
        action: 'USER_LOGIN',
        entityType: 'User',
        entityId: req.user._id,
        metadata: { provider: 'google', isNewUser: req.user.isNewUser },
        ipAddress: req.ip,
        status: 'success'
      });

      // Redirect to frontend or admin with token
      const { redirect: state } = parseOAuthState(req.query.state);
      let redirectUrl;

      // Security check: Only allow redirects to local development origins or process.env.FRONTEND_URL origins
      const allowedOrigins = [
        'http://localhost:5173',
        'http://localhost:5174',
        ...envOrigins
      ];

      const isAllowed = allowedOrigins.some(origin => {
        if (!origin) return false;
        return state.startsWith(origin);
      });

      if (state && isAllowed) {
        // Append token and isNew parameters to the dynamic redirect URL
        const separator = state.includes('?') ? '&' : '?';
        redirectUrl = `${state}${separator}token=${token}&isNew=${req.user.isNewUser}`;
      } else {
        redirectUrl = `${defaultFrontendUrl}/auth/callback?token=${token}&isNew=${req.user.isNewUser}`;
      }

      res.redirect(redirectUrl);
    } catch (error) {
      console.error('OAuth Callback Error:', error);
      const { redirect: state } = parseOAuthState(req.query.state);
      let errorRedirect;
      
      const envOrigins = process.env.FRONTEND_URL
        ? process.env.FRONTEND_URL.split(',').map(o => o.trim())
        : [];
      const defaultFrontendUrl = envOrigins[0] || 'http://localhost:5173';

      if (state && (state.startsWith('http://localhost:5173') || state.startsWith('http://localhost:5174'))) {
        try {
          const urlObj = new URL(state);
          errorRedirect = `${urlObj.origin}/login?error=server_error`;
        } catch {
          errorRedirect = `${defaultFrontendUrl}/login?error=server_error`;
        }
      } else {
        errorRedirect = `${defaultFrontendUrl}/login?error=server_error`;
      }
      res.redirect(errorRedirect);
    }
  }
);

// ─── Get Current User ─────────────────────────────────────────────────────────
router.get('/me', protect, async (req, res) => {
  try {
    // Generate/Correct Gravatar fallback if avatar is not set or Google avatar is expired
    if (!req.user.avatar || !req.user.avatar.trim() || req.user.avatar.startsWith('https://lh3.googleusercontent.com')) {
      const crypto = require('crypto');
      const md5Hash = crypto.createHash('md5').update(req.user.email.trim().toLowerCase()).digest('hex');
      req.user.avatar = `https://www.gravatar.com/avatar/${md5Hash}?d=identicon&s=200`;
      await req.user.save();
    }

    // req.user is loaded via a restricted .select() that excludes the
    // password hash (see middleware/auth.js) -- a separate lightweight
    // lookup gets a safe, non-sensitive boolean for the profile page's
    // "set a password" vs "change your password" copy and to decide
    // whether a current-password field is needed.
    const pwDoc = await User.findById(req.user._id).select('password').lean();

    res.json({
      success: true,
      user: {
        id: req.user._id,
        name: req.user.name,
        username: req.user.username,
        hasPassword: Boolean(pwDoc?.password),
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        age: req.user.age,
        gender: req.user.gender,
        email: req.user.email,
        avatar: req.user.avatar,
        role: req.user.role,
        permissions: req.user.permissions,
        authProvider: req.user.authProvider,
        status: req.user.status,
        vipTier: req.user.vipTier,
        vipPoints: req.user.vipPoints,
        lifetimeDepositTotal: req.user.lifetimeDepositTotal,
        depositBalance: req.user.depositBalance,
        freeplayBalance: req.user.freeplayBalance,
        walletWithdrawPrincipal: req.user.walletWithdrawPrincipal,
        kycStatus: req.user.kycStatus,
        hasReceivedDepositBonus: req.user.hasReceivedDepositBonus,
        spinsAvailable: req.user.spinsAvailable,
        spinStreak: req.user.spinStreak,
        isNewUser: req.user.isNewUser,
        createdAt: req.user.createdAt
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Forgot Password ──────────────────────────────────────────────────────────
router.post('/forgot-password', passwordResetLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    
    // Security practice: do not leak if email exists or not
    if (!user) {
      return res.json({
        success: true,
        message: 'If this email address is registered, we have sent a password reset OTP code.'
      });
    }

    // Generate forgot password OTP
    const otp = user.generateEmailOtp();
    await user.save();

    // Print to logs for local developer comfort only — never in production,
    // where anyone with log/console access could take over any account
    // within the OTP's validity window.
    if (process.env.NODE_ENV !== 'production') {
      console.log('\n==================================================');
      console.log(`👑 [OTP SERVICE] PASSWORD RESET OTP FOR ${email.toUpperCase()}: ${otp}`);
      console.log('==================================================\n');
    }

    // NodeMailer Send code
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: parseInt(process.env.SMTP_PORT || '587'),
          secure: process.env.SMTP_PORT === '465',
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS
          }
        });

        const mailOptions = {
          from: process.env.SMTP_FROM || `"Fortune Palace Lounge" <${process.env.SMTP_USER}>`,
          to: user.email,
          subject: `👑 Reset Your Fortune Palace Password — Code: ${otp}`,
          html: `
            <div style="background-color: #0f0a1a; color: #ffffff; font-family: sans-serif; padding: 28px; border-radius: 16px; border: 1px solid #ffd700; max-width: 500px; margin: auto; box-shadow: 0 8px 32px rgba(255, 215, 0, 0.15);">
              <h2 style="color: #ffd700; text-align: center; font-size: 28px; font-weight: bold; margin-bottom: 4px; letter-spacing: 1px;">FORTUNE PALACE</h2>
              <p style="text-align: center; text-transform: uppercase; font-size: 10px; letter-spacing: 3px; color: #a49fc6; margin-top: 0;">Premium Gaming</p>
              <div style="border-top: 1px solid rgba(255, 215, 0, 0.2); margin-top: 20px; padding-top: 20px;">
                <p style="font-size: 14px; line-height: 1.6; color: #e2dff5;">Forgot your password?</p>
                <p style="font-size: 14px; line-height: 1.6; color: #e2dff5;">Use the secure One-Time Password (OTP) below to reset your password. If you did not request a password reset, you can safely ignore this email.</p>
                <div style="background-color: #1b152a; border: 1px solid rgba(255, 215, 0, 0.3); border-radius: 12px; padding: 20px 18px; margin: 28px 0; text-align: center; box-shadow: inset 0 2px 10px rgba(0,0,0,0.5);">
                  <span style="font-family: monospace; font-size: 38px; font-weight: bold; color: #ffd700; letter-spacing: 8px; -webkit-user-select: all; user-select: all;">${otp}</span>
                  <div style="margin-top: 16px;">
                    <span style="display: inline-block; background: rgba(255,215,0,0.12); border: 1px solid rgba(255,215,0,0.35); border-radius: 8px; padding: 8px 18px; font-size: 11px; font-weight: 700; color: #ffd700; text-transform: uppercase; letter-spacing: 1px;">👆 Tap &amp; Hold to Copy</span>
                  </div>
                </div>
                <p style="font-size: 11px; color: #a49fc6; line-height: 1.5; text-align: center;">This code is valid for 15 minutes.</p>
              </div>
              <div style="border-top: 1px solid rgba(255, 215, 0, 0.2); margin-top: 28px; padding-top: 18px; text-align: center;">
                <p style="font-size: 10px; color: #a49fc6; margin: 0;">👑 Play Responsibly · Fortune Palace Lounge</p>
              </div>
            </div>
          `
        };
        await transporter.sendMail(mailOptions);
      } catch (err) {
        console.error('❌ Forgot password email delivery failed:', err.message);
      }
    }

    res.json({
      success: true,
      message: 'If this email address is registered, we have sent a password reset OTP code.'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Reset Password ───────────────────────────────────────────────────────────
router.post('/reset-password', passwordResetLimiter, async (req, res) => {
  try {
    const { email, otp, password, confirmPassword } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ success: false, message: 'Email address is required.' });
    }
    if (!otp || otp.trim().length !== 6) {
      return res.status(400).json({ success: false, message: '6-digit reset code is required.' });
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Password and Confirm Password must match.' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid email address or expired reset code.' });
    }

    const otpCheck = user.verifyEmailOtp(otp);
    if (!otpCheck.valid) {
      await user.save(); // persist the incremented attempt counter
      return res.status(400).json({ success: false, message: otpCheck.reason });
    }

    // Set new password (Mongoose pre-save hook automatically hashes it!)
    user.password = password;
    user.isEmailVerified = true; // resets verified email status
    user.emailOtp = undefined;
    user.emailOtpExpires = undefined;
    user.emailOtpAttempts = 0;
    // Invalidate any previously-issued tokens (e.g. a stolen one) now that the
    // password has changed — otherwise an attacker's existing session would
    // keep working right through this "security" action.
    user.invalidateTokens();
    // Successfully resetting the password via emailed OTP proves account
    // ownership -- clear any login lockout so the real owner isn't stuck
    // waiting out the window after recovering access.
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();

    await AuditLog.create({
      actorId: user._id,
      actorEmail: user.email,
      action: 'USER_PASSWORD_RESET',
      entityType: 'User',
      entityId: user._id,
      status: 'success'
    });

    res.json({ success: true, message: 'Password has been reset successfully. You can now log in.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'An error occurred. Please try again or contact support.' });
  }
});

// ─── Logout ───────────────────────────────────────────────────────────────────
router.post('/logout', protect, async (req, res) => {
  // Actually invalidate the token server-side (bumping tokenVersion), not just
  // clearing it client-side — otherwise a stolen token keeps working for the
  // rest of its 7-day life even after the legitimate user "logs out".
  req.user.invalidateTokens();
  await req.user.save();

  await AuditLog.create({
    actorId: req.user._id,
    actorEmail: req.user.email,
    action: 'USER_LOGOUT',
    entityType: 'User',
    entityId: req.user._id,
    status: 'success'
  });

  res.json({ success: true, message: 'Logged out successfully' });
});

module.exports = router;
