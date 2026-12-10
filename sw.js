/* Mecánico247 — Service Worker (PWA)
   - Páginas: red primero; si no hay conexión, copia guardada o /offline.html
   - CSS/JS/imágenes: se sirven rápido desde caché y se actualizan en segundo plano
   - Nunca se guarda: /api/, /admin, /cuenta, /login (datos privados o siempre frescos) */
const VERSION = 'm247-v5';
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;
const PRECACHE = ['/offline.html', '/images/llave-192.png', '/images/llave-512.png', '/images/llave-favicon.svg'];
const NEVER = [/^\/api\//, /^\/admin/, /^\/cuenta/, /^\/login/, /^\/sw\.js$/];
const MAX_RUNTIME = 150;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length > MAX_RUNTIME) await Promise.all(keys.slice(0, keys.length - MAX_RUNTIME).map((k) => cache.delete(k)));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && url.hostname !== 'cdnjs.cloudflare.com') return;
  if (sameOrigin && NEVER.some((r) => r.test(url.pathname))) return;
  if (req.headers.has('Authorization')) return;

  // Navegación: red primero
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok && res.type === 'basic' && !res.redirected) {
          const copy = res.clone();
          caches.open(RUNTIME).then((c) => c.put(req, copy).then(() => trim(c)));
        }
        return res;
      } catch (err) {
        return (await caches.match(req)) || (await caches.match('/offline.html')) || Response.error();
      }
    })());
    return;
  }

  // Recursos estáticos e imágenes: caché primero + actualización en segundo plano
  e.respondWith((async () => {
    const cache = await caches.open(RUNTIME);
    const hit = await cache.match(req);
    const net = fetch(req).then((res) => {
      if (res && (res.ok || res.type === 'opaque')) { cache.put(req, res.clone()).then(() => trim(cache)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  })());
});
