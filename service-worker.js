const CACHE_NAME = 'joinprojectsol-community-preview-v8';
const CACHE_PREFIX = 'joinprojectsol-community-preview-';
const APP_SHELL = [
  './', './index.html', './offline.html', './404.html',
  './styles.css', './app.js', './manifest.webmanifest',
  './mission-consult.webp', './mission-robot.webp',
  './icon-192.png', './icon-512.png', './favicon.svg', './social-card.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Time-sensitive data must not be served from a service-worker cache.
  if (url.pathname === new URL('./community-events.json', self.registration.scope).pathname) {
    event.respondWith(fetch(request, {cache: 'no-store'}).catch(() => new Response('', {status: 503, statusText: 'Bulletin unavailable'})));
    return;
  }
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, fresh.clone());
        }
        return fresh;
      } catch {
        return (await caches.match(request)) || (await caches.match('./offline.html')) || new Response('Offline', {status:503});
      }
    })());
    return;
  }
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response && response.status === 200 && response.type === 'basic') {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
