const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;

// Dedicated, tighter limiter for money-moving endpoints (withdrawal requests,
// deposit submissions, in-game add-score/withdraw). Keyed by user id (falling
// back to IP if somehow unauthenticated) rather than the shared per-IP
// generalLimiter, so a single compromised/malicious account can't hammer
// these endpoints just because its IP has budget left from unrelated traffic.
// Must run AFTER `protect` on the route so req.user is available.
const financialLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator: (req) => (req.user?._id ? req.user._id.toString() : ipKeyGenerator(req.ip)),
  message: { success: false, message: 'Too many requests, please slow down and try again shortly.' }
});

module.exports = financialLimiter;
