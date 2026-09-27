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
  values: string[];
  highlightRow?: boolean;
}

// Kurzbeschreibung der zugrunde gelegten Wohnung, damit die Zahlen
// nachvollziehbar bleiben.
export const referenceScope: string[] = [
  "ca. 7 Räume (4 Zimmer + Küche, Bad, Flur)",
  "ca. 8 Fenster/Rollläden",
  "ca. 7 Heizkörper",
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
    tagline: "Loxone / KNX – feste Bus-Verdrahtung",
    accent: "sky",
  },
];

// Zeilen = Vergleichskriterien. Werte in Reihenfolge der `comparisonSystems`.
export const comparisonRows: ComparisonRow[] = [
  {
    label: "Materialkosten",
    values: ["1.500 – 3.000 €", "1.500 – 2.800 €", "6.000 – 14.000 €"],
  },
  {
    label: "Installation & Einrichtung",
    values: ["800 – 2.000 €", "1.500 – 3.500 €", "4.000 – 10.000 €"],
  },
  {
    label: "Gesamtkosten (Richtwert)",
    highlightRow: true,
    values: ["2.500 – 5.000 €", "3.500 – 6.500 €", "10.000 – 22.000 €"],
  },
  {
    label: "Steuert",
    values: [
      "Licht, Heizung, Sensoren, Steckdosen",
      "Rollläden, Licht, Heizung, Wandtaster",
      "Licht, Rollläden, Heizung, HLK, Szenen",
    ],
  },
  {
    label: "Elektriker nötig",
    values: ["Nein", "Ja, durch uns", "Ja, durch uns"],
  },
  {
    label: "Für Mietwohnung",
    values: ["Sehr gut", "Bedingt", "Nein (Umbau nötig)"],
  },
  {
    label: "Läuft lokal / ohne Cloud",
    values: ["Ja", "Ja", "Ja"],
  },
  {
    label: "Erweiterbarkeit",
    values: ["Sehr einfach", "Gut", "Sehr gut, aber aufwendig"],
  },
];

export const comparisonNote: string =
  "Richtwerte für eine typische 90-m²-Wohnung mit 4 Zimmern (Stand 2026). " +
  "Die tatsächlichen Kosten hängen von Raumzahl, Rollläden, Heizkreisen und " +
  "Ausstattung ab. Das Pro-Modell mit Loxone oder KNX lohnt sich vor allem " +
  "im Neubau oder bei einer Kernsanierung.";
