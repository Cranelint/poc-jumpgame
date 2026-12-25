// Rauchtest im Browser: klickt einmal durch alle Menüs, auf iPad, iPhone und mit Tastatur.
//   node tests/smoke.js            prüft nur
//   SHOTS=/tmp/bilder node tests/smoke.js   legt zusätzlich Bildschirmfotos ab
//   BASE=https://beispiel.de/spiel/ node tests/smoke.js   prüft eine veröffentlichte Fassung statt der lokalen Dateien
// Braucht Playwright (npm i -D playwright).
const { chromium, devices } = require('playwright'), serve = require('./server'), fs = require('fs');
const HEROES = ['fritz', 'atze', 'lotte', 'dino'];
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
  // Figur wählen: Der Knopf blättert durch alle vier und landet wieder beim Alten Fritz
  const seen = []; for (let i = 0; i < 4; i++) { await press('hero'); seen.push(await page.evaluate(() => ui.hero)); }
  check(seen.join() === 'atze,lotte,dino,fritz', name + ': Der Figurenknopf blättert durch Atze, Lotte, Dino und zurück zu Fritz');
  const hero = HEROES[options.viewport.width % 4]; for (let i = 0; i < HEROES.indexOf(hero); i++) await press('hero'); await shot('1b-figur');
  check(await page.locator('#hero').getAttribute('aria-label').then(s => !!s && s.toLowerCase().includes(hero)), name + ': Der Figurenknopf nennt die gewählte Figur (' + hero + ')');
  check(await page.evaluate(() => { const a = el('coffee'); return a.hidden ? H < 198 : a.href === 'https://buymeacoffee.com/birkenbyte' && a.target === '_blank' && a.rel.includes('noopener'); }), name + ': Kaffee-Link steht im Hauptmenü und öffnet eine neue Seite');
  await press('night'); await page.waitForSelector('#maps:not([hidden])'); await shot('2-karten');
  await press('map-stern'); await page.waitForSelector('#helpmenu:not([hidden])'); await shot('3-einfuehrung');
  await press('go'); await page.waitForFunction('S.mode === "play"');
  await forward(1500); await page.waitForTimeout(150); await shot('4-spiel');
  check(await page.evaluate(() => S.groups.length > 0 && S.bins.length === M.spots.length), name + ': Gruppen sind da, an jedem Treffpunkt steht ein Korb');
  check(await page.evaluate(hero => S.hero === hero && save.hero === hero, hero), name + ': Gespielt wird mit der gewählten Figur, die Wahl ist gespeichert');
  check(await page.evaluate(() => !sound.ctx || sound.ctx.state !== 'running' || sound.track === (S.seed0 + S.wave) % TRACKS.length), name + ': Die Musik spielt das Stück dieser Welle');

  // Ende der Welle: Karte, Heft, Shop
  await page.evaluate(() => { card(S, 'korb'); card(S, 'sperr'); S.coins = 300; S.waveT = S.cur.len - 2; });
  await page.waitForSelector('#cardmenu:not([hidden])'); await shot('5-karte');
  await press('more'); await page.waitForSelector('#heft:not([hidden])'); await shot('6-heft');
  check(await page.locator('#card-korb').innerText().then(s => s.includes('402,0 Tonnen') && s.includes('Grenze der Zahl') && s.includes('Spielmodell')), name + ': Karte im Heft zeigt Zahl, Grenze und Spielmodell');
  check(await page.locator('#heftlist article.locked').count() === 9, name + ': neun Karten sind noch verdeckt');
  check(await page.evaluate(() => { const h = el('heft'); h.scrollTop = 400; return h.scrollTop > 0; }), name + ': Das Heft lässt sich scrollen');
  await press('heftclose'); await page.waitForSelector('#shop:not([hidden])'); await shot('7-shop');
  check(await page.locator('#shop button').count() === 14 && await page.evaluate(() => [...document.querySelectorAll('#shop button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; })), name + ': Alle 13 Angebote und „Weiter“ passen auf den Bildschirm');
  const first = await page.evaluate(() => price(S, SHOP.find(i => i.id === 'patrol')));
  for (const id of ['club', 'wall', 'street', 'patrol', 'sweep', 'bins', 'hood', 'talk']) await press('buy-' + id);
  check(await page.evaluate(() => S.up.club === 1 && S.up.wall === 1 && S.up.street === 1 && S.up.sweep === 1 && S.up.bins === 1 && S.up.hood === 1 && S.up.talk === 1 && S.patrol === 1), name + ': Club, Wand, Streetwork, Kehrmaschine, Körbe, Nachbarschaft, Sprüche und Streife lassen sich kaufen');
  check(await page.evaluate(first => price(S, SHOP.find(i => i.id === 'patrol')) > first, first) && await page.locator('#buy-patrol').getAttribute('aria-label').then(s => /gebucht/i.test(s || '')), name + ': Die Streife ist für diese Welle gebucht, die nächste kostet mehr');
  await shot('7b-gekauft');
  await press('next'); await page.waitForFunction('S.mode === "play" && S.wave === 2');
  await page.evaluate(() => { const d = door(); S.p.x = d.x - 20; S.p.y = d.y + 12; S.art = 4; }); await forward(240); await page.waitForTimeout(150); await shot('8-angebote');
  check(await page.evaluate(() => S.workers.length === 1 && S.cops.length === 2 && S.sweepers.length === 1), name + ': Streetwork, Streife und Kehrmaschine sind im Stadtteil unterwegs');
  // Seltenes Ereignis: ein spontaner Rave am nächsten freien Treffpunkt
  await page.evaluate(() => { S.cur.special = { kind: 'rave', t: S.waveT + 2, spot: 0, g: 0, size: 6 }; }); await forward(60);
  check(await page.evaluate(() => S.groups.some(o => o.rave) && S.kids.filter(k => k.rave).length === 6), name + ': Ein spontaner Rave zieht sechs Leute an einen Treffpunkt');
  await page.evaluate(() => { const o = S.groups.find(o => o.rave); S.p.x = o.x - 30; S.p.y = o.y + 26; }); await forward(20); await page.waitForTimeout(150); await shot('8b-rave');
  if (!touch) { // Tastatur: laufen, Pause, weiter
    const x = await page.evaluate(() => S.p.x);
    await page.locator('#c').focus(); await page.keyboard.down('ArrowRight'); await page.waitForTimeout(400); await page.keyboard.up('ArrowRight');
    check(await page.evaluate(x => S.p.x > x + 5, x), name + ': Pfeiltaste bewegt die Spielfigur');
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
  check(await page.locator('#heft .foot a[href="https://birkenbyte.com/impressum/"]').count() === 1 && await page.locator('#heft .foot a[href="https://birkenbyte.com/potsdam-bei-nacht/datenschutz/"]').count() === 1, name + ': Im Heft stehen Impressum und Datenschutz');
  for (const file of ['quellen.html', 'ueber.html']) { const res = await page.goto(url + file); check(res.status() === 200 && await page.locator('h1').count() === 1, name + ': ' + file + ' lädt'); if (file === 'quellen.html') { await shot('12-quellen'); check(await page.locator('li').count() === 42, name + ': 42 Entdeckungen mit Quelle'); }
    else check(await page.locator('a[href="https://birkenbyte.com/impressum/"]').count() === 1 && await page.locator('a[href="https://birkenbyte.com/potsdam-bei-nacht/datenschutz/"]').count() === 1 && await page.locator('a[href="https://birkenbyte.com/potsdam-bei-nacht/support/"]').count() === 1, name + ': Projektseite nennt Impressum, Datenschutz und Hilfe'); }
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
