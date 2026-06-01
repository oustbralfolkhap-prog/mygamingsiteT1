const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  googleId: { type: String, sparse: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  avatar: { type: String, default: '' },
  authProvider: { type: String, enum: ['google', 'email'], default: 'google' },
  role: { type: String, enum: ['user', 'agent', 'admin', 'superadmin'], default: 'user' },
  status: { type: String, enum: ['active', 'suspended', 'banned'], default: 'active' },
  isNewUser: { type: Boolean, default: true },

  // Wallet
  depositBalance: { type: Number, default: 0 },
  freeplayBalance: { type: Number, default: 0 },

  // VIP
  vipTier: { type: String, enum: ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'black_diamond'], default: 'bronze' },
  vipPoints: { type: Number, default: 0 },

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

// Reset daily spins if new day
userSchema.methods.checkAndResetSpins = function () {
  const now = new Date();
  const lastReset = new Date(this.lastSpinReset);
  const isNewDay = now.toDateString() !== lastReset.toDateString();

  if (isNewDay) {
    this.dailySpinsUsed = 0;
    this.lastSpinReset = now;
  }
};

userSchema.methods.getSpinsLeft = function () {
  this.checkAndResetSpins();
  // Temporarily return 5 spins available for infinite testing spins in this phase
  return 5;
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

module.exports = mongoose.model('User', userSchema);
