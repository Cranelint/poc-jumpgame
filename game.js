'use strict';
/* Potsdam bei Nacht: Erkundungsspiel in Draufsicht, keine Abhängigkeiten.
   Aufbau: 1 Stadtplan, 2 Spiellogik, 3 Ton, 4 Grafik, 5 Eingabe und Schleife. */

// ---------- 1 Stadtplan (Kacheln zu 16 px) ----------
const T = 16, COLS = 64, ROWS = 64, WORLD_W = COLS * T, WORLD_H = ROWS * T;
const START = [31, 57];
const RIVER = [47, 53], BRIDGE = [29, 34]; // Zeilen des Wassers, Spalten der Brücke (Ende exklusiv)

const AREAS = [ // Name, von Spalte/Zeile bis Spalte/Zeile
  ['PARK SANSSOUCI', 0, 0, 30, 21],
  ['HOLLÄNDISCHES VIERTEL', 30, 0, 64, 20],
  ['BRANDENBURGER STRASSE', 0, 20, 64, 32],
  ['LUSTGARTEN', 0, 32, 29, 47],
  ['ALTER MARKT', 29, 32, 64, 47],
  ['LANGE BRÜCKE', 29, 47, 34, 53],
  ['HAUPTBAHNHOF', 0, 53, 35, 64],
  ['NUTHEPARK', 35, 53, 64, 64],
];
const GANGS = [ // Name, Müllsorte, Revier (Kachel), Kapuzenfarbe
  ['PIZZA-GANG', 'pizza', 18, 18, '#d8473f'],
  ['VAPE-CREW', 'vape', 46, 10.6, '#c56ad8'],
  ['SCOOTER-BANDE', 'scooter', 44, 29.5, '#3fae7a'],
  ['DOSEN-CLIQUE', 'can', 52, 44.5, '#3f8fd8'],
  ['GRILL-TRUPP', 'grill', 9, 40, '#e08a3a'],
  ['BÖLLER-BANDE', 'bang', 49, 58, '#d8c23f'],
];
const GANG_SIZE = 3, START_LITTER = 3, LIMIT = 70, SCARE = 42;

// Endlosmodus: neue Gangs tauchen an wechselnden Orten auf, alle 45 Sekunden steigt die Stufe
const SPOTS = [...GANGS.map(([, , x, y]) => [x, y]), [10, 30], [53, 19], [22, 36], [41, 33.5], [56, 60], [8, 57], [56, 30], [26, 11]];
const STAGE_TIME = 45 * 60;
const difficulty = n => ({
  gangs: Math.min(8, 2 + Math.floor((n - 1) / 2)),   // gleichzeitig aktive Gangs: eine mehr bei Stufe 3, 5, 7 ...
  size: Math.min(6, 3 + Math.floor(n / 4)),          // Jugendliche pro neuer Gang: einer mehr bei Stufe 4, 8, 12
  litter: Math.max(0.3, 1 - 0.04 * (n - 1)),         // Pause zwischen zwei Teilen Müll
  scare: Math.min(100, SCARE + 3 * (n - 1)),         // nötige Leuchtdauer
  speed: Math.min(1.6, 1 + 0.04 * (n - 1)),          // Tempo der Gangs
});
const NIGHT = { litter: 1.5, scare: SCARE, speed: 1 };  // „Eine Nacht“: alle Gangs von Anfang an, dafür gemächlicher
const LAMPS = [
  [28, 55], [34.5, 55], [28.3, 46.6], [35, 45], [44.5, 45.5], [58, 45], [35, 37], [28, 33], [18, 32.2], [8, 32.2],
  [30.5, 27], [40, 32.2], [50, 32.2], [60, 32.2], [34, 20], [46.4, 19], [59, 20], [34, 11], [46.4, 11.5], [59, 11],
  [14, 24], [10, 14.5], [16, 14.5], [24, 17], [18, 40], [40, 56], [56, 57], [10, 62],
].map(([x, y]) => [x * T, y * T]);

// ---------- 2 Spiellogik (60 Schritte pro Sekunde, Zustand S ist reines JSON) ----------
const CELL = 8, GW = WORLD_W / CELL, GH = WORLD_H / CELL;
const solid = new Uint8Array(GW * GH);
const block = (x, y, w, h) => {
  for (let j = Math.max(0, Math.round(y / CELL)); j < Math.min(GH, Math.round((y + h) / CELL)); j++)
    for (let i = Math.max(0, Math.round(x / CELL)); i < Math.min(GW, Math.round((x + w) / CELL)); i++) solid[j * GW + i] = 1;
};
const isSolid = (x, y) => x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H || solid[Math.floor(y / CELL) * GW + Math.floor(x / CELL)] === 1;
// Figuren stoßen mit den Füßen an: Kasten 8 x 5 um den Fußpunkt
const free = (x, y) => !isSolid(x - 4, y - 4) && !isSolid(x + 3.9, y - 4) && !isSolid(x - 4, y) && !isSolid(x + 3.9, y);

const SPEED = 1.3, BEAM = 92, HALF = 0.42, BATTERY = 600;
const rnd = S => { S.seed = (S.seed * 1664525 + 1013904223) >>> 0; return S.seed / 4294967296; };

function move(o, dx, dy) {
  let ok = false;
  if (dx && free(o.x + dx, o.y)) { o.x += dx; ok = true; }
  if (dy && free(o.x, o.y + dy)) { o.y += dy; ok = true; }
  return ok;
}
function sees(ax, ay, bx, by) {
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 5);
  for (let i = 1; i < n; i++) if (isSolid(ax + (bx - ax) * i / n, ay + (by - ay) * i / n)) return false;
  return true;
}
function drop(S, g, x, y) {
  if (!free(x, y)) return; // nie in Mauern oder im Wasser
  S.litter.push({ x: Math.round(x), y: Math.round(y), kind: GANGS[g][1] });
}
function addGang(S, g, [hx, hy], size) {
  const id = S.nextId++, X = hx * T, Y = hy * T;
  const near = () => {
    for (let i = 0; i < 60; i++) { const x = X + (rnd(S) - 0.5) * 90, y = Y + (rnd(S) - 0.5) * 60; if (free(x, y) && sees(X, Y, x, y)) return [x, y]; }
    return [X, Y];
  };
  S.gangs.push({ id, g, x: X, y: Y, done: false });
  for (let i = 0; i < size; i++) {
    const [x, y] = near();
    S.kids.push({ id, g, x, y, tx: x, ty: y, rest: rnd(S) * 100, litter: 300 + rnd(S) * 1500, scare: 0, gone: 0, step: 0, face: 1, up: false, say: '', sayT: 0 });
  }
  for (let i = 0; i < START_LITTER; i++) drop(S, g, ...near());
}
function newGame(mode, seed = 7, endless = false) {
  const S = {
    mode, seed, endless, t: 0, time: 0, wait: 0, picked: 0, chased: 0, stage: 1, spawn: 0, nextId: 0, area: -1, banner: 0, toast: '', toastT: 0, record: false, flash: null,
    p: { x: START[0] * T, y: START[1] * T, aim: -Math.PI / 2, step: 0, dir: 'up', battery: BATTERY, on: false, empty: false },
    gangs: [], kids: [], litter: [],
  };
  if (endless) for (const g of [5, 3]) addGang(S, g, SPOTS[g], GANG_SIZE);
  else GANGS.forEach((_, g) => addGang(S, g, SPOTS[g], GANG_SIZE));
  return S;
}
const rules = S => S.endless ? difficulty(S.stage) : NIGHT;
const allCalm = S => !S.endless && S.gangs.every(o => o.done);
const points = S => S.picked + S.chased * 5;

// Nachschub im Endlosmodus: nur außerhalb des Bildes, nie zwei Gangs am selben Ort
function endlessStep(S, D, fx) {
  if (S.time % STAGE_TIME === 0) { S.stage++; S.toast = 'STUFE ' + S.stage; S.toastT = 170; fx('stage'); }
  S.kids = S.kids.filter(k => k.gone < 110);
  S.gangs = S.gangs.filter(o => !o.done || S.kids.some(k => k.id === o.id));
  const active = S.gangs.filter(o => !o.done);
  if (active.length >= D.gangs) { S.spawn = 150; return; }
  if (--S.spawn > 0) return;
  S.spawn = 150;
  const [cx, cy] = camera(S.p.x, S.p.y - 8);
  const unseen = (x, y) => x < cx - 70 || x > cx + W + 70 || y < cy - 60 || y > cy + H + 60;
  const spots = SPOTS.filter(([x, y]) => unseen(x * T, y * T) && !S.gangs.some(o => Math.hypot(o.x - x * T, o.y - y * T) < 90));
  const names = GANGS.map((_, g) => g).filter(g => active.length >= GANGS.length || !active.some(o => o.g === g));
  if (spots.length) addGang(S, names[Math.floor(rnd(S) * names.length)], spots[Math.floor(rnd(S) * spots.length)], D.size);
}

const SHOUTS = ['WEG HIER!', 'MEINE AUGEN!', 'LAUFT!', 'WER IST DAS?', 'DER ALTE FRITZ!', 'NIX WIE WEG!'];
const TALK = ['CHILL MAL', 'SIEHT DOCH KEINER', 'DIGGA...', 'IST DOCH EGAL', 'HAHA!'];

function step(S, input, fx) {
  S.t++;
  if (S.mode !== 'play') { if (S.wait > 0) S.wait--; if (S.mode !== 'title') return; }
  const p = S.p, D = rules(S);
  if (S.mode === 'play') {
    S.time++;
    if (S.endless) endlessStep(S, D, fx);
    if (S.banner > 0) S.banner--;
    if (S.toastT > 0) S.toastT--;

    // Laufen, die Lampe zeigt in Laufrichtung
    const len = Math.hypot(input.x, input.y);
    if (len > 0.15) {
      const k = SPEED * Math.min(1, len) / len, a = Math.atan2(input.y, input.x);
      move(p, input.x * k, input.y * k);
      const turn = Math.atan2(Math.sin(a - p.aim), Math.cos(a - p.aim));
      p.aim += turn * 0.22; p.step += SPEED * Math.min(1, len);
      p.dir = Math.abs(input.x) > Math.abs(input.y) * 0.9 ? (input.x < 0 ? 'left' : 'right') : input.y < 0 ? 'up' : 'down';
    } else p.step = 0;

    // Akku: leer heißt kurz warten
    if (p.battery <= 0) p.empty = true;
    if (p.empty && p.battery > BATTERY * 0.25) p.empty = false;
    const was = p.on;
    p.on = input.light && !p.empty;
    if (p.on !== was) fx('click');
    p.battery = p.on ? p.battery - 1 : Math.min(BATTERY, p.battery + 1.6);

    // Müll einsammeln
    S.litter = S.litter.filter(l => {
      if (Math.abs(l.x - p.x) > 13 || Math.abs(l.y - p.y) > 12) return true;
      S.picked++; fx('pick'); return false;
    });
    const area = AREAS.findIndex(([, x0, y0, x1, y1]) => p.x >= x0 * T && p.x < x1 * T && p.y >= y0 * T && p.y < y1 * T);
    if (area >= 0 && area !== S.area) { S.area = area; S.banner = 130; }
  }

  for (const k of S.kids) {
    if (k.gone >= 110) continue;
    if (k.sayT > 0) k.sayT--;
    const dx = k.x - p.x, dy = k.y - 5 - (p.y - 6), d = Math.hypot(dx, dy) || 1;
    if (k.gone) { // flieht und verschwindet in der Nacht
      k.gone++; k.step += 2; k.face = dx < 0 ? -1 : 1; k.up = dy < 0;
      if (!move(k, dx / d * 2, dy / d * 2)) move(k, dy / d * 2, -dx / d * 2);
      continue;
    }
    const off = Math.atan2(dy, dx) - p.aim;
    const lit = p.on && d < BEAM && (d < 14 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < HALF) && sees(p.x, p.y - 2, k.x, k.y - 2);
    if (lit) {
      k.scare++; k.step += 1; k.face = dx < 0 ? -1 : 1; k.up = dy < 0;
      if (k.scare > 10) move(k, dx / d * 0.7 * D.speed, dy / d * 0.7 * D.speed);
      if (k.scare >= D.scare) {
        k.gone = 1; S.chased++; k.say = SHOUTS[Math.floor(rnd(S) * SHOUTS.length)]; k.sayT = 80; fx('scare');
        const gang = S.gangs.find(o => o.id === k.id);
        if (S.kids.every(o => o.id !== k.id || o.gone)) {
          gang.done = true; S.toast = GANGS[k.g][0] + ' VERTRIEBEN!'; S.toastT = 170; fx('calm');
          if (S.endless) { p.battery = BATTERY; p.empty = false; } // Belohnung: voller Akku
        }
      }
      continue;
    }
    k.scare = Math.max(0, k.scare - 0.25);
    if (k.rest > 0) { k.rest--; k.step = 0; }
    else {
      const ex = k.tx - k.x, ey = k.ty - k.y, e = Math.hypot(ex, ey);
      if (e < 2 || !move(k, ex / e * 0.45 * D.speed, ey / e * 0.45 * D.speed)) {
        const home = S.gangs.find(o => o.id === k.id);
        k.rest = 40 + rnd(S) * 140; k.tx = home.x + (rnd(S) - 0.5) * 110; k.ty = home.y + (rnd(S) - 0.5) * 70;
        if (rnd(S) < 0.2 && !k.sayT) { k.say = TALK[Math.floor(rnd(S) * TALK.length)]; k.sayT = 100; }
      } else { k.step += 0.6; k.face = ex < 0 ? -1 : 1; k.up = ey < -Math.abs(ex); }
    }
    if (S.mode === 'play' && --k.litter <= 0) {
      k.litter = (1700 + rnd(S) * 1300) * D.litter; drop(S, k.g, k.x, k.y);
      if (GANGS[k.g][1] === 'bang') { S.flash = { x: k.x, y: k.y, t: 16 }; if (d < 220) fx('bang'); }
    }
  }
  if (S.flash && --S.flash.t <= 0) S.flash = null;

  if (S.mode !== 'play') return;
  const finish = (mode, name) => { S.mode = mode; S.wait = 60; p.on = false; fx(name); };
  if (S.litter.length >= LIMIT) finish('over', 'lose');
  else if (allCalm(S) && !S.litter.length) finish('win', 'win');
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
      stage: () => seq([440, 554], 0.12, 0.05),
      calm: () => seq([523, 659, 784, 1047], 0.09, 0.05),
      lose: () => seq([392, 330, 262, 196], 0.2, 0.05),
      win: () => seq([523, 659, 784, 1047, 784, 1047], 0.13, 0.06),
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

// ---------- 4 Grafik ----------
const canvas = document.getElementById('c'), screen2d = canvas.getContext('2d');
let W = 320, H = 192;
const INK = '#1d1a3a';
const surface = (w, h, paint) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paint((x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); }, g);
  return c;
};

// Figuren als Zeichenraster mit dunkler Kontur
const PAL = { k: '#2a2547', w: '#f8f4e6', s: '#f3c49a', b: '#2f5fc4', d: '#21418f', r: '#d8473f', g: '#ffd257', c: '#efe0b8',
  j: '#3b4668', l: '#7fd0dd', y: '#d9a441', o: '#a9752f', q: '#8a93b8', v: '#c56ad8', m: '#5a6172', n: '#3a3f50' };
const sprite = (rows, extra = {}) => {
  const pal = { ...PAL, ...extra }, w = Math.max(...rows.map(r => r.length)), h = rows.length;
  return surface(w + 2, h + 2, px => {
    const each = f => rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) f(x + 1, y + 1, ch); }));
    each((x, y) => { px(x - 1, y, 3, 1, INK); px(x, y - 1, 1, 3, INK); });
    each((x, y, ch) => px(x, y, 1, 1, pal[ch]));
  });
};
const walk = (body, legs, extra) => legs.map(l => sprite([...body, ...l], extra));
const LEGS_FRONT = [['..bcccccccb.', '...ccc.ccc..', '...kkk.kkk..'], ['..bcccccccb.', '...ccc.ccc..', '...kkk......'], ['..bcccccccb.', '...ccc.ccc..', '.......kkk..']];
const fritz = {
  down: walk(['...kkkkkkk..', '.kkkkkkkkkkk', 'gkkkkkkkkkkg', '..gggggggg..', '..wssssssw..', '..wskssksw..', '..wssssssw..', '...ssssss...', '.bbrwwwwrbb.', '.bbrrwwrrbb.', '.bdbrwwrbdb.', '.sbbrggrbbs.'], LEGS_FRONT),
  up: walk(['...kkkkkkk..', '.kkkkkkkkkkk', 'gkkkkkkkkkkg', '..kkkkkkkk..', '..wwwwwwww..', '..wwwwwwww..', '...wwwwww...', '....wkkw....', '.bbbbkkbbbb.', '.bbbbwwbbbb.', '.bdbbwwbbdb.', '.sbbbddbbbs.'], LEGS_FRONT),
  right: walk(['....kkkkk...', '.kkkkkkkkkk.', '.gkkkkkkkkkg', '...gggggggg.', '..wwssssss..', '.wwwssskss..', '.wwwsssssss.', '.kw.ssssss..', '..bbrrwwr...', '.bbbbrrwb...', '.bdbbbrrbss.', '..bbbbbgb...'],
    [['..bbccccb...', '...ccccc....', '...kkkkkk...'], ['..bbccccb...', '..ccc.ccc...', '.kkk...kkk..'], ['..bbccccb...', '....ccc.....', '....kkkk....']]),
};
const KID_LEGS = [['..jjjjjj..', '..jj..jj..', '..ww..ww..'], ['..jjjjjj..', '..jj..jj..', '..ww......'], ['..jjjjjj..', '..jj..jj..', '......ww..']];
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const kidSprites = GANGS.map(([, , , , col]) => {
  const pal = { h: col, i: shade(col, 0.68), s: '#c99a7a' };
  return {
    front: walk(['...hhhh...', '..hhhhhh..', '.hhiiiihh.', '.hiksskih.', '.hisssshh.', '..hiiiih..', '.hhhhhhhh.', 'hhhhiihhhh', 'hihhiihhih', 's.hiiiih.s'], KID_LEGS, pal),
    back: walk(['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhhhhhh.', '..iiiiii..', '.hhhhhhhh.', 'hhhhhhhhhh', 'hihhhhhhih', 's.hiiiih.s'], KID_LEGS, pal),
  };
});
const LITTER = {
  pizza: sprite(['cccccccc', 'cyyrryyc', 'cyryyyyc', 'cccccccc', '.oooooo.']),
  vape: sprite(['..vvvvl', '.vvvvv.', 'q......']),
  scooter: sprite(['............kk', '............k.', '...........k..', '.kk.......kk..', 'kqqkllllllkqqk', 'kqqk.....kqqk.', '.kk.......kk..']),
  can: sprite(['.qqqqq.', 'lllllqq', 'lwwllqq', '.qqqqq.']),
  grill: sprite(['qqqqqqqq', 'qkrkkrkq', 'qkkrkkkq', '.qqqqqq.']),
  bang: sprite(['..r...w.', 'rrr..rr.', '.rrw.r..', '...rr..r']),
};
const blit = (g, img, x, y, flip) => {
  x = Math.round(x); y = Math.round(y);
  if (!flip) return g.drawImage(img, x, y);
  g.save(); g.translate(x + img.width, y); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore();
};

// Pixelschrift: fünf Zeilen pro Zeichen
const FONT = Object.fromEntries(`
A .#. #.# ### #.# #.#|B ##. #.# ##. #.# ##.|C .## #.. #.. #.. .##|D ##. #.# #.# #.# ##.|E ### #.. ##. #.. ###|F ### #.. ##. #.. #..
G .### #... #.## #..# .###|H #.# #.# ### #.# #.#|I # # # # #|J ..# ..# ..# #.# .#.|K #..# #.#. ##.. #.#. #..#|L #.. #.. #.. #.. ###
M #...# ##.## #.#.# #...# #...#|N #..# ##.# #.## #..# #..#|O .##. #..# #..# #..# .##.|P ##. #.# ##. #.. #..|Q .##. #..# #..# #.## .###|R ##. #.# ##. #.# #.#
S .## #.. .#. ..# ##.|T ### .#. .#. .#. .#.|U #..# #..# #..# #..# .##.|V #.# #.# #.# #.# .#.|W #...# #...# #.#.# ##.## #...#|X #.# #.# .#. #.# #.#
Y #.# #.# .#. .#. .#.|Z ### ..# .#. #.. ###
0 .#. #.# #.# #.# .#.|1 .# ## .# .# .#|2 ##. ..# .#. #.. ###|3 ##. ..# .#. ..# ##.|4 #.# #.# ### ..# ..#|5 ### #.. ##. ..# ##.
6 .## #.. ### #.# ###|7 ### ..# .#. .#. .#.|8 ### #.# ### #.# ###|9 ### #.# ### ..# ##.|: . # . # .|. . . . . #|, .. .. .. .# #.|! # # # . #|? ##. ..# .#. ... .#.|- ... ... ### ... ...|/ ..# ..# .#. #.. #..`
  .trim().split(/[|\n]/).map(g => { const [ch, ...rows] = g.split(' '); return [ch, rows]; }));
const textWidth = (s, k) => [...s.normalize('NFD')].reduce((n, ch) => n + (ch === '\u0308' ? 0 : FONT[ch] ? FONT[ch][0].length + 1 : 3), -1) * k;
function text(g, s, x, y, col, k = 1, align = 0) {
  s = s.replace(/[ÄÖÜ]/g, ch => 'AOU'['ÄÖÜ'.indexOf(ch)] + '\u0308'); // Umlautpunkte über dem Buchstaben
  x = Math.round(x - textWidth(s, k) * align);
  for (const [dx, dy, c] of [[0, k, INK], [k, 0, INK], [k, k, INK], [-k, 0, INK], [0, -k, INK], [0, 0, col]]) {
    g.fillStyle = c; let cx = x + dx, w = 0;
    for (const ch of s) {
      if (ch === '\u0308') { g.fillRect(cx - (w + 1) * k, y + dy - 2 * k, k, k); g.fillRect(cx - 2 * k, y + dy - 2 * k, k, k); continue; }
      const rows = FONT[ch];
      if (!rows) { cx += 3 * k; continue; }
      rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fillRect(cx + i * k, y + dy + j * k, k, k); });
      w = rows[0].length; cx += (w + 1) * k;
    }
  }
}

// Bausteine für die Gebäude
const dome = (px, cx, base, rx, ry, col, light) => {
  for (let y = 0; y < ry; y++) {
    const r = Math.round(rx * Math.sqrt(1 - ((y + 0.5) / ry) ** 2));
    px(cx - r, base - y - 1, r * 2, 1, col); px(cx - r + 1, base - y - 1, Math.ceil(r * 0.4), 1, light);
  }
};
const gable = (px, x, base, w, col, edge) => {
  for (let i = 0; i * 4 < w; i++) { px(x + i * 2, base - i - 1, w - i * 4, 1, col); px(x + i * 2, base - i - 1, 2, 1, edge); px(x + w - i * 2 - 2, base - i - 1, 2, 1, edge); }
};
const arch = (px, x, y, w, h, col) => { px(x, y + 2, w, h - 2, col); px(x + 1, y + 1, w - 2, 1, col); px(x + 2, y, w - 4, 1, col); };
const GLASS = '#57618f', GLOW = '#ffd98a';

const nikolai = surface(124, 120, px => {
  const c = '#ecdcbc', s = '#cdb391', l = '#fbf0d6';
  for (const x of [8, 104]) { px(x, 38, 12, 34, c); px(x + 8, 38, 4, 34, s); arch(px, x + 3, 44, 5, 10, GLASS); dome(px, x + 6, 38, 6, 6, '#6fa79a', '#9accbc'); px(x + 5, 28, 2, 5, '#ffd257'); }
  px(8, 66, 108, 54, c); px(100, 66, 16, 54, s); px(6, 64, 112, 3, l);
  px(34, 40, 56, 24, c); px(80, 40, 10, 24, s);
  for (let x = 37; x < 88; x += 7) { px(x, 43, 3, 21, l); px(x + 3, 45, 3, 14, GLASS); }
  px(32, 38, 60, 3, l); dome(px, 62, 38, 28, 26, '#5b978d', '#8cc3b4');
  px(58, 6, 8, 7, c); px(60, 3, 4, 3, '#5b978d'); px(61, 0, 2, 4, '#ffd257');
  gable(px, 34, 82, 56, s, l); px(32, 82, 60, 4, l);
  px(36, 86, 52, 34, '#a88f78'); arch(px, 56, 94, 12, 26, INK);
  for (let x = 36; x < 88; x += 10) { px(x, 86, 5, 34, l); px(x + 4, 86, 1, 34, s); }
  for (const x of [16, 100]) arch(px, x, 84, 9, 20, GLASS);
});
const rathaus = surface(74, 84, px => {
  const c = '#e9a97c', l = '#fbe8c9';
  px(4, 38, 66, 46, c); px(2, 36, 70, 3, l); px(4, 58, 66, 2, l);
  px(28, 20, 18, 16, c); px(26, 18, 22, 3, l); dome(px, 37, 18, 9, 9, '#c77b55', '#e39a70');
  px(35, 5, 4, 5, '#ffd257'); px(33, 1, 8, 5, '#ffd257'); px(34, 2, 3, 2, '#fff3b8'); // Atlas mit Weltkugel
  for (let x = 7; x < 66; x += 11) { px(x - 2, 39, 2, 45, l); arch(px, x + 1, 43, 6, 12, GLASS); if (x !== 40) arch(px, x + 1, 64, 6, 13, x % 3 ? GLASS : GLOW); }
  arch(px, 32, 64, 11, 20, INK);
});
const obelisk = surface(18, 72, px => {
  px(2, 62, 14, 10, '#cdb391'); px(0, 69, 18, 3, '#ecdcbc'); px(4, 56, 10, 6, '#ecdcbc');
  for (let y = 4; y < 56; y++) { const r = 2 + Math.floor(y / 19); px(9 - r, y, r * 2, 1, '#d98472'); px(9 - r, y, 1, 1, '#f2ab96'); }
  px(8, 1, 2, 3, '#ffd257');
});
const dutch = variant => surface(44, 84, px => {
  const b = ['#b8473f', '#c4574a', '#a93f41'][variant], j = ['#9c3839', '#a94640', '#8f3439'][variant], w = '#fbf0dc';
  if (variant < 2) { // geschweifter Giebel
    [[18, 8], [14, 16], [14, 16], [10, 24], [6, 32], [6, 32], [3, 38]].forEach(([x, ww], i) => { px(x - 1, 6 + i * 4, ww + 2, 4, w); px(x + 1, 7 + i * 4, ww - 2, 4, b); });
  } else for (let i = 0; i < 24; i++) px(2 + Math.floor(i / 2), 33 - i, 40 - Math.floor(i / 2) * 2, 1, i % 4 ? '#7d3a4a' : '#69303f');
  px(1, 34, 42, 50, b);
  for (let y = 36; y < 84; y += 4) for (let x = (y / 4 % 2) * 4 + 2; x < 42; x += 8) px(x, y, 4, 1, j);
  px(0, 33, 44, 2, w);
  const win = (x, y, lit) => { px(x - 1, y - 1, 9, 13, w); px(x, y, 7, 11, lit ? GLOW : GLASS); px(x + 3, y, 1, 11, w); px(x, y + 5, 7, 1, w); px(x - 4, y, 3, 11, '#3f7d5c'); px(x + 8, y, 3, 11, '#3f7d5c'); };
  if (variant < 2) win(19, 19, variant); win(6, 39, variant === 1); win(31, 39, variant === 2);
  win(6, 62, variant === 0); px(28, 58, 13, 26, w); px(30, 62, 9, 22, '#2f6b57'); px(30, 59, 9, 3, GLOW); px(37, 72, 1, 2, '#ffd257');
});
const houses = [0, 1, 2].map(dutch);
const gate = surface(120, 104, (px, g) => { // Potsdamer Tor: ein großer Bogen, Doppelsäulen, Trophäen
  const c = '#efc97c', s = '#d3a35a', l = '#fff0c6';
  px(4, 34, 112, 70, c); px(104, 34, 12, 70, s);
  px(0, 30, 120, 5, l); px(0, 35, 120, 2, s); px(26, 14, 68, 16, c); px(24, 12, 72, 3, l); px(38, 18, 44, 8, s);
  for (const x of [8, 100]) { px(x, 22, 12, 8, l); px(x + 2, 14, 8, 8, '#cfc4ad'); px(x + 4, 9, 4, 5, '#ffd257'); }
  for (const x of [32, 80]) { px(x, 4, 8, 8, '#cfc4ad'); px(x + 2, 0, 4, 4, '#ffd257'); }
  arch(px, 44, 46, 32, 58, '#8a5f6e'); px(48, 44, 24, 3, l); g.clearRect(47, 50, 26, 54);
  for (const x of [16, 92]) { arch(px, x, 66, 12, 38, '#8a5f6e'); px(x, 48, 12, 9, s); }
  for (const x of [6, 31, 38, 77, 84, 109]) { px(x, 40, 5, 64, l); px(x + 4, 42, 1, 60, s); px(x - 1, 37, 7, 3, l); px(x - 1, 101, 7, 3, l); }
});
const sanssouci = surface(236, 78, (px, g) => {
  const c = '#ffd45e', s = '#e0a83f', l = '#fff6d8', roof = '#7fb7a4';
  px(0, 30, 236, 48, c); px(0, 26, 236, 5, l);
  for (let x = 2; x < 236; x += 5) px(x, 22, 2, 4, l); px(0, 21, 236, 1, l);
  for (let x = 6; x < 90; x += 17) for (const X of [x, 236 - x - 11]) { arch(px, X, 38, 11, 34, l); arch(px, X + 2, 41, 7, 31, X % 2 ? GLASS : '#6d77a8'); px(X + 5, 41, 1, 31, l); px(X + 2, 54, 7, 1, l); px(X - 4, 33, 2, 45, s); }
  px(90, 20, 56, 58, c); px(88, 18, 60, 4, l); dome(px, 118, 18, 24, 15, roof, '#aedcc6'); px(112, 1, 12, 3, '#ffd257');
  for (const x of [94, 131]) { arch(px, x, 34, 11, 38, l); arch(px, x + 2, 37, 7, 35, GLASS); px(x + 5, 37, 1, 35, l); }
  arch(px, 110, 32, 16, 46, l); arch(px, 112, 35, 12, 43, GLOW); px(117, 35, 2, 43, l);
  px(98, 24, 40, 6, s);
  text(g, 'SANS,SOUCI.', 118, 25, '#fff0b8', 1, 0.5); // Schreibweise wie am Original
});
const station = surface(150, 78, (px, g) => {
  px(0, 24, 150, 54, '#7f88b8'); px(0, 20, 150, 5, '#d8dcee');
  for (let x = 4; x < 146; x += 12) { px(x, 29, 10, 18, x % 5 ? '#57618f' : GLOW); px(x, 50, 10, 28, '#46507c'); }
  px(38, 4, 74, 15, '#d8473f'); text(g, 'POTSDAM HBF', 75, 9, '#ffffff', 1, 0.5);
});
const tram = surface(86, 28, px => {
  px(2, 5, 82, 18, '#f8f4e6'); px(0, 9, 86, 14, '#f8f4e6'); px(0, 17, 86, 5, '#d8473f'); px(28, 5, 1, 18, INK); px(57, 5, 1, 18, INK);
  for (const x of [4, 13, 32, 41, 61, 70]) px(x, 8, 7, 8, GLASS); px(79, 9, 5, 8, GLASS); px(22, 8, 5, 14, '#9aa3cf'); px(50, 8, 5, 14, '#9aa3cf');
  for (const x of [8, 18, 38, 46, 66, 76]) px(x, 23, 6, 4, INK); px(36, 1, 14, 1, INK); px(42, 2, 2, 3, INK);
});
const tree = tall => surface(38, tall + 16, px => {
  px(17, tall - 4, 4, 20, '#5a3c4a');
  for (const [x, y, w, h, c] of [[4, 10, 30, tall - 12, '#3d6b5c'], [0, 16, 38, tall - 24, '#3d6b5c'], [9, 4, 20, 8, '#4c8268'], [4, 12, 14, 8, '#4c8268'], [21, 20, 12, 6, '#4c8268'], [12, 1, 13, 5, '#66a076'], [7, 24, 9, 4, '#66a076']]) px(x, y, w, h, c);
});
const trees = [tree(34), tree(46)];
const fountain = surface(80, 62, px => { px(4, 50, 72, 12, '#ecdcbc'); px(0, 48, 80, 4, '#fff6d8'); px(6, 49, 68, 2, '#7fd0dd'); px(38, 6, 4, 42, '#d9f6f5'); });
const lampPost = surface(9, 26, px => { px(3, 5, 3, 21, INK); px(4, 6, 1, 19, '#59528a'); px(1, 0, 7, 6, INK); px(2, 1, 5, 4, '#ffe9a8'); });

// Gebäude: Bild, Spalte, Bodenzeile, begehbarer Streifen dahinter in px
const SCENERY = [];
const put = (img, x, row, behind = 14) => {
  SCENERY.push([img, Math.round(x * T), Math.round(row * T)]);
  block(x * T, row * T - img.height + behind, img.width, img.height - behind);
};
put(sanssouci, 5, 8); put(fountain, 10.3, 19.5, 44);
for (let i = 0; i < 9; i++) if (i !== 4) for (const [row, k] of [[9, 0], [17, 1], [27, 2]]) put(houses[(i * 2 + k + (i >> 2)) % 3], 34.5 + i * 2.75, row);
for (let i = 0; i < 4; i++) put(houses[(i + 1) % 3], 2 + i * 2.75, 27);
SCENERY.push([gate, 20 * T, 28 * T]); // Tor: nur die Pfeiler sperren, der Bogen ist offen
block(20 * T, 28 * T - 64, 44, 64); block(20 * T + 76, 28 * T - 64, 44, 64);
put(nikolai, 37, 42); put(obelisk, 46.3, 43.5, 60); put(rathaus, 49, 42);
put(station, 14, 60); put(tram, 23.8, 60.5, 8);
block(0, RIVER[0] * T, BRIDGE[0] * T, (RIVER[1] - RIVER[0]) * T); block(BRIDGE[1] * T, RIVER[0] * T, WORLD_W, (RIVER[1] - RIVER[0]) * T);
block(0, 0, WORLD_W, 24); block(0, 0, 16, WORLD_H); block(WORLD_W - 16, 0, 16, WORLD_H); block(0, WORLD_H - 8, WORLD_W, 8);

// Bodenbelag je Kachel
const ROADS = [[31, 3, 34, 47], [2, 28, 62, 32], [31, 9, 62, 12], [31, 17, 62, 21], [45.5, 3, 48.25, 28], [2, 53, 36, 63]];
const PLAZA = [[34, 32, 62, 46.5]];
const PATHS = [[2, 14, 31, 16], [12, 8, 14, 28], [22.9, 14, 24.6, 28], [2, 38, 31, 40], [14, 32, 16, 47], [34, 55, 62, 56.5], [48, 55, 50, 63]];
const inside = (list, x, y) => list.some(([a, b, c, d]) => x >= a && x < c && y >= b && y < d);
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// Bäume: am Rand dicht, in den Parks locker, Wege und Reviere bleiben frei
for (let y = 3; y < ROWS; y += 2.5) for (let x = 0; x < COLS; x += 2.5) {
  const edge = x < 2 || x > 60 || y < 4, park = inside([[2, 9, 30, 21], [2, 33, 29, 46.5], [36, 56, 62, 64]], x, y);
  const X = (x + noise(x, y) * 1.2) * T + 8, Y = (y + noise(y, x) * 1.2) * T;
  const clear = !inside([...ROADS, ...PATHS, ...PLAZA, [3, 7, 23, 14], [29, 46, 35, 55]], X / T, Y / T) && !(Y / T > RIVER[0] - 0.5 && Y / T < RIVER[1] + 1);
  const home = SPOTS.some(([gx, gy]) => Math.hypot(gx * T - X, gy * T - Y) < 40);
  if (!(edge || (park && noise(x * 3, y * 5) < 0.5)) || !clear || home || LAMPS.some(([a, b]) => Math.hypot(a - X, b - Y) < 26)) continue;
  if (isSolid(X, Y - 2) && !edge) continue;
  const img = trees[noise(y, x * 2) < 0.5 ? 0 : 1];
  SCENERY.push([img, Math.round(X - 19), Math.round(Y)]);
  block(X - 4, Y - 8, 8, 8);
}
for (const [x, y] of LAMPS) SCENERY.push([lampPost, Math.round(x - 4), Math.round(y)]);

const terrain = surface(WORLD_W, WORLD_H, px => {
  for (let r = 0; r < ROWS * 2; r++) for (let c = 0; c < COLS * 2; c++) { // halbe Kacheln
    const x = c * 8, y = r * 8, tx = c / 2, ty = r / 2, n = noise(c, r);
    if (ty >= RIVER[0] && ty < RIVER[1]) {
      if (tx >= BRIDGE[0] && tx < BRIDGE[1]) { px(x, y, 8, 8, r % 2 ? '#b9a9a4' : '#ad9c9b'); px(x, y, 8, 1, '#9a8a90'); }
      else { px(x, y, 8, 8, '#2c5f8f'); if (n < 0.16) px(x, y + 3, 7, 1, '#4b8bb5'); if (ty === RIVER[0]) px(x, y, 8, 4, '#7c6c7c'); }
    } else if (inside(PLAZA, tx, ty)) { px(x, y, 8, 8, '#c9b2a6'); px(x, y, 8, 1, '#b39c98'); px(x, y, 1, 8, '#b39c98'); if (n < 0.2) px(x + 1, y + 1, 7, 7, '#d4c0b0'); }
    else if (inside(ROADS, tx, ty)) { px(x, y, 8, 8, '#77647c'); px(x + (r % 2) * 4 - 3, y + 1, 6, 6, n < 0.35 ? '#958098' : '#85708a'); px(x + 5 - (r % 2) * 4, y + 1, 3, 6, '#85708a'); }
    else if (inside(PATHS, tx, ty)) { px(x, y, 8, 8, '#d9bf94'); if (n < 0.3) px(x + 2, y + 3, 2, 1, '#bf9f78'); }
    else { px(x, y, 8, 8, '#4f8f57'); if (n < 0.3) { px(x + 1, y + 2, 1, 3, '#6fb064'); px(x + 4, y + 4, 1, 3, '#6fb064'); } else if (n > 0.97) px(x + 3, y + 3, 2, 2, '#ffd98a'); }
  }
  for (let i = 0; i < 6; i++) { // Weinbergterrassen unter dem Schloss
    const y = 8.4 * T + i * 14, w = 236 + i * 6, x = 80 + 118 - w / 2;
    px(x, y, w, 4, '#f0dcb0'); px(x, y + 4, w, 4, '#a98a72'); for (let k = 4; k < w - 6; k += 10) px(x + k, y + 5, 5, 3, '#3d6b5c');
    px(12 * T - 6, y, 44, 8, i % 2 ? '#e4d2ae' : '#d9c39c');
  }
  px(BRIDGE[0] * T, RIVER[0] * T, 4, 96, '#ecdcc8'); px(BRIDGE[1] * T - 4, RIVER[0] * T, 4, 96, '#ecdcc8');
  for (const x of [499, 511]) px(x, RIVER[0] * T - 10, 2, 270, '#5a4c66'); // Tramgleise
});
SCENERY.sort((a, b) => a[2] - b[2]);

const night = document.createElement('canvas'), ng = night.getContext('2d');
const clock = frames => { const s = Math.floor(frames / 60); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// Lichtkegel als Vieleck, das an Hauswänden endet
function beam(p) {
  const pts = [[p.x, p.y - 6]];
  for (let i = 0; i <= 22; i++) {
    const a = p.aim - HALF + HALF * 2 * i / 22; let d = 4;
    while (d < BEAM && !isSolid(p.x + Math.cos(a) * d, p.y - 2 + Math.sin(a) * d)) d += 4;
    if (d < BEAM) d += 14;
    pts.push([p.x + Math.cos(a) * d, p.y - 6 + Math.sin(a) * d]);
  }
  return pts;
}
const trace = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };

const camera = (x, y) => [Math.round(Math.max(0, Math.min(WORLD_W - W, x - W / 2))), Math.round(Math.max(0, Math.min(WORLD_H - H, y - H / 2)))];

function draw() {
  const g = screen2d, p = S.p, title = S.mode === 'title';
  const [cx, cy] = title ? camera(512 + Math.sin(S.t / 700) * 260, 640 + Math.cos(S.t / 900) * 250) : camera(p.x, p.y - 8);
  const seen = (x, y, w, h) => x < cx + W && x + w > cx && y < cy + H && y + h > cy;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(terrain, cx, cy, W, H, 0, 0, W, H);
  g.translate(-cx, -cy);
  for (const l of S.litter) { const img = LITTER[l.kind]; blit(g, img, l.x - img.width / 2, l.y - img.height + 2); }

  // Alles Stehende nach Fußpunkt sortiert zeichnen
  const items = [], covered = [p, ...S.kids, ...S.litter], ray = p.on ? beam(p) : null;
  for (const [img, x, y] of SCENERY) if (seen(x, y - img.height, img.width, img.height)) items.push([y, () => {
    // Baumkronen werden durchsichtig, wenn jemand oder Müll dahinter ist
    const hides = trees.includes(img) && covered.some(o => o.y < y && o.y > y - img.height + 4 && Math.abs(o.x - x - 19) < 19);
    if (hides) g.globalAlpha = 0.4;
    g.drawImage(img, x, y - img.height); g.globalAlpha = 1;
  }]);
  const shadow = (x, y) => { g.fillStyle = 'rgba(20,16,44,.35)'; g.fillRect(Math.round(x) - 5, Math.round(y) - 1, 10, 3); };
  for (const k of S.kids) if (k.gone < 110 && seen(k.x - 8, k.y - 20, 16, 24)) items.push([k.y, () => {
    const set = kidSprites[k.g][k.up ? 'back' : 'front'], shake = k.scare > 8 && !k.gone ? Math.floor(S.t / 2) % 2 : 0;
    if (k.gone > 70 && S.t % 4 < 2) return;
    shadow(k.x, k.y); blit(g, set[k.step ? 1 + Math.floor(k.step / 7) % 2 : 0], k.x - 6 + shake, k.y - 14, k.face < 0);
  }]);
  if (!title) items.push([p.y, () => {
    const img = (fritz[p.dir === 'left' ? 'right' : p.dir])[p.step ? 1 + Math.floor(p.step / 8) % 2 : 0];
    shadow(p.x, p.y); blit(g, img, p.x - 7, p.y - 16, p.dir === 'left');
  }]);
  items.sort((a, b) => a[0] - b[0]).forEach(i => i[1]());

  // Nacht darüberlegen und Licht ausschneiden
  ng.globalCompositeOperation = 'source-over'; ng.clearRect(0, 0, W, H); ng.fillStyle = 'rgba(16,13,48,.8)'; ng.fillRect(0, 0, W, H);
  ng.globalCompositeOperation = 'destination-out';
  const pool = (x, y, r, k) => { for (const f of [1, 0.72, 0.45]) { ng.fillStyle = `rgba(0,0,0,${k})`; ng.beginPath(); ng.arc(Math.round(x - cx), Math.round(y - cy), r * f, 0, 7); ng.fill(); } };
  for (const [x, y] of LAMPS) if (seen(x - 60, y - 70, 120, 120)) pool(x, y - 14, 50, 0.34);
  pool(5 * T + 118, 7 * T, 90, 0.3); pool(37 * T + 62, 41 * T, 60, 0.28); pool(23.7 * T, 27 * T, 56, 0.3); // angestrahlte Wahrzeichen
  if (!title) pool(p.x, p.y - 8, 24, 0.3);
  if (S.flash) pool(S.flash.x, S.flash.y, 60 + S.flash.t, 0.5);
  if (ray) { ng.save(); ng.translate(-cx, -cy); for (const [w, k] of [[1, 0.6], [0.7, 0.6]]) { const pts = ray; ng.fillStyle = `rgba(0,0,0,${k})`; trace(ng, pts.map(([x, y]) => [pts[0][0] + (x - pts[0][0]) * w, pts[0][1] + (y - pts[0][1]) * w])); ng.fill(); } ng.restore(); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(night, 0, 0); g.translate(-cx, -cy);
  if (ray) { g.fillStyle = 'rgba(255,226,130,.2)'; trace(g, ray); g.fill(); }
  for (const [x, y] of LAMPS) { g.fillStyle = '#fff3c4'; g.fillRect(Math.round(x) - 2, Math.round(y) - 25, 5, 4); }
  // Müll blitzt ab und zu auf, auch im Dunkeln und hinter Häusern. Am Ende einer Nacht öfter.
  const every = allCalm(S) ? 45 : 150;
  g.fillStyle = '#fff3c4';
  for (const l of S.litter) if (!title && seen(l.x - 3, l.y - 6, 6, 6) && (S.t + l.x * 7 + l.y * 13) % every < 12) { g.fillRect(l.x - 2, l.y - 3, 5, 1); g.fillRect(l.x, l.y - 5, 1, 5); }

  for (const k of S.kids) {
    if (k.gone >= 110 || !seen(k.x - 10, k.y - 20, 20, 24)) continue;
    const x = Math.round(k.x), y = Math.round(k.y);
    if (k.scare > 2 && !k.gone) { g.fillStyle = INK; g.fillRect(x - 8, y - 21, 16, 4); g.fillStyle = '#ffd257'; g.fillRect(x - 7, y - 20, Math.round(14 * k.scare / rules(S).scare), 2); }
    if (k.sayT > 0 && !title && y - 28 > cy + 28) text(g, k.say, x, y - 28, k.gone ? '#ffd257' : '#ffffff', 1, 0.5);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  hud(g, cx, cy);
}

function hud(g, cx, cy) {
  const mid = Math.round(W / 2), p = S.p, half = Math.round(H / 2);
  const records = y => text(g, 'REKORD: NACHT ' + (best.night ? clock(best.night) : '-') + ', ENDLOS ' + (best.endless || '-'), mid, y, '#ffd257', 1, 0.5);
  if (S.mode === 'title') {
    g.fillStyle = 'rgba(18,16,42,.45)'; g.fillRect(0, 0, W, H);
    const top = half - 74;
    text(g, 'POTSDAM', mid, top, '#ffd257', 5, 0.5); text(g, 'BEI NACHT', mid, top + 33, '#ffffff', 3, 0.5);
    text(g, 'GANGS MÜLLEN DIE STADT ZU.', mid, top + 60, '#ffffff', 1, 0.5);
    text(g, 'LEUCHTE SIE AN, SAMMLE DEN MÜLL EIN.', mid, top + 70, '#ffffff', 1, 0.5);
    records(half + 48);
    text(g, touch ? 'LINKS LAUFEN, RECHTS LEUCHTEN' : 'PFEILE LAUFEN, LEERTASTE LEUCHTET', mid, half + 60, '#ffffff', 1, 0.5);
    return;
  }
  const bar = (x, y, w, v, col) => { g.fillStyle = INK; g.fillRect(x - 1, y - 1, w + 2, 7); g.fillStyle = '#59528a'; g.fillRect(x, y, w, 5); g.fillStyle = col; g.fillRect(x, y, Math.round(w * v), 5); };
  const n = S.litter.length;
  text(g, 'MÜLL', 6, 7, '#ffffff'); bar(28, 7, 44, Math.min(1, n / LIMIT), n > LIMIT * 0.75 ? '#f0655a' : '#d9a441'); text(g, String(n), 77, 7, '#ffffff');
  text(g, 'AKKU', 6, 17, '#ffffff'); bar(28, 17, 44, Math.max(0, p.battery / BATTERY), p.empty ? '#f0655a' : '#ffe38a');
  const done = S.gangs.filter(o => o.done).length;
  text(g, S.endless ? 'PUNKTE ' + points(S) : 'GANGS ' + done + '/' + GANGS.length, 94, 7, '#ffffff');
  text(g, S.endless ? 'STUFE ' + S.stage + '  ' + clock(S.time) : clock(S.time), 94, 17, '#ffffff');

  if (paused) {
    g.fillStyle = 'rgba(18,16,42,.7)'; g.fillRect(0, half - 52, W, 112);
    text(g, 'PAUSE', mid, half - 34, '#ffd257', 3, 0.5); records(half + 50);
    return;
  }
  if (S.mode === 'play') {
    if (S.toastT > 0) text(g, S.toast, mid, H - 26, '#ffd257', 1, 0.5);
    else if (allCalm(S)) text(g, 'JETZT NOCH DEN RESTLICHEN MÜLL!', mid, H - 26, '#ffd257', 1, 0.5);
    if (S.banner > 0 && AREAS[S.area]) text(g, AREAS[S.area][0], mid, 34, '#ffd257', textWidth(AREAS[S.area][0], 2) < W - 16 ? 2 : 1, 0.5);
    // Pfeil zum nächsten Ziel außerhalb des Bildes
    const kids = S.kids.filter(k => !k.gone), goals = kids.length ? kids : S.litter;
    const goal = goals.reduce((b, o) => !b || Math.hypot(o.x - p.x, o.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? o : b, null);
    if (goal && (goal.x < cx || goal.x > cx + W || goal.y < cy || goal.y > cy + H)) {
      const a = Math.atan2(goal.y - p.y, goal.x - p.x), ax = p.x - cx + Math.cos(a) * 34, ay = p.y - 8 - cy + Math.sin(a) * 34;
      for (const [k, col] of [[7, INK], [5, '#ffd257']]) { g.fillStyle = col; trace(g, [0, 2.4, -2.4].map(o => [ax + Math.cos(a + o) * k, ay + Math.sin(a + o) * k])); g.fill(); }
    }
    return;
  }
  g.fillStyle = 'rgba(18,16,42,.7)'; g.fillRect(0, half - 52, W, 112);
  const y = half - 40, win = S.mode === 'win';
  text(g, win ? 'POTSDAM SCHLÄFT' : 'ALLES VERMÜLLT', mid, y, win ? '#ffd257' : '#f0655a', 2, 0.5);
  text(g, S.endless ? points(S) + ' PUNKTE, STUFE ' + S.stage + ', ' + clock(S.time)
    : win ? 'ALLE GANGS WEG IN ' + clock(S.time) + ', ' + S.picked + ' TEILE MÜLL' : done + ' VON ' + GANGS.length + ' GANGS VERTRIEBEN', mid, y + 20, '#ffffff', 1, 0.5);
  if (S.record) text(g, 'NEUER REKORD!', mid, y + 32, '#ffd257', 1, 0.5);
  records(half + 50);
}

// ---------- 5 Eingabe und Schleife ----------
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* privater Modus */ } } };
const best = { night: Number(store.get('potsdam-nacht-best')) || 0, endless: Number(store.get('potsdam-nacht-endlos')) || 0 };
let S = newGame('title'), paused = false;
sound.muted = store.get('potsdam-nacht-muted') === '1';

const el = id => document.getElementById(id), soundButton = el('sound');
const keys = {}, stick = { x: 0, y: 0, id: null, cx: 0, cy: 0, r: 1 }, lamp = { held: false, id: null };
const input = () => ({ x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0) + stick.x, y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0) + stick.y, light: !!keys.light || lamp.held });

// Bildschirmtasten: an bei Berührung, aus bei Tastatur. Ein iPad gibt sich als Mac aus, hat aber Touchpunkte.
let touch = null;
const setTouch = on => { if (touch === on) return; touch = on; document.documentElement.classList.toggle('touch', on); resize(); };

// Der Endlos-Rekord wird auch gesichert, wenn man mitten im Lauf aufhört oder die App schließt
const saveEndless = () => {
  if (!S.endless || S.mode === 'title' || points(S) <= best.endless) return;
  best.endless = points(S); S.record = true; store.set('potsdam-nacht-endlos', best.endless);
};

// Menüs: Start (Titel und Spielende) und Pause. Die Beschriftung kommt aus der Pixelschrift.
const label = (id, s) => { const c = el(id).firstElementChild; c.width = textWidth(s, 1) + 4; c.height = 11; c.style.width = `calc(var(--k) * ${c.width}px)`; text(c.getContext('2d'), s, 2, 4, '#ffffff'); };
label('night', 'EINE NACHT'); label('endless', 'ENDLOS'); label('resume', 'WEITER'); label('quit', 'MENÜ');
const openMenu = () => paused ? el('pausemenu') : S.mode === 'title' || (S.mode !== 'play' && !S.wait) ? el('menu') : null;
const showMenus = () => {
  const open = openMenu();
  const playing = S.mode === 'play' && !paused;
  if (el('pause').hidden === playing) el('pause').hidden = !playing;
  for (const m of [el('menu'), el('pausemenu')]) {
    if (m.hidden === (m !== open)) continue;
    m.hidden = m !== open;
    if (m === open) el(m.id === 'pausemenu' ? 'resume' : S.endless ? 'endless' : 'night').focus({ preventScroll: true });
  }
};
const release = () => { for (const k in keys) keys[k] = false; letGo(); setLamp(false); last = 0; };
const start = endless => { sound.unlock(); S = newGame('play', Date.now() >>> 0, endless); paused = false; release(); showMenus(); canvas.focus({ preventScroll: true }); };
const pause = () => { if (S.mode !== 'play' || paused) return; paused = true; release(); saveEndless(); showMenus(); };
const resume = () => { if (!paused) return; paused = false; release(); sound.unlock(); showMenus(); canvas.focus({ preventScroll: true }); };
const quit = () => { saveEndless(); S = newGame('title'); paused = false; release(); showMenus(); };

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
onTap('night', () => start(false)); onTap('endless', () => start(true));
onTap('resume', resume); onTap('quit', quit); onTap('pause', pause);

const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'light', Enter: 'light' };
addEventListener('keydown', e => {
  const k = KEYMAP[e.code];
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.code === 'KeyM' && !e.repeat) toggleSound();
  if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (paused) resume(); else pause(); }
  if (!k) return;
  setTouch(false);
  if (k === 'light' && e.target.tagName === 'BUTTON') { if (e.repeat) e.preventDefault(); return; } // gehaltene Lampe startet kein neues Spiel
  e.preventDefault();
  const menu = openMenu();
  if (menu) { // Pfeile wählen, gehaltene Tasten aus dem Spiel zählen nicht
    const [first, second] = menu.querySelectorAll('button');
    if (!e.repeat) (k === 'light' ? (S.endless && menu.id === 'menu' ? second : first) : k === 'left' || k === 'up' ? first : second).focus();
    return;
  }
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

const fx = name => {
  sound.fx(name);
  if (name === 'win') { S.record = !best.night || S.time < best.night; if (S.record) { best.night = S.time; store.set('potsdam-nacht-best', S.time); } }
  if (name === 'lose') saveEndless();
};
let last = 0, rest = 0;
addEventListener('blur', () => { release(); pause(); });
addEventListener('pagehide', saveEndless);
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
  showMenus();
  sound.music(S.mode === 'play' && !paused);
  draw();
}
requestAnimationFrame(frame);
