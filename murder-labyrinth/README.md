Ein "labyrinth" das einen zu dem moerder fuehrt je nachdem welche entscheidung man trifft. fokus auf single player das man dann zusammen besprechen kann.

Als Inspiration ist Murdoku die Basis. Wir wollen ähnlichen Stil!
https://murdoku.com/

Ja – und diese Richtung hat ein Pfund, das die Couch-Coop-Ideen nicht haben: „Her Story". Das war ein Single-Player-Detektivspiel, das 2015 sein Publikum im Büro und am Küchentisch gefunden hat, weil alle denselben Fall allein spielten und dann gegenseitig spoilten, diskutierten, verglichen. Der „Wasserkocher-Effekt" ist bei Krimi stärker als jedes Splitscreen-Feature. Wordle hat denselben Trick industrialisiert: alle spielen denselben Fall, jeder allein, und das Gespräch ist der Multiplayer.

Bevor wir das bauen, müssen aber drei Design-Entscheidungen geklärt werden – hier stecken die Fallen des Konzepts:

Entscheidung 1: Was ist ein „Fall"?

Ein Fall ist eine feststehende Wahrheit plus ein Datenraster: Täter, Motiv und Tathergang sind unveränderlich hinterlegt; darum herum liegt ein autorenhändig gepflegtes Raster aus Verdächtigen × Orten × Zeitfenstern × Aussagen (mit Lügen-Flags) × Beweisen (mit Verfügbarkeits-Fenstern). Das macht Fälle produzierbar (Ziel: ein Fall pro Woche) und ist die Voraussetzung für Entscheidung 2 und 3: Verzweigung entsteht nicht aus neuem Content, sondern aus Reihenfolge und Verfall innerhalb desselben Rasters.

Entscheidung 2: Was macht eine „Entscheidung" im Labyrinth?
Vorschlag, der die Content-Kosten im Griff behält: Entscheidungen schließen nicht die Welt um, sondern Zeitfenster und Zugänge. Klassisches Detektiv-Setting: Ein Abend, ein Herrenhaus, ein Gewitter. Wer zuerst den Pförtner verhört, verpasst das Gespräch mit dem Arzt, der um 23 Uhr abreist. Wer das Arbeitszimmer durchsucht, während alle beim Dinner sitzen, wird nicht erwischt – aber der Verdächtige, den man ignoriert hat, hat derweit sein Alibi perfektioniert.

Warum das gut ist:

Verzweigung wird zu Beschränkung statt Content-Explosion. Ich muss nicht 30 Enden bauen, sondern ein dichtes Netz aus Orten, Zeiten und Zeugen, in dem Entscheidungen Priorität bedeuten – das klassische Zeitbudget des echten Ermittlers. Das ist produktionstechnisch beherrschbar (Zeit-Raster × Ort-Raster) und gefühlt trotzdem wie ein Labyrinth mit Abzweigungen.
Sackgassen ohne Frust: Eine Sackgasse im Labyrinth ist nicht „Game Over", sondern eine Zeugin, die schweigt, ein Beweis, den es nicht gibt – aber sie kostet Zeit. Der Spieler merkt: Meine Route hat Konsequenz, aber der Fall bleibt lösbar. Das ist wichtig, denn ein Sackgassen-Ende wäre bei „ein Fall pro Woche" der Gesprächs-Killer („Ich konnte nicht weiter" verhindert genau das gemeinsame Vergleichen).
Der Krimi-Abend als Uhr: Eine „Nacht" im Spiel = 45–60 Minuten Realzeit. Jede Nacht endet mit: „Was hast du?" – und dann darf der Täter benannt werden. Wer nach 3 Nächten den Täter noch nicht benannt hat (oder dreimal falsch benennt), verliert den Fall an die Konkurrenz (die Staatsanwaltschaft).
Entscheidung 3: Das Labyrinth sichtbar machen – hier kommt „Wer ist es?" zurück
Der eigentliche Clou, der die Ideen aus den letzten Runden zusammenführt:

Das Raster der Verdächtigen IST die Karte des Labyrinells. Du siehst die 24 Gesichter als „Wer-ist-es?"-Brett – und mit jeder Entscheidung im Fall fallen welche um: Zeuge sagt „Der Täter war groß" → 8 Gesichter kippen. Aber – die Stufe-2-Mechanik von vorhin – Verdächtige verändern sich zwischen den Nächten, und manche deiner Ausschlüsse waren auf Lügen gebaut, also stehen Gesichter wieder auf.

Am Ende hast du nicht nur „den Mörder gefunden", sondern eine sichtbare Beweis-Route: dein Weg durchs Raster, dein Weg durch die Nacht. Und das ist das Artefakt, das du mitnimmst:

Der soziale Layer: „Deine Route als Fingerabdruck"
Ein Fall pro Woche / pro Staffel – für alle identisch (Wordle-Prinzip, „Her Story"-Publikum). Jeder spielt allein, wann er will.
Am Ende bekommt jeder Spieler seine Route als übersichtliche Grafik: Welche Nacht, welche Orte, welche Ausschlüsse, welcher Beweis, wann benannt, in welcher Nacht, richtig oder falsch.
Der Vergleich ist das Spiel. Am Küchentisch, im Chat, im Büro: „Du bist über die Buchhaltung gegangen? Ich hätte nie…" oder „Ich habe in Nacht 2 benannt und alles riskiert". Gleiche Wahrheit, aber völlig verschiedene Erlebnisse – genau das trägt Gespräche und macht den nächsten Fall zum sozialen Event.

Weitere Info:

Der Core Loop: Eine Nacht im Herrenhaus
Nacht beginnt – Bestandsaufnahme. Das Wer-ist-es?-Raster zeigt den aktuellen Zustand: welche Gesichter stehen noch, welche sind wegen Zeugenaussagen gekippt, welche kippten auf einer Aussage, die inzwischen als Lüge entlarvt wurde (stehen also wieder auf).
Planung – das Labyrinth. Die Nacht hat z. B. vier Zeitfenster (19:00–23:00). Der Spieler kombiniert daraus Ort × Person: den Pförtner im Büro verhören, das Arbeitszimmer durchsuchen, während alle beim Dinner sitzen, der Witwe im Salon nachstellen. Das ist die Entscheidung im Labyrinth – jede Kombination schließt drei andere automatisch. Der Planungsbildschirm folgt dem Murdoku-Layout: links die Personen des Hauses als Avatar-Raster (zwei pro Reihe, Name + Rolle — Details erscheinen rechts beim Klick), oben Mitte „Was geschah diese Nacht" (Opfer, Intro, Weltveränderungen der vergangenen Nächte), Mitte der Grundriss mit Räumen und Personen-Token, rechts das Detailpanel für die angeklickte Person (großes Portrait, Profil, Alibi, Verdachtsmomente, verhören) oder den Raum (Beschreibung, Anwesende, durchsuchen — Räume ohne Suchbeweise bieten schlicht keine Durchsuchung). Das Wer-ist-es?-Raster zeigt die Kipp-Logik in den übrigen Phasen; in der Planung übernehmen das Personenliste (durchgestrichen = gekippt) und Detailpanel.
Auswertung – direkt im Detailpanel. Nach Verhör oder Durchsuchung erscheint der Bericht rechts (Hinweis, Brett-Reaktionen), während Karte und Personenliste kurz einfrieren — kein Seitenwechsel, der Kontext bleibt. Beweise kippen Gesichter. Aber: Manche Zeugen lügen – ein Widerspruch zwischen zwei Aussagen hebt einen früheren Ausschluss wieder auf. Sackgassen kosten nicht das Spiel, sondern Zeit: Die Zeugin schweigt, der Beweis ist nicht da – ein Zeitfenster verbrannt.

Murdoku-Prinzip für Texte: Atmosphäre ist optional, Fakten immer scannbar. Jeder Hinweis besteht aus zwei Schichten – eine einzeilige Kernaussage (`fact`, fett, sofort lesbar: „Reiss’ Alibi für Fontaine: Katalog-Abend im Atelier, er ging erst um 22:30.“) und die atmosphärische Prosa (Aussage im Wortlaut / Fund im Detail) hinter einem Aufklapp-Toggle. Dasselbe gilt für Personendetails: Das Alibi-Zitat steht im Panel, das Profil liegt hinter „Mehr zur Person". Ein Zeitfenster liest sich so in ~50 statt ~200 Wörtern; wer die Noir-Stimme will, klickt sie auf. `check-case.ts` erzwingt einen `fact` (≤ 160 Zeichen) pro Hinweis.
Nacht endet – die Welt arbeitet gegen dich. Verdächtige mit wackeligem Alibi perfektionieren es bis zur nächsten Nacht, ändern Details ihres Aussehens oder ihrer Aussage (Stufe-2-Mechanik). Mancher Abreisende ist morgen weg – seine Spuren müssen heute gesichert werden.
Benennungsfenster. Jederzeit möglich – aber mit dem Beweis, den man auf seiner Route gesammelt hat. Dünner Beweis, frühe Benennung = Wagnis mit Konsequenz. Wer wartet, sammelt Sicherheit, während das Labyrinth sich weiter verengt.
Warum die Kombination das neue Spielgefühl erzeugt
Die beiden Raster schaffen ein Feedback zwischen Navigation und Deduktion, und genau da entsteht der eigentliche Reiz:

Ohne Zeitdruck wäre das Raster reine Bürokratie. Klar eliminiert man systematisch – klassische Detektivspiele lassen einen ohnehin alles abgrasen. Das Zeit-Raster zwingt zur Priorität auf Basis des Rasterzustands: „Bei mir stehen noch 5 Gesichter, aber 3 davon waren um 21 Uhr nachweislich im Salon – also verhöre ich den Gärtner, der der Einzige ohne Alibi für dieses Fenster ist." Das Raster sagt dir, wo du im Labyrinth langgehen musst.
Ohne Raster wäre die Zeitplanung blind. Man würde einfach systematisch alles abklappern. Das Raster macht die abgelehnten Orte und verpassten Zeuginnen sichtbar schmerzhaft: Du siehst genau, welcher Ausschluss dir fehlt, und dass du ihn vielleicht nie bekommen wirst, weil die Person morgen abreist. Das Labyrinth straft dich durch das Raster.
Und die Auferstehungs-Mechanik (Gesichter stehen wieder auf) verhindert die Sackgassen-Falle: Kein Weg ist endgültig falsch – aber jeder Umweg kostet Uhrzeit, und der Fall veraltet, während du Umwege gehst. Der Spannungsbogen der Nacht ergibt sich aus einem einzigen Satz, den jede:r nach dem ersten Abend kennt: „Ich hätte eine Nacht mehr gebraucht." – „Und was hast du stattdessen getan?"
Das Ergebnis: Deine Route als Fingerabdruck
Am Ende der Nacht 3 steht für jeden Spieler dasselbe fest: die Wahrheit (ein fester Täter). Aber der Weg dorthin ist eine persönliche Route durch das Zeit-Raster – sichtbar auf dem finalen Raster:

welche Fenster du wo und mit wem verbracht hast,
welche Gesichter wann kippten (und wieder aufstanden),
auf welcher Beweiskette deine Benennung ruhte,
in welcher Nacht du den Täter benannt hast – und ob du Recht hattest.
Zwei Spieler, derselbe Fall, dieselbe Lösung – und trotzdem zwei völlig verschiedene Erzählungen („Ich kam über die Buchhaltung dran, du über die Geliebte?"). Das ist genau das Artefakt, das am Küchentisch verglichen wird, ob alle Beteiligten dieselbe Zeugin schon längst verhörten oder einander noch nie verhörten.

Risikomeldung (kurz, ehrlich)
Balancing der Nächte: „Warte-Liebe" (routiniert 3 Nächte aussitzen) muss durch Verfall der Beweise bestraft werden – die Mechanik der zwischen-nächtlichen Veränderungen macht genau das, sie muss nur spürbar genug ins Tunen.
Rückmeldung: Die Zeugin, die nicht mehr da ist, muss dem Spieler im Nachhinein auffallen („Sie hätte um 21:00 im Salon sein können" im Endscreen-Rückblick), sonst fühlt sich das Labyrinth wie Zufall statt Konsequenz an. Der Nacht-Endscreen listet daher verpasste Chancen auf – Frust wird zu Erkenntnis.

## Technik & Festlegungen

- **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS. Spielzustand läuft komplett clientseitig, Fortschritt via localStorage – für den ersten Meilenstein kein Backend.
- **Milestone 1:** Ein komplett spielbarer Fall („Der letzte Sturm"), 3 Nächte × 4 Zeitfenster, 12 Verdächtige auf dem Brett (4×3), ein abreisender Zeuge.
- **Zeitdruck:** abstraktes Zeit-Budget – jede Aktion verbraucht ein Zeitfenster, keine echte Echtzeit-Uhr, jederzeit pausierbar.
- **Täter benennen:** jederzeit möglich; binäre Auflösung (richtig = gewonnen, falsch = 1 Fehlgriff, 3 Fehlgriffe = verloren; Nacht 3 ohne Benennung = Fall geht an die Staatsanwaltschaft). Die gesammelte Beweiskette bestimmt den „Beweisstand" im Endscreen – Stolz-Objekt für den Routenvergleich.
- **Gesichter:** DiceBear-Avatare (Style „Micah", CC BY 4.0) — deterministisch pro Person, generiert im Browser; Gruppenfarbe bleibt am Ring.
- **Sprache:** Deutsch zuerst.
- **Fall-Datenformat:** siehe `src/lib/types.ts`, der Fall selbst liegt als Daten in `src/lib/cases/`.
