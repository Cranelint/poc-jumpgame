'use strict';
/* Potsdam bei Nacht, Teil 2 von 3: die sechs Karten. Maße in Kacheln zu 16 px, Norden ist oben.
   Jede Karte: Gebiete, Wege, Gebäude, Treffpunkte der Gruppen (spots), Entdeckungen (finds) und Flutlicht (lights). */
const T = 16, CELL = 8;
const inside = (list, x, y) => list.some(([a, b, c, d]) => x >= a && x < c && y >= b && y < d);

function newMap(cols, rows) {
  const m = { cols, rows, w: cols * T, h: rows * T, gw: cols * 2, gh: rows * 2, solid: new Uint8Array(cols * rows * 4),
    scenery: [], lamps: [], glows: [], areas: [], spots: [], types: [], finds: [], lights: [], start: [1, 1], maxGangs: 7,
    roads: [], plaza: [], paths: [], lot: [], sand: [], water: [], bridges: [], rail: [], tunnels: [] };
  const fill = v => (x, y, w, h) => {
    for (let j = Math.max(0, Math.round(y / CELL)); j < Math.min(m.gh, Math.round((y + h) / CELL)); j++)
      for (let i = Math.max(0, Math.round(x / CELL)); i < Math.min(m.gw, Math.round((x + w) / CELL)); i++) m.solid[j * m.gw + i] = v;
  };
  m.block = fill(1); m.flood = fill(2); m.open = fill(0); // 1 Mauer, 2 Wasser: sperrt das Laufen, aber nicht das Licht
  const at = (x, y) => x < 0 || y < 0 || x >= m.w || y >= m.h ? 1 : m.solid[Math.floor(y / CELL) * m.gw + Math.floor(x / CELL)];
  m.solidAt = (x, y) => at(x, y) !== 0; m.wallAt = (x, y) => at(x, y) === 1;
  // Gebäude: Bild, Spalte, Bodenzeile, begehbarer Streifen hinter dem Dach in px
  m.put = (img, x, row, behind = 14) => { m.scenery.push([img, Math.round(x * T), Math.round(row * T), false]); m.block(x * T, row * T - img.height + behind, img.width, img.height - behind); };
  m.deco = (img, x, row, fade = false) => m.scenery.push([img, Math.round(x * T), Math.round(row * T), fade]);
  return m;
}

// Wasser und Bahndamm sperren, Brücken und Unterführungen öffnen, Kartenrand schließen
function seal(m) {
  for (const [a, b, c, d] of m.water) m.flood(a * T, b * T, (c - a) * T, (d - b) * T);
  for (const [a, b, c, d] of m.rail) m.block(a * T, b * T, (c - a) * T, (d - b) * T);
  for (const [a, b, c, d] of [...m.bridges, ...m.tunnels]) m.open(a * T, b * T, (c - a) * T, (d - b) * T);
  m.block(0, 0, m.w, 24); m.block(0, 0, 16, m.h); m.block(m.w - 16, 0, 16, m.h); m.block(0, m.h - 8, m.w, 8);
}

// Bäume: am Rand und im Wald dicht, in Parks locker. Wege, Reviere und Entdeckungen bleiben frei.
function plant(m, { parks = [], forest = [], clear = [], density = 0.5, edge = (x, y) => x < 2 || x > m.cols - 4 || y < 4 }) {
  const dry = [...m.roads, ...m.paths, ...m.plaza, ...m.lot, ...m.sand, ...clear,
    ...m.water.map(([a, b, c, d]) => [a - 0.6, b - 0.5, c + 0.6, d + 1]), ...m.rail.map(([a, b, c, d]) => [a, b - 0.4, c, d + 1.2])];
  const keep = [...m.spots, ...m.finds.map(f => [f.x, f.y]), ...m.lights.map(l => [l.x, l.y]), m.start];
  for (let y = 3; y < m.rows; y += 2.5) for (let x = 0; x < m.cols; x += 2.5) {
    const rim = edge(x, y), X = (x + noise(x, y) * 1.2) * T + 8, Y = (y + noise(y, x) * 1.2) * T;
    if (!(rim || inside(forest, x, y) || (inside(parks, x, y) && noise(x * 3, y * 5) < density)) || inside(dry, X / T, Y / T)) continue;
    if (keep.some(([gx, gy]) => Math.hypot(gx * T - X, gy * T - Y) < 40) || m.lamps.some(([a, b]) => Math.hypot(a - X, b - Y) < 26)) continue;
    if (m.solidAt(X, Y - 2) && !rim) continue;
    m.scenery.push([trees[noise(y, x * 2) < 0.5 ? 0 : 1], Math.round(X - 19), Math.round(Y), true]);
    m.block(X - 4, Y - 8, 8, 8);
  }
}

// Bodenbelag je halber Kachel
const railTile = (px, x, y, row, n) => { // row: halbe Kachel ab Oberkante des Damms
  px(x, y, 8, 8, n < 0.4 ? '#8b8492' : '#7d7686');
  if (row % 3 === 1) { px(x + 1, y, 2, 8, '#5d5266'); px(x + 5, y, 2, 8, '#5d5266'); px(x, y + 1, 8, 1, '#c9c3d2'); px(x, y + 6, 8, 1, '#c9c3d2'); }
};
function paint(m, extra) {
  m.terrain = surface(m.w, m.h, (px, g) => {
    for (let r = 0; r < m.rows * 2; r++) for (let c = 0; c < m.cols * 2; c++) {
      const x = c * 8, y = r * 8, tx = c / 2, ty = r / 2, n = noise(c, r);
      if (inside(m.bridges, tx, ty)) { px(x, y, 8, 8, r % 2 ? '#b9a9a4' : '#ad9c9b'); px(x, y, 8, 1, '#9a8a90'); }
      else if (inside(m.water, tx, ty)) { px(x, y, 8, 8, '#2c5f8f'); if (n < 0.16) px(x, y + 3, 7, 1, '#4b8bb5'); if (!inside(m.water, tx, ty - 0.5)) px(x, y, 8, 4, '#7c6c7c'); }
      else if (inside(m.tunnels, tx, ty)) { px(x, y, 8, 8, '#4f4660'); if (n < 0.3) px(x + 2, y + 3, 3, 1, '#5d5470'); }
      else if (inside(m.rail, tx, ty)) { railTile(px, x, y, r - m.rail.find(([a, b, c2, d]) => tx >= a && tx < c2 && ty >= b && ty < d)[1] * 2, n); if (!inside(m.rail, tx, ty + 0.5)) px(x, y + 5, 8, 3, '#5d5266'); }
      else if (inside(m.plaza, tx, ty)) { px(x, y, 8, 8, '#c9b2a6'); px(x, y, 8, 1, '#b39c98'); px(x, y, 1, 8, '#b39c98'); if (n < 0.2) px(x + 1, y + 1, 7, 7, '#d4c0b0'); }
      else if (inside(m.lot, tx, ty)) { px(x, y, 8, 8, '#5f5870'); if (n < 0.25) px(x + 2, y + 3, 3, 2, '#6b6480'); }
      else if (inside(m.roads, tx, ty)) { px(x, y, 8, 8, '#77647c'); px(x + (r % 2) * 4 - 3, y + 1, 6, 6, n < 0.35 ? '#958098' : '#85708a'); px(x + 5 - (r % 2) * 4, y + 1, 3, 6, '#85708a'); }
      else if (inside(m.sand, tx, ty)) { px(x, y, 8, 8, '#e3cf9c'); if (n < 0.3) px(x + 3, y + 4, 2, 1, '#cdb682'); }
      else if (inside(m.paths, tx, ty)) { px(x, y, 8, 8, '#d9bf94'); if (n < 0.3) px(x + 2, y + 3, 2, 1, '#bf9f78'); }
      else { px(x, y, 8, 8, '#4f8f57'); if (n < 0.3) { px(x + 1, y + 2, 1, 3, '#6fb064'); px(x + 4, y + 4, 1, 3, '#6fb064'); } else if (n > 0.97) px(x + 3, y + 3, 2, 2, '#ffd98a'); }
    }
    for (const [a, b, c, d, dir] of m.bridges) { // Geländer
      if (dir === 'ns') { px(a * T, b * T, 4, (d - b) * T, '#ecdcc8'); px(c * T - 4, b * T, 4, (d - b) * T, '#ecdcc8'); }
      else { px(a * T, b * T, (c - a) * T, 3, '#ecdcc8'); px(a * T, d * T - 3, (c - a) * T, 3, '#ecdcc8'); }
    }
    if (extra) extra(px, g);
  });
}
// Rasenplatz mit Linien, für Stadion und Bolzplatz
const pitch = (px, x0, y0, x1, y1) => {
  const X = x0 * T, Y = y0 * T, w = (x1 - x0) * T, h = (y1 - y0) * T, tall = h > w, L = tall ? h : w, B = tall ? w : h, line = '#e8f2e0';
  const r = (a, b, c, d, col) => tall ? px(X + b, Y + a, d, c, col) : px(X + a, Y + b, c, d, col); // a läuft entlang der langen Seite
  for (let i = 0; i * 16 < L; i++) r(i * 16, 0, Math.min(16, L - i * 16), B, i % 2 ? '#4a8a52' : '#57995c');
  r(0, 0, L, 2, line); r(0, B - 2, L, 2, line); r(0, 0, 2, B, line); r(L - 2, 0, 2, B, line); r(L / 2 - 1, 0, 2, B, line);
  for (const a of [0, L - 14]) { r(a, B / 2 - 14, 14, 2, line); r(a, B / 2 + 12, 14, 2, line); r(a ? a : 12, B / 2 - 14, 2, 28, line); } // Strafräume
  r(L / 2 - 7, B / 2 - 7, 14, 2, line); r(L / 2 - 7, B / 2 + 5, 14, 2, line); r(L / 2 - 7, B / 2 - 7, 2, 14, line); r(L / 2 + 5, B / 2 - 7, 2, 14, line);
};
function finish(m) {
  for (const [a, b, c, d] of m.tunnels) { // Bahnbrücke über der Unterführung, wird durchsichtig, wenn jemand darunter ist
    const w = (c - a) * T, h = (d - b) * T - 14;
    m.deco(surface(w, h, px => { for (let r = 0; r * 8 < h; r++) for (let i = 0; i * 8 < w; i++) railTile(px, i * 8, r * 8, r, noise(i, r)); px(0, 0, 3, h, '#c9c3d2'); px(w - 3, 0, 3, h, '#c9c3d2'); px(0, h - 3, w, 3, '#4a4458'); }), a, d - 14 / T, true);
  }
  for (const [x, y] of m.lamps) m.scenery.push([lampPost, Math.round(x - 4), Math.round(y), false]);
  for (const l of m.lights) m.scenery.push([switchBox, Math.round(l.x * T - 4), Math.round(l.y * T - 6), false]);
  m.scenery.sort((a, b) => a[2] - b[2]);
  // Alle Zellen, die man vom Start aus zu Fuß erreicht: für Streifen, Funkgeräte und neue Gruppen
  const first = Math.floor((m.start[1] * T - 2) / CELL) * m.gw + Math.floor(m.start[0] * T / CELL);
  m.reach = new Uint8Array(m.gw * m.gh); m.cells = [first]; m.reach[first] = 1;
  for (let h = 0; h < m.cells.length; h++) for (const n of [m.cells[h] - 1, m.cells[h] + 1, m.cells[h] - m.gw, m.cells[h] + m.gw]) if (!m.solid[n] && !m.reach[n]) { m.reach[n] = 1; m.cells.push(n); }
  // Plätze direkt vor einer Hauswand, mindestens zwei Zellen breit: dorthin kommt Graffiti
  m.walls = m.cells.filter(c => c > m.gw * 6 && m.solid[c - m.gw] === 1 && (m.solid[c - m.gw - 1] === 1 || m.solid[c - m.gw + 1] === 1));
  return m;
}
const tiles = list => list.map(([x, y]) => [x * T, y * T]);

const MAPS = {
  stadt: { name: 'INNENSTADT', sub: 'VOM HAUPTBAHNHOF BIS SANSSOUCI', build() {
    const m = newMap(64, 64);
    m.start = [31, 57]; m.maxGangs = 8; m.types = [0, 9, 1, 2, 3, 4, 5];
    m.areas = [['PARK SANSSOUCI', 0, 0, 30, 21], ['HOLLÄNDISCHES VIERTEL', 30, 0, 64, 20], ['BRANDENBURGER STRASSE', 0, 20, 64, 32], ['LUSTGARTEN', 0, 32, 29, 47],
      ['ALTER MARKT', 29, 32, 64, 47], ['LANGE BRÜCKE', 29, 47, 34, 53], ['HAUPTBAHNHOF', 0, 53, 35, 64], ['NUTHEPARK', 35, 53, 64, 64]];
    m.spots = [[18, 18], [46, 10.6], [44, 29.5], [52, 44.5], [9, 40], [49, 58], [10, 30], [53, 19], [22, 36], [41, 33.5], [56, 60], [8, 57], [56, 30], [26, 11]];
    m.lamps = tiles([[28, 55], [34.5, 55], [28.3, 46.6], [35, 45], [44.5, 45.5], [58, 45], [35, 37], [28, 33], [18, 32.2], [8, 32.2],
      [30.5, 27], [40, 32.2], [50, 32.2], [60, 32.2], [34, 20], [46.4, 19], [59, 20], [34, 11], [46.4, 11.5], [59, 11],
      [14, 24], [10, 14.5], [16, 14.5], [24, 17], [18, 40], [40, 56], [56, 57], [10, 62]]);
    m.roads = [[31, 3, 34, 47], [2, 28, 62, 32], [31, 9, 62, 12], [31, 17, 62, 21], [45.5, 3, 48.25, 28], [2, 53, 36, 63]];
    m.plaza = [[34, 32, 62, 46.5]];
    m.paths = [[2, 14, 31, 16], [12, 8, 14, 28], [22.9, 14, 24.6, 28], [2, 38, 31, 40], [14, 32, 16, 47], [34, 55, 62, 56.5], [48, 55, 50, 63]];
    m.water = [[0, 47, 64, 53]]; m.bridges = [[29, 47, 34, 53, 'ns']];
    m.lights = [{ x: 43, y: 45.7, name: 'STRAHLER AM ALTEN MARKT', pools: [[40, 44.3, 62], [47, 44.6, 62], [53.5, 44.3, 62]] }];
    m.finds = [
      { x: 12.4, y: 9.3, name: 'SCHLOSS SANSSOUCI', text: 'DER NAME HEISST: OHNE SORGE' },
      { x: 12.8, y: 20.4, name: 'GROSSE FONTÄNE', text: '1842 TRIEB DAMPF DIE FONTÄNE AN' },
      { x: 23.75, y: 28.9, name: 'BRANDENBURGER TOR', text: 'ÄLTER ALS DAS TOR IN BERLIN' },
      { x: 46.8, y: 14.5, name: 'HOLLÄNDISCHES VIERTEL', text: 'BIS 1742: 134 ROTE BACKSTEINHÄUSER' },
      { x: 40.9, y: 42.9, name: 'NIKOLAIKIRCHE', text: 'INSGESAMT 77 METER HOCH' },
      { x: 51.3, y: 42.9, name: 'ALTES RATHAUS', text: 'OBEN TRÄGT ATLAS DIE WELTKUGEL' },
      { x: 31.5, y: 50, name: 'LANGE BRÜCKE', text: 'UNTER DIR FLIESST DIE HAVEL' },
    ];
    m.put(sanssouci, 5, 8); m.put(fountain, 10.3, 19.5, 44);
    for (let i = 0; i < 9; i++) if (i !== 4) for (const [row, k] of [[9, 0], [17, 1], [27, 2]]) m.put(houses[(i * 2 + k + (i >> 2)) % 3], 34.5 + i * 2.75, row);
    for (let i = 0; i < 4; i++) m.put(houses[(i + 1) % 3], 2 + i * 2.75, 27);
    m.deco(gate, 20, 28); // Tor: nur die Pfeiler sperren, der Bogen ist offen
    m.block(20 * T, 28 * T - 64, 44, 64); m.block(20 * T + 76, 28 * T - 64, 44, 64);
    m.put(nikolai, 37, 42); m.put(obelisk, 46.3, 43.5, 60); m.put(rathaus, 49, 42);
    m.put(station, 14, 60); m.put(tram, 23.8, 60.5, 8);
    seal(m);
    plant(m, { parks: [[2, 9, 30, 21], [2, 33, 29, 46.5], [36, 56, 62, 64]], clear: [[3, 7, 23, 14], [29, 46, 35, 55]], edge: (x, y) => x < 2 || x > 60 || y < 4 });
    paint(m, px => {
      for (let i = 0; i < 6; i++) { // Weinbergterrassen unter dem Schloss
        const y = 8.4 * T + i * 14, w = 236 + i * 6, x = 80 + 118 - w / 2;
        px(x, y, w, 4, '#f0dcb0'); px(x, y + 4, w, 4, '#a98a72'); for (let k = 4; k < w - 6; k += 10) px(x + k, y + 5, 5, 3, '#3d6b5c');
        px(12 * T - 6, y, 44, 8, i % 2 ? '#e4d2ae' : '#d9c39c');
      }
      for (const x of [499, 511]) px(x, 47 * T - 10, 2, 270, '#5a4c66'); // Tramgleise
    });
    m.glows = [[5 * T + 118, 7 * T, 90, 0.3], [37 * T + 62, 41 * T, 60, 0.28], [23.7 * T, 27 * T, 56, 0.3]];
    return finish(m);
  } },

  babelsberg: { name: 'BABELSBERG', sub: 'RUND UM BAHNHOF UND RATHAUS', build() {
    const m = newMap(48, 46);
    m.start = [23.7, 28.2]; m.types = [6, 9, 3, 5, 1, 2, 0];
    m.areas = [['KARL-LIEBKNECHT-STRASSE', 21, 0, 26.5, 24], ['KARLI', 0, 0, 21, 14.5], ['KARL-LIEBKNECHT-STRASSE', 0, 14.5, 21, 24], ['WEBERVIERTEL', 26.5, 0, 48, 24],
      ['BAHNHOF BABELSBERG', 0, 24, 48, 32], ['RATHAUS BABELSBERG', 0, 32, 26.5, 46], ['MEDIENSTADT', 26.5, 32, 48, 46]];
    m.spots = [[11.5, 9.5], [32.4, 18.3], [10, 20], [44, 30.5], [9.4, 39], [36, 41.6], [23.7, 41], [41, 8.8], [5, 30.5]];
    m.roads = [[22, 2, 25.5, 45.5], [2, 29, 46, 32], [2, 19, 22, 21]];
    m.plaza = [[18, 27, 34, 29], [13, 38.6, 22, 41.5], [29, 38.8, 44, 43.5]];
    m.paths = [[18.2, 8.6, 22, 10.1], [25.5, 12, 29.5, 13.5], [29.5, 8, 43, 9.5], [29.5, 17.5, 43, 19], [29.5, 8, 31, 19], [41.5, 8, 43, 19], [39, 19, 40.5, 24], [39, 27, 40.5, 29], [41.4, 32, 42.9, 38.8]];
    m.rail = [[0, 24, 48, 27]]; m.tunnels = [[22, 24, 25.5, 27], [39, 24, 40.5, 27]];
    m.lamps = tiles([[21.6, 5], [26, 10.5], [21.6, 16.5], [26, 22.5], [26, 34.5], [21.6, 43], [6, 32.3], [32, 32.3], [44.5, 32.3], [30.2, 13.5], [42.3, 13.5], [20, 28.8], [12.5, 21.3]]);
    m.lights = [{ x: 19.6, y: 11.2, name: 'FLUTLICHT AM KARLI', pools: [[8, 7.5, 76], [15, 7.5, 76], [8, 11, 76], [15, 11, 76]] }];
    m.finds = [
      { x: 36.2, y: 17.2, name: 'FRIEDRICHSKIRCHE', text: '1753 FÜR BÖHMISCHE SIEDLER GEBAUT' },
      { x: 37.3, y: 8.5, name: 'WEBERHAUS', text: 'FÜNF ACHSEN FÜR ZWEI FAMILIEN' },
      { x: 15, y: 6.5, name: 'KARLI', text: 'DIE FLUTLICHTMASTEN SIND KLAPPBAR' },
      { x: 18.2, y: 39.3, name: 'RATHAUS BABELSBERG', text: 'AB 1899 GEBAUT, 1900 EINGEWEIHT' },
      { x: 29.2, y: 29.2, name: 'S-BAHNHOF BABELSBERG', text: 'DIE S7 FÄHRT VON HIER NACH BERLIN' },
      { x: 36.6, y: 39.6, name: 'FILMSTUDIO', text: 'SEIT 1912 WIRD IN BABELSBERG GEDREHT' },
      { x: 6.9, y: 37.6, name: 'THALIA', text: 'DAS THALIA IST EIN KINO IN BABELSBERG' },
    ];
    m.put(stand, 6.4, 5.4, 30);
    for (const [x, y] of [[4.1, 6.4], [18, 6.4], [4.1, 13.4], [18, 13.4]]) m.put(mast, x, y, 70);
    for (let i = 0; i < 6; i++) m.put(townhouses[(i * 3 + 1) % 4], 3 + i * 2.75, 18.8);
    for (let i = 0; i < 4; i++) m.put(weberhaeuser[i % 3], 27 + i * 4.2, 7.4);
    for (const [i, x] of [27, 31.2, 35.4, 41.6].entries()) m.put(weberhaeuser[(i + 1) % 3], x, 23.4);
    m.put(friedrichskirche, 33.6, 16.6);
    m.put(sStation, 27, 28.7, 22); m.deco(sbahn, 29, 24 + 19 / T);
    m.put(kino, 4, 36.9); m.put(townhouses[2], 10.8, 36.9); m.put(rathausB, 15.2, 38.6);
    m.put(townhouses[0], 26.5, 36.6); m.put(townhouses[3], 29.25, 36.6); m.put(studio, 32.6, 38.8, 20);
    m.put(filmSpot, 30.5, 41.6, 20); m.put(filmCam, 39, 42.2, 18); m.put(filmSpot, 42, 41, 20);
    seal(m);
    plant(m, { parks: [[2, 21.5, 21, 23.6], [31, 9.5, 41.5, 17.5], [2, 41.5, 22, 45.5], [26, 43.5, 46, 45.5], [2, 33, 4, 41]], forest: [[0, 2, 4.4, 16]],
      clear: [[4.4, 5, 19.6, 14.6], [18, 8, 22, 12]], density: 0.45, edge: (x, y) => x < 2 || x > 44.5 });
    paint(m, px => pitch(px, 5, 5.6, 18, 12.6));
    m.glows = [[18.3 * T, 36 * T, 60, 0.28], [36.2 * T, 14 * T, 56, 0.26], [6.9 * T, 35.5 * T, 48, 0.34], [29.2 * T, 27.6 * T, 40, 0.3]];
    return finish(m);
  } },

  stern: { name: 'STERN', sub: 'KEPLERPLATZ, RICHTUNG DREWITZ', build() {
    const m = newMap(48, 44);
    m.start = [23, 25.8]; m.types = [7, 9, 4, 0, 1, 3, 2];
    m.areas = [['PARFORCEHEIDE', 36, 0, 48, 29], ['KEPLERPLATZ', 12, 12, 36, 24], ['NEWTONSTRASSE', 0, 0, 36, 24], ['GALILEISTRASSE', 0, 24, 36, 29], ['STERN-CENTER', 0, 29, 27, 44], ['BAGGERSEE', 27, 29, 48, 44]];
    m.spots = [[23, 17.8], [12, 41.3], [37, 30.5], [43, 26], [21.5, 11.6], [5.5, 25.6], [25.3, 33.6], [43, 8]];
    m.roads = [[2, 24, 37, 27], [9, 3, 11.5, 24], [24, 27, 26.5, 39]];
    m.plaza = [[13, 13, 33, 24]]; m.lot = [[2, 39, 27, 43.2]]; m.sand = [[28.5, 29.5, 46.6, 43]]; m.water = [[30.5, 31.6, 44.5, 41]];
    m.paths = [[33, 18, 46.5, 19.5], [42.2, 3, 43.7, 29.5], [11.5, 9.8, 36.5, 11.2], [26.5, 33, 28.5, 34.5]];
    for (let i = -8; i <= 8; i++) for (const s of [1, -1]) { // schräge Schneisen: zusammen mit den geraden Wegen ein Stern
      const x = 43 + i, y = 18.75 + i * s;
      if (x > 37 && x < 46.6 && y > 3 && y < 29) m.paths.push([x - 0.8, y - 0.8, x + 0.8, y + 0.8]);
    }
    m.lamps = tiles([[13.6, 19], [32.4, 19], [23, 23.5], [5, 27.3], [18, 27.3], [31, 27.3], [18, 11.4], [27, 11.4], [11.8, 6.5], [11.8, 16], [26.8, 31]]);
    m.lights = [{ x: 23, y: 40.4, name: 'FLUTLICHT AM PARKPLATZ', pools: [[7, 41.2, 70], [14, 41.2, 70], [21, 41.2, 60]] }];
    m.finds = [
      { x: 23, y: 21.1, name: 'KEPLER-WANDBILD', text: 'KEPLER: PLANETEN ZIEHEN ELLIPSEN' },
      { x: 43, y: 18.4, name: 'JAGDSCHLOSS STERN', text: '1732 FÜR DEN SOLDATENKÖNIG FERTIG' },
      { x: 43, y: 5, name: 'PARFORCEHEIDE', text: 'DIE JAGDSCHNEISEN BILDEN EINEN STERN' },
      { x: 33, y: 30.6, name: 'BAGGERSEE', text: 'SAND VON HIER LIEGT UNTER DEM SCHLAATZ' },
      { x: 9.1, y: 39.9, name: 'STERN-CENTER', text: 'EINKAUFEN ZWISCHEN STERN UND DREWITZ' },
      { x: 5, y: 12.9, name: 'WOHNGEBIET AM STERN', text: 'GEBAUT VON 1970 BIS 1980' },
    ];
    for (const [i, c] of ['#c9794a', '#6f9bb8', '#7fa870'].entries()) m.put(plattenbau(7, 5, c, i + 2), 12.5 + i * 7.1, 9.4);
    m.put(plattenbau(4, 10, '#b86a5a', 5), 3.2, 12.3); m.put(plattenbau(4, 10, '#5f8fa8', 6), 3.2, 22.7);
    m.put(halle(118, 46, '#d9d4c8', '#d8473f', 'KAUFHALLE'), 14, 15.6); m.put(halle(104, 46, '#c8d0d8', '#27408b', 'BIBLIOTHEK'), 23.5, 15.6);
    m.put(kepler, 22.5, 20.4, 30); m.put(stalls[0], 15, 21.6, 10); m.put(stalls[1], 17.6, 21.6, 10); m.put(stalls[0], 28.4, 21.6, 10);
    m.put(tram, 14.5, 25.6, 8);
    for (const [i, c] of ['#d8a23f', '#7a9ec4', '#c97a6a'].entries()) m.put(plattenbau(7, 5, c, i + 8), 2.8 + i * 7.2, 34.8);
    m.put(mall, 3, 39.2, 16); m.put(jagdschloss, 40.9, 17.6);
    seal(m);
    plant(m, { parks: [[12, 28, 24, 30.2], [27, 27.5, 36, 29.4], [2, 3, 9, 24]], forest: [[36.4, 2, 48, 29.4]], clear: [[39.4, 13, 47, 21.6]], density: 0.4 });
    paint(m, px => {
      for (const y of [24.5, 25.3]) px(2 * T, y * T, 35 * T, 2, '#5a4c66'); // Tramgleise
      for (let x = 3; x < 26.5; x += 1.5) px(x * T, 40.6 * T, 2, 30, '#8d86a0'); // Parkbuchten
    });
    m.glows = [[9.1 * T, 37 * T, 70, 0.3], [43 * T, 15.5 * T, 50, 0.26], [17.7 * T, 14.4 * T, 46, 0.3], [26.7 * T, 14.4 * T, 44, 0.28]];
    return finish(m);
  } },

  schlaatz: { name: 'SCHLAATZ', sub: 'MARKTPLATZ UND NUTHEWIESEN', build() {
    const m = newMap(48, 44);
    m.start = [21, 24.6]; m.types = [4, 9, 3, 0, 5, 1, 7];
    m.areas = [['NUTHEWIESEN', 37, 0, 48, 44], ['MARKTPLATZ', 12, 15, 31, 27], ['MILANHORST', 0, 0, 31, 15], ['ERLENHOF', 0, 15, 12, 27], ['SCHILFHOF', 31, 0, 37, 27], ['BISAMKIEZ', 0, 27, 20, 44], ['BIBERKIEZ', 20, 27, 37, 44]];
    m.spots = [[24.6, 23], [19, 13.3], [8, 41], [27, 41], [45.2, 13], [38.2, 6], [5.4, 20.4], [35.4, 22.6]];
    m.roads = [[2, 27, 37.5, 29.5], [9, 3, 11.5, 27], [31, 3, 33.5, 27]];
    m.plaza = [[13, 16, 29.5, 26]];
    m.water = [[40, 0, 43, 44]]; m.bridges = [[40, 20, 43, 22, 'ew']];
    m.paths = [[37.5, 3, 39, 42.5], [33.5, 20.3, 40, 21.7], [43, 20.3, 46, 21.7], [44.4, 9.5, 45.9, 36], [11.5, 9.8, 31, 11.2], [11.5, 21, 13, 22.5], [29.5, 21, 31, 22.5], [2, 37.4, 37.5, 38.8]];
    m.lamps = tiles([[13.6, 21], [29, 21], [21, 25.7], [6, 29.8], [18, 29.8], [28, 29.8], [11.8, 8], [11.8, 18], [33.8, 13.5], [33.8, 24.5], [38.2, 12], [38.2, 30], [39.6, 20.1], [20, 38.9]]);
    m.lights = [{ x: 44, y: 19.7, name: 'FLUTLICHT AM BOLZPLATZ', pools: [[45.2, 11.6, 54], [45.2, 15, 54]] }];
    m.finds = [
      { x: 21, y: 22, name: 'AM SCHLAATZ', text: 'DER NAME HEISST: VOM SUMPF UMGEBEN' },
      { x: 25.6, y: 19, name: 'BÜRGERHAUS', text: 'ALS JUGENDCLUB ALPHA GEBAUT' },
      { x: 41.5, y: 21, name: 'NUTHE', text: 'SIE MÜNDET IN POTSDAM IN DIE HAVEL' },
      { x: 38.3, y: 33.2, name: 'BIBER', text: 'NACH IHM HEISST DER BIBERKIEZ' },
      { x: 45.1, y: 30.8, name: 'MILAN', text: 'DER MILANHORST HEISST NACH GREIFVÖGELN' },
      { x: 5.4, y: 10.7, name: 'WÜRFELHAUS', text: 'GEBAUT MIT SECHS ETAGEN, OHNE AUFZUG' },
      { x: 12.6, y: 28.3, name: 'STRASSENSCHILD', text: 'DREI BAUABSCHNITTE: HORST, HOF, KIEZ' },
    ];
    m.put(halle(118, 46, '#d9d4c8', '#d8473f', 'KAUFHALLE'), 14, 18.4); m.put(halle(98, 46, '#e0913f', '#27408b', 'BÜRGERHAUS'), 22.6, 18.4);
    m.put(stalls[0], 15, 23.6, 10); m.put(stalls[1], 17.6, 23.6, 10); m.put(signPost, 20.3, 21.3, 20); m.put(signPost, 11.9, 27.7, 20);
    m.put(plattenbau(7, 5, '#e08a3a', 3), 13, 9.2); m.put(plattenbau(7, 5, '#4fa3a0', 4), 21.5, 9.2);
    for (const [i, y] of [10, 19, 26.6].entries()) m.put(plattenbau(4, 6, ['#d8c23f', '#c9794a', '#6f9bb8'][i], i + 11), 3.5, y);
    m.put(plattenbau(4, 6, '#7fa870', 15), 33.7, 10); m.put(plattenbau(4, 6, '#b86a8a', 16), 33.7, 19);
    for (const [i, x] of [2.8, 10.2, 20.5, 27.9].entries()) m.put(plattenbau(7, 5, ['#6f9bb8', '#d8a23f', '#c97a6a', '#7fa870'][i], i + 20), x, 36.2);
    m.put(swing, 18.2, 14.2, 18); m.put(swing, 13.5, 41.8, 18); m.put(swing, 31, 41.8, 18);
    m.deco(goal, 44.5, 11); m.deco(goal, 44.5, 16.4); m.deco(beaver, 39.2, 33.4); m.put(milanPole, 45.3, 30.2, 30);
    seal(m);
    plant(m, { parks: [[12, 11.4, 30.5, 15.2], [2, 39, 37, 43.6], [43.3, 23, 47, 43], [43.3, 2, 47, 9], [34, 23.5, 37.4, 26.8], [2, 30, 9, 31.5]], clear: [[43.3, 9.4, 47, 17]], density: 0.42 });
    paint(m, px => pitch(px, 43.6, 10, 46.8, 16.4));
    m.glows = [[17.7 * T, 17.2 * T, 46, 0.3], [25.6 * T, 17.2 * T, 46, 0.3]];
    return finish(m);
  } },
  drewitz: { name: 'DREWITZ', sub: 'GARTENSTADT UND KONRAD-WOLF-PARK', build() {
    const m = newMap(48, 44);
    m.start = [24, 25]; m.types = [2, 9, 7, 3, 4, 1, 0];
    m.areas = [['ERNST-BUSCH-PLATZ', 39, 26.5, 48, 36.5], ['GRÜNES KREUZ', 11.5, 18.6, 36.5, 22], ['KONRAD-WOLF-PARK', 19, 0, 29, 36.5], ['STADTTEILSCHULE', 29, 12.5, 36.5, 18.6], ['TRAMHALTESTELLE', 0, 36.5, 48, 44], ['GARTENSTADT DREWITZ', 0, 0, 48, 36.5]];
    m.spots = [[24, 8.5], [24, 31.5], [15.5, 20.2], [32.5, 20.2], [42.8, 33.6], [5.5, 38], [20, 38], [33, 38], [24, 16], [6.5, 20]];
    m.roads = [[9, 3, 11.5, 39.5], [36.5, 3, 39, 39.5], [2, 36.5, 46, 39.5]];
    m.plaza = [[39, 30.4, 46.6, 36.5]];
    m.paths = [[23.25, 3.5, 24.75, 36.5], [11.5, 19.5, 36.5, 21], [11.5, 11, 23.25, 12.2], [24.75, 11, 36.5, 12.2], [11.5, 28.6, 23.25, 29.8], [24.75, 28.6, 36.5, 29.8]];
    m.lamps = tiles([[22.9, 7], [25.1, 14.5], [22.9, 21.4], [25.1, 27.5], [22.9, 34], [11.8, 8], [11.8, 24.5], [11.8, 33], [36.2, 8], [36.2, 24.5], [36.2, 33], [6, 39.8], [18, 39.8], [30, 39.8], [42, 36.3], [16, 21.4], [32, 21.4]]);
    m.lights = [{ x: 22.4, y: 25.8, name: 'STRAHLER IM KONRAD-WOLF-PARK', pools: [[24, 23, 64], [24, 27, 64], [24, 31, 64]] }];
    m.finds = [
      { x: 24, y: 13.4, name: 'KONRAD-WOLF-PARK', text: 'FRÜHER LIEF HIER EINE HAUPTSTRASSE' },
      { x: 18.4, y: 20.3, name: 'GRÜNES KREUZ', text: 'ZWEI GRÜNE ACHSEN KREUZEN SICH IM PARK' },
      { x: 32.2, y: 18.3, name: 'OSKAR', text: 'BEGEGNUNGSZENTRUM IN DER STADTTEILSCHULE' },
      { x: 43, y: 31.2, name: 'HAVEL-NUTHE-CENTER', text: 'EINKAUFEN AM ERNST-BUSCH-PLATZ' },
      { x: 24, y: 34.6, name: 'KONRAD WOLF', text: 'DER REGISSEUR DREHTE SOLO SUNNY' },
      { x: 12.5, y: 30.3, name: 'FILMSTRASSEN', text: 'VIELE STRASSEN HEISSEN NACH FILMLEUTEN' },
      { x: 5.2, y: 19.3, name: 'GARTENSTADT DREWITZ', text: 'EINES DER LETZTEN NEUBAUGEBIETE DER DDR' },
      { x: 24, y: 5.6, name: 'ROSENBEETE', text: 'IM SOMMER 2019 BLÜHTEN HIER ROSA ROSEN' },
    ];
    const cols = ['#c9794a', '#6f9bb8', '#7fa870', '#d8a23f', '#c97a6a', '#4fa3a0', '#b86a8a', '#d8c23f'];
    for (const [i, row] of [10, 17.5, 28, 35].entries()) m.put(plattenbau(7, 5, cols[i], i + 30), 12.6, row);
    for (const [i, row] of [10, 28, 35].entries()) m.put(plattenbau(7, 5, cols[i + 4], i + 40), 29.1, row);
    m.put(halle(104, 46, '#e8d9a0', '#2f7d5c', 'OSKAR'), 29, 17.5); // Begegnungszentrum in der Stadtteilschule
    for (const [i, row] of [10, 18, 26.5, 35].entries()) m.put(plattenbau(4, 6, cols[(i + 2) % 8], i + 50), 3.6, row);
    for (const [i, row] of [10, 17.5, 25].entries()) m.put(plattenbau(4, 6, cols[(i + 5) % 8], i + 60), 40.8, row);
    m.put(halle(118, 50, '#d6d1dc', '#d8473f', 'HAVEL-NUTHE-CENTER'), 39.4, 30.4);
    m.put(stalls[0], 40, 35, 10); m.put(stalls[1], 44.2, 35, 10); m.put(tram, 13, 38.3, 8);
    m.put(swing, 20.6, 16.6, 18); m.put(swing, 26, 27.4, 18); m.put(filmCam, 25.2, 34.2, 18); m.put(signPost, 11.9, 29.7, 20);
    seal(m);
    plant(m, { parks: [[19, 3, 29, 36.3], [2, 39.6, 46, 43.6], [12, 21, 19, 23.6], [29, 21, 36.4, 23.6], [39, 3, 40.6, 26]], density: 0.3 });
    paint(m, px => {
      for (const y of [37.3, 38.1]) px(2 * T, y * T, 44 * T, 2, '#5a4c66'); // Tramgleise
      for (let y = 4.5; y < 36; y += 1.5) if (Math.abs(y - 20.25) > 1.5) for (const x of [22.5, 25]) { // Rosenbeete am Weg
        px(x * T, y * T, 7, 5, '#3f7a4a'); px(x * T + 1, y * T, 2, 2, '#ff9ec4'); px(x * T + 4, y * T + 2, 2, 2, '#ff7fb0');
      }
    });
    m.glows = [[32.2 * T, 16.4 * T, 46, 0.3], [43 * T, 29 * T, 52, 0.3]];
    return finish(m);
  } },

  waldstadt: { name: 'WALDSTADT', sub: 'ZWISCHEN KIEFERN UND BAHNHOF REHBRÜCKE', build() {
    const m = newMap(48, 44);
    m.start = [25.2, 27]; m.types = [4, 9, 3, 0, 1, 5, 2];
    m.areas = [['MOOSFENN', 3, 20, 13, 28], ['RAVENSBERGE', 0, 0, 14.5, 29.5], ['WALDSTADT-CENTER', 26.5, 13, 35.5, 24.2], ['BAHNHOF REHBRÜCKE', 33, 33, 48, 44], ['HEINRICH-MANN-ALLEE', 0, 29.5, 48, 33], ['AM BAHNDAMM', 0, 33, 33, 44], ['WALDSTADT', 14.5, 0, 48, 29.5]];
    m.spots = [[7.6, 10], [7.6, 17.5], [11.8, 26.2], [19, 12.2], [19, 21.9], [35, 12], [31, 21], [40, 35], [12, 31.5], [20, 36], [44.4, 21]];
    m.roads = [[2, 30, 46, 33], [24, 3, 26.5, 30]];
    m.plaza = [[27, 17, 35.5, 24], [34, 33, 46, 39]];
    m.rail = [[0, 39, 48, 42]]; m.water = [[5, 22, 9.5, 25.5]];
    m.paths = [[3, 13.6, 24, 14.8], [7, 5, 8.2, 22], [9.5, 23.2, 14.5, 24.4], [13.3, 14.8, 14.5, 30], [14.5, 21.4, 24, 22.6], [26.5, 9.6, 46, 10.8], [35.5, 20, 46, 21.2]];
    m.lamps = tiles([[23.6, 7], [26.9, 13], [23.6, 22], [26.9, 28.8], [8, 33.3], [18, 33.3], [33, 33.3], [45, 33.3], [28, 24.4], [34.6, 24.4], [14.8, 14.4], [45, 38.6]]);
    m.lights = [{ x: 36, y: 36.6, name: 'FLUTLICHT AM BAHNHOF', pools: [[36.5, 35.4, 60], [41, 35.4, 60], [44.6, 36, 50]] }];
    m.finds = [
      { x: 21, y: 11, name: 'WALDSTADT', text: 'DIE HÄUSER STEHEN ZWISCHEN KIEFERN' },
      { x: 31.3, y: 17.8, name: 'WALDSTADT-CENTER', text: 'LÄDEN UND GASTRONOMIE AM MOOSFENN' },
      { x: 10.4, y: 23.8, name: 'MOOSFENN', text: 'EIN MOOR, SEIT 1937 UNTER NATURSCHUTZ' },
      { x: 7.6, y: 7.3, name: 'KLEINER RAVENSBERG', text: 'MIT 114 METERN DER GIPFEL VON POTSDAM' },
      { x: 40.6, y: 38.3, name: 'BAHNHOF REHBRÜCKE', text: 'HIER HÄLT DER RE7 NACH BERLIN' },
      { x: 29.6, y: 33.5, name: 'STRASSENBAHN', text: 'ENDSTATION AM BAHNHOF REHBRÜCKE' },
      { x: 13.9, y: 18, name: 'RAVENSBERGE', text: 'DER WALD GRENZT DIREKT AN DIE WALDSTADT' },
    ];
    const cols = ['#7fa870', '#c9794a', '#6f9bb8', '#d8a23f', '#4fa3a0', '#c97a6a', '#b86a8a'];
    for (const [i, row] of [10, 20, 28].entries()) m.put(plattenbau(7, 5, cols[i], i + 70), 15.6, row);
    m.put(plattenbau(7, 5, cols[3], 73), 27.4, 9); m.put(plattenbau(7, 5, cols[4], 74), 36, 9);
    m.put(halle(118, 50, '#d9d4c8', '#2f7d5c', 'WALDSTADT-CENTER'), 27.6, 17);
    m.put(plattenbau(7, 5, cols[5], 75), 27.4, 28.6); m.put(plattenbau(7, 5, cols[6], 76), 34.6, 28.6);
    m.put(plattenbau(4, 6, cols[0], 77), 42.2, 18.5); m.put(plattenbau(4, 6, cols[2], 78), 42.2, 28.4);
    m.put(stalls[1], 28, 22.6, 10); m.put(stalls[0], 32.6, 22.6, 10); m.put(tram, 27, 32, 8);
    m.put(rehbruecke, 38, 37.6, 22); m.deco(regio, 28.5, 39 + 19 / T); m.put(gipfel, 7.1, 6.7, 22);
    seal(m);
    plant(m, { parks: [[14.5, 3, 46, 29.6], [2, 33.2, 34, 38.6]], forest: [[0, 2, 14.5, 29.6]], clear: [[3.6, 20.6, 11.4, 27], [5.8, 4.6, 9.6, 8.6], [27, 13, 35.6, 24.2]], density: 0.5 });
    paint(m, px => {
      for (const y of [30.7, 31.5]) px(2 * T, y * T, 44 * T, 2, '#5a4c66'); // Tramgleise
      for (let y = 22; y < 25.5; y += 0.5) for (let x = 5; x < 9.5; x += 0.5) { // Moor: Moos und Wollgras auf dem Wasser
        const n = noise(x * 9, y * 7);
        if (n < 0.55) px(x * T, y * T, 8, 8, n < 0.25 ? '#4a6b4a' : '#3f5f58');
        if (n > 0.9) px(x * T + 2, y * T + 3, 3, 2, '#d9e08a');
      }
    });
    m.glows = [[31.3 * T, 15.4 * T, 50, 0.3], [40.6 * T, 36.2 * T, 44, 0.3]];
    return finish(m);
  } },
};
const MAP_IDS = Object.keys(MAPS);
const BUILT = {};
let M = null; // die Karte, auf der gerade gespielt wird
const mapOf = id => BUILT[id] || (BUILT[id] = Object.assign(MAPS[id].build(), { id, name: MAPS[id].name })); // wird erst beim ersten Zugriff gebaut
const useMap = id => (M = mapOf(id));
