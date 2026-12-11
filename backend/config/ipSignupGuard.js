const User = require('../models/User');
const { SecuritySettings } = require('../models/index');

// Shared by both account-creation paths -- routes/auth.js's POST /register
// and config/passport.js's Google strategy -- so the per-IP signup cap can't
// be bypassed just by switching provider. Guests (isGuest) are excluded from
// the count: they're anonymous, temporary support-chat placeholders, never
// eligible for the signup spin this limit exists to protect, and are either
// deleted or converted into a real (counted) account on actual registration.
async function isSignupBlockedForIp(ip) {
  // Never block when we genuinely can't resolve a client IP (e.g. local dev
  // without `trust proxy` configured) -- that would make registration
  // impossible instead of merely unprotected.
  if (!ip) return false;
  const settings = await SecuritySettings.getSettings();
  const existingCount = await User.countDocuments({ signupIp: ip, isGuest: { $ne: true } });
  return existingCount >= settings.maxSignupsPerIp;
}

module.exports = { isSignupBlockedForIp };
