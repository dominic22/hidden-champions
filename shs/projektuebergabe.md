# Projektübergabe

Was der Kunde am Ende in der Hand hat. Ziel: das Haus lässt sich ohne uns bedienen, und wir können es später wiederherstellen, ohne die Dosen aufzumachen.

Gilt für Advanced und Pro. Basic ist kürzer, siehe unten.

Zwei Stücke sind die Übergabe. Der Rest ergänzt sie, damit die Mappe und die Plattform auch in einem Jahr noch stimmen.

## 1. Hausmappe

Ein PDF und derselbe Satz gedruckt, in einer Mappe. Das PDF liegt zusätzlich bei uns. Gedruckt, weil es auch ohne Handy und ohne laufende Zentrale lesbar sein muss.

Vier Teile:

**Automationen in Alltagssprache.** Jede Automation eine Zeile, keine YAML-Auszüge und keine Flow-Screenshots.

| Name | Wann | Was passiert | Ausnahme |
| --- | --- | --- | --- |
| Abend Wohnzimmer | Sonnenuntergang | Stehlampe und Wandlicht auf 40 % | aus, solange „Gäste“ an ist |

Dazu die Szenen, die der Kunde selbst tippt (Alles aus, Gäste, Urlaub), und was sie anfasst. Komplexe Ketten bleiben in der Zentrale; in der Mappe steht nur die Wirkung.

**Gebäudeplan.** Grundriss pro Etage, darauf:

- Zentrale (HA Green oder Homey), Strom, LAN, Funk-Stick
- jedes sichtbare Gerät mit dem Namen aus der App
- Taster, Sensoren, Thermostate
- Repeater und Steckdosen, die das Funknetz tragen

**Module.** Nur Pro, und nur was hinter Putz oder im Verteiler sitzt. Pro Aktor: Raum, welches Licht oder welcher Rollladen, Fabrikat (Homematic IP / Shelly), Einbauort, Sicherung. Ein Foto der offenen Dose vor dem Schließen hängt an derselben Zeile. Damit lässt sich später tauschen, ohne zu raten.

**Zugänge.** Nicht lose auf der ersten Seite.

| Liegt offen in der Mappe | Liegt im verschlossenen Umschlag |
| --- | --- |
| Benutzername des Kunden, ohne Admin | Passwort dieses Benutzers |
| Name der App und welches Dashboard sich öffnet | WLAN, falls ein eigenes IoT-Netz existiert |
| Wo die Zentrale steht | Konto der Zentrale (Nabu Casa, Homey, Hue), angelegt auf eine Adresse des Kunden |
| Telefon für die Betreuung | Wiederherstellungscodes der Zwei-Faktor-Anmeldung |

Admin (`service`, einzige Admin-Rolle, Zwei-Faktor) bleibt bei uns, solange ein Wartungsvertrag läuft. Im Umschlag steht dann nur: Admin liegt beim Betreuer und geht bei Vertragsende an den Kunden. Ohne Vertrag liegen Admin-Passwort und Wiederherstellungscodes im Umschlag, eine Kopie bei uns im Passwortmanager.

Die Remote-Adresse (`https://….ui.nabu.casa` bzw. Homey) steht bei uns im Passwortmanager. In die Mappe kommt sie nur in den Umschlag, nicht auf das Deckblatt.

## 2. NFC-Holzplattform

Ein kleines Holzstück für die Kommode oder den Küchentisch. Darin ein NFC-Tag (NTAG215, Aufkleber oder Inlay unter der Oberfläche). Handy drauflegen öffnet das Dashboard der Zentrale, ohne die App suchen zu müssen.

- Ziel ist eine feste Dashboard-Adresse, nicht die Admin-Oberfläche. Bei Home Assistant die Companion-App oder die Dashboard-URL, bei Homey die Web-App, bei Hue die Hue-App.
- Der Tag speichert nur diese Adresse. Kein Passwort auf dem Tag.
- Ein Stück pro Haus reicht. Optional ein zweites am Bett, gleiche Adresse.
- Beim ersten Mal muss die App einmal installiert und mit dem Kunden-Benutzer angemeldet sein. Danach ersetzt der Tag das Suchen.
- iPhone öffnet NFC-Adressen erst ab kurzem Auflegen im Sperrbildschirm; Android meist sofort. In der Einweisung einmal mit dem eigenen Handy des Kunden prüfen, nicht mit unserem.

Die Plattform ist das greifbare Gegenstück zur Mappe: Mappe erklärt, Holz öffnet.

## Was noch dazu gehört

### Immer, Advanced und Pro

- **Apps auf den Geräten, die der Kunde wirklich nutzt.** Companion oder Homey, angemeldet als Benutzer ohne Admin. Zweite Person im Haushalt bekommt einen eigenen Benutzer, kein geteiltes Passwort.
- **Backup am Übergabetag.** Home Assistant: lokales Backup heruntergeladen und Cloud-Backup bei Nabu Casa an. Homey: eine `.homeyprobackup`-Datei über usb.homey.app auf unseren Rechner und eine Kopie auf einem USB-Stick in der Mappe. Das Cloud-Backup von Homey lässt sich nicht herunterladen, der Stick ist die Kopie, die der Kunde besitzt.
- **Eine Seite „Alltag“.** Fünf Zeilen, laminiert, vorn in der Mappe: Licht an, alles aus, Heizung, Rollläden, wen anrufen. Die lange Automationsliste bleibt dahinter.
- **Eine Seite „Wenn etwas ausfällt“.** Was noch geht ohne Internet, ohne Strom, ohne Zentrale. Bei Pro: welche Taster die Lampe oder den Rollladen auch dann schalten. Bei Hue: die Bridge schaltet im Haus weiter, die Fernbedienung auch.
- **Konten auf den Kunden.** Nabu Casa, Homey, Hue, tado°. Ein Abo deckt ein Haus. Die Mailadresse gehört dem Kunden, wir haben das Passwort im Manager und, je nach Vertrag, im Umschlag.
- **Einweisung.** Advanced 30–45 Minuten, Pro 45–60 Minuten. Ablauf: drei Alltagshandlungen auf dem Handy, einmal die Holzplattform, einmal die Seite „Wenn etwas ausfällt“. Nicht die ganze Automationsliste vorlesen.

### Pro zusätzlich

- **Fotos und Modulzeilen** wie oben, plus Beschriftung im Verteiler (Raum, Aktor, Sicherung).
- **Unterlagen des Elektrikers** zum 230-V-Anschluss. Die Montage ist sein Gewerk; die Kopie liegt in der Mappe, damit beides an einem Ort ist.

### Sinnvoll, nicht jedes Mal

- **Batterieliste.** Sensor für Sensor: Typ, Lage, grob wann tauschen. Steht als Tabelle hinten in der Mappe.
- **Wandtablet.** Wenn eines eingeplant ist: fest auf demselben Dashboard wie der NFC-Tag, ohne Admin-Menü.
- **Gäste- und Urlaubsszene.** Einmal gemeinsam auslösen, in der Automationsliste mit der Ausnahme-Spalte erklärt. Optional ein zweiter NFC-Tag nur für „Gäste“, wenn der Haushalt das will.
- **Sprachassistent.** Wenige feste Sätze, dieselben Namen wie in der App. Nicht jede Automation noch einmal als Sprachbefehl.
- **Rechnungen, Garantie, Seriennummer der Zentrale.** Hardware gehört dem Kunden. Belege in die Mappe, Seriennummer zusätzlich bei uns.

### Basic

Kein Gebäudeplan, keine Module, keine Holzplattform, außer der Kunde will den Tag extra. Übergabe in 15–20 Minuten:

- Hue- oder IKEA-App auf dem Handy, Brücke benannt, Räume stimmen.
- Konto auf der Mailadresse des Kunden. Zugriff für uns nur auf Zeit (Hue: Mitgliedschaft, danach entzogen).
- Kurzzettel: welches Licht welcher Raum ist, und dass der Wandschalter an bleiben muss, wenn eine Abdeckung sitzt.
- Kaufbelege der Lampen und der Bridge.

## Was wir behalten

- Admin und Zwei-Faktor, solange der Wartungsvertrag läuft.
- Kopie des Backups und der Modulfotos.
- Remote-Adresse im Passwortmanager.
- Bei Homey den Installer-Zugriff nur nach Push-Freigabe; der Kunde kann ihn entziehen. Das steht in der Einweisung in einem Satz.

## Check vor dem Gehen

- [ ] Jede Automation aus der Zentrale steht in der Tabelle, inkl. Ausnahme.
- [ ] Plan und Modulzeilen nennen dieselben Namen wie die App.
- [ ] Umschlag zu, Admin-Regelung zum Vertrag passend.
- [ ] Backup liegt bei uns und, bei Homey, als Stick in der Mappe.
- [ ] NFC-Tag öffnet auf dem Handy des Kunden das Dashboard.
- [ ] Zweite Person hat einen eigenen Benutzer oder einen Termin dafür.
- [ ] Kunde weiß, wen er anruft, und was er nicht zurücksetzen soll (Zentrale, Bridge, Aktor).
