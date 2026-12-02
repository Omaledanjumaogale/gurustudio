/* GuruStudio service worker — offline shell for the installable studio. */
const CACHE = 'gurustudio-shell-v1';
const PRECACHE = ['/', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE).catch(() => undefined)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

function offline() {
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline — GuruStudio</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#08080a;color:#f4f0e7;font-family:system-ui,sans-serif;text-align:center;padding:24px}div{max-width:340px}h1{font-family:Georgia,serif;font-weight:400;font-size:38px;margin:12px 0 8px}p{color:#85837c;font-size:14px;line-height:1.6}a{color:#d7ff48}</style><div><svg width="40" height="40" viewBox="0 0 40 40" fill="none"><rect width="40" height="40" rx="10" fill="#d7ff48" fill-opacity=".12"/><circle cx="20" cy="19" r="8" stroke="#d7ff48" stroke-width="3" stroke-dasharray="31 12" transform="rotate(28 20 19)"/></svg><h1>You are offline.</h1><p>The studio shell is cached. Reconnect to render, sync or open a new project.</p><a href="/app">Try the workspace</a></div></html>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
}

/* Push notifications — focus or open the linked surface when tapped. */
self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { title: 'GuruStudio', message: event.data ? event.data.text() : '' }; }
  const title = payload.title || 'GuruStudio';
  const options = {
    body: payload.message || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    data: { url: payload.url || '/app' },
    vibrate: [60, 40, 60]
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/app';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    for (const client of clients) { if (client.url.includes(target)) return client.focus(); }
    return self.clients.openWindow(target);
  }));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.startsWith('/.well-known/')) return;
  if (request.headers.has('range')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then((response) => { if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(request, copy)); } return response; }).catch(async () => (await caches.match(request)) ?? (await caches.match('/')) ?? offline()));
    return;
  }
  if (url.pathname.startsWith('/icons/') || url.pathname.startsWith('/_app/immutable/') || url.pathname.endsWith('.woff2')) {
    event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request).then((response) => { if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(request, copy)); } return response; })));
  }
});
