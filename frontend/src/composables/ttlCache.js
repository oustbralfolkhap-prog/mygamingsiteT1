// Tiny localStorage-backed cache with an expiry, shared by stores that want
// data to survive a page refresh for a while (e.g. games catalog, homepage
// hero stats) instead of refetching every time the SPA boots. Wrapped in
// try/catch throughout since localStorage can throw (private browsing,
// storage disabled/full) -- callers just treat that as a cache miss.

export function readTtlCache(key, ttlMs) {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed.cachedAt !== 'number') return null
    if (Date.now() - parsed.cachedAt > ttlMs) return null
    return parsed.data
  } catch {
    return null
  }
}

export function writeTtlCache(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify({ data, cachedAt: Date.now() }))
  } catch {
    // Storage unavailable -- the in-memory store state still works fine
    // for the rest of this session, it just won't survive a refresh.
  }
}
