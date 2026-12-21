const mongoose = require('mongoose');
const { PERMISSION_KEYS } = require('../config/permissions');

const userSchema = new mongoose.Schema({
  googleId: { type: String, sparse: true },
  name: { type: String, required: true },
  firstName: { type: String },
  lastName: { type: String },
  age: { type: Number },
  gender: { type: String, enum: ['Male', 'Female', 'Prefer Not To Say'] },
  username: { type: String, unique: true, sparse: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String },
  isEmailVerified: { type: Boolean, default: false },
  // Set via the unsubscribe link in the footer of every Email Marketing
  // broadcast (see routes/unsubscribe.js) -- excludes this player from every
  // segment/audience query in config/playerSegments.js going forward. Never
  // touches transactional mail (OTP, password reset, welcome), which isn't
  // sent through that broadcast system at all.
  emailMarketingOptOut: { type: Boolean, default: false },
  emailOtp: { type: String },
  emailOtpExpires: { type: Date },
  emailOtpAttempts: { type: Number, default: 0 }, // failed verification attempts against the current OTP; reset whenever a new OTP is issued
  tokenVersion: { type: Number, default: 0 }, // bumped on password change/logout so previously-issued JWTs stop being accepted
  // Account-level lockout -- complements the per-IP loginLimiter in
  // middleware/authAttemptLimiter.js, which alone can't stop a distributed
  // attack that spreads guesses for ONE account across many IPs. See
  // registerFailedLogin()/resetFailedLogins() below.
  failedLoginAttempts: { type: Number, default: 0 },
  lockUntil: { type: Date },
  // A 'staff' account (not superadmin, to avoid a sole superadmin locking
  // themselves out with nobody able to reset it) that hits the failed-login
  // threshold is locked indefinitely here instead of getting the timed
  // lockUntil below -- the only way out is an admin setting a new password
  // for them via Staff Management (routes/admin.js PATCH /users/:id), never
  // their own forgot-password flow.
  accountLocked: { type: Boolean, default: false },
  avatar: { type: String, default: '' },
  authProvider: { type: String, enum: ['google', 'email'], default: 'google' },
  // A random ID the frontend generates into localStorage on first visit and
  // sends with every signup attempt (email/password and Google), plus the
  // IP the signup request came from -- both used to cap how many accounts
  // one browser/device or network can create (see config/deviceLimit.js),
  // to stop the same person farming the one-time signup free spin with
  // throwaway emails. Not set on accounts created before this existed, so
  // both are sparse/optional rather than required.
  deviceId: { type: String, index: true },
  signupIp: { type: String, index: true },
  // 'staff' covers every admin-panel account that isn't the superadmin --
  // their actual access is entirely defined by `permissions` below, not by
  // this field. superadmin always has every permission implicitly.
  role: { type: String, enum: ['user', 'staff', 'superadmin'], default: 'user' },
  permissions: { type: [{ type: String, enum: PERMISSION_KEYS }], default: [] },
  status: { type: String, enum: ['active', 'suspended', 'banned'], default: 'active' },
  isNewUser: { type: Boolean, default: true },
  // A minimal, anonymous account auto-created the first time a logged-out
  // visitor opens the chat widget (see POST /support/guest) -- has a
  // generated placeholder email, no password, and can't log in. Set back to
  // false once an admin or the visitor themselves attaches a real email.
  isGuest: { type: Boolean, default: false },
  // Fast-access cache of the player's latest identity verification outcome
  // -- the full submitted data/documents/review history lives in the
  // separate KycSubmission collection (see models/index.js), same split as
  // depositBalance (cached here) vs PaymentConfirmation (full history).
  // Deposits are never gated by this; withdrawals require 'approved'.
  kycStatus: { type: String, enum: ['not_submitted', 'pending', 'approved', 'rejected'], default: 'not_submitted' },

  // Wallet
  depositBalance: { type: Number, default: 0 },
  bonusBalance: { type: Number, default: 0 },

  // Bonuses/Referrals -- see models/index.js's BonusSettings (admin-configured
  // percentages) and Referral (one doc per referred signup). referralCode is
  // this user's own shareable code; referredBy is set at registration if they
  // signed up through someone else's link. hasReceivedDepositBonus guards the
  // first-deposit bonus so it can only ever be paid once per account, even if
  // the admin later changes the bonus settings.
  referralCode: { type: String, unique: true, sparse: true },
  referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  hasReceivedDepositBonus: { type: Boolean, default: false },

  // VIP -- XP-based 7-tier system (see config/tiers.js for the full matrix).
  // `vipTier` is the same field reused in place of the old points-driven
  // 6-tier system it fully replaces; auto-upgraded by routes/games.js's
  // withdraw route the moment lifetimeXP crosses a new tier's threshold,
  // never auto-downgraded (only a manual admin edit can lower it). `vipPoints`
  // is untouched -- it's the unrelated spin-wheel points currency, no longer
  // used for any tier display.
  vipTier: { type: String, enum: ['bronze', 'silver', 'platinum', 'diamond', 'crown', 'ace', 'legend'], default: 'bronze' },
  vipPoints: { type: Number, default: 0 },
  // Running total of every approved deposit's amount, lifetime. Starts at 0
  // for every existing account (no backfill on launch) and only grows going
  // forward -- historical/reporting stat only, no longer drives vipTier (see
  // lifetimeXP below).
  lifetimeDepositTotal: { type: Number, default: 0 },
  // Running total of XP, lifetime -- earned whenever a game redeem gets
  // capped by the tier's max-redeem limit (routes/games.js POST
  // /accounts/:id/withdraw): the voided/not-credited portion of that redeem
  // is banked here instead of just disappearing. The sole driver of vipTier
  // auto-upgrades going forward.
  lifetimeXP: { type: Number, default: 0 },

  // Spins -- no longer time-based (used to be 1 free spin every 24h). A spin
  // is now a banked credit: 1 is granted on signup (see routes/auth.js
  // POST /verify-otp and config/passport.js's Google strategy), 1 more per
  // every 3rd approved deposit (see config/depositBonus.js, called from
  // every deposit-crediting path -- depositCount below tracks progress
  // toward that), or whatever an admin manually grants (see routes/admin.js
  // POST /players/:id/grant-spins). Consumed 1 at a time by POST /spin/spin.
  // spinStreak/lastSpinDate are purely a "spun on consecutive calendar days"
  // display stat now, unrelated to eligibility.
  spinsAvailable: { type: Number, default: 0 },
  spinStreak: { type: Number, default: 0 },
  lastSpinDate: { type: Date },
  // Running count of every approved deposit, lifetime -- drives the "1 free
  // spin every 3 deposits" cadence in config/depositBonus.js. Separate from
  // lifetimeDepositTotal (a dollar sum, not a count).
  depositCount: { type: Number, default: 0 },

  // Set whenever a deposit-sourced game redeem gets capped by the tier's
  // withdrawLimit (balance exceeded it, leaving a remainder in the game) --
  // blocks ANY further game withdrawal, on any account, for 24h from this
  // timestamp (see routes/games.js POST /accounts/:id/withdraw). Left alone
  // on an uncapped (full) redeem.
  lastCappedWithdrawalAt: { type: Date },

  // Wallet-level mirror of GameAccount's lastChargedAmount/minRedeemMultiplier
  // gate: every approved deposit (the base amount AND any bonus credited
  // alongside it) adds to this. A withdrawal request is only allowed once
  // depositBalance reaches tierConfig.minRedeemMultiplier x this amount --
  // since deposits/bonuses are commingled in depositBalance with no separate
  // bonus wallet, this is what stops "deposit $10, get a $10 bonus, instantly
  // withdraw $20": the $20 only becomes withdrawable once the balance has
  // grown (via actually playing through games and redeeming score back to
  // the wallet) to the tier's multiple of it. Resets to 0 the moment a
  // player becomes eligible and submits a withdrawal (see routes/withdrawals.js).
  walletWithdrawPrincipal: { type: Number, default: 0 },

  // Meta
  lastLogin: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// Admin dashboard/player-list queries filter by role on nearly every request
userSchema.index({ role: 1, createdAt: -1 });
// Dashboard's "active users" KPI filters by role + lastLogin together
userSchema.index({ role: 1, lastLogin: -1 });

// Central pre-save hook to enforce permanent Gravatar URL fallback based on email
const crypto = require('crypto');
userSchema.pre('save', function (next) {
  if (!this.avatar || !this.avatar.trim() || this.avatar.startsWith('https://lh3.googleusercontent.com')) {
    const md5Hash = crypto.createHash('md5').update(this.email.trim().toLowerCase()).digest('hex');
    this.avatar = `https://www.gravatar.com/avatar/${md5Hash}?d=identicon&s=200`;
  }
  next();
});

// Pre-save hook to securely hash passwords via bcryptjs
const bcrypt = require('bcryptjs');
userSchema.pre('save', async function (next) {
  if (this.isModified('password') && this.password) {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
  }
  next();
});

// Verify credentials
userSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate a random 6-digit numeric OTP
userSchema.methods.generateEmailOtp = function () {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  this.emailOtp = otp;
  this.emailOtpExpires = Date.now() + 15 * 60 * 1000; // 15-minute validity window
  this.emailOtpAttempts = 0;
  return otp;
};

const MAX_OTP_ATTEMPTS = 5;

// Verifies a submitted OTP against the stored one, tracking failed attempts
// per-account so a distributed/multi-IP attacker can't brute force a 6-digit
// code just because they're spread across enough IPs to dodge the IP-based
// rate limiter. Returns { valid, reason } — never throws.
userSchema.methods.verifyEmailOtp = function (submittedOtp) {
  if (!this.emailOtp || !this.emailOtpExpires) {
    return { valid: false, reason: 'No verification code was requested.' };
  }
  if (this.emailOtpAttempts >= MAX_OTP_ATTEMPTS) {
    return { valid: false, reason: 'Too many incorrect attempts. Please request a new verification code.' };
  }
  if (this.emailOtpExpires < Date.now()) {
    return { valid: false, reason: 'Verification code has expired. Please request a new one.' };
  }
  if (this.emailOtp !== String(submittedOtp || '').trim()) {
    this.emailOtpAttempts += 1;
    return { valid: false, reason: 'Invalid verification code.' };
  }
  return { valid: true, reason: null };
};

// Invalidates every previously-issued JWT for this account (password change,
// logout) by bumping the version embedded in newly-signed tokens.
userSchema.methods.invalidateTokens = function () {
  this.tokenVersion = (this.tokenVersion || 0) + 1;
};

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

userSchema.methods.isLoginLocked = function () {
  if (this.accountLocked) return true;
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

// Called on every wrong-password attempt at /auth/login. Locks the account
// itself (not just the requesting IP) once the threshold is hit, so an
// attacker who spreads guesses for ONE account across many IPs still gets
// stopped -- the per-IP loginLimiter alone can't catch that.
//
// A 'staff' account locks indefinitely (accountLocked) rather than getting a
// timed lockUntil -- staff guard far more than a player account does, so the
// bar to get back in is an admin resetting the password, not just waiting 15
// minutes out. superadmin is deliberately excluded from this so a sole
// superadmin can never lock themselves out with nobody able to reset them.
userSchema.methods.registerFailedLogin = async function () {
  this.failedLoginAttempts = (this.failedLoginAttempts || 0) + 1;
  if (this.failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS) {
    if (this.role === 'staff') {
      this.accountLocked = true;
    } else {
      this.lockUntil = new Date(Date.now() + LOGIN_LOCKOUT_MS);
    }
  }
  await this.save();
};

// Called on a successful login, and on a successful password reset (proof of
// account ownership via email OTP) so a locked-out legitimate owner isn't
// stuck waiting out the lockout window after recovering their account.
// Deliberately never touches accountLocked -- a permanently-locked staff
// account only unlocks via an admin resetting its password (see
// routes/admin.js PATCH /users/:id), never through this account's own
// login/forgot-password flow.
userSchema.methods.resetFailedLogins = async function () {
  if (this.failedLoginAttempts || this.lockUntil) {
    this.failedLoginAttempts = 0;
    this.lockUntil = undefined;
    await this.save();
  }
};

module.exports = mongoose.model('User', userSchema);
