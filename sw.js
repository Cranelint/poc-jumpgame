/* Potsdam bei Nacht: macht das Spiel offline spielbar und als App installierbar.
   Online wird immer zuerst das Netz gefragt, damit eine neue Fassung sofort ankommt.
   Ohne Netz, oder wenn es länger als vier Sekunden braucht, kommt die Kopie vom Gerät. */
const CACHE = 'potsdam-nacht-4';
const FILES = ['./', 'spiel.css', 'seiten.css', 'art.js', 'maps.js', 'facts.js', 'game.js', 'quellen.html', 'ueber.html', 'manifest.webmanifest', 'favicon.svg', 'icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable.png'];

// Manche Hoster leiten quellen.html auf /quellen um. Eine umgeleitete Antwort nimmt der Browser für einen Seitenaufruf
// nicht aus dem Speicher an, deshalb wird sie vor dem Ablegen ohne die Umleitung neu verpackt.
const clean = res => !res.redirected ? Promise.resolve(res)
  : res.blob().then(body => new Response(body, { status: res.status, statusText: res.statusText, headers: res.headers }));
const keep = (key, res) => clean(res).then(copy => caches.open(CACHE).then(c => c.put(key, copy)));

self.addEventListener('install', e => e.waitUntil(
  Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).then(res => { if (!res.ok) throw new Error(f + ' ' + res.status); return keep(f, res); })))
    .then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // die Bestenliste geht immer direkt ins Netz
  const fresh = fetch(e.request).then(res => {
    if (res.ok) keep(url.pathname, res.clone()); // ohne ?v=..., damit die Kopie offline gefunden wird
    return res;
  });
  const slow = new Promise((_, fail) => setTimeout(fail, 4000));
  const stored = () => caches.match(url.pathname).then(hit => hit || caches.match(url.pathname + '.html')); // /quellen findet auch quellen.html
  e.respondWith(Promise.race([fresh, slow]).catch(() => stored().then(hit => hit || fresh)));
});
