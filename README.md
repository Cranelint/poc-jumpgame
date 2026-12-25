# Potsdam bei Nacht

Kleines Retro-Pixel-Spiel in Draufsicht (Proof of Concept). Gangs müllen nachts Potsdam zu und sprühen Graffiti an die Wände. Der Alte Fritz leuchtet sie mit der Taschenlampe an, bis sie abhauen, und räumt hinter ihnen auf. Auf Dauer hilft das allein nicht: Wer nicht in Streetwork und Jugendclub investiert, wird von den Wellen überrollt. Vier Stadtteile lassen sich frei erkunden.

**Spielen:** https://cranelint.github.io/poc-jumpgame/

| | Tastatur | iPhone und iPad |
|---|---|---|
| Laufen und zielen | Pfeiltasten oder WASD | Stick, oder Daumen irgendwo links ins Bild |
| Taschenlampe | Leertaste halten | rote Taste oder rechts ins Bild halten |
| Polizei rufen | E oder Q | blaue Taste |
| Pause | Esc oder P | Pausentaste oben rechts |
| Ton | M | Lautsprecher oben rechts |

## Ablauf

Erst den Modus wählen, dann die Karte. Gespielt wird in Wellen von 75 Sekunden. Jede Welle ist etwas schwerer als die davor: Es sind mehr Gangs gleichzeitig unterwegs, sie werden größer, machen schneller Müll, müssen länger angeleuchtet werden und kommen schneller wieder.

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

Auf jeder Karte funkeln sechs bis sieben Orte hellblau. Wer hinläuft, erfährt etwas über den Ort, bekommt Taler und einen vollen Akku. Die Kartenwahl zeigt, wie viele davon schon entdeckt sind. Gelb funkelnde Schalter machen das Flutlicht an: 15 Sekunden lang ist das Gelände taghell und vertreibt Gangs, die dort stehen.

Die Karten sind frei nachempfunden und nicht maßstäblich. Der Supermarkt am Schlaatz heißt im Spiel schlicht Kaufhalle.

## Sonst noch

Der gelbe Pfeil zeigt zum nächsten Ziel. Müll blitzt ab und zu auf, damit er sich auch im Dunkeln und hinter Bäumen findet. Baumkronen und Bahnbrücken werden durchsichtig, wenn jemand dahinter ist. Figuren weichen Bäumen und Hausecken von selbst aus. Licht reicht über Wasser hinweg. Wechselt man das Fenster oder die App, pausiert das Spiel von selbst.

Auf dem iPad oder iPhone über „Teilen“ und „Zum Home-Bildschirm“ läuft das Spiel im Vollbild. Die App auf dem Home-Bildschirm führt eigene Rekorde, getrennt von Safari. Ton gibt es dort nur, wenn der Stummschalter aus ist.

## Technik

Reines HTML, CSS und JavaScript mit Canvas. Kein Build, keine Abhängigkeiten, keine externen Aufrufe, kein Tracking. Rekorde, Entdeckungen und Toneinstellung bleiben im `localStorage` des Browsers. Safari kann sie löschen, wenn die Seite länger nicht besucht wird. Alle Grafiken entstehen im Code. Die Musik ist das „Königliche Thema“, das Friedrich II. Bach 1747 in Potsdam vorgab.

| Datei | Inhalt |
|---|---|
| `art.js` | Pixelschrift, Figuren, Müll und Gebäude |
| `maps.js` | die vier Karten als Daten: Gebiete, Wege, Gebäude, Reviere, Entdeckungen, Flutlicht |
| `game.js` | Regeln (Wellen, Preise), Spiellogik, Ton, Bild und Eingabe |

Lokal starten: `python3 -m http.server`, dann http://localhost:8000 öffnen. Eine neue Karte ist ein weiterer Eintrag in `MAPS` in `maps.js`. Schwierigkeit und Preise stehen am Anfang von `game.js`. Dort steht auch `COFFEE`: Trägt man einen Spendenlink ein, erscheint im Hauptmenü „Kaffee spendieren“.
