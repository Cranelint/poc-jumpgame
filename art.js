'use strict';
/* Potsdam bei Nacht, Teil 1 von 3: Grafik. Pixelschrift, Figuren, Müll und Gebäude. */
const INK = '#1d1a3a';
const surface = (w, h, paint) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); paint((x, y, bw, bh, col) => { g.fillStyle = col; g.fillRect(x, y, bw, bh); }, g);
  return c;
};
const noise = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// Gruppen: Name, Müllsorte, Kapuzenfarbe. Jede Karte wählt einige davon aus. Es sind Leute, die abends draußen sind, keine Banden.
const TYPES = [
  ['PIZZA-RUNDE', 'pizza', '#d8473f'], ['VAPE-RUNDE', 'vape', '#c56ad8'], ['ROLLER-TRUPP', 'scooter', '#3fae7a'], ['DOSEN-CLIQUE', 'can', '#3f8fd8'], ['GRILL-TRUPP', 'grill', '#e08a3a'],
  ['BÖLLER-RUNDE', 'bang', '#d8c23f'], ['KINO-RUNDE', 'popcorn', '#e9dfc4'], ['WAGEN-TRUPP', 'cart', '#7fb7c9'], ['UMZUGS-TRUPP', 'sofa', '#9a6fb0'],
  ['SPRAYER-CREW', 'tag', '#ff5fa2'], // sprüht Graffiti an die nächste Hauswand
];

// Pixelschrift: fünf Zeilen pro Zeichen
const FONT = Object.fromEntries(`
A .#. #.# ### #.# #.#|B ##. #.# ##. #.# ##.|C .## #.. #.. #.. .##|D ##. #.# #.# #.# ##.|E ### #.. ##. #.. ###|F ### #.. ##. #.. #..
G .### #... #.## #..# .###|H #.# #.# ### #.# #.#|I # # # # #|J ..# ..# ..# #.# .#.|K #..# #.#. ##.. #.#. #..#|L #.. #.. #.. #.. ###
M #...# ##.## #.#.# #...# #...#|N #..# ##.# #.## #..# #..#|O .##. #..# #..# #..# .##.|P ##. #.# ##. #.. #..|Q .##. #..# #..# #.## .###|R ##. #.# ##. #.# #.#
S .## #.. .#. ..# ##.|T ### .#. .#. .#. .#.|U #..# #..# #..# #..# .##.|V #.# #.# #.# #.# .#.|W #...# #...# #.#.# ##.## #...#|X #.# #.# .#. #.# #.#
Y #.# #.# .#. .#. .#.|Z ### ..# .#. #.. ###
0 .#. #.# #.# #.# .#.|1 .# ## .# .# .#|2 ##. ..# .#. #.. ###|3 ##. ..# .#. ..# ##.|4 #.# #.# ### ..# ..#|5 ### #.. ##. ..# ##.
6 .## #.. ### #.# ###|7 ### ..# .#. .#. .#.|8 ### #.# ### #.# ###|9 ### #.# ### ..# ##.|: . # . # .|. . . . . #|, .. .. .. .# #.|! # # # . #|? ##. ..# .#. ... .#.|- ... ... ### ... ...|/ ..# ..# .#. #.. #..|+ ... .#. ### .#. ...|% #.# ..# .#. #.. #.#`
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
const poses = (body, legs, extra) => legs.map(l => sprite([...body, ...l], extra));
const LEGS_FRONT = [['..bcccccccb.', '...ccc.ccc..', '...kkk.kkk..'], ['..bcccccccb.', '...ccc.ccc..', '...kkk......'], ['..bcccccccb.', '...ccc.ccc..', '.......kkk..']];
const fritz = {
  down: poses(['...kkkkkkk..', '.kkkkkkkkkkk', 'gkkkkkkkkkkg', '..gggggggg..', '..wssssssw..', '..wskssksw..', '..wssssssw..', '...ssssss...', '.bbrwwwwrbb.', '.bbrrwwrrbb.', '.bdbrwwrbdb.', '.sbbrggrbbs.'], LEGS_FRONT),
  up: poses(['...kkkkkkk..', '.kkkkkkkkkkk', 'gkkkkkkkkkkg', '..kkkkkkkk..', '..wwwwwwww..', '..wwwwwwww..', '...wwwwww...', '....wkkw....', '.bbbbkkbbbb.', '.bbbbwwbbbb.', '.bdbbwwbbdb.', '.sbbbddbbbs.'], LEGS_FRONT),
  right: poses(['....kkkkk...', '.kkkkkkkkkk.', '.gkkkkkkkkkg', '...gggggggg.', '..wwssssss..', '.wwwssskss..', '.wwwsssssss.', '.kw.ssssss..', '..bbrrwwr...', '.bbbbrrwb...', '.bdbbbrrbss.', '..bbbbbgb...'],
    [['..bbccccb...', '...ccccc....', '...kkkkkk...'], ['..bbccccb...', '..ccc.ccc...', '.kkk...kkk..'], ['..bbccccb...', '....ccc.....', '....kkkk....']]),
};
// Drei weitere Figuren zur Wahl. Gleiche Größe und gleiche Posen wie Fritz: von vorn, von hinten, von der Seite.
const legs3 = (hem, leg, shoe, wide) => wide
  ? [[hem, leg, shoe], [hem, leg, shoe.slice(0, 6) + '......'], [hem, leg, '......' + shoe.slice(6)]]
  : [[hem, leg, shoe], [hem, '..' + leg.slice(3, 6) + '.' + leg.slice(3, 6) + '...', '.' + shoe.slice(3, 6) + '...' + shoe.slice(3, 6) + '..'], [hem, '....' + leg.slice(3, 6) + '.....', '....' + shoe.slice(3, 7) + '....']];
const atze = (() => {
  const front = legs3('..qjjjjjjjq.', '...jjj.jjj..', '...www.www..', true), side = legs3('..qjjjjjq...', '...jjjjj....', '...wwwwww...');
  return {
    down: poses(['...rrrrrr...', '..rrrrrrrr..', '..rrrrrrrr..', '..kkkkkkkk..', '..kssssssk..', '..kskssksk..', '...ssssss...', '..l.ssss.l..', '.qqllqqllqq.', '.qqqqqqqqqq.', '.qmqqmmqqmq.', '.sqqqqqqqqs.'], front),
    up: poses(['...rrrrrr...', '..rrrrrrrr..', '..rrrrrrrr..', '..rrrrrrrr..', '..kkrrrrkk..', '..kkkrrkkk..', '...kkkkkk...', '..l.ssss.l..', '.qqllllllqq.', '.qqqqqqqqqq.', '.qmqqqqqqmq.', '.sqqqqqqqqs.'], front),
    right: poses(['....rrrrr...', '...rrrrrrr..', '.rrrrrrrrr..', '...kkkkkrr..', '...kkssssss.', '...kksssks..', '...ksssssss.', '...lssssss..', '..qqllqqq...', '.qqqqqqqq...', '.qmqqqqqqss.', '..qqqqqqq...'], side),
  };
})();
const lotte = (() => {
  const pal = { Y: '#ffd23f', O: '#8a4b2a' };
  const front = legs3('..YnnnnnnnY.', '...nnn.nnn..', '...rrr.rrr..', true), side = legs3('..YnnnnnY...', '...nnnnn....', '...rrrrrr...');
  return {
    down: poses(['.....OO.....', '...OOOOOO...', '..OOOOOOOO..', '..OOssssOO..', '..OsksskOO..', '..OssssssOO.', '..O.ssss.OO.', '....ssss..O.', '.YYYvvvvYYY.', '.YYYYvvYYYY.', '.YqYYYYYYqY.', '.sYYYYYYYYs.'], front, pal),
    up: poses(['.....OO.....', '...OOOOOO...', '..OOOOOOOO..', '..OOOOOOOO..', '..OOOOOOOO..', '...OOOOOO...', '....OOOO....', '....sOOs....', '.YYYYOOYYYY.', '.YYYYOOYYYY.', '.YqYYYYYYqY.', '.sYYYYYYYYs.'], front, pal),
    right: poses(['....OOOOO...', '...OOOOOOO..', '.OOOOOOOOOO.', 'OO.OOOsssss.', 'OO.OOsskss..', '.O..Ossssss.', '....Osssss..', '.....ssss...', '..YYYvvvY...', '.YYYYYvvY...', '.YqYYYYYYss.', '..YYYYYYY...'], side, pal),
  };
})();
const dino = (() => { // jemand im Dino-Kostüm: Das Gesicht schaut aus dem Maul, auf dem Rücken sitzen Zacken
  const pal = { G: '#5cc26a', H: '#3c9453', Z: '#ff9d4d' };
  const front = legs3('..HGGGGGGGH.', '...GGG.GGG..', '..GGGG.GGGG.', true), back = legs3('..HGGGGGGGH.', '...GGGHGGG..', '..GGGG.GGGG.', true), side = legs3('.G.GGGGGG...', '...GGGGG....', '...GGGGGG...');
  return {
    down: poses(['...GGGGGG...', '..GkGGGGkG..', '..GGGGGGGG..', '..wGwGGwGw..', '..GssssssG..', '..GskssksG..', '..GssssssG..', '...GssssG...', '.GGGccccGGG.', '.GGccccccGG.', '.GHccccccHG.', '.GGGccccGGG.'], front, pal),
    up: poses(['...GGGGGG...', '..GGGZZGGG..', '..GGGGGGGG..', '..GGGZZGGG..', '..GGGGGGGG..', '..GGGZZGGG..', '..GGGGGGGG..', '...GGZZGG...', '.GGGGGGGGGG.', '.GGGGZZGGGG.', '.GHGGGGGGHG.', '.GGGGZZGGGG.'], back, pal),
    right: poses(['....GGGGGG..', '.Z.GGGGGkGG.', '.ZGGGGGGGGGG', '..GGGGwGwGw.', '.ZGGGsssss..', '..GGGsskss..', '.ZGGGsssss..', '..GGGGsss...', '.ZGGGGccc...', '..GGGGGccss.', 'GGGHGGGccc..', '.GGGGGGGG...'], side, pal),
  };
})();
const heroes = { fritz, atze, lotte, dino };
// Kehrmaschine der Stadtreinigung, von der Seite
const sweeper = (() => { const pal = { O: '#ff9d4d', P: '#d9742c' }; return [0, 1].map(i => sprite(['......gg......', '..OOOOOOOO....', '..OOOOOOllO...', '..OOOOOOllOO..', '..OPPPPPPOOOO.', '..OOOOOOOOOOO.', '.qkkOOOOOOkkq.', i ? 'q.kk.qqqq.kk.q' : '.qkkqq..qqkkq.'], pal)); })();
const KID_LEGS = [['..jjjjjj..', '..jj..jj..', '..ww..ww..'], ['..jjjjjj..', '..jj..jj..', '..ww......'], ['..jjjjjj..', '..jj..jj..', '......ww..']];
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const kidSprites = TYPES.map(([, , col]) => {
  const pal = { h: col, i: shade(col, 0.68), s: '#c99a7a' };
  return {
    front: poses(['...hhhh...', '..hhhhhh..', '.hhiiiihh.', '.hiksskih.', '.hisssshh.', '..hiiiih..', '.hhhhhhhh.', 'hhhhiihhhh', 'hihhiihhih', 's.hiiiih.s'], KID_LEGS, pal),
    back: poses(['...hhhh...', '..hhhhhh..', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhhhhhh.', '..iiiiii..', '.hhhhhhhh.', 'hhhhhhhhhh', 'hihhhhhhih', 's.hiiiih.s'], KID_LEGS, pal),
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

// ---------- Neue Bausteine für Babelsberg, Stern und Schlaatz ----------
const flip = img => surface(img.width, img.height, (px, g) => { g.translate(img.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); });

// Plattenbau: Felder zu 14 px, Geschosse zu 12 px, Balkone in der Farbe des Blocks
const plattenbau = (cells, floors, accent, seed = 1) => surface(cells * 14 + 4, floors * 12 + 10, px => {
  const w = cells * 14 + 4, h = floors * 12 + 10, wall = '#cfc8ba', joint = '#b0a899';
  px(0, 4, w, h - 4, wall); px(w - 3, 4, 3, h - 4, joint); px(0, 1, w, 3, '#8d8797'); px(0, 4, w, 1, '#efe9db');
  for (let f = 0; f < floors; f++) for (let c = 0; c < cells; c++) {
    const x = 2 + c * 14, y = 9 + f * 12, lit = noise(c * 7 + seed, f * 3 + seed * 5) < 0.3, door = f === floors - 1 && c % 3 === 1;
    px(x, y - 3, 14, 1, joint); px(x, y - 3, 1, 12, joint);
    if (door) { px(x + 3, y - 1, 9, 10, '#5a4c66'); px(x + 5, y, 5, 4, GLOW); continue; }
    px(x + 3, y - 1, 9, 7, lit ? GLOW : GLASS); px(x + 7, y - 1, 1, 7, wall);
    if (c % 3 !== 1) px(x + 2, y + 4, 11, 4, accent);
  }
});
const halle = (w, h, wall, sign, label) => surface(w, h, (px, g) => { // Flachbau mit Leuchtschrift
  px(0, 13, w, h - 13, wall); px(0, 11, w, 3, '#8d8797');
  for (let x = 6; x + 14 < w; x += 18) if (Math.abs(x + 7 - w / 2) > 14) { px(x, 22, 14, h - 30, GLOW); px(x + 6, 22, 1, h - 30, '#b9a36c'); }
  px(w / 2 - 9, 22, 18, h - 22, '#5a4c66'); px(w / 2 - 7, 24, 6, h - 24, '#ffe9a8'); px(w / 2 + 1, 24, 6, h - 24, '#ffe9a8');
  const tw = textWidth(label, 1) + 10;
  px(Math.round(w / 2 - tw / 2), 0, tw, 12, sign); text(g, label, w / 2, 4, '#ffffff', 1, 0.5);
});
const mall = surface(196, 66, (px, g) => { // Stern-Center
  px(0, 16, 196, 50, '#d6d1dc'); px(0, 14, 196, 3, '#8d8797'); px(0, 60, 196, 6, '#b9b4c4');
  for (let x = 6; x < 186; x += 16) if (x < 70 || x > 120) px(x, 30, 12, 24, (x / 2) % 3 ? GLOW : '#ffe9a8');
  px(76, 2, 44, 64, '#b9b4c4'); px(74, 0, 48, 3, '#8d8797'); px(82, 28, 32, 38, '#ffe9a8'); px(97, 28, 2, 38, '#8d8797'); px(82, 44, 32, 1, '#8d8797');
  for (const [x, y, w, h] of [[96, 6, 4, 18], [89, 13, 18, 4], [92, 9, 12, 12]]) px(x, y, w, h, '#ffd257'); // Stern
  px(124, 2, 70, 12, '#27408b'); text(g, 'STERN-CENTER', 159, 6, '#ffffff', 1, 0.5);
});
const townhouse = v => surface(44, 74, px => { // Babelsberger Geschäftshaus
  const wall = ['#e8d2a0', '#dcbba4', '#cbd6c2', '#e3cac6'][v], dark = shade(wall, 0.84), roof = ['#8a4a4a', '#6e5a6e', '#7d4f43', '#5f6a7d'][v], w = '#fbf0dc';
  for (let i = 0; i < 14; i++) px(1 + Math.floor(i / 4), 16 - i, 42 - Math.floor(i / 4) * 2, 1, i % 4 ? roof : shade(roof, 0.8));
  px(18, 6, 8, 8, wall); px(20, 8, 4, 5, GLASS); px(17, 4, 10, 2, roof);
  px(1, 17, 42, 57, wall); px(37, 17, 6, 57, dark); px(0, 16, 44, 2, w); px(1, 36, 42, 1, w); px(1, 54, 42, 2, w);
  for (const x of [5, 18, 31]) { px(x, 22, 7, 10, (x + v) % 3 ? GLASS : GLOW); px(x + 3, 22, 1, 10, w); px(x, 40, 7, 10, (x + v) % 2 ? GLOW : GLASS); px(x + 3, 40, 1, 10, w); }
  px(3, 58, 24, 12, GLOW); px(14, 58, 1, 12, '#b9a36c'); px(2, 56, 26, 3, ['#d8473f', '#3f7d5c', '#27408b', '#a9752f'][v]);
  px(31, 58, 9, 16, '#5a4c66'); px(33, 60, 5, 5, '#ffe9a8');
});
const townhouses = [0, 1, 2, 3].map(townhouse);
const weberhaus = v => surface(62, 40, px => { // eingeschossig, fünf Achsen, hohes Dach
  const wall = ['#f0e2b8', '#ead7c2', '#dfe4ca'][v], w = '#fbf3dc';
  for (let i = 0; i < 18; i++) px(Math.floor(i / 6), 20 - i, 62 - Math.floor(i / 6) * 2, 1, i % 3 ? '#a8553f' : '#8c4435');
  px(44, 4, 5, 7, '#7a4f48'); px(1, 21, 60, 19, wall); px(0, 20, 62, 2, w);
  for (const x of [5, 16, 39, 50]) { px(x - 1, 25, 9, 11, w); px(x, 26, 7, 9, (x + v) % 4 ? GLASS : GLOW); px(x + 3, 26, 1, 9, w); }
  px(26, 25, 10, 15, w); px(27, 26, 8, 14, '#4f7a5f'); px(33, 33, 1, 2, '#ffd257');
});
const weberhaeuser = [0, 1, 2].map(weberhaus);
const friedrichskirche = surface(84, 104, px => {
  const c = '#f1e4bd', s = '#d6c294', l = '#fff7dc', roof = '#8d5f55';
  for (let i = 0; i < 18; i++) px(4 + i, 60 - i, 76 - i * 2, 1, i % 4 ? roof : '#7a4f48');
  px(4, 61, 76, 43, c); px(68, 61, 12, 43, s); px(2, 60, 80, 3, l);
  for (const x of [10, 21, 56, 67]) { arch(px, x, 70, 7, 24, GLASS); px(x + 3, 70, 1, 24, l); px(x, 81, 7, 1, l); }
  px(32, 30, 20, 74, c); px(47, 30, 5, 74, s); px(30, 28, 24, 3, l); px(30, 58, 24, 2, l);
  arch(px, 38, 35, 8, 14, GLASS); px(38, 62, 8, 8, '#3a3550'); px(41, 63, 2, 4, '#ffd257'); px(41, 66, 4, 1, '#ffd257');
  arch(px, 37, 84, 10, 20, INK); px(41, 84, 2, 20, '#59528a');
  dome(px, 42, 28, 11, 9, '#5b978d', '#8cc3b4'); px(39, 12, 6, 8, c); px(41, 14, 2, 4, GLASS); px(38, 11, 8, 1, l);
  dome(px, 42, 11, 4, 5, '#5b978d', '#8cc3b4'); px(41, 1, 2, 6, '#ffd257');
});
const rathausB = flip(surface(100, 108, px => { // Backstein, Stufengiebel, Eckturm mit Achteck
  const b = '#a8473c', j = '#8e3a34', l = '#ead9b5', gr = '#3f6b5c';
  [[50, 30], [54, 22], [58, 14], [62, 6]].forEach(([x, w], i) => { px(x, 34 - i * 6, w, 6, b); px(x - 1, 33 - i * 6, w + 2, 1, l); });
  arch(px, 62, 24, 6, 10, GLASS);
  px(18, 40, 82, 68, b); px(18, 38, 82, 3, l);
  for (let y = 44; y < 108; y += 4) for (let x = ((y / 4) % 2) * 4 + 20; x < 98; x += 8) px(x, y, 4, 1, j);
  px(18, 62, 82, 2, l); px(18, 84, 82, 2, l);
  for (let x = 26, i = 0; x < 96; x += 12, i++) {
    px(x - 1, 45, 8, 14, l); arch(px, x, 46, 6, 12, i % 3 ? GLASS : GLOW); px(x - 1, 67, 8, 14, l); arch(px, x, 68, 6, 12, i % 2 ? GLOW : GLASS);
    if (i !== 3) { px(x - 1, 89, 8, 14, l); arch(px, x, 90, 6, 12, GLASS); }
  }
  px(59, 86, 14, 22, l); arch(px, 60, 88, 12, 20, INK);
  px(0, 30, 20, 78, b); px(15, 30, 5, 78, j); px(0, 28, 22, 3, l); px(0, 62, 20, 2, l);
  px(2, 14, 16, 14, b); px(13, 14, 5, 14, j); px(1, 12, 18, 2, l);
  for (let i = 0; i < 12; i++) { const d = Math.ceil(i * 0.6); px(2 + d, 11 - i, 16 - d * 2, 1, i % 3 ? gr : '#325548'); }
  px(9, 0, 2, 3, '#ffd257'); arch(px, 7, 17, 5, 8, GLOW); arch(px, 6, 38, 7, 14, GLASS); arch(px, 6, 70, 7, 14, GLASS);
}));
const kino = surface(92, 62, (px, g) => {
  px(2, 18, 88, 44, '#4a4470'); px(0, 16, 92, 3, '#6a639c'); px(74, 18, 16, 44, '#3b365c');
  px(8, 0, 76, 17, '#d8473f'); px(10, 2, 72, 13, '#2a2547'); text(g, 'THALIA', 46, 4, '#ffe38a', 2, 0.5);
  for (let x = 9; x < 84; x += 6) px(x, 17, 2, 2, '#ffe38a');
  for (const [x, c] of [[8, '#3f8fd8'], [24, '#d8c23f'], [60, '#c56ad8'], [76, '#3fae7a']]) { px(x - 1, 27, 10, 15, '#ffe9a8'); px(x, 28, 8, 13, c); px(x + 2, 31, 4, 5, '#f8f4e6'); }
  px(38, 30, 16, 32, INK); px(40, 32, 5, 30, '#ffe9a8'); px(47, 32, 5, 30, '#ffe9a8'); px(34, 26, 24, 3, '#ffe38a');
});
const studio = surface(132, 72, (px, g) => {
  px(0, 15, 132, 57, '#b9b4c4'); px(0, 13, 132, 3, '#8d8797');
  for (let x = 5; x < 132; x += 6) px(x, 17, 1, 55, '#a8a2b6');
  px(40, 34, 52, 38, '#57506e'); px(42, 36, 48, 36, '#3a3550'); px(65, 36, 2, 36, '#57506e');
  px(104, 48, 10, 24, '#5a4c66'); px(106, 50, 6, 6, GLOW); px(10, 40, 16, 12, GLOW); px(17, 40, 1, 12, '#b9a36c');
  px(24, 0, 84, 14, '#2a2547'); text(g, 'FILMSTUDIO', 66, 5, '#ffd257', 1, 0.5);
});
const filmSpot = surface(16, 26, px => { px(7, 10, 2, 12, INK); px(2, 22, 12, 2, INK); px(1, 24, 2, 2, INK); px(13, 24, 2, 2, INK); px(3, 1, 10, 9, '#3a3550'); px(4, 2, 8, 7, '#fff3c4'); px(2, 0, 12, 1, INK); });
const filmCam = surface(18, 24, px => { px(8, 10, 2, 10, INK); px(3, 20, 12, 2, INK); px(4, 5, 10, 6, '#3a3550'); px(14, 6, 4, 4, '#59528a'); px(4, 0, 5, 5, '#59528a'); px(9, 1, 4, 4, '#59528a'); px(5, 1, 3, 3, INK); px(10, 2, 2, 2, INK); });
const stand = surface(164, 46, (px, g) => { // Tribüne am Karli in Blau und Weiß
  px(0, 0, 164, 6, '#59528a'); px(0, 6, 164, 2, INK);
  for (let r = 0; r < 6; r++) px(2, 8 + r * 5, 160, 5, r % 2 ? '#2f5fc4' : '#f1ede0');
  for (let x = 2; x < 162; x += 40) px(x, 8, 2, 30, '#59528a');
  px(0, 38, 164, 8, '#8d8797'); px(60, 38, 44, 8, '#2a2547'); text(g, 'KARLI', 82, 40, '#ffffff', 1, 0.5);
});
const mast = surface(16, 76, px => { px(7, 10, 2, 66, '#8d8797'); px(6, 70, 4, 6, '#59528a'); px(0, 0, 16, 10, '#3a3550'); for (let y = 1; y < 9; y += 4) for (let x = 1; x < 15; x += 4) px(x, y, 3, 3, '#fff3c4'); });
const sbahn = surface(124, 24, px => { // Berliner S-Bahn: oben Ocker, unten Rot
  px(2, 1, 120, 9, '#d9a441'); px(2, 10, 120, 10, '#a8323a'); px(0, 5, 2, 15, '#a8323a'); px(122, 5, 2, 15, '#a8323a'); px(2, 0, 120, 1, '#8d8797');
  for (let x = 5; x < 118; x += 10) px(x, 3, 7, 6, (x / 5) % 4 ? '#ffe9a8' : GLASS);
  for (const x of [30, 61, 92]) { px(x, 2, 1, 18, INK); px(x - 5, 3, 4, 15, '#8e2a32'); px(x + 2, 3, 4, 15, '#8e2a32'); }
  for (let x = 8; x < 118; x += 22) px(x, 20, 10, 4, INK);
});
const sStation = surface(72, 40, (px, g) => {
  px(0, 12, 72, 28, '#c9b89a'); px(0, 10, 72, 3, '#8d8797'); px(60, 12, 12, 28, '#b3a183');
  px(2, 0, 12, 12, '#2f8f4f'); text(g, 'S', 8, 4, '#ffffff', 1, 0.5);
  px(16, 1, 54, 10, '#2a2547'); text(g, 'BABELSBERG', 43, 4, '#ffffff', 1, 0.5);
  px(8, 20, 14, 12, GLOW); px(50, 20, 14, 12, GLOW); px(28, 18, 16, 22, INK); px(30, 20, 5, 20, '#ffe9a8'); px(37, 20, 5, 20, '#ffe9a8');
});
const jagdschloss = surface(68, 82, px => { // holländisches Backsteinhaus mit Glockengiebel
  const b = '#b8473f', j = '#9c3839', w = '#fbf0dc';
  for (let i = 0; i < 16; i++) px(i, 44 - i, 68 - i * 2, 1, i % 4 ? '#7d3a4a' : '#69303f');
  [[30, 8], [26, 16], [26, 16], [22, 24], [20, 28], [20, 28], [17, 34], [17, 34]].forEach(([x, ww], i) => { px(x - 1, 10 + i * 4, ww + 2, 4, w); px(x + 1, 11 + i * 4, ww - 2, 4, b); });
  px(31, 24, 6, 9, w); px(32, 25, 4, 7, GLASS); px(32, 15, 4, 4, '#ffd257');
  px(1, 44, 66, 38, b); px(0, 43, 68, 2, w);
  for (let y = 46; y < 82; y += 4) for (let x = ((y / 4) % 2) * 4 + 2; x < 66; x += 8) px(x, y, 4, 1, j);
  for (const x of [6, 18, 43, 55]) { px(x - 1, 51, 9, 20, w); px(x, 52, 7, 18, x % 4 ? GLASS : GLOW); px(x + 3, 52, 1, 18, w); px(x, 60, 7, 1, w); }
  px(28, 54, 12, 28, w); px(30, 57, 8, 25, '#2f6b57'); px(30, 54, 8, 3, GLOW);
});
const kepler = surface(26, 40, px => { // Wandbild mit Sonne und Ellipsenbahn. Ein eigenes Denkmal ist nicht belegt.
  px(3, 26, 2, 14, '#8d8797'); px(21, 26, 2, 14, '#8d8797'); px(0, 2, 26, 26, INK); px(1, 3, 24, 24, '#1d2c5e');
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; px(Math.round(12 + Math.cos(a) * 10), Math.round(15 + Math.sin(a) * 6), 1, 1, '#9fe8ff'); }
  px(8, 13, 4, 4, '#ffd257'); px(9, 12, 2, 6, '#ffd257'); px(7, 14, 6, 2, '#ffd257'); px(21, 13, 3, 3, '#e08a3a'); px(4, 5, 1, 1, '#ffffff'); px(19, 6, 1, 1, '#ffffff'); px(15, 23, 1, 1, '#ffffff');
});
const stall = v => surface(30, 26, px => {
  for (let x = 0; x < 30; x += 6) { px(x, 2, 3, 7, ['#d8473f', '#3f8fd8'][v]); px(x + 3, 2, 3, 7, '#f8f4e6'); }
  px(0, 0, 30, 2, INK); px(1, 9, 2, 17, '#5a3c4a'); px(27, 9, 2, 17, '#5a3c4a'); px(2, 16, 26, 8, '#a9752f'); px(2, 16, 26, 2, '#c99a5a');
  for (const [x, c] of [[4, '#d8473f'], [10, '#e08a3a'], [16, '#3fae7a'], [22, '#d8c23f']]) px(x, 12, 4, 4, c);
});
const stalls = [0, 1].map(stall);
const swing = surface(26, 24, px => { px(1, 2, 2, 22, '#d8473f'); px(23, 2, 2, 22, '#d8473f'); px(0, 0, 26, 3, '#d8473f'); px(8, 3, 1, 13, INK); px(16, 3, 1, 13, INK); px(7, 16, 11, 2, '#ffd257'); });
const goal = surface(22, 16, px => { px(0, 0, 22, 2, '#f8f4e6'); px(0, 0, 2, 16, '#f8f4e6'); px(20, 0, 2, 16, '#f8f4e6'); for (let x = 4; x < 20; x += 4) px(x, 2, 1, 12, 'rgba(248,244,230,.5)'); });
const beaver = sprite(['...oooo....', '..okoooo...', '.wooooooo..', '..ooooooomm', '..oo..oommm']);
const milanPole = surface(11, 36, px => { px(5, 12, 2, 24, '#8d8797'); px(2, 11, 8, 2, '#8d8797'); px(3, 4, 6, 6, '#8a5a3a'); px(1, 6, 9, 2, '#a9752f'); px(7, 2, 3, 3, '#cfc4ad'); px(10, 3, 1, 1, '#ffd257'); px(2, 9, 2, 3, '#8a5a3a'); px(5, 9, 2, 2, '#8a5a3a'); });
const signPost = surface(22, 26, px => { px(10, 6, 2, 20, '#8d8797'); px(0, 0, 22, 8, '#27408b'); px(1, 1, 20, 6, '#f8f4e6'); px(3, 3, 16, 2, '#27408b'); });
const radio = sprite(['....k', '....k', '.kkkk', 'kqqqk', 'klllk', 'kqqqk', 'kqkqk', '.kkk.']);
const switchBox = sprite(['.qqqqq.', 'qqqgqqq', 'qqggqqq', 'qqqggqq', 'qqqgqqq', '.qqqqq.', '...k...', '...k...']);
const coin = sprite(['.kkkk.', 'kggggk', 'kgkkgk', 'kgkkgk', 'kggggk', '.kkkk.']);
const scooterFront = sprite(['.kkk.', '..q..', '..q..', '.lll.', '.lll.', '.kkk.']);


// Drewitz und Waldstadt
const regio = surface(124, 24, px => { // roter Regionalzug
  px(2, 1, 120, 19, '#c8323a'); px(0, 6, 2, 14, '#c8323a'); px(122, 6, 2, 14, '#c8323a'); px(2, 0, 120, 1, '#8d8797'); px(2, 12, 120, 2, '#f8f4e6');
  for (let x = 6; x < 116; x += 12) px(x, 4, 8, 6, (x / 6) % 3 ? '#ffe9a8' : GLASS);
  for (const x of [34, 88]) { px(x - 4, 3, 8, 16, '#8e2a32'); px(x, 3, 1, 16, INK); }
  for (let x = 8; x < 118; x += 22) px(x, 20, 10, 4, INK);
});
const rehbruecke = surface(84, 40, (px, g) => { // Bahnhof Potsdam-Rehbrücke
  px(0, 12, 84, 28, '#c9a58a'); px(0, 10, 84, 3, '#8d8797'); px(72, 12, 12, 28, '#b08f76');
  px(14, 0, 56, 11, '#2a2547'); text(g, 'REHBRÜCKE', 42, 4, '#ffffff', 1, 0.5);
  px(8, 20, 14, 12, GLOW); px(62, 20, 14, 12, GLOW); px(34, 18, 16, 22, INK); px(36, 20, 5, 20, '#ffe9a8'); px(43, 20, 5, 20, '#ffe9a8');
});
const gipfel = surface(16, 28, px => { px(7, 2, 2, 22, '#a9752f'); px(2, 7, 12, 2, '#a9752f'); px(8, 2, 1, 22, '#8a5a3a'); px(1, 22, 14, 6, '#8d8797'); px(3, 20, 6, 3, '#a9a3b3'); px(9, 23, 5, 2, '#a9a3b3'); });
// Polizei: weiße Mütze, dunkelblaue Uniform, gelber Reflexstreifen
const COP_LEGS = [['..nnnnnn..', '..nn..nn..', '..kk..kk..'], ['..nnnnnn..', '..nn..nn..', '..kk......'], ['..nnnnnn..', '..nn..nn..', '......kk..']];
const cop = {
  front: poses(['..wwwwww..', '.wwwwwwww.', '.kkkkkkkk.', '..ssssss..', '..skssks..', '..ssssss..', '.dddggddd.', 'ddddggdddd', 'dsddggddsd', '..dddddd..'], COP_LEGS),
  back: poses(['..wwwwww..', '.wwwwwwww.', '.wwwwwwww.', '..kkkkkk..', '..ssssss..', '.dddddddd.', 'dddddddddd', 'dggggggggd', 'dsddddddsd', '..dddddd..'], COP_LEGS),
};
Object.assign(LITTER, {
  popcorn: sprite(['.wcw.', 'wcwcw', 'rwrwr', 'rwrwr', '.rwr.']),
  cart: sprite(['k.......', 'kqqqqqqq', '.qlqlqlq', '.qqqqqq.', '..qqqq..', '.k....k.']),
  sofa: sprite(['.vvvvvvvvvv.', 'vvvvvvvvvvvv', 'vmmmmmmmmmmv', 'vmmmmmmmmmmv', 'k..........k']),
  spray: sprite(['.qq.', '.kk.', 'vvvv', 'vwwv', 'vvvv', 'vvvv']),
});
// Graffiti: drei bunte Schriftzüge für Hauswände
const TAGS = [['#ff5fa2', '#ffe14d'], ['#4de1ff', '#ff5fa2'], ['#9dff4d', '#4de1ff']].map(([main, second], v) => surface(14, 10, px => {
  for (let x = 0; x < 14; x++) {
    const y = 4 + Math.round(Math.sin(x * (0.9 + v * 0.35) + v * 2) * 2.4);
    px(x, y - 1, 1, 3, INK); px(x, y, 1, 2, main); if (x % 3 === v) px(x, Math.max(0, y - 2), 1, 1, second);
  }
  px(1, 9, 12, 1, second); px(2 + v * 4, 7, 2, 2, second);
}));

// ---------- Fassung 2: Papierkörbe, Helfende, Clubwagen, freie Wand ----------
const BIN_PAL = { a: '#e08a3a', e: '#a85a1c' };
const binImg = [ // leer, halb voll, quillt über: die Form ändert sich, nicht nur die Farbe
  sprite(['........', '........', 'kkkkkkkk', '.aeaaea.', '.aeaaea.', '.aeaaea.', '.aaaaaa.', '..kkkk..'], BIN_PAL),
  sprite(['........', '..wc.w..', 'kkkkkkkk', '.aeaaea.', '.aeaaea.', '.aeaaea.', '.aaaaaa.', '..kkkk..'], BIN_PAL),
  sprite(['.w.cw.w.', 'wwcwwcww', 'kkkkkkkk', '.aeaaea.', '.aeaaea.', '.aeaaea.', '.aaaaaa.', 'w.kkkk.c'], BIN_PAL),
];
Object.assign(LITTER, { paper: sprite(['wwww.', 'wqqww', 'wwwww', '.wqqw']) });
const bucket = sprite(['q...q', 'lllll', 'lllll', '.lll.']);
const bookIcon = sprite(['gg.gg', 'gwgwg', 'gwgwg', 'gwgwg', 'ggggg']);
// Streetwork (Mütze, Umhängetasche) und Nachbarschaft (Schürze): gleiche Figur wie alle, erkennbar an der Form
const person = (col, hat, bag) => {
  const pal = { h: col, i: shade(col, 0.68), s: '#c99a7a', t: hat, u: bag };
  return {
    front: poses(['..tttttt..', '.tttttttt.', '.hhiiiihh.', '.hiksskih.', '.hisssshh.', '..hiiiih..', '.hhhhhhuh.', 'hhhhiiuhhh', 'hihhiuuhih', 's.hiiuuh.s'], KID_LEGS, pal),
    back: poses(['..tttttt..', '.tttttttt.', '.hhhhhhhh.', '.hhhhhhhh.', '.hhhhhhhh.', '..iiiiii..', '.huhhhhhh.', 'hhhuhhhhhh', 'hihuuhhhih', 's.huuiih.s'], KID_LEGS, pal),
  };
};
const worker = person('#2fb5a0', '#ffd257', '#f8f4e6'), neighbour = person('#8fb07a', '#e9dfc4', '#e9dfc4');
const clubImg = surface(58, 38, (px, g) => { // Clubwagen: Licht an, Tür offen
  px(0, 8, 58, 26, INK); px(1, 9, 56, 24, '#6b4f8f'); px(1, 9, 56, 3, '#8a6bb0'); px(0, 5, 58, 4, '#3a3550');
  for (const x of [5, 19, 44]) { px(x, 14, 10, 9, INK); px(x + 1, 15, 8, 7, GLOW); }
  px(32, 14, 9, 19, INK); px(33, 15, 7, 18, '#ffe9a8'); px(6, 34, 6, 4, INK); px(46, 34, 6, 4, INK);
  text(g, 'CLUB', 29, 0, '#ffd257', 1, 0.5);
});
const wallImg = surface(46, 34, px => { // freie Wand: heller Putz mit Rahmen, darauf bleiben die Bilder
  px(2, 24, 3, 10, '#8d8797'); px(41, 24, 3, 10, '#8d8797'); px(0, 0, 46, 26, INK); px(1, 1, 44, 24, '#ecdcbc'); px(1, 1, 44, 1, '#9dff4d'); px(1, 24, 44, 1, '#9dff4d'); px(1, 1, 1, 24, '#9dff4d'); px(44, 1, 1, 24, '#9dff4d');
});
