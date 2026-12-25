# Potsdam bei Nacht

Kleines Retro-Pixel-Spiel in Draufsicht (Proof of Concept). Gangs müllen nachts Potsdam zu und sprühen Graffiti an die Wände. Der Alte Fritz leuchtet sie mit der Taschenlampe an, bis sie abhauen, und räumt hinter ihnen auf. Auf Dauer hilft das allein nicht: Wer nicht in Streetwork und Jugendclub investiert, wird von den Wellen überrollt. Sechs Stadtteile lassen sich frei erkunden, auch an Silvester und in der Sommernacht. Das Spiel läuft offline als App und hat eine Online-Bestenliste.

**Spielen:** https://cranelint.github.io/poc-jumpgame/

| | Tastatur | iPhone und iPad |
|---|---|---|
| Laufen und zielen | Pfeiltasten oder WASD | Stick, oder Daumen irgendwo links ins Bild |
| Taschenlampe | Leertaste halten | rote Taste oder rechts ins Bild halten |
| Polizei rufen | E oder Q | blaue Taste |
| Pause | Esc oder P | Pausentaste oben rechts |
| Ton | M | Lautsprecher oben rechts |

## Ablauf

Erst den Modus wählen, dann Karte und Anlass. Vor der allerersten Runde erklärt eine kurze Einführung die Steuerung, sie steht auch im Hauptmenü unter „So geht es“. Gespielt wird in Wellen von 75 Sekunden. Jede Welle ist etwas schwerer als die davor: Es sind mehr Gangs gleichzeitig unterwegs, sie werden größer, machen schneller Müll, müssen länger angeleuchtet werden und kommen schneller wieder.

- **Eine Nacht:** fünf Wellen bis zum Morgen. Wer sie übersteht, hat gewonnen.
- **Endlos:** Welle um Welle, bis die Stadt vermüllt ist.

Verloren ist in beiden Modi, wenn 70 Teile Müll und Graffiti gleichzeitig da sind. Ein Teil Müll oder ein entferntes Graffiti zählt einen Punkt, jeder Vertriebene und jeder Überzeugte fünf, jede Entdeckung zehn. Der Rekord wird je Karte und Modus geführt und auch gesichert, wenn man mittendrin aufhört.

## Shop nach jeder Welle

Müll, entfernte Graffiti, vertriebene Jugendliche, ganze Gangs, Entdeckungen und jede geschaffte Welle bringen Taler. Der Shop hat zwei Spalten, und die Taler reichen nie für alles.

| Ausrüstung | Wirkung | Stufen |
|---|---|---|
| E-Scooter | Fritz fährt Roller und ist schneller | 3 |
| Große Lampe | Der Lichtkegel reicht weiter und wird breiter, der Akku hält länger | 3 |
| Müllgreifer | Müll wird aus größerer Entfernung eingesammelt | 3 |
| Polizei-Funk | Ein Anruf mehr, höchstens drei auf Vorrat. Wird mit jedem Kauf teurer | |

| Vorbeugen | Wirkung | Stufen |
|---|---|---|
| Streetwork | Je Stufe ist eine Gang weniger gleichzeitig unterwegs, und vertriebene Gangs kommen später wieder | 3 |
| Jugendclub | Alle 20, 13 oder 8 Sekunden steigt jemand von selbst aus. Wer bleibt, müllt etwas weniger | 3 |
| Legale Wand | Je Stufe sprühen die Sprayer ein Drittel öfter dort statt an Hauswände | 3 |

## Vorbeugen statt nur verjagen

Das ist die Idee hinter dem Spiel: Lampe und Polizei bekämpfen nur, was schon da ist. Jede Welle bringt mehr und größere Gangs, die schneller Müll machen. Ein Testspieler aus Code, der nur Ausrüstung kauft, verliert im Endlosmodus um Welle 7 bis 9. Kauft derselbe Testspieler abwechselnd Ausrüstung und Vorbeugen, kommt er bis Welle 12 bis 15. „Eine Nacht“ mit ihren fünf Wellen ist auch ohne Vorbeugen zu schaffen.

## Graffiti

Die Sprayer-Crew ist auf jeder Karte dabei. Ihre Tags landen an der nächsten Hauswand und zählen wie Müll. Einsammeln geht nicht: Man bleibt kurz davor stehen, bis der Balken voll ist, dann ist die Wand wieder sauber. Das bringt zwei Taler.

## Polizei rufen

Wenn es brenzlig wird: Ein Anruf holt zwei Streifen, die elf Sekunden lang je einer Gang nachlaufen und sie aus der Nähe verscheuchen. Am Anfang ist ein Anruf frei. Weitere gibt es im Shop oder als Funkgerät, das ab der zweiten Welle irgendwo auf der Karte liegt und blau funkelt.

## Karten

| Karte | Orte | Besonderheit |
|---|---|---|
| Innenstadt | Hauptbahnhof, Lange Brücke, Alter Markt, Lustgarten, Brandenburger Straße, Holländisches Viertel, Park Sanssouci | die größte Karte, Strahler am Alten Markt |
| Babelsberg | Karli, Weberviertel mit Friedrichskirche, S-Bahnhof, Rathaus Babelsberg, Thalia, Medienstadt | Bahndamm mit zwei Unterführungen, Flutlicht am Karli, Popcorn-Gang |
| Stern | Keplerplatz, Stern-Center, Parforceheide mit Jagdschloss Stern, Baggersee | Wald mit Schneisen, Flutlicht am Parkplatz, Wagen-Bande |
| Schlaatz | Marktplatz mit Kaufhalle und Bürgerhaus, Höfe und Kieze, Nuthe mit Steg, Nuthewiesen | Fluss teilt die Karte, Flutlicht am Bolzplatz, Sofa-Trupp |
| Drewitz | Konrad-Wolf-Park, Grünes Kreuz, Begegnungszentrum oskar, Havel-Nuthe-Center, Ernst-Busch-Platz | langer Park mit Rosenbeeten mitten durch die Gartenstadt, Strahler im Park |
| Waldstadt | Waldstadt-Center, Ravensberge mit Kleinem Ravensberg und Moosfenn, Heinrich-Mann-Allee, Bahnhof Rehbrücke | viel Wald mit Wegen, Moor, Bahndamm, Flutlicht am Bahnhof |

Auf jeder Karte funkeln sechs bis acht Orte hellblau. Wer hinläuft, erfährt etwas über den Ort, bekommt Taler und einen vollen Akku. Die Kartenwahl zeigt, wie viele davon schon entdeckt sind. Gelb funkelnde Schalter machen das Flutlicht an: 15 Sekunden lang ist das Gelände taghell und vertreibt Gangs, die dort stehen.

Die Karten sind frei nachempfunden und nicht maßstäblich. Der Supermarkt am Schlaatz heißt im Spiel schlicht Kaufhalle.

## Anlässe

In der Kartenwahl lässt sich der Anlass umschalten. Er gilt für jede Karte und beide Modi. Rekorde werden nicht nach Anlass getrennt.

| Anlass | Was anders ist |
|---|---|
| Normale Nacht | nichts |
| Silvester | Die Böller-Bande ist immer dabei, und Raketenreste fallen vom Himmel, mit jeder Welle öfter. Dafür gibt es je Welle drei Taler mehr. Deutlich schwerer |
| Sommernacht | Es ist heller, der Grill-Trupp ist immer dabei und eine Gang mehr ist unterwegs. Im Hellen flüchten Gangs etwas eher. Etwas schwerer |

## Bestenliste

Nach einer Runde kann man sich mit einem Namen aus 2 bis 10 Zeichen eintragen. Das Hauptmenü zeigt die zehn besten Einträge für „Eine Nacht“ und für „Endlos“, über alle Karten hinweg.

- Gespeichert werden nur Name, Punkte, Welle, Karte, Modus, Anlass und Zeitpunkt. Der Eintrag ist für alle sichtbar. Niemand wird angemeldet, und ohne Tipp auf „Eintragen“ oder „Bestenliste“ geht keine Anfrage hinaus.
- Die Liste liegt in einem Supabase-Projekt in Frankfurt. Das Schema steht in `backend/bestenliste.sql`. Die Tabelle ist von außen nicht erreichbar, das Spiel darf nur zwei Funktionen aufrufen. Der Schlüssel in `game.js` ist dafür gedacht, öffentlich zu sein.
- Die Liste ist ein Spaß und kein Wettkampf: Punkte werden nur grob auf Plausibilität geprüft, wer will, kann schummeln. Ein kleiner Wortfilter und eine Bremse gegen massenhafte Einträge sind eingebaut.
- Ist die Liste nicht erreichbar, läuft das Spiel normal weiter. Im kostenlosen Supabase-Tarif pausiert ein Projekt nach einer Woche ohne Zugriffe und muss dann im Supabase-Dashboard wieder gestartet werden.
- Ohne `url` in `BOARD` in `game.js` verschwindet die Bestenliste ganz aus dem Spiel.

## Sonst noch

Der gelbe Pfeil zeigt zum nächsten Ziel. Müll blitzt ab und zu auf, damit er sich auch im Dunkeln und hinter Bäumen findet. Baumkronen und Bahnbrücken werden durchsichtig, wenn jemand dahinter ist. Figuren weichen Bäumen und Hausecken von selbst aus. Licht reicht über Wasser hinweg. Wechselt man das Fenster oder die App, pausiert das Spiel von selbst.

Neue bekommen im Spiel vier Tipps, jeden genau einmal: zur ersten Gang, zum ersten Graffiti, zum leeren Akku und zum vollen Müllbalken.

## Als App und offline

Auf dem iPad oder iPhone über „Teilen“ und „Zum Home-Bildschirm“ wird das Spiel zur App im Vollbild, in Chrome und Edge über „Installieren“. Nach dem ersten Besuch läuft es auch ohne Netz, nur die Bestenliste braucht eine Verbindung. Online wird immer zuerst die neueste Fassung geladen. Die App auf dem Home-Bildschirm führt eigene Rekorde, getrennt von Safari. Ton gibt es dort nur, wenn der Stummschalter aus ist.

## Technik

Reines HTML, CSS und JavaScript mit Canvas. Kein Build, keine Abhängigkeiten, kein Tracking. Der einzige externe Aufruf ist die Bestenliste, und nur wenn man sie öffnet oder sich einträgt. Rekorde, Entdeckungen und Toneinstellung bleiben im `localStorage` des Browsers. Safari kann sie löschen, wenn die Seite länger nicht besucht wird. Alle Grafiken entstehen im Code. Die Musik ist das „Königliche Thema“, das Friedrich II. Bach 1747 in Potsdam vorgab.

| Datei | Inhalt |
|---|---|
| `art.js` | Pixelschrift, Figuren, Müll und Gebäude |
| `maps.js` | die sechs Karten als Daten: Gebiete, Wege, Gebäude, Reviere, Entdeckungen, Flutlicht |
| `game.js` | Regeln (Wellen, Preise, Anlässe), Spiellogik, Ton, Bild, Menüs, Bestenliste und Eingabe |
| `sw.js`, `manifest.webmanifest` | Offline-Kopie und Installation als App |
| `backend/bestenliste.sql` | Tabelle und Funktionen der Bestenliste |

Lokal starten: `python3 -m http.server`, dann http://localhost:8000 öffnen. Eine neue Karte ist ein weiterer Eintrag in `MAPS` in `maps.js`. Schwierigkeit und Preise stehen am Anfang von `game.js`. Dort steht auch `COFFEE`: Trägt man einen Spendenlink ein, erscheint im Hauptmenü „Kaffee spendieren“.
