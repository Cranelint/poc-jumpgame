'use strict';
/* Potsdam bei Nacht, Teil 3 von 3: Spiel. Erkundungsspiel in Draufsicht, keine Abhängigkeiten.
   Aufbau: 1 Regeln, 2 Spiellogik, 3 Ton, 4 Bild, 5 Eingabe und Schleife. */

// ---------- 1 Regeln ----------
const SPEED = 1.3, BEAM = 92, HALF = 0.42, BATTERY = 600, LIMIT = 70, SCARE = 42, START_LITTER = 2;
const WAVE_TIME = 75 * 60, NIGHT_WAVES = 5;      // eine Welle dauert 75 Sekunden, „Eine Nacht“ hat fünf davon
const FLOOD_ON = 15 * 60, FLOOD_REST = 30 * 60;  // Flutlicht: Leuchtdauer und Pause danach
const COP_TIME = 11 * 60, COP_SPEED = 2, COP_RANGE = 46, MAX_CALLS = 3;
const SCRUB = 40;                                 // so lange steht man vor einem Graffiti, bis es weg ist
const CLUB_EVERY = [0, 1200, 780, 480];           // Jugendclub: alle 20, 13 oder 8 Sekunden steigt jemand aus
const COFFEE = '';                                // Spendenlink, zum Beispiel von Ko-fi. Leer heißt: kein Link im Menü
// Online-Bestenliste (Supabase, siehe backend/bestenliste.sql). Der Schlüssel ist öffentlich und darf nur
// zwei Funktionen aufrufen: eintragen und die besten Einträge lesen. Ohne url gibt es keine Bestenliste.
const BOARD = { url: 'https://mvejhcifvgjhmucrknlo.supabase.co', key: 'sb_publishable_-qwni9nfdjwE-LIwKzRuyg_cAgfRyVv' };

// Anlässe: dieselbe Karte, andere Nacht
const EVENTS = {
  none: { name: 'NORMALE NACHT', sub: '' },
  silvester: { name: 'SILVESTER', sub: 'BÖLLER UND RAKETEN: MÜLL FÄLLT VOM HIMMEL', first: 5 },
  sommer: { name: 'SOMMERNACHT', sub: 'HELL UND VOLL: EINE GANG MEHR IST UNTERWEGS', first: 4 },
};
const EVENT_IDS = Object.keys(EVENTS);
// Welche Gangs heute unterwegs sind: An Silvester ist die Böller-Bande immer dabei, im Sommer der Grill-Trupp
const gangTypes = S => { const g = EVENTS[S.event].first; return g === undefined ? M.types : [g, ...M.types.filter(t => t !== g)]; };

// Jede Welle wird etwas schwerer
const difficulty = n => ({
  gangs: Math.min(M.maxGangs, 2 + Math.floor(n / 2)),  // gleichzeitig aktive Gangs: eine mehr bei Welle 2, 4, 6 ...
  size: Math.min(6, 3 + Math.floor((n - 1) / 3)),      // Jugendliche pro neuer Gang: einer mehr bei Welle 4, 7, 10
  litter: n < 14 ? 1 - 0.06 * (n - 1) : 0.22 * 0.93 ** (n - 14), // Pause zwischen zwei Teilen Müll, schrumpft immer weiter
  scare: Math.min(120, SCARE + 5 * (n - 1)),           // nötige Leuchtdauer
  speed: Math.min(1.7, 1 + 0.05 * (n - 1)),            // Tempo der Gangs
  pause: Math.max(150, 540 - 45 * (n - 1)),            // Ruhe, bis eine vertriebene Gang ersetzt wird: erst 9, später 2,5 Sekunden
});
// Vorbeugen dämpft die Wellen: Streetwork hält Gangs fern, der Jugendclub bremst den Müll
const rules = S => {
  const D = difficulty(S.wave), u = S.up;
  if (!S.endless) D.litter *= 1.35; // „Eine Nacht“ ist gemächlicher
  if (S.event === 'sommer') { D.gangs = Math.min(M.maxGangs + 1, D.gangs + 1); D.scare *= 0.85; } // laue Nacht: eine Gang mehr, im Hellen flüchten sie aber eher
  D.gangs = Math.max(2, D.gangs - u.street); D.pause *= 1 + 0.35 * u.street;
  D.litter *= 1 + 0.12 * u.club;
  return D;
};

// Shop nach jeder Welle: Kosten je Stufe in Talern. Links Ausrüstung, rechts Vorbeugen (care), in Leserichtung des Rasters
const SHOP = [
  { id: 'scooter', name: 'E-SCOOTER', short: 'SCHNELLER', max: 3, cost: [15, 30, 50] },
  { id: 'street', name: 'STREETWORK', short: 'WENIGER GANGS', max: 3, cost: [20, 40, 65], care: true },
  { id: 'lamp', name: 'GROSSE LAMPE', short: 'LICHT UND AKKU', max: 3, cost: [15, 30, 50] },
  { id: 'club', name: 'JUGENDCLUB', short: 'KIDS STEIGEN AUS', max: 3, cost: [20, 40, 65], care: true },
  { id: 'grab', name: 'MÜLLGREIFER', short: 'GREIFT WEIT', max: 3, cost: [10, 20, 35] },
  { id: 'wall', name: 'LEGALE WAND', short: 'SPRÜHEN DORT', max: 3, cost: [10, 20, 30], care: true },
  { id: 'radio', name: 'POLIZEI-FUNK', short: 'ANRUF +1', max: MAX_CALLS, cost: [25] }, // wird mit jedem Kauf 15 Taler teurer
];
const level = (S, item) => item.id === 'radio' ? S.calls : S.up[item.id];
const price = (S, item) => item.id === 'radio' ? item.cost[0] + 15 * S.radioBuys : item.cost[Math.min(item.cost.length - 1, level(S, item))];
const stats = S => ({
  speed: SPEED * (1 + 0.14 * S.up.scooter),
  beam: BEAM + 20 * S.up.lamp, half: HALF + 0.05 * S.up.lamp,
  battery: BATTERY * (1 + 0.3 * S.up.lamp), charge: 1.6 + 0.25 * S.up.lamp,
  grab: 13 + 9 * S.up.grab,
});

// ---------- 2 Spiellogik (60 Schritte pro Sekunde, der Zustand S ist reines JSON) ----------
// Figuren stoßen mit den Füßen an: Kasten 7 x 5 um den Fußpunkt, so passen sie auch durch eine Lücke von einer Zelle
const free = (x, y) => !M.solidAt(x - 3.5, y - 4) && !M.solidAt(x + 3.4, y - 4) && !M.solidAt(x - 3.5, y) && !M.solidAt(x + 3.4, y);
const rnd = S => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };
const anchor = c => [(c % M.gw) * CELL + 4, Math.floor(c / M.gw) * CELL + 6]; // Fußpunkt mitten in einer Zelle
const cellOf = (x, y) => Math.floor((y - 2) / CELL) * M.gw + Math.floor(x / CELL);

function move(o, dx, dy) {
  let ok = false;
  if (dx && free(o.x + dx, o.y)) { o.x += dx; ok = true; }
  if (dy && free(o.x, o.y + dy)) { o.y += dy; ok = true; }
  return ok;
}
// Laufen mit Ausweichen: Wer frontal an einem Baum oder einer Hausecke hängt, rutscht seitlich zur nächsten Lücke
function walk(o, dx, dy) {
  const x = o.x, y = o.y, moved = move(o, dx, dy), wide = Math.abs(dx) >= Math.abs(dy);
  if (wide ? o.x !== x : o.y !== y) return true;
  if (moved && Math.abs(wide ? dy : dx) > 0.35 * Math.abs(wide ? dx : dy)) return true; // gleitet schon schräg an der Wand entlang
  const way = Math.sign(wide ? dx : dy) * 2, slip = Math.min(1.2, Math.hypot(dx, dy)), lean = Math.sign(wide ? dy : dx) || 1;
  for (const d of [1, 2, 4, 6, 8, 10, 12]) for (const s of [lean, -lean]) {
    const gap = wide ? free(x + way, y + s * d) : free(x + s * d, y + way);
    if (!gap) continue;
    if (wide ? free(o.x, o.y + s * slip) : free(o.x + s * slip, o.y)) { if (wide) o.y += s * slip; else o.x += s * slip; return true; }
  }
  return moved;
}
function sees(ax, ay, bx, by) { // Wasser ist kein Hindernis für Licht und Blicke
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 5);
  for (let i = 1; i < n; i++) if (M.wallAt(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
  return true;
}
// Abstand jeder Zelle zum nächsten Ziel, nur über begehbare Zellen. Danach läuft die Polizei.
function flow(points) {
  const d = new Int16Array(M.gw * M.gh).fill(-1), q = [];
  for (const o of points) { const c = cellOf(o.x, o.y); if (M.reach[c] && d[c] < 0) { d[c] = 0; q.push(c); } }
  for (let h = 0; h < q.length; h++) for (const n of [q[h] - 1, q[h] + 1, q[h] - M.gw, q[h] + M.gw]) if (M.reach[n] && d[n] < 0) { d[n] = d[q[h]] + 1; q.push(n); }
  return d;
}
// Zufälliger erreichbarer Ort in einem Abstand zum Spieler
function place(S, min, max = 1e9) {
  for (let i = 0; i < 80; i++) {
    const [x, y] = anchor(M.cells[Math.floor(rnd(S) * M.cells.length)]), d = Math.hypot(x - S.p.x, y - S.p.y);
    if (d >= min && d <= max) return [x, y];
  }
  return null;
}
const say = (S, lines, frames = 170) => { S.toast = lines; S.toastT = frames; };

function drop(S, g, x, y) {
  if (!free(x, y)) return; // nie in Mauern oder im Wasser
  S.litter.push({ x: Math.round(x), y: Math.round(y), kind: TYPES[g][1] === 'tag' ? 'spray' : TYPES[g][1] }); // Sprayer lassen Dosen fallen
}
// Graffiti landet an der nächsten freien Hauswand. Mit einer legalen Wand sprühen sie immer öfter dort.
function spray(S, k) {
  if (rnd(S) < S.up.wall * 0.34) { k.say = 'AB ZUR LEGALEN WAND'; k.sayT = 110; return; }
  let best = -1, near = 70;
  for (const c of M.walls) {
    const [x, y] = anchor(c), d = Math.hypot(x - k.x, y - k.y);
    if (d < near && !S.litter.some(l => l.kind === 'tag' && l.x === x && l.y === y)) { near = d; best = c; }
  }
  if (best < 0) return drop(S, k.g, k.x, k.y);
  const [x, y] = anchor(best);
  S.litter.push({ x, y, kind: 'tag', v: Math.floor(rnd(S) * 3), scrub: 0 });
}
// Ein Jugendlicher ist weg. War es der letzte, ist die Gang aufgelöst: Taler und voller Akku.
function sendOff(S, k, from, line, fx) {
  k.gone = 1; k.ax = from.x; k.ay = from.y; k.say = line; k.sayT = 90;
  if (S.kids.some(o => o.id === k.id && !o.gone)) return;
  S.gangs.find(o => o.id === k.id).done = true; S.coins += 2; S.p.battery = stats(S).battery; S.p.empty = false;
  say(S, [TYPES[k.g][0] + ' IST WEG!']); fx('calm');
}
function addGang(S, g, [hx, hy], size, fresh = false) {
  const id = S.nextId++, X = hx * T, Y = hy * T;
  const near = () => {
    for (let i = 0; i < 60; i++) { const x = X + (rnd(S) - 0.5) * 90, y = Y + (rnd(S) - 0.5) * 60; if (free(x, y) && M.reach[cellOf(x, y)] && sees(X, Y, x, y)) return [x, y]; }
    return [X, Y];
  };
  S.gangs.push({ id, g, x: X, y: Y, done: false });
  for (let i = 0; i < size; i++) {
    const [x, y] = near();
    S.kids.push({ id, g, x, y, tx: x, ty: y, ax: x, ay: y, rest: rnd(S) * 100, litter: 300 + rnd(S) * 1500, scare: 0, gone: 0, born: fresh ? 40 : 0, step: 0, face: 1, up: false, say: '', sayT: 0 });
  }
  for (let i = 0; i < START_LITTER; i++) drop(S, g, ...near());
}
function newGame(mode, seed = 7, endless = false, event = 'none') {
  const S = {
    mode, seed, endless, event, t: 0, time: 0, wait: 0, wave: 1, waveT: 0, bonus: 0, picked: 0, chased: 0, coins: 0, calls: 1, radioBuys: 0, spawn: 0, nextId: 0,
    area: '', banner: 0, toast: [], toastT: 0, record: false, flash: null,
    up: { scooter: 0, lamp: 0, grab: 0, street: 0, club: 0, wall: 0 }, won: 0, found: [], flood: M.lights.map(() => -FLOOD_REST), cops: [], copT: 0, radios: [],
    p: { x: M.start[0] * T, y: M.start[1] * T, aim: -Math.PI / 2, step: 0, dir: 'up', battery: BATTERY, on: false, empty: false },
    gangs: [], kids: [], litter: [],
  };
  const types = gangTypes(S);
  if (mode === 'title') M.spots.slice(0, 6).forEach((spot, i) => addGang(S, types[i], spot, 3)); // Kulisse für das Menü
  else { // zwei Gangs zum Auftakt, nicht direkt am Start. An besonderen Nächten ist die passende Gang die erste.
    const far = M.spots.filter(([x, y]) => Math.hypot(x * T - S.p.x, y * T - S.p.y) > 200), from = event === 'none' ? seed : 0;
    for (let i = 0; i < 2; i++) addGang(S, types[(from + i) % types.length], far.splice(Math.floor(rnd(S) * far.length), 1)[0], 3);
    say(S, event === 'none' ? ['WELLE 1'] : ['WELLE 1', EVENTS[event].name]);
  }
  return S;
}
const points = S => S.picked + (S.chased + S.won) * 5 + S.found.length * 10;

// Nachschub: Neue Gangs tauchen möglichst außerhalb des Bildes auf, nie zwei am selben Ort
function spawnStep(S, D) {
  S.kids = S.kids.filter(k => k.gone < 110);
  S.gangs = S.gangs.filter(o => !o.done || S.kids.some(k => k.id === o.id));
  const active = S.gangs.filter(o => !o.done);
  if (active.length >= D.gangs) { S.spawn = D.pause; return; }
  if (--S.spawn > 0) return;
  S.spawn = 120;
  const [cx, cy] = camera(S.p.x, S.p.y - 8), away = ([x, y]) => Math.hypot(x * T - S.p.x, y * T - S.p.y);
  const unseen = ([x, y]) => x * T < cx - 70 || x * T > cx + W + 70 || y * T < cy - 60 || y * T > cy + H + 60;
  const apart = M.spots.filter(([x, y]) => !S.gangs.some(o => Math.hypot(o.x - x * T, o.y - y * T) < 90));
  let spots = apart.filter(unseen);
  if (!spots.length) spots = apart.filter(s => away(s) > 130).sort((a, b) => away(b) - away(a)).slice(0, 1); // großes Bild: am fernsten Ort
  const types = gangTypes(S), names = types.filter(g => active.length >= types.length || !active.some(o => o.g === g));
  if (spots.length) addGang(S, names[Math.floor(rnd(S) * names.length)], spots[Math.floor(rnd(S) * spots.length)], D.size, true);
}

// Polizei: zwei Streifen laufen je zu einer Gang und verscheuchen sie aus der Nähe
let trail = []; // Wegfelder der Streifen. Nur ein Zwischenspeicher, gehört nicht zum Spielstand.
function callPolice(S, fx) {
  if (S.cops.length) return;
  if (S.calls <= 0) { say(S, ['KEIN FUNKGERÄT MEHR'], 110); fx('deny'); return; }
  S.calls--; S.copT = COP_TIME; trail = [];
  for (let i = 0; i < 2; i++) { const [x, y] = place(S, 70, 130) || [S.p.x, S.p.y]; S.cops.push({ x, y, gang: -1, step: 0, face: 1, up: false, out: 0, born: 30 }); }
  say(S, ['POLIZEI KOMMT!'], 150); fx('siren');
}
function copStep(S) {
  if (!S.cops.length) return;
  S.copT--;
  const awake = S.kids.filter(k => !k.gone);
  S.cops.forEach((c, i) => {
    if (c.born > 0) c.born--;
    if (c.out) { c.out++; return; }
    if (S.copT <= 0) { c.out = 1; return; }
    if (!awake.some(k => k.id === c.gang)) { // nächste Gang suchen, möglichst nicht die der anderen Streife
      const other = S.cops[1 - i], ids = [...new Set(awake.map(k => k.id))];
      const far = id => { const o = S.gangs.find(g => g.id === id); return Math.hypot(o.x - c.x, o.y - c.y) + (other && other.gang === id && ids.length > 1 ? 1e6 : 0); };
      c.gang = ids.length ? ids.reduce((a, b) => far(a) <= far(b) ? a : b) : -1; trail[i] = null;
    }
    if (c.gang < 0) { c.step = 0; return; }
    if (!trail[i] || (S.t + i * 6) % 12 === 0) trail[i] = flow(awake.filter(k => k.id === c.gang));
    const cell = cellOf(c.x, c.y), d = trail[i][cell];
    if (d <= 0) { c.step = 0; return; } // angekommen oder kein Weg
    const next = [cell - 1, cell + 1, cell - M.gw, cell + M.gw].find(n => trail[i][n] === d - 1);
    const [tx, ty] = anchor(next), e = Math.hypot(tx - c.x, ty - c.y) || 1;
    walk(c, (tx - c.x) / e * COP_SPEED, (ty - c.y) / e * COP_SPEED);
    c.step += 2; if (Math.abs(tx - c.x) > 1) c.face = tx < c.x ? -1 : 1; c.up = ty < c.y - Math.abs(tx - c.x);
  });
  S.cops = S.cops.filter(c => c.out <= 40);
}

function buy(S, id) {
  const item = SHOP.find(i => i.id === id), cost = price(S, item);
  if (level(S, item) >= item.max) return 'max';
  if (S.coins < cost) return 'poor';
  S.coins -= cost;
  if (id === 'radio') { S.calls++; S.radioBuys++; } else S.up[id]++;
  return 'ok';
}
function endWave(S, fx) {
  S.bonus = 3 + S.wave + (S.event === 'silvester' ? 3 : 0); S.coins += S.bonus; // Silvester ist härter und bringt mehr Taler S.p.on = false; S.wait = 50;
  if (!S.endless && S.wave >= NIGHT_WAVES) { S.mode = 'win'; fx('win'); } else { S.mode = 'shop'; fx('wave'); }
}
function nextWave(S) {
  S.wave++; S.waveT = 0; S.mode = 'play'; S.spawn = 0;
  S.p.battery = stats(S).battery; S.p.empty = false;
  if (S.radios.length < 2) { const at = place(S, 160); if (at) S.radios.push({ x: at[0], y: at[1] }); } // ein Funkgerät zum Finden
  say(S, ['WELLE ' + S.wave, difficulty(S.wave).gangs + ' GANGS UNTERWEGS']);
}

const SHOUTS = ['WEG HIER!', 'MEINE AUGEN!', 'LAUFT!', 'WER IST DAS?', 'DER ALTE FRITZ!', 'NIX WIE WEG!'];
const COP_SHOUTS = ['DIE BULLEN!', 'POLIZEI!', 'ABFLUG!', 'NIX WIE WEG!'];
const TALK = ['CHILL MAL', 'SIEHT DOCH KEINER', 'DIGGA...', 'IST DOCH EGAL', 'HAHA!'];
const CLUB_LINES = ['ICH GEH IN DEN CLUB', 'KEIN BOCK AUF STRESS', 'LIEBER KICKERN', 'BIN RAUS, LEUTE'];

function step(S, input, fx) {
  S.t++;
  if (S.mode !== 'play') { if (S.wait > 0) S.wait--; if (S.mode !== 'title') return; }
  const p = S.p, D = rules(S), st = stats(S);
  if (S.mode === 'play') {
    S.time++; S.waveT++;
    spawnStep(S, D);
    if (S.banner > 0) S.banner--;
    if (S.toastT > 0) S.toastT--;

    // Laufen, die Lampe zeigt in Laufrichtung
    const len = Math.hypot(input.x, input.y);
    if (len > 0.15) {
      const k = st.speed * Math.min(1, len) / len, a = Math.atan2(input.y, input.x);
      walk(p, input.x * k, input.y * k);
      const turn = Math.atan2(Math.sin(a - p.aim), Math.cos(a - p.aim));
      p.aim += turn * 0.22; p.step += st.speed * Math.min(1, len);
      p.dir = Math.abs(input.x) > Math.abs(input.y) * 0.9 ? (input.x < 0 ? 'left' : 'right') : input.y < 0 ? 'up' : 'down';
    } else p.step = 0;

    // Akku: leer heißt kurz warten
    if (p.battery <= 0) p.empty = true;
    if (p.empty && p.battery > st.battery * 0.25) p.empty = false;
    const was = p.on;
    p.on = input.light && !p.empty;
    if (p.on !== was) fx('click');
    p.battery = p.on ? p.battery - 1 : Math.min(st.battery, p.battery + st.charge);

    // Einsammeln: Müll bringt Taler, ein Funkgerät einen Anruf bei der Polizei
    S.litter = S.litter.filter(l => {
      if (l.kind === 'tag') { // Graffiti muss man wegschrubben: kurz davor stehen bleiben
        if (Math.abs(l.x - p.x) > 12 || Math.abs(l.y - p.y) > 12) { l.scrub = Math.max(0, l.scrub - 1); return true; }
        if (++l.scrub < SCRUB) return true;
        S.picked++; S.coins += 2; fx('pick'); return false;
      }
      if (Math.abs(l.x - p.x) > st.grab || Math.abs(l.y - p.y) > st.grab - 1) return true;
      S.picked++; S.coins++; fx('pick'); return false;
    });
    S.radios = S.radios.filter(r => {
      if (Math.hypot(r.x - p.x, r.y - p.y) > 14) return true;
      if (S.calls < MAX_CALLS) { S.calls++; say(S, ['FUNKGERÄT GEFUNDEN', 'EIN ANRUF MEHR BEI DER POLIZEI']); } else { S.coins += 8; say(S, ['FUNKGERÄT GEFUNDEN', 'MEHR GEHT NICHT: 8 TALER']); }
      fx('radio'); return false;
    });
    if (input.call) callPolice(S, fx);
    // Silvester: Raketenreste fallen vom Himmel, mit jeder Welle öfter
    if (S.event === 'silvester' && S.time % Math.round(Math.max(240, 500 - 20 * S.wave) * (S.endless ? 1 : 1.3)) === 0) {
      const at = place(S, 30, 240);
      if (at) { S.litter.push({ x: at[0], y: at[1], kind: 'bang' }); S.flash = { x: at[0], y: at[1], t: 16 }; fx('bang'); }
    }
    // Jugendclub: Ab und zu steigt jemand von selbst aus
    if (S.up.club && S.time % CLUB_EVERY[S.up.club] === 0) {
      const awake = S.kids.filter(k => !k.gone && !k.born);
      if (awake.length) {
        const k = awake[Math.floor(rnd(S) * awake.length)], home = S.gangs.find(o => o.id === k.id);
        S.won++; sendOff(S, k, home, CLUB_LINES[Math.floor(rnd(S) * CLUB_LINES.length)], fx); fx('club');
      }
    }

    // Entdeckungen: Wissen, Taler und ein voller Akku
    M.finds.forEach((f, i) => {
      if (S.found.includes(i) || Math.hypot(f.x * T - p.x, f.y * T - p.y) > 26) return;
      S.found.push(i); S.coins += 3; p.battery = st.battery; p.empty = false;
      say(S, [f.name, f.text], 330); fx('find', i);
    });
    // Flutlicht: Schalter berühren, dann ist das Gelände eine Weile taghell
    M.lights.forEach((l, i) => {
      if (S.flood[i] > -FLOOD_REST) S.flood[i]--;
      else if (Math.hypot(l.x * T - p.x, l.y * T - p.y) < 16) { S.flood[i] = FLOOD_ON; say(S, [l.name, 'DAS MÖGEN GANGS GAR NICHT']); fx('flood'); }
    });
    const area = (M.areas.find(([, x0, y0, x1, y1]) => p.x >= x0 * T && p.x < x1 * T && p.y >= y0 * T && p.y < y1 * T) || [''])[0];
    if (area && area !== S.area) { S.area = area; S.banner = 130; }
    copStep(S);
  }

  for (const k of S.kids) {
    if (k.gone >= 110) continue;
    if (k.sayT > 0) k.sayT--;
    if (k.born > 0) k.born--;
    if (k.gone) { // flieht und verschwindet in der Nacht
      const dx = k.x - k.ax, dy = k.y - k.ay, d = Math.hypot(dx, dy) || 1;
      k.gone++; k.step += 2; k.face = dx < 0 ? -1 : 1; k.up = dy < 0;
      if (!walk(k, dx / d * 2, dy / d * 2)) walk(k, dy / d * 2, -dx / d * 2);
      continue;
    }
    // Was verscheucht: die Taschenlampe, eine Streife in der Nähe oder das Flutlicht
    const px = k.x - p.x, py = k.y - 5 - (p.y - 6), pd = Math.hypot(px, py) || 1, off = Math.atan2(py, px) - p.aim;
    const lit = p.on && pd < st.beam && (pd < 14 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < st.half) && sees(p.x, p.y - 2, k.x, k.y - 2);
    const cop = S.cops.find(c => !c.out && Math.hypot(c.x - k.x, c.y - k.y) < COP_RANGE && sees(c.x, c.y - 2, k.x, k.y - 2));
    let from = cop || (lit ? p : null);
    if (!from) for (const [i, l] of M.lights.entries()) if (S.flood[i] > 0) for (const [x, y, r] of l.pools) if (Math.hypot(x * T - k.x, y * T - k.y) < r) from = { x: l.x * T, y: l.y * T };
    if (from) {
      const dx = k.x - from.x, dy = k.y - from.y, d = Math.hypot(dx, dy) || 1;
      k.scare += cop ? 3 : 1; k.step += 1; k.face = dx < 0 ? -1 : 1; k.up = dy < 0;
      if (k.scare > 10) walk(k, dx / d * 0.7 * D.speed, dy / d * 0.7 * D.speed);
      if (k.scare >= D.scare) {
        const shouts = cop ? COP_SHOUTS : SHOUTS;
        S.chased++; S.coins++; fx('scare'); sendOff(S, k, from, shouts[Math.floor(rnd(S) * shouts.length)], fx);
      }
      continue;
    }
    k.scare = Math.max(0, k.scare - 0.25);
    if (k.rest > 0) { k.rest--; k.step = 0; }
    else {
      const ex = k.tx - k.x, ey = k.ty - k.y, e = Math.hypot(ex, ey);
      if (e < 2 || !walk(k, ex / e * 0.45 * D.speed, ey / e * 0.45 * D.speed)) { // neues Ziel im Revier, das auf geradem Weg erreichbar ist
        const home = S.gangs.find(o => o.id === k.id);
        k.rest = 40 + rnd(S) * 140; k.tx = k.x; k.ty = k.y;
        for (let i = 0; i < 6; i++) {
          const tx = home.x + (rnd(S) - 0.5) * 110, ty = home.y + (rnd(S) - 0.5) * 70;
          if (free(tx, ty) && sees(k.x, k.y - 2, tx, ty - 2)) { k.tx = tx; k.ty = ty; break; }
        }
        if (rnd(S) < 0.2 && !k.sayT) { k.say = TALK[Math.floor(rnd(S) * TALK.length)]; k.sayT = 100; }
      } else { k.step += 0.6; k.face = ex < 0 ? -1 : 1; k.up = ey < -Math.abs(ex); }
    }
    if (S.mode === 'play' && --k.litter <= 0) {
      k.litter = (1700 + rnd(S) * 1300) * D.litter;
      if (TYPES[k.g][1] === 'tag') spray(S, k); else drop(S, k.g, k.x, k.y);
      if (TYPES[k.g][1] === 'bang') { S.flash = { x: k.x, y: k.y, t: 16 }; if (pd < 220) fx('bang'); }
    }
  }
  if (S.flash && --S.flash.t <= 0) S.flash = null;

  if (S.mode !== 'play') return;
  if (S.litter.length >= LIMIT) { S.mode = 'over'; S.wait = 60; p.on = false; fx('lose'); }
  else if (S.waveT >= WAVE_TIME) endWave(S, fx);
}

// ---------- 3 Ton ----------
const sound = {
  ctx: null, muted: false, next: 0, i: 0,
  // „Königliches Thema“: Friedrich II. gab es Bach 1747 in Potsdam vor. [Halbton über C4, Achtel]
  tune: [[12, 4], [15, 4], [19, 4], [20, 4], [11, 6], [null, 2], [19, 4], [18, 4], [17, 4], [16, 4], [15, 6], [14, 2], [13, 2], [12, 2], [11, 2], [7, 2], [12, 2], [17, 2], [15, 4], [14, 4], [12, 6], [null, 6]],
  unlock() {
    if (!this.ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) this.ctx = new A(); }
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  },
  note(freq, at, len, vol, type = 'square', slide = 1) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, at);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, at + len);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(this.ctx.destination); o.start(at); o.stop(at + len);
  },
  fx(name) {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime, seq = (fs, d, v) => fs.forEach((f, i) => this.note(f, t + i * d, d * 1.6, v));
    ({
      click: () => this.note(1500, t, 0.03, 0.03),
      pick: () => seq([880, 1320], 0.06, 0.035),
      scare: () => this.note(320, t, 0.35, 0.05, 'square', 2.6),
      bang: () => this.note(150, t, 0.3, 0.12, 'sawtooth', 0.2),
      wave: () => seq([392, 523, 659, 784], 0.11, 0.05),
      calm: () => seq([523, 659, 784, 1047], 0.09, 0.05),
      lose: () => seq([392, 330, 262, 196], 0.2, 0.05),
      win: () => seq([523, 659, 784, 1047, 784, 1047], 0.13, 0.06),
      buy: () => seq([988, 1319], 0.07, 0.05),
      deny: () => seq([196, 185], 0.09, 0.05),
      find: () => seq([659, 784, 988, 1319], 0.08, 0.045),
      radio: () => seq([1047, 1047, 1568], 0.07, 0.04),
      club: () => seq([523, 784], 0.1, 0.03),
      flood: () => { this.note(90, t, 0.25, 0.1, 'sawtooth', 0.6); this.note(1200, t + 0.1, 0.5, 0.02, 'triangle'); },
      siren: () => seq([440, 587, 440, 587, 440, 587], 0.24, 0.045), // Tatütata
    })[name]();
  },
  music(playing) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!playing || this.muted) { this.next = 0; return; }
    if (!this.next || this.next < now - 0.5) this.next = now + 0.1;
    while (this.next < now + 0.2) {
      const [n, len] = this.tune[this.i++ % this.tune.length], d = len * 0.135;
      if (n !== null) {
        const f = 261.63 * 2 ** (n / 12);
        this.note(f, this.next, d * 0.95, 0.014);
        this.note(f / 4, this.next, d * 0.6, 0.035, 'triangle');
      }
      this.next += d;
    }
  },
};

// ---------- 4 Bild ----------
const canvas = document.getElementById('c'), screen2d = canvas.getContext('2d');
let W = 320, H = 192;
const night = document.createElement('canvas'), ng = night.getContext('2d');
const clock = frames => { const s = Math.floor(frames / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// Lichtkegel als Vieleck, das an Hauswänden endet
function beam(p, st) {
  const pts = [[p.x, p.y - 6]];
  for (let i = 0; i <= 22; i++) {
    const a = p.aim - st.half + st.half * 2 * i / 22; let d = 4;
    while (d < st.beam && !M.wallAt(p.x + Math.cos(a) * d, p.y - 2 + Math.sin(a) * d)) d += 4;
    if (d < st.beam) d += 14;
    pts.push([p.x + Math.cos(a) * d, p.y - 6 + Math.sin(a) * d]);
  }
  return pts;
}
const trace = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
const camera = (x, y) => [Math.round(Math.max(0, Math.min(M.w - W, x - W / 2))), Math.round(Math.max(0, Math.min(M.h - H, y - H / 2)))];
const star = (g, x, y, r, col) => { g.fillStyle = col; g.fillRect(x - r, y, r * 2 + 1, 1); g.fillRect(x, y - r, 1, r * 2 + 1); };

function draw() {
  const g = screen2d, p = S.p, title = S.mode === 'title', st = stats(S);
  const [cx, cy] = title ? camera(M.w / 2 + Math.sin(S.t / 700) * M.w * 0.25, M.h / 2 + Math.cos(S.t / 900) * M.h * 0.25) : camera(p.x, p.y - 8);
  const seen = (x, y, w, h) => x < cx + W && x + w > cx && y < cy + H && y + h > cy;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(M.terrain, cx, cy, W, H, 0, 0, W, H);
  g.translate(-cx, -cy);
  for (const l of S.litter) if (l.kind !== 'tag') { const img = LITTER[l.kind]; blit(g, img, l.x - img.width / 2, l.y - img.height + 2); }
  for (const r of S.radios) blit(g, radio, r.x - 3, r.y - 9);

  // Alles Stehende nach Fußpunkt sortiert zeichnen
  const items = [], covered = title ? [...S.kids, ...S.litter] : [p, ...S.kids, ...S.cops, ...S.litter, ...S.radios], ray = p.on ? beam(p, st) : null;
  for (const [img, x, y, fade] of M.scenery) if (seen(x, y - img.height, img.width, img.height)) items.push([y, () => {
    // Baumkronen und Bahnbrücken werden durchsichtig, wenn jemand oder etwas dahinter ist
    if (fade && covered.some(o => o.y < y && o.y > y - img.height + 4 && o.x > x && o.x < x + img.width)) g.globalAlpha = 0.4;
    g.drawImage(img, x, y - img.height); g.globalAlpha = 1;
  }]);
  for (const l of S.litter) if (l.kind === 'tag' && seen(l.x - 7, l.y - 18, 14, 10)) items.push([l.y - 2, () => g.drawImage(TAGS[l.v], l.x - 7, l.y - 18)]); // Graffiti sitzt auf der Wand: bei gleicher Höhe nach dem Haus und vor den Figuren
  const shadow = (x, y) => { g.fillStyle = 'rgba(20,16,44,.35)'; g.fillRect(Math.round(x) - 5, Math.round(y) - 1, 10, 3); };
  for (const k of S.kids) if (k.gone < 110 && seen(k.x - 8, k.y - 20, 16, 24)) items.push([k.y, () => {
    const set = kidSprites[k.g][k.up ? 'back' : 'front'], shake = k.scare > 8 && !k.gone ? Math.floor(S.t / 2) % 2 : 0;
    if ((k.gone > 70 || k.born > 0) && S.t % 4 < 2) return;
    shadow(k.x, k.y); blit(g, set[k.step ? 1 + Math.floor(k.step / 7) % 2 : 0], k.x - 6 + shake, k.y - 14, k.face < 0);
  }]);
  for (const c of S.cops) if (seen(c.x - 8, c.y - 22, 16, 26)) items.push([c.y, () => {
    if ((c.out || c.born > 0) && S.t % 4 < 2) return;
    shadow(c.x, c.y); blit(g, cop[c.up ? 'back' : 'front'][c.step ? 1 + Math.floor(c.step / 7) % 2 : 0], c.x - 6, c.y - 14, c.face < 0);
  }]);
  if (!title) items.push([p.y, () => {
    const side = p.dir === 'left' || p.dir === 'right', ride = S.up.scooter > 0;
    const img = (fritz[p.dir === 'left' ? 'right' : p.dir])[p.step && !ride ? 1 + Math.floor(p.step / 8) % 2 : 0];
    shadow(p.x, p.y);
    if (ride && side) blit(g, LITTER.scooter, p.x - 8, p.y - 7, p.dir === 'left'); // Fritz steht auf seinem eigenen Roller
    blit(g, img, p.x - 7, p.y - (ride ? 19 : 16), p.dir === 'left');
    if (ride && !side) blit(g, scooterFront, p.x - 3.5, p.y - 6);
  }]);
  items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());

  // Nacht darüberlegen und Licht ausschneiden
  ng.globalCompositeOperation = 'source-over'; ng.clearRect(0, 0, W, H); ng.fillStyle = S.event === 'sommer' ? 'rgba(34,24,66,.58)' : 'rgba(16,13,48,.8)'; ng.fillRect(0, 0, W, H);
  ng.globalCompositeOperation = 'destination-out';
  const pool = (x, y, r, k) => { for (const f of [1, 0.72, 0.45]) { ng.fillStyle = `rgba(0,0,0,${k})`; ng.beginPath(); ng.arc(Math.round(x - cx), Math.round(y - cy), r * f, 0, 7); ng.fill(); } };
  for (const [x, y] of M.lamps) if (seen(x - 60, y - 70, 120, 120)) pool(x, y - 14, 50, 0.34);
  for (const [x, y, r, k] of M.glows) if (seen(x - r, y - r, r * 2, r * 2)) pool(x, y, r, k); // angestrahlte Wahrzeichen
  M.lights.forEach((l, i) => { if (S.flood[i] > 0 && (S.flood[i] > 90 || S.t % 8 < 5)) for (const [x, y, r] of l.pools) pool(x * T, y * T, r, 0.55); });
  for (const c of S.cops) pool(c.x, c.y - 8, 26, 0.3);
  if (!title) pool(p.x, p.y - 8, 24, 0.3);
  if (S.flash) pool(S.flash.x, S.flash.y, 60 + S.flash.t, 0.5);
  if (ray) { ng.save(); ng.translate(-cx, -cy); for (const [w, k] of [[1, 0.6], [0.7, 0.6]]) { const pts = ray; ng.fillStyle = `rgba(0,0,0,${k})`; trace(ng, pts.map(([x, y]) => [pts[0][0] + (x - pts[0][0]) * w, pts[0][1] + (y - pts[0][1]) * w])); ng.fill(); } ng.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(night, 0, 0); g.translate(-cx, -cy);
  if (ray) { g.fillStyle = 'rgba(255,226,130,.2)'; trace(g, ray); g.fill(); }
  for (const [x, y] of M.lamps) { g.fillStyle = '#fff3c4'; g.fillRect(Math.round(x) - 2, Math.round(y) - 25, 5, 4); }
  for (const c of S.cops) { // Blaulicht
    const on = (S.t + Math.round(c.x)) % 20 < 10;
    g.fillStyle = on ? 'rgba(70,130,255,.3)' : 'rgba(70,130,255,.08)'; g.beginPath(); g.arc(Math.round(c.x), Math.round(c.y - 8), 24, 0, 7); g.fill();
    g.fillStyle = on ? '#bfe0ff' : '#3f7fe0'; g.fillRect(Math.round(c.x) - 1, Math.round(c.y) - 17, 3, 2);
  }
  if (!title) {
    // Müll blitzt ab und zu auf, auch im Dunkeln und hinter Häusern
    g.fillStyle = '#fff3c4';
    for (const l of S.litter) {
      const up = l.kind === 'tag' ? 13 : 3;
      if (seen(l.x - 3, l.y - up - 3, 6, 6) && (S.t + l.x * 7 + l.y * 13) % 150 < 12) { g.fillRect(l.x - 2, l.y - up, 5, 1); g.fillRect(l.x, l.y - up - 2, 1, 5); }
      if (l.scrub > 0) { g.fillStyle = INK; g.fillRect(l.x - 8, l.y - 24, 16, 4); g.fillStyle = '#9fe8ff'; g.fillRect(l.x - 7, l.y - 23, Math.round(14 * l.scrub / SCRUB), 2); g.fillStyle = '#fff3c4'; }
    }
    // Funkgeräte, Entdeckungen und Schalter funkeln dauernd
    const pulse = Math.floor(S.t / 9) % 4, r = pulse === 3 ? 1 : pulse;
    for (const o of S.radios) star(g, o.x, o.y - 12, 1 + r, '#7db4ff');
    M.finds.forEach((f, i) => { if (!S.found.includes(i)) { star(g, f.x * T, f.y * T - 6, 2 + r, '#9fe8ff'); star(g, f.x * T, f.y * T - 6, 1, '#ffffff'); } });
    M.lights.forEach((l, i) => { if (S.flood[i] <= -FLOOD_REST) star(g, l.x * T, l.y * T - 14, 1 + r, '#ffd257'); });
  }

  for (const k of S.kids) {
    if (k.gone >= 110 || !seen(k.x - 10, k.y - 20, 20, 24)) continue;
    const x = Math.round(k.x), y = Math.round(k.y);
    if (k.scare > 2 && !k.gone) { g.fillStyle = INK; g.fillRect(x - 8, y - 21, 16, 4); g.fillStyle = '#ffd257'; g.fillRect(x - 7, y - 20, Math.min(14, Math.round(14 * k.scare / rules(S).scare)), 2); }
    if (k.sayT > 0 && !title && y - 28 > cy + 38) text(g, k.say, x, y - 28, k.gone ? '#ffd257' : '#ffffff', 1, 0.5);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  sky(g);
  hud(g, cx, cy);
}

// Anlässe am Himmel: Feuerwerk an Silvester, Glühwürmchen in der Sommernacht. Nur Zierde, aus der Spielzeit berechnet.
function sky(g) {
  if (S.event === 'silvester') for (let i = 0; i < 3; i++) {
    const t = S.t + i * 53, n = Math.floor(t / 150), age = t % 150;
    if (age > 46) continue;
    const x = 12 + noise(n, i + 1) * (W - 24), y = 30 + noise(i + 1, n) * H * 0.45, rad = 3 + age * 0.45, fall = age * age * 0.006;
    g.fillStyle = ['#ff5fa2', '#ffd257', '#4de1ff', '#9dff4d'][Math.floor(noise(n, n + i) * 4)]; g.globalAlpha = 1 - age / 46;
    for (let a = 0; a < 14; a++) g.fillRect(Math.round(x + Math.cos(a * 0.449) * rad), Math.round(y + Math.sin(a * 0.449) * rad + fall), 2, 2);
    for (let a = 0; a < 7; a++) g.fillRect(Math.round(x + Math.cos(a * 0.898) * rad * 0.55), Math.round(y + Math.sin(a * 0.898) * rad * 0.55 + fall), 1, 1);
  }
  if (S.event === 'sommer') {
    g.fillStyle = '#eaff8a';
    for (let i = 0; i < 16; i++) if ((Math.floor(S.t / 24) + i * 5) % 7 < 3) g.fillRect(Math.round(noise(i, 3) * W + Math.sin(S.t / 80 + i) * 9), Math.round(noise(3, i) * H + Math.cos(S.t / 110 + i * 2) * 7), 1, 1);
  }
  g.globalAlpha = 1;
}

// Einführung: sechs kurze Zeilen mit Bild, passend zu Tasten oder Bildschirmtasten
const HELP = () => [
  [fritz.down[0], touch ? 'LAUFEN: STICK ODER DAUMEN LINKS' : 'LAUFEN: PFEILTASTEN ODER WASD', 'DER GELBE PFEIL ZEIGT ZUR NÄCHSTEN GANG'],
  [kidSprites[0].front[0], 'GANGS ANLEUCHTEN, BIS SIE ABHAUEN', touch ? 'ROTE TASTE HALTEN. DER AKKU LÄDT NACH' : 'LEERTASTE HALTEN. DER AKKU LÄDT NACH'],
  [LITTER.pizza, 'MÜLL EINSAMMELN: DRÜBERLAUFEN', 'GRAFFITI: KURZ DAVOR STEHEN BLEIBEN'],
  [cop.front[0], touch ? 'BLAUE TASTE RUFT DIE POLIZEI' : 'TASTE E RUFT DIE POLIZEI', 'ZWEI STREIFEN VERJAGEN GANGS IN DER NÄHE'],
  [coin, 'NACH JEDER WELLE: SHOP FÜR DEINE TALER', 'VORBEUGEN HÄLT SPÄTERE WELLEN KLEIN'],
  [LITTER.can, 'MÜLLBALKEN VOLL: DIE NACHT IST VERLOREN', touch ? 'ALS APP: TEILEN, DANN ZUM HOME-BILDSCHIRM' : 'ESC IST PAUSE, M SCHALTET DEN TON'],
];
function helpScreen(g, center, mid, half) {
  const top = Math.max(5, half - 94), x0 = Math.max(4, mid - 96), gap = H < 190 ? 18 : 20;
  center('SO GEHT ES', top, '#ffd257', 2);
  HELP().forEach(([img, a, b], i) => {
    const y = top + 19 + i * gap;
    blit(g, img, Math.round(x0 + 8 - img.width / 2), Math.round(y + 8 - img.height / 2));
    text(g, a, x0 + 19, y, '#ffffff'); text(g, b, x0 + 19, y + 9, '#b9b4d6');
  });
}
function boardScreen(g, center, mid, half) {
  const b = ui.board, top = Math.max(5, half - 84), x0 = mid - 94;
  center('BESTENLISTE: ' + (b.endless ? 'ENDLOS' : 'EINE NACHT'), top, '#ffd257', 2);
  if (b.rows === null) return center('LÄDT ...', top + 50);
  if (b.rows === 'error') { center('GERADE NICHT ERREICHBAR', top + 44); center('BITTE SPÄTER NOCH EINMAL VERSUCHEN', top + 56, '#b9b4d6'); return; }
  if (!b.rows.length) { center('NOCH NIEMAND EINGETRAGEN', top + 44); center('SPIEL EINE RUNDE UND TRAG DICH EIN', top + 56, '#b9b4d6'); return; }
  b.rows.slice(0, 10).forEach((row, i) => {
    const y = top + 18 + i * 10, col = i ? '#ffffff' : '#ffd257';
    text(g, String(i + 1), x0 + 9, y, col, 1, 1); text(g, String(row.name).slice(0, 10), x0 + 14, y, col); text(g, String(row.points), x0 + 106, y, col, 1, 1);
    text(g, (MAPS[row.map] || { name: '' }).name, x0 + 112, y, '#b9b4d6'); text(g, 'W' + row.wave, x0 + 188, y, '#b9b4d6', 1, 1);
  });
}

function hud(g, cx, cy) {
  const mid = Math.round(W / 2), p = S.p, half = Math.round(H / 2), st = stats(S);
  const center = (s, y, col = '#ffffff', k = 1) => text(g, s, mid, y, col, k > 1 && textWidth(s, k) > W - 12 ? k - 1 : k, 0.5);
  const veil = (y, h, a = 0.7) => { g.fillStyle = `rgba(18,16,42,${a})`; g.fillRect(0, y, W, h); };
  if (S.mode === 'title') {
    veil(0, H, ui.help || ui.board ? 0.82 : 0.45);
    if (ui.help) return helpScreen(g, center, mid, half);
    if (ui.board) return boardScreen(g, center, mid, half);
    const top = half - 74;
    if (ui.mode === null) {
      center('POTSDAM', top, '#ffd257', 5); center('BEI NACHT', top + 33, '#ffffff', 3);
      center('GANGS MÜLLEN UND SPRÜHEN ALLES ZU.', top + 60); center('LEUCHTE SIE AN, RÄUM AUF, BEUGE VOR.', top + 70);
      center(touch ? 'LINKS LAUFEN, RECHTS LEUCHTEN' : 'PFEILE LAUFEN, LEERTASTE LEUCHTET', half + 66);
    } else {
      center((ui.mode ? 'ENDLOS' : 'EINE NACHT') + ': WO GEHT ES HIN?', half - 76, '#ffd257');
      center(MAPS[M.id].sub, half + 48);
      if (ui.event !== 'none') center(EVENTS[ui.event].sub, half + 58, '#ffd257');
    }
    return;
  }
  const best = save.maps[M.id][S.endless ? 'endless' : 'night'];
  if (S.mode === 'shop') {
    veil(0, H);
    center('WELLE ' + S.wave + ' GESCHAFFT', half - 84, '#ffd257', textWidth('WELLE 10 GESCHAFFT', 2) < W - 70 ? 2 : 1);
    center('DU HAST ' + S.coins + ' TALER', half - 66, '#ffd257');
    if (S.wait) return;
    text(g, 'AUSRÜSTUNG', mid - 49, half - 55, '#ffffff', 1, 0.5); text(g, 'VORBEUGEN', mid + 49, half - 55, '#8fe0b0', 1, 0.5);
    center(ui.note || 'VORBEUGEN HÄLT SPÄTERE WELLEN KLEIN', half + 68);
    return;
  }
  const bar = (x, y, w, v, col) => { g.fillStyle = INK; g.fillRect(x - 1, y - 1, w + 2, 7); g.fillStyle = '#59528a'; g.fillRect(x, y, w, 5); g.fillStyle = col; g.fillRect(x, y, Math.round(w * v), 5); };
  const n = S.litter.length;
  text(g, 'MÜLL', 6, 7, '#ffffff'); bar(28, 7, 44, Math.min(1, n / LIMIT), n > LIMIT * 0.75 ? '#f0655a' : '#d9a441'); text(g, String(n), 77, 7, '#ffffff');
  text(g, 'AKKU', 6, 17, '#ffffff'); bar(28, 17, 44, Math.max(0, p.battery / st.battery), p.empty ? '#f0655a' : '#ffe38a');
  text(g, 'WELLE ' + S.wave + (S.endless ? '' : '/' + NIGHT_WAVES), 94, 7, '#ffffff');
  text(g, clock(Math.max(0, WAVE_TIME - S.waveT) + 59), 94, 17, WAVE_TIME - S.waveT < 600 && S.t % 40 < 20 ? '#ffd257' : '#ffffff');
  text(g, 'TALER ' + S.coins, 6, 27, '#ffd257');
  text(g, 'POLIZEI ' + S.calls, 94, 27, S.cops.length ? '#7db4ff' : '#ffffff');

  if (paused) {
    veil(half - 52, 112);
    center('PAUSE', half - 34, '#ffd257', 3); center('REKORD HIER: ' + (best || '-') + ' PUNKTE', half + 50, '#ffd257');
    return;
  }
  if (S.mode === 'play') {
    if (S.toastT > 0) S.toast.forEach((line, i) => center(line, H - 26 - (S.toast.length - 1 - i) * 10, i ? '#ffffff' : '#ffd257'));
    if (S.banner > 0 && S.area) center(S.area, 40, '#ffd257', 2);
    // Pfeil zum nächsten Ziel außerhalb des Bildes
    const kids = S.kids.filter(k => !k.gone), goals = kids.length ? kids : S.litter;
    const goal = goals.reduce((b, o) => !b || Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? o : b, null);
    if (goal && (goal.x < cx || goal.x > cx + W || goal.y < cy || goal.y > cy + H)) {
      const a = Math.atan2(goal.y - p.y, goal.x - p.x), ax = p.x - cx + Math.cos(a) * 34, ay = p.y - 8 - cy + Math.sin(a) * 34;
      for (const [k, col] of [[7, INK], [5, '#ffd257']]) { g.fillStyle = col; trace(g, [0, 2.4, -2.4].map(o => [ax + Math.cos(a + o) * k, ay + Math.sin(a + o) * k])); g.fill(); }
    }
    return;
  }
  const sendable = !!BOARD.url && points(S) > 0;
  veil(half - 66, sendable ? 146 : 134);
  if (sendable && !S.wait) center(ui.note || 'NAME UND PUNKTE SIND FÜR ALLE SICHTBAR', half + 66, ui.sent ? '#ffd257' : '#b9b4d6');
  const y = half - 58, win = S.mode === 'win';
  center(win ? M.name + ' SCHLÄFT' : 'ALLES VERMÜLLT', y, win ? '#ffd257' : '#f0655a', 2);
  center(points(S) + ' PUNKTE, WELLE ' + S.wave, y + 20);
  center(S.picked + ' MÜLL UND GRAFFITI, ' + S.chased + ' VERJAGT', y + 30);
  center(S.won + ' ÜBERZEUGT, ' + S.found.length + ' ENTDECKT', y + 40);
  center(S.record ? 'NEUER REKORD!' : 'REKORD HIER: ' + (best || '-') + ' PUNKTE', y + 52, '#ffd257');
}

// ---------- 5 Eingabe und Schleife ----------
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } } };
// Spielstand: Rekorde und Entdeckungen je Karte
const save = (() => { try { return JSON.parse(store.get('potsdam-nacht')) || {}; } catch { return {}; } })();
save.maps = save.maps || {};
for (const id of MAP_IDS) save.maps[id] = Object.assign({ night: 0, endless: 0, found: [] }, save.maps[id]);
if (!save.moved) { save.maps.stadt.endless = Math.max(save.maps.stadt.endless, Number(store.get('potsdam-nacht-endlos')) || 0); save.moved = true; } // Rekord aus der ersten Fassung
save.tips = save.tips || {}; // Tipps, die schon einmal gezeigt wurden
const persist = () => store.set('potsdam-nacht', JSON.stringify(save));

// mode: null Hauptmenü, sonst gewählter Modus (true = endlos). help: Einführung offen, bei der ersten Runde mit dem Ziel danach.
// board: offene Bestenliste. sent: Diese Runde steht schon in der Bestenliste.
const ui = { mode: null, last: false, map: MAP_IDS.includes(save.last) ? save.last : 'stadt', event: EVENT_IDS.includes(save.event) ? save.event : 'none', note: '', help: null, board: null, sent: false, sending: false, asked: -1e9 };
useMap(ui.map);
let S = newGame('title', 7, false, ui.event), paused = false;
sound.muted = store.get('potsdam-nacht-muted') === '1';

const el = id => document.getElementById(id), soundButton = el('sound');
const keys = {}, stick = { x: 0, y: 0, id: null, cx: 0, cy: 0, r: 1 }, lamp = { held: false, id: null };
let calling = false; // ein Anruf bei der Polizei, gilt für genau einen Spielschritt
const input = () => {
  const call = calling; calling = false;
  return { x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x, y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + stick.y, light: !!keys.light || lamp.held, call };
};

// Bildschirmtasten: an bei Berührung, aus bei Tastatur. Ein iPad gibt sich als Mac aus, hat aber Touchpunkte.
let touch = null;
const setTouch = on => { if (touch === on) return; touch = on; document.documentElement.classList.toggle('touch', on); resize(); };

// Der Rekord wird auch gesichert, wenn man mitten im Lauf aufhört oder die App schließt
const saveRecord = () => {
  const m = save.maps[M.id], key = S.endless ? 'endless' : 'night';
  if (S.mode === 'title' || points(S) <= m[key]) return;
  m[key] = points(S); S.record = true; persist();
};

// Menüs: Hauptmenü, Kartenwahl, Shop, Spielende und Pause. Die Beschriftung kommt aus der Pixelschrift.
// Zeilen: [links, rechts, Farbe]. Eine einzelne Zeile ohne rechten Teil wird so breit wie ihr Text.
function label(button, rows) {
  const c = button.firstElementChild, single = rows.length === 1, w = single ? textWidth(rows[0][0], 1) + 4 : 86;
  c.width = w; c.height = single ? 11 : 20; c.style.width = `calc(var(--k) * ${w}px)`;
  rows.forEach(([left, right, col = '#ffffff'], i) => {
    const y = single ? 4 : 3 + i * 10, g = c.getContext('2d');
    text(g, left, 2, y, i ? col : '#ffffff'); if (right) text(g, right, w - 2, y, col, 1, 1);
  });
}
const addButton = (menu, id, cls = '') => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = cls; b.append(document.createElement('canvas')); el(menu).append(b); return b; };
for (const id of MAP_IDS) addButton('maps', 'map-' + id);
addButton('maps', 'event', 'small'); addButton('maps', 'back', 'small');
for (const item of SHOP) addButton('shop', 'buy-' + item.id, item.care ? 'care' : '');
addButton('shop', 'next', 'go');
for (const [id, s] of [['night', 'EINE NACHT'], ['endless', 'ENDLOS'], ['help', 'SO GEHT ES'], ['board', 'BESTENLISTE'], ['resume', 'WEITER'], ['quit', 'MENÜ'], ['again', 'NOCHMAL'], ['home', 'MENÜ'],
  ['send', 'EINTRAGEN'], ['back', 'ZURÜCK'], ['next', 'WEITER'], ['close', 'ZURÜCK']]) label(el(id), [[s]]);
if (!BOARD.url) { el('board').hidden = true; el('help').classList.add('wide'); }
el('back').setAttribute('aria-label', 'Zurück zur Wahl des Modus'); el('next').setAttribute('aria-label', 'Weiter zur nächsten Welle');

const renderMaps = () => {
  for (const id of MAP_IDS) {
    const m = save.maps[id], best = m[ui.mode ? 'endless' : 'night'], total = mapOf(id).finds.length;
    label(el('map-' + id), [[MAPS[id].name], ['REKORD ' + (best || '-'), m.found.length + '/' + total, '#ffe38a']]);
    el('map-' + id).setAttribute('aria-label', `${MAPS[id].name}: ${MAPS[id].sub}. Rekord ${best || 'noch keiner'}. ${m.found.length} von ${total} Orten entdeckt`);
  }
  const e = EVENTS[ui.event];
  label(el('event'), [['ANLASS: ' + e.name]]);
  el('event').setAttribute('aria-label', `Anlass wechseln. Jetzt: ${e.name}${e.sub ? ', ' + e.sub : ''}`);
};
const renderOver = () => { el('name').hidden = el('send').hidden = !BOARD.url || points(S) <= 0 || ui.sent; };
const renderBoard = () => {
  label(el('swap'), [[ui.board.endless ? 'EINE NACHT' : 'ENDLOS']]);
  el('swap').setAttribute('aria-label', 'Bestenliste für ' + (ui.board.endless ? 'Eine Nacht' : 'Endlos') + ' zeigen');
};
const renderHelp = () => {
  const first = ui.help !== true;
  label(el('go'), [[first ? 'LOS GEHT ES' : 'ZURÜCK']]);
  el('go').setAttribute('aria-label', (first ? 'Los geht es. ' : 'Zurück. ') + HELP().map(([, a, b]) => a + '. ' + b).join('. '));
};
const renderShop = () => {
  for (const item of SHOP) {
    const b = el('buy-' + item.id), lv = level(S, item), full = lv >= item.max, cost = price(S, item), poor = !full && S.coins < cost;
    label(b, [[item.name, full ? 'VOLL' : lv + '/' + item.max, full ? '#ffd257' : '#ffffff'], [item.short, full ? '' : cost + ' T', poor ? '#f3aaa2' : '#ffffff']]);
    b.classList.toggle('dim', poor);
    b.setAttribute('aria-label', `${item.name}, ${item.short}, Stufe ${lv} von ${item.max}, ${full ? 'voll ausgebaut' : `kostet ${cost} Taler${poor ? ', zu teuer' : ''}`}`);
  }
};
const announce = s => { el('live').textContent = s; };
if (COFFEE) { el('coffee').href = COFFEE; label(el('coffee'), [['KAFFEE SPENDIEREN']]); }

const MENUS = ['menu', 'maps', 'shop', 'over', 'pausemenu', 'helpmenu', 'boardmenu'];
const openMenu = () => paused ? 'pausemenu' : S.mode === 'title' ? (ui.help ? 'helpmenu' : ui.board ? 'boardmenu' : ui.mode === null ? 'menu' : 'maps')
  : S.mode === 'play' || S.wait ? null : S.mode === 'shop' ? 'shop' : 'over';
let shown = '';
const showMenus = () => {
  const open = openMenu(), playing = S.mode === 'play' && !paused;
  if (el('pause').hidden === playing) el('pause').hidden = !playing;
  if (open === shown) return;
  shown = open;
  document.documentElement.classList.toggle('idle', !playing);
  el('coffee').hidden = !COFFEE || open !== 'menu';
  if (open === 'maps') renderMaps();
  if (open === 'shop') { ui.note = ''; renderShop(); }
  if (open === 'over') { ui.note = ''; renderOver(); }
  if (open === 'helpmenu') renderHelp();
  if (open === 'boardmenu') renderBoard();
  for (const id of MENUS) el(id).hidden = id !== open;
  const affordable = SHOP.find(item => level(S, item) < item.max && S.coins >= price(S, item));
  const first = { menu: ui.last ? 'endless' : 'night', maps: 'map-' + ui.map, shop: affordable ? 'buy-' + affordable.id : 'next', over: 'again', pausemenu: 'resume', helpmenu: 'go', boardmenu: 'close' }[open];
  if (first) el(first).focus({ preventScroll: true });
};
const release = () => { for (const k in keys) keys[k] = false; calling = false; letGo(); setLamp(false); last = 0; };
const enter = () => { paused = false; release(); showMenus(); canvas.focus({ preventScroll: true }); };
const play = (id, endless) => {
  if (!save.seen) { ui.help = { id, endless }; showMenus(); return; } // vor der allerersten Runde kommt die Einführung
  sound.unlock(); useMap(id); ui.map = save.last = id; ui.last = endless; ui.sent = false; persist();
  S = newGame('play', Date.now() >>> 0, endless, ui.event); enter();
};
const preview = id => { if (S.mode !== 'title' || M.id === id) return; useMap(id); ui.map = id; S = newGame('title', 7, false, ui.event); }; // Karte hinter dem Menü zeigen
const closeHelp = () => {
  const next = ui.help; ui.help = null;
  if (!save.seen) { save.seen = 1; persist(); }
  if (next && next.id) play(next.id, next.endless); else showMenus();
};
const nextEvent = () => {
  ui.event = save.event = EVENT_IDS[(EVENT_IDS.indexOf(ui.event) + 1) % EVENT_IDS.length]; persist(); renderMaps();
  S = newGame('title', 7, false, ui.event); announce(EVENTS[ui.event].name + (EVENTS[ui.event].sub ? '. ' + EVENTS[ui.event].sub : ''));
};

// Bestenliste: zwei Aufrufe, beide dürfen scheitern, ohne dass das Spiel leidet
const rpc = (fn, body) => fetch(`${BOARD.url}/rest/v1/rpc/${fn}`, {
  method: 'POST', headers: { apikey: BOARD.key, Authorization: 'Bearer ' + BOARD.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  signal: window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
}).then(res => res.ok ? res.json() : Promise.reject(new Error('HTTP ' + res.status)));
const loadBoard = endless => {
  const b = ui.board = { endless, rows: null };
  showMenus(); renderBoard();
  rpc('top_scores', { p_mode: endless ? 'endless' : 'night', p_limit: 10 }).then(rows => { b.rows = Array.isArray(rows) ? rows : 'error'; }, () => { b.rows = 'error'; }).then(() => {
    if (ui.board !== b) return;
    announce(b.rows === 'error' ? 'Bestenliste gerade nicht erreichbar' : b.rows.length ? b.rows.slice(0, 10).map((row, i) => `Platz ${i + 1}: ${row.name}, ${row.points} Punkte`).join('. ') : 'Noch niemand eingetragen');
  });
};
const cleanName = s => [...s.toUpperCase()].filter(ch => /[A-Z0-9ÄÖÜ .!?+-]/.test(ch)).join('').replace(/^[ .!?+-]+/, '').slice(0, 10);
const sendScore = () => {
  const run = S, name = cleanName(el('name').value).trim();
  if (ui.sending || ui.sent || run.mode === 'play') return;
  el('name').value = name;
  if (name.length < 2) { ui.note = 'DEIN NAME: 2 BIS 10 ZEICHEN'; announce(ui.note); ui.asked = performance.now(); el('name').focus(); return; }
  ui.sending = true; ui.note = 'WIRD EINGETRAGEN ...'; save.name = name; persist();
  rpc('submit_score', { p_name: name, p_points: points(run), p_wave: run.wave, p_map: M.id, p_mode: run.endless ? 'endless' : 'night', p_event: run.event }).then(res => {
    if (S !== run) return; // inzwischen läuft schon die nächste Runde
    ui.sent = true; ui.note = `PLATZ ${res.rank} VON ${res.total} IN DER BESTENLISTE`; renderOver(); // kein Fokus auf NOCHMAL: Ein doppeltes Enter soll die Runde nicht neu starten
  }, () => { if (S === run) ui.note = 'BESTENLISTE GERADE NICHT ERREICHBAR'; }).then(() => { ui.sending = false; if (S === run) announce(ui.note); });
};
const pause = () => { if (S.mode !== 'play' || paused) return; paused = true; release(); saveRecord(); showMenus(); };
const resume = () => { if (!paused) return; sound.unlock(); enter(); };
const quit = () => { saveRecord(); ui.mode = null; S = newGame('title', 7, false, ui.event); paused = false; release(); showMenus(); };
const purchase = item => {
  const result = buy(S, item.id);
  ui.note = result === 'ok' ? item.name + ' GEKAUFT' : result === 'max' ? item.name + ': MEHR GEHT NICHT' : 'ZU TEUER: ES FEHLEN ' + (price(S, item) - S.coins) + ' TALER';
  sound.fx(result === 'ok' ? 'buy' : 'deny'); renderShop(); announce(ui.note);
};

// Tasten auf dem Bildschirm lösen schon beim Loslassen des Fingers aus. So gehen sie auch,
// wenn ein zweiter Finger noch auf dem Stick liegt oder Safari den Klick verschluckt.
let tapped = -1e9;
const onTap = (id, run) => {
  const button = el(id);
  button.addEventListener('click', e => { if (e.timeStamp - tapped > 500) run(); }); // sonst zählt derselbe Tipp doppelt
  button.addEventListener('pointerup', e => {
    const at = document.elementFromPoint(e.clientX, e.clientY);
    if (e.pointerType !== 'touch' || !at || at.closest('button') !== button) return;
    tapped = e.timeStamp; run();
  });
};
onTap('night', () => { ui.mode = false; showMenus(); }); onTap('endless', () => { ui.mode = true; showMenus(); });
onTap('back', () => { ui.last = ui.mode; ui.mode = null; showMenus(); });
onTap('event', nextEvent);
onTap('help', () => { ui.help = true; showMenus(); }); onTap('go', closeHelp);
onTap('board', () => loadBoard(!!ui.last)); onTap('swap', () => loadBoard(!ui.board.endless)); onTap('close', () => { ui.board = null; showMenus(); });
onTap('send', sendScore);
el('name').value = cleanName(save.name || '');
el('send').addEventListener('focus', () => { if (performance.now() - ui.asked < 700) el('name').focus(); }); // ein Tipp auf EINTRAGEN ohne Namen: Der Fokus gehört dem Feld, nicht dem Knopf
el('name').addEventListener('input', () => { const v = cleanName(el('name').value); if (v !== el('name').value) el('name').value = v; });
for (const id of MAP_IDS) {
  onTap('map-' + id, () => play(id, ui.mode));
  el('map-' + id).addEventListener('focus', () => preview(id));
  el('map-' + id).addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') preview(id); });
}
for (const item of SHOP) onTap('buy-' + item.id, () => purchase(item));
onTap('next', () => { sound.unlock(); nextWave(S); enter(); });
onTap('again', () => play(M.id, S.endless)); onTap('home', quit);
onTap('resume', resume); onTap('quit', quit); onTap('pause', pause);

const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'light', Enter: 'light', KeyE: 'call', KeyQ: 'call' };
addEventListener('keydown', e => {
  const k = KEYMAP[e.code];
  if (e.target.tagName === 'INPUT') { // Namensfeld der Bestenliste: Die Tasten gehören dem Feld
    if (e.code === 'Enter') { e.preventDefault(); sendScore(); }
    if (e.code === 'ArrowUp' || e.code === 'Escape') el('again').focus();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) toggleSound();
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (paused) resume(); else pause(); }
  if (e.code === 'Escape' && S.mode === 'title' && !e.repeat) { // Escape geht im Menü einen Schritt zurück
    if (ui.help) closeHelp(); else if (ui.board) { ui.board = null; showMenus(); } else if (ui.mode !== null) { ui.last = ui.mode; ui.mode = null; showMenus(); }
  }
  if (!k) return;
  setTouch(false);
  if (k === 'light' && e.target.tagName === 'BUTTON') { if (e.repeat) e.preventDefault(); return; } // eine gehaltene Lampe kauft nichts und startet nichts
  e.preventDefault();
  const menu = openMenu();
  if (menu) { // Pfeile wandern durch die Knöpfe, gehaltene Tasten aus dem Spiel zählen nicht
    if (e.repeat || k === 'call') return;
    const buttons = [...el(menu).querySelectorAll('button:not([hidden]),input:not([hidden])')], cols = Number(el(menu).dataset.cols) || buttons.length, i = buttons.indexOf(document.activeElement);
    const to = i < 0 || k === 'light' ? Math.max(0, i) : i + { left: -1, right: 1, up: -cols, down: cols }[k];
    buttons[Math.max(0, Math.min(buttons.length - 1, to))].focus();
    return;
  }
  if (k === 'call') { if (!e.repeat && S.mode === 'play') calling = true; return; }
  keys[k] = true; sound.unlock();
});
addEventListener('keyup', e => {
  const k = KEYMAP[e.code];
  if (k) keys[k] = false;
  if (e.key === 'Meta') for (const key in keys) keys[key] = false; // macOS meldet bei gehaltener Befehlstaste kein Loslassen anderer Tasten
});

// Laufen: auf dem Stick oder irgendwo links im Bild, dann springt der Stick unter den Daumen
const steer = e => {
  const dx = (e.clientX - stick.cx) / (stick.r * 0.6), dy = (e.clientY - stick.cy) / (stick.r * 0.6), n = Math.max(1, Math.hypot(dx, dy));
  stick.x = dx / n; stick.y = dy / n;
  el('knob').style.transform = `translate(${stick.x * stick.r * 0.55}px,${stick.y * stick.r * 0.55}px)`;
};
const grab = (e, floating) => {
  if (stick.id !== null) return;
  const r = el('stick').getBoundingClientRect();
  stick.id = e.pointerId; stick.r = r.width / 2; stick.cx = r.left + stick.r; stick.cy = r.top + stick.r;
  if (floating) { el('stick').style.transform = `translate(${e.clientX - stick.cx}px,${e.clientY - stick.cy}px)`; stick.cx = e.clientX; stick.cy = e.clientY; }
  steer(e);
};
function letGo() { stick.id = null; stick.x = stick.y = 0; el('knob').style.transform = el('stick').style.transform = ''; }
function setLamp(on, id = null) { lamp.held = on; lamp.id = id; el('light').classList.toggle('held', on); }
const shine = e => { if (lamp.id === null) setLamp(true, e.pointerId); }; // ein zweiter Finger übernimmt die Lampe nicht
for (const [node, down] of [
  [el('stick'), e => grab(e, false)],
  [el('light'), shine],
  [el('call'), () => { if (S.mode === 'play' && !paused) calling = true; }],
  [canvas, e => {
    if (S.mode !== 'play' || paused || e.pointerType === 'mouse') return;
    if (e.clientX < innerWidth / 2) grab(e, true); else shine(e);
  }],
]) {
  node.addEventListener('pointerdown', e => { e.preventDefault(); node.setPointerCapture(e.pointerId); down(e); });
  node.addEventListener('pointermove', e => { if (e.pointerId === stick.id) steer(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(t, e => {
    if (e.pointerId === stick.id) letGo();
    if (e.pointerId === lamp.id) setLamp(false);
  });
}
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  setTouch(true);
  if (e.isPrimary) { letGo(); setLamp(false); } // erster Finger auf dem Glas: falls ein Loslassen verloren ging, hängt nichts mehr
}, true);
addEventListener('pointerup', () => { if (!paused) sound.unlock(); }); // iOS gibt Ton erst beim Loslassen frei
for (const t of ['contextmenu', 'gesturestart', 'dblclick']) addEventListener(t, e => e.preventDefault());
document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

const showSound = () => { soundButton.setAttribute('aria-pressed', sound.muted); soundButton.setAttribute('aria-label', sound.muted ? 'Ton an' : 'Ton aus'); };
function toggleSound() { sound.muted = !sound.muted; store.set('potsdam-nacht-muted', sound.muted ? '1' : '0'); showSound(); }
onTap('sound', () => { toggleSound(); if (!paused) sound.unlock(); if (!openMenu()) canvas.focus({ preventScroll: true }); });
showSound();

// Große Bildschirme (iPad, Rechner) zeigen mehr von der Stadt statt nur größere Pixel
function resize() {
  const box = el('stage').getBoundingClientRect(), ratio = box.width / box.height, large = Math.min(innerWidth, innerHeight) >= 600;
  if (!box.width || !box.height) return;
  let w, h;
  if (ratio < 1.2) { w = large ? 270 : 200; h = Math.round(Math.max(180, Math.min(large ? 400 : 320, w / ratio))); }
  else { h = large ? 232 : 200; w = Math.round(Math.max(240, Math.min(460, h * ratio))); }
  const k = Math.min(box.width / w, box.height / h);
  if (w !== canvas.width || h !== canvas.height) { W = canvas.width = night.width = w; H = canvas.height = night.height = h; }
  canvas.style.width = w * k + 'px'; canvas.style.height = h * k + 'px';
  el('stage').style.setProperty('--k', k);
  screen2d.imageSmoothingEnabled = false;
}
addEventListener('resize', () => { letGo(); setLamp(false); resize(); }); // nach dem Drehen liegt der Stick woanders
if (window.ResizeObserver) new ResizeObserver(resize).observe(el('stage')); // iOS meldet die endgültige Größe oft erst nach dem resize-Ereignis
setTouch(matchMedia('(pointer:coarse)').matches || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1));

// Tipps für Neue: jeder genau einmal je Gerät, und nur wenn gerade keine andere Meldung steht
const TIPS = [
  ['start', S => S.time > 150 && S.time < 900 && !S.chased, ['LEUCHTE EINE GANG AN, BIS SIE ABHAUT', 'DER GELBE PFEIL ZEIGT DEN WEG']],
  ['tag', S => S.litter.some(l => l.kind === 'tag'), ['GRAFFITI AN EINER HAUSWAND!', 'BLEIB KURZ DAVOR STEHEN']],
  ['empty', S => S.p.empty, ['AKKU LEER', 'LAMPE AUS, DANN LÄDT ER NACH']],
  ['full', S => S.litter.length > LIMIT * 0.6, ['DER MÜLLBALKEN WIRD VOLL!', 'SAMMLE EIN ODER RUF DIE POLIZEI']],
];
function tips() {
  if (S.mode !== 'play' || paused || S.toastT > 0) return;
  for (const [id, when, lines] of TIPS) if (!save.tips[id] && when(S)) { save.tips[id] = 1; persist(); say(S, lines, 280); return; }
}

const fx = (name, arg) => {
  sound.fx(name);
  if (name === 'win' || name === 'lose') saveRecord();
  if (name === 'find' && !save.maps[M.id].found.includes(arg)) { save.maps[M.id].found.push(arg); persist(); } // Entdeckungen bleiben
};
let last = 0, rest = 0, spoken = '', calls = -1;
addEventListener('blur', () => { release(); pause(); });
addEventListener('pagehide', saveRecord);
document.addEventListener('visibilitychange', () => {
  release();
  if (document.hidden) pause();
  if (!sound.ctx) return;
  if (document.hidden) sound.ctx.suspend(); else if (!paused) sound.ctx.resume().catch(() => {});
});

function frame(now) {
  requestAnimationFrame(frame); // zuerst, damit ein Fehler die Schleife nicht beendet
  if (last) rest = Math.min(rest + now - last, 100);
  last = now;
  if (paused) rest = 0;
  while (rest >= 1000 / 60) { step(S, input(), fx); rest -= 1000 / 60; }
  tips();
  showMenus();
  if (S.calls !== calls) { calls = S.calls; el('calls').textContent = calls; el('call').classList.toggle('none', !calls); el('call').setAttribute('aria-label', `Polizei rufen, noch ${calls} Anrufe`); }
  const line = S.mode === 'play' && S.toastT > 0 ? S.toast.join('. ') : '';
  if (line !== spoken) { spoken = line; if (line) announce(line); } // Meldungen auch für Screenreader
  sound.music(S.mode === 'play' && !paused);
  draw();
}
requestAnimationFrame(frame);
// Offline spielbar und als App installierbar: sw.js legt alle Dateien auf dem Gerät ab
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
