const rateLimit = require('express-rate-limit');
const MongoRateLimitStore = require('../config/mongoRateLimitStore');

// Dedicated, tighter limiters for the specific auth endpoints an attacker
// would actually brute-force (login, and the password-reset request/submit
// pair) -- previously these shared the generic 20-requests/15min authLimiter
// with registration and OTP resend, which gave a credential-stuffing attempt
// the same budget as a user double-clicking "sign up". Keyed by IP (not by
// email/account) so a single attacker can't just rotate target emails to
// dodge a per-account limit, and because the account may not exist yet.
//
// These are the limiters actually standing between an attacker and
// credential stuffing, so the shared-store fix matters most here: with the
// default per-process store, production's multiple instances would let a
// brute-force attempt through `max * instanceCount` times instead of `max`.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: { success: false, message: 'Too many login attempts. Please try again in a few minutes.' },
  store: new MongoRateLimitStore('login')
});

const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6,
  message: { success: false, message: 'Too many password reset attempts. Please try again in a few minutes.' },
  store: new MongoRateLimitStore('password-reset')
});

// For registration and OTP resend only -- NOT mounted on the whole /api/auth
// router. It used to be (app.use('/api/auth', authLimiter, ...) in
// server.js), which meant GET /me (called on every session bootstrap and
// after any balance-changing action) and POST /logout silently shared this
// same 20-requests/15-minutes budget with the brute-force-prone endpoints.
// A single active player doing a few spins/deposits, or several unrelated
// players behind one shared/NAT'd IP, could burn through 20 requests on
// nothing but routine /me calls and start getting locked out of their own
// session -- a real-traffic bug, not just a heavy-load one. /me and /logout
// now rely on the general 100-req/min limiter instead, same as every other
// authenticated endpoint.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many attempts, please try again later' },
  store: new MongoRateLimitStore('auth')
});

module.exports = { loginLimiter, passwordResetLimiter, authLimiter };
