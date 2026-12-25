'use strict';
/* Potsdam bei Nacht, Teil 3 von 3: Spiel. Erkundungsspiel in Draufsicht, keine Abhängigkeiten.
   Aufbau: 1 Regeln, 2 Spiellogik, 3 Ton, 4 Bild, 5 Eingabe und Schleife. */

// ---------- 1 Regeln ----------
// Alle Zeiten, Schwellen, Preise und Wirkungen hier sind SPIELMODELL: erfunden für Spaß und Balance, keine Statistik.
const SPEED = 1.3, BEAM = 92, HALF = 0.42, BATTERY = 500, LIMIT = 70, TALK_TIME = 55, START_LITTER = 2, TIDY = 15;
const NIGHT_WAVES = 7, NIGHT_LENGTHS = [40, 45, 40, 50, 40, 45, 55], WAVE_LENGTHS = [35, 45, 55]; // Sekunden. „Eine Nacht“ dauert immer 315 Sekunden.
const FLOOD_ON = 15 * 60, FLOOD_REST = 30 * 60;  // Flutlicht: Leuchtdauer und Pause danach
const COP_TIME = 11 * 60, COP_SPEED = 1.7, COP_RANGE = 46, MAX_CALLS = 3;
const SCRUB = 40, REPORT = 70, EMPTY = 26;        // so lange steht man vor einem Tag, vor Sperrmüll, an einem Papierkorb
const BIN_CAP = 5, BIN_NEAR = 84, BIN_USE = 0.6; // Papierkorb: Fassungsvermögen, Einzugsbereich, Anteil, der im Korb landet
const GUST_WARN = 240, GUST_TIME = 150, GUST_SPEED = 0.8;
const HELP_TIME = 20 * 60, STREAK = 6, STREAK_GAP = 240; // Nachbarn machen mit, wenn man sechs Teile in Folge aufhebt
const CLUB_SHARE = [0, 0.3, 0.45, 0.6], WALL_SHARE = [0, 0.4, 0.65, 0.85], WORK_RANGE = 64;
const SWEEP_SPEED = 0.7, SWEEP_REST = 50, RAVE_COINS = 6; // Kehrmaschine: Tempo und Pause nach jedem Teil. Rave: Taler, wenn alle zuhören
const COFFEE = 'https://buymeacoffee.com/birkenbyte'; // Unterstützerlink im Hauptmenü. Leer heißt: kein Link. Derselbe Link steht im Heft (index.html) und in ueber.html
// Online-Bestenliste (Supabase, siehe backend/bestenliste.sql). Der Schlüssel ist öffentlich und darf nur
// zwei Funktionen aufrufen: eintragen und die besten Einträge lesen. Ohne url gibt es keine Bestenliste.
const BOARD = { url: 'https://mvejhcifvgjhmucrknlo.supabase.co', key: 'sb_publishable_-qwni9nfdjwE-LIwKzRuyg_cAgfRyVv' }; // gitleaks:allow, öffentlicher Schlüssel (publishable), kein Geheimnis

// Anlässe: dieselbe Karte, andere Nacht
const EVENTS = {
  none: { name: 'NORMALE NACHT', sub: '' },
  silvester: { name: 'SILVESTER', sub: 'BÖLLER UND RAKETEN: RESTE FALLEN VOM HIMMEL', first: 5 },
  sommer: { name: 'SOMMERNACHT', sub: 'HELL UND VOLL: MEHR LEUTE SIND UNTERWEGS', first: 4 },
};
const EVENT_IDS = Object.keys(EVENTS);
// Wer heute unterwegs ist: An Silvester ist die Böller-Runde immer dabei, im Sommer der Grill-Trupp
const groupTypes = S => { const g = EVENTS[S.event].first; return g === undefined ? M.types : [g, ...M.types.filter(t => t !== g)]; };
// Wind: Name der Herkunft und Richtung, in die er weht
const WINDS = [['WESTEN', 1, 0], ['OSTEN', -1, 0], ['NORDEN', 0, 1], ['SÜDEN', 0, -1], ['NORDWESTEN', 0.7, 0.7], ['NORDOSTEN', -0.7, 0.7], ['SÜDWESTEN', 0.7, -0.7], ['SÜDOSTEN', -0.7, -0.7]];
const HEAVY = ['scooter', 'cart', 'sofa', 'grill', 'tag']; // das trägt kein Wind davon

// Jede Welle wird etwas schwerer
// Die Wellen sind kurz, deshalb zählt für die Schwierigkeit die Stufe m: Sie wächst mit jeder Welle um 0,6.
const difficulty = n => {
  const m = 1 + (n - 1) * 0.6;
  return {
    groups: Math.min(M.maxGangs, 2 + Math.floor(m / 2)),  // so viele Gruppen stehen gleichzeitig draußen
    arrive: Math.round(1.6 + 0.75 * m),                   // so viele Gruppen kommen in dieser Welle an: 2 in Welle 1, 4 in Welle 5, 6 in Welle 10
    size: Math.min(5, 3 + Math.floor((m - 1) / 3)),       // Leute pro Gruppe: einer mehr ab Welle 6 und ab Welle 11
    litter: (m < 14 ? 1 - 0.06 * (m - 1) : 0.22 * 0.93 ** (m - 14)) * 0.6, // Pause zwischen zwei Teilen, schrumpft immer weiter
    talk: Math.min(95, TALK_TIME + 5 * (m - 1)),          // nötige Leuchtdauer, bis jemand zuhört
    speed: Math.min(1.7, 1 + 0.05 * (m - 1)),             // Tempo der Leute
  };
};
const rules = S => {
  const D = difficulty(S.wave);
  D.talk *= 0.87 ** S.up.talk * (HEROES[S.hero].talk0 || 1); // gute Sprüche und wer ohnehin jeden kennt
  if (!S.endless) D.litter *= 1.35; // „Eine Nacht“ ist gemächlicher
  D.litter *= Math.max(1, M.cells.length / 6200) ** 0.75; // große Karte, lange Wege: Dafür fällt Müll langsamer an
  if (S.event === 'sommer') { D.groups = Math.min(M.maxGangs + 1, D.groups + 1); D.talk *= 0.85; } // laue Nacht: mehr Leute, im Hellen hören sie eher zu
  return D;
};

// Nachtplan: Was von außen kommt, steht vor der Nacht fest und hängt nur vom Startwert ab, nie von den eigenen Zügen.
// Wer dieselbe Nacht noch einmal spielt, trifft auf dieselben Ankünfte, denselben Wind und denselben Sperrmüll.
const mix = (a, b) => { let h = (a ^ Math.imul(b + 1, 0x9e3779b1)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
function planWave(S, n) {
  const R = { seed: mix(S.seed0, n) }, r = () => rnd(R), types = groupTypes(S), D = difficulty(n);
  const len = (S.endless ? WAVE_LENGTHS[Math.floor(r() * 3)] : NIGHT_LENGTHS[(n - 1 + S.seed0) % NIGHT_WAVES]) * 60;
  const count = D.arrive + (S.event === 'sommer' ? 1 : 0), arrivals = [];
  for (let i = 0; i < count; i++) arrivals.push({
    t: n === 1 && i < 2 ? 0 : Math.round((i + r() * 0.8) / count * len * 0.65),
    g: n === 1 && i === 0 && S.event !== 'none' ? types[0] : types[Math.floor(r() * types.length)],
    spot: Math.floor(r() * M.spots.length), u: r(), stay: Math.round((35 + r() * 30) * 60),
  });
  const gusts = len < 50 * 60 || n < 3 ? 1 : 2, wind = [];
  for (let i = 0; i < gusts; i++) wind.push({ t: Math.round(15 * 60 + (i + r() * 0.7) / gusts * (len - 25 * 60)), dir: Math.floor(r() * WINDS.length), drift: Array.from({ length: 3 + Math.floor(n / 2) }, r) });
  const bulky = [];
  if (n > 1) for (let i = 0; i < 1 + (n > 5) + (n > 11); i++) bulky.push({ t: Math.round((0.15 + r() * 0.4) * len), u: r() });
  // Seltenes Ereignis: ab Welle 2 in jeder zweiten Welle, auf jeder Karte gleich wahrscheinlich
  let special = null;
  if (n > 1 && r() < 0.5) {
    const u = r();
    special = { kind: u < 0.45 ? 'rave' : u < 0.75 ? 'run' : 'sweep', t: Math.round((0.15 + r() * 0.25) * len), spot: Math.floor(r() * M.spots.length), g: types[Math.floor(r() * types.length)], size: Math.min(9, 6 + Math.floor(n / 4)) };
  }
  return { len, arrivals, wind, bulky, special };
}

// Shop nach jeder Welle: Kosten je Stufe in Talern. Links Ausrüstung, rechts Angebote der Stadt (care), in Leserichtung des Rasters
const SHOP = [
  { id: 'scooter', name: 'E-SCOOTER', short: 'SCHNELLER', cost: [12, 22, 36, 55] },
  { id: 'lamp', name: 'GROSSE LAMPE', short: 'LEUCHTET WEITER', cost: [12, 22, 36, 55] },
  { id: 'akku', name: 'AKKU', short: 'HÄLT LÄNGER', cost: [10, 18, 30, 46] },
  { id: 'grab', name: 'MÜLLGREIFER', short: 'GREIFT WEIT', cost: [10, 18, 30, 46] },
  { id: 'talk', name: 'GUTE SPRÜCHE', short: 'HÖREN EHER ZU', cost: [12, 22, 36, 55] },
  { id: 'scrub', name: 'SCHRUBBER', short: 'PUTZT SCHNELLER', cost: [8, 16, 28] },
  { id: 'street', name: 'STREETWORK', short: 'KONTAKT VOR ORT', cost: [20, 36, 56], care: true },
  { id: 'club', name: 'JUGENDCLUB', short: 'ORT ZUM FEIERN', cost: [20, 36, 56], care: true },
  { id: 'wall', name: 'FREIE WAND', short: 'BILDER STATT TAGS', cost: [12, 24, 40], care: true },
  { id: 'bins', name: 'GROSSE KÖRBE', short: 'FASSEN MEHR', cost: [10, 20, 34], care: true },
  { id: 'hood', name: 'NACHBARSCHAFT', short: 'HILFT ÖFTER MIT', cost: [14, 26, 42], care: true },
  { id: 'sweep', name: 'KEHRMASCHINE', short: 'FEGT VON ALLEIN', cost: [28, 50, 80], care: true },
  { id: 'patrol', name: 'STREIFE', short: '1 WELLE RUHE', cost: [12] }, // für die nächste Welle, jede Buchung kostet mehr
];
const UPGRADES = SHOP.filter(i => i.id !== 'patrol').map(i => i.id);
const maxLevel = item => item.id === 'patrol' ? 1 : item.cost.length;
const level = (S, item) => item.id === 'patrol' ? (S.patrol > 0 ? 1 : 0) : S.up[item.id];
const price = (S, item) => item.id === 'patrol' ? item.cost[0] + 5 * S.patrols + S.patrols ** 2 : item.cost[Math.min(item.cost.length - 1, level(S, item))]; // Streife: 12, 18, 26, 36, 48 ...
const careCount = S => SHOP.reduce((n, i) => n + (i.care ? S.up[i.id] : 0), 0);
// Figuren: gleiche Regeln, jede mit einer kleinen Stärke. Bilder stehen in art.js.
const HEROES = {
  fritz: { name: 'FRITZ', perk: 'KÖNIGLICHE LAMPE: LEUCHTET WEITER', beam: 1.15, intro: ['DER ALTE FRITZ MACHT NACHTSCHICHT.', 'BEFEHLEN HILFT NICHT MEHR. REDEN SCHON.'],
    yes: 'OKAY, MAJESTÄT', talk: ['IST DAS EIN KOSTÜM?', 'COOLER HUT'], wind: 'FRITZ BEFIEHLT: WIND, HALT!' },
  atze: { name: 'ATZE', perk: 'KENNT JEDEN: LEUTE HÖREN EHER ZU', talk0: 0.85, intro: ['ATZE DREHT SEINE RUNDE DURCH DIE NACHT.', 'ER KENNT HIER FAST JEDEN. REDEN HILFT.'],
    yes: 'FÜR DICH IMMER', talk: ['COOLE CAP', 'WAS HÖRST DU DA?'], wind: 'ATZE RUFT: EY, WIND, CHILL MAL!' },
  lotte: { name: 'LOTTE', perk: 'IMMER AUF TRAB: LÄUFT SCHNELLER', speed: 1.1, intro: ['LOTTE IST SCHNELLER ALS DER WIND.', 'MEISTENS. REDEN HILFT TROTZDEM.'],
    yes: 'OKAY, CHEFIN', talk: ['COOLE JACKE', 'WO RENNST DU HIN?'], wind: 'LOTTE RUFT: WIND, ES REICHT!' },
  dino: { name: 'DINO', perk: 'BELIEBT: NACHBARN HELFEN EHER', streak: 2, intro: ['DINO, HELD DER NACHT, IST UNTERWEGS.', 'WER IM KOSTÜM STECKT, BLEIBT GEHEIM.'],
    yes: 'OKAY, DINO. RAWR.', talk: ['IST DAS EIN KOSTÜM?', 'RAWR!'], wind: 'DINO BRÜLLT DEN WIND AN' },
};
const HERO_IDS = Object.keys(HEROES);
const stats = S => {
  const h = HEROES[S.hero], up = S.up;
  return {
    speed: SPEED * (1 + 0.12 * up.scooter) * (h.speed || 1),
    beam: (BEAM + 16 * up.lamp) * (h.beam || 1), half: HALF + 0.04 * up.lamp,
    battery: BATTERY * (1 + 0.35 * up.akku), charge: 1.6 + 0.35 * up.akku,
    grab: 13 + 8 * up.grab,
    work: 0.8 ** up.scrub,                                         // Schrubben, Melden und Leeren gehen schneller
    binCap: BIN_CAP + 3 * up.bins, binUse: BIN_USE + 0.08 * up.bins, // große Körbe fassen mehr und fangen mehr auf
    streak: Math.max(2, STREAK - up.hood - (h.streak || 0)), helpers: 3 + up.hood, helpTime: HELP_TIME + 300 * up.hood,
  };
};

// ---------- 2 Spiellogik (60 Schritte pro Sekunde, der Zustand S ist reines JSON) ----------
// Figuren stoßen mit den Füßen an: Kasten 7 x 5 um den Fußpunkt, so passen sie auch durch eine Lücke von einer Zelle
const free = (x, y) => !M.solidAt(x - 3.5, y - 4) && !M.solidAt(x + 3.4, y - 4) && !M.solidAt(x - 3.5, y) && !M.solidAt(x + 3.4, y);
const rnd = S => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };
const anchor = c => [(c % M.gw) * CELL + 4, Math.floor(c / M.gw) * CELL + 6]; // Fußpunkt mitten in einer Zelle
const cellOf = (x, y) => Math.floor((y - 2) / CELL) * M.gw + Math.floor(x / CELL);
const pick = (S, list) => list[Math.floor(rnd(S) * list.length)];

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
// Abstand jeder Zelle zum nächsten Ziel, nur über begehbare Zellen
function flow(points) {
  const d = new Int16Array(M.gw * M.gh).fill(-1), q = [];
  for (const o of points) { const c = cellOf(o.x, o.y); if (M.reach[c] && d[c] < 0) { d[c] = 0; q.push(c); } }
  for (let h = 0; h < q.length; h++) for (const n of [q[h] - 1, q[h] + 1, q[h] - M.gw, q[h] + M.gw]) if (M.reach[n] && d[n] < 0) { d[n] = d[q[h]] + 1; q.push(n); }
  return d;
}
// Ein Schritt bergab im Abstandsfeld. false heißt: angekommen oder kein Weg.
function follow(o, d, speed) {
  const cell = cellOf(o.x, o.y), v = d[cell];
  if (!(v > 0)) return false;
  const next = [cell - 1, cell + 1, cell - M.gw, cell + M.gw].find(n => d[n] === v - 1);
  if (next === undefined) return false;
  const [tx, ty] = anchor(next), e = Math.hypot(tx - o.x, ty - o.y) || 1;
  walk(o, (tx - o.x) / e * speed, (ty - o.y) / e * speed);
  o.step += speed; if (Math.abs(tx - o.x) > 1) o.face = tx < o.x ? -1 : 1; o.up = ty < o.y - Math.abs(tx - o.x);
  return true;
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
const card = (S, id) => { if (!S.cards.includes(id)) S.cards.push(id); }; // Faktenkarte freischalten: Gezeigt wird sie erst in der nächsten Pause

// Feste Orte je Karte, einmal berechnet: ein Papierkorb an jedem Treffpunkt, dazu Stellplätze für Clubwagen und freie Wand.
// Nur Zwischenspeicher, gehört nicht zum Spielstand. fields: Wegfelder zu Club und Wand.
const SITES = {};
function sites() {
  if (SITES[M.id]) return SITES[M.id];
  const ok = (x, y) => free(x, y) && M.reach[cellOf(x, y)];
  const bins = M.spots.map(([sx, sy]) => {
    for (const [dx, dy] of [[14, 2], [-14, 2], [0, 12], [0, -10], [22, 10], [-22, 10], [22, -10], [-22, -10], [0, 0]]) if (ok(sx * T + dx, sy * T + dy)) return [Math.round(sx * T + dx), Math.round(sy * T + dy)];
    return [sx * T, sy * T];
  });
  const taken = [[M.start[0] * T, M.start[1] * T], ...M.finds.map(f => [f.x * T, f.y * T]), ...M.lights.map(l => [l.x * T, l.y * T]), ...bins];
  // freier Stellplatz für ein Bild der Breite w: alle Zellen darunter begehbar, nichts Wichtiges verdeckt
  const lot = (w, from) => {
    for (let i = 0; i < M.spots.length; i++) {
      const [sx, sy] = M.spots[(from + i) % M.spots.length];
      for (const dy of [-40, 40, -24, 24, -56, 56, 0]) for (const dx of [-60, 30, -90, 60, -30, 0]) {
        const x = Math.round(sx * T + dx), y = Math.round(sy * T + dy);
        let fits = true;
        for (let cx = x; cx <= x + w && fits; cx += 4) for (let cy = y - 30; cy <= y + 10 && fits; cy += 4) fits = ok(cx, cy);
        if (fits && !taken.some(([tx, ty]) => tx > x - 26 && tx < x + w + 26 && ty > y - 60 && ty < y + 34)) { taken.push([x + w / 2, y]); return [x, y]; }
      }
    }
    return null;
  };
  const club = lot(58, 2), wall = lot(46, 5);
  return SITES[M.id] = { bins, club, wall, fields: {} };
}
const door = () => { const s = sites(); return s.club && { x: s.club[0] + 36, y: s.club[1] + 6 }; };
const easel = () => { const s = sites(); return s.wall && { x: s.wall[0] + 23, y: s.wall[1] + 6 }; };
const field = (key, at) => sites().fields[key] || (sites().fields[key] = flow([at]));

// Offene Aufgaben: jedes Teil Müll und jedes Tag zählt eins, Sperrmüll drei. Volle Körbe und Menschen zählen nie.
const load = S => S.litter.reduce((n, l) => n + (l.big ? 3 : 1), 0);
const loose = l => l.kind !== 'tag' && !l.big;

function drop(S, kind, x, y) {
  if (!free(x, y)) return; // nie in Mauern oder im Wasser
  S.litter.push({ x: Math.round(x), y: Math.round(y), kind: kind === 'tag' ? 'spray' : kind }); // Sprayer lassen Dosen fallen
}
// Jemand hat etwas übrig: Steht ein Korb mit Platz in der Nähe, landet das meiste darin
function discard(S, k) {
  const st = stats(S), bin = S.bins.find(b => b.fill < st.binCap && Math.hypot(b.x - k.x, b.y - k.y) < BIN_NEAR);
  if (bin && rnd(S) < st.binUse) { bin.fill++; S.binned++; return; }
  drop(S, TYPES[k.g][1], k.x, k.y);
}
// Ein Tag landet an der nächsten freien Hauswand. Gibt es eine freie Wand, zieht es einen Teil der Sprayer von selbst dorthin.
function spray(S, k) {
  if (S.cops.some(c => !c.out && Math.hypot(c.x - k.x, c.y - k.y) < COP_RANGE * 1.6)) { k.say = 'NICHT JETZT'; k.sayT = 90; return; }
  if (easel() && rnd(S) < WALL_SHARE[S.up.wall]) { k.ok = 3; k.say = 'AB ZUR FREIEN WAND'; k.sayT = 110; settle(S, k); return; }
  let best = -1, near = 70;
  for (const c of M.walls) {
    const [x, y] = anchor(c), d = Math.hypot(x - k.x, y - k.y);
    if (d < near && !S.litter.some(l => l.kind === 'tag' && l.x === x && l.y === y)) { near = d; best = c; }
  }
  if (best < 0) return drop(S, 'tag', k.x, k.y);
  const [x, y] = anchor(best);
  S.litter.push({ x, y, kind: 'tag', v: Math.floor(rnd(S) * 3), scrub: 0 });
}
// Eine Gruppe gilt als geklärt, wenn niemand mehr unangesprochen ist. Dafür gibt es keinen Taler, nur einen vollen Akku.
function settle(S, k, fx, quiet) {
  const group = S.groups.find(o => o.id === k.id);
  if (!group || group.done || S.kids.some(o => o.id === k.id && !o.ok && !o.gone)) return;
  group.done = true;
  if (quiet) say(S, [TYPES[k.g][0] + ' BLEIBT RUHIG'], 120);
  else if (fx) {
    S.p.battery = stats(S).battery; S.p.empty = false; fx('calm');
    if (group.rave) { S.coins += RAVE_COINS; S.raves++; say(S, ['DER RAVE RÄUMT AUF', 'DAFÜR GIBT ES ' + RAVE_COINS + ' TALER'], 200); }
    else say(S, [TYPES[k.g][0] + ' MACHT MIT']);
  }
}
const YES = ['OH, STIMMT.', 'RÄUM ICH WEG', 'MACH ICH', 'SORRY!', 'GUTER PUNKT'];
const DONE = ['ERLEDIGT', 'SO, WEG DAMIT', 'PASST'];
const TALK = ['WAS GEHT?', 'SCHÖNER ABEND', 'HAHA!', 'ECHT JETZT?', 'UND DANN?'];
const WORK = ['ALLES GUT BEI EUCH?', 'WIE LÄUFT ES?', 'BRAUCHT IHR WAS?'];
const CLUB_LINES = ['AB IN DEN CLUB', 'DRINNEN LÄUFT MUSIK', 'LIEBER KICKERN'];
// Angesprochen: Die Person hört zu und räumt gleich ein Teil weg, mit Streetwork in der Nähe zwei
function address(S, k, fx) {
  const sprayer = TYPES[k.g][1] === 'tag' && S.up.wall > 0 && easel();
  k.ok = sprayer ? 3 : 1; k.jobs = S.workers.some(w => Math.hypot(w.x - k.x, w.y - k.y) < WORK_RANGE) ? 3 : 2; k.think = 0; k.tries = 0;
  k.say = sprayer ? 'AB ZUR FREIEN WAND' : pick(S, [...YES, 'KLAR, ' + HEROES[S.hero].name, HEROES[S.hero].yes]); k.sayT = 90; S.talked++; fx('talk');
  settle(S, k, fx);
}
// Von der Streife angesprochen: Die Person wird ruhig und macht keinen Müll mehr, räumt aber auch nichts weg. Dafür gibt es keine Punkte.
function calm(S, k, fx) {
  k.ok = 2; k.stay = 500 + rnd(S) * 500; k.say = 'ALLES KLAR'; k.sayT = 80; S.calmed++;
  settle(S, k, fx, true);
}
function addGroup(S, g, [hx, hy], size, fresh = false, stay = 1e9, club = false, rave = false) {
  const id = S.nextId++, X = hx * T, Y = hy * T;
  const near = () => {
    for (let i = 0; i < 60; i++) { const x = X + (rnd(S) - 0.5) * 90, y = Y + (rnd(S) - 0.5) * 60; if (free(x, y) && M.reach[cellOf(x, y)] && sees(X, Y, x, y)) return [x, y]; }
    return [X, Y];
  };
  S.groups.push({ id, g, x: X, y: Y, done: club, stay, rave });
  for (let i = 0; i < size; i++) {
    const [x, y] = near();
    S.kids.push({ id, g, x, y, tx: x, ty: y, ax: x, ay: y, rest: rnd(S) * 100, litter: rave ? 150 + rnd(S) * 500 : 300 + rnd(S) * 1500, rave, talk: 0, ok: club ? 4 : 0, jobs: 0, think: 0, tries: 0, busy: 0, stay: 0, gone: 0, born: fresh ? 40 : 0, step: 0, face: 1, up: false, say: club && !i ? pick(S, CLUB_LINES) : '', sayT: club && !i ? 140 : 0 });
  }
  if (!club) for (let i = 0; i < START_LITTER; i++) drop(S, TYPES[g][1], ...near());
}
function newGame(mode, seed = 7, endless = false, event = 'none', hero = 'fritz') {
  const S = {
    mode, seed, seed0: seed, endless, event, hero, t: 0, time: 0, wait: 0, wave: 1, waveT: 0, bonus: 0, tidy: 0, tidied: 0, coins: 0, calls: 1, patrol: 0, patrols: 0, nextId: 0, next: 0,
    picked: 0, helped: 0, emptied: 0, reported: 0, art: 0, talked: 0, calmed: 0, binned: 0, inClub: 0, swept: 0, raves: 0, peak: 0, streak: 0, streakT: 0, helpT: 0, helpWave: 0,
    area: '', banner: 0, toast: [], toastT: 0, record: false, flash: null, gust: null, cards: [],
    up: Object.fromEntries(UPGRADES.map(id => [id, 0])), found: [], flood: M.lights.map(() => -FLOOD_REST), cops: [], copT: 0, radios: [], workers: [], helpers: [], sweepers: [],
    p: { x: M.start[0] * T, y: M.start[1] * T, aim: -Math.PI / 2, step: 0, dir: 'up', battery: BATTERY, on: false, empty: false },
    groups: [], kids: [], litter: [], bins: sites().bins.map(([x, y]) => ({ x, y, fill: 0, t: 0 })),
  };
  S.cur = planWave(S, 1);
  if (mode === 'title') { const types = groupTypes(S); M.spots.slice(0, 6).forEach((spot, i) => addGroup(S, types[i % types.length], spot, 3)); } // Kulisse für das Menü
  else say(S, event === 'none' ? ['WELLE 1'] : ['WELLE 1', EVENTS[event].name]);
  return S;
}
// Punkte gibt es für gelöste Aufgaben, für Gespräche, für Entdeckungen und für eine saubere Stadt am Ende der Welle.
// Nie dafür, dass Menschen verschwinden: Wer geht oder im Club feiert, zählt nicht.
const points = S => S.picked + S.helped + S.talked * 2 + S.emptied * 2 + S.reported * 3 + S.art * 3 + S.found.length * 10 + S.tidy;

// Ankünfte laut Nachtplan: Die nächste Gruppe kommt zu ihrer Zeit, sobald draußen Platz ist. Wer bleibt, geht irgendwann von selbst.
function arrive(S, D) {
  S.kids = S.kids.filter(k => k.gone < 110);
  S.groups = S.groups.filter(o => !o.done || S.kids.some(k => k.id === o.id));
  for (const o of S.groups) if (!o.done && --o.stay <= 0) { // die Gruppe zieht weiter, ihr Müll bleibt
    o.done = true;
    S.kids.forEach((k, i) => { if (k.id === o.id && !k.ok && !k.gone) { k.gone = 1; k.ax = o.x; k.ay = o.y; if (!(i % 3)) { k.say = 'WIR ZIEHEN WEITER'; k.sayT = 90; } } });
  }
  const a = S.cur.arrivals[S.next];
  if (!a || S.waveT < a.t) return;
  // Platz ist erst wieder, wenn eine Gruppe wirklich weg ist. Wer nach dem Ansprechen ruhig dableibt, hält den Treffpunkt besetzt.
  if (S.groups.filter(o => S.kids.some(k => k.id === o.id && !k.gone && k.ok !== 4)).length >= D.groups) return;
  // Der Wunschort steht im Plan. Ist er besetzt, kommt der nächste freie an die Reihe. Wo die Spielfigur gerade steht, spielt keine Rolle.
  const clear = s => !S.groups.some(o => Math.hypot(o.x - s[0] * T, o.y - s[1] * T) < 90);
  const order = M.spots.map((_, i) => M.spots[(a.spot + i) % M.spots.length]);
  const far = s => Math.hypot((s[0] - M.start[0]) * T, (s[1] - M.start[1]) * T) > 200;
  const spot = (S.time < 4 && order.find(s => clear(s) && far(s))) || order.find(clear);
  if (!spot) return;
  S.next++;
  const club = !!door() && a.u < CLUB_SHARE[S.up.club];
  addGroup(S, a.g, spot, D.size, S.time > 4, a.stay, club);
  if (club) card(S, 'club');
}

// Streife: Polizei und Ordnungsamt gehen zu zweit von Gruppe zu Gruppe. Wo sie stehen, wird nicht gemüllt und nicht gesprüht,
// und wer länger angesprochen wird, bleibt ruhig. Aufräumen hilft dort niemand. Per Funk kurz, gebucht für die ganze nächste Welle.
let trail = []; // Wegfelder von Streifen, Streetwork und Nachbarn. Nur ein Zwischenspeicher, gehört nicht zum Spielstand.
const newCop = S => { const [x, y] = place(S, 70, 130) || [S.p.x, S.p.y]; return { x, y, group: -1, step: 0, face: 1, up: false, out: 0, born: 30 }; };
function callPatrol(S, fx) {
  if (S.cops.length) return;
  if (S.calls <= 0) { say(S, ['KEIN FUNKGERÄT MEHR'], 110); fx('deny'); return; }
  S.calls--; S.copT = COP_TIME; trail = [];
  S.cops.push(newCop(S), newCop(S));
  say(S, ['STREIFE KOMMT VORBEI'], 150); fx('siren');
}
function copStep(S) {
  if (!S.cops.length) return;
  S.copT--;
  const open = S.kids.filter(k => !k.gone && !k.ok);
  S.cops.forEach((c, i) => {
    if (c.born > 0) c.born--;
    if (c.out) { c.out++; return; }
    if (S.copT <= 0 && !S.patrol) { c.out = 1; return; }
    if (i && !S.cops[0].out) { if (c.group !== S.cops[0].group) { c.group = S.cops[0].group; trail[i] = null; } } // die zweite Person bleibt bei der ersten
    else if (!open.some(k => k.id === c.group)) { // nächste Gruppe suchen
      const ids = [...new Set(open.map(k => k.id))], far = id => { const o = S.groups.find(g => g.id === id); return Math.hypot(o.x - c.x, o.y - c.y); };
      c.group = ids.length ? ids.reduce((a, b) => far(a) <= far(b) ? a : b) : -1; trail[i] = null;
    }
    if (c.group < 0) { c.step = 0; return; }
    if (!trail[i] || (S.t + i * 6) % 12 === 0) trail[i] = flow(open.filter(k => k.id === c.group));
    if (!follow(c, trail[i], COP_SPEED)) c.step = 0;
  });
  S.cops = S.cops.filter(c => c.out <= 40);
}
// Streetwork: läuft von Gruppe zu Gruppe und bleibt eine Weile. Sucht Kontakt, kontrolliert nicht, meldet nichts weiter.
function workStep(S) {
  while (S.workers.length < S.up.street) { const [x, y] = place(S, 60, 160) || [S.p.x, S.p.y]; S.workers.push({ x, y, group: -1, rest: 0, step: 0, face: 1, up: false, born: 30, say: '', sayT: 0 }); }
  const open = S.groups.filter(o => !o.done);
  S.workers.forEach((w, i) => {
    if (w.born > 0) w.born--;
    if (w.sayT > 0) w.sayT--;
    if (w.rest > 0) { w.rest--; w.step = 0; return; }
    let home = open.find(o => o.id === w.group);
    if (!home) { // nächste Gruppe, die noch niemand besucht
      const rest = open.filter(o => !S.workers.some((v, j) => j !== i && v.group === o.id));
      home = (rest.length ? rest : open).reduce((a, b) => !a || Math.hypot(b.x - w.x, b.y - w.y) < Math.hypot(a.x - w.x, a.y - w.y) ? b : a, null);
      w.group = home ? home.id : -1; trail[4 + i] = null;
    }
    if (!home) { w.step = 0; return; }
    if (!trail[4 + i]) trail[4 + i] = flow([home]);
    if (!follow(w, trail[4 + i], 0.9) || Math.hypot(home.x - w.x, home.y - w.y) < 26) { w.rest = 420 + rnd(S) * 240; w.group = -1; w.say = pick(S, WORK); w.sayT = 110; }
  });
}
// Wegfeld zum nächsten losen Teil, für Nachbarn und Kehrmaschinen. Höchstens zweimal pro Sekunde neu berechnet.
let looseT = 0;
const looseField = S => { if (!trail[8] || S.t - looseT >= 30 || S.t < looseT) { trail[8] = flow(S.litter.filter(loose)); looseT = S.t; } return trail[8]; };
const addHelpers = (S, n, frames) => { S.helpT = frames; for (let i = 0; i < n; i++) { const [x, y] = place(S, 30, 110) || [S.p.x, S.p.y]; S.helpers.push({ x, y, step: 0, face: 1, up: false, born: 30, out: 0 }); } };
// Nachbarn: Wer sechs Teile in Folge aufhebt, bekommt für 20 Sekunden Hilfe. Einmal pro Welle. Mit guter Nachbarschaft früher, länger und zu mehreren.
function helpStep(S, fx) {
  const st = stats(S);
  if (S.streakT > 0 && --S.streakT === 0) S.streak = 0;
  if (S.streak >= st.streak && !S.helpers.length && S.helpWave < S.wave) {
    S.helpWave = S.wave; S.streak = 0; addHelpers(S, st.helpers, st.helpTime);
    say(S, ['NACHBARN MACHEN MIT!', 'VIELE HÄNDE, SCHNELLES ENDE'], 200); fx('calm');
  }
  if (!S.helpers.length) return;
  if (--S.helpT === 0) { S.helpers.forEach(h => { h.out = 1; }); card(S, 'putz'); }
  const d = looseField(S);
  for (const h of S.helpers) {
    if (h.born > 0) h.born--;
    if (h.out) { h.out++; continue; }
    if (!follow(h, d, 1.1)) h.step = 0;
    const i = S.litter.findIndex(l => loose(l) && Math.abs(l.x - h.x) < 10 && Math.abs(l.y - h.y) < 10);
    if (i >= 0) { S.litter.splice(i, 1); S.helped++; S.coins++; fx('pick'); }
  }
  S.helpers = S.helpers.filter(h => h.out <= 40);
}
// Kehrmaschine der Stadtreinigung: fährt von Teil zu Teil und nimmt loses mit. Tags, Sperrmüll und Körbe bleiben Handarbeit.
// Was sie aufnimmt, bringt weder Taler noch Punkte. temp: nur auf Durchfahrt, so viele Schritte noch.
const addSweeper = (S, temp = 0) => { const [x, y] = place(S, 60, 220) || [S.p.x, S.p.y]; S.sweepers.push({ x, y, step: 0, face: 1, up: false, born: 30, out: 0, rest: 0, temp }); };
function sweepStep(S) {
  while (S.sweepers.filter(w => !w.temp).length < S.up.sweep) addSweeper(S);
  if (!S.sweepers.length) return;
  const d = looseField(S);
  for (const w of S.sweepers) {
    if (w.born > 0) w.born--;
    if (w.out) { w.out++; continue; }
    if (w.temp && --w.temp === 0) { w.out = 1; continue; }
    if (w.rest > 0) { w.rest--; w.step = 0; continue; }
    if (!follow(w, d, SWEEP_SPEED)) w.step = 0;
    const i = S.litter.findIndex(l => loose(l) && Math.abs(l.x - w.x) < 9 && Math.abs(l.y - w.y) < 9);
    if (i >= 0) { S.litter.splice(i, 1); S.swept++; w.rest = SWEEP_REST; }
  }
  S.sweepers = S.sweepers.filter(w => w.out <= 40);
}
// Seltenes Ereignis laut Nachtplan: ein spontaner Rave, ein Lauftreff, der im Laufen aufhebt, oder eine Kehrmaschine auf Durchfahrt
function special(S, fx) {
  const e = S.cur.special;
  if (!e || S.waveT !== e.t) return;
  if (e.kind === 'rave') {
    const clear = s => !S.groups.some(o => Math.hypot(o.x - s[0] * T, o.y - s[1] * T) < 90);
    const spot = M.spots.map((_, i) => M.spots[(e.spot + i) % M.spots.length]).find(clear);
    if (!spot) return;
    addGroup(S, e.g, spot, e.size, true, 32 * 60, false, true);
    say(S, ['SPONTANER RAVE!', 'HÖREN ALLE ZU, RÄUMEN SIE AUF'], 230); fx('rave');
  } else if (e.kind === 'run') {
    if (S.helpers.length) return;
    addHelpers(S, 3, 14 * 60); say(S, ['DER LAUFTREFF KOMMT VORBEI', 'DIE HEBEN IM LAUFEN MÜLL AUF'], 220); fx('calm');
  } else { addSweeper(S, 16 * 60); say(S, ['DIE KEHRMASCHINE FÄHRT DURCH', 'IM SHOP BLEIBT SIE FÜR IMMER'], 220); fx('wave'); }
}
// Wind: vier Sekunden Vorwarnung, dann trägt die Böe alles Leichte davon. Volle Körbe verlieren Papier.
function windStep(S, fx) {
  const w = S.cur.wind.find(o => S.waveT >= o.t - GUST_WARN && S.waveT < o.t + GUST_TIME);
  S.gust = w ? { dir: w.dir, in: w.t - S.waveT } : null;
  if (!w) return;
  const [name, wx, wy] = WINDS[w.dir];
  if (S.waveT === w.t - GUST_WARN) { say(S, ['WIND AUS ' + name, 'LEICHTES FLIEGT GLEICH DAVON'], 220); fx('wind'); }
  if (S.waveT === w.t) {
    for (const b of S.bins) if (b.fill >= stats(S).binCap) { b.fill -= 2; for (const d of [5, 11]) drop(S, 'paper', b.x + wx * d + wy * 4, b.y + wy * d + 3); }
    for (const u of w.drift) { const [x, y] = anchor(M.cells[Math.floor(u * M.cells.length)]); drop(S, 'paper', x, y); }
    fx('gust');
  }
  if (S.waveT >= w.t) for (const l of S.litter) {
    if (HEAVY.includes(l.kind) || l.big) continue;
    if (free(l.x + wx * GUST_SPEED, l.y + wy * GUST_SPEED)) { l.x += wx * GUST_SPEED; l.y += wy * GUST_SPEED; }
    if (S.waveT === w.t + GUST_TIME - 1) { l.x = Math.round(l.x); l.y = Math.round(l.y); }
  }
}

function buy(S, id) {
  const item = SHOP.find(i => i.id === id), cost = price(S, item);
  if (level(S, item) >= maxLevel(item)) return 'max';
  if (S.coins < cost) return 'poor';
  S.coins -= cost;
  if (id === 'patrol') { S.patrol = 1; S.patrols++; card(S, 'streife'); } else S.up[id]++;
  if (id === 'street') card(S, 'street');
  return 'ok';
}
function endWave(S, fx) {
  S.bonus = 3 + Math.ceil(S.wave / 2) + (S.event === 'silvester' ? 2 : 0); S.coins += S.bonus; // Silvester ist härter und bringt mehr Taler
  S.tidied = Math.max(0, TIDY - load(S)); S.tidy += S.tidied; // je weniger am Ende der Welle offen ist, desto mehr Punkte
  S.p.on = false; S.wait = 50; S.gust = null;
  if (S.patrol > 0) S.patrol--;
  if (!S.endless && S.wave >= NIGHT_WAVES) { S.mode = 'win'; if (S.event === 'silvester') card(S, 'silvester'); fx('win'); } else { S.mode = 'shop'; fx('wave'); }
}
function nextWave(S) {
  S.wave++; S.waveT = 0; S.mode = 'play'; S.next = 0; S.cur = planWave(S, S.wave);
  S.p.battery = stats(S).battery; S.p.empty = false;
  if (S.radios.length < 2) { const at = place(S, 160); if (at) S.radios.push({ x: at[0], y: at[1] }); } // ein Funkgerät zum Finden
  if (S.patrol > 0 && !S.cops.length) { trail = []; S.cops.push(newCop(S), newCop(S)); }
  say(S, ['WELLE ' + S.wave, S.cur.arrivals.length + ' GRUPPEN, ' + S.cur.len / 60 + ' SEKUNDEN']);
}

function step(S, input, fx) {
  S.t++;
  if (S.mode !== 'play') { if (S.wait > 0) S.wait--; if (S.mode !== 'title') return; }
  const p = S.p, D = rules(S), st = stats(S);
  if (S.mode === 'play') {
    S.time++; S.waveT++;
    arrive(S, D);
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

    // Aufräumen: Müll aufheben, Tags wegschrubben, Sperrmüll melden. Jede erledigte Aufgabe bringt Taler.
    S.litter = S.litter.filter(l => {
      if (l.kind === 'tag' || l.big) { // kurz davor stehen bleiben
        if (Math.abs(l.x - p.x) > 13 || Math.abs(l.y - p.y) > 13) { l.scrub = Math.max(0, l.scrub - 1); return true; }
        if (++l.scrub < (l.big ? REPORT : SCRUB) * st.work) return true;
        if (l.big) { S.reported++; S.coins += 3; card(S, 'sperr'); say(S, ['GEMELDET!', 'DIE STADTENTSORGUNG HOLT ES AB']); } else { S.picked++; S.coins += 2; card(S, 'tag'); }
        fx('pick'); return false;
      }
      if (Math.abs(l.x - p.x) > st.grab || Math.abs(l.y - p.y) > st.grab - 1) return true;
      S.picked++; S.coins++; S.streak++; S.streakT = STREAK_GAP; fx('pick');
      if (S.picked === 20) card(S, 'muell');
      return false;
    });
    // Papierkorb leeren: kurz daneben stehen. Ein leerer Korb fängt wieder das meiste auf.
    for (const b of S.bins) {
      if (!b.fill || Math.abs(b.x - p.x) > 11 || Math.abs(b.y - p.y) > 11) { b.t = 0; continue; }
      if (++b.t < EMPTY * st.work) continue;
      S.coins += b.fill > 2 ? 2 : 1; b.fill = 0; b.t = 0; S.emptied++; card(S, 'korb'); fx('pick');
    }
    S.radios = S.radios.filter(r => {
      if (Math.hypot(r.x - p.x, r.y - p.y) > 14) return true;
      if (S.calls < MAX_CALLS) { S.calls++; say(S, ['FUNKGERÄT GEFUNDEN', 'DAMIT RUFST DU EINMAL DIE STREIFE']); } else { S.coins += 8; say(S, ['FUNKGERÄT GEFUNDEN', 'MEHR GEHT NICHT: 8 TALER']); }
      fx('radio'); return false;
    });
    if (input.call) callPatrol(S, fx);
    // Sperrmüll taucht ohne Verursacher auf: Der Nachtplan sagt, wann und wo
    for (const b of S.cur.bulky) if (S.waveT === b.t) {
      const [x, y] = anchor(M.cells[Math.floor(b.u * M.cells.length)]);
      S.litter.push({ x, y, kind: 'sofa', big: 1, scrub: 0 }); say(S, ['SPERRMÜLL AM WEGRAND', 'HINGEHEN UND MELDEN'], 200);
    }
    // Silvester: Raketenreste fallen vom Himmel, mit jeder Welle öfter
    if (S.event === 'silvester' && S.time % Math.round(Math.max(240, 500 - 20 * S.wave) * (S.endless ? 1 : 1.3)) === 0) {
      const at = place(S, 30, 240);
      if (at) { S.litter.push({ x: at[0], y: at[1], kind: 'bang' }); S.flash = { x: at[0], y: at[1], t: 16 }; fx('bang'); }
    }
    special(S, fx); windStep(S, fx); helpStep(S, fx); workStep(S); sweepStep(S);

    // Entdeckungen: Wissen, Taler und ein voller Akku
    M.finds.forEach((f, i) => {
      if (S.found.includes(i) || Math.hypot(f.x * T - p.x, f.y * T - p.y) > 26) return;
      S.found.push(i); S.coins += 3; p.battery = st.battery; p.empty = false;
      say(S, [f.name, f.text], 330); fx('find', i);
    });
    // Flutlicht: Schalter berühren, dann ist das Gelände eine Weile taghell
    M.lights.forEach((l, i) => {
      if (S.flood[i] > -FLOOD_REST) S.flood[i]--;
      else if (Math.hypot(l.x * T - p.x, l.y * T - p.y) < 16) { S.flood[i] = FLOOD_ON; card(S, 'licht'); say(S, [l.name, 'IM HELLEN RÄUMEN ALLE MIT AUF']); fx('flood'); }
    });
    const area = (M.areas.find(([, x0, y0, x1, y1]) => p.x >= x0 * T && p.x < x1 * T && p.y >= y0 * T && p.y < y1 * T) || [''])[0];
    if (area && area !== S.area) { S.area = area; S.banner = 130; }
    copStep(S);
  }

  for (const k of S.kids) {
    if (k.gone >= 110) continue;
    if (k.sayT > 0) k.sayT--;
    if (k.born > 0) k.born--;
    if (k.gone) { // geht in Ruhe und verschwindet in der Nacht
      const dx = k.x - k.ax, dy = k.y - k.ay, d = Math.hypot(dx, dy) || 1;
      k.gone++; k.step += 1; k.face = dx < 0 ? -1 : 1; k.up = dy < 0;
      if (!walk(k, dx / d, dy / d)) walk(k, dy / d, -dx / d);
      continue;
    }
    if (k.ok > 2) { // unterwegs zur freien Wand oder in den Club
      const to = k.ok === 3 ? easel() : door(), far = to ? Math.hypot(to.x - k.x, to.y - k.y) : 1e9;
      if (far > 14 && far < 1e9 && follow(k, field(k.ok === 3 ? 'wall' : 'club', to), 0.9 * D.speed)) continue;
      if (k.ok === 4) { if (far < 24 && S.mode === 'play') S.inClub++; k.gone = 110; continue; }
      k.ok = 2; k.stay = 300 + rnd(S) * 300;
      if (far < 24 && S.mode === 'play') { S.art++; S.coins += 2; card(S, 'wand'); fx('art'); k.say = 'BILD FERTIG'; k.sayT = 100; }
      continue;
    }
    if (k.ok === 1) { // räumt auf: zum nächsten sichtbaren Teil laufen und es mitnehmen
      if (++k.busy > 540) { k.ok = 2; k.stay = 300; continue; } // kommt nicht hin: lässt es gut sein
      if (--k.think <= 0) {
        k.think = 20; let best = null, near = 150;
        for (const l of S.litter) { const d = Math.hypot(l.x - k.x, l.y - k.y); if (loose(l) && d < near && sees(k.x, k.y - 2, l.x, l.y - 2)) { near = d; best = l; } }
        if (best) { k.tx = best.x; k.ty = best.y; } else if (++k.tries > 2) { k.ok = 2; k.stay = 300 + rnd(S) * 400; k.say = 'ALLES SAUBER HIER'; k.sayT = 90; continue; }
      }
      const ex = k.tx - k.x, ey = k.ty - k.y, e = Math.hypot(ex, ey) || 1;
      if (e > 2) { walk(k, ex / e * 0.9 * D.speed, ey / e * 0.9 * D.speed); k.step += 1; k.face = ex < 0 ? -1 : 1; k.up = ey < -Math.abs(ex); }
      const i = S.litter.findIndex(l => loose(l) && Math.abs(l.x - k.x) < 8 && Math.abs(l.y - k.y) < 8);
      if (i >= 0) {
        S.litter.splice(i, 1); k.think = 0; k.tries = 0; k.busy = 0;
        if (S.mode === 'play') { S.helped++; S.coins++; fx('pick'); }
        if (--k.jobs <= 0) { k.ok = 2; k.stay = 400 + rnd(S) * 500; k.say = pick(S, DONE); k.sayT = 80; }
      }
      continue;
    }
    // Wer zuhört: im Licht der Lampe, neben einer Streife oder unter Flutlicht. Streetwork in der Nähe halbiert die Zeit.
    if (!k.ok) {
      const px = k.x - p.x, py = k.y - 5 - (p.y - 6), pd = Math.hypot(px, py) || 1, off = Math.atan2(py, px) - p.aim;
      const lit = p.on && pd < st.beam && (pd < 14 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < st.half) && sees(p.x, p.y - 2, k.x, k.y - 2);
      const cop = S.cops.find(c => !c.out && Math.hypot(c.x - k.x, c.y - k.y) < COP_RANGE && sees(c.x, c.y - 2, k.x, k.y - 2));
      let from = cop || (lit ? p : null);
      if (!from) for (const [i, l] of M.lights.entries()) if (S.flood[i] > 0) for (const [x, y, r] of l.pools) if (Math.hypot(x * T - k.x, y * T - k.y) < r) from = { x: l.x * T, y: l.y * T };
      if (from) {
        const near = S.workers.some(w => Math.hypot(w.x - k.x, w.y - k.y) < WORK_RANGE);
        k.talk += near ? 2 : 1; k.step = 0; k.face = from.x < k.x ? -1 : 1; k.up = from.y < k.y - Math.abs(from.x - k.x);
        if (k.talk >= D.talk) { if (cop && !lit) calm(S, k, fx); else address(S, k, fx); }
        continue;
      }
      k.talk = Math.max(0, k.talk - 0.25);
    } else if (--k.stay <= 0) { // hat aufgeräumt und geht irgendwann: in den Club, wenn einer offen ist
      if (S.up.club && door()) { k.ok = 4; continue; }
      const home = S.groups.find(o => o.id === k.id) || k; k.gone = 1; k.ax = home.x; k.ay = home.y; continue;
    }
    if (k.rest > 0) { k.rest--; k.step = 0; }
    else {
      const ex = k.tx - k.x, ey = k.ty - k.y, e = Math.hypot(ex, ey);
      if (e < 2 || !walk(k, ex / e * 0.45 * D.speed, ey / e * 0.45 * D.speed)) { // neues Ziel am Treffpunkt, das auf geradem Weg erreichbar ist
        const home = S.groups.find(o => o.id === k.id) || k;
        k.rest = 40 + rnd(S) * 140; k.tx = k.x; k.ty = k.y;
        for (let i = 0; i < 6; i++) {
          const tx = home.x + (rnd(S) - 0.5) * 110, ty = home.y + (rnd(S) - 0.5) * 70;
          if (free(tx, ty) && sees(k.x, k.y - 2, tx, ty - 2)) { k.tx = tx; k.ty = ty; break; }
        }
        if (rnd(S) < 0.2 && !k.sayT) { k.say = pick(S, [...TALK, ...HEROES[S.hero].talk]); k.sayT = 100; }
      } else { k.step += 0.6; k.face = ex < 0 ? -1 : 1; k.up = ey < -Math.abs(ex); }
    }
    // Streetwork in der Nähe: Die Gruppe redet, statt zu müllen. Der Abstand zwischen zwei Teilen verdoppelt sich.
    if (S.mode === 'play' && !k.ok && (k.litter -= S.workers.some(w => Math.hypot(w.x - k.x, w.y - k.y) < WORK_RANGE) ? 0.5 : 1) <= 0) {
      k.litter = (1700 + rnd(S) * 1300) * D.litter * (k.rave ? 0.5 : 1);
      if (TYPES[k.g][1] === 'tag') spray(S, k); else discard(S, k);
      if (TYPES[k.g][1] === 'bang') { S.flash = { x: k.x, y: k.y, t: 16 }; if (Math.hypot(k.x - p.x, k.y - p.y) < 220) fx('bang'); }
    }
  }
  if (S.flash && --S.flash.t <= 0) S.flash = null;

  if (S.mode !== 'play') return;
  const open = load(S);
  if (open > S.peak) S.peak = open;
  if (open >= LIMIT) { S.mode = 'over'; S.wait = 60; p.on = false; S.gust = null; fx('lose'); }
  else if (S.waveT >= S.cur.len) endWave(S, fx);
}

// ---------- 3 Ton ----------
// Hintergrundmusik: fünf ruhige Stücke, mit jeder Welle kommt das nächste. Töne als Halbton über C4.
// chords: ein Akkord je Takt aus acht Achteln, [Grundton, moll]. arp: welcher Akkordton auf welchem Achtel klingt.
// lead: Melodie als [Ton oder null, Achtel]. Sie setzt jeden zweiten Durchgang aus, damit sich nichts festfrisst.
const TRACKS = [
  { step: 0.27, chords: [[9, 1], [5, 0], [0, 0], [7, 0]], arp: [0, 2, 1, 2, 3, 2, 1, 2], // Nachtbus
    lead: [[16, 2], [19, 2], [21, 3], [null, 1], [21, 2], [19, 2], [17, 3], [null, 1], [16, 2], [14, 2], [12, 3], [null, 1], [14, 3], [11, 1], [14, 2], [null, 2]] },
  // „Königliches Thema“: Friedrich II. gab es Bach 1747 in Potsdam vor. Hier langsam und eine Oktave tiefer begleitet.
  { step: 0.15, tune: [[12, 4], [15, 4], [19, 4], [20, 4], [11, 6], [null, 2], [19, 4], [18, 4], [17, 4], [16, 4], [15, 6], [14, 2], [13, 2], [12, 2], [11, 2], [7, 2], [12, 2], [17, 2], [15, 4], [14, 4], [12, 6], [null, 14]] },
  { step: 0.34, chords: [[2, 1], [10, 0], [5, 0], [0, 0]], arp: [0, 1, 2, 3, 2, 1, 2, 1], // Havelnebel
    lead: [[21, 4], [17, 4], [22, 4], [17, 2], [14, 2], [21, 4], [24, 4], [19, 6], [null, 2]] },
  { step: 0.25, chords: [[0, 0], [9, 1], [5, 0], [7, 0]], arp: [0, null, 2, 1, 3, null, 2, 1], // Laternen
    lead: [[null, 2], [16, 1], [19, 1], [24, 2], [19, 2], [null, 2], [16, 1], [21, 1], [24, 2], [21, 2], [null, 2], [17, 1], [21, 1], [24, 2], [21, 2], [23, 2], [19, 2], [14, 2], [null, 2]] },
  { step: 0.23, drive: true, chords: [[4, 1], [0, 0], [7, 0], [2, 0]], arp: [null, 2, null, 1, null, 2, 3, 1], // Spätschicht
    lead: [[16, 1], [null, 1], [16, 1], [19, 1], [null, 4], [16, 1], [null, 1], [16, 1], [19, 1], [21, 2], [19, 2], [14, 1], [null, 1], [14, 1], [19, 1], [null, 4], [18, 2], [14, 2], [21, 3], [null, 1]] },
];
for (const t of TRACKS) if (t.lead) { t.line = []; let at = 0; for (const [n, len] of t.lead) { if (n !== null) t.line[at] = [n, len]; at += len; } t.bars = at / 8; }
const sound = {
  ctx: null, muted: false, next: 0, i: 0, track: -1,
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
      talk: () => seq([659, 880], 0.07, 0.04),
      art: () => seq([784, 988, 1175], 0.07, 0.04),
      wind: () => this.note(220, t, 0.7, 0.03, 'triangle', 1.8),
      gust: () => this.note(420, t, 1, 0.035, 'triangle', 0.45),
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
      siren: () => seq([440, 587, 440, 587], 0.24, 0.04), // Tatütata
      rave: () => seq([196, 196, 262, 196, 311, 262], 0.11, 0.05),
    })[name]?.();
  },
  music(playing, track = 0) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime, T = TRACKS[track % TRACKS.length], hz = n => 261.63 * 2 ** (n / 12);
    if (!playing || this.muted) { this.next = 0; return; }
    if (track !== this.track) { this.track = track; this.i = 0; this.next = now + 0.4; } // neues Stück nach einer kurzen Pause
    if (!this.next || this.next < now - 0.5) this.next = now + 0.1;
    while (this.next < now + 0.25) {
      const i = this.i++;
      if (T.tune) { // einstimmiges Thema mit Bass
        const [n, len] = T.tune[i % T.tune.length], d = len * T.step;
        if (n !== null) { this.note(hz(n), this.next, d * 0.95, 0.02, 'triangle'); this.note(hz(n - 24), this.next, d * 0.6, 0.03, 'triangle'); }
        this.next += d; continue;
      }
      const at = i % 8, bar = Math.floor(i / 8), pass = Math.floor(bar / T.bars), [root, minor] = T.chords[bar % T.chords.length];
      const low = root > 6 ? root - 12 : root, tones = [0, minor ? 3 : 4, 7, 12], a = T.arp[pass % 2 ? 7 - at : at], lead = pass % 2 ? T.line[i % (T.bars * 8)] : null;
      if (at === 0 || at === 4 || (T.drive && at % 2 === 0)) this.note(hz(low - 12 + (at === 4 ? 7 : 0)), this.next, T.step * (T.drive ? 1.5 : 3), 0.032, 'triangle');
      if (a !== null) this.note(hz(low + tones[a]), this.next, T.step * 1.6, 0.011, 'sine');
      if (lead) this.note(hz(lead[0]), this.next, T.step * lead[1] * 0.95, 0.018, 'triangle');
      this.next += T.step;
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
  const items = [], covered = title ? [...S.kids, ...S.litter] : [p, ...S.kids, ...S.cops, ...S.workers, ...S.helpers, ...S.sweepers, ...S.litter, ...S.radios], ray = p.on ? beam(p, st) : null;
  for (const [img, x, y, fade] of M.scenery) if (seen(x, y - img.height, img.width, img.height)) items.push([y, () => {
    // Baumkronen und Bahnbrücken werden durchsichtig, wenn jemand oder etwas dahinter ist
    if (fade && covered.some(o => o.y < y && o.y > y - img.height + 4 && o.x > x && o.x < x + img.width)) g.globalAlpha = 0.4;
    g.drawImage(img, x, y - img.height); g.globalAlpha = 1;
  }]);
  for (const l of S.litter) if (l.kind === 'tag' && seen(l.x - 7, l.y - 18, 14, 10)) items.push([l.y - 2, () => g.drawImage(TAGS[l.v], l.x - 7, l.y - 18)]); // Graffiti sitzt auf der Wand: bei gleicher Höhe nach dem Haus und vor den Figuren
  for (const b of S.bins) if (seen(b.x - 4, b.y - 8, 8, 9)) items.push([b.y, () => blit(g, binImg[b.fill >= st.binCap ? 2 : b.fill > 1 ? 1 : 0], b.x - 4, b.y - 7)]);
  // Gekaufte Angebote stehen sichtbar in der Stadt: Clubwagen und freie Wand, auf der die Bilder bleiben
  const site = sites(), prop = (img, [x, y], extra) => {
    const top = y + 4 - img.height;
    if (seen(x, top, img.width, img.height)) items.push([y + 4, () => {
      if (covered.some(o => o.y < y + 4 && o.y > top + 4 && o.x > x && o.x < x + img.width)) g.globalAlpha = 0.45;
      g.drawImage(img, x, top); if (extra) extra(x, top); g.globalAlpha = 1;
    }]);
  };
  if (S.up.club && site.club) prop(clubImg, site.club);
  if (S.up.wall && site.wall) prop(wallImg, site.wall, (x, top) => { for (let i = 0; i < Math.min(6, S.art); i++) g.drawImage(TAGS[i % 3], x + 2 + (i % 3) * 14, top + 2 + Math.floor(i / 3) * 11); });
  const shadow = (x, y) => { g.fillStyle = 'rgba(20,16,44,.35)'; g.fillRect(Math.round(x) - 5, Math.round(y) - 1, 10, 3); };
  for (const k of S.kids) if (k.gone < 110 && seen(k.x - 8, k.y - 20, 16, 24)) items.push([k.y, () => {
    const set = kidSprites[k.g][k.up ? 'back' : 'front'];
    if ((k.gone > 70 || k.born > 0) && S.t % 4 < 2) return;
    shadow(k.x, k.y); blit(g, set[k.step ? 1 + Math.floor(k.step / 7) % 2 : 0], k.x - 6, k.y - 14, k.face < 0);
  }]);
  for (const [list, set] of [[S.workers, worker], [S.helpers, neighbour]]) for (const o of list) if (seen(o.x - 8, o.y - 22, 16, 26)) items.push([o.y, () => {
    if ((o.out || o.born > 0) && S.t % 4 < 2) return;
    shadow(o.x, o.y); blit(g, set[o.up ? 'back' : 'front'][o.step ? 1 + Math.floor(o.step / 7) % 2 : 0], o.x - 6, o.y - 14, o.face < 0);
  }]);
  for (const c of S.cops) if (seen(c.x - 8, c.y - 22, 16, 26)) items.push([c.y, () => {
    if ((c.out || c.born > 0) && S.t % 4 < 2) return;
    shadow(c.x, c.y); blit(g, cop[c.up ? 'back' : 'front'][c.step ? 1 + Math.floor(c.step / 7) % 2 : 0], c.x - 6, c.y - 14, c.face < 0);
  }]);
  for (const w of S.sweepers) if (seen(w.x - 10, w.y - 14, 20, 16)) items.push([w.y, () => {
    if ((w.out || w.born > 0) && S.t % 4 < 2) return;
    shadow(w.x, w.y); blit(g, sweeper[w.step ? Math.floor(w.step / 4) % 2 : 0], w.x - 8, w.y - 9, w.face < 0);
  }]);
  if (!title) items.push([p.y, () => {
    const side = p.dir === 'left' || p.dir === 'right', ride = S.up.scooter > 0;
    const img = (heroes[S.hero][p.dir === 'left' ? 'right' : p.dir])[p.step && !ride ? 1 + Math.floor(p.step / 8) % 2 : 0];
    shadow(p.x, p.y);
    if (ride && side) blit(g, LITTER.scooter, p.x - 8, p.y - 7, p.dir === 'left'); // die Figur steht auf ihrem eigenen Roller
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
  for (const o of [...S.workers, ...S.helpers, ...S.sweepers]) pool(o.x, o.y - 8, 20, 0.28);
  for (const o of S.groups) if (o.rave && !o.done) pool(o.x, o.y - 8, 46, 0.4);
  if (S.up.club && site.club) pool(site.club[0] + 29, site.club[1] - 12, 46, 0.45);
  if (S.up.wall && site.wall) pool(site.wall[0] + 23, site.wall[1] - 10, 38, 0.4);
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
  for (const o of S.groups) if (o.rave && !o.done && seen(o.x - 44, o.y - 40, 88, 60)) { // Lichtorgel: drei Farben im Wechsel
    [['rgba(255,95,162,.2)', -18], ['rgba(77,225,255,.2)', 0], ['rgba(157,255,77,.2)', 18]].forEach(([col, dx], j) => {
      if ((Math.floor(S.t / 12) + j) % 3 === 0) return;
      g.fillStyle = col; g.beginPath(); g.arc(Math.round(o.x + dx), Math.round(o.y - 10), 20, 0, 7); g.fill();
    });
  }
  if (!title) {
    // Müll blitzt ab und zu auf, auch im Dunkeln und hinter Häusern
    g.fillStyle = '#fff3c4';
    for (const l of S.litter) {
      const up = l.kind === 'tag' ? 13 : 3;
      if (seen(l.x - 3, l.y - up - 3, 6, 6) && (S.t + l.x * 7 + l.y * 13) % 150 < 12) { g.fillRect(l.x - 2, l.y - up, 5, 1); g.fillRect(l.x, l.y - up - 2, 1, 5); }
      if (l.scrub > 0) { g.fillStyle = INK; g.fillRect(l.x - 8, l.y - 24, 16, 4); g.fillStyle = '#9fe8ff'; g.fillRect(l.x - 7, l.y - 23, Math.min(14, Math.round(14 * l.scrub / ((l.big ? REPORT : SCRUB) * st.work))), 2); g.fillStyle = '#fff3c4'; }
    }
    // Funkgeräte, Entdeckungen und Schalter funkeln dauernd
    const pulse = Math.floor(S.t / 9) % 4, r = pulse === 3 ? 1 : pulse;
    for (const o of S.radios) star(g, o.x, o.y - 12, 1 + r, '#7db4ff');
    for (const b of S.bins) { // Balken beim Leeren, sonst blinkt ein voller Korb orange
      if (b.t > 0) { g.fillStyle = INK; g.fillRect(b.x - 8, b.y - 15, 16, 4); g.fillStyle = '#9fe8ff'; g.fillRect(b.x - 7, b.y - 14, Math.min(14, Math.round(14 * b.t / (EMPTY * st.work))), 2); }
      else if (b.fill >= st.binCap && seen(b.x - 4, b.y - 16, 8, 8)) star(g, b.x, b.y - 12, 1 + r, '#ff9d4d');
    }
    M.finds.forEach((f, i) => { if (!S.found.includes(i)) { star(g, f.x * T, f.y * T - 6, 2 + r, '#9fe8ff'); star(g, f.x * T, f.y * T - 6, 1, '#ffffff'); } });
    M.lights.forEach((l, i) => { if (S.flood[i] <= -FLOOD_REST) star(g, l.x * T, l.y * T - 14, 1 + r, '#ffd257'); });
  }

  const talkTime = rules(S).talk;
  for (const k of S.kids) {
    if (k.gone >= 110 || !seen(k.x - 10, k.y - 20, 20, 24)) continue;
    const x = Math.round(k.x), y = Math.round(k.y);
    if (k.talk > 2 && !k.ok && !k.gone) { g.fillStyle = INK; g.fillRect(x - 8, y - 21, 16, 4); g.fillStyle = '#ffd257'; g.fillRect(x - 7, y - 20, Math.min(14, Math.round(14 * k.talk / talkTime)), 2); }
    else if (k.ok && !k.gone && !title) { g.fillStyle = INK; g.fillRect(x - 2, y - 20, 5, 4); g.fillStyle = '#8fe0b0'; g.fillRect(x - 1, y - 19, 3, 2); } // grüner Punkt: macht schon mit
    if (k.sayT > 0 && !title && y - 28 > cy + 38) text(g, k.say, x, y - 28, k.ok ? '#8fe0b0' : '#ffffff', 1, 0.5);
  }
  for (const w of S.workers) if (w.sayT > 0 && seen(w.x - 10, w.y - 20, 20, 24) && w.y - 28 > cy + 38) text(g, w.say, Math.round(w.x), Math.round(w.y) - 28, '#8fe0b0', 1, 0.5);
  g.setTransform(1, 0, 0, 1, 0, 0);
  sky(g);
  hud(g, cx, cy);
}

// Anlässe am Himmel: Feuerwerk an Silvester, Glühwürmchen in der Sommernacht, dazu Windstriche. Nur Zierde, aus der Spielzeit berechnet.
function sky(g) {
  if (S.gust) { // vor der Böe wenige blasse Striche, in der Böe viele schnelle
    const [, wx, wy] = WINDS[S.gust.dir], blowing = S.gust.in <= 0;
    g.fillStyle = '#dfe8ff'; g.globalAlpha = blowing ? 0.55 : 0.25;
    for (let i = 0; i < (blowing ? 18 : 7); i++) {
      const s = S.t * (blowing ? 3.2 : 1.4) + i * 37, x = ((noise(i, 7) * W + wx * s) % W + W) % W, y = ((noise(7, i) * H + wy * s) % H + H) % H;
      for (let j = 0; j < 5; j++) g.fillRect(Math.round(x - wx * j * 1.5), Math.round(y - wy * j * 1.5), 1, 1);
    }
    g.globalAlpha = 1;
  }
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
  [heroes[ui.hero].down[0], touch ? 'LAUFEN: STICK ODER DAUMEN LINKS' : 'LAUFEN: PFEILTASTEN ODER WASD', 'DER PFEIL ZEIGT ZUR NÄCHSTEN GRUPPE'],
  [kidSprites[0].front[0], 'LEUTE ANLEUCHTEN, BIS SIE ZUHÖREN', touch ? 'ROTE TASTE HALTEN, DANN HELFEN SIE MIT' : 'LEERTASTE HALTEN, DANN HELFEN SIE MIT'],
  [LITTER.pizza, 'MÜLL EINSAMMELN: DRÜBERLAUFEN', 'TAG, KORB, SOFA: KURZ DANEBEN STEHEN'],
  [cop.front[0], touch ? 'BLAUE TASTE RUFT DIE STREIFE' : 'TASTE E RUFT DIE STREIFE', 'SIE SPRICHT GRUPPEN IN DER NÄHE AN'],
  [coin, 'NACH JEDER WELLE: SHOP FÜR DEINE TALER', 'WAS DU KAUFST, STEHT DANACH IN DER STADT'],
  [binImg[2], 'MÜLLBALKEN VOLL: DIE NACHT IST VERLOREN', touch ? 'ALS APP: TEILEN, DANN ZUM HOME-BILDSCHIRM' : 'ESC IST PAUSE, M SCHALTET DEN TON'],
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

// Faktenkarte in der Pause nach einer Welle: zwei Zeilen, mehr steht im Heft
function cardScreen(g, center, veil, half) {
  const f = FACTS[ui.card], more = CARD_IDS.filter(id => save.cards[id] === 1 && id !== ui.card).length;
  veil(0, H, 0.88);
  center('NEU IM HEFT', half - 56, '#8fe0b0');
  center(f.a, half - 38, '#ffd257', 2); center(f.b, half - 22);
  center('BELEGT. QUELLE UND GRENZE STEHEN IM HEFT', half - 4, '#b9b4d6');
  if (more) center('NOCH ' + more + (more > 1 ? ' NEUE KARTEN' : ' NEUE KARTE') + ' IM HEFT', half + 46, '#b9b4d6');
}

function hud(g, cx, cy) {
  const mid = Math.round(W / 2), p = S.p, half = Math.round(H / 2), st = stats(S);
  const center = (s, y, col = '#ffffff', k = 1) => text(g, s, mid, y, col, k > 1 && textWidth(s, k) > W - 12 ? k - 1 : k, 0.5);
  const veil = (y, h, a = 0.7) => { g.fillStyle = `rgba(18,16,42,${a})`; g.fillRect(0, y, W, h); };
  if (S.mode === 'title') {
    veil(0, H, ui.help || ui.board ? 0.82 : 0.45);
    if (ui.help) return helpScreen(g, center, mid, half);
    if (ui.board) return boardScreen(g, center, mid, half);
    const top = half - 80;
    if (ui.mode === null) {
      center('POTSDAM', top, '#ffd257', 5); center('BEI NACHT', top + 33, '#ffffff', 3);
      HEROES[ui.hero].intro.forEach((line, i) => center(line, top + 60 + i * 10));
    } else {
      center((ui.mode ? 'ENDLOS' : 'EINE NACHT') + ': WO GEHT ES HIN?', half - 76, '#ffd257');
      center(MAPS[M.id].sub, half + 48);
      if (ui.event !== 'none') center(EVENTS[ui.event].sub, half + 58, '#ffd257');
    }
    return;
  }
  const best = save.maps[M.id][S.endless ? 'endless' : 'night'];
  if (ui.card && S.mode !== 'play') return cardScreen(g, center, veil, half);
  if (S.mode === 'shop') {
    veil(0, H);
    const L = shopLayout(), full = L.head > 20, coins = 'DU HAST ' + S.coins + ' TALER' + (S.tidied ? ', SAUBER: +' + S.tidied + ' PUNKTE' : '');
    if (full) { center('WELLE ' + S.wave + ' GESCHAFFT', L.top - 35, '#ffd257', textWidth('WELLE 10 GESCHAFFT', 2) < W - 70 ? 2 : 1); center(coins, L.top - 19, '#ffd257'); }
    if (!S.wait) center(ui.note || (full ? 'LILA HILFT SOFORT, GRÜN BEUGT VOR' : coins), L.top - 9, ui.note || !full ? '#ffffff' : '#b9b4d6');
    return;
  }
  const bar = (x, y, w, v, col) => { g.fillStyle = INK; g.fillRect(x - 1, y - 1, w + 2, 7); g.fillStyle = '#59528a'; g.fillRect(x, y, w, 5); g.fillStyle = col; g.fillRect(x, y, Math.round(w * v), 5); };
  const n = load(S), left = S.cur.len - S.waveT; // offene Aufgaben: Müll, Tags und Sperrmüll
  if (S.mode === 'play') { // Anzeige oben links, nur während der Nacht
    text(g, 'MÜLL', 6, 7, '#ffffff'); bar(28, 7, 44, Math.min(1, n / LIMIT), n > LIMIT * 0.75 ? '#f0655a' : '#d9a441'); text(g, String(n), 77, 7, '#ffffff');
    text(g, 'AKKU', 6, 17, '#ffffff'); bar(28, 17, 44, Math.max(0, p.battery / st.battery), p.empty ? '#f0655a' : '#ffe38a');
    text(g, 'WELLE ' + S.wave + (S.endless ? '' : '/' + NIGHT_WAVES), 94, 7, '#ffffff');
    text(g, clock(Math.max(0, left) + 59), 94, 17, left < 600 && S.t % 40 < 20 ? '#ffd257' : '#ffffff');
    text(g, 'TALER ' + S.coins, 6, 27, '#ffd257');
    text(g, S.patrol ? 'STREIFE DA' : 'FUNK ' + S.calls, 94, 27, S.cops.length ? '#7db4ff' : '#ffffff');
    if (S.gust && (S.gust.in <= 0 || S.t % 30 < 20)) { // Windrichtung als Pfeil
      const [, wx, wy] = WINDS[S.gust.dir], a = Math.atan2(wy, wx);
      text(g, 'WIND', 6, 37, '#9fe8ff'); g.fillStyle = '#9fe8ff'; trace(g, [0, 2.4, -2.4].map(o => [35 + Math.cos(a + o) * 5, 39 + Math.sin(a + o) * 5])); g.fill();
    }
  }

  if (paused) {
    veil(half - 52, 126);
    center('PAUSE', half - 34, '#ffd257', 3); center('REKORD HIER: ' + (best || '-') + ' PUNKTE', half + 64, '#ffd257');
    return;
  }
  if (S.mode === 'play') {
    if (S.toastT > 0) S.toast.forEach((line, i) => center(line, H - 26 - (S.toast.length - 1 - i) * 10, i ? '#ffffff' : '#ffd257'));
    if (S.banner > 0 && S.area) center(S.area, 40, '#ffd257', 2);
    else if (n >= LIMIT - 12 && S.t % 40 < 26) center('NOCH ' + (LIMIT - n) + ' BIS ZUR ÜBERLASTUNG', 46, '#f0655a');
    // Pfeil zur nächsten Gruppe außerhalb des Bildes, sonst zum nächsten Müll
    const kids = S.kids.filter(k => !k.gone && !k.ok), goals = kids.length ? kids : S.litter;
    const goal = goals.reduce((b, o) => !b || Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? o : b, null);
    if (goal && (goal.x < cx || goal.x > cx + W || goal.y < cy || goal.y > cy + H)) {
      const a = Math.atan2(goal.y - p.y, goal.x - p.x), ax = p.x - cx + Math.cos(a) * 34, ay = p.y - 8 - cy + Math.sin(a) * 34;
      for (const [k, col] of [[7, INK], [5, '#ffd257']]) { g.fillStyle = col; trace(g, [0, 2.4, -2.4].map(o => [ax + Math.cos(a + o) * k, ay + Math.sin(a + o) * k])); g.fill(); }
    }
    return;
  }
  // Ende der Nacht: was gelöst wurde, was offen blieb, und der Vergleich, wenn dieselbe Nacht schon einmal gespielt wurde
  const sendable = !!BOARD.url && points(S) > 0, win = S.mode === 'win', prev = ui.prev, y = half - 66;
  veil(0, H);
  center(win ? M.name + ' SCHLÄFT' : 'ÜBERLASTET', y, win ? '#ffd257' : '#f0655a', 2);
  const count = test => S.litter.filter(test).length, care = careCount(S);
  const rows = prev ? [
    ['JETZT: ' + points(S) + ' PUNKTE, WELLE ' + S.wave], ['ZUVOR: ' + prev.points + ' PUNKTE, WELLE ' + prev.wave],
    ['HÖCHSTENS OFFEN: JETZT ' + S.peak + ', ZUVOR ' + prev.peak], ['VORBEUGEN GEKAUFT: JETZT ' + care + ', ZUVOR ' + prev.care],
    ['SPIELMODELL, KEINE PROGNOSE', '#b9b4d6'],
  ] : [
    [points(S) + ' PUNKTE, WELLE ' + S.wave], [S.picked + ' SELBST, ' + S.helped + ' GEMEINSAM AUFGERÄUMT'],
    [S.talked + ' ANGESPROCHEN, ' + S.art + ' BILDER, ' + S.found.length + ' ENTDECKT'],
    win ? [S.binned + ' IM KORB, ' + S.swept + ' GEKEHRT, ' + S.inClub + ' IM CLUB'] : ['OFFEN: ' + count(loose) + ' MÜLL, ' + count(l => l.kind === 'tag') + ' TAGS, ' + count(l => l.big) + ' SPERRMÜLL', '#f0655a'],
  ];
  rows.push([S.record ? 'NEUER REKORD!' : 'REKORD HIER: ' + (best || '-') + ' PUNKTE', '#ffd257']);
  rows.forEach(([s, col], i) => center(s, y + 19 + i * 9, col));
  if (sendable && !S.wait) center(ui.note || 'NAME UND PUNKTE SIND FÜR ALLE SICHTBAR', Math.min(H - 8, half + 86), ui.sent ? '#ffd257' : '#b9b4d6');
}

// ---------- 5 Eingabe und Schleife ----------
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } } };
// Spielstand: Rekorde und Entdeckungen je Karte
const save = (() => { try { return JSON.parse(store.get('potsdam-nacht')) || {}; } catch { return {}; } })();
save.maps = save.maps || {};
for (const id of MAP_IDS) save.maps[id] = Object.assign({ night: 0, endless: 0, found: [] }, save.maps[id]);
if (!save.moved) { save.maps.stadt.endless = Math.max(save.maps.stadt.endless, Number(store.get('potsdam-nacht-endlos')) || 0); save.moved = true; } // Rekord aus der ersten Fassung
save.tips = save.tips || {}; // Tipps, die schon einmal gezeigt wurden
save.cards = save.cards || {}; // Faktenkarten: 1 gefunden, 2 gelesen
const persist = () => store.set('potsdam-nacht', JSON.stringify(save));
if (save.v !== 3) { // Fassung 3 hat kürzere Wellen und zählt anders: alte Rekorde gelten nicht mehr, Entdeckungen und Karten bleiben
  for (const id of MAP_IDS) save.maps[id].night = save.maps[id].endless = 0;
  if (save.v !== 2) { save.tips = {}; save.seen = 0; } // wer noch die erste Fassung kennt, sieht die Einführung noch einmal
  save.v = 3; persist();
}

// hero: gewählte Figur. mode: null Hauptmenü, sonst gewählter Modus (true = endlos). help: Einführung offen, bei der ersten Runde mit dem Ziel danach.
// board: offene Bestenliste. sent: Diese Runde steht schon in der Bestenliste. card: Faktenkarte, die gerade gezeigt wird. heft: Heft offen.
// done: Ergebnis der letzten beendeten Nacht. prev: Ergebnis derselben Nacht davor, für den Vergleich.
const ui = { mode: null, last: false, hero: HERO_IDS.includes(save.hero) ? save.hero : 'fritz', map: MAP_IDS.includes(save.last) ? save.last : 'stadt', event: EVENT_IDS.includes(save.event) ? save.event : 'none', note: '', help: null, board: null, sent: false, sending: false, asked: -1e9,
  card: null, cardKey: '', heft: false, run: 0, done: null, prev: null };
useMap(ui.map);
let S = newGame('title', 7, false, ui.event), paused = false;
sound.muted = store.get('potsdam-nacht-muted') === '1';

const el = id => document.getElementById(id), soundButton = el('sound');
const keys = {}, stick = { x: 0, y: 0, id: null, cx: 0, cy: 0, r: 1 }, lamp = { held: false, id: null };
let calling = false; // ein Funkspruch an die Streife, gilt für genau einen Spielschritt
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
for (const [id, s] of [['night', 'EINE NACHT'], ['endless', 'ENDLOS'], ['help', 'SO GEHT ES'], ['board', 'BESTENLISTE'], ['resume', 'WEITER'], ['quit', 'MENÜ'], ['again', 'NEUE NACHT'], ['same', 'DIESELBE NACHT'], ['home', 'MENÜ'],
  ['send', 'EINTRAGEN'], ['back', 'ZURÜCK'], ['next', 'WEITER'], ['close', 'ZURÜCK'], ['more', 'MEHR DAZU'], ['cardnext', 'WEITER'], ['heft-pause', 'HEFT'], ['heft-over', 'HEFT']]) label(el(id), [[s]]);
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
// Shop-Raster: so viele Spalten, wie in die Breite passen. Reicht die Höhe nicht, werden die Zeilen flacher und die Überschrift entfällt.
const shopLayout = () => {
  const cols = W >= 394 ? 4 : W >= 296 ? 3 : 2, rows = Math.ceil((SHOP.length + 1) / cols), fits = (bh, gap, head) => rows * bh + (rows - 1) * gap + head <= H - 4;
  const [bh, gap, head] = fits(24, 4, 38) ? [24, 4, 38] : fits(20, 2, 38) ? [20, 2, 38] : [20, 2, 14];
  const grid = rows * bh + (rows - 1) * gap;
  return { cols, bh, gap, head, top: Math.max(head, Math.round((H - grid + head) / 2) - 2) };
};
const placeShop = () => { const L = shopLayout(), s = el('shop').style; for (const k of ['cols', 'bh', 'gap', 'top']) s.setProperty('--' + k, L[k]); };
const renderShop = () => {
  placeShop();
  for (const item of SHOP) {
    const b = el('buy-' + item.id), lv = level(S, item), max = maxLevel(item), full = lv >= max, cost = price(S, item), poor = !full && S.coins < cost, once = item.id === 'patrol';
    label(b, [[item.name, once ? (full ? 'GEBUCHT' : '') : full ? 'VOLL' : lv + '/' + max, full ? '#ffd257' : '#ffffff'], [item.short, full ? '' : cost + ' T', poor ? '#f3aaa2' : '#ffffff']]);
    b.classList.toggle('dim', poor);
    b.setAttribute('aria-label', `${item.care ? 'Vorbeugen' : 'Soforthilfe'}: ${item.name}, ${item.short}, ${once ? (full ? 'für die nächste Welle gebucht' : `kostet ${cost} Taler${poor ? ', zu teuer' : ''}, jede Buchung kostet mehr`) : `Stufe ${lv} von ${max}, ${full ? 'voll ausgebaut' : `kostet ${cost} Taler${poor ? ', zu teuer' : ''}`}`}`);
  }
};
// Figur wählen: Der Knopf zeigt die Figur, ihren Namen und ihre Stärke. Jeder Tipp wechselt zur nächsten.
const renderHero = () => {
  const h = HEROES[ui.hero], b = el('hero'), c = b.firstElementChild, w = 186, g = c.getContext('2d');
  c.width = w; c.height = 20; c.style.width = `calc(var(--k) * ${w}px)`;
  g.drawImage(heroes[ui.hero].down[0], 3, 2);
  text(g, 'FIGUR: ' + h.name, 22, 3, '#ffffff'); text(g, 'WECHSELN', w - 3, 3, '#b9b4d6', 1, 1); text(g, h.perk, 22, 13, '#ffe38a');
  b.setAttribute('aria-label', `Figur wechseln. Jetzt: ${h.name}. ${h.perk}`);
};
const nextHero = () => { ui.hero = save.hero = HERO_IDS[(HERO_IDS.indexOf(ui.hero) + 1) % HERO_IDS.length]; persist(); renderHero(); announce(`${HEROES[ui.hero].name}. ${HEROES[ui.hero].perk}`); };
const announce = s => { el('live').textContent = s; };
// Heft: alle Faktenkarten als lesbarer Text mit Quelle, Grenze der Zahl und Spielmodell. Gefundene Karten bleiben auf dem Gerät.
const cardCount = () => CARD_IDS.filter(id => save.cards[id]).length;
function renderHeft(focus) {
  const list = el('heftlist'), add = (parent, tag, cls, s) => { const n = document.createElement(tag); if (cls) n.className = cls; if (s) n.textContent = s; parent.append(n); return n; };
  const link = (parent, s, url) => { const a = add(parent, 'a', '', s); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  list.textContent = '';
  el('heftcount').textContent = `${cardCount()} von ${CARD_IDS.length} Karten gefunden. Jede Zahl hat eine Quelle und eine Grenze. Was das Spiel daraus macht, ist erfunden und steht jeweils unter „Spielmodell“.`;
  if (!el('heftintro').firstChild) { add(el('heftintro'), 'span', '', HEFT_INTRO.text + ' Quelle: '); link(el('heftintro'), HEFT_INTRO.source, HEFT_INTRO.url); }
  for (const id of CARD_IDS) {
    const f = FACTS[id], state = save.cards[id] || 0, item = add(list, 'article', state ? '' : 'locked');
    item.id = 'card-' + id;
    if (!state) { add(item, 'h3', '', 'Noch nicht gefunden'); add(item, 'p', '', 'So findest du die Karte: ' + f.how); continue; }
    add(item, 'h3', '', f.title + (state === 1 ? ' (neu)' : ''));
    add(item, 'p', '', f.fact);
    add(item, 'p', '', 'Grenze der Zahl: ' + f.limit);
    add(item, 'p', 'model', 'Spielmodell: ' + f.model);
    const src = add(item, 'p', 'src', 'Quelle: ');
    link(src, f.source + (f.kind ? ' (' + f.kind + ')' : ''), f.url);
    if (f.also) { add(src, 'span', '', '. Dazu: '); link(src, f.also[0], f.also[1]); }
    if (state === 1) save.cards[id] = 2;
  }
  persist();
  el('heft').scrollTop = 0;
  if (focus && el('card-' + focus)) el('card-' + focus).scrollIntoView();
}
const openHeft = focus => { if (S.mode === 'play' && !paused) return; ui.heft = true; renderHeft(focus); showMenus(); };
const closeCard = () => { if (ui.card && save.cards[ui.card] === 1) { save.cards[ui.card] = 2; persist(); } ui.card = null; showMenus(); };
const closeHeft = () => { ui.heft = false; if (ui.card) closeCard(); else showMenus(); };
// Höchstens eine Karte je Pause, und nur zwischen den Wellen oder am Ende
function cards() {
  if (S.mode === 'title') return;
  let fresh = false;
  for (const id of S.cards) if (!save.cards[id] && FACTS[id]) { save.cards[id] = 1; fresh = true; }
  if (fresh) persist();
  const key = ui.run + ':' + S.wave + S.mode;
  if (S.mode === 'play' || S.wait || ui.cardKey === key) return;
  ui.cardKey = key; ui.card = S.cards.find(id => save.cards[id] === 1) || null;
}
if (COFFEE) { el('coffee').href = COFFEE; label(el('coffee'), [['KAFFEE SPENDIEREN']]); }

const MENUS = ['menu', 'maps', 'shop', 'over', 'pausemenu', 'helpmenu', 'boardmenu', 'cardmenu', 'heft'];
const openMenu = () => ui.heft ? 'heft' : paused ? 'pausemenu' : S.mode === 'title' ? (ui.help ? 'helpmenu' : ui.board ? 'boardmenu' : ui.mode === null ? 'menu' : 'maps')
  : S.mode === 'play' || S.wait ? null : ui.card ? 'cardmenu' : S.mode === 'shop' ? 'shop' : 'over';
let shown = '';
const showMenus = () => {
  const open = openMenu(), playing = S.mode === 'play' && !paused;
  if (el('pause').hidden === playing) el('pause').hidden = !playing;
  if (open === shown) return;
  shown = open;
  document.documentElement.classList.toggle('idle', !playing);
  el('coffee').hidden = !COFFEE || open !== 'menu' || H < 198; // auf sehr flachen Fenstern bleibt der Link im Heft
  if (open === 'maps') renderMaps();
  if (open === 'menu') { renderHero(); label(el('heft-menu'), [['HEFT ' + cardCount() + '/' + CARD_IDS.length]]); el('heft-menu').setAttribute('aria-label', `Heft mit Fakten und Quellen, ${cardCount()} von ${CARD_IDS.length} Karten gefunden`); }
  if (open === 'cardmenu') announce(`Neue Karte im Heft: ${FACTS[ui.card].fact}`);
  if (open === 'shop') { ui.note = ''; renderShop(); }
  if (open === 'over') { ui.note = ''; renderOver(); }
  if (open === 'helpmenu') renderHelp();
  if (open === 'boardmenu') renderBoard();
  for (const id of MENUS) el(id).hidden = id !== open;
  const affordable = SHOP.find(item => level(S, item) < maxLevel(item) && S.coins >= price(S, item));
  const first = { menu: ui.last ? 'endless' : 'night', maps: 'map-' + ui.map, shop: affordable ? 'buy-' + affordable.id : 'next', over: 'again', pausemenu: 'resume', helpmenu: 'go', boardmenu: 'close', cardmenu: 'cardnext', heft: 'heftclose' }[open];
  if (first) el(first).focus({ preventScroll: true });
};
const release = () => { for (const k in keys) keys[k] = false; calling = false; letGo(); setLamp(false); last = 0; };
const enter = () => { paused = false; release(); showMenus(); canvas.focus({ preventScroll: true }); };
// seed: Startwert des Nachtplans. Mit dem Wert der letzten Nacht kommt dieselbe Nacht noch einmal.
const play = (id, endless, seed = Date.now() >>> 0) => {
  if (!save.seen) { ui.help = { id, endless }; showMenus(); return; } // vor der ersten Runde kommt die Einführung
  sound.unlock(); useMap(id); ui.map = save.last = id; ui.last = endless; ui.sent = false; ui.card = null; ui.run++; persist();
  S = newGame('play', seed, endless, ui.event, ui.hero); enter();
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
const quit = () => { saveRecord(); ui.mode = null; ui.card = null; S = newGame('title', 7, false, ui.event); paused = false; release(); showMenus(); };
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
onTap('event', nextEvent); onTap('hero', nextHero);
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
onTap('again', () => play(M.id, S.endless)); onTap('same', () => play(M.id, S.endless, S.seed0)); onTap('home', quit);
onTap('more', () => openHeft(ui.card)); onTap('cardnext', closeCard); onTap('heftclose', closeHeft);
for (const id of ['heft-menu', 'heft-pause', 'heft-over']) onTap(id, () => openHeft());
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
  if (ui.heft) { if (e.code === 'Escape') closeHeft(); return; } // im Heft scrollen die Pfeiltasten den Text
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
document.addEventListener('touchmove', e => { if (!e.target.closest('#heft')) e.preventDefault(); }, { passive: false }); // nur das Heft darf scrollen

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
  canvas.style.width = w * k + 'px'; canvas.style.height = h * k + 'px'; placeShop();
  el('stage').style.setProperty('--k', k);
  screen2d.imageSmoothingEnabled = false;
}
addEventListener('resize', () => { letGo(); setLamp(false); resize(); }); // nach dem Drehen liegt der Stick woanders
if (window.ResizeObserver) new ResizeObserver(resize).observe(el('stage')); // iOS meldet die endgültige Größe oft erst nach dem resize-Ereignis
setTouch(matchMedia('(pointer:coarse)').matches || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1));

// Tipps für Neue: jeder genau einmal je Gerät, und nur wenn gerade keine andere Meldung steht
const TIPS = [
  ['start', S => S.time > 150 && S.time < 900 && !S.talked, ['LEUCHTE EINE GRUPPE AN, BIS SIE ZUHÖRT', 'DER GELBE PFEIL ZEIGT DEN WEG']],
  ['wind', S => S.gust && S.gust.in <= 0, S => [HEROES[S.hero].wind, 'DER WIND HÖRT NICHT ZU']],
  ['bin', S => S.bins.some(b => b.fill >= stats(S).binCap), ['EIN PAPIERKORB IST VOLL', 'KURZ DANEBEN STEHEN LEERT IHN']],
  ['tag', S => S.litter.some(l => l.kind === 'tag'), ['GRAFFITI AN EINER HAUSWAND!', 'BLEIB KURZ DAVOR STEHEN']],
  ['empty', S => S.p.empty, ['AKKU LEER', 'LAMPE AUS, DANN LÄDT ER NACH']],
  ['full', S => load(S) > LIMIT * 0.6, ['DER MÜLLBALKEN WIRD VOLL!', 'SAMMLE EIN ODER RUF DIE STREIFE']],
];
function tips() {
  if (S.mode !== 'play' || paused || S.toastT > 0) return;
  for (const [id, when, lines] of TIPS) if (!save.tips[id] && when(S)) { save.tips[id] = 1; persist(); say(S, typeof lines === 'function' ? lines(S) : lines, 280); return; }
}

const fx = (name, arg) => {
  sound.fx(name);
  if (name === 'win' || name === 'lose') { // Ergebnis merken: Wer dieselbe Nacht noch einmal spielt, sieht beide Verläufe nebeneinander
    saveRecord();
    const done = { key: [M.id, S.endless, S.event, S.seed0].join(), points: points(S), wave: S.wave, peak: S.peak, care: careCount(S) };
    ui.prev = ui.done && ui.done.key === done.key ? ui.done : null; ui.done = done;
  }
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
  cards();
  showMenus();
  if (S.calls !== calls) { calls = S.calls; el('calls').textContent = calls; el('call').classList.toggle('none', !calls); el('call').setAttribute('aria-label', `Streife rufen, noch ${calls} Funkgeräte`); }
  const line = S.mode === 'play' && S.toastT > 0 ? S.toast.join('. ') : '';
  if (line !== spoken) { spoken = line; if (line) announce(line); } // Meldungen auch für Screenreader
  sound.music((S.mode === 'play' || S.mode === 'shop') && !paused, (S.seed0 + S.wave) % TRACKS.length);
  draw();
}
requestAnimationFrame(frame);
// Offline spielbar und als App installierbar: sw.js legt alle Dateien auf dem Gerät ab
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
