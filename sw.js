// Keeps every file on the phone so the app works offline.
// After changing any file, raise the version number so phones pick up the new copy.
const VERSION = 'memory-19';
const TILES = 'memory-satellite';   // satellite tiles seen before, kept across versions
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'help.txt', 'pi.txt', 'words.txt', 'science.txt', 'geo.bin', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
for (let i = 0; i < 52; i++) FILES.push('cards/' + String(i).padStart(2, '0') + '.png');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== TILES).map(k => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;
  if (url.indexOf('tiles.maps.eox.at') >= 0) {
    e.respondWith(caches.open(TILES).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});