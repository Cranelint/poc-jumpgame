/* Potsdam bei Nacht: macht das Spiel offline spielbar und als App installierbar.
   Online wird immer zuerst das Netz gefragt, damit eine neue Fassung sofort ankommt.
   Ohne Netz, oder wenn es länger als vier Sekunden braucht, kommt die Kopie vom Gerät. */
const CACHE = 'potsdam-nacht-2';
const FILES = ['./', 'index.html', 'art.js', 'maps.js', 'facts.js', 'game.js', 'quellen.html', 'ueber.html', 'manifest.webmanifest', 'icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // die Bestenliste geht immer direkt ins Netz
  const fresh = fetch(e.request).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(url.pathname, copy)); } // ohne ?v=..., damit die Kopie offline gefunden wird
    return res;
  });
  const slow = new Promise((_, fail) => setTimeout(fail, 4000));
  e.respondWith(Promise.race([fresh, slow]).catch(() => caches.match(url.pathname).then(hit => hit || fresh)));
});
