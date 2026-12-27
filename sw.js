/**
 * Service Worker — NS Pilar - 47 OM (Club Pilaristas)
 * Estrategia:
 * - Network-first para HTML, CSS, JS y data/*.json (prioriza siempre internet
 *   para tener los últimos resultados y cruces; si no hay cobertura, usa caché).
 * - Cache-first para imágenes/iconos locales (carga instantánea).
 * - No intercepta peticiones externas (GitHub API, Google Fonts, mapas, etc.).
 */

'use strict';

const CACHE_NAME = 'ns-pilar-47om-v9';

const PRECACHE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './data/partidos.json',
  './data/partidos-fallback.js',
  './data/encuentros-cruce.js',
  './assets/logo-olimpiada.png',
  './assets/logo-club.png',
  './assets/escudo-colegio.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './assets/qr-app.png',
  './assets/plano-colegio.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_ASSETS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Para assets de imagen/iconos: cache-first
  if (/\.(png|jpg|jpeg|svg|webp|ico)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (cached) =>
          cached ||
          fetch(req).then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  // Para datos (partidos.json con ?v=...) normalizamos la clave sin query string
  const isPartidosJson = url.pathname.endsWith('/data/partidos.json');
  const cacheKey = isPartidosJson ? new Request(`${url.origin}${url.pathname}`) : req;

  // Network-first con respaldo offline desde caché
  event.respondWith(
    fetch(req, { cache: isPartidosJson ? 'no-store' : 'default' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(cacheKey);
        if (cached) return cached;
        if (req.mode === 'navigate') {
          return (await caches.match('./index.html')) || (await caches.match('./'));
        }
        return new Response('Sin conexión', { status: 503, statusText: 'Offline' });
      })
  );
});
