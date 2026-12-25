/* Potsdam bei Nacht: Faktenkarten für das Heft.
   Jede Zahl hier stammt aus einer öffentlichen Quelle und steht mit ihrer Grenze im Heft.
   a und b sind die zwei Zeilen der Karte im Spiel (Pixelschrift: Großbuchstaben, kein ß, höchstens 40 Zeichen).
   how: so findet man die Karte. model: was das Spiel daraus macht. Das Spielmodell ist erfunden und keine Statistik. */
const JAHRESBERICHT = 'https://www.potsdam.de/system/files/document/Statistischer%20Jahresbericht%202024%20der%20Landeshauptstadt%20Potsdam%20Web.pdf';
const BIGS = 'https://www.bigs-potsdam.org/app/uploads/2023/09/BIGS_Studie_10_Sicherheitsanalysen_Potsdam.pdf';
const FACTS = {
  sperr: {
    f: 'F-002', a: 'POTSDAM 2024: 225,8 TONNEN', b: 'HERRENLOSER SPERRMÜLL', title: 'Herrenloser Sperrmüll', how: 'Sperrmüll am Wegrand melden.',
    fact: '2024 wurden in Potsdam 225,8 Tonnen herrenloser Sperrmüll erfasst. 2023 waren es 173,6 Tonnen, 2020 noch 386,0 Tonnen.',
    limit: 'Die Statistik nennt weder Verursacher noch Tageszeit.',
    model: 'Sperrmüll taucht im Spiel ohne Verursacher auf. Die Spielfigur trägt ihn nicht weg, sie meldet ihn. Wann und wo er liegt, ist erfunden.',
    source: 'Landeshauptstadt Potsdam, Statistischer Jahresbericht 2024, Seite 250, Tabelle 12.10', url: JAHRESBERICHT, kind: 'PDF',
  },
  korb: {
    f: 'F-005', a: 'POTSDAM 2024: 402 TONNEN', b: 'BEI PAPIERKORB-LEERUNGEN', title: 'Papierkörbe', how: 'Einen Papierkorb leeren.',
    fact: '2024 kamen bei der Leerung der öffentlichen Papierkörbe in Potsdam 402,0 Tonnen Abfall zusammen. Die Stadt zählte 640 Papierkörbe.',
    limit: 'Gezählt wird der Inhalt der Körbe, also richtig entsorgter Abfall. Über Müll neben den Körben sagt die Zahl nichts.',
    model: 'Steht ein Korb mit Platz in der Nähe, landet im Spiel das meiste darin. Volle Körbe verlieren bei Wind Papier. Die Anteile sind erfunden.',
    source: 'Landeshauptstadt Potsdam, Statistischer Jahresbericht 2024, Seite 250, Tabelle 12.10', url: JAHRESBERICHT, kind: 'PDF',
  },
  putz: {
    f: 'F-008', a: 'FRÜHJAHRSPUTZ IN POTSDAM 2024', b: '25 TONNEN ZUSAMMEN GESAMMELT', title: 'Frühjahrsputz', how: 'Sechs Teile in Folge aufheben, dann helfen Nachbarn mit.',
    fact: 'Bei den Frühjahrsputzaktionen 2024 sammelten Freiwillige in Potsdam insgesamt 25 Tonnen Unrat auf öffentlichen Flächen.',
    limit: 'Die Meldung der Stadt nennt die gesammelte Menge. Wie lange die Flächen danach sauber blieben, steht dort nicht.',
    model: 'Im Spiel helfen drei Nachbarn 20 Sekunden lang mit, einmal pro Welle. Dauer und Anzahl sind erfunden.',
    source: 'Landeshauptstadt Potsdam, Mitteilung zu den Frühjahrsputzaktionen 2024', url: 'https://www.potsdam.de/de/25-tonnen-muell-bei-fruehjahrsputzaktionen-im-stadtgebiet-potsdam-gesammelt-beigeordnete-dankt',
  },
  wand: {
    f: 'F-020', a: 'WIESELKIEZ: LEGALE WAND', b: 'BEIDSEITIG BESPRÜHBAR', title: 'Legale Graffitiwand', how: 'Die freie Wand kaufen und warten, bis dort ein Bild entsteht.',
    fact: 'Auf dem Spielplatz Wieselkiez steht eine legale Graffitiwand. Sie ist beidseitig besprühbar und rund 26 Quadratmeter groß. Für legale Flächen gelten Nutzungsbedingungen.',
    limit: 'Die Seite der Stadt beschreibt das Angebot. Ob dadurch weniger illegal gesprüht wird, steht dort nicht.',
    model: 'Im Spiel geht ein Teil der Sprayer von selbst zur freien Wand, und die Bilder bleiben stehen. Die Anteile sind erfunden.',
    source: 'Landeshauptstadt Potsdam, Legale Graffiti-Flächen', url: 'https://www.potsdam.de/de/content/legale-graffiti-flaechen-potsdam',
  },
  street: {
    f: 'F-037', a: 'WILDWUCHS IN POTSDAM', b: 'FÜR 14- BIS 27-JÄHRIGE', title: 'Streetwork', how: 'Streetwork kaufen.',
    fact: 'Das Streetwork-Projekt Wildwuchs der Stiftung SPI sucht junge Menschen zwischen 14 und 27 Jahren in Potsdam dort auf, wo sie sich aufhalten. Ziel sind Kontakt und eine vertrauensvolle Arbeitsbeziehung.',
    limit: 'Das ist die Beschreibung des Trägers, keine Wirkungsmessung. Eine britische Forschungsübersicht fand zu wenig Belege, um die Wirkung aufsuchender Jugendarbeit auf Gewalt zu beziffern. Das belegt keine Wirkungslosigkeit.',
    model: 'Im Spiel hören Gruppen in der Nähe von Streetwork doppelt so schnell zu und räumen zwei Teile weg. Streetwork kontrolliert nicht und meldet nichts weiter. Die Werte sind erfunden.',
    source: 'Stiftung SPI, Wildwuchs Streetwork', url: 'https://www.stiftung-spi.de/service/projekte/detail/wildwuchs',
    also: ['Youth Endowment Fund, Detached Youth Work (englisch)', 'https://youthendowmentfund.org.uk/toolkit/detached-youth-work/'],
  },
  club: {
    f: 'F-039', a: 'LINDENPARK: KONZERTE UND PARTYS', b: 'HIER GIBT ES AUCH EIN JUGENDHAUS', title: 'Jugendhaus im Lindenpark', how: 'Den Jugendclub kaufen und warten, bis eine Gruppe dort feiert.',
    fact: 'Im Lindenpark in Babelsberg finden regelmäßig Konzerte und Partys statt. Am selben Standort gibt es das offene Kinder- und Jugendhaus j.w.d.',
    limit: 'Die Seite der Stadt beschreibt das Angebot und nicht seine Wirkung.',
    model: 'Im Spiel feiert ein Teil der ankommenden Gruppen im Clubwagen. Punkte gibt es dafür nicht. Die Anteile sind erfunden.',
    source: 'Landeshauptstadt Potsdam, Lindenpark Potsdam', url: 'http://www.potsdam.de/de/content/lindenpark-potsdam',
  },
  silvester: {
    f: 'F-025', a: 'POTSDAM 2025/26: 122 EINSÄTZE IN 24 H', b: 'FEUERWEHR UND RETTUNGSDIENST', title: 'Silvester 2025/26', how: 'Eine Silvesternacht bis zum Morgen schaffen.',
    fact: 'Zum Jahreswechsel 2025/26 wurden Feuerwehr und Rettungsdienst in Potsdam innerhalb von 24 Stunden zu 122 Einsätzen gerufen. Darunter waren 20 Kleinbrände, unter anderem an Mülltonnen, Unrat und Resten von Feuerwerk.',
    limit: 'Die Zahl umfasst alle Einsätze von Feuerwehr und Rettungsdienst. Sie zählt keine Böllerdelikte, und die Ursache ist nicht für jeden Einsatz ausgewiesen.',
    model: 'An Silvester fallen im Spiel Raketenreste vom Himmel. Wie oft das passiert, ist erfunden.',
    source: 'Landeshauptstadt Potsdam, Pressemitteilung 1 der Feuerwehr vom 1. Januar 2026', url: 'https://potsdam.de/de/001-feuerwehr-potsdam-verhaeltnismaessig-ruhige-silvester-nacht',
  },
  tag: {
    f: 'F-068', a: 'POTSDAM 2025: 906 GRAFFITI-FÄLLE', b: '151 DAVON AUFGEKLÄRT', title: 'Graffiti in der Kriminalstatistik', how: 'Ein Tag von einer Hauswand schrubben.',
    fact: 'Die Polizeiliche Kriminalstatistik weist für Potsdam im Jahr 2025 906 erfasste Fälle von Sachbeschädigung durch Graffiti aus. 151 Fälle wurden aufgeklärt, dazu gab es 95 Tatverdächtige. 2023 waren es 547 Fälle, 2024 waren es 741.',
    limit: 'Gezählt werden polizeilich erfasste Fälle. Tatverdächtige sind keine Verurteilten.',
    model: 'Im Spiel schrubbt die Spielfigur ein Tag weg, indem sie kurz davor stehen bleibt. In der Nähe einer Streife wird nicht gesprüht. Das ist erfunden.',
    source: 'Bundeskriminalamt, Polizeiliche Kriminalstatistik 2025, Städtetabelle T01, Schlüssel 899500, Zeile Potsdam',
    url: 'https://www.bka.de/SharedDocs/Downloads/DE/Publikationen/PolizeilicheKriminalstatistik/2025/Stadt/Faelle/ST-F-01-T01-Staedte-Faelle-HZ_xls.xlsx?__blob=publicationFile&v=4', kind: 'Excel-Datei',
  },
  streife: {
    f: 'F-043', a: 'POTSDAM 2026: STREIFEN ABGESTIMMT', b: 'POLIZEI UND ORDNUNGSAMT', title: 'Streifen von Polizei und Ordnungsamt', how: 'Eine Streife für die nächste Welle buchen.',
    fact: 'Nach Angaben der Stadt vom November 2026 stimmen Polizei und Ordnungsamt ihre Streifen aufeinander ab und sprechen Jugendliche gezielt an.',
    limit: 'Die Mitteilung belegt die Maßnahme und nicht ihre Wirkung auf die Fallzahlen. Eine Meta-Analyse aus der Forschung spricht dafür, dass örtlich konzentrierte Polizeiarbeit Kriminalität senken kann. Sie stammt nicht aus Potsdam.',
    model: 'Im Spiel spricht die Streife Gruppen in ihrer Nähe an. Die Werte sind erfunden.',
    source: 'Landeshauptstadt Potsdam, Pressemitteilung 508 zur Taskforce Jugendgewalt vom 12. November 2026', url: 'https://www.potsdam.de/de/508-aktueller-sachstand-taskforce-jugendgewalt',
    also: ['Braga und andere, Hot Spots Policing and Crime Reduction, 2019 (englisch)', 'https://nij.ojp.gov/library/publications/hot-spots-policing-and-crime-reduction-update-ongoing-systematic-review-and'],
  },
  licht: {
    f: 'F-077', a: 'BEFRAGUNG 2022: NACHTS IM PARK', b: '65,7 %: EHER UNSICHER ODER UNSICHER', title: 'Sicherheitsgefühl bei Nacht', how: 'Ein Flutlicht einschalten.',
    fact: 'In der Potsdamer Sicherheitsbefragung 2022 gaben 65,7 Prozent der Antwortenden an, sich nachts allein in Parks und Grünanlagen eher unsicher oder unsicher zu fühlen. Für die eigene Wohngegend sagten das 22,5 Prozent.',
    limit: 'Die Befragung misst das Sicherheitsgefühl. Wie wahrscheinlich eine Straftat an einem Ort ist, sagt sie nicht.',
    model: 'Im Spiel macht Flutlicht ein Gelände eine Weile hell. Wer dort steht, hört zu und räumt mit auf. Das ist erfunden.',
    source: 'BIGS, Sicherheitsanalyse Potsdam, August 2023, Seiten 39 und 40, Tabelle 15', url: BIGS, kind: 'PDF',
  },
  muell: {
    f: 'F-078', a: 'BEFRAGUNG 2022: MÜLL IN PARKS', b: '29,5 % FÜHLEN SICH SEHR BEEINTRÄCHTIGT', title: 'Müll im Wohnumfeld', how: '20 Teile Müll aufheben.',
    fact: 'In der Sicherheitsbefragung 2022 fühlten sich 29,5 Prozent der Befragten in ihrem Wohnumfeld durch Unrat und Müll in Grünanlagen und Parks sehr beeinträchtigt. Bei Müll auf Straßen und Plätzen waren es 26,1 Prozent, bei Graffiti und Schmierereien 22,3 Prozent.',
    limit: 'Die Frage bezog sich auf das Wohnumfeld allgemein und nicht nur auf die Nacht.',
    model: 'Im Spiel endet die Nacht, wenn 70 Aufgaben gleichzeitig offen sind. Die Grenze ist erfunden.',
    source: 'BIGS, Sicherheitsanalyse Potsdam, August 2023, Seite 65, Tabelle 32', url: BIGS, kind: 'PDF',
  },
};
const CARD_IDS = Object.keys(FACTS);
// Einleitung im Heft: warum es im Spiel keine Gangs gibt
const HEFT_INTRO = {
  f: 'F-048',
  text: 'Feste Jugendbanden, die Potsdam vermüllen, sind nicht belegt. Zu den Gewalttaten, die 2026 untersucht wurden, berichtet der rbb unter Berufung auf die Polizei von meist losen Gruppen und nicht von einer fest strukturierten Jugendbande. Über Abfall sagt die Quelle nichts. Im Spiel gibt es deshalb Gruppen, die Fritz anspricht, und Müll, der auch ohne sie entsteht: durch Wind, volle Papierkörbe und abgestellten Sperrmüll.',
  source: 'rbb24, 8. Oktober 2026', url: 'https://www.rbb24.de/panorama/beitrag/2026/10/gewalt-jugend-jugendgruppe-potsdam-polizei-krankenhaus-festnahme.html',
};
