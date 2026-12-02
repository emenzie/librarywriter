/* Library Writer service worker: offline app shell + cached fonts.
   Music is streamed and not cached (too large). Books live in IndexedDB. */
const VERSION = 'lw-v5';
// Paths are relative to the worker's scope (e.g. /librarywriter/ on GitHub Pages).
const SCOPE = self.registration.scope;
const SHELL = ['./', 'manifest.webmanifest', 'icon-192.png', 'favicon-32.png'].map((p) => new URL(p, SCOPE).href);
const INDEX = new URL('./', SCOPE).href;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache the music; let the browser stream it (including range requests).
  if (url.pathname.includes('/music/')) return;

  // Page navigations: network first, fall back to the cached shell (SPA routes).
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(INDEX, copy));
          return res;
        })
        .catch(() => caches.match(INDEX)),
    );
    return;
  }

  // Built assets and Google Fonts: cache first.
  const cacheable =
    url.origin === self.location.origin ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com';
  if (!cacheable) return;

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok || res.type === 'opaque') {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
