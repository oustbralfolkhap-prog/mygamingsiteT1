const rateLimit = require('express-rate-limit');

// Dedicated, tighter limiters for the specific auth endpoints an attacker
// would actually brute-force (login, and the password-reset request/submit
// pair) -- previously these shared the generic 20-requests/15min authLimiter
// with registration and OTP resend, which gave a credential-stuffing attempt
// the same budget as a user double-clicking "sign up". Keyed by IP (not by
// email/account) so a single attacker can't just rotate target emails to
// dodge a per-account limit, and because the account may not exist yet.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: { success: false, message: 'Too many login attempts. Please try again in a few minutes.' }
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6,
  message: { success: false, message: 'Too many password reset attempts. Please try again in a few minutes.' }
});

module.exports = { loginLimiter, passwordResetLimiter };
