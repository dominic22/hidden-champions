# Hardware-/Komponentenkosten (Stand 2026)

Recherchierte **Geräte-/Materialpreise** für unsere spezifischen Modelle. Ergänzt die Dienstleistungs-Kalkulation in `kalkulation.md` (dort ist Hardware **nicht** enthalten). Gleiches Beispiel-Mengengerüst: 10 Lichter, 5 Steckdosen, 5 Rollläden, 5 Heizungen.

> **Alle Preise ca.-Endkundenpreise inkl. MwSt.** (Momentaufnahme 2026, Straßenpreis/UVP). Schwanken je Händler, Variante und Aktion. Ohne Versand.

## Zentrale / Hub

| Modell   | Zentrale                              | Preis ca.   | Quelle/Hinweis                                   |
| -------- | ------------------------------------- | ----------- | ------------------------------------------------ |
| Basic    | Philips Hue Bridge                    | 70 €        | philips-hue.com (69,99 €)                        |
| Advanced | Home Assistant Green + Connect ZBT-2  | ~224 €      | Green ~179 € + Zigbee/Thread-Stick ~45 €         |
| Advanced | (Alt.) Homey Pro                      | ~400 €      | Funkstandards eingebaut                          |
| Pro      | Homematic IP Home Control Unit (HCU1) | ~290 €      | reichelt/Amazon 290–300 €, UVP 299,95 €          |
| Pro      | (günstiger) HmIP Access Point (HAP)   | ~50 €       | UVP 49,95 €                                      |
| Advanced | (opt.) Aqara Hub E1                   | 23–32 €     | Zigbee, Matter-Brücke; comparu ab 22,95 €        |
| Advanced | (opt.) Aqara Hub M100                 | 17–30 €     | Matter + Thread, max. 20+20 Geräte               |
| Advanced | (opt.) Aqara Hub M2                   | ~50 €       | Zigbee + IR + Ethernet; comparu ab 47,30 €       |
| Advanced | (opt.) Aqara Hub M200                 | ~60 €       | Matter + Thread + IR + PoE; comparu ab 59,95 €   |
| Advanced | (opt.) Aqara Hub M3                   | 105–120 €   | Edge-Hub, 127+127 Geräte; heise ab 103,95 €      |

## Licht (je Leuchtmittel/Kanal)

| Variante                                | Preis ca. je Stück | Quelle/Hinweis                                       |
| --------------------------------------- | ------------------ | ---------------------------------------------------- |
| Philips Hue E27 White Ambiance          | ~33 €              | Geizhals ab 32,99 €                                  |
| Philips Hue E27 White & Color           | 65–80 €            | philips-hue.com (1100 lm 64,99 €, 1600 lm 79,99 €)   |
| WiZ / Budget-Zigbee (Innr, LEDVANCE)    | 10–25 €            | ohne Bridge (WiZ WLAN)                               |
| Pro: Shelly Dimmer 2 / Gen4 (Unterputz) | 19–44 €            | reichelt/omg/mex – pro Lichtkreis, nicht pro Lampe   |

## Steckdosen (je Stück)

| Variante                          | Preis ca. | Quelle/Hinweis                     |
| --------------------------------- | --------- | ---------------------------------- |
| Shelly Plus Plug S (WLAN, Messung)| ~18 €     | Kelkoo ab 17,84 €                  |
| Meross / TP-Link Tapo (Matter/WLAN)| 10–20 €  | Budget-Segment                     |
| AVM FRITZ!DECT 200 (Messung)      | ~43 €     | ab 43,25 €                         |
| Pro: Shelly Plus 2PM (Unterputz)  | 23–40 €   | reichelt 22,95–39,90 €             |
| Pro: HmIP Schalt-Mess-Aktor UP    | ~50 €     | HmIP-Preisliste                    |

## Rollläden (je Antrieb, Pro)

| Variante                             | Preis ca. | Quelle/Hinweis                        |
| ------------------------------------ | --------- | ------------------------------------- |
| Homematic IP Rollladenaktor HmIP-FROLL| ~56 €    | selfio 55,95 € (UVP 59,95 €)          |
| Shelly Plus 2PM (Rollladenmodus)     | 23–40 €   | reichelt                              |
| HmIP Rollladenaktor Markenschalter (BROLL-2)| ~59 € | HmIP-Preisliste 58,78 € netto*      |

## Heizung (je Heizkörperthermostat)

| Variante                        | Preis ca. je Stück | Quelle/Hinweis                                  |
| ------------------------------- | ------------------ | ----------------------------------------------- |
| tado° X Heizkörperthermostat    | 53–100 €           | Geizhals ab 52,99 €, UVP 99,99 €. Bridge X, wenn die tado-App genutzt wird |
| tado° X Bridge (einmalig)       | ~55–70 €           | Shop 54,99 €, UVP 69,99 €. Entfällt bei Eve; bei tado° X siehe Vergleich in `produkte-nach-kategorie.md` |
| tado° V3+ Zusatzthermostat      | ~90 €              | nur Bestand, Internet Bridge Pflicht, shop.tado.com |
| Eve Thermo (Matter/Thread)      | ~80 €              | UVP 79,95 €. Keine eigene Bridge, kein Abo      |
| AVM FRITZ!DECT 301/302          | ~55 €              | im FRITZ!-Umfeld                                |
| Pro: HmIP Heizkörper-/FBH-Aktor | 40–70 €            | über HCU/AP                                     |

---

## Hardware-Summen je Modell (Beispiel-Mengengerüst)

### Basic – 10 Lichter + Hue Bridge

| Position                   | Menge | Einzel ca. | Summe ca.   |
| -------------------------- | :---: | ---------- | ----------- |
| Hue Bridge                 | 1     | 70 €       | 70 €        |
| Hue Lampen (White→Color)   | 10    | 33–65 €    | 330–650 €   |
| **Hardware gesamt**        |       |            | **≈ 400–720 €** |

### Advanced – Zentrale + 10 Lichter + 5 Steckdosen + 5 Heizungen

Konkret berücksichtigte Komponenten (Funk, herstellerübergreifend über Home Assistant):

| Position                                          | Menge | Einzel ca. | Summe ca.   |
| ------------------------------------------------- | :---: | ---------- | ----------- |
| Zentrale: **HA Green + Connect ZBT-2** (Zigbee/Thread) | 1  | 224 €      | 224 €       |
| Licht: **Zigbee/Matter-Lampen gemischt** (z. B. Hue White, IKEA, Innr) | 10 | 15–35 € | 150–350 € |
| Steckdosen: **Meross/TP-Link Tapo (Matter)** oder **Shelly Plus Plug S** | 5 | 15–25 € | 75–125 € |
| Heizung: **tado° X** *oder* **Eve Thermo** (Matter) | 5     | 55–90 €    | 275–450 €   |
| Heizung-Zentrale: **tado° Bridge X** (nur tado° X mit tado-App; Eve ohne) | 1 | ~55–70 € | 0–70 € |
| **Hardware gesamt**                               |       |            | **≈ 725–1.220 €** |

> **Auslegung Advanced:** alles **funkbasiert, kein Elektriker**. Eve Thermo hängt direkt an der Zentrale (Thread Border Router), ohne Zusatz-Bridge und ohne Abo. tado° X ebenso per Matter; die Bridge X kommt dazu, wenn die tado-App laufen soll. AI Assist (3,99 €/Monat oder 29,99 €/Jahr) ist optional. Sensoren/Taster sind hier **nicht** eingerechnet (separat).

### Pro – HCU + 10 Lichter + 5 Steckdosen + 5 Rollläden + 5 Heizungen

Feste Installation mit **Marken-Unterputzkomponenten (Homematic IP)** statt Budget-Funk. Preise am **oberen Rand** angesetzt, inkl. der in der Praxis nötigen Zusatzteile (Wandtaster, Kleinmaterial):
w
| Position                                        | Menge | Einzel ca. | Summe ca.   |
| ----------------------------------------------- | :---: | ---------- | ----------- |
| Homematic IP HCU1                               | 1     | 290 €      | 290 €       |
| Licht: HmIP Dimmaktor UP (+ Wandtaster)         | 10    | 55–70 €    | 550–700 €   |
| Steckdosen: HmIP Schalt-Mess-Aktor UP           | 5     | 50–65 €    | 250–325 €   |
| Rollläden: HmIP-FROLL **+ Wandtaster**          | 5     | 65–90 €    | 325–450 €   |
| Heizung: HmIP Heizkörper-/FBH-Aktor (+ Raumthermostat) | 5 | 70–90 €    | 350–450 €   |
| **Hardware gesamt**                             |       |            | **≈ 1.765–2.215 €** |

> **Auslegung Pro:** Homematic IP als DE-Standard für feste Installation. Pro Rollladen/Licht kommt zum Aktor meist ein **Wandtaster** (~40–50 €) dazu, bei Heizung ggf. ein **Raumthermostat** – deshalb liegen die Positionspreise deutlich über den nackten Aktorpreisen der Einzelliste oben. Shelly wäre günstiger (15–40 €/Modul), ist aber die WLAN-Budget-Variante, nicht der Pro-Standard.

---

## Übersicht Hardware (nur Material)

| Modell   | Hardware ca. (inkl. MwSt.) |
| -------- | -------------------------- |
| Basic    | **≈ 400–720 €**            |
| Advanced | **≈ 725–1.220 €**          |
| Pro      | **≈ 1.765–2.215 €**        |

**Hinweise:**

- **Gesamtkosten = Hardware (diese Datei) + Dienstleistung (`kalkulation.md`) + ggf. Elektriker (nur Pro).** Marktüblich machen Geräte 50–70 % der Gesamtkosten aus.
- **Nicht enthalten:** Kleinmaterial (Unterputzdosen, Klemmen), Versand, Sensoren, Taster/Fernbedienungen, Dashboards-Tablet.
- **Pro:** Straßenpreis inkl. MwSt.; die HmIP-Fachhandwerks-Preisliste (mit \* markiert) sind Nettopreise – im Einkauf günstiger.
- Für ein Festpreisangebot Hardware am **oberen Rand** kalkulieren (Preisschwankungen, Aufschlag/Marge).

## Quellen

- Hue Bridge/Lampen: philips-hue.com, geizhals.de
- Aqara-Hubs: aqara.com (M200-Vergleichstabelle), heise Preisvergleich (M3), comparu.de (E1, M2, M100, M200), Stand 2026
- HA Green / ZBT-2: raspberry.tips (Hardware-Vergleich 2026)
- Homematic IP HCU1/HAP/FROLL: reichelt.de, kelkoo.de, selfio.de, HmIP-Produktpreisliste (03/2026)
- Shelly (2PM, Dimmer, Plug S): reichelt.de, omg.de, mex.de, kelkoo.de
- Steckdosen (FRITZ!DECT 200): Preisvergleich; tado° X/V3+/Eve/FRITZ!DECT 301: shop.tado.com, tado.com, geizhals.de
