#!/usr/bin/env bash
# Legt in dist/ genau die Dateien ab, die ausgeliefert werden. Tests, Backend und Werkzeuge bleiben im Repository.
set -euo pipefail
cd "$(dirname "$0")"

FILES=(index.html quellen.html ueber.html spiel.css seiten.css art.js maps.js facts.js game.js sw.js
  manifest.webmanifest favicon.svg icon.png icon-192.png icon-512.png icon-maskable.png _headers)

[[ ! -e dist ]] || { echo "dist/ existiert. Alte Ausgabe zuerst verschieben."; exit 1; }
mkdir dist
for f in "${FILES[@]}"; do cp "$f" "dist/$f"; done
# Die Fehlerseite verweist mit festen Pfaden auf den Stamm der Domain. Unter 404.html liegt sie deshalb nur in dist/,
# damit GitHub Pages sie unter /poc-jumpgame/ nicht als Fehlerseite ausliefert.
cp nicht-gefunden.html dist/404.html

# Was der Service Worker offline bereithält und was die Seiten laden, muss auch ausgeliefert werden.
node - <<'JS'
const fs = require('fs');
const offline = fs.readFileSync('sw.js', 'utf8').match(/const FILES = \[(.*?)\]/s)[1].match(/'[^']+'/g).map(s => s.slice(1, -1)).filter(f => f !== './');
const linked = ['index.html', 'quellen.html', 'ueber.html', 'nicht-gefunden.html'].flatMap(page =>
  [...fs.readFileSync(page, 'utf8').matchAll(/(?:src|href)="([^":#]+?)(?:\?[^"]*)?"/g)].map(m => m[1].replace(/^\//, '')).filter(f => f && f !== './'));
const missing = [...new Set([...offline, ...linked])].filter(f => !fs.existsSync('dist/' + f));
if (missing.length) { console.error('Fehlt in dist/: ' + missing.join(', ')); process.exit(1); }
JS
echo "$(find dist -type f | wc -l | tr -d ' ') Dateien in dist/"
