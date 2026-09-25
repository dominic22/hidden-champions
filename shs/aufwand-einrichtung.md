# Aufwand & Dauer der Einrichtung (nach Modell)

Schätzung, wie lange die Einrichtung eines Smart Homes bei uns dauert – aufgeschlüsselt nach unseren drei Modellen (**Basic / Advanced / Pro**, siehe `README.md`) und nach Arbeitsphasen. Grundlage ist ein Beispiel-Szenario mit fester Mengengerüst-Vorgabe.

> **Wichtig:** Es sind **Richtwerte pro Technikereinsatz** unter guten Bedingungen. Reale Streuung ist hoch – v. a. bei Funkstörungen, zickigen Geräten (z. B. Aqara), fehlendem Neutralleiter oder schlechter Zugänglichkeit.

## Annahmen

- Bestand vorhanden (Lampen, Ventile, Rollladenmotoren, Schalterdosen) – keine Neuverlegung von Leitungen.
- Stabile Funkverbindung (Zigbee/Thread/WLAN bzw. HmIP-Funk), Zentrale zentral platziert.
- Ein Techniker vor Ort; beim **Pro-Modell** übernimmt der **Partner-Elektriker** die 230-V-Arbeiten (separates Gewerk, läuft teils parallel).
- Kalibrierfahrten (Heizung/Rollladen) und OTA-Updates laufen **im Hintergrund** und blockieren den Techniker nicht voll.

## Mengengerüst (Beispiel)

| Komponente          | Basic | Advanced | Pro |
| ------------------- | :---: | :------: | :-: |
| 10 Lichter          |  ✅   |    ✅    | ✅  |
| 5 smarte Steckdosen |  –    |    ✅    | ✅  |
| 5 Rollläden         |  –    |    –     | ✅  |
| 5 Heizungen         |  –    |    ✅    | ✅  |
| 15 Automatisierungen|  –    |    ✅    | ✅  |

---

## Richtwerte je Einheit (Bausteine der Schätzung)

| Aufgabe                                                        | Zeit je Einheit | Quelle/Begründung                                                                 |
| ------------------------------------------------------------- | --------------- | --------------------------------------------------------------------------------- |
| **Licht** einbinden (pairen, benennen, Raum zuordnen)         | 3–5 min         | Zigbee: Erkennung 10–60 s + Interview bis ~3 min; Aqara ggf. länger               |
| **Steckdose** einbinden (WLAN/Zigbee/Matter)                  | 3–5 min         | analog Licht                                                                      |
| **Heizungsthermostat** (Adapter, aufschrauben, App, Kalibr.)  | 10–15 min       | tado°: „unter 5 min" bis „~10 min" pro Heizkörper; Kalibrierung ~15 min im Hintergrund |
| **Rollladen – Verdrahtung** (Elektriker, HmIP-FROLL/Shelly)   | 30–45 min       | geübter Handwerker ~30 min hinter Bestands-Taster; mehr ohne N-Leiter/Zugang      |
| **Rollladen – Anlernen/Kalibrieren/Konfig** (unser Teil)      | 5–10 min        | Anlernmodus 3 min + Laufzeit-/Endlagenkalibrierung                                |
| **Automatisierung** anlegen & testen                          | 10–20 min       | einfach→mittel; komplexe Logik (Präsenz, Sonne, Bedingungen) am oberen Rand       |

### System aufsetzen (einmalig je Projekt)

| Modell   | Zentrale / Aufgabe                                                                 | Zeit       |
| -------- | ---------------------------------------------------------------------------------- | ---------- |
| Basic    | Bridge (z. B. Hue) + Konto + App + Firmware-Update                                  | 20–30 min  |
| Advanced | Home Assistant (Green/Mini-PC) + Zigbee/Thread-Stick + Netzwerk + Integrationen/Add-ons + Basis-Dashboard | 2,5–4 h    |
| Pro      | HA-Basis (wie Advanced) + **HCU** einrichten (LAN, App, QR) + HA-Integration (HACS „HomematicIP Local"/Cloud) | 3,5–5 h    |

> HCU allein ist in ~10–20 min eingerichtet; die lokale HA-Anbindung (Aktivierungsschlüssel/Systemtaste) kommt mit ~30–60 min dazu.

---

## Phasen-Schätzung nach Modell

### Basic (10 Lichter, eine Marke, kein Elektriker)

| Phase                        | Aufwand    |
| ---------------------------- | ---------- |
| Evtl. Verdrahtung            | –          |
| System aufsetzen (Bridge/App)| 20–30 min  |
| Komponenten einbinden (10×)  | 30–50 min  |
| Automatisierungen            | – (nur einfache App-Routinen) |
| Übergabe/Einweisung          | 15–20 min  |
| **Summe**                    | **≈ 1–1,5 h** |

> Laut `README.md` gibt es bei Basic „nicht wirklich etwas zu tun" – realistisch ein kurzer Vor-Ort-/Remote-Einsatz plus optionaler E-Mail-Support.

### Advanced (10 Lichter + 5 Steckdosen + 5 Heizungen + 15 Automatisierungen)

| Phase                          | Aufwand      |
| ------------------------------ | ------------ |
| Evtl. Verdrahtung              | – (alles Funk) |
| System aufsetzen (HA + Funk)   | 2,5–4 h      |
| Komponenten einbinden          | 1,5–2,5 h    |
| &nbsp;&nbsp;• 10 Lichter (3–5 min) | 0,5–0,8 h |
| &nbsp;&nbsp;• 5 Steckdosen (3–5 min) | 0,25–0,4 h |
| &nbsp;&nbsp;• 5 Heizungen (10–15 min) | 0,8–1,25 h |
| 15 Automatisierungen (10–20 min) | 2,5–5 h    |
| Übergabe/Einweisung            | 30–45 min    |
| **Summe**                      | **≈ 7–12 h (≈ 1–1,5 Tage)** |

### Pro (10 Lichter + 5 Steckdosen + 5 Rollläden + 5 Heizungen + 15 Automatisierungen)

| Phase                                   | Aufwand      |
| --------------------------------------- | ------------ |
| **Verdrahtung – Elektriker** (5 Rollläden × 30–45 min) | **2,5–4 h (separates Gewerk)** |
| System aufsetzen (HA-Basis + HCU + Integration) | 3,5–5 h |
| Komponenten einbinden (unser Teil)      | 2–3,5 h      |
| &nbsp;&nbsp;• 10 Lichter                | 0,5–0,8 h    |
| &nbsp;&nbsp;• 5 Steckdosen              | 0,25–0,4 h   |
| &nbsp;&nbsp;• 5 Rollläden (Anlernen/Kalibr.) | 0,4–0,8 h |
| &nbsp;&nbsp;• 5 Heizungen               | 0,8–1,25 h   |
| 15 Automatisierungen (10–20 min)        | 2,5–5 h      |
| Übergabe/Einweisung                     | 45–60 min    |
| **Summe (ohne Elektriker)**             | **≈ 9–14 h (≈ 1,5–2 Tage)** |
| **+ Elektriker separat**                | **≈ 2,5–4 h** |

---

## Zusammenfassung

| Modell   | Umfang (Beispiel)                                   | Realistische Gesamtdauer                    |
| -------- | --------------------------------------------------- | ------------------------------------------- |
| Basic    | 10 Lichter                                          | **≈ 1–1,5 h**                               |
| Advanced | + 5 Steckdosen, 5 Heizungen, 15 Automatisierungen   | **≈ 7–12 h (1–1,5 Tage)**                   |
| Pro      | + 5 Rollläden (verdrahtet), 15 Automatisierungen    | **≈ 9–14 h eigene Arbeit + 2,5–4 h Elektriker (1,5–2 Tage)** |

**Haupttreiber des Aufwands:**

1. **Automatisierungen** – bei 15 Stück oft der größte Einzelposten (2,5–5 h).
2. **System-Setup** – Home Assistant/HCU-Basis kostet mehrere Stunden, unabhängig von der Gerätezahl.
3. **Verdrahtung (nur Pro)** – Elektrikerzeit skaliert linear mit der Zahl der Rollläden/Aktoren.
4. **Heizung** – pro Gerät teurer als Licht/Steckdose (Adapter + Kalibrierung).

## Quellen (Richtwerte)

- Zigbee-Pairing in Home Assistant/ZHA: home-assistant.io (ZHA), smarthome.com.au, smarthomeassistant.co.uk
- HmIP-Rollladenaktor (HmIP-FROLL) Montage/Anlernen: digitaldad.de, homematic-ip.com (Bedienungsanleitung)
- tado° Thermostat Montage/Einrichtung: gamestar.de, smarthomelabor.de, technikkram.net
- HCU-Einrichtung & HA-Integration: elv.com (ELVjournal), raspberry.tips, simon42-Community
