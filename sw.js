/* Service Worker - Valdicecina Republic PWA */
const CACHE_VERSION = 'vcr-pwa-v1.0.0';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  'https://cdn.tailwindcss.com',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js',
  'https://cdn.jsdelivr.net/npm/lucide@0.468.0/dist/umd/lucide.min.js',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      await Promise.allSettled(
        STATIC_ASSETS.map(async (url) => {
          try {
            const req = new Request(url, { mode: 'cors', cache: 'reload' });
            const res = await fetch(req);
            if (res && (res.ok || res.type === 'opaque')) {
              await cache.put(url, res);
            }
          } catch (_) {
            // Ignora asset opzionali non raggiungibili in fase di installazione
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !key.startsWith(CACHE_VERSION))
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

function isStaticOrCdnAsset(urlObj) {
  const pathname = urlObj.pathname || '';
  if (
    pathname.endsWith('.css') ||
    pathname.endsWith('.js') ||
    pathname.endsWith('.svg') ||
    pathname.endsWith('.png') ||
    pathname.endsWith('.jpg') ||
    pathname.endsWith('.jpeg') ||
    pathname.endsWith('.webp') ||
    pathname.endsWith('.woff2') ||
    pathname.endsWith('.webmanifest')
  ) {
    return true;
  }
  return [
    'cdn.tailwindcss.com',
    'cdnjs.cloudflare.com',
    'cdn.jsdelivr.net',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
  ].includes(urlObj.hostname);
}

function isApiOrDatabaseRequest(urlObj) {
  return (
    urlObj.pathname.includes('/rest/v1/') ||
    urlObj.pathname.includes('/auth/v1/') ||
    urlObj.pathname.includes('/realtime/v1/') ||
    urlObj.hostname.endsWith('.supabase.co') ||
    urlObj.hostname.endsWith('.firebaseio.com') ||
    urlObj.hostname.endsWith('.googleapis.com') && urlObj.pathname.includes('/v1/')
  );
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const urlObj = new URL(request.url);

  // Navigazione HTML: network-first con fallback su ./index.html in cache
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(RUNTIME_CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(async () => {
          const cachedIndex = await caches.match('./index.html');
          return cachedIndex || caches.match('./');
        })
    );
    return;
  }

  // API / Database / Auth: network-first con fallback su cache runtime se disponibile
  if (isApiOrDatabaseRequest(urlObj)) {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(RUNTIME_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({ offline: true, message: 'Modalità offline VCR attiva' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        })
    );
    return;
  }

  // Asset statici, icone e CDN: cache-first con aggiornamento in background
  if (isStaticOrCdnAsset(urlObj)) {
    event.respondWith(
      caches.match(request).then((cachedRes) => {
        const networkFetch = fetch(request)
          .then((freshRes) => {
            if (freshRes && (freshRes.ok || freshRes.type === 'opaque')) {
              const copy = freshRes.clone();
              const cacheTarget = urlObj.origin === self.location.origin ? STATIC_CACHE : RUNTIME_CACHE;
              caches.open(cacheTarget).then((c) => c.put(request, copy)).catch(() => {});
            }
            return freshRes;
          })
          .catch(() => cachedRes);

        return cachedRes || networkFetch;
      })
    );
    return;
  }

  // Tile mappa e altre risorse GET: stale-while-revalidate / network con fallback cache
  event.respondWith(
    caches.match(request).then((cachedRes) => {
      return fetch(request)
        .then((networkRes) => {
          if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
            const copy = networkRes.clone();
            caches.open(RUNTIME_CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(() => cachedRes || new Response('', { status: 504, statusText: 'Offline' }));
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

