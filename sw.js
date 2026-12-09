/* Service Worker - Valdicecina Republic PWA */
const CACHE_VERSION = 'vcr-pwa-v2.0.31';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const APP_SHELL_ASSETS = [
  './',
  './index.html',
  './404.html',
  './privacy.html',
  './manifest.webmanifest',
  './favicon.ico',
  './icons/apple-touch-icon-v3.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/cinghiale.jpg',
  './js/config.js',
  './js/storage-cloud.js',
  './js/auth.js',
  './js/map.js',
  './js/piazza-passport.js',
  './js/admin.js',
  './js/app.js'
];

const STABLE_CDN_HOSTS = [
  'cdnjs.cloudflare.com',
  'cdn.jsdelivr.net',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      await Promise.allSettled(
        APP_SHELL_ASSETS.map(async (assetUrl) => {
          try {
            const request = new Request(assetUrl, { cache: 'reload' });
            const response = await fetch(request);
            if (response && response.ok) {
              await cache.put(assetUrl, response);
            }
          } catch (_) {
            // Asset non raggiungibile in fase di installazione: verrà salvato a runtime
          }
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith(CACHE_VERSION))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isApiOrRealtimeRequest(urlObj) {
  return (
    urlObj.pathname.includes('/rest/v1/') ||
    urlObj.pathname.includes('/auth/v1/') ||
    urlObj.pathname.includes('/realtime/v1/') ||
    urlObj.hostname.endsWith('.supabase.co') ||
    urlObj.hostname.endsWith('.firebaseio.com') ||
    (urlObj.hostname.endsWith('.googleapis.com') && urlObj.pathname.includes('/v1/'))
  );
}

function isSameOriginAsset(urlObj) {
  return urlObj.origin === self.location.origin;
}

function isCacheableExternalAsset(urlObj) {
  return STABLE_CDN_HOSTS.includes(urlObj.hostname);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const urlObj = new URL(request.url);
  if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(async () => {
          const cachedPage = await caches.match(request);
          if (cachedPage) return cachedPage;
          const cachedIndex = await caches.match('./index.html');
          if (cachedIndex) return cachedIndex;
          const cachedRoot = await caches.match('./');
          if (cachedRoot) return cachedRoot;
          return new Response(
            '<!DOCTYPE html><html lang="it"><meta charset="utf-8"><title>VCR Offline</title><body style="font-family:sans-serif;background:#F7F3EA;color:#1E1B18;padding:2rem;"><h1>Val di Cecina Republic</h1><p>Connessione assente e pagina non ancora salvata in cache. Ricollegati alla rete per sincronizzare.</p></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  if (isApiOrRealtimeRequest(urlObj)) {
    event.respondWith(
      fetch(request).catch(() =>
        new Response(
          JSON.stringify({ offline: true, error: 'NETWORK_UNAVAILABLE', message: 'Modalità offline VCR attiva' }),
          { status: 503, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
        )
      )
    );
    return;
  }

  if (isSameOriginAsset(urlObj)) {
    event.respondWith(
      caches.match(request).then((cachedRes) => {
        const networkPromise = fetch(request)
          .then((networkRes) => {
            if (networkRes && networkRes.ok) {
              const copy = networkRes.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return networkRes;
          })
          .catch(() => cachedRes);

        return cachedRes || networkPromise;
      })
    );
    return;
  }

  if (isCacheableExternalAsset(urlObj)) {
    event.respondWith(
      caches.match(request).then((cachedRes) => {
        const networkPromise = fetch(request)
          .then((networkRes) => {
            if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
              const copy = networkRes.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return networkRes;
          })
          .catch(() => cachedRes);

        return cachedRes || networkPromise;
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((networkRes) => {
        if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
          const copy = networkRes.clone();
          caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return networkRes;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        return cached || new Response('', { status: 504, statusText: 'Offline Tile Unavailable' });
      })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
