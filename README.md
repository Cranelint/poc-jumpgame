# Potsdam bei Nacht

Kleines Retro-Pixel-Spiel in Draufsicht (Proof of Concept). Sechs Gangs müllen nachts Potsdam zu. Der Alte Fritz leuchtet sie mit der Taschenlampe an, bis sie abhauen, und sammelt ihren Müll ein. Die Stadt lässt sich frei erkunden: Hauptbahnhof, Lange Brücke, Alter Markt, Lustgarten, Brandenburger Straße, Holländisches Viertel, Park Sanssouci und Nuthepark.

**Spielen:** https://cranelint.github.io/poc-jumpgame/

| | Tastatur | iPhone und iPad |
|---|---|---|
| Laufen und zielen | Pfeiltasten oder WASD | Stick, oder Daumen irgendwo links ins Bild |
| Taschenlampe | Leertaste halten | rote Taste oder rechts ins Bild halten |
| Ton | M | Lautsprecher oben rechts |

**Eine Nacht:** Gewonnen ist, wenn alle sechs Gangs weg sind und kein Müll mehr liegt.

**Endlos:** Ständig tauchen neue Gangs an wechselnden Orten auf. Alle 45 Sekunden steigt die Stufe: mehr und größere Gangs, die schneller Müll machen und länger angeleuchtet werden müssen. Eine vertriebene Gang füllt den Akku. Ein Teil Müll zählt einen Punkt, jeder Vertriebene fünf.

In beiden Modi ist verloren, wenn 70 Teile gleichzeitig herumliegen. Der gelbe Pfeil zeigt zum nächsten Ziel.

Auf dem iPad oder iPhone über „Teilen“ und „Zum Home-Bildschirm“ läuft das Spiel im Vollbild.

## Technik

Reines HTML, CSS und JavaScript mit Canvas. Kein Build, keine Abhängigkeiten, keine externen Aufrufe, kein Tracking. Rekorde und Toneinstellung bleiben im `localStorage` des Browsers. Alle Grafiken entstehen im Code. Die Musik ist das „Königliche Thema“, das Friedrich II. Bach 1747 in Potsdam vorgab.

Lokal starten: `python3 -m http.server`, dann http://localhost:8000 öffnen. Stadtplan, Gangs und Schwierigkeit stehen als Daten am Anfang von `game.js`.
