#!/usr/bin/env bash
# Manuelle Veröffentlichung von potsdam-bei-nacht.app. Ablauf und Freigabe siehe HOSTING.md.
# Kein Schlüssel im Repository: Anmeldung lokal mit `npx wrangler login`.
set -euo pipefail
export WRANGLER_SEND_METRICS=false
cd "$(dirname "$0")"

[[ "$(git branch --show-current)" == "main" ]] || { echo "Nur vom Branch main veröffentlichen."; exit 1; }
[[ -z "$(git status --porcelain)" ]] || { echo "Arbeitsstand nicht sauber."; exit 1; }
git fetch --quiet origin main
[[ "$(git rev-parse HEAD)" == "$(git rev-parse origin/main)" ]] || { echo "Lokaler Stand weicht von origin/main ab."; exit 1; }
[[ ! -e dist ]] || { echo "dist/ existiert. Alte Ausgabe zuerst verschieben."; exit 1; }

npm ci --no-audit --no-fund
gitleaks dir --redact .
node tests/bot.js
node tests/smoke.js
./bauen.sh
npx wrangler deploy --dry-run

echo
echo "Commit $(git rev-parse --short HEAD)"
find dist -type f | sort
read -r -p "Diesen Stand jetzt öffentlich auf potsdam-bei-nacht.app ausliefern? Zum Bestätigen 'veröffentlichen' eingeben: " answer
[[ "$answer" == "veröffentlichen" ]] || { echo "Abgebrochen. Nichts ausgeliefert."; exit 1; }

npx wrangler deploy --message "spiel $(git rev-parse --short HEAD)"
echo "Ausgeliefert. Jetzt die Live-Prüfung aus HOSTING.md ausführen."
