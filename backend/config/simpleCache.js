// In-memory, per-instance TTL cache for public read endpoints that are hit
// by every visitor but only change on an infrequent admin action (games
// catalog, bonus rates, homepage stats). Deliberately NOT shared across
// Railway's multiple instances like config/mongoRateLimitStore.js -- a stale
// cache entry on one instance for a few seconds is harmless for this kind of
// data, and a per-instance cache needs no network round trip at all to read,
// which is the whole point (cutting load off the MongoDB free tier, not
// trading one DB round trip for a cross-instance one).
const store = new Map();

function getCached(key) {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCached(key, value, ttlMs) {
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
}

// Clears one exact key, or every key under a namespace (e.g. invalidate('games:')
// after any game-credential write, since a single write can't easily tell
// which cached category/search variants it affects).
function invalidate(keyOrPrefix) {
  if (store.has(keyOrPrefix)) {
    store.delete(keyOrPrefix);
    return;
  }
  for (const k of store.keys()) {
    if (k.startsWith(keyOrPrefix)) store.delete(k);
  }
}

module.exports = { getCached, setCached, invalidate };
