// Minimal offline-caching service worker for the Family Meal Planner PWA.
// Cache-first for the static app shell; bump CACHE_NAME on each deploy to
// invalidate old caches (no fancy invalidation strategy needed for a small
// static app).
const CACHE_NAME = 'family-meal-planner-v10';
const APP_SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './nutrition.js',
  './grocery.js',
  './data/recipes.js',
  './data/ingredients.js',
  './data/fixed-items.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;
      return fetch(event.request).then(response => {
        // Only cache successful same-origin responses (skip the USDA FDC API etc.).
        if (response.ok && new URL(event.request.url).origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
