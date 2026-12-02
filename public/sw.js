/* Service worker: o app abre mesmo sem internet (rede primeiro, cache quando offline). /api nunca passa pelo cache. */
const CACHE = 'minha-rotina-v3';
const SHELL = ['/', '/legacy/engine.html?embed=1', '/legacy/cloud.js', '/legacy/actions.js', '/legacy/briefing-extra.js', '/manifest.json', '/icons/icon-192.png', '/icons/icon.svg'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: u.pathname === '/' }).then(r => r || caches.match('/'))));
});
