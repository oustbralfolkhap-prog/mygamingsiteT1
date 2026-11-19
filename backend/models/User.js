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
  plainPassword: { type: String },
  isEmailVerified: { type: Boolean, default: false },
  emailOtp: { type: String },
  emailOtpExpires: { type: Date },
  emailOtpAttempts: { type: Number, default: 0 }, // failed verification attempts against the current OTP; reset whenever a new OTP is issued
  tokenVersion: { type: Number, default: 0 }, // bumped on password change/logout so previously-issued JWTs stop being accepted
  avatar: { type: String, default: '' },
  authProvider: { type: String, enum: ['google', 'email'], default: 'google' },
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
  freeplayBalance: { type: Number, default: 0 },

  // Bonuses/Referrals -- see models/index.js's BonusSettings (admin-configured
  // percentages) and Referral (one doc per referred signup). referralCode is
  // this user's own shareable code; referredBy is set at registration if they
  // signed up through someone else's link. hasReceivedDepositBonus guards the
  // first-deposit bonus so it can only ever be paid once per account, even if
  // the admin later changes the bonus settings.
  referralCode: { type: String, unique: true, sparse: true },
  referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  hasReceivedDepositBonus: { type: Boolean, default: false },

  // VIP -- deposit-based 7-tier system (see config/tiers.js for the full
  // matrix). `vipTier` is the same field reused in place of the old
  // points-driven 6-tier system it fully replaces; auto-upgraded by
  // config/depositBonus.js the moment lifetimeDepositTotal crosses a new
  // tier's threshold, never auto-downgraded (only a manual admin edit can
  // lower it). `vipPoints` is untouched -- it's the unrelated spin-wheel
  // points currency, no longer used for any tier display.
  vipTier: { type: String, enum: ['bronze', 'silver', 'platinum', 'diamond', 'crown', 'ace', 'legend'], default: 'bronze' },
  vipPoints: { type: Number, default: 0 },
  // Running total of every approved deposit's amount, lifetime. Starts at 0
  // for every existing account (no backfill on launch) and only grows going
  // forward -- the sole driver of vipTier auto-upgrades.
  lifetimeDepositTotal: { type: Number, default: 0 },

  // Spins
  dailySpinsTotal: { type: Number, default: 5 },
  dailySpinsUsed: { type: Number, default: 0 },
  lastSpinReset: { type: Date, default: Date.now },
  spinStreak: { type: Number, default: 0 },
  lastSpinDate: { type: Date },

  // Meta
  lastLogin: { type: Date, default: Date.now },
  createdAt: { type: Date, default: Date.now }
}, { timestamps: true });

// Admin dashboard/player-list queries filter by role on nearly every request
userSchema.index({ role: 1, createdAt: -1 });
// Dashboard's "active users" KPI filters by role + lastLogin together
userSchema.index({ role: 1, lastLogin: -1 });

// Reset daily spins if new day
userSchema.methods.checkAndResetSpins = function () {
  const now = new Date();
  const lastReset = new Date(this.lastSpinReset);
  const isNewDay = now.toDateString() !== lastReset.toDateString();

  if (isNewDay) {
    this.dailySpinsUsed = 0;
    this.lastSpinReset = now;
  }
  return isNewDay;
};

userSchema.methods.getSpinsLeft = function () {
  if (!this.lastSpinDate) {
    return 1;
  }
  const timeSinceLastSpin = Date.now() - new Date(this.lastSpinDate).getTime();
  const twentyFourHours = 24 * 60 * 60 * 1000;
  return timeSinceLastSpin >= twentyFourHours ? 1 : 0;
};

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

module.exports = mongoose.model('User', userSchema);
