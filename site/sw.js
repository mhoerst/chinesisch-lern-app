const V = 'hanyu-v2';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/app.js', 'js/srs.js', 'js/store.js', 'js/speech.js', 'js/extra.js', 'js/logic.js', 'js/more.js', 'data/drills.js', 'data/comps.js', 'vendor/hanzi-writer-data-ARPHICPL.txt', 'vendor/hanzi-writer-LICENSE.txt', 'vendor/makemeahanzi-COPYING.txt', 'data/vocab.js', 'data/grammar.js', 'data/strokes.json', 'vendor/hanzi-writer.min.js', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return r; });
    if (hit) { net.catch(() => {}); return hit; }          // cache-first, refresh in background
    return net.catch(() => caches.match('index.html'));
  }));
});
