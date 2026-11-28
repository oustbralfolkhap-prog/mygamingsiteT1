const mongoose = require('mongoose');

// Shared-across-instances rate limit counter, backed by the same MongoDB
// Atlas cluster the app already uses -- no new infrastructure (Redis, etc.)
// to provision. Needed because express-rate-limit's default MemoryStore is
// per-process: production runs multiple Railway instances behind one load
// balancer, each with its own separate in-memory counter, so a single IP
// could get `limit * instanceCount` requests through before ever being
// throttled instead of the configured `limit`. Confirmed directly in a load
// test -- hitting the same endpoint repeatedly cycled through several
// instances, each reporting its own fresh "remaining" count.
const hitSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, required: true },
  resetTime: { type: Date, required: true }
});
// TTL index: once resetTime is in the past, Mongo's background TTL monitor
// removes the document (within ~60s, not instantly -- fine, since the
// increment logic below already treats a past resetTime as "start a new
// window" regardless of whether the stale doc has been physically deleted
// yet). This is just disk-space housekeeping, not a correctness dependency.
hitSchema.index({ resetTime: 1 }, { expireAfterSeconds: 0 });
const RateLimitHit = mongoose.models.RateLimitHit || mongoose.model('RateLimitHit', hitSchema);

class MongoRateLimitStore {
  // `prefix` namespaces this limiter's keys within the shared collection so
  // e.g. the login limiter and the register limiter don't clobber each
  // other's counts for the same IP.
  constructor(prefix) {
    this.prefix = prefix;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  _key(key) {
    return `${this.prefix}:${key}`;
  }

  // Atomic read-increment-or-reset in a single findOneAndUpdate using a
  // pipeline update (MongoDB 4.2+) -- avoids the read-then-write race a
  // naive "check if expired, then increment or reset" would have under
  // concurrent requests from the same client.
  async increment(key) {
    const now = new Date();
    const expired = { $or: [{ $eq: ['$resetTime', null] }, { $lte: ['$resetTime', now] }] };
    const doc = await RateLimitHit.findOneAndUpdate(
      { key: this._key(key) },
      [{
        $set: {
          count: { $cond: [expired, 1, { $add: ['$count', 1] }] },
          resetTime: { $cond: [expired, new Date(now.getTime() + this.windowMs), '$resetTime'] }
        }
      }],
      { upsert: true, new: true }
    );
    return { totalHits: doc.count, resetTime: doc.resetTime };
  }

  async decrement(key) {
    await RateLimitHit.updateOne({ key: this._key(key) }, { $inc: { count: -1 } });
  }

  async resetKey(key) {
    await RateLimitHit.deleteOne({ key: this._key(key) });
  }
}

module.exports = MongoRateLimitStore;
