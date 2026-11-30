import type { Case } from "@/lib/types";

// ─────────────────────────────────────────────────────────────────────────────
// Case 1: "Der letzte Sturm"
//
// TRUTH: Isabelle Fontaine (restorer) is the culprit. Nine years ago she
// created the forgery "Die Denkerin" on behalf of the Reiss auction house.
// On the night of the murder, Harlfinger learned the truth from Lindqvist's
// preliminary report and confronted her (note: "Sonnabend. F."). She beat him
// to death with her own forgery, locked the report away with her spare key
// and built a false alibi that Reiss covers — until it collapses.
//
// Eliminations built on lies (faces that stand back up later):
//   kovac-1 ("large man")        → reverted by kovac-2
//   reiss-cover (Reiss' alibi)   → reverted by reiss-confession
//   eleanore-cover (Eleanore)    → reverted by eleanore-recant
// Checkmate: spare-key eliminates everyone except Fontaine.
// Chain of evidence (6): study-weapon, wax-drip, expert-report, wax-coat,
//                        spare-key, reiss-confession
// ─────────────────────────────────────────────────────────────────────────────

export const theLastStorm: Case = {
  id: "der-letzte-sturm",
  title: "Der letzte Sturm",
  subtitle: "Zwölf Gesichter, drei Nächte, ein Mörder",
  place: "Herrenhaus Lindenfels, oberes Wiesental",
  year: 1978,
  intro: [
    "Drei Nächte, nachdem der Sturm die Brücke fortgerissen hat, sitzen Sie noch immer im Herrenhaus Lindenfels. Viktor Harlfinger, 61, Kunstsammler und Auktionator, wurde am ersten Abend gegen Mitternacht erschlagen aufgefunden — im eigenen Arbeitszimmer, unter einer Bronzeskulptur, die er angeblich seit dreißig Jahren besaß.",
    "Sie sind Kommissar und waren zu Gast, weil Harlfinger nach der Einbruchsserie Polizeischutz für seine Sammlung verlangt hatte. Nun ist die Brücke weg, das Telephon tot, und zwölf Menschen sind mit Ihnen eingeschlossen. Niemand kam herein. Niemand ging hinaus.",
    "Morgen trägt die notdürftig reparierte Brücke wieder Lastwagen — und mit ihnen kommt die Staatsanwaltschaft, mit Akten und Spitzfindigkeiten. Sie haben drei Nächte. Das Raster vor Ihnen zeigt zwölf Gesichter. Eines davon lügt.",
  ],
  victim: {
    name: "Viktor Harlfinger",
    description:
      "Kunstsammler, 61. Alleiniger Herr über Lindenfels, seine Sammlung — und die Erinnerungen aller anderen.",
    foundAt: "Arbeitszimmer, hinter dem Schreibtisch",
    timeOfDeathRough: "zwischen 21:30 und 22:30 Uhr (Dr. Wendt)",
  },
  slots: [{ label: "19–20 Uhr" }, { label: "20–21 Uhr" }, { label: "21–22 Uhr" }, { label: "22–23 Uhr" }],

  locations: [
    {
      id: "salon",
      name: "Salon",
      short: "Sofa, Kamin, Champagner",
      description:
        "Der Salon: Samt, Cognac, Getuschel. Wer hier sitzt, hat Zeit — oder gibt vor, sie zu haben.",
      searchable: true,
    },
    {
      id: "dining-room",
      name: "Speisezimmer",
      short: "Lange Tafel, Portwein",
      description:
        "Das Speisezimmer mit der endlosen Tafel. Hier aß die Familie — jede Nacht, als wäre nichts geschehen.",
      searchable: true,
    },
    {
      id: "study",
      name: "Arbeitszimmer",
      short: "Tatort",
      description:
        "Harlfingers Arbeitszimmer. Tatort und Archiv zugleich: Schreibtisch, Sammlungsfach, die Podeste mit den Bronzen.",
      searchable: true,
    },
    {
      id: "studio",
      name: "Restaurierwerkstatt",
      short: "Wachs, Spiritus, Pinsel",
      description:
        "Fontaines Werkstatt im Seitenflügel. Der Geruch von Spiritus und Bohnerwachs hängt wie ein Verdacht in der Luft.",
      searchable: true,
    },
    {
      id: "conservatory",
      name: "Wintergarten",
      short: "Flur, Garderobe, Asche",
      description:
        "Gläserner Verbindungsweg zwischen Salon, Küche und Treppe. Garderobenständer, Feigen, Zigarettenasche.",
      searchable: true,
    },
    {
      id: "kitchen",
      name: "Küche & Personaltrakt",
      short: "Dunst, Tratsch",
      description:
        "Der Herd läuft auch in der Trauer. Hier spricht das Personal — wenn es denn sprechen will.",
      searchable: false,
    },
    {
      id: "entrance",
      name: "Eingangshalle & Pförtnerloge",
      short: "Doppelter Riegel",
      description:
        "Die Halle mit dem gestapelten Holz, die Pförtnerloge mit dem Schlüsselbrett. Seit der Sturmnacht: Doppelriegel.",
      searchable: false,
    },
  ],

  suspects: [
    {
      id: "eleanore",
      name: "Eleanore Harlfinger",
      role: "Witwe, 58",
      age: 58,
      group: "family",
      profile:
        "Die Ehefrau zweiter Klasse: perfekt gekleidet, perfekt beherrscht. Perfekt ausgerechnet im Erben.",
      claim: "„Ich war den ganzen Abend mit Casimir im Salon. Über die Auktion, über den Sturm. Über uns.“",
    },
    {
      id: "maximilian",
      name: "Maximilian Harlfinger",
      role: "Sohn aus erster Ehe, 34",
      age: 34,
      group: "family",
      profile:
        "Vergnügungen, Spielschulden, ein Erbe, das es nicht mehr gibt. Raucht auf dem Wintergarten, wenn das Haus ihn vergisst.",
      claim: "„Ich war draußen, dann in der Wagenhalle. Petrović hat mich gesehen.“",
    },
    {
      id: "katharina",
      name: "Katharina Harlfinger",
      role: "Tochter, 29",
      age: 29,
      group: "family",
      profile:
        "Spielt Geige auf dem Dachboden, wo sie niemand hört. Hat dem Vater nie verziehen, was er mit zwanzig Uhrmachern hätte reparieren können.",
      claim: "„Dachboden. Geige. Ida hat es gehört.“",
    },
    {
      id: "augustin",
      name: "Augustin Reiter",
      role: "Cousin & Verwalter, 70",
      age: 70,
      group: "family",
      profile:
        "Verwaltet seit dreißig Jahren Harlfingers Geld — und beginnt, es für sein eigenes zu halten.",
      claim: "„Bernhard und ich haben bis halb elf Portwein getrunken. Fragen Sie ihn.“",
    },
    {
      id: "brunner",
      name: "Ida Brunner",
      role: "Haushälterin, 55",
      age: 55,
      group: "staff",
      profile:
        "Fand die Leiche. Kennt das Haus besser als jeder Harlfinger — jedes Blatt, jede Schublade, jede Lüge.",
      claim: "„Küche, den ganzen Abend. Die Anrichte für den Morgen macht sich nicht von selbst.“",
    },
    {
      id: "petrovic",
      name: "Jovan Petrović",
      role: "Chauffeur & Hausmeister, 47",
      age: 47,
      group: "staff",
      profile:
        "Hält die Wagenhalle sauber und den Mund meist auch. Bringt den Sturm in Ordnung, wie alles.",
      claim: "„Wagenhalle, Sturm nachsehen. Herr Vogel hat mich beim Doppelriegel gesehen.“",
    },
    {
      id: "kovac",
      name: "Steffi Kovac",
      role: "Küchenmädchen, 24",
      age: 24,
      group: "staff",
      profile:
        "Seit vier Monaten im Haus, seit vier Monaten zu spät erwischte Zigaretten. Hat Augen, die mehr sehen, als man ihr zutraut.",
      claim: "„Küche, den ganzen Abend. Ich habe nichts gesehen. Gar nichts.“",
    },
    {
      id: "vogel",
      name: "Konstantin Vogel",
      role: "Pförtner, 60",
      age: 60,
      group: "staff",
      profile:
        "Dreißig Jahre Tor und Riegel. Wenn er schläft, liegt das am Gewitter — behauptet er.",
      claim: "„Pförtnerloge, Doppelriegel. Niemand ist raus. Niemand.“",
    },
    {
      id: "reiss",
      name: "Dr. Casimir Reiss",
      role: "Kunsthändler, 49",
      age: 49,
      group: "guest",
      profile:
        "Wollte mit der Harlfinger-Auktion seines Lebens reüssieren. Deckt ab, was zu decken ist — manchmal auch wen.",
      claim:
        "„Ich brachte Isabelle um neun Wein und blieb bis halb elf — Katalogarbeit. Danach Salon, mit Madame.“",
    },
    {
      id: "fontaine",
      name: "Isabelle Fontaine",
      role: "Restauratorin, 41",
      age: 41,
      group: "guest",
      profile:
        "Retuschiert Lindenfels' Schätze, seit neun Jahren. Kennt jede Patina des Hauses — und vielleicht mehr als eine davon zu gut.",
      claim: "„Ich habe gearbeitet. Die ganze Nacht. Pinsel, Spiritus, Wachs. Dr. Reiss bestätigt das.“",
    },
    {
      id: "holzer",
      name: "Bernhard Holzer",
      role: "Notar, 56",
      age: 56,
      group: "guest",
      profile:
        "Bürokrat der Familiengeheimnisse: Testamente, Vollmachten, Enterbungen. Trinkt bei Gewitter mehr, als er vergisst.",
      claim:
        "„Augustin und ich, Portwein im Speisezimmer. Danach Schlafzimmer, denn ich bin ein ehrlicher Trinker.“",
    },
    {
      id: "stern",
      name: "Miriam Stern",
      role: "Sekretärin, 38",
      age: 38,
      group: "staff",
      profile:
        "Tippte jede Zeile, die Harlfinger diktierte — auch die, die er wieder strich. Erinnert sich an Schlüssel, die andere verloren nennen.",
      claim: "„Korrespondenz, bis halb neun. Dann Dienstzimmer, dann Bett.“",
    },
  ],

  witnesses: [
    { id: "wendt", name: "Dr. Emil Wendt", role: "Hausarzt, 63", age: 63 },
    { id: "lindqvist", name: "Oskar Lindqvist", role: "Gutachter aus München, 53", age: 53 },
  ],

  positions: {
    1: {
      eleanore: ["dining-room", "dining-room", "salon", "salon"],
      maximilian: ["dining-room", "dining-room", "conservatory", "conservatory"],
      katharina: ["dining-room", "dining-room", "kitchen", "salon"],
      augustin: ["dining-room", "dining-room", "dining-room", "salon"],
      brunner: ["kitchen", "kitchen", "kitchen", "kitchen"],
      petrovic: ["kitchen", "kitchen", "conservatory", "entrance"],
      kovac: ["kitchen", "kitchen", "kitchen", "conservatory"],
      vogel: ["entrance", "entrance", "entrance", "kitchen"],
      reiss: ["dining-room", "salon", "salon", "salon"],
      fontaine: ["studio", "studio", "studio", "studio"],
      holzer: ["dining-room", "dining-room", "salon", "salon"],
      stern: ["dining-room", "kitchen", "kitchen", "salon"],
      wendt: ["dining-room", "salon", "salon", "entrance"],
      lindqvist: ["dining-room", "dining-room", "study", "salon"],
    },
    2: {
      eleanore: ["dining-room", "salon", "salon", "salon"],
      maximilian: ["dining-room", "conservatory", "conservatory", "conservatory"],
      katharina: ["dining-room", "kitchen", "kitchen", "salon"],
      augustin: ["dining-room", "dining-room", "salon", "salon"],
      brunner: ["kitchen", "kitchen", "kitchen", "kitchen"],
      petrovic: ["kitchen", "conservatory", "entrance", "entrance"],
      kovac: ["kitchen", "kitchen", "conservatory", "conservatory"],
      vogel: ["entrance", "entrance", "kitchen", "kitchen"],
      reiss: ["salon", "salon", "salon", "salon"],
      fontaine: ["studio", "studio", "dining-room", "studio"],
      holzer: ["dining-room", "dining-room", "salon", "salon"],
      stern: ["dining-room", "salon", "salon", "kitchen"],
      lindqvist: ["dining-room", "study", "study", "salon"],
    },
    3: {
      eleanore: ["salon", "salon", "salon", "dining-room"],
      maximilian: ["conservatory", "conservatory", "conservatory", "conservatory"],
      katharina: ["kitchen", "kitchen", "salon", "salon"],
      augustin: ["dining-room", "salon", "salon", "salon"],
      brunner: ["kitchen", "kitchen", "kitchen", "kitchen"],
      petrovic: ["conservatory", "entrance", "entrance", "kitchen"],
      kovac: ["kitchen", "conservatory", "conservatory", "kitchen"],
      vogel: ["entrance", "entrance", "kitchen", "kitchen"],
      reiss: ["salon", "salon", "dining-room", "salon"],
      fontaine: ["studio", "studio", "studio", "salon"],
      holzer: ["dining-room", "salon", "salon", "salon"],
      stern: ["salon", "salon", "kitchen", "kitchen"],
    },
  },

  clues: [
    // ── Search: study (crime scene) ─────────────────────────────────────────
    {
      id: "study-weapon",
      title: "Die Denkerin — Tatwaffe",
      text: "Die Bronze steht zurückgeschoben auf ihr Podest, aus dem Winkel gerückt, den Harlfinger nie toleriert hätte. Im Falz des Sockels: Blut, gewischt — mit einer zu groben Bürste. Das Ding wiegt ein kleines Vermögen. Wer es hob, wusste, wo man es anpackt.",
      source: { type: "search", locationId: "study" },
      chain: true,
    },
    {
      id: "debt-note",
      title: "Ein Zettel in Briehandschrift",
      text: "Auf dem Schreibtisch, unter der Rechnung an das Auktionshaus Reiss: „M. — letzte Zahlung. Danach ist Schluss.“ Schulden, ein Ultimatum, ein Initial. Maximilian?",
      source: { type: "search", locationId: "study" },
      effects: [
        {
          type: "suspicion",
          suspectId: "maximilian",
          reason: "Schulden-Ultimatum „M.“ auf dem Schreibtisch",
        },
      ],
    },
    {
      id: "wax-drip",
      title: "Wachstropfen an der Tischkante",
      text: "Unter der Schreibtischplatte, wo gestern noch die Umzugskiste stand: ein dunkler Tropfen, halb verkrustet. Kein Blut — Bohnerwachs, mit einem Stich Spiritus. Es staubte nicht. Es tropfte: Jemand mit Wachs am Ärmel stand genau hier, am Tatort.",
      source: { type: "search", locationId: "study" },
      fromNight: 2,
      chain: true,
    },
    {
      id: "expert-report",
      title: "Das Sammlungsfach — offen, nicht leer",
      text: "Das Fach, das am ersten Abend klemmte, sitzt heute anders. Darin: Lindqvists Vorab-Telegramm aus München. „Patina unruhig. Sockelschrift keine Referenz. Muss die DENKERIN sehen.“ Und darunter, in Harlfingers Silberschrift, ein Termin, eigenhändig: „Sonnabend. F.“ Sonnabend. Der Tatabend. F.",
      source: { type: "search", locationId: "study" },
      fromNight: 2,
      chain: true,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Harlfingers Notiz „Sonnabend. F.“ — Termin am Tatabend",
        },
      ],
    },

    // ── Search: restoration studio ────────────────────────────────────────────
    {
      id: "brush-wash",
      title: "Die Pinselwäsche",
      text: "Die Werkstatt riecht nach Spiritus und Bohnerwachs. Auf dem Arbeitstisch: Abgüsse, Retuschierladen, Schmirgel. Und die Pinselwäsche — ihr Wasser noch trüb, als hätte jemand vor wenigen Nächten gewaschen und geschrubbt. Frau Brunner wischt hier nicht. Hier wäscht man nicht Pinsel. Hier wäscht man Spuren.",
      source: { type: "search", locationId: "studio" },
      effects: [
        { type: "suspicion", suspectId: "fontaine", reason: "Frisch geschrubbte Werkstatt (Durchsuchung)" },
      ],
    },
    {
      id: "spare-key",
      title: "Der zweite Schreibtischschlüssel",
      text: "In der Werkzeugkiste, unter den Polierkissen: ein kleiner Bremsschlüssel zum Sammlungsfach, an eine rote Wollbommel gebunden. Auf dem Bommelband: frisches Bohnerwachs. Sie wissen, was Sie im Arbeitszimmer gelesen haben: Das Fach war abgeschlossen. Nur mit dem zweiten Schlüssel ließ es sich öffnen — und er lag nicht in Harlfingers Bund.",
      source: { type: "search", locationId: "studio" },
      fromNight: 3,
      requires: ["expert-report"],
      chain: true,
      effects: [
        {
          type: "eliminate",
          suspects: [
            "eleanore",
            "maximilian",
            "katharina",
            "augustin",
            "brunner",
            "petrovic",
            "kovac",
            "vogel",
            "reiss",
            "holzer",
            "stern",
          ],
          reason: "Ohne den zweiten Schreibtischschlüssel — ausgeschlossen durch das abgeschlossene Fach",
        },
      ],
    },
    {
      id: "missing-glove",
      title: "Gelbe Handschuhe, unpaarig",
      text: "In der Retuschierlade, hinter den Tuschbechern: gelbe Arbeitshandschuhe, gewaschen. Das linke Paar ist da. Das rechte fehlt — und der Staub um die Lücke sagt: seit dem Tatabend.",
      source: { type: "search", locationId: "studio" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Fehlender rechter Werkhandschuh seit dem Tatabend",
        },
      ],
    },

    // ── Search: conservatory ──────────────────────────────────────────────────
    {
      id: "cigarette-ash",
      title: "Asche hinter den Feigen",
      text: "Der Wintergarten ist der stille Flur des Hauses: Garderobe, Verbindungsweg, Feigen. Auf dem Stein hinter den Töpfen: Zigarettenasche, frisch geschüttet. Das Personal raucht hier — verbotenerweise. Das Personal sieht hier. Alles.",
      source: { type: "search", locationId: "conservatory" },
    },
    {
      id: "wax-coat",
      title: "Der Wachsmantel",
      text: "Hinter den Gästemänteln, halb in die Schattenwand gedrückt: ein langer Arbeitsmantel aus Wachstuch, frisch gebürstet — aber am Ärmelaufschlag sitzt ein dunkler Fleck, unter dem Saum getrocknet. Die Kragen sind klein. Die Absätze, die diesen Saum auf dem Stein abgenutzt haben, sind es auch.",
      source: { type: "search", locationId: "conservatory" },
      fromNight: 2,
      chain: true,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Wachsmantel mit getrocknetem Fleck — versteckt in der Garderobe",
        },
      ],
    },

    // ── Search: salon ─────────────────────────────────────────────────────────
    {
      id: "love-letters",
      title: "Rote Tinte in der Handtasche",
      text: "In Frau Harlfingers Handtasche, unter dem Spiegel: zwei Briefe, rote Tinte, „C. R.“. „…was zwischen uns ist, bleibt zwischen uns — auch über den achten November hinaus. Halte Isabelle die Stange, sie hält uns die.“ Ein Liebhaber, der um Cover bittet. Für sich. Für eine andere.",
      source: { type: "search", locationId: "salon" },
      fromNight: 2,
      effects: [
        { type: "suspicion", suspectId: "reiss", reason: "Affäre mit Eleanore (Briefe)" },
        { type: "suspicion", suspectId: "eleanore", reason: "Affäre mit Reiss, Cover-Absprachen (Briefe)" },
      ],
    },

    // ── Search: dining room ────────────────────────────────────────────────────
    {
      id: "ledger-payments",
      title: "Die Haushaltsbücher",
      text: "Zwischen Weihnacht und Fastenzeit, monatlich, ordentlich: 5.000 Mark an „A. R. — Beratungleistungen“. Keine Rechnung, kein Storno. Augustin Reiter unterschreibt beide Spalten. Beratungleistungen? Berät sich der Verwalter selbst?",
      source: { type: "search", locationId: "dining-room" },
      fromNight: 2,
      effects: [
        {
          type: "suspicion",
          suspectId: "augustin",
          reason: "Monatliche 5.000 Mark an „A. R.“ (Haushaltsbücher)",
        },
      ],
    },

    // ── Interrogations: family ────────────────────────────────────────────────
    {
      id: "eleanore-1",
      title: "Eleanore Harlfinger — Salon",
      text: "„Casimir und ich haben den Abend im Salon verbracht. Über die Auktion gesprochen, über den Sturm. Über uns.“ Sie hält dem Becher die Flamme zu lang hin. „Viktor zog sich nach dem Essen zurück — wie immer, wenn er wütend war. Und er war wütend, Kommissar. Seit dem Telegramm.“",
      source: { type: "interrogation", personId: "eleanore" },
    },
    {
      id: "eleanore-cover",
      title: "Eleanore Harlfinger — Deckung",
      text: "„Casimir hat Isabelle gegen halb zehn Wein in die Werkstatt gebracht — wie immer, wenn sie lange arbeitet. Die beiden verstehen sich. Sie stand unter Druck, die Auktion stand vor der Tür.“ Sie nickt dazu, als wäre das Nicken ein Eid.",
      source: { type: "interrogation", personId: "eleanore" },
      onlyNight: 2,
      effects: [
        {
          type: "eliminate",
          suspects: ["fontaine"],
          reason: "Alibi: Wein-Abend in der Werkstatt (Eleanore deckt Reiss)",
        },
      ],
    },
    {
      id: "eleanore-recant",
      title: "Eleanore Harlfinger — Einbruch der Wahrheit",
      text: "Sie sehen die Briefe an, dann sie. Der Sherry verliert. „Sie waren für niemanden bestimmt.“ Eine Pause, ein Fensterladen knallt. „Casimir war ab halb zehn bei mir. Im Salon. Er hat niemandem Wein gebracht — schon gar nicht um halb zehn. Er sagte, es sei besser, wenn beide Geschichten einander stützen. Ich habe gestützt, Kommissar. Was hat er getragen?“",
      source: { type: "interrogation", personId: "eleanore" },
      fromNight: 3,
      requires: ["love-letters"],
      effects: [
        {
          type: "revert",
          targetClueId: "eleanore-cover",
          text: "Eleanore widerruft ihre eigene Deckung — der „Wein-Abend“ war eine Absprache",
        },
        {
          type: "suspicion",
          suspectId: "reiss",
          reason: "Bat Eleanore um eine gestützte Lüge (Geständnis)",
        },
      ],
    },
    {
      id: "maximilian-1",
      title: "Maximilian Harlfinger — Wackeliges Alibi",
      text: "„Vater und ich hatten Krach. Wegen der Firma, wegen des Geldes — wegen allem.“ Er dreht die Zigarette, zündet sie nicht an. „Ich war draußen, habe geraucht. Um neun? Vielleicht. Danach… die Wagenhalle. Niemand sieht einen, wenn man es darauf anlegt.“",
      source: { type: "interrogation", personId: "maximilian" },
      effects: [
        {
          type: "suspicion",
          suspectId: "maximilian",
          reason: "Wackeliges Alibi für das Tatfenster (Nacht 1)",
        },
      ],
    },
    {
      id: "maximilian-2",
      title: "Maximilian Harlfinger — Bestätigt",
      text: "„Petrović hat es bestätigt, ja. Ich war bei den Wagen und habe nachgedacht.“ Ein Blick, der zählt, wie viele Nächte noch bleiben. „Sie nennen das jetzt Alibi. Ich nenne es Pech, dass man mich überhaupt suchte.“",
      source: { type: "interrogation", personId: "maximilian" },
      fromNight: 2,
    },
    {
      id: "maximilian-3",
      title: "Maximilian Harlfinger — Poesie der Enterbung",
      text: "„Ah — Sie haben vom neuen Testament gehört.“ Er lacht kurz, ohne Freude. „Dann wissen Sie ja: Mit seinem Tod hätte ich weniger als mit seinem Leben. Die Stiftung kriegt alles — seit dem Frühjahr. Ein toter Vater und leere Taschen, Kommissar: Das ist kein Motiv. Das ist Poesie.“",
      source: { type: "interrogation", personId: "maximilian" },
      fromNight: 3,
      requires: ["holzer-testament"],
    },
    {
      id: "katharina-1",
      title: "Katharina Harlfinger — Die Geige",
      text: "„Ich habe meinem Vater nichts zu sagen. Und er mir nicht.“ Die Finger spielen ein stilles Stück auf der Tischkante. „Er hat meine Geige zerbrochen, als ich sechzehn war. Vor mir. Das hat er bezahlt, sagt man in so einem Haus. Ich sage: Geigen kann man ersetzen.“",
      source: { type: "interrogation", personId: "katharina" },
      effects: [
        {
          type: "suspicion",
          suspectId: "katharina",
          reason: "Verjährter Hass — „das hat er bezahlt“ (Nacht 1)",
        },
      ],
    },
    {
      id: "katharina-2",
      title: "Katharina Harlfinger — Lügnerin",
      text: "„Am Tatabend hat mein Vater oben telephoniert. Ich hörte es durch den Dachboden — alles hört man da.“ Sie sieht Sie an, zum ersten Mal richtig. „Er rief: ›Lügnerin.‹ Nicht Schwindler, nicht Betrüger. LÜGERIN. Er sprach mit jemandem über eine Frau, Kommissar. Wen er meinte, weiß der Teufel.“",
      source: { type: "interrogation", personId: "katharina" },
      fromNight: 2,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Harlfinger rief am Tatabend „Lügnerin“ ins Telephon (Aussage Katharina)",
        },
      ],
    },
    {
      id: "katharina-3",
      title: "Katharina Harlfinger — Der Hinweis auf Steffi",
      text: "„Sie fragen die Falsche. Steffi war an dem Abend im Wintergarten — rauchen, wie immer, wenn Frau Brunner nicht hinsieht.“ Sie steht auf, dreht sich an der Tür noch einmal um. „Sie hat mehr gesehen, als sie zugibt. Fragen Sie sie nach dem Mantel.“",
      source: { type: "interrogation", personId: "katharina" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "kovac",
          reason: "War am Tatabend im Wintergarten — gegen ihre Aussage (Aussage Katharina)",
        },
      ],
    },
    {
      id: "augustin-1",
      title: "Augustin Reiter — Portwein",
      text: "„Ich saß mit Bernhard Holzer im Speisezimmer — bis halb elf, beim Portwein. Dreißig Jahre Verwaltung, Kommissar: An einem Abend wie diesem sitzt man nicht allein.“ Er zieht die Bücherkante gerade. „Die Bücher sind in Ordnung. Sie sind immer in Ordnung.“",
      source: { type: "interrogation", personId: "augustin" },
      effects: [
        {
          type: "eliminate",
          suspects: ["holzer"],
          reason: "Alibi: Portwein mit Augustin bis 22:30 (Aussage Reiter)",
        },
      ],
    },
    {
      id: "augustin-ledger",
      title: "Augustin Reiter — Beratungleistungen",
      text: "„Eine Verwechslung. Altlasten aus der Konsolidierung — ich regle das mit der Familie.“ Seine Hand liegt auf den Haushaltsbüchern, die er nie mehr freiwillig hergibt. „Das geht Sie nichts an. Der Mord geht Sie an. Und den hat begangen, wer zu verlieren hatte. Nicht wer zu nehmen hatte.“",
      source: { type: "interrogation", personId: "augustin" },
      fromNight: 3,
      requires: ["ledger-payments"],
      effects: [
        {
          type: "suspicion",
          suspectId: "augustin",
          reason: "Gesteht verdeckte Entnahmen — nestbeschmutzend, aber kein Mordmotiv",
        },
      ],
    },

    // ── Interrogations: staff ─────────────────────────────────────────────────
    {
      id: "brunner-1",
      title: "Ida Brunner — Das wütende Telephon",
      text: "„Das Dinner war um acht fertig. Herr Harlfinger aß kaum.“ Frau Brunner faltet die Serviette, entfaltet sie wieder. „Er telephonierte nach dem Essen — im Arbeitszimmer, Tür sperrangelweit. Er schrie jemandem zu: ›Schwindler!‹ Das hat er gesagt. Um kurz nach neun ging die Leitung tot. Der Herr hat gedonnert, dann hat der Himmel gedonnert.“",
      source: { type: "interrogation", personId: "brunner" },
    },
    {
      id: "brunner-2",
      title: "Ida Brunner — Die Geige vom Dachboden",
      text: "„Fräulein Katharina hat um Viertel vor zehn Geige gespielt. Von dem Dachboden — ich hab es vom Treppenhaus gehört, ich trage ja immer hin.“ Sie zählt es wie eine Messe. „Kein Mensch spielt Geige, wenn er gerade jemanden erschlagen hat. Das ist etwas, das man weiß.“",
      source: { type: "interrogation", personId: "brunner" },
      fromNight: 2,
      effects: [
        {
          type: "eliminate",
          suspects: ["katharina"],
          reason: "Alibi: Geige um 21:45 vom Dachboden (Aussage Brunner)",
        },
      ],
    },
    {
      id: "brunner-3",
      title: "Ida Brunner — Das Wasser",
      text: "„Um halb elf habe ich Wasser gehört. Aus der Werkstatt — lange laufen lassen, sehr lange.“ Sie senkt die Stimme. „Ich frage nicht, was man um halb elf so lange wäscht. Aber dreißig Jahre in einem Haus, Kommissar: Man wäscht so lange nur, wenn es nicht nur Pinsel sind.“",
      source: { type: "interrogation", personId: "brunner" },
      fromNight: 2,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Werkstatt-Wasser lief um 22:30 sehr lange (Aussage Brunner)",
        },
      ],
    },
    {
      id: "brunner-4",
      title: "Ida Brunner — Ein Glas aus dem Salon",
      text: "„Zwölf Gläser hab ich abgespült. Aus dem Salon aber nur EINS.“ Frau Brunner sagt es ohne Blick. „Herr Reiss spricht so gern vom langen Abend zu zweit mit Madame — ich räume dort selbst ab. Und aus dem Keller fehlt eine Flasche. Die soll in die Werkstatt gegangen sein, sagt der Herr Doktor.“",
      source: { type: "interrogation", personId: "brunner" },
      fromNight: 2,
      effects: [
        {
          type: "suspicion",
          suspectId: "reiss",
          reason: "Salon-Erzählung hält einem Abwasch nicht stand — nur ein Glas (Aussage Brunner)",
        },
      ],
    },
    {
      id: "brunner-5",
      title: "Ida Brunner — Der Mantel",
      text: "Sie beschreiben den Wachsmantel. „Der gehört Fräulein Fontaine. Sie trägt ihn immer in der Werkstatt — dreißig Jahre wasche ich Kleidung in diesem Haus, Kommissar, ich kenne jeden Aufschlag.“ Sie falten die Hände. „Wachs schützt vor Spiritus. Und vor allem, was unter dem Wachs passiert.“",
      source: { type: "interrogation", personId: "brunner" },
      fromNight: 3,
      requires: ["wax-coat"],
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Der Wachsmantel ist Fontaines Arbeitsmantel (Aussage Brunner)",
        },
      ],
    },
    {
      id: "petrovic-1",
      title: "Jovan Petrović — Wagenhalle",
      text: "„Ich war in der Wagenhalle. Der Sturm hat am Tor gearbeitet — ich hab den Doppelriegel nachgezogen.“ Er steht breiter als nötig. „Niemand ist raus. Und Herrn Vogel fragen Sie besser nicht — der schläft bei Gewitter. Der Riegel hat Zeugen, Kommissar, keine.“",
      source: { type: "interrogation", personId: "petrovic" },
    },
    {
      id: "petrovic-2",
      title: "Jovan Petrović — Erinnerung",
      text: "„Ich hab mich erinnert.“ Er sagt es, wie man einen Ast bricht. „Maximilian war um halb zehn in der Halle. Er hat geheult wie ein Kind, am Kühler des Wagens. Das bleibt unter uns — aber Sie brauchen es ja, sagen Sie.“",
      source: { type: "interrogation", personId: "petrovic" },
      fromNight: 2,
      effects: [
        {
          type: "eliminate",
          suspects: ["maximilian"],
          reason: "Alibi: Wagenhalle gegen 21:30 (Aussage Petrović)",
        },
      ],
    },
    {
      id: "petrovic-3",
      title: "Jovan Petrović — Zwanzig Mark",
      text: "„Herr Reiss hat mir zwanzig Mark gegeben, damit ich nichts gesehen habe.“ Die Hände, die sonst alles in Ordnung bringen, suchen etwas zu tun. „Aber ich hab gesehen: Fräulein Fontaine, kurz vor zehn, auf dem Flur zur Garderobe. Sie hat gezittert. Ich hab gedacht: die friert. Im November friert man, Kommissar.“",
      source: { type: "interrogation", personId: "petrovic" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "reiss",
          reason: "Bezahlte Schweigen — zwanzig Mark (Geständnis Petrović)",
        },
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Sichtung um 22:00 auf dem Garderoben-Flur, zitternd (Aussage Petrović)",
        },
      ],
    },
    {
      id: "kovac-1",
      title: "Steffi Kovac — Der große Mann",
      text: "„Ich war in der Küche, den ganzen Abend, ehrlich!“ Sie bricht ab, weil Sie nicht aufhören zu sehen. „…Na gut. Um zehn war ich kurz im Wintergarten. Rauchen. Verboten. Frau Brunner… Und da sah ich ihn: einen großen Mann, langen Mantel, auf dem Flur zur Garderobe. Er lief gebückt. Ich hatte Angst und bin zurückgerannt.“",
      source: { type: "interrogation", personId: "kovac" },
      effects: [
        {
          type: "eliminate",
          suspects: ["eleanore", "katharina", "augustin", "brunner", "kovac", "fontaine", "stern"],
          reason: "Zeugin sah einen großen Mann im Flur (Aussage Kovac)",
        },
      ],
    },
    {
      id: "kovac-2",
      title: "Steffi Kovac — Korrektur",
      text: "Sie halten ihr den Wachsmantel hin. „Der… das ist der Mantel.“ Ihre Zigarette ist unangezündet geblieben. „Wenn Sie den tragen — und die Absätze dazu — dann war das keine große Person. Der Mantel macht jeden groß. Er lief gebückt, weil er… weil SIE sich gebückt hat. Es könnte auch eine Frau gewesen sein. Verdammt. Es könnte jede gewesen sein.“",
      source: { type: "interrogation", personId: "kovac" },
      fromNight: 2,
      requires: ["wax-coat"],
      effects: [
        {
          type: "revert",
          targetClueId: "kovac-1",
          text: "Kovacs „großer Mann“ war der Wachsmantel — die Größen-Sichtung war ein Irrtum",
        },
      ],
    },
    {
      id: "kovac-3",
      title: "Steffi Kovac — Die Handschuhe",
      text: "„Ich hab nochmal nachgedacht, was ich gesehen hab.“ Sie spricht es jetzt runter wie eine Strafarbeit. „Die Hände. Sie trug Handschuhe — gelbe. So was hat nur die Werkstatt, wegen des Wachs und der Säure. Das ist alles. Das war alles, was ich weiß. Ich schwör’s.“",
      source: { type: "interrogation", personId: "kovac" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Gelbe Werkstatthandschuhe im Flur (Sichtung Kovac)",
        },
      ],
    },
    {
      id: "vogel-1",
      title: "Konstantin Vogel — Der geschlossene Kreis",
      text: "„Das Tor war ab neun verriegelt, Kommissar. Doppelt.“ Er klopft auf das Schlüsselbrett, wie auf eine Bibel. „Niemand raus, niemand rein — die Brücke war eh fort. Der Mörder hat mit Ihnen zu Abend gegessen. So ist das in einem Haus wie diesem.“",
      source: { type: "interrogation", personId: "vogel" },
    },
    {
      id: "vogel-2",
      title: "Konstantin Vogel — Planen und Riegel",
      text: "„Petrović war zwischen halb neun und zehndreiviertel am Tor — dreimal, wegen der Planen. Ich hab ihn jedes Mal gesehen, ich schlafe nämlich doch nicht.“ Der Stuhl knarrt. „Und die Telephonleitung war schon kurz nach neun tot. Ich hab es gemeldet. Niemand wollte es hören — dann war es halt der Sturm.“",
      source: { type: "interrogation", personId: "vogel" },
      fromNight: 2,
      effects: [
        {
          type: "eliminate",
          suspects: ["petrovic"],
          reason: "Alibi: mehrfach am Tor gesehen, 21:30–22:45 (Aussage Vogel)",
        },
      ],
    },
    {
      id: "vogel-3",
      title: "Konstantin Vogel — Das Notizbuch",
      text: "„Ich kann Ihnen nichts sagen, was Sie nicht besser wissen.“ Er rückt die Mütze zurecht. „Aber Dr. Wendt hat die Leiche angesehen, nicht ich. Und der ist jetzt über alle Berge. Sein Notizbuch ist noch im Gästezimmer — zuständiger als alles, was ich je zu sagen hatte.“",
      source: { type: "interrogation", personId: "vogel" },
      fromNight: 3,
    },

    // ── Interrogations: guests ─────────────────────────────────────────────────
    {
      id: "reiss-cover",
      title: "Dr. Casimir Reiss — Die Deckung",
      text: "„Isabelle? Die war den ganzen Abend in der Werkstatt.“ Er schenkt nach, ohne zu fragen. „Ich hab ihr um neun Wein gebracht — wir haben den Katalog durchgesehen. Ich blieb bis halb elf. Sie war die ganze Zeit bei mir, ruhig, konzentriert, wie immer. Wenn Sie ein Alibi suchen: Hier ist eins.“",
      source: { type: "interrogation", personId: "reiss" },
      effects: [
        {
          type: "eliminate",
          suspects: ["fontaine"],
          reason: "Alibi: mit Reiss im Atelier bis 22:30 (Aussage Reiss)",
        },
      ],
    },
    {
      id: "reiss-2",
      title: "Dr. Casimir Reiss — Stange halten",
      text: "„Sie meinen, ich widerspräche mich?“ Das Lächeln wird eine Nummer enger. „Madame und Isabelle — ich halte beiden die Stange, ja. Gewitter, Champagner, ein Haus voller Erben: Was soll ein Handelnder tun? Fragen Sie lieber, wer die Auktion wollte. Nicht wer sie bezweifelt hätte.“",
      source: { type: "interrogation", personId: "reiss" },
      fromNight: 2,
    },
    {
      id: "reiss-confession",
      title: "Dr. Casimir Reiss — Zusammenbruch",
      text: "Er sieht Eleanores Aussage an, den Wachsmantel auf Ihrem Notizbuch — und schenkt keinem mehr nach. „Sie haben mich. Ich war ab halb zehn bei Eleanore. Für Isabelle: Ich brachte den Wein um neun und ging um halb zehn. Sie war nervös, hat gefroren. Um zehn sah ich sie noch einmal — auf dem Flur, zur Garderobe. Hände schweißnass, den Wachsmantel unter dem Arm. Ich habe nichts gesagt, weil… die Auktion, Kommissar. Die Auktion. Sie verstehen doch, was auf dem Spiel stand.“",
      source: { type: "interrogation", personId: "reiss" },
      fromNight: 3,
      requires: ["eleanore-recant", "kovac-2"],
      chain: true,
      effects: [
        {
          type: "revert",
          targetClueId: "reiss-cover",
          text: "Reiss gesteht die Alibi-Deckung — sein „bis halb elf“ war gelogen",
        },
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Reiss sah Fontaine um 22:00 mit Wachsmantel auf dem Flur (Geständnis der Deckung)",
        },
      ],
    },
    {
      id: "fontaine-1",
      title: "Isabelle Fontaine — Fassade",
      text: "„Ich habe gearbeitet. Die ganze Nacht. Pinsel, Spiritus, Wachs.“ Die Hände ruhen auf dem Retuschierkissen, ruhig wie ihre Stimme. „Herr Harlfinger war wie ein Vater für diese Sammlung. Er kannte jedes Stück besser als seine Familie.“ Eine Pause, winzig. „Besser als alle.“",
      source: { type: "interrogation", personId: "fontaine" },
    },
    {
      id: "fontaine-2",
      title: "Isabelle Fontaine — Verteidigung",
      text: "„Das Gutachten ist eine Beleidigung.“ Zum ersten Mal wird die Stimme lauter, und sie merkt es selbst. „Lindqvist sieht Gespenster. Die Denkerin ist seit dreißig Jahren in diesem Haus — fragen Sie Frau Brunner, die stubst sie jeden Dienstag.“ Sie atmet. „Sie blüht nicht, Kommissar. Sie patiniert. Langsam. Wie alles hier.“",
      source: { type: "interrogation", personId: "fontaine" },
      fromNight: 2,
      requires: ["expert-report"],
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Verteidigt die Denkerin hitzig — und sich selbst (Konfrontation Gutachten)",
        },
      ],
    },
    {
      id: "fontaine-3",
      title: "Isabelle Fontaine — Abschied",
      text: "„Ich packe, Kommissar. Sobald die Brücke trägt, bin ich weg.“ Sie legt einen Pinsel zu den anderen, wie ein Messer in ein Besteck. „Dieses Haus, diese Familie: Nichts weiß man hier sicher. Nicht einmal die Wahrheit — die ist auch nur eine Patina über dem, was gewesen ist.“",
      source: { type: "interrogation", personId: "fontaine" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Will das Haus verlassen, sobald die Brücke trägt (Aussage Fontaine)",
        },
      ],
    },
    {
      id: "holzer-testament",
      title: "Bernhard Holzer — Das neue Testament",
      text: "„Es gab ein neues Testament — zugunsten einer Stiftung. Maximilian war enterbt, schon seit dem Frühjahr.“ Der Notar nippt, als wäre das Protokoll. „Ein Lauffeuer im Haus, Kommissar. Aber ich bin Notar, nicht Kellner. Fragen stellen Sie besser denen, die erben.“",
      source: { type: "interrogation", personId: "holzer" },
      effects: [
        {
          type: "suspicion",
          suspectId: "maximilian",
          reason: "Enterbt seit dem Frühjahr — Testament zugunsten einer Stiftung (Notar Holzer)",
        },
      ],
    },
    {
      id: "holzer-augustin",
      title: "Bernhard Holzer — Portwein, kollektiv",
      text: "„Augustin und ich — Speisezimmer, Portwein, bis halb elf. Bei dem Sturm trinkt man nicht allein, und lügen kann er auch nicht, der Alte.“ Holzer wird einfallsreicher beim dritten Glas. „Was er genommen hat, hat er dem Haus genommen, nicht einem Menschen. Verstehen Sie den Unterschied, Kommissar: Er ist ein Dieb mit Schlaflied. Kein Mörder.“",
      source: { type: "interrogation", personId: "holzer" },
      fromNight: 2,
      effects: [
        {
          type: "eliminate",
          suspects: ["augustin"],
          reason: "Alibi: Portwein mit Holzer bis 22:30 (Aussage Holzer)",
        },
      ],
    },
    {
      id: "holzer-3",
      title: "Bernhard Holzer — Besoffen, aber genau",
      text: "„Ob ich ahne, wer es war? Nein. Aber wer es nicht ist, weiß ich: ich. Ich war besoffen, aber mit Zeugen.“ Er setzt an, wichtigtuerisch: „Fragen Sie lieber den, der nicht mehr hier ist — Dr. Wendt hat die Hände des Toten gesehen. Verteidigungswunden, keine. Und die Denkerin, Kommissar: Die hob jemand, der sie kennt. So hebt man kein Messer. So hebt man ein Kind.“",
      source: { type: "interrogation", personId: "holzer" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Tatwaffe wurde fachkundig gehoben — wer die Denkerin kennt (Aussage Holzer)",
        },
      ],
    },
    {
      id: "stern-1",
      title: "Miriam Stern — Das Telegramm",
      text: "„Ich habe bis halb neun Korrespondenz diktiert bekommen. Er war aufgeregt — ein Telegramm aus München, von einem Herrn Lindqvist.“ Sie spricht Diktat-Geschwindigkeit. „Er hat es zweimal gelesen und es dann eingeschlossen. In den Schreibtisch, das Sammlungsfach. Das hat er sonst nie getan, Kommissar. Sonst nie.“",
      source: { type: "interrogation", personId: "stern" },
    },
    {
      id: "stern-2",
      title: "Miriam Stern — Der zweite Schlüssel",
      text: "„Er hat mir befohlen, das Telegramm nicht ins Ablagefach zu tun. ›Es bleibt drin‹ — im Sammlungsfach.“ Sie zählt die Öffnungen der Schreibmaschine, konzentriert. „Das Fach ging nur mit dem kleinen Schlüssel. Der Herr hatte zwei — einen am Bund. Und einen… ich weiß nicht mehr. Im Safe. Oder er lag in der Werkstatt? Es war so viel an dem Abend.“",
      source: { type: "interrogation", personId: "stern" },
      fromNight: 2,
    },
    {
      id: "stern-3",
      title: "Miriam Stern — Was er erfand",
      text: "„Die Auktion hätte ihn ruiniert, wenn das Gutachten öffentlich geworden wäre. Aber verstehen Sie richtig, Kommissar:“ Sie sieht auf, mitten im Satz. „Er hat die Sammlung nicht verkauft. Er hat sie erfunden. Und jemand in diesem Haus hat mit der Erfindung sein Leben verdient. Fragen Sie nicht, wer erbt. Fragen Sie, wer verliert, wenn man genau hinsieht.“",
      source: { type: "interrogation", personId: "stern" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "reiss",
          reason: "Gutachten hätte Auktion und Reiss ruiniert (Aussage Stern)",
        },
      ],
    },

    // ── Interrogations: witnesses ─────────────────────────────────────────────
    {
      id: "wendt-1",
      title: "Dr. Emil Wendt — Der Arzt",
      text: "„Ich habe ihn gegen Mitternacht gesehen, wie immer der Erste bei Gewitter.“ Der Arzt wäscht sich die Hände, obwohl sie längst trocken sind. „Ein Schlag, Schädelbasis, die Wucht einer Bronze dieser Klasse. Die Hände? Kaum Verteidigung. Er kannte seinen Mörder, Kommissar. Das ist keine Medizin, das ist eine Vermutung — aber ich sterbe nicht mehr lang, und Sie wissen es auch.“",
      source: { type: "interrogation", personId: "wendt" },
      onlyNight: 1,
      once: true,
      missedText:
        "Dr. Wendt hätte Ihnen den Befund geschildert: ein Schlag, keine Verteidigungswunden — Harlfinger kannte seinen Mörder. Er reiste bei Morgengrauen ab.",
    },
    {
      id: "wendt-2",
      title: "Dr. Emil Wendt — Wachs unter den Nägeln",
      text: "„Ein Wort noch, Kommissar, meine Droschke wartet.“ An der Tür, halb angezogener Mantel. „Unter den Fingernägeln des Toten: keine Blutreste — Wachsschmiere. Frisch. Er hat im Fallen über den Ärmel dessen gestrichen, was ihn erschlug. Ein Mantel aus Wachstuch, wie ihn die Werkstatt trägt. Und in dieser Werkstatt arbeitet eine Frau, die nie gefriert.“",
      source: { type: "interrogation", personId: "wendt" },
      onlyNight: 1,
      once: true,
      missedText:
        "Dr. Wendts Abschiedsbefund — Wachsschmiere unter den Fingernägeln des Opfers — ist mit ihm über die Brücke gegangen. Der früheste physische Hinweis auf die Werkstatt bleibt Ihnen erspart geblieben.",
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Wachsschmiere unter den Fingernägeln des Opfers — Werkstatt-Mantel (Dr. Wendt)",
        },
      ],
    },
    {
      id: "lindqvist-1",
      title: "Oskar Lindqvist — Zweifel",
      text: "„Die Denkerin — ich habe sie in München schon gesehen, im Vorbeigehen, im Katalog.“ Der Gutachter spricht leise, wie in einer Kirche. „Die Patina dieser hier ist… schnell. Manchmal ist schnell nur Sturm und Alter. Manchmal ist schnell auch nur: jemand, der keine Zeit hatte. Sehen Sie selbst hin, Kommissar. Sehen Sie genau hin.“",
      source: { type: "interrogation", personId: "lindqvist" },
      onlyNight: 1,
      once: true,
      missedText:
        "Lindqvists erster Zweifel an der Denkerin — „die Patina ist schnell“ — haben Sie nie gehört. Er reiste nach der zweiten Nacht ab.",
    },
    {
      id: "lindqvist-2",
      title: "Oskar Lindqvist — Die Signatur",
      text: "„Ich habe nachgesehen, während Dr. Wendt die Leiche hob.“ Der Gutachter zeichnet etwas auf den Briefbogen: ein Monogramm. „Unter dem Sockel — eine Werkstatt-Marke. Nicht Harlfingers Silberschrift. Jüngere Wachsreste, Kommissar. Diese Statue ist nicht von 1897. Ich habe es ihm telegraphiert — er rief zurück: ›Schwindler.‹ Er meinte nicht mich.“",
      source: { type: "interrogation", personId: "lindqvist" },
      onlyNight: 2,
      once: true,
      missedText:
        "Lindqvists Signatur-Befund — die Werkstatt-Marke unter dem Sockel, nicht von 1897 — ist mit ihm nach München gereist. Der früheste Beweis der Fälschung ist weg.",
      effects: [
        {
          type: "suspicion",
          suspectId: "fontaine",
          reason: "Werkstatt-Signatur unter dem Sockel — keine Referenz von 1897 (Gutachter Lindqvist)",
        },
      ],
    },
  ],

  nights: [
    {
      number: 1,
      title: "Erste Nacht — Was hast du?",
      intro:
        "Die erste Nacht nach dem Mord. Der Sturm hat nachgelassen, das Haus nicht. Niemand kann abreisen — außer einem, und der geht bei Morgengrauen. Vier Zeitfenster, bevor das Haus schlafen geht. Was zuerst?",
      worldChanges: [
        "Dr. Wendt reist bei Morgengrauen ab, über die notdürftig reparierte Brücke. Sein Wissen geht mit.",
        "Jemand hat in der Nacht am Arbeitszimmer-Schreibtisch gehandelt: Die Schublade, die gestern klemmte, sitzt heute anders.",
        "Maximilian verbringt den Tag mit Petrović — man hat sich „wiedererkannt“.",
        "Die Telephonleitung bleibt tot. Die Staatsanwaltschaft kommt, sobald die Brücke Lastwagen trägt — man rechnet mit dem Ende der dritten Nacht.",
      ],
    },
    {
      number: 2,
      title: "Zweite Nacht — Was das Haus erzählt",
      intro:
        "Die zweite Nacht. Die Gesellschaft kennt Sie jetzt — und Sie sie. Wer nicht befragt wurde, hatte Zeit nachzudenken; wer befragt wurde, hatte Zeit, seiner Version zu trauen. Die Welt hat weitergearbeitet. Ihr Raster auch.",
      worldChanges: [
        "Lindqvist ist zurück in München — sein Signatur-Befund bleibt, was er war: unausgesprochen oder gehört.",
        "Fontaine lässt nachts das Licht in der Werkstatt brennen. Frau Brunner hat es ihr verboten — die Werkstatt bleibt trotzdem hell.",
        "In der Garderobe im Wintergarten hängen die Mäntel heute alle frisch gebürstet. Ein dunkler Fleck wollte nicht weg.",
        "Die Alibis im Haus klingen runder. Nicht wahrer — runder.",
      ],
    },
    {
      number: 3,
      title: "Dritte Nacht — Die letzte Nacht",
      intro:
        "Die letzte Nacht. Morgen trägt die Brücke wieder, und mit ihr kommt die Staatsanwaltschaft — mit Akten, nicht mit Fragen. Sie haben vier Fenster, um zu enden, womit Sie begonnen haben: einer Frage. Anklage — oder Übergabe.",
      worldChanges: [
        "Fontaine packt Kisten. „Restaurierungen in externen Beständen“, heißt es im Haus. Die Kisten sind zu klein für Skulpturen.",
        "Der Wintergarten ist heute abgeriegelt — irgendjemand hat eine neue Angewohnheit mit Garderoben.",
        "Im Haus spricht niemand mehr über die Auktion. Im Haus spricht niemand mehr.",
      ],
    },
  ],

  truth: {
    culpritId: "fontaine",
    courseOfEvents: [
      "21:05 — Harlfinger ruft wutentbrannt in München an: Lindqvists Vorab-Gutachten bestätigt seinen Verdacht. Der Anruf endet mit der toten Leitung des Sturms. (Frau Brunner hörte „Schwindler“ — Katharina, über dem Dachboden, hörte das Ende: „Lügnerin“. Beides war wahr.)",
      "21:15 — Harlfinger lässt das Telegramm und seine eigene Silbernotiz auf den Schreibtisch legen: „Sonnabend. F.“ Er klingelt nach der Restauratorin. Isabelle Fontaine kommt hoch.",
      "21:25 — Konfrontation: Er zeigt auf die Denkerin — „Von Ihnen“. Er kündigt das Ende der Auktion, die Anzeige, das Ende ihres Namens an. Neun Jahre lang hat sie die Sammlung dieses Hauses überlebt gelogen — mit ihm, für ihn, für Reiss.",
      "21:40 — Fontaine hebt die Denkerin — sie weiß, wie man sie trägt — und schlägt zu. Harlfinger fällt gegen die Tischkante; sein Ärmel streift im Fallen den Wachsmantel, Wachstropfen fallen auf die Kante. Blut spritzt auf ihren Ärmelaufschlag.",
      "21:45 — Sie räumt auf: Blut mit dem Werkstattwischtuch, das Sammlungsfach schließt sie mit ihrem zweiten Schlüssel — die rote Bommel, unter den Polierkissen. Die gelben Handschuhe: das linke Paar in die Retuschierlade, das rechte verschwindet. Die Denkerin zurück aufs Podest.",
      "21:50 — Durch den Wintergarten zur Garderobe, den Mantel hinter die Gästemäntel. Steffi Kovac, Zigarette im Verborgenen, sieht die Silhouette — gebückt, groß durch den Mantel — und rennt zurück in die Küche. Ihre „Küche, den ganzen Abend“-Version ist geboren.",
      "22:00 — Petrović sieht sie auf dem Flur zittern — „die friert“. Reiss, längst zurück bei Eleanore, sieht sie ebenfalls. Er sagt nichts: Die Auktion, die Deckung, das wiederholte Schweigen. Um 22:30 läuft in der Werkstatt sehr lange Wasser.",
    ],
    motive:
      "Isabelle Fontaine schuf vor neun Jahren die Fälschung „Die Denkerin“ — im Auftrag des damaligen Auktionshauses. Harlfinger, der sie als Restauratorin rettete, entdeckte am Tatabend durch Lindqvists Vorab-Gutachten die Wahrheit — und mit ihr drohte der Kollaps der Auktion, auf die Reiss und Fontaine ihre Existenz gebaut hatten. Konfrontation, Entlarvung, Anzeige: Für Fontaine stand alles auf dem Spiel — ihr Name, ihre Werkstatt, ihr Leben. Der Schlag mit der eigenen Fälschung war keine Kalkulation. Er war ein Ende.",
  },

  chainLength: 6,
};
