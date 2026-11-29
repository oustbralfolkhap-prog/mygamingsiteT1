// Minimal service worker whose only job is to satisfy PWA installability
// criteria (a registered SW with a fetch handler) -- NOT to cache anything
// that could go stale on a real-money site.
//
// Deliberately does NOT cache:
//  - /api/* responses (wallet balances, game state, session -- must always
//    be live)
//  - navigation requests (the app shell / index.html -- always fetched
//    fresh so route/branding changes show up immediately, no "stuck on an
//    old build" complaints)
//
// Only Vite's content-hashed /assets/*.js /assets/*.css files are cached --
// safe because the filename itself changes whenever the content does, so a
// cached entry can never go stale under a different name.

const CACHE_NAME = 'fortune-palace-static-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') return;
  if (!url.pathname.startsWith('/assets/')) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
  );
});
