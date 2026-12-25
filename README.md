# Potsdam bei Nacht

Retro-Pixel-Spiel in Draufsicht. Der Alte Fritz macht Nachtschicht in Potsdam und merkt, dass sich eine Stadt nicht herumkommandieren lässt. Er leuchtet Leute an, bis sie zuhören und selbst aufräumen, sammelt Müll, leert Papierkörbe, meldet Sperrmüll und schrubbt Tags. Zwischen den Wellen entscheidet er, wofür die Taler reichen: für eigene Ausrüstung oder für Streetwork, Jugendclub und eine freie Wand. Sechs Stadtteile, zwei Anlässe, elf Faktenkarten mit Quelle. Das Spiel läuft offline als App und hat eine freiwillige Online-Bestenliste.

**Spielen:** https://cranelint.github.io/poc-jumpgame/

| | Tastatur | iPhone und iPad |
|---|---|---|
| Laufen und zielen | Pfeiltasten oder WASD | Stick, oder Daumen irgendwo links ins Bild |
| Taschenlampe | Leertaste halten | rote Taste oder rechts ins Bild halten |
| Streife rufen | E oder Q | blaue Taste |
| Pause | Esc oder P | Pausentaste oben rechts |
| Ton | M | Lautsprecher oben rechts |

## Tatsachen und Spielmodell

Das Spiel trennt zwei Dinge, und diese Trennung gilt auch für jede Änderung am Code.

- **Belegt** sind die Zahlen auf den Faktenkarten (`facts.js`) und die Sätze an den Entdeckungen (`maps.js`). Jede Karte nennt ihre Quelle und sagt, was die Zahl nicht aussagt. Alles steht noch einmal auf `quellen.html`.
- **Spielmodell** ist alles andere: wie viele Gruppen kommen, wie schnell jemand zuhört, was ein Papierkorb fasst, wie viel Streetwork, Jugendclub, freie Wand oder Streife ausrichten. Diese Werte stehen am Anfang von `game.js`. Sie sind erfunden, damit das Spiel spielbar bleibt, und sagen nichts über die Wirkung einer Maßnahme in Potsdam.

Für feste Jugendbanden, die Potsdam vermüllen, gibt es keinen Beleg. Die Gruppen im Spiel sind deshalb erfundene Leute, die Fritz anspricht. Für Menschen, die gehen, gibt es keine Punkte. Müll entsteht auch ohne sie, durch Wind, volle Papierkörbe und abgestellten Sperrmüll. Kein Stadtteil ist schwerer, weil er einen bestimmten Ruf hat: Die Karten unterscheiden sich in Größe und Wegen, die Regeln sind überall dieselben.

## Ablauf

Erst den Modus wählen, dann Karte und Anlass. Vor der ersten Runde erklärt eine kurze Einführung die Steuerung, sie steht auch im Hauptmenü unter „So geht es“.

- **Eine Nacht:** fünf Wellen von 60 bis 90 Sekunden, zusammen immer 375 Sekunden. Wer sie übersteht, hat gewonnen.
- **Endlos:** Welle um Welle, jede 60, 75 oder 90 Sekunden lang, bis die Stadt überlastet ist.

Der Müllbalken zählt, was offen ist: ein Teil Müll oder ein Tag zählt 1, Sperrmüll 3. Bei 70 ist die Nacht verloren. Jede Welle kommen mehr Gruppen, sie werden größer, lassen schneller etwas fallen und hören später zu.

| Was Fritz tut | So geht es | Punkte | Taler |
|---|---|---|---|
| Müll aufheben | drüberlaufen | 1 | 1 |
| Jemanden ansprechen | anleuchten, bis der Balken voll ist. Die Person räumt ein Teil weg, mit Streetwork in der Nähe zwei | 2, dazu 1 je weggeräumtem Teil | 1 je weggeräumtem Teil |
| Papierkorb leeren | kurz daneben stehen | 2 | 1 bis 2 |
| Tag wegschrubben | kurz davor stehen | 1 | 2 |
| Sperrmüll melden | etwas länger daneben stehen, die Stadtentsorgung holt ihn ab | 3 | 3 |
| Bild an der freien Wand | entsteht, wenn Sprayer dort ankommen | 3 | 2 |
| Ort entdecken | hinlaufen | 10 | 3, dazu ein voller Akku |
| Saubere Welle | am Wellenende steht der Müllbalken unter 15 | 15 minus Stand des Müllbalkens | |

Jede geschaffte Welle bringt außerdem 3 Taler plus die Nummer der Welle. Ist eine ganze Gruppe angesprochen, ist der Akku wieder voll.

## Was von außen kommt

- **Papierkörbe** stehen an jedem Treffpunkt. Sechs von zehn Teilen, die in ihrer Nähe anfallen, landen im Korb, bis er mit fünf Teilen voll ist. Danach fällt alles daneben.
- **Wind** kündigt sich vier Sekunden vorher an, mit Richtung. Er weht leichten Müll davon, kippt volle Papierkörbe aus und bringt Papier von außen mit.
- **Sperrmüll** steht ab Welle 2 irgendwann einfach da. Niemand im Spiel hat ihn hingestellt.
- **Nachbarn** kommen für 20 Sekunden dazu, wenn Fritz sechs Teile in Folge aufhebt, einmal pro Welle.
- **Flutlicht** an gelb funkelnden Schaltern macht ein Gelände 15 Sekunden lang hell. Wer dort steht, hört zu und räumt mit auf.

## Dieselbe Nacht

Ankünfte, Wind, Sperrmüll und Wellenlängen stehen vor der Nacht fest und hängen nur von einem Startwert ab, nie von den eigenen Zügen. „Dieselbe Nacht“ auf dem Endbild spielt genau diesen Plan noch einmal. Danach stehen beide Durchgänge nebeneinander: Punkte, Welle, die höchste Zahl offener Teile und wie oft Vorbeugen gekauft wurde. Der Vergleich zeigt zwei gespielte Verläufe im Spielmodell und ist keine Prognose.

## Shop nach jeder Welle

Der Shop hat zwei Spalten, und die Taler reichen nie für alles. Was man kauft, steht danach sichtbar in der Stadt.

| Soforthilfe | Wirkung | Stufen |
|---|---|---|
| E-Scooter | Fritz ist schneller | 3 |
| Große Lampe | Der Lichtkegel reicht weiter und wird breiter, der Akku hält länger und lädt schneller | 3 |
| Müllgreifer | Müll wird aus größerer Entfernung eingesammelt | 3 |
| Streife | Polizei und Ordnungsamt gehen zwei Wellen lang zu zweit von Gruppe zu Gruppe. Wird mit jedem Kauf teurer | |

| Vorbeugen | Wirkung | Stufen |
|---|---|---|
| Streetwork | Je Stufe läuft eine Streetworkerin durch den Stadtteil. In ihrer Nähe fällt halb so oft etwas, die Leute hören doppelt so schnell zu und räumen zwei Teile weg | 2 |
| Jugendclub | Ein Clubwagen mit hellen Fenstern steht auf der Karte. 30 oder 50 Prozent der ankommenden Gruppen gehen gleich dorthin | 2 |
| Freie Wand | 40 oder 70 Prozent der Sprayer malen dort ein Bild, statt an eine Hauswand zu sprühen. Angesprochene Sprayer gehen immer dorthin | 2 |

Die Streife und das Ansprechen wirken unterschiedlich. Wo die Streife steht, wird nicht gemüllt und nicht gesprüht, und wer von ihr angesprochen wird, bleibt ruhig. Aufräumen hilft dort niemand, und Punkte gibt es dafür nicht. Ein Funkruf holt die Streife für elf Sekunden. Am Anfang ist ein Ruf frei, weitere liegen als Funkgerät auf der Karte, höchstens drei auf Vorrat.

## Fritz’ Heft

Elf Faktenkarten erscheinen, wenn im Spiel das passende Ereignis eintritt, zum Beispiel der erste gemeldete Sperrmüll oder das erste Bild an der freien Wand. Eine Karte zeigt nach der Welle zwei Zeilen. Das Heft, erreichbar aus Hauptmenü, Pause und Endbild, zeigt dazu die Zahl, ihre Grenze, das Spielmodell dahinter und den Link zur Quelle. Niemand muss eine Karte lesen, um weiterzuspielen.

## Karten

| Karte | Orte | Besonderheit |
|---|---|---|
| Innenstadt | Hauptbahnhof, Lange Brücke, Alter Markt, Lustgarten, Brandenburger Straße, Holländisches Viertel, Park Sanssouci | die größte Karte, Strahler am Alten Markt |
| Babelsberg | Karli, Weberviertel mit Friedrichskirche, S-Bahnhof, Rathaus Babelsberg, Thalia, Medienstadt | Bahndamm mit zwei Unterführungen, Flutlicht am Karli |
| Stern | Keplerplatz, Stern-Center, Parforceheide mit Jagdschloss Stern, Baggersee | Wald mit Schneisen, Flutlicht am Parkplatz |
| Schlaatz | Marktplatz mit Kaufhalle und Bürgerhaus, Höfe und Kieze, Nuthe mit Steg, Nuthewiesen | Fluss teilt die Karte, Flutlicht am Bolzplatz |
| Drewitz | Konrad-Wolf-Park, Grünes Kreuz, Begegnungszentrum oskar, Havel-Nuthe-Center, Ernst-Busch-Platz | langer Park mitten durch die Gartenstadt, Strahler im Park |
| Waldstadt | Waldstadt-Center, Ravensberge mit Kleinem Ravensberg und Moosfenn, Heinrich-Mann-Allee, Bahnhof Rehbrücke | viel Wald mit Wegen, Moor, Bahndamm, Flutlicht am Bahnhof |

Auf jeder Karte funkeln sechs bis acht Orte hellblau, zusammen 42. Die Sätze dazu sind gegen öffentliche Quellen geprüft, die Belege stehen auf `quellen.html`. Die Karten sind frei nachempfunden und nicht maßstäblich. Der Supermarkt am Schlaatz heißt im Spiel schlicht Kaufhalle.

## Anlässe

In der Kartenwahl lässt sich der Anlass umschalten. Er gilt für jede Karte und beide Modi. Rekorde werden nicht nach Anlass getrennt.

| Anlass | Was anders ist |
|---|---|
| Normale Nacht | nichts |
| Silvester | Die Böller-Runde ist immer dabei, und Raketenreste fallen vom Himmel, mit jeder Welle öfter. Dafür gibt es je Welle drei Taler mehr. Deutlich schwerer |
| Sommernacht | Es ist heller, der Grill-Trupp ist immer dabei, und es sind mehr Gruppen unterwegs. Im Hellen hören sie etwas eher zu |

## Bestenliste

Nach einer Runde kann man sich mit einem Namen aus 2 bis 10 Zeichen eintragen. Das Hauptmenü zeigt die zehn besten Einträge für „Eine Nacht“ und für „Endlos“, über alle Karten hinweg.

- Gespeichert werden nur Name, Punkte, Welle, Karte, Modus, Anlass und Zeitpunkt. Der Eintrag ist für alle sichtbar. Niemand wird angemeldet, und ohne Tipp auf „Eintragen“ oder „Bestenliste“ geht keine Anfrage hinaus.
- Die Liste liegt in einem Supabase-Projekt in Frankfurt. Das Schema steht in `backend/bestenliste.sql`. Die Tabelle ist von außen nicht erreichbar, das Spiel darf nur zwei Funktionen aufrufen. Der Schlüssel in `game.js` ist dafür gedacht, öffentlich zu sein.
- Die Liste ist ein Spaß und kein Wettkampf: Punkte werden nur grob auf Plausibilität geprüft. Ein kleiner Wortfilter und eine Bremse gegen massenhafte Einträge sind eingebaut.
- Ist die Liste nicht erreichbar, läuft das Spiel normal weiter. Im kostenlosen Supabase-Tarif pausiert ein Projekt nach einer Woche ohne Zugriffe und muss dann im Supabase-Dashboard wieder gestartet werden.
- Ohne `url` in `BOARD` in `game.js` verschwindet die Bestenliste ganz aus dem Spiel.

## Als App und offline

Auf dem iPad oder iPhone über „Teilen“ und „Zum Home-Bildschirm“ wird das Spiel zur App im Vollbild, in Chrome und Edge über „Installieren“. Nach dem ersten Besuch läuft es auch ohne Netz, nur die Bestenliste und die Links zu den Quellen brauchen eine Verbindung. Online wird immer zuerst die neueste Fassung geladen. Die App auf dem Home-Bildschirm führt eigene Rekorde, getrennt von Safari.

## Technik

Reines HTML, CSS und JavaScript mit Canvas. Das Spiel hat keine Abhängigkeiten und kein Tracking, `package.json` nennt nur die Werkzeuge für Tests und Veröffentlichung. Der einzige externe Aufruf ist die Bestenliste, und nur wenn man sie öffnet oder sich einträgt. Rekorde, Entdeckungen, gefundene Karten und Toneinstellung bleiben im `localStorage` des Browsers. Alle Grafiken entstehen im Code. Die Musik ist das „Königliche Thema“, das Friedrich II. Bach 1747 in Potsdam vorgab.

| Datei | Inhalt |
|---|---|
| `art.js` | Pixelschrift, Figuren, Müll und Gebäude |
| `maps.js` | die sechs Karten als Daten: Gebiete, Wege, Gebäude, Treffpunkte, Entdeckungen, Flutlicht |
| `facts.js` | die elf Faktenkarten: zwei Zeilen fürs Spiel, Zahl, Grenze, Spielmodell, Quelle |
| `game.js` | Regeln, Nachtplan, Spiellogik, Ton, Bild, Menüs, Heft, Bestenliste und Eingabe |
| `spiel.css`, `seiten.css` | Aussehen der Spielseite und der Textseiten |
| `quellen.html`, `ueber.html` | Quellen zu Karten und Entdeckungen, Angaben zum Projekt |
| `nicht-gefunden.html` | Fehlerseite für Cloudflare, wird beim Bauen zu `404.html` |
| `sw.js`, `manifest.webmanifest` | Offline-Kopie und Installation als App |
| `backend/bestenliste.sql` | Tabelle und Funktionen der Bestenliste |
| `tests/` | Testspieler und Rundgang durch alle Menüs |
| `_headers`, `wrangler.jsonc`, `bauen.sh`, `veroeffentlichen.sh` | Kopfzeilen und manuelle Veröffentlichung über Cloudflare, siehe `HOSTING.md` |

Lokal starten: `python3 -m http.server`, dann http://localhost:8000 öffnen.

## Tests

Beide Tests brauchen Node und Playwright mit Chromium (`npm ci`, dann einmalig `npx playwright install chromium`).

- `node tests/bot.js` lässt Testspieler mit fünf Kaufstilen 90 Nächte auf allen sechs Karten spielen, dazu Endlosrunden. Geprüft wird unter anderem: Derselbe Startwert ergibt denselben Nachtplan, „Eine Nacht“ dauert 375 Sekunden, wer nichts tut, verliert, und sowohl reine Soforthilfe als auch reines Vorbeugen gewinnen „Eine Nacht“. Mit `--table` kommt die Tabelle je Karte dazu.
- `node tests/smoke.js` klickt auf iPad hoch und quer, iPhone und am Rechner durch Menüs, Einführung, Spiel, Faktenkarte, Heft, Shop, Pause, Endbild, „Dieselbe Nacht“, Quellen- und Projektseite und prüft, dass die Konsole leer bleibt. Danach lädt er Spiel und Textseiten ohne Netz. Der Testserver sendet die Kopfzeilen aus `_headers`, also auch die Content-Security-Policy. Mit `SHOTS=<Ordner>` legt er Bildschirmfotos ab. Mit `BASE=<Adresse>` prüft er eine veröffentlichte Fassung statt der lokalen Dateien.

Stand der Abstimmung im Endlosmodus, im Schnitt über sechs Karten: Nur Soforthilfe hält bis Welle 13, nur Vorbeugen bis Welle 10, beides gemischt bis Welle 22, ohne Käufe bis Welle 7.

## Pflege

- Eine neue Karte ist ein weiterer Eintrag in `MAPS` in `maps.js`. Jeder Satz an einer Entdeckung braucht einen Beleg auf `quellen.html`.
- Eine neue Faktenkarte ist ein Eintrag in `facts.js` mit Quelle und Grenze, dazu ein Auslöser `card(S, '<id>')` in `game.js`. Spieltexte stehen in Großbuchstaben, ohne ß, höchstens 40 Zeichen je Zeile.
- Schwierigkeit und Preise stehen am Anfang von `game.js`. Dort steht auch `COFFEE`: Trägt man einen Unterstützerlink ein, erscheint er im Hauptmenü.
- Nach jeder Änderung an Dateien, die offline liegen sollen, `CACHE` in `sw.js` und die Nummer hinter `?v=` in den HTML-Dateien hochzählen.
- Keine Stile oder Skripte direkt im HTML, sonst sperrt sie die Content-Security-Policy. Eine neue Datei gehört in `FILES` in `sw.js` und in `bauen.sh`.
