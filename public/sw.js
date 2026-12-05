/* Service worker: o app abre mesmo sem internet (rede primeiro, cache quando offline). /api nunca passa pelo cache. */
const CACHE = 'minha-rotina-v7';
const SHELL = ['/', '/legacy/engine.html?embed=1', '/legacy/cloud.js', '/legacy/actions.js', '/legacy/alimentos.js', '/legacy/jarvis.js', '/legacy/briefing-extra.js', '/manifest.json', '/icons/icon-192.png', '/icons/icon.svg'];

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

/* Web Push: notificações mesmo com o app fechado */
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { title: 'Minha Rotina', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Minha Rotina', {
    body: d.body || '', icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: d.tag, renotify: !!d.tag,
    data: { url: d.url || '/', actions: d.actions || [] }, actions: (d.actions || []).map(a => ({ action: a.action, title: a.title })), vibrate: [120, 60, 120], lang: 'pt-BR'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const dd = e.notification.data || {}, act = e.action && (dd.actions || []).find(a => a.action === e.action);
  const url = new URL((act && act.url) || dd.url || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (new URL(url).origin !== self.location.origin) return self.clients.openWindow(url); // WhatsApp e outros links externos
    const w = list.find(c => new URL(c.url).origin === self.location.origin);
    if (w) { w.focus(); return w.navigate ? w.navigate(url) : null; }
    return self.clients.openWindow(url);
  }));
});
