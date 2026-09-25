# Smart-Home-Möglichkeiten nach Kategorie (ohne KNX)

Überblick über die Produkte, die wir je Kategorie anbieten – geordnet nach unseren drei Modellen. **KNX ist bewusst ausgeklammert** (zu teuer, planungs- und elektrikerintensiv, passt nicht zu unserem Plug-&-Play-/Funk-Ansatz).

## Unsere Modelle (Kurzüberblick)

- **Basic (eine Marke, nur Licht):** Reine **Lichtsteuerung mit einem einzigen Anbieter/Ökosystem** (z. B. nur Philips Hue). Funk/WLAN, kein Elektriker, **keine übergreifende Zentrale, kein Home Assistant**.
- **Advanced (Zentrale, mehrere Hersteller):** Ab hier **herstellerübergreifend** – mehrere Marken laufen über eine Zentrale (**Home Assistant** oder **Homey Pro**) via Zigbee/Matter/Thread. Erst hier kommen weitere Gewerke (Heizung, Sensoren, Steckdosen, Rollläden) smart dazu.
- **Pro (feste Installation):** Unterputz-Aktoren/Relais, 230 V, Montage durch eine Elektrofachkraft.

Faustregel: **Funk zuerst.** Wo möglich Funk-/WLAN-Komponenten (Basic/Advanced), nur wo nötig feste Installation (Pro).

---



## 1. Licht



### Basic (ein Anbieter, nur Licht)

**Genau ein Ökosystem wählen** – nicht mischen (Mischen = Advanced). Kein Home Assistant / keine übergreifende Zentrale.

- **Philips Hue** (Zigbee, Hue Bridge) – Referenz für Zuverlässigkeit, große Auswahl.
- **WiZ** (WLAN, Signify) – ohne Bridge, günstiger Einstieg.
- **Nanoleaf Essentials** (Matter/Thread) – Lampen & Panels.
- **LEDVANCE Smart+** *oder* **Innr** *oder* **Sengled** *oder* **Govee** – preiswerte Leuchtmittel.

> Steuerung nur in der App/Bridge des **einen** gewählten Anbieters. Sobald du Marken mischst oder andere Gewerke smart machst → **Advanced**.



### Ergänzung ohne Elektriker (Bestandslampen smart machen)

- **Smarte Leuchtmittel** in vorhandene Fassungen (E27/E14/GU10).
- **Schalter fixieren + Funk-Taster** über Abdeckung (siehe `schalterabdeckungen.md`), damit die Lampe dauerhaft Strom hat.
- **Hue Wall Switch Module** / **Friends of Hue**-Taster für vorhandene Schalterstellen.



### Advanced (in der Zentrale vereint)

- Beliebige Zigbee-/Matter-Leuchtmittel gemischt (Hue, IKEA, Innr …) in einer App.
- Funk-Taster & -Fernbedienungen (Hue, IKEA Rodret/Styrbar, Aqara) als Auslöser.



### Pro (feste Installation)

- **Shelly Dimmer / Dimmer-Modul** hinter dem vorhandenen Schalter → normale Lampen bleiben dimmbar.
- **Homematic IP** Schalt-/Dimmaktoren Unterputz.

---



## 2. Heizung

> Fokus auf Bestand ohne KNX: Heizkörper-Thermostate (Funk) und Fußbodenheizung/Warmwasser über Relais.



### Advanced (Funk, in der Zentrale)

> **Standard hier: Heizkörperthermostate** (Funk-Ventilantriebe, ohne Elektriker) – zusätzlich Raumthermostate/-fühler möglich.

- **tado°** – Heizkörper-Thermostate & Raumthermostate, Zeit-/Geofencing, App.
- **AVM FRITZ!DECT 301/302** – solide im FRITZ!-Umfeld.
- **Aqara**, **Bosch Smart Home**, **Homematic IP** (Funk) – Heizkörperthermostate mit Zigbee/eigenem Funk.
- **Eve Thermo** (Matter/Thread) – ohne separate Bridge nutzbar.

Steuerzentrale: In **Advanced** laufen die Thermostate mit in Home Assistant/Homey (Zeitpläne, Präsenz, Fenster-offen-Erkennung).

### Pro (feste Installation)

Je nach Heizungsart **entweder … oder**:

- **Heizkörper:** **Homematic IP** Heizkörperthermostate (motorische Ventilantriebe am Heizkörper).
- **Fußbodenheizung/Nassräume:** **Homematic IP** Raumthermostate + FBH-Aktoren am Verteiler.
- **Shelly** (z. B. Plus 1) zum Schalten von Stellantrieben/Umwälzpumpe (durch Elektrofachkraft).

---



## 3. Sensoren

Rein per Funk, aber **ab Advanced** – Sensoren brauchen die Zentrale (Home Assistant/Homey), um Aktionen auszulösen. Sie sind der „Auslöser" für Automationen – je nach Sensortyp lassen sich Licht, Heizung, Rollläden, Meldungen usw. steuern. (Ausnahme: ein Sensor im selben Licht-Ökosystem, z. B. Hue Motion → Hue, funktioniert auch ohne Zentrale.)

### Sicherheit & Zutritt

- **Tür-/Fensterkontakte:** Aqara, Bosch Smart Home, Homematic IP, IKEA Parasoll.
- **Bewegung:** Aqara Motion, Philips Hue Motion, IKEA Vallhorn.
- **Präsenz (mmWave/Radar):** Aqara FP2, Aqara Presence FP1E, SwitchBot Human Detection – erkennt auch ruhende Personen (kein „Licht geht aus, wenn man still sitzt").
- **Erschütterung/Vibration:** Aqara Vibration – für Fenster, Türen, Tresor, Briefkasten.
- **Glasbruch:** Bosch Smart Home, Homematic IP (akustisch).
- **Kamera/Video:** Reolink, Ring, Aqara Kameras (mit Bewegungs-/Personenerkennung).



### Klima & Umwelt

- **Temperatur/Luftfeuchte:** Aqara, SwitchBot Meter, Eve, Homematic IP.
- **Luftqualität/CO₂/VOC:** Aqara TVOC, Netatmo, Eve, Airthings.
- **Helligkeit/Lux:** Aqara (oft im Bewegungssensor integriert), Hue Motion (mit Lux) – für tageslichtabhängiges Licht/Rollläden.
- **Feinstaub/Radon:** Airthings (spezieller Bedarf).



### Wasser & Gefahr

- **Wasser/Leckage:** Aqara Water Leak, Homematic IP Wassersensor.
- **Rauch/Feuer:** Bosch Smart Home, Homematic IP (funkvernetzt, Alarmweiterleitung).
- **CO (Kohlenmonoxid):** Homematic IP, X-Sense.



### Verbrauch & Technik

- **Strom-/Energiemessung:** über Mess-Steckdosen (FRITZ!DECT 200, Aqara Plug) oder Shelly PM (Pro).
- **Zählerauslesung:** Lesekopf für Strom-/Gaszähler (z. B. Tibber Pulse, IR-Lesekopf mit Home Assistant).
- **Bodenfeuchte/Pflanzen & Garten:** Ecowitt/Xiaomi Pflanzensensoren, Bodenfeuchte-Fühler.
- **Wetterstation:** Netatmo, Ecowitt – Wind/Regen für Rollladen-Automationen (z. B. Rollläden bei Wind hochfahren).



### Bedienung (Taster/Fernbedienungen als „Auslöser")

- **Funk-Taster/Buttons:** Aqara Button, Hue Smart Button, IKEA Rodret/Styrbar, SwitchBot – technisch keine Messsensoren, aber der häufigste manuelle Trigger.

Anbindung: Zigbee/Matter/Thread über die **Advanced-Zentrale**. Hinweis: Für ruhende Präsenz **mmWave/Radar** statt klassischem PIR wählen.

---



## 4. Steckdosen



### Advanced (Zentrale, Zigbee/Matter/WLAN)

- **WLAN-Steckdosen:** Meross, TP-Link Tapo, AVM FRITZ!DECT 200/210 (mit Messfunktion).
- **Matter-Steckdosen:** Meross, Tapo (Matter) – direkt in Apple/Google/Alexa.
- **Zigbee-Zwischenstecker:** Aqara, IKEA Inspelning (mit Messung), Innr.
- Verbrauchsmessung & Automationen (z. B. „Waschmaschine fertig") zentral in Home Assistant/Homey.



### Pro (fest, Unterputz)

- **Shelly Plus 1PM / 1** hinter der Steckdose/Leitung – schalten & messen ohne sichtbaren Adapter.
- **Homematic IP** Schalt-Mess-Aktoren Unterputz.

---



## 5. Rollläden



### Advanced (Funk-Antriebe + Zentrale, ohne Elektriker wenn Funk-Motor vorhanden)

- **Funk-Handsender/Bridges** wenn der Antrieb bereits Funk kann (z. B. Somfy RTS/io über **Somfy TaHoma/Connexoon**).
- **SwitchBot** für Ketten-/Schnurbehänge und einfache Fälle (kein Rollladen-Ersatz, aber „ohne Eingriff").
- **Somfy io/Zigbee**-Antriebe in Home Assistant/Homey.
- Zeit-/Sonnenstands- und Sensor-Automationen (Fensterkontakt, Sonne, Wind).



### Pro (feste Installation – unser Standard bei Bestands-Rollläden)

- **Homematic IP** Unterputz-Rollladenaktor + Wandtaster (klassisch, zuverlässig).
- **Shelly Plus 2PM** im Rollladenmodus hinter dem vorhandenen Schalter.
- Montage/Anschluss an 230 V durch eine **Elektrofachkraft**.

---



## 6. Systeme im Überblick

Verbreitung und Bewertung grob eingeschätzt für den DE-Markt; Preise sind ca.-Werte (Stand 2026) und schwanken je nach Händler und Variante.

### Basic (ein Anbieter, nur Licht)

Preis ca. **je Leuchtmittel** bzw. **Bridge**, wo relevant. **Nur ein Anbieter** – nicht mischen.


| System                                | Typ/Funk            | Verbreitung (DE) | Bewertung | Preis ca.                   | Anmerkung                                                   |
| ------------------------------------- | ------------------- | ---------------- | --------- | --------------------------- | ----------------------------------------------------------- |
| **Philips Hue**                       | Zigbee + Bridge     | sehr hoch        | ★★★★★     | Lampe 20–60 €, Bridge ~60 € | Referenz für Licht: stabil, große Auswahl; Bridge empfohlen |
| **WiZ**                               | WLAN                | mittel–hoch      | ★★★★☆     | Lampe 10–25 €               | Ohne Bridge, günstig; WLAN-basiert                          |
| **Nanoleaf**                          | Matter/Thread, WLAN | mittel           | ★★★★☆     | 20–70 €                     | Lampen & Panels, gute Optik; Matter-tauglich                |
| **LEDVANCE / Innr / Govee / Sengled** | Zigbee / WLAN       | mittel           | ★★★☆☆     | Lampe 8–20 €                | Preiswerte Leuchtmittel, Qualität durchwachsen              |


> Nicht mehr „Basic": Marken wie **Meross, TP-Link Tapo, tado°, AVM FRITZ!DECT** (Stecker/Heizung) und **Hubs** (Amazon Echo, SmartThings, Aqara Hub) gehören ab **Advanced** – sie sind entweder Nicht-Licht-Gewerke oder herstellerübergreifende Zentralen.



### Advanced (herstellerübergreifende Zentrale)

Preis ca. für die **Zentrale/Hardware** (ohne angebundene Funk-Komponenten).


| System                                | Typ                       | Verbreitung (DE)     | Bewertung | Preis ca.          | Anmerkung                                                      |
| ------------------------------------- | ------------------------- | -------------------- | --------- | ------------------ | -------------------------------------------------------------- |
| **Home Assistant (Green)**            | Open Source, lokal        | hoch, stark wachsend | ★★★★★     | ~100 €             | Fertige Box; maximale Flexibilität, große Community            |
| **Home Assistant (Yellow / Mini-PC)** | Open Source, lokal        | hoch                 | ★★★★★     | 150–300 €          | Mit Zigbee/Thread-Funk onboard bzw. eigener Mini-PC            |
| **Zigbee-/Thread-Stick** (Ergänzung)  | z. B. SkyConnect/Sonoff   | hoch                 | ★★★★☆     | 20–40 €            | USB-Funk-Adapter für HA/ioBroker, wenn nicht onboard           |
| **Samsung SmartThings**               | kommerziell (Cloud/lokal) | mittel–hoch          | ★★★★☆     | 60–130 €           | Einfacher Einstieg, breite Matter-Unterstützung                |
| **Homey Pro**                         | kommerziell, lokal        | mittel               | ★★★★☆     | ~400 €             | Sehr viele Funkstandards eingebaut, poliertes UI               |
| **Hubitat Elevation**                 | kommerziell, lokal        | Nische               | ★★★★☆     | ~150 €             | Lokal, zuverlässig; kleinere Community in DE                   |
| **ioBroker / openHAB**                | Open Source, lokal        | y                    | ★★★★☆     | Hardware ~80–200 € | Sehr mächtig, steilere Lernkurve; läuft z. B. auf Raspberry Pi |
| **Aqara Hub (M2/M3)**                 | Zigbee + Matter/HomeKit   | mittel               | ★★★★☆     | Hub 40–70 €        | Leichte Zentrale, exportiert per Matter; guter Einstieg        |
| **Amazon Echo (Hub)**                 | Matter/Thread/Zigbee      | hoch                 | ★★★☆☆     | 60–130 €           | Bequemer Einstiegs-Hub, aber cloud-lastig                      |


**Herstellerübergreifend anbindbare Komponenten** (laufen über die Zentrale, siehe Gewerke oben): tado° & AVM FRITZ!DECT (Heizung/Stecker), Meross & TP-Link Tapo (Stecker), Aqara/Bosch/Homematic IP (Sensoren), Somfy (Rollläden).

### Pro (feste Installation, ohne KNX)

Preis ca.-Werte **pro Unterputz-Modul/Aktor** (ohne Montage).


| System                         | Typ/Funk                         | Verbreitung (DE)          | Bewertung | Preis ca. je Modul | Anmerkung                                                     |
| ------------------------------ | -------------------------------- | ------------------------- | --------- | ------------------ | ------------------------------------------------------------- |
| **Shelly**                     | WLAN (Matter kommend)            | sehr hoch, stark wachsend | ★★★★☆     | 15–35 €            | Günstig, lokal steuerbar, riesige Auswahl; WLAN-Last beachten |
| **Homematic IP**               | eigener Funk 868 MHz             | hoch (DE-Standard)        | ★★★★☆     | 40–70 €            | Sehr zuverlässig, viele Aktoren; Zentrale (AP/CCU3) nötig     |
| **Fibaro**                     | Z-Wave                           | hoch (etabliert)          | ★★★★☆     | 45–75 €            | Hochwertige Klassiker (Dimmer 2, Roller Shutter)              |
| **Sonoff (ITEAD)**             | WLAN / Zigbee                    | hoch (DIY-Szene)          | ★★★☆☆     | 6–20 €             | Sehr günstig; mit ESPHome/Tasmota lokal, sonst eWeLink-Cloud  |
| **Tuya / Moes / Nous**         | Zigbee / WLAN                    | hoch (Budget)             | ★★★☆☆     | 8–20 €             | Sehr günstig, große Auswahl; Qualität/Firmware schwankt       |
| **ABB/Busch-Jaeger free@home** | eigenes System (Funk/verdrahtet) | mittel–hoch               | ★★★★☆     | 80–150 € + SysAP   | KNX-Alternative, komfortabel; höhere Systemkosten             |
| **Schneider Wiser**            | Zigbee                           | mittel                    | ★★★★☆     | 40–80 €            | Solide Marken-Aktoren, gute HA-Anbindung                      |
| **Qubino**                     | Z-Wave                           | mittel                    | ★★★★☆     | 45–70 €            | Besonders kleine Module – gut für enge Dosen                  |
| **Aeotec**                     | Z-Wave                           | mittel                    | ★★★★☆     | 40–65 €            | Nano-Serie, breite Kompatibilität                             |
| **Gira / JUNG (eNet/System)**  | eigenes System                   | mittel                    | ★★★★☆     | 80–150 €+          | Hochwertige Ausstattung, gehobenes Preissegment               |
| **Ubisys**                     | Zigbee                           | Nische / Profi            | ★★★★★     | 60–110 €           | Premium „Made in Germany", top für Home Assistant; teuer      |


**Einordnung für uns:**

- **Günstig & flexibel:** Shelly (WLAN) oder Sonoff (WLAN/Zigbee).
- **Sauber ins Zigbee-Setup der Advanced-Zentrale:** Ubisys (Premium) oder Schneider Wiser.
- **Klassisch fest mit eigenem Funk:** Homematic IP oder Z-Wave (Fibaro/Qubino/Aeotec).
- **KNX-Alternative „fest verdrahtet":** ABB/Busch-Jaeger free@home (höhere Systemkosten).

---



## Schnellauswahl


| Kategorie  | Basic (ein Anbieter, nur Licht)    | Advanced (Zentrale, Zigbee/Matter)    | Pro (fest, 230 V)                       |
| ---------- | ---------------------------------- | ------------------------------------- | --------------------------------------- |
| Licht      | Hue **oder** WiZ **oder** Nanoleaf | Zigbee/Matter-Lampen gemischt         | Shelly Dimmer, Homematic IP Aktor       |
| Heizung    | – (ab Advanced)                    | Heizkörperthermostate (tado°/FRITZ!DECT/Eve) zentral geregelt | Heizkörper- **oder** Raumthermostate (Homematic IP), Shelly |
| Sensoren   | – (ab Advanced)                    | Aqara/Bosch/HmIP zentral ausgewertet  | funkvernetzte Rauch-/Wassermelder       |
| Steckdosen | – (ab Advanced)                    | Meross/Tapo/Aqara-Stecker in Zentrale | Shelly 1PM, Homematic IP Unterputz      |
| Rollläden  | – (ab Advanced)                    | Somfy io/Zigbee in Zentrale           | Homematic IP Rollladenaktor, Shelly 2PM |




## Hinweise

- **Kein KNX:** bewusst ausgeklammert – wir setzen auf Funk (Zigbee/Matter/Thread/WLAN) und Unterputz-Relais.
- **Funk zuerst:** feste Installation (Pro) nur, wo Funk nicht sinnvoll ist (Rollläden, feste Wandsteuerung, FBH).
- **Kompatibilität prüfen:** Ökosystem (Apple/Google/Alexa) und Funkstandard (Zigbee vs. Matter/Thread) vorab abstimmen.
- **230 V nur mit Elektrofachkraft:** alle Pro-Komponenten werden fachgerecht montiert.

