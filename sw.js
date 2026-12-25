// Hors ligne : tous les fichiers de l'app sont mis en cache à l'installation.
// VERSION et FILES sont écrits par tools/build.mjs.
const VERSION = '2deac0a6a5';
const FILES = ["./","index.html","manifest.webmanifest","css/app.css","js/app.js","js/board.js","js/store.js","js/data.js","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable.png"];
const CACHE = 'seances-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('seances-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c =>
    (await c.match(e.request, { ignoreSearch: true })) ||
    (e.request.mode === 'navigate' && (await c.match('./'))) ||
    fetch(e.request)));
});
