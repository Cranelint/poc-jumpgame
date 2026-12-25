// Testspieler: spielt ganze Nächte im Browser, ohne zu zeichnen, und prüft die Abnahmekriterien.
//   node tests/bot.js            alle Prüfungen
//   node tests/bot.js --table    zusätzlich die Tabelle je Karte und Spielweise
// Braucht Playwright (npm i -D playwright). Die Spielweisen:
//   tool  kauft nur Soforthilfe (Greifer, Lampe, Sprüche, Streife ...)  care  kauft nur Vorbeugen (Streetwork, Körbe, Wand ...)
//   mute  spricht niemanden an und ruft keine Streife                 idle  tut nichts
//   mix   kauft beides abwechselnd                                    none  spielt, kauft aber nichts
const { chromium } = require('playwright'), serve = require('./server');

// Läuft im Browser: eine Nacht mit einer Spielweise, gibt das Ergebnis zurück
function night({ map, seed, style, endless, event, maxWaves, pace, shop, hero }) {
  useMap(map); S = newGame('play', seed, endless, event, hero || 'fritz'); trail = [];
  const lamp = style !== 'mute' && style !== 'idle', log = [], fx = () => {};
  const SHOPPING = { tool: ['grab', 'lamp', 'talk', 'patrol', 'scooter', 'akku', 'scrub'], care: ['street', 'bins', 'wall', 'hood', 'club', 'sweep'], mute: ['grab', 'scooter', 'bins', 'scrub', 'sweep', 'club', 'wall'], idle: [], none: [],
    mix: ['street', 'grab', 'bins', 'lamp', 'wall', 'talk', 'hood', 'scooter', 'club', 'patrol', 'sweep', 'akku', 'scrub'] }[style] || shop;
  // Standplatz neben etwas, das in einer Wand sitzt oder im Weg steht
  const beside = o => { for (const [dx, dy] of [[0, 0], [0, 9], [0, -9], [9, 0], [-9, 0], [0, 14], [8, 9], [-8, 9]]) { const x = o.x + dx, y = o.y + dy; if (free(x, y) && M.reach[cellOf(x, y)]) return { x, y }; } return null; };
  let field = null, goal = null, steps = 0;
  const input = () => {
    const p = S.p, none = { x: 0, y: 0, light: false, call: false };
    if (style === 'idle' || steps % 100 >= pace * 100) return none; // pace: Anteil der Zeit, in der gespielt wird. Der Rest ist Zögern.
    const open = lamp ? S.kids.filter(k => !k.gone && !k.ok) : [];
    // Jemand in Reichweite der Lampe: hinleuchten und langsam darauf zugehen
    const near = open.filter(k => Math.hypot(k.x - p.x, k.y - p.y) < stats(S).beam * 0.8 && sees(p.x, p.y - 2, k.x, k.y - 2)).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (near && !p.empty) { const d = Math.hypot(near.x - p.x, near.y - p.y) || 1, k = d > 40 ? 1 : 0.2; return { x: (near.x - p.x) / d * k, y: (near.y - p.y) / d * k, light: true, call: false }; }
    if (steps % 15 === 0 || !field) {
      const jobs = [...S.litter.filter(l => l.kind !== 'tag' && !l.big), ...S.litter.filter(l => l.kind === 'tag' || l.big).map(beside), ...S.bins.filter(b => b.fill >= stats(S).binCap - 2).map(beside), ...S.radios];
      const points = [...(open.length && !p.empty ? open : []), ...jobs.filter(Boolean)];
      field = points.length ? flow(points) : null;
    }
    const call = lamp && style !== 'care' && S.calls > 0 && !S.cops.length && load(S) > 40;
    if (!field) return { ...none, call };
    const cell = cellOf(p.x, p.y), v = field[cell];
    if (!(v > 0)) return { ...none, call };
    const next = [cell - 1, cell + 1, cell - M.gw, cell + M.gw].find(n => field[n] === v - 1);
    if (next === undefined) return { ...none, call };
    const [tx, ty] = anchor(next), d = Math.hypot(tx - p.x, ty - p.y) || 1;
    return { x: (tx - p.x) / d, y: (ty - p.y) / d, light: false, call };
  };
  for (;;) {
    while (S.mode === 'play') { step(S, input(), fx); steps++; }
    if (S.mode !== 'shop' || (maxWaves && S.wave >= maxWaves)) break;
    for (let bought = true; bought;) { bought = false; for (const id of SHOPPING) if ((id !== 'patrol' || S.wave % 2 === 0) && buy(S, id) === 'ok') { bought = true; break; } }
    log.push(load(S));
    S.wait = 0; nextWave(S);
  }
  const out = { map, seed, style, mode: S.mode, wave: S.wave, points: points(S), peak: S.peak, open: load(S), picked: S.picked, helped: S.helped, emptied: S.emptied, reported: S.reported, art: S.art, talked: S.talked, binned: S.binned, inClub: S.inClub, swept: S.swept, raves: S.raves, coins: S.coins, up: S.up, perWave: log,
    left: { loose: S.litter.filter(l => l.kind !== 'tag' && !l.big).length, tags: S.litter.filter(l => l.kind === 'tag').length, bulky: S.litter.filter(l => l.big).length, waiting: S.kids.filter(k => !k.gone && !k.ok).length } };
  S = newGame('title', 7, false, 'none');
  return out;
}

module.exports = night;
if (require.main === module) (async () => {
  const site = await serve(), browser = await chromium.launch(), page = await browser.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(site.url); await page.waitForFunction('typeof S === "object" && S.mode === "title"');
  const run = o => page.evaluate(night, { endless: false, event: 'none', maxWaves: 0, pace: 0.7, ...o });
  const MAPS = ['stadt', 'babelsberg', 'stern', 'schlaatz', 'drewitz', 'waldstadt'], SEEDS = [11, 2026, 77777], table = process.argv.includes('--table'), fails = [];
  const check = (ok, what) => { console.log((ok ? 'ok    ' : 'FEHLT ') + what); if (!ok) fails.push(what); };

  // 1 Derselbe Startwert ergibt denselben Nachtplan, unabhängig davon, wie gespielt wird
  const plan = seed => page.evaluate(seed => { useMap('stern'); const G = newGame('play', seed, false, 'none'); return JSON.stringify([1, 2, 3, 4, 5, 6, 7].map(n => planWave(G, n))); }, seed);
  check(await plan(4711) === await plan(4711) && await plan(4711) !== await plan(4712), 'Nachtplan: gleicher Startwert, gleicher Plan; anderer Startwert, anderer Plan');
  const len = await page.evaluate(() => { useMap('stern'); return [1, 2, 3, 99, 12345].map(seed => { const G = newGame('play', seed, false, 'none'); return [1, 2, 3, 4, 5, 6, 7].reduce((sum, n) => sum + planWave(G, n).len, 0) / 60; }); });
  check(len.every(s => s === 315), 'Eine Nacht dauert immer 315 Sekunden (' + len.join(', ') + ')');
  const lots = await page.evaluate(ids => ids.map(id => { useMap(id); const s = sites(); return id + (s.club ? '' : ' ohne Club') + (s.wall ? '' : ' ohne Wand') + (s.bins.length === M.spots.length ? '' : ' Körbe fehlen'); }), MAPS);
  check(lots.every((s, i) => s === MAPS[i]), 'Jede Karte hat Platz für Clubwagen und freie Wand, und einen Korb je Treffpunkt (' + lots.join(', ') + ')');

  // Shop: Die Streife gilt für eine Welle und kostet jedes Mal mehr. Jedes Upgrade lässt sich bis zur letzten Stufe kaufen.
  const shop = await page.evaluate(() => {
    useMap('stern'); const G = newGame('play', 1, true, 'none'), patrol = SHOP.find(i => i.id === 'patrol'), prices = [];
    for (let i = 0; i < 4; i++) { G.coins = 999; prices.push(price(G, patrol)); buy(G, 'patrol'); const twice = buy(G, 'patrol'); endWave(G, () => {}); if (i === 0) prices.push(twice, G.patrol); G.wait = 0; nextWave(G); }
    G.coins = 99999; const full = SHOP.filter(i => i.id !== 'patrol').every(i => { for (let n = 0; n < 9; n++) buy(G, i.id); return G.up[i.id] === i.cost.length && buy(G, i.id) === 'max'; });
    const kinds = new Set(); for (let n = 1; n <= 40; n++) { const e = planWave(G, n).special; if (e) kinds.add(e.kind); }
    return { prices, full, items: SHOP.length, kinds: [...kinds].sort().join() };
  });
  check(shop.prices[1] === 'max' && shop.prices[2] === 0 && shop.prices[0] < shop.prices[3] && shop.prices[3] < shop.prices[4] && shop.prices[4] < shop.prices[5], 'Streife: gilt eine Welle, zweimal buchen geht nicht, jede Buchung kostet mehr (' + [shop.prices[0], ...shop.prices.slice(3)].join(', ') + ' Taler)');
  check(shop.full && shop.items === 13, 'Alle zwölf Upgrades lassen sich bis zur letzten Stufe kaufen');
  check(shop.kinds === 'rave,run,sweep', 'Seltene Ereignisse im Nachtplan: Rave, Lauftreff und Kehrmaschine (' + shop.kinds + ')');

  // 2 Spielweisen auf allen Karten
  const rows = [];
  for (const style of ['tool', 'care', 'mix', 'mute', 'idle']) for (const map of MAPS) for (const seed of SEEDS) rows.push(await run({ map, seed, style }));
  const of = style => rows.filter(r => r.style === style), wins = style => of(style).filter(r => r.mode === 'win').length, avg = (list, key) => Math.round(list.reduce((n, r) => n + r[key], 0) / list.length);
  if (table) for (const style of ['tool', 'care', 'mix', 'mute', 'idle']) for (const map of MAPS) {
    const list = of(style).filter(r => r.map === map);
    console.log(style.padEnd(5), map.padEnd(11), 'Siege', list.filter(r => r.mode === 'win').length + '/' + list.length, 'Welle', list.map(r => r.wave).join(','), 'Punkte', avg(list, 'points'), 'Spitze', list.map(r => r.peak).join(','), 'angesprochen', avg(list, 'talked'), 'geholfen', avg(list, 'helped'), 'Körbe', avg(list, 'emptied'), 'Bilder', avg(list, 'art'), 'Club', avg(list, 'inClub'), 'gekehrt', avg(list, 'swept'), 'Raves', avg(list, 'raves'), 'Taler übrig', avg(list, 'coins'));
  }
  const total = MAPS.length * SEEDS.length;
  check(wins('tool') >= total * 0.8, `Nur Soforthilfe: Eine Nacht ist zu gewinnen (${wins('tool')}/${total})`);
  check(wins('care') >= total * 0.8, `Nur Vorbeugen: Eine Nacht ist zu gewinnen (${wins('care')}/${total})`);
  check(wins('mute') >= total * 0.5, `Ohne jemanden anzusprechen bleibt die Nacht spielbar (${wins('mute')}/${total} Siege, im Schnitt bis Welle ${avg(of('mute'), 'wave')})`);
  check(wins('idle') === 0, `Wer nichts tut, verliert (${total - wins('idle')}/${total} Niederlagen, im Schnitt in Welle ${avg(of('idle'), 'wave')})`);

  // Jede Figur kann eine Nacht gewinnen
  const heroes = [];
  for (const hero of ['fritz', 'atze', 'lotte', 'dino']) for (const seed of SEEDS) heroes.push({ hero, ...await run({ map: 'stern', seed, style: 'mix', hero }) });
  const heroWins = ['fritz', 'atze', 'lotte', 'dino'].map(h => h + ' ' + heroes.filter(r => r.hero === h && r.mode === 'win').length + '/' + SEEDS.length);
  check(heroWins.every(s => !s.endsWith(' 0/' + SEEDS.length) && !s.endsWith(' 1/' + SEEDS.length)), 'Jede der vier Figuren gewinnt die Nacht am Stern (' + heroWins.join(', ') + ')');

  // 3 Endlos: Ohne Vorbeugen kippt es früher als mit
  const endless = [];
  for (const style of ['tool', 'care', 'mix', 'none']) for (const map of ['stern', 'drewitz']) for (const seed of SEEDS) endless.push(await run({ map, seed, style, endless: true, maxWaves: 40 }));
  const reach = style => avg(endless.filter(r => r.style === style), 'wave');
  console.log('      Endlos, erreichte Welle im Schnitt: Soforthilfe ' + reach('tool') + ', Vorbeugen ' + reach('care') + ', gemischt ' + reach('mix') + ' (' + endless.filter(r => r.style === 'mix').map(r => r.wave).join(',') + ')');
  check(reach('mix') >= reach('tool') && reach('mix') >= reach('care'), 'Endlos: Gemischt kaufen kommt mindestens so weit wie eine reine Linie');
  check(reach('none') < reach('tool') && reach('none') < reach('care'), 'Endlos: Wer nichts kauft, kommt weniger weit (' + reach('none') + ')');
  check(errors.length === 0, 'Keine Fehler in der Konsole' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close(); site.close();
  if (fails.length) { console.log('\n' + fails.length + ' Prüfung(en) nicht bestanden'); process.exit(1); }
  console.log('\nAlle Prüfungen bestanden');
})();
