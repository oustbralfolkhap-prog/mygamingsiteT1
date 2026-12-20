const User = require('../models/User');
const { SignupLimitSettings } = require('../models/index');

// Checks whether a signup attempt should be blocked under the admin's
// configured per-device / per-IP caps (see the admin panel's "Signup
// Protection" page) -- blocking once either signal already has that many
// real accounts stops the same person farming the one-time signup free
// spin with throwaway emails. Guests never count toward either count,
// since they aren't a signup at all. Returns enough detail for the caller
// to both decide and log why.
async function checkSignupLimit({ deviceId, ip }) {
  const settings = await SignupLimitSettings.getSettings();
  const deviceEnabled = settings.deviceLimitEnabled !== false;
  const ipEnabled = settings.ipLimitEnabled !== false;

  const [deviceCount, ipCount] = await Promise.all([
    deviceEnabled && deviceId ? User.countDocuments({ deviceId, role: 'user', isGuest: { $ne: true } }) : 0,
    ipEnabled && ip ? User.countDocuments({ signupIp: ip, role: 'user', isGuest: { $ne: true } }) : 0
  ]);

  const byDevice = deviceEnabled && !!deviceId && deviceCount >= settings.maxSignupsPerDevice;
  const byIp = ipEnabled && !!ip && ipCount >= settings.maxSignupsPerIp;

  return {
    blocked: byDevice || byIp,
    byDevice,
    byIp,
    deviceCount,
    ipCount,
    maxSignupsPerDevice: settings.maxSignupsPerDevice,
    maxSignupsPerIp: settings.maxSignupsPerIp
  };
}

module.exports = { checkSignupLimit };
