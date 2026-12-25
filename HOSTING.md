# Hosting und Umzug von Potsdam bei Nacht

Stand 25.12.2026. Das Spiel läuft unter `potsdam-bei-nacht.app` über Cloudflare Workers Static Assets, der Code liegt im privaten Repository `Birkenbyte/app-potsdam-bei-nacht`. Der erste Livegang war am 25.12.2026 mit Commit `3ac6bcd`. Die frühere Fassung unter `cranelint.github.io/poc-jumpgame/` aus `Cranelint/poc-jumpgame` steht noch, siehe „Alte Adresse“. Die Grundlinie steht in `HOSTING.md` im Repository `Birkenbyte/website`. Hier steht nur, was beim Spiel anders ist. Die Schritte mit Cloudflare-Konto führt Max selbst aus. Dieses Repository enthält keine Schlüssel und kein automatisches Deployment.

## Was ausgeliefert wird

`./bauen.sh` legt genau 18 Dateien in `dist/`: die Spielseite, Quellen- und Projektseite, die Fehlerseite (`nicht-gefunden.html` wird zu `404.html`), Stile, Skripte, Service Worker, Manifest, Symbole und `_headers`. Tests, `backend/`, Werkzeuge und diese Anleitung bleiben im Repository. Das Skript bricht ab, wenn eine Datei fehlt, die eine Seite lädt oder die der Service Worker offline bereithält.

## Kopfzeilen

`_headers` übernimmt die Grundlinie der Website. Die Content-Security-Policy öffnet zusätzlich nur, was das Spiel braucht:

| Richtlinie | Wert | Wofür |
| --- | --- | --- |
| `script-src`, `style-src`, `img-src` | `'self'` | Skripte, Stile und Symbole aus eigenen Dateien |
| `connect-src` | `'self'` und das Supabase-Projekt der Bestenliste | Offline-Kopie und Bestenliste |
| `manifest-src`, `worker-src` | `'self'` | Installation als App, Service Worker |

Daraus folgt für jede Änderung: keine Stile oder Skripte direkt im HTML und keine `style`-Attribute. Neue Stile kommen in `spiel.css` oder `seiten.css`. Der Testserver in `tests/server.js` sendet dieselben Kopfzeilen, deshalb scheitert `node tests/smoke.js`, sobald die Richtlinie etwas sperrt.

Cloudflare leitet `quellen.html` auf `/quellen` um und `ueber.html` auf `/ueber`. Die Links im Spiel funktionieren damit unverändert, und der Service Worker legt umgeleitete Antworten so ab, dass sie auch offline als Seite geladen werden.

## Stand des Umzugs

| Schritt | Stand am 25.12.2026 |
| --- | --- |
| `Birkenbyte/app-potsdam-bei-nacht` (privat) und `Birkenbyte/potsdam-bei-nacht` (öffentlich, nur Meldungen) | angelegt, Code samt Verlauf umgezogen, Wikis und Projekte aus |
| Dependabot-Warnungen im privaten Repository | an |
| Secret Scanning mit Push Protection, Regel für `main` ohne Force-Push | im kostenlosen Tarif für private Repositories nicht verfügbar. Gitleaks läuft deshalb vor jeder Veröffentlichung im Skript |
| Erster Livegang und Live-Prüfung | erledigt: Dateien identisch mit dem Repository, Kopfzeilen vorhanden, Rundgang bestanden bis auf den Konsolenfehler durch Web Analytics |
| Zone: Web Analytics aus | offen. Cloudflare fügt sein Skript in die Seiten ein, die Content-Security-Policy sperrt es, in der Konsole steht ein Fehler |
| Zone: Always Use HTTPS an | offen, `http://` wird nicht umgeleitet |
| Zone: DNSSEC, Weiterleitung für `www` | offen |
| Alte Adresse | offen, siehe „Alte Adresse“ |

## Einmalige Einrichtung der Zone potsdam-bei-nacht.app

Wie bei `birkenbyte.com`: DNSSEC an, Always Use HTTPS an, mindestens TLS 1.2, HSTS nicht im Dashboard setzen. Email Address Obfuscation, Rocket Loader und Web Analytics aus, weil alle drei JavaScript einfügen, das die Richtlinie sperrt. Am Zonenstamm darf kein A-, AAAA- oder CNAME-Eintrag stehen, sonst scheitert die Custom Domain aus `wrangler.jsonc`. Für `www` eine Redirect Rule auf `https://potsdam-bei-nacht.app/${1}` mit 301 und einen proxied DNS-Eintrag.

## Livegang

Voraussetzungen auf dem Mac: Node ab 22.19 und `gitleaks`.

```sh
npm ci                            # Wrangler und Playwright exakt nach package-lock.json
npx playwright install chromium   # einmalig, Browser für die Tests
npx wrangler login                # Anmeldung im Browser, kein Token im Repository
./veroeffentlichen.sh             # Gitleaks, Testspieler, Rundgang, dist/, Dry-Run, Bestätigung, Upload
```

Das Skript veröffentlicht nur vom sauberen Branch `main`, der mit `origin/main` übereinstimmt, und erst nach der eingetippten Bestätigung. Es bricht ab, wenn noch ein Ordner `dist/` von der letzten Veröffentlichung daliegt. Der muss vorher verschoben werden.

## Live-Prüfung

```sh
curl -sI https://potsdam-bei-nacht.app/ | grep -i -E "content-security|strict-transport|x-frame|referrer"
curl -s -o /dev/null -w "%{http_code}\n" https://potsdam-bei-nacht.app/README.md   # erwartet 404
BASE=https://potsdam-bei-nacht.app/ node tests/smoke.js
```

Dazu einmal von Hand auf einem echten iPad und iPhone: Spiel starten, zum Home-Bildschirm hinzufügen, Flugmodus an, App öffnen, Heft und Quellenseite aufrufen. Die Tests laufen nur in simulierten Geräteansichten von Chromium.

Zurück auf den vorigen Stand: `npx wrangler rollback` oder den vorigen Commit erneut veröffentlichen.

## Nach dem Livegang

- Adresse unter „Spielen“ in `README.md` und die Links im Melde-Repository ändern. Erledigt am 25.12.2026.
- Datenschutztext auf `birkenbyte.com/potsdam-bei-nacht/datenschutz/` anpassen: Der Hoster wechselt von GitHub zu Cloudflare.
- An der Bestenliste ändert sich nichts. Der Schlüssel in `game.js` ist öffentlich und an keine Adresse gebunden.

## Alte Adresse

Rekorde, Entdeckungen und Faktenkarten liegen im Speicher des Browsers und gelten je Adresse. Sie ziehen nicht mit um, und eine App auf dem Home-Bildschirm zeigt weiter auf die alte Adresse. Deshalb bleibt unter `cranelint.github.io/poc-jumpgame/` nach dem Livegang eine Seite stehen, die auf die neue Adresse verweist.

Das alte Repository enthält den vollständigen Code und ist öffentlich. Wird es auf privat gestellt, endet GitHub Pages im kostenlosen Tarif und die alte Adresse antwortet mit 404. Zwei Wege:

| Weg | Folge |
| --- | --- |
| Altes Repository behalten, Inhalt durch die Verweisseite ersetzen | Alte Links führen weiter zum Spiel. Der bisherige Code bleibt im Verlauf des öffentlichen Repositorys lesbar |
| Altes Repository auf privat stellen oder löschen | Der Code ist nicht mehr öffentlich. Alte Links und Home-Bildschirm-Apps laufen ins Leere |

Was bis dahin jemand kopiert hat, lässt sich mit keinem der beiden Wege zurückholen.
