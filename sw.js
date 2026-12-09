// Keeps the app shell available offline. Data always comes fresh from Supabase.
const C = 'da-v1';
const FILES = ['./', 'index.html', 'css/style.css', 'js/config.js', 'js/course.js', 'js/words.js', 'js/store.js', 'js/app.js', 'assets/mascot.png', 'assets/icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); return r }).catch(() => caches.match(e.request)));
});
