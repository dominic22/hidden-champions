# Systemwahl: Zentrale und Fernzugriff

Stand der Recherche für die Betreuung von Kundenanlagen. Kunden haben oft keine Technik-Erfahrung oder wollen sich nicht damit beschäftigen. Die Zentrale soll sich von uns aus der Ferne pflegen lassen, ohne Portfreigaben am Router.

Preise aus `hardware-preise.md` und Nabu Casa (Stand 2026). Basic (nur Hue oder IKEA) hat keine dieser Zentralen.

## Kurzfassung


| System                        | Wann                                                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **HA Green + Nabu Casa**      | Standard für Kundenanlagen, die wir betreuen. Pflicht, sobald Homematic IP (Access Point oder HCU) dazukommt. |
| **HA Green allein**           | Dieselbe Box, nur im Haus-WLAN. Sinnvoll, wenn niemand von unterwegs steuern oder warten soll.                |
| **Homey Pro**                 | Advanced, und Pro nur mit Shelly. Nicht zusammen mit Homematic IP (Access Point oder HCU).                    |
| **Umbrel mit Home Assistant** | Eigenes System oder technischer Kunde mit weiteren Diensten auf derselben Box. Nicht die Kunden-Basis.        |


Home Assistant läuft nicht auf dem Homey Pro. Die beiden sind alternative Zentralen, keine Kombination auf einem Gerät.

## Entscheidungstabelle


|                                          | HA Green                                               | HA Green + Nabu Casa                                | Umbrel mit HA                                                                         | Homey Pro                                                                            |
| ---------------------------------------- | ------------------------------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| **Rolle**                                | Kunden-Zentrale, nur lokal                             | Kunden-Zentrale mit Fernzugriff                     | Homelab, HA als Container                                                             | Kunden-Zentrale, fertiges Produkt                                                    |
| **Hardware ca.**                         | Green + Connect ZBT-2 ~224 €                           | dieselbe Box                                        | eigener Rechner / Mini-PC                                                             | ~400 €, Funkmodule eingebaut                                                         |
| **Laufende Kosten**                      | keine                                                  | 75 €/Jahr inkl. MwSt. pro Haus                      | keine fürs System; Tailscale privat kostenlos, geschäftlich mit mehreren Kunden nicht | keine für Fernzugriff; Cloud-Backup optional 0,99 €/Monat                            |
| **Zugriff außerhalb des WLANs**          | nein                                                   | ja, Adresse `https://….ui.nabu.casa`                | HA-Oberfläche über Nabu Casa möglich; die Umbrel-Box selbst über Tailscale            | ja, App und Web-App, im Gerätepreis                                                  |
| **Router**                               | nichts freigeben                                       | nichts freigeben                                    | nichts freigeben                                                                      | nichts freigeben                                                                     |
| **Was der Kunde benutzt**                | Companion-App nur im WLAN                              | Companion-App überall, eigener Benutzer ohne Admin  | Tailscale-App auf jedem Gerät, oder Nabu Casa nur für HA                              | Homey-App, deutlich einfacher                                                        |
| **Was wir remote können**                | nur vor Ort oder im Kunden-WLAN                        | Updates, Add-ons, Automationen, Dashboards, Backups | HA-Oberfläche wie oben; Umbrel-System nur per Tailscale/SSH                           | Flows, Geräte, Apps. Zeitlich begrenzter Installer-Zugriff nach Push-Freigabe        |
| **Add-ons** (Zigbee2MQTT, Backups, MQTT) | ja, Home Assistant OS                                  | ja                                                  | nein, HA ist nur ein Container                                                        | nein, Homey ist kein Baukasten                                                       |
| **Homematic IP (Access Point / HCU)**    | ja, lokal in HA                                        | ja                                                  | ja, innerhalb des HA-Containers                                                       | keine App. Nur Community-App über CCU3/RaspberryMatic, unvollständige Geräteliste    |
| **Zigbee / Z-Wave / 433 MHz**            | Zigbee/Thread per Stick. Z-Wave und 433 extra Hardware | gleich                                              | gleich, Stick am Host                                                                 | Zigbee, Z-Wave, 433, Infrarot, Matter, Thread eingebaut                              |
| **Backup**                               | lokal auf der Box, aus der Oberfläche ladbar           | plus verschlüsseltes Cloud-Backup bei Nabu Casa     | Dateien per SSH/Tailscale                                                             | Cloud-Backup bleibt bei Athom, nicht herunterladbar. Volle Datei nur per USB vor Ort |
| **Für Laien als betreute Anlage**        | nur wenn alles im Haus bleibt                          | ja                                                  | nein                                                                                  | ja, solange kein Homematic-Access-Point/HCU nötig ist                                |
| **Basic**                                | nein                                                   | nein                                                | nein                                                                                  | nein                                                                                 |
| **Advanced**                             | ja, nur Bedienung im Haus                              | ja                                                  | nein                                                                                  | ja                                                                                   |
| **Pro mit Homematic IP**                 | ja, nur Bedienung im Haus                              | ja                                                  | nein                                                                                  | nein                                                                                 |
| **Pro nur Shelly, ohne Homematic**       | ja, nur Bedienung im Haus                              | ja                                                  | nein                                                                                  | ja                                                                                   |


## Eignung nach Modell

Homey und Homematic IP mit Access Point oder Home Control Unit bieten wir nicht zusammen an. Die Homey-App spricht diese Zentralen nicht. Eine Community-App hängt sich nur an eine CCU3 oder RaspberryMatic und kennt nicht den ganzen Geräte-Katalog. Rollladenaktoren, Wandtaster und Heizungsregler aus dem Pro-Modell laufen deshalb über Home Assistant.


| Modell                                                                  | Passende Zentrale                                                                                                                                                                                                                          | Nicht nehmen                                                                     |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| **Basic** (Hue oder IKEA, nur Licht)                                    | keine dieser Boxen. E-Mail-Support, bei Hue zeitweise Mitgliedschaft in der Hue-App                                                                                                                                                        | HA Green, Umbrel, Homey                                                          |
| **Advanced** (mehrere Marken, Funk, keine feste Homematic-Installation) | **Homey Pro**, wenn die App einfach sein soll und Fernzugriff ohne Abo gewünscht ist. **HA Green + Nabu Casa**, wenn wir betreuen oder die Anlage später Richtung Homematic wachsen kann. **HA Green** ohne Abo, wenn alles im Haus bleibt | Umbrel. Homey, sobald Homematic-IP-Geräte über Access Point oder HCU dazu sollen |
| **Pro mit Homematic IP** (HCU oder Access Point, Unterputz-Aktoren)     | **HA Green + Nabu Casa**. Ohne Fernbetreuung **HA Green** allein                                                                                                                                                                           | Homey Pro. Umbrel                                                                |
| **Pro nur Shelly** (Unterputz, ohne Homematic)                          | **Homey Pro** oder **HA Green + Nabu Casa**                                                                                                                                                                                                | Umbrel                                                                           |


Shelly, Hue, tado°, Aqara und die übrigen Advanced-Marken laufen auf Homey. Die Grenze ist Homematic IP, nicht das Pro-Modell insgesamt.

## Wann welche Wahl

**HA Green + Nabu Casa** ist die Zentrale für betreute Advanced- und Pro-Anlagen. Pro mit Homematic IP hängt zwingend daran: die Logik liegt in Home Assistant, der Fernzugriff öffnet dieselbe Oberfläche.

Einmalig vor Ort: Nabu-Casa-Konto pro Haus (eigene Mailadresse, ein Abo kann nicht mehrere Häuser), Fernzugriff an, Benutzer `service` als einziger Admin mit Zwei-Faktor, Kunde als Benutzer ohne Admin. Die Remote-Adresse liegt bei uns im Passwortmanager. Der Kunde sieht die Companion-App.

Von unterwegs geht alles, was in der Oberfläche liegt: Automationen, Dashboards, Integrationen, Updates, Add-ons, Wiederherstellung. Vor Ort bleibt Anlernen per Knopfdruck, Endlagen, 230 V, toter Router, Strom oder Internet weg.

**HA Green ohne Nabu Casa**, wenn die Anlage nur im Haus bedient wird und Änderungen bei einem Termin vor Ort passieren. Dieselbe Hardware, derselbe Funktionsumfang im WLAN, kein Abo. Sobald der Kunde oder wir von außen drauf müssen, ist es der Schritt zu Nabu Casa, kein Gerätewechsel.

**Homey Pro** für Advanced und für Pro, wenn fest nur Shelly verbaut ist: Hue, Shelly, tado°, Aqara, FRITZ!DECT, IKEA, SwitchBot, Somfy, Netatmo, Tibber, Z-Wave. Der Kunde will eine fertige App. Fernzugriff und Sprachassistenten sind im Kaufpreis. Für uns: Homey Certified Installer, Zugriff über [installer.homey.app](https://installer.homey.app), der Kunde stimmt per Push zu und kann entziehen. Ein USB-Backup (`.homeyprobackup` über [usb.homey.app](https://usb.homey.app)) einmal bei der Übergabe auf unseren Rechner; das Cloud-Backup lässt sich nicht zu uns herunterladen.

Pro mit Homematic IP (Access Point oder HCU) läuft nicht auf Homey. Dafür ist HA Green die Zentrale, mit Nabu Casa sobald wir von außen betreuen.

**Umbrel mit Home Assistant**, für das eigene System, auf dem neben HA weitere Dienste laufen. Für Kundenanlagen nicht als Basis: kein Add-on-Store, Updates der Box laufen außerhalb von Home Assistant, Fernzugriff auf Umbrel ist Tailscale (eine App extra auf jedem Handy) oder Tor. Eine eingebaute Umbrel-Fernzugriff-Funktion ist angekündigt, aber nicht fertig. Nabu Casa kann zusätzlich nur die HA-Oberfläche öffnen, nicht das restliche Umbrel.

## Was Homey gegenüber Home Assistant nicht abdeckt

Auf beiden laufen die Advanced-Marken aus `produkte-nach-kategorie.md` (Hue, Shelly, tado°, Aqara, FRITZ!, Somfy, Tibber und weitere über App Store bzw. Integration).

Nur Home Assistant trägt sauber:

- Homematic IP über Access Point oder HCU, also Rollladenaktoren, Wandtaster, Heizkörper- und Fußbodenheizung im Pro-Modell.
- Geräte ohne eigene Marken-App: Zigbee über ZHA/Zigbee2MQTT, MQTT, Modbus, ESPHome als Einrichtungsweg.
- Add-ons und frei gebaute Dashboards (Wandtablet).

Homey ist vorn bei eingebautem Z-Wave, 433 MHz (Somfy RTS) und Infrarot, und bei der einfacheren Kunden-App.

## Betreuung, die zum Wartungsvertrag passt

Der optionale Vertrag in `kalkulation.md` liegt bei etwa 500 €/Jahr. Darin ist bei Home Assistant das Nabu-Casa-Abo (75 €/Jahr) enthalten.

- Vertraglich: Fernzugriff nur zur Betreuung, Widerruf zum Vertragsende.
- Feste Runde, zum Beispiel vierteljährlich: Updates, Geräte „nicht verfügbar“, Backup prüfen. Updates nicht blind automatisch einspielen.
- Basic bleibt bei E-Mail-Support. Bei Hue kann der Kunde uns zeitweise als Mitglied einladen und den Zugriff danach entziehen.

