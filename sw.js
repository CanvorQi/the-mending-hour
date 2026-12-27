// Offline support. Online players always get the latest files; the cache is the fallback.
// Paths are relative so the game works from any GitHub Pages sub-folder.
const PREFIX = 'mendinghour-';
const CACHE = PREFIX + '0.1.0';
const FILES = [
  './', 'index.html', 'style.css', 'manifest.webmanifest', 'icon.svg', 'icon-512.png', 'img/bihune.png',
  'js/main.js', 'js/gl.js', 'js/mesh.js', 'js/items.js', 'js/restore.js', 'js/room.js',
  'js/audio.js', 'js/music.js', 'js/intro.js', 'js/store.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // Other projects on the same github.io origin share this storage: only touch our own caches
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(request.url, { cache: 'no-cache' });
      if (fresh.ok) {
        e.waitUntil(cache.put(request.url, fresh.clone()));
        return fresh;
      }
      return (await cache.match(request, { ignoreSearch: true })) || fresh;
    } catch {
      return (await cache.match(request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
