# Potsdam bei Nacht

Kleines Retro-Pixel-Spiel in Draufsicht (Proof of Concept). Sechs Gangs müllen nachts Potsdam zu. Der Alte Fritz leuchtet sie mit der Taschenlampe an, bis sie abhauen, und sammelt ihren Müll ein. Die Stadt lässt sich frei erkunden: Hauptbahnhof, Lange Brücke, Alter Markt, Lustgarten, Brandenburger Straße, Holländisches Viertel, Park Sanssouci und Nuthepark.

**Spielen:** https://cranelint.github.io/poc-jumpgame/

| | Tastatur | Handy |
|---|---|---|
| Laufen und zielen | Pfeiltasten oder WASD | Stick links |
| Taschenlampe | Leertaste halten | rote Taste halten |
| Ton | M | Lautsprecher oben rechts |

Gewonnen ist, wenn alle Gangs weg sind und kein Müll mehr liegt. Verloren ist, wenn 70 Teile gleichzeitig herumliegen. Die Lampe hat einen Akku, der sich im Dunkeln wieder auflädt. Der gelbe Pfeil zeigt zum nächsten Ziel.

## Technik

Reines HTML, CSS und JavaScript mit Canvas. Kein Build, keine Abhängigkeiten, keine externen Aufrufe, kein Tracking. Bestzeit und Toneinstellung bleiben im `localStorage` des Browsers. Alle Grafiken entstehen im Code. Die Musik ist das „Königliche Thema“, das Friedrich II. Bach 1747 in Potsdam vorgab.

Lokal starten: `python3 -m http.server`, dann http://localhost:8000 öffnen. Stadtplan, Gangs und Schwierigkeit stehen als Daten am Anfang von `game.js`.
