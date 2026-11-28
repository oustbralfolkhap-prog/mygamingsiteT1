const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;
const MongoRateLimitStore = require('../config/mongoRateLimitStore');

// Dedicated, tighter limiter for money-moving endpoints (withdrawal requests,
// deposit submissions, in-game add-score/withdraw). Keyed by user id (falling
// back to IP if somehow unauthenticated) rather than the shared per-IP
// generalLimiter, so a single compromised/malicious account can't hammer
// these endpoints just because its IP has budget left from unrelated traffic.
// Must run AFTER `protect` on the route so req.user is available.
//
// Shared-store fix matters most here of all the limiters in this app: this
// gates real money movement, so "10 per instance" instead of "10 total" on
// production's multi-instance deployment is the one that actually costs money.
const financialLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => (req.user?._id ? req.user._id.toString() : ipKeyGenerator(req.ip)),
  message: { success: false, message: 'Too many requests, please slow down and try again shortly.' },
  store: new MongoRateLimitStore('financial')
});

module.exports = financialLimiter;
