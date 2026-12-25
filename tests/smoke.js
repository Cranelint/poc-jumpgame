// Rauchtest im Browser: klickt einmal durch alle Menüs, auf iPad, iPhone und mit Tastatur.
//   node tests/smoke.js            prüft nur
//   SHOTS=/tmp/bilder node tests/smoke.js   legt zusätzlich Bildschirmfotos ab
//   BASE=https://beispiel.de/spiel/ node tests/smoke.js   prüft eine veröffentlichte Fassung statt der lokalen Dateien
// Braucht Playwright (npm i -D playwright).
const { chromium, devices } = require('playwright'), serve = require('./server'), fs = require('fs');
const shots = process.env.SHOTS; if (shots) fs.mkdirSync(shots, { recursive: true });
const fails = [], check = (ok, what) => { console.log((ok ? 'ok    ' : 'FEHLT ') + what); if (!ok) fails.push(what); };

async function tour(browser, url, name, options) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [], touch = !!options.hasTouch;
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const press = id => touch ? page.locator('#' + id).tap() : page.locator('#' + id).click();
  const shot = async step => { if (shots) await page.screenshot({ path: `${shots}/${name}-${step}.png` }); };
  const forward = frames => page.evaluate(n => { const still = { x: 0, y: 0, light: false, call: false }; for (let i = 0; i < n && S.mode === 'play'; i++) step(S, still, fx); }, frames);
  const overload = async () => { // zu viel Müll überall: Die Nacht ist verloren. Eine neue Karte kommt zuerst.
    await page.evaluate(() => { for (let i = 0; i < 90; i++) { const [x, y] = anchor(M.cells[(i * 97) % M.cells.length]); S.litter.push({ x, y, kind: 'can' }); } });
    await page.waitForSelector('#over:not([hidden]), #cardmenu:not([hidden])');
    if (await page.locator('#cardmenu').isVisible()) await press('cardnext');
    await page.waitForSelector('#over:not([hidden])');
  };
  await page.goto(url); await page.waitForFunction('typeof S === "object" && S.mode === "title"');
  await page.waitForSelector('#menu:not([hidden])'); await shot('1-titel');
  await press('night'); await page.waitForSelector('#maps:not([hidden])'); await shot('2-karten');
  await press('map-stern'); await page.waitForSelector('#helpmenu:not([hidden])'); await shot('3-einfuehrung');
  await press('go'); await page.waitForFunction('S.mode === "play"');
  await forward(1500); await page.waitForTimeout(150); await shot('4-spiel');
  check(await page.evaluate(() => S.groups.length > 0 && S.bins.length === M.spots.length), name + ': Gruppen sind da, an jedem Treffpunkt steht ein Korb');

  // Ende der Welle: Karte, Heft, Shop
  await page.evaluate(() => { card(S, 'korb'); card(S, 'sperr'); S.coins = 300; S.waveT = S.cur.len - 2; });
  await page.waitForSelector('#cardmenu:not([hidden])'); await shot('5-karte');
  await press('more'); await page.waitForSelector('#heft:not([hidden])'); await shot('6-heft');
  check(await page.locator('#card-korb').innerText().then(s => s.includes('402,0 Tonnen') && s.includes('Grenze der Zahl') && s.includes('Spielmodell')), name + ': Karte im Heft zeigt Zahl, Grenze und Spielmodell');
  check(await page.locator('#heftlist article.locked').count() === 9, name + ': neun Karten sind noch verdeckt');
  check(await page.evaluate(() => { const h = el('heft'); h.scrollTop = 400; return h.scrollTop > 0; }), name + ': Das Heft lässt sich scrollen');
  await press('heftclose'); await page.waitForSelector('#shop:not([hidden])'); await shot('7-shop');
  for (const id of ['club', 'wall', 'street', 'patrol']) await press('buy-' + id);
  check(await page.evaluate(() => S.up.club === 1 && S.up.wall === 1 && S.up.street === 1 && S.patrol === 2), name + ': Club, Wand, Streetwork und Streife lassen sich kaufen');
  await press('next'); await page.waitForFunction('S.mode === "play" && S.wave === 2');
  await page.evaluate(() => { const d = door(); S.p.x = d.x - 20; S.p.y = d.y + 12; S.art = 4; }); await forward(240); await page.waitForTimeout(150); await shot('8-angebote');
  check(await page.evaluate(() => S.workers.length === 1 && S.cops.length === 2), name + ': Streetwork und Streife laufen durch den Stadtteil');
  if (!touch) { // Tastatur: laufen, Pause, weiter
    const x = await page.evaluate(() => S.p.x);
    await page.locator('#c').focus(); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
    check(await page.evaluate(x => S.p.x > x + 5, x), name + ': Pfeiltaste bewegt Fritz');
    await page.keyboard.press('Escape'); await page.waitForSelector('#pausemenu:not([hidden])'); await shot('9-pause');
    await page.keyboard.press('Escape'); await page.waitForFunction('!paused');
  } else { await press('pause'); await page.waitForSelector('#pausemenu:not([hidden])'); await shot('9-pause'); await press('heft-pause'); await page.waitForSelector('#heft:not([hidden])'); await press('heftclose'); await press('resume'); await page.waitForFunction('!paused'); }

  // Niederlage, dieselbe Nacht noch einmal, Vergleich
  const seed = await page.evaluate(() => S.seed0);
  await overload(); await shot('10-ende');
  await press('same'); await page.waitForFunction('S.mode === "play" && S.wave === 1');
  check(await page.evaluate(seed => S.seed0 === seed, seed), name + ': „Dieselbe Nacht“ startet mit demselben Nachtplan');
  await forward(600); await overload(); await shot('11-vergleich');
  check(await page.evaluate(() => !!ui.prev && ui.prev.key === ui.done.key), name + ': Am Ende stehen beide Verläufe derselben Nacht nebeneinander');
  await press('home'); await page.waitForSelector('#menu:not([hidden])');
  await press('heft-menu'); await page.waitForSelector('#heft:not([hidden])'); await press('heftclose'); await page.waitForSelector('#menu:not([hidden])');
  for (const file of ['quellen.html', 'ueber.html']) { const res = await page.goto(url + file); check(res.status() === 200 && await page.locator('h1').count() === 1, name + ': ' + file + ' lädt'); if (file === 'quellen.html') { await shot('12-quellen'); check(await page.locator('li').count() === 42, name + ': 42 Entdeckungen mit Quelle'); } }
  check(errors.length === 0, name + ': keine Fehler in der Konsole' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await context.close();
}

// Ohne Netz: Der Service Worker hält Spiel, Quellen- und Projektseite bereit. Angemeldet wird er hier von Hand,
// weil das Spiel ihn nur über https anmeldet und der Testserver http spricht.
async function offline(browser, url) {
  const context = await browser.newContext(), page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(url); await page.waitForFunction('typeof S === "object" && S.mode === "title"');
  await page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });
  await page.waitForFunction(() => navigator.serviceWorker.controller); await context.setOffline(true);
  await page.reload(); await page.waitForFunction('typeof S === "object" && S.mode === "title"');
  check(await page.evaluate(() => getComputedStyle(document.body).backgroundColor !== 'rgba(0, 0, 0, 0)' && FACTS && MAPS && true), 'ohne Netz: Spiel lädt samt Aussehen, Karten und Faktenkarten');
  for (const name of ['quellen.html', 'ueber.html']) {
    await page.goto(url + name);
    check((await page.locator('h1').innerText()).length > 0 && await page.evaluate(() => getComputedStyle(document.querySelector('h1')).color === 'rgb(255, 210, 87)'), 'ohne Netz: ' + name + ' lädt samt Aussehen');
  }
  check(!errors.length, 'ohne Netz: keine Fehler' + (errors.length ? ' (' + errors.join('; ') + ')' : ''));
  await context.close();
}

(async () => {
  const base = process.env.BASE, proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const site = base ? { url: base.replace(/\/?$/, '/'), close() {} } : await serve();
  const browser = await chromium.launch(base && proxy ? { proxy: { server: proxy, bypass: '127.0.0.1,localhost' } } : {});
  await tour(browser, site.url, 'ipad', devices['iPad (gen 7)']);
  await tour(browser, site.url, 'ipad-quer', devices['iPad (gen 7) landscape']);
  await tour(browser, site.url, 'iphone', devices['iPhone 13']);
  await tour(browser, site.url, 'rechner', { viewport: { width: 1280, height: 800 } });
  await offline(browser, site.url);
  await browser.close(); site.close();
  if (fails.length) { console.log('\n' + fails.length + ' Prüfung(en) nicht bestanden'); process.exit(1); }
  console.log('\nAlle Prüfungen bestanden');
})();
