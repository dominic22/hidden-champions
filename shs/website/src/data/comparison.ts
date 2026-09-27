// Kostenvergleich für eine Referenzwohnung (90 m², 4 Zimmer).
// Alle Preise sind Richtwerte (Stand 2026) und dienen der Orientierung.
// Recherche-Quellen: smart-home-feeling.de, smartknx.eu, blauarbeit.de,
// homematic-ip.com Preisliste 03/2026, technikkram.net.

export type ComparisonAccent = "sage" | "butter" | "sky" | "peach";

export interface ComparisonSystem {
  id: string;
  name: string;
  tagline: string;
  accent: ComparisonAccent;
  highlight?: boolean;
  reference?: boolean;
}

export interface ComparisonRow {
  label: string;
  values: (string | string[])[];
  highlightRow?: boolean;
}

// Kurzbeschreibung des Referenzprojekts, damit die Zahlen
// nachvollziehbar bleiben.
export const referenceScope: string[] = [
  "ca. 5 Räume bzw. vergleichbare Gewerbefläche",
  "ca. 8 steuerbare Punkte (Rollläden, Tore, Zugänge)",
  "ca. 7 Heizkreise",
  "ca. 12–15 Lichtpunkte",
];

// Spalten = Systeme. `highlight` markiert unser meistgewähltes Modell.
export const comparisonSystems: ComparisonSystem[] = [
  {
    id: "basic",
    name: "Basic",
    tagline: "Home Assistant / Homey – Funk-Zentrale",
    accent: "sage",
  },
  {
    id: "advanced",
    name: "Advanced",
    tagline: "Homematic IP / Shelly – feste Installation",
    accent: "butter",
    highlight: true,
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Homematic IP / Shelly – Gewerbe-Installation",
    accent: "sky",
  },
];

// Zeilen = Vergleichskriterien. Werte in Reihenfolge der `comparisonSystems`.
export const comparisonRows: ComparisonRow[] = [
  {
    label: "Materialkosten",
    values: ["1.500 – 3.000 €", "1.500 – 2.800 €", "2.000 – 4.500 €"],
  },
  {
    label: "Installation & Einrichtung",
    values: ["800 – 2.000 €", "1.500 – 3.500 €", "2.000 – 4.500 €"],
  },
  {
    label: "Gesamtkosten (Richtwert)",
    highlightRow: true,
    values: ["2.500 – 5.000 €", "3.500 – 6.500 €", "4.500 – 9.000 €"],
  },
  {
    label: "Steuert",
    values: [
      ["Licht", "Heizung", "Steckdosen", "Türschloss"],
      [
        "Licht",
        "Fussbodenheizung",
        "Steckdosen",
        "Rollläden",
        "Wandtaster",
        "Türschloss",
      ],
      [
        "Licht",
        "Fussbodenheizung",
        "Steckdosen",
        "Rollläden",
        "Alarmanlage",
        "Zugang",
      ],
    ],
  },
  {
    label: "Geeignet für",
    values: [
      "Mietwohnung",
      "Eigentumswohnung / Haus",
      "Gewerbe (Bar, Bäckerei, Büro …)",
    ],
  },
  {
    label: "Nachrüstbar ohne Umbau",
    values: [
      "Ja",
      "Ja (Austausch der Schalter)",
      "Ja (Austausch der Schalter)",
    ],
  },
  {
    label: "Elektriker nötig",
    values: ["Nein", "Ja, durch uns", "Ja, durch uns"],
  },
  {
    label: "Läuft lokal / ohne Cloud",
    values: ["Ja", "Ja", "Ja"],
  },
  {
    label: "Erweiterbarkeit",
    values: ["Sehr einfach", "Gut", "Gut"],
  },
  {
    label: "Beispiel-Automationen",
    values: [
      [
        "Heizung nachts absenken",
        "Licht bei Bewegung an/aus",
        "Kaffeemaschine per Zeitplan",
        // "Tür per App öffnen",
      ],
      [
        "Rollläden bei Sonnenuntergang schließen",
        "Licht beim Betreten eines Raums an",
        '"Guten Morgen"-Szene (Licht + Heizung)',
        "Rollläden bei Sturm automatisch einfahren",
      ],
      [
        "Licht nach Öffnungszeiten schalten",
        "Alarm bei unbefugtem Zutritt",
        "Zugangscode für Mitarbeiter",
        "Energie-Auswertung nach Betriebszeiten",
      ],
    ],
  },
];

export const comparisonNote: string =
  "Richtwerte für ein typisches Projekt mit ca. 5 Räumen oder vergleichbarer Gewerbefläche (Stand 2026). " +
  "Die tatsächlichen Kosten hängen von Raumzahl, steuerbaren Punkten und Ausstattung ab. " +
  "Das Pro-Paket basiert auf derselben Technologie wie Advanced – der Mehrpreis entsteht durch mehr Geräte und komplexere Konfiguration (Öffnungszeiten, Zugangskontrolle, Alarmsystem).";
