# Potsdam bei Nacht

Kleines Retro-Pixel-Spiel in Draufsicht (Proof of Concept). Sechs Gangs müllen nachts Potsdam zu. Der Alte Fritz leuchtet sie mit der Taschenlampe an, bis sie abhauen, und sammelt ihren Müll ein. Die Stadt lässt sich frei erkunden: Hauptbahnhof, Lange Brücke, Alter Markt, Lustgarten, Brandenburger Straße, Holländisches Viertel, Park Sanssouci und Nuthepark.

**Spielen:** https://cranelint.github.io/poc-jumpgame/

| | Tastatur | iPhone und iPad |
|---|---|---|
| Laufen und zielen | Pfeiltasten oder WASD | Stick, oder Daumen irgendwo links ins Bild |
| Taschenlampe | Leertaste halten | rote Taste oder rechts ins Bild halten |
| Pause | Esc oder P | Pausentaste oben rechts |
| Ton | M | Lautsprecher oben rechts |

**Eine Nacht:** Gewonnen ist, wenn alle sechs Gangs weg sind und kein Müll mehr liegt.

**Endlos:** Ständig tauchen neue Gangs an wechselnden Orten auf. Alle 45 Sekunden steigt die Stufe, und jede Stufe dreht nur ein wenig weiter: abwechselnd kommt eine Gang dazu oder neue Gangs werden größer, dazu machen sie etwas schneller Müll und müssen etwas länger angeleuchtet werden. Eine vertriebene Gang füllt den Akku. Ein Teil Müll zählt einen Punkt, jeder Vertriebene fünf. Der Rekord wird auch gesichert, wenn man mittendrin aufhört.

In beiden Modi ist verloren, wenn 70 Teile gleichzeitig herumliegen. Der gelbe Pfeil zeigt zum nächsten Ziel. Müll blitzt ab und zu auf, damit er sich auch im Dunkeln und hinter Bäumen findet. Wechselt man das Fenster oder die App, pausiert das Spiel von selbst.

Auf dem iPad oder iPhone über „Teilen“ und „Zum Home-Bildschirm“ läuft das Spiel im Vollbild. Die App auf dem Home-Bildschirm führt eigene Rekorde, getrennt von Safari. Ton gibt es dort nur, wenn der Stummschalter aus ist.

## Technik

Reines HTML, CSS und JavaScript mit Canvas. Kein Build, keine Abhängigkeiten, keine externen Aufrufe, kein Tracking. Rekorde und Toneinstellung bleiben im `localStorage` des Browsers. Safari kann sie löschen, wenn die Seite länger nicht besucht wird. Alle Grafiken entstehen im Code. Die Musik ist das „Königliche Thema“, das Friedrich II. Bach 1747 in Potsdam vorgab.

Lokal starten: `python3 -m http.server`, dann http://localhost:8000 öffnen. Stadtplan, Gangs und Schwierigkeit stehen als Daten am Anfang von `game.js`.
