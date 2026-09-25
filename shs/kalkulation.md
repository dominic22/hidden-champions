# Preis-Kalkulation je Modell (Stundensatz 70 €)

Kalkulation der **Dienstleistungskosten** (Einrichtung/Konfiguration) auf Basis der Aufwandsschätzung in `aufwand-einrichtung.md`. Beispiel-Mengengerüst: 10 Lichter, 5 Steckdosen, 5 Rollläden, 5 Heizungen, 15 Automatisierungen (Verteilung je Modell siehe unten).

## Annahmen

- **Stundensatz: 70 €/h (netto)** für unsere Einrichtung/Konfiguration.
- **Hardware/Material nicht enthalten** (Lampen, Zentrale, Aktoren, Thermostate etc. separat).
- **Pro-Modell:** die 230-V-Verdrahtung macht der **Partner-Elektriker** und rechnet separat ab (Marktüblich 2026: ~65–90 €/h netto für Smart-Home/Meisterbetrieb). Unten mit 70 €/h als Orientierung gerechnet.
- Brutto = netto × 1,19 (19 % MwSt.).
- Stunden = Richtwerte aus `aufwand-einrichtung.md` (gute Bedingungen, ein Techniker).

---

## Basic (10 Lichter)

| Phase                         | Stunden    | Kosten (70 €/h) netto |
| ----------------------------- | ---------- | --------------------- |
| Evtl. Verdrahtung             | –          | –                     |
| System aufsetzen (Bridge/App) | 0,3–0,5 h  | 21–35 €               |
| Komponenten einbinden (10×)   | 0,5–0,8 h  | 35–56 €               |
| Automatisierungen             | –          | –                     |
| Übergabe/Einweisung           | 0,25–0,3 h | 18–21 €               |
| **Summe**                     | **1–1,5 h**| **70–105 € netto**    |
| **Brutto (inkl. 19 %)**       |            | **83–125 €**          |

---

## Advanced (10 Lichter + 5 Steckdosen + 5 Heizungen + 15 Automatisierungen)

| Phase                          | Stunden     | Kosten (70 €/h) netto |
| ------------------------------ | ----------- | --------------------- |
| Evtl. Verdrahtung              | – (Funk)    | –                     |
| System aufsetzen (HA + Funk)   | 2,5–4 h     | 175–280 €             |
| Komponenten einbinden          | 1,5–2,5 h   | 105–175 €             |
| Automatisierungen (15×)        | 2,5–5 h     | 175–350 €             |
| Übergabe/Einweisung            | 0,5–0,75 h  | 35–53 €               |
| **Summe**                      | **7–12 h**  | **490–840 € netto**   |
| **Brutto (inkl. 19 %)**        |             | **583–1.000 €**       |

---

## Pro (10 Lichter + 5 Steckdosen + 5 Rollläden + 5 Heizungen + 15 Automatisierungen)

| Phase                                | Stunden      | Kosten (70 €/h) netto |
| ------------------------------------ | ------------ | --------------------- |
| System aufsetzen (HA-Basis + HCU)    | 3,5–5 h      | 245–350 €             |
| Komponenten einbinden (unser Teil)   | 2–3,5 h      | 140–245 €             |
| Automatisierungen (15×)              | 2,5–5 h      | 175–350 €             |
| Übergabe/Einweisung                  | 0,75–1 h     | 53–70 €               |
| **Summe (unsere Arbeit)**            | **9–14 h**   | **630–980 € netto**   |
| **Brutto (inkl. 19 %)**              |              | **750–1.166 €**       |
| *+ Elektriker (5 Rollläden), separat*| *2,5–4 h*    | *175–280 € netto*     |
| **Gesamt inkl. Elektriker (netto)**  |              | **≈ 805–1.260 €**     |

> Elektrikersatz ist als Orientierung mit 70 €/h gerechnet; je nach Betrieb/Region eher 65–90 €/h netto. Anfahrt/Material kommen hinzu.

---

## Übersicht

| Modell   | Stunden (eigene Arbeit) | Netto (70 €/h)   | Brutto (inkl. 19 %) |
| -------- | ----------------------- | ---------------- | ------------------- |
| Basic    | 1–1,5 h                 | 70–105 €         | 83–125 €            |
| Advanced | 7–12 h                  | 490–840 €        | 583–1.000 €         |
| Pro      | 9–14 h (+2,5–4 h Elektriker) | 630–980 € (+175–280 €) | 750–1.166 € (+ Elektriker) |

**Hinweise zur Angebotslegung:**

- Reine **Zeitabrechnung** vs. **Festpreis-Paket**: Für ein Festpreis-Paket den oberen Rand der Spanne als Puffer nehmen (Funkstörungen, zickige Geräte).
- **Erstberatung/Aufnahme** vor Ort ggf. als Pauschale (marktüblich ~15–140 €), bei Auftrag anrechenbar.
- **Hardware** immer getrennt ausweisen (bei uns Aufpreis/Weiterberechnung).
- Optionaler **Support-/Wartungsvertrag** (marktüblich ~500 €/Jahr) als Zusatzangebot.
