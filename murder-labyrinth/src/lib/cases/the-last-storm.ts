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
    "Morgen trägt die notdürftig reparierte Brücke wieder Lastwagen — und mit ihnen kommt die Staatsanwaltschaft, mit Akten und Spitzfindigkeiten. Sie haben drei Nächte. Zwölf Gesichter um Sie herum. Eines davon lügt.",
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
        "Die zweite Ehefrau: perfekt gekleidet, perfekt beherrscht — und beim Erben perfekt ausgerechnet.",
      claim: "„Ich war den ganzen Abend mit Casimir im Salon. Über die Auktion, über den Sturm. Über uns.“",
    },
    {
      id: "maximilian",
      name: "Maximilian Harlfinger",
      role: "Sohn aus erster Ehe, 34",
      age: 34,
      group: "family",
      profile:
        "Vergnügungen, Spielschulden, ein Erbe, das es nicht mehr gibt. Raucht im Wintergarten, wenn das Haus ihn vergisst.",
      claim: "„Ich war draußen, dann in der Wagenhalle. Petrović hat mich gesehen.“",
    },
    {
      id: "katharina",
      name: "Katharina Harlfinger",
      role: "Tochter, 29",
      age: 29,
      group: "family",
      profile:
        "Spielt Geige auf dem Dachboden, wo sie niemand hört. Der Vater zerbrach ihr mit sechzehn die erste Geige — und kaufte stattdessen Bronzen. Das hat sie ihm nie verziehen.",
      claim: "„Ich war auf dem Dachboden und habe Geige gespielt. Ida Brunner hat es gehört.“",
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
        "Erst seit vier Monaten im Haus — und schon öfter beim heimlichen Rauchen erwischt, als ihr lieb ist. Ihre Augen sehen mehr, als man ihr zutraut.",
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
    {
      id: "wendt",
      name: "Dr. Emil Wendt",
      role: "Hausarzt, 63",
      age: 63,
      description:
        "Hausarzt der Harlfingers seit drei Jahrzehnten. Er fand die Leiche, legte die Todeszeit fest — und wird als Erster über die Brücke gehen.",
    },
    {
      id: "lindqvist",
      name: "Oskar Lindqvist",
      role: "Gutachter aus München, 53",
      age: 53,
      description:
        "Unabhängiger Gutachter, herbeigerufen wegen der Einbruchsserie. Er sieht die Sammlung mit anderen Augen als das Haus.",
    },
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
      fact: "Tatwaffe: die Bronze „Die Denkerin“ — fachkundig gehoben, das Blut im Sockelfalz grob gewischt.",
      title: "Die Denkerin — Tatwaffe",
      icon: "🗿",
      text: "Die Bronze steht zurückgeschoben auf ihr Podest, aus dem Winkel gerückt, den Harlfinger nie toleriert hätte. Im Falz des Sockels: Blut, gewischt — mit einer zu groben Bürste. Das Ding wiegt ein kleines Vermögen. Wer es hob, wusste, wo man es anpackt.",
      source: { type: "search", locationId: "study" },
      chain: true,
    },
    {
      id: "debt-note",
      fact: "Zettel am Schreibtisch: „M. — letzte Zahlung. Danach ist Schluss.“ — ein Ultimatum, Initial M.",
      title: "Ein Zettel in flüchtiger Handschrift",
      icon: "📝",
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
      fact: "Getrockneter Bohnerwachs-Tropfen unter der Schreibtischplatte — jemand mit Wachs am Ärmel stand genau hier, am Tatort.",
      title: "Wachstropfen an der Tischkante",
      icon: "🕯️",
      text: "Unter der Schreibtischplatte, wo gestern noch die Umzugskiste stand: ein dunkler Tropfen, halb verkrustet. Kein Blut — Bohnerwachs, mit einem Stich Spiritus. Es staubte nicht. Es tropfte: Jemand mit Wachs am Ärmel stand genau hier, am Tatort.",
      source: { type: "search", locationId: "study" },
      fromNight: 2,
      chain: true,
    },
    {
      id: "expert-report",
      fact: "Im Sammlungsfach: Lindqvists Telegramm mit Zweifel an der Denkerin — und Harlfingers Notiz „Sonnabend. F.“, ein Termin am Tatabend.",
      title: "Das Sammlungsfach — offen, nicht leer",
      icon: "✉️",
      text: "Das Fach, das am ersten Abend klemmte, sitzt heute anders. Darin: Lindqvists Vorab-Telegramm aus München. „Patina unruhig. Sockelschrift in keinem Werkverzeichnis nachweisbar. Muss die DENKERIN sehen.“ Und darunter, in Harlfingers Silberschrift, ein Termin, eigenhändig: „Sonnabend. F.“ Sonnabend. Der Tatabend. F.",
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
      fact: "In der Werkstatt: frisch geschrubbte Pinselwäsche. Brunner putzt hier nicht — gewaschen wurde kurz nach der Tat.",
      title: "Die Pinselwäsche",
      icon: "🖌️",
      text: "Die Werkstatt riecht nach Spiritus und Bohnerwachs. Auf dem Arbeitstisch: Abgüsse, Retuschierladen, Schmirgel. Und die Pinselwäsche — ihr Wasser noch trüb, als hätte jemand vor wenigen Nächten gewaschen und geschrubbt. Frau Brunner wischt hier nicht. Hier wäscht man nicht Pinsel. Hier wäscht man Spuren.",
      source: { type: "search", locationId: "studio" },
      effects: [
        { type: "suspicion", suspectId: "fontaine", reason: "Frisch geschrubbte Werkstatt (Durchsuchung)" },
      ],
    },
    {
      id: "spare-key",
      fact: "Der zweite Sammlungsfach-Schlüssel lag in der Werkstatt, Wachs am Band — der Täter verschloss das Fach damit.",
      title: "Der zweite Schreibtischschlüssel",
      icon: "🔑",
      text: "In der Werkzeugkiste, unter den Polierkissen: ein kleiner Zweitschlüssel zum Sammlungsfach, an eine rote Wollbommel gebunden. Auf dem Band: frisches Bohnerwachs. Sie wissen, was Sie im Arbeitszimmer gelesen haben: Das Fach war abgeschlossen. Nur mit dem zweiten Schlüssel ließ es sich öffnen — und er hing nicht in Harlfingers Schlüsselbund.",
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
          reason: "Kein Zugang zum zweiten Sammlungsfach-Schlüssel — der Täter verschloss das Fach damit",
        },
      ],
    },
    {
      id: "missing-glove",
      fact: "In der Werkstatt fehlt der rechte gelbe Arbeitshandschuh — seit dem Tatabend.",
      title: "Gelbe Handschuhe, unpaarig",
      icon: "🧤",
      text: "In der Retuschierlade, hinter den Tuschbechern: gelbe Arbeitshandschuhe, gewaschen. Das linke ist da. Das rechte fehlt — und der Staub um die Lücke sagt: seit dem Tatabend.",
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
      fact: "Frische Zigarettenasche im Wintergarten — das Personal raucht hier heimlich. Und sieht alles.",
      title: "Asche hinter den Feigen",
      icon: "🚬",
      text: "Der Wintergarten ist der stille Flur des Hauses: Garderobe, Verbindungsweg, Feigen. Auf dem Stein hinter den Töpfen: Zigarettenasche, frisch geschüttet. Das Personal raucht hier — verbotenerweise. Das Personal sieht hier. Alles.",
      source: { type: "search", locationId: "conservatory" },
    },
    {
      id: "wax-coat",
      fact: "In der Garderobe versteckt: Wachsmantel mit getrocknetem Fleck — kleiner Kragen, kleine Absätze. Keine große Person.",
      title: "Der Wachsmantel",
      icon: "🧥",
      text: "Hinter den Gästemänteln, halb in die Schattenwand gedrückt: ein langer Arbeitsmantel aus Wachstuch, frisch gebürstet — aber am Ärmelaufschlag sitzt ein dunkler Fleck, unter dem Saum getrocknet. Der Kragen ist klein. Und die Absätze, die diesen Saum auf dem Stein abgenutzt haben, gehören keinen großen Füßen.",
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
      fact: "In Eleanores Tasche: Briefe von „C. R.“ — die Affäre mit Reiss, mit der Bitte, „Isabelle die Stange zu halten“.",
      title: "Rote Tinte in der Handtasche",
      icon: "💌",
      text: "In Frau Harlfingers Handtasche, unter dem Spiegel: zwei Briefe, rote Tinte, „C. R.“. „…was zwischen uns ist, bleibt zwischen uns — auch über den achten November hinaus. Halte du Isabelle die Stange — dann hält sie uns die.“ Ein Liebhaber, der um Deckung bittet. Für sich. Für eine andere.",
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
      fact: "Haushaltsbücher: jahrelang 5.000 Mark monatlich an „A. R. — Beratungleistungen“ — beide Spalten Reiters Hand.",
      title: "Die Haushaltsbücher",
      icon: "📒",
      text: "Monatlich, ordentlich, über Jahre hinweg: 5.000 Mark an „A. R. — Beratungleistungen“. Keine Rechnung, kein Storno. Augustin Reiter unterschreibt beide Spalten. Beratungleistungen? Berät der Verwalter sich selbst?",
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
      fact: "Eleanore: den Abend mit Reiss im Salon. Viktor zog sich wütend zurück — seit dem Telegramm.",
      title: "Eleanore Harlfinger — Salon",
      icon: "🛋️",
      text: "„Casimir und ich haben den Abend im Salon verbracht. Über die Auktion gesprochen, über den Sturm. Über uns.“ Sie wärmt den Sherry an der Streichholzflamme — eine Sekunde zu lang, als müsse sie Zeit schinden. „Viktor zog sich nach dem Essen zurück — wie immer, wenn er wütend war. Und er war wütend, Kommissar. Seit dem Telegramm.“",
      source: { type: "interrogation", personId: "eleanore" },
    },
    {
      id: "eleanore-cover",
      fact: "Eleanore deckt Fontaine: Reiss habe ihr gegen 21:30 Wein in die Werkstatt gebracht.",
      title: "Eleanore Harlfinger — Deckung",
      icon: "🍷",
      text: "„Casimir hat Isabelle gegen halb zehn Wein in die Werkstatt gebracht — wie immer, wenn sie lange arbeitet. Die beiden verstehen sich. Sie stand unter Druck, die Auktion stand vor der Tür.“ Sie nickt dazu, als wäre das Nicken ein Eid.",
      source: { type: "interrogation", personId: "eleanore" },
      onlyNight: 2,
      effects: [
        {
          type: "eliminate",
          suspects: ["fontaine"],
          reason: "Alibi: Wein-Abend in der Werkstatt (Eleanores Deckung)",
        },
      ],
    },
    {
      id: "eleanore-recant",
      fact: "Eleanore widerruft: Reiss war ab 21:30 bei ihr im Salon — der „Wein-Abend“ für Fontaine war abgesprochen.",
      title: "Eleanore Harlfinger — Einbruch der Wahrheit",
      icon: "🚫",
      text: "Sie sehen die Briefe an, dann sie. Die Beherrschung bröckelt. „Sie waren für niemanden bestimmt.“ Eine Pause, ein Fensterladen knallt. „Casimir war ab halb zehn bei mir. Im Salon. Er hat niemandem Wein gebracht — schon gar nicht um halb zehn. Er sagte, es sei besser, wenn beide Geschichten einander stützen. Ich habe gestützt, Kommissar. Wofür er gestützt hat — das fragen Sie ihn selbst.“",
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
      fact: "Maximilian: Krach mit dem Vater, dann allein draußen und in der Wagenhalle — kein gesichertes Alibi für das Tatfenster.",
      title: "Maximilian Harlfinger — Wackeliges Alibi",
      icon: "🌧️",
      text: "„Vater und ich hatten Krach. Wegen des Geldes, wegen des Erbes — wegen allem.“ Er dreht die Zigarette, zündet sie nicht an. „Ich war draußen, habe geraucht. Um neun? Vielleicht. Danach… die Wagenhalle. Niemand sieht einen, wenn man es darauf anlegt.“",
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
      fact: "Petrović bestätigt Maximilian in der Wagenhalle — das Alibi steht.",
      title: "Maximilian Harlfinger — Bestätigt",
      icon: "🧾",
      text: "„Petrović hat es bestätigt, ja. Ich war bei den Wagen und habe nachgedacht.“ Ein Blick, der zählt, wie viele Nächte noch bleiben. „Sie nennen das jetzt Alibi. Ich nenne es Pech, dass man mich überhaupt suchte.“",
      source: { type: "interrogation", personId: "maximilian" },
      fromNight: 2,
    },
    {
      id: "maximilian-3",
      fact: "Maximilian ist seit dem Frühjahr enterbt, die Stiftung erbt alles — mit Viktors Tod hätte er weniger als mit seinem Leben.",
      title: "Maximilian Harlfinger — Poesie der Enterbung",
      icon: "💸",
      text: "„Ah — Sie haben vom neuen Testament gehört.“ Er lacht kurz, ohne Freude. „Dann wissen Sie ja: Mit seinem Tod hätte ich weniger als mit seinem Leben. Die Stiftung kriegt alles — seit dem Frühjahr. Ein toter Vater und leere Taschen, Kommissar: Das ist kein Motiv. Das ist Poesie.“",
      source: { type: "interrogation", personId: "maximilian" },
      fromNight: 3,
      requires: ["holzer-testament"],
    },
    {
      id: "katharina-1",
      fact: "Katharina hasst den Vater seit der zerbrochenen Geige mit sechzehn — offene Rechnungen, kein Alibi.",
      title: "Katharina Harlfinger — Die Geige",
      icon: "🎻",
      text: "„Ich habe meinem Vater nichts zu sagen. Und er mir nicht.“ Die Finger spielen ein stilles Stück auf der Tischkante. „Er hat meine Geige zerbrochen, als ich sechzehn war. Vor meinen Augen. In diesem Haus hat alles seinen Preis, sagt man. Ich sage: Geigen kann man ersetzen. Aber manche Rechnungen bleiben offen.“",
      source: { type: "interrogation", personId: "katharina" },
      effects: [
        {
          type: "suspicion",
          suspectId: "katharina",
          reason: "Alter Hass auf das Opfer — zerbrochene Geige (Aussage Nacht 1)",
        },
      ],
    },
    {
      id: "katharina-2",
      fact: "Am Tatabend schrie Harlfinger am Telephon „Lügnerin“ — Katharina hörte es vom Dachboden. Er sprach über eine Frau.",
      title: "Katharina Harlfinger — Lügnerin",
      icon: "👂",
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
      fact: "Katharina sah Steffi Kovac am Tatabend im Wintergarten rauchen — ihr Rat: „Fragen Sie sie nach dem Mantel.“",
      title: "Katharina Harlfinger — Der Hinweis auf Steffi",
      icon: "👀",
      text: "„Sie fragen die Falsche. Steffi war an dem Abend im Wintergarten — rauchen, wie immer, wenn Frau Brunner nicht hinsieht.“ Sie steht auf, dreht sich an der Tür noch einmal um. „Sie hat mehr gesehen, als sie zugibt. Fragen Sie sie nach dem Mantel.“",
      source: { type: "interrogation", personId: "katharina" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "kovac",
          reason: "Sah Kovac am Tatabend im Wintergarten — widerspricht deren Aussage (Aussage Katharina)",
        },
      ],
    },
    {
      id: "augustin-1",
      fact: "Reiter: Portwein mit Holzer im Speisezimmer bis 22:30 — gegenseitiges Alibi.",
      title: "Augustin Reiter — Portwein",
      icon: "🥃",
      text: "„Ich saß mit Bernhard Holzer im Speisezimmer — bis halb elf, beim Portwein. Dreißig Jahre Verwaltung, Kommissar: An einem Abend wie diesem sitzt man nicht allein.“ Er rückt die Bücher zurecht. „Die Bücher sind in Ordnung. Sie sind immer in Ordnung.“",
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
      fact: "Reiter gesteht die verdeckten Entnahmen aus den Haushaltsbüchern — beschämend, aber kein Mordmotiv.",
      title: "Augustin Reiter — Beratungleistungen",
      icon: "💰",
      text: "„Eine Verwechslung. Altlasten aus der Konsolidierung — ich regle das mit der Familie.“ Seine Hand liegt auf den Haushaltsbüchern, die er nie mehr freiwillig hergibt. „Das geht Sie nichts an. Der Mord geht Sie an. Und den hat begangen, wer zu verlieren hatte. Nicht wer zu nehmen hatte.“",
      source: { type: "interrogation", personId: "augustin" },
      fromNight: 3,
      requires: ["ledger-payments"],
      effects: [
        {
          type: "suspicion",
          suspectId: "augustin",
          reason: "Gesteht verdeckte Entnahmen — beschämend, aber kein Mordmotiv",
        },
      ],
    },

    // ── Interrogations: staff ─────────────────────────────────────────────────
    {
      id: "brunner-1",
      fact: "Brunner hörte Harlfinger nach dem Essen telephonieren: „Schwindler!“ — die Leitung starb kurz nach neun.",
      title: "Ida Brunner — Das wütende Telephon",
      icon: "☎️",
      text: "„Das Dinner war um acht fertig. Herr Harlfinger aß kaum.“ Frau Brunner faltet die Serviette, entfaltet sie wieder. „Er telephonierte nach dem Essen — im Arbeitszimmer, Tür sperrangelweit. Er schrie jemandem zu: ›Schwindler!‹ Das hat er gesagt. Um kurz nach neun ging die Leitung tot. Der Herr hat gedonnert, dann hat der Himmel gedonnert.“",
      source: { type: "interrogation", personId: "brunner" },
    },
    {
      id: "brunner-2",
      fact: "Katharina spielte um 21:45 Geige auf dem Dachboden — vom Treppenhaus hörbar.",
      title: "Ida Brunner — Die Geige vom Dachboden",
      icon: "🎵",
      text: "„Fräulein Katharina hat um Viertel vor zehn Geige gespielt. Von dem Dachboden — ich hab es vom Treppenhaus gehört, ich trag ja immer etwas hin und her.“ Sie zählt es wie eine Messe. „Kein Mensch spielt Geige, wenn er gerade jemanden erschlagen hat. Das ist etwas, das man weiß.“",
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
      fact: "Um 22:30 lief in der Werkstatt sehr lange Wasser — so lange wäscht man nicht nur Pinsel.",
      title: "Ida Brunner — Das Wasser",
      icon: "🚿",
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
      fact: "Aus dem Salon spülte Brunner nur ein Glas, eine Kellerflasche fehlt — Reiss’ „langer Abend zu zweit“ stimmt nicht.",
      title: "Ida Brunner — Ein Glas aus dem Salon",
      icon: "🍽️",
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
      fact: "Brunner erkennt den Wachsmantel sofort: Fontaines Arbeitsmantel ist es.",
      title: "Ida Brunner — Der Mantel",
      icon: "🪡",
      text: "Sie beschreiben den Wachsmantel. „Der gehört Fräulein Fontaine. Sie trägt ihn immer in der Werkstatt — dreißig Jahre wasche ich Kleidung in diesem Haus, Kommissar, ich kenne jeden Aufschlag.“ Sie falten die Hände. „Wachs schützt vor Spiritus. Und es verbirgt, was darunter passiert.“",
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
      fact: "Petrović: ganze Nacht Wagenhalle, das Doppeltor ab neun verriegelt — „niemand ist raus“.",
      title: "Jovan Petrović — Wagenhalle",
      icon: "🔒",
      text: "„Ich war in der Wagenhalle. Der Sturm hat am Tor gerüttelt — ich hab den Doppelriegel nachgezogen.“ Er steht breiter als nötig. „Niemand ist raus. Und Herrn Vogel fragen Sie besser nicht — der schläft bei Gewitter. Aber den Riegel hab ich gezogen, Kommissar. Zweimal nachgezogen, um genau zu sein.“",
      source: { type: "interrogation", personId: "petrovic" },
    },
    {
      id: "petrovic-2",
      fact: "Petrović erinnert sich: Maximilian war um 21:30 in der Halle — weinend am Kühler.",
      title: "Jovan Petrović — Erinnerung",
      icon: "🚗",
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
      fact: "Reiss zahlte Petrović zwanzig Mark Schweigegeld. Gesehen hat er trotzdem: Fontaine kurz vor zehn, zitternd, am Flur zur Garderobe.",
      title: "Jovan Petrović — Zwanzig Mark",
      icon: "💵",
      text: "„Herr Reiss hat mir zwanzig Mark gegeben, damit ich nichts gesehen habe.“ Die Hände, die sonst alles in Ordnung bringen, suchen etwas zu tun. „Aber ich hab gesehen: Fräulein Fontaine, kurz vor zehn, auf dem Flur zur Garderobe. Sie hat gezittert. Ich hab gedacht: die friert. Im November friert man, Kommissar.“",      source: { type: "interrogation", personId: "petrovic" },
      fromNight: 3,
      effects: [
        {
          type: "suspicion",
          suspectId: "reiss",
          reason: "Bezahlte Petrović für Schweigen — zwanzig Mark (Geständnis Petrović)",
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
      fact: "Kovac sah um 22:00 einen großen Mann mit langem Mantel am Flur zur Garderobe.",
      title: "Steffi Kovac — Der große Mann",
      icon: "🧍",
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
      fact: "Kovac korrigiert sich: im Wachsmantel wirkt jeder groß — die Gestalt könnte auch eine Frau gewesen sein.",
      title: "Steffi Kovac — Korrektur",
      icon: "🤔",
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
      fact: "Die Gestalt trug gelbe Handschuhe — Werkstatt-Ausstattung, wegen Wachs und Säure.",
      title: "Steffi Kovac — Die Handschuhe",
      icon: "👐",
      text: "„Ich hab nochmal nachgedacht, was ich gesehen hab.“ Sie sagt es herunter wie eine Strafarbeit. „Die Hände. Sie trug Handschuhe — gelbe. So was hat nur die Werkstatt, wegen des Wachs und der Säure. Das ist alles. Das war alles, was ich weiß. Ich schwör’s.“",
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
      fact: "Tor ab neun doppelt verriegelt, die Brücke fort — der Mörder hat in diesem Haus gegessen.",
      title: "Konstantin Vogel — Der geschlossene Kreis",
      icon: "⭕",
      text: "„Das Tor war ab neun verriegelt, Kommissar. Doppelt.“ Er klopft auf das Schlüsselbrett, wie auf eine Bibel. „Niemand raus, niemand rein — die Brücke war eh fort. Der Mörder hat mit Ihnen zu Abend gegessen. So ist das in einem Haus wie diesem.“",
      source: { type: "interrogation", personId: "vogel" },
    },
    {
      id: "vogel-2",
      fact: "Vogel sah Petrović 21:30–22:30 dreimal am Tor — und meldete die tote Telephonleitung.",
      title: "Konstantin Vogel — Planen und Riegel",
      icon: "🚪",
      text: "„Petrović war zwischen halb zehn und halb elf am Tor — dreimal, wegen der Planen. Ich hab ihn jedes Mal gesehen, ich schlafe nämlich doch nicht.“ Der Stuhl knarrt. „Und die Telephonleitung war schon kurz nach neun tot. Ich hab es gemeldet. Niemand wollte es hören — dann war es halt der Sturm.“",
      source: { type: "interrogation", personId: "vogel" },
      fromNight: 2,
      effects: [
        {
          type: "eliminate",
          suspects: ["petrovic"],
          reason: "Alibi: mehrfach am Tor gesehen, 21:30–22:30 (Aussage Vogel)",
        },
      ],
    },
    {
      id: "vogel-3",
      fact: "Wendts Notizbuch liegt noch im Gästezimmer — es weiß mehr, als Vogel je wusste.",
      title: "Konstantin Vogel — Das Notizbuch",
      icon: "📓",
      text: "„Ich kann Ihnen nichts sagen, was Sie nicht besser wissen.“ Er rückt die Mütze zurecht. „Aber Dr. Wendt hat die Leiche angesehen, nicht ich. Und der ist jetzt über alle Berge. Sein Notizbuch liegt noch im Gästezimmer — es weiß mehr, als ich je zu sagen hatte.“",
      source: { type: "interrogation", personId: "vogel" },
      fromNight: 3,
    },

    // ── Interrogations: guests ─────────────────────────────────────────────────
    {
      id: "reiss-cover",
      fact: "Reiss’ Alibi für Fontaine: Katalog-Abend im Atelier — Wein um neun, er ging erst um 22:30.",
      title: "Dr. Casimir Reiss — Die Deckung",
      icon: "🎭",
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
      fact: "Reiss räumt ein, Eleanore und Fontaine „die Stange zu halten“ — und fragt, wer die Auktion wollte.",
      title: "Dr. Casimir Reiss — Stange halten",
      icon: "🤝",
      text: "„Sie meinen, ich widerspräche mich?“ Das Lächeln wird eine Nummer enger. „Madame und Isabelle — ich halte beiden die Stange, ja. Gewitter, Champagner, ein Haus voller Erben: Was soll ein Handelnder tun? Fragen Sie lieber, wer die Auktion wollte — nicht, wen ihre Wahrheit ruiniert hätte.“",
      source: { type: "interrogation", personId: "reiss" },
      fromNight: 2,
    },
    {
      id: "reiss-confession",
      fact: "Reiss gesteht: das Alibi war gelogen. Um 22:00 sah er Fontaine — schweißnass, den Wachsmantel unterm Arm, am Flur zur Garderobe.",
      title: "Dr. Casimir Reiss — Zusammenbruch",
      icon: "💥",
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
      fact: "Fontaine: die ganze Nacht gearbeitet — „Pinsel, Spiritus, Wachs“. Harlfinger war „wie ein Vater“.",
      title: "Isabelle Fontaine — Fassade",
      icon: "🎨",
      text: "„Ich habe gearbeitet. Die ganze Nacht. Pinsel, Spiritus, Wachs.“ Die Hände ruhen auf dem Retuschierkissen, ruhig wie ihre Stimme. „Herr Harlfinger war wie ein Vater für diese Sammlung. Er kannte jedes Stück besser als seine Familie.“ Eine Pause, winzig. „Besser als alle.“",
      source: { type: "interrogation", personId: "fontaine" },
    },
    {
      id: "fontaine-2",
      fact: "Fontaine verteidigt die Denkerin hitzig gegen das Gutachten — so hitzig, dass es auffällt.",
      title: "Isabelle Fontaine — Verteidigung",
      icon: "🛡️",
      text: "„Das Gutachten ist eine Beleidigung.“ Zum ersten Mal wird die Stimme lauter, und sie merkt es selbst. „Lindqvist sieht Gespenster. Die Denkerin ist seit dreißig Jahren in diesem Haus — fragen Sie Frau Brunner, die staubt sie jeden Dienstag.“ Sie atmet. „Sie blüht nicht, Kommissar. Sie patiniert. Langsam. Wie alles hier.“",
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
      fact: "Fontaine packt — sie will gehen, sobald die Brücke trägt.",
      title: "Isabelle Fontaine — Abschied",
      icon: "🧳",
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
      fact: "Notar Holzer: neues Testament seit dem Frühjahr — Maximilian enterbt, die Stiftung erbt alles.",
      title: "Bernhard Holzer — Das neue Testament",
      icon: "📜",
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
      fact: "Holzer bestätigt den Portwein-Abend mit Reiter bis 22:30 — „ein Dieb im Schlaf, kein Mörder“.",
      title: "Bernhard Holzer — Portwein, kollektiv",
      icon: "🍾",
      text: "„Augustin und ich — Speisezimmer, Portwein, bis halb elf. Bei dem Sturm trinkt man nicht allein, und lügen kann er auch nicht, der Alte.“ Holzer wird einfallsreicher beim dritten Glas. „Was er genommen hat, hat er dem Haus genommen, nicht einem Menschen. Verstehen Sie den Unterschied, Kommissar: Er ist ein Dieb im Schlaf. Kein Mörder.“",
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
      fact: "Die Tatwaffe hob jemand, der die Denkerin kennt — so hebt man kein Messer, so hebt man ein Kind.",
      title: "Bernhard Holzer — Besoffen, aber genau",
      icon: "🥴",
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
      fact: "Das Telegramm aus München wurde ins Sammlungsfach eingeschlossen — das tat Harlfinger sonst nie.",
      title: "Miriam Stern — Das Telegramm",
      icon: "🔐",
      text: "„Ich habe bis halb neun Korrespondenz diktiert bekommen. Er war aufgeregt — ein Telegramm aus München, von einem Herrn Lindqvist.“ Sie spricht Diktat-Geschwindigkeit. „Er hat es zweimal gelesen und es dann eingeschlossen. In den Schreibtisch, das Sammlungsfach. Das hat er sonst nie getan, Kommissar. Sonst nie.“",
      source: { type: "interrogation", personId: "stern" },
    },
    {
      id: "stern-2",
      fact: "Das Fach öffnete nur der kleine Schlüssel. Harlfinger hatte zwei — der zweite: im Safe? In der Werkstatt? Stern weiß es nicht mehr.",
      title: "Miriam Stern — Der zweite Schlüssel",
      icon: "🗝️",
      text: "„Er hat mir befohlen, das Telegramm nicht ins Ablagefach zu tun. ›Es bleibt drin‹ — im Sammlungsfach.“ Sie zählt die Öffnungen der Schreibmaschine, konzentriert. „Das Fach ging nur mit dem kleinen Schlüssel. Der Herr hatte zwei — einen am Schlüsselbund, immer bei sich. Und einen… ich weiß nicht mehr. Im Safe. Oder er lag in der Werkstatt? Es war so viel an dem Abend.“",
      source: { type: "interrogation", personId: "stern" },
      fromNight: 2,
    },
    {
      id: "stern-3",
      fact: "Harlfinger hat die Sammlung erfunden, nicht verkauft — das Gutachten hätte Auktion und Reiss ruiniert.",
      title: "Miriam Stern — Was er erfand",
      icon: "🖼️",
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
      fact: "Wendts Befund: ein Schlag an der Schädelbasis, keine Verteidigungswunden — Harlfinger kannte seinen Mörder.",
      title: "Dr. Emil Wendt — Der Arzt",
      icon: "🩺",
      text: "„Ich habe ihn gegen Mitternacht gesehen — wie immer war ich der Erste bei Gewitter.“ Der Arzt wäscht sich die Hände, obwohl sie längst trocken sind. „Ein Schlag, Schädelbasis, die Wucht einer Bronze dieser Klasse. Die Hände? Kaum Verteidigung. Er kannte seinen Mörder, Kommissar. Das ist keine Medizin, das ist eine Vermutung — aber ich bleibe nicht mehr lang, und das wissen Sie auch.“",
      source: { type: "interrogation", personId: "wendt" },
      onlyNight: 1,
      once: true,
      missedText:
        "Dr. Wendt hätte Ihnen den Befund geschildert: ein Schlag, keine Verteidigungswunden — Harlfinger kannte seinen Mörder. Er reiste bei Morgengrauen ab.",
    },
    {
      id: "wendt-2",
      fact: "Unter den Fingernägeln des Toten: frische Wachsschmiere — im Fallen strich er über einen Wachstuchärmel der Werkstatt.",
      title: "Dr. Emil Wendt — Wachs unter den Nägeln",
      icon: "💅",
      text: "„Ein Wort noch, Kommissar, mein Wagen wartet.“ An der Tür, halb angezogener Mantel. „Unter den Fingernägeln des Toten: keine Blutreste — Wachsschmiere. Frisch. Im Fallen hat er über den Mantelärmel dessen gestrichen, der ihn erschlug. Ein Mantel aus Wachstuch, wie ihn die Werkstatt trägt. Und in dieser Werkstatt arbeitet eine Frau, die nie gefriert.“",
      source: { type: "interrogation", personId: "wendt" },
      onlyNight: 1,
      once: true,
      missedText:
        "Dr. Wendts Abschiedsbefund — Wachsschmiere unter den Fingernägeln des Opfers — ist mit ihm über die Brücke gegangen. Der früheste physische Hinweis auf die Werkstatt ist Ihnen entgangen.",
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
      fact: "Lindqvists Zweifel: die Patina der Denkerin wirkt „eilig“ — zu frisch für 1897.",
      title: "Oskar Lindqvist — Zweifel",
      icon: "🧐",
      text: "„Die Denkerin — ich habe sie in München schon gesehen, im Vorbeigehen, im Katalog.“ Der Gutachter spricht leise, wie in einer Kirche. „Die Patina dieser hier wirkt… eilig. Manchmal ist Eile nur Sturm und Alter. Manchmal ist Eile auch nur: jemand, der keine Zeit hatte. Sehen Sie selbst hin, Kommissar. Sehen Sie genau hin.“",
      source: { type: "interrogation", personId: "lindqvist" },
      onlyNight: 1,
      once: true,
      missedText:
        "Lindqvists erster Zweifel an der Denkerin — „die Patina wirkt eilig“ — haben Sie nie gehört. Er reiste nach der zweiten Nacht ab.",
    },
    {
      id: "lindqvist-2",
      fact: "Unter dem Sockel: eine Werkstatt-Marke, nicht Harlfingers Silberschrift — die Statue ist jünger. Sein Telegramm zurück: „Schwindler.“",
      title: "Oskar Lindqvist — Die Signatur",
      icon: "🏷️",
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
        "Jemand hat in der Nacht am Arbeitszimmer-Schreibtisch hantiert: Die Schublade, die gestern klemmte, sitzt heute anders.",
        "Maximilian verbringt den Tag mit Petrović — man hat sich „wiedererkannt“.",
        "Die Telephonleitung bleibt tot. Die Staatsanwaltschaft kommt, sobald die Brücke Lastwagen trägt — man rechnet mit dem Ende der dritten Nacht.",
      ],
    },
    {
      number: 2,
      title: "Zweite Nacht — Was das Haus erzählt",
      intro:
        "Die zweite Nacht. Die Gesellschaft kennt Sie jetzt — und Sie sie. Wer nicht befragt wurde, hatte Zeit nachzudenken; wer befragt wurde, hatte Zeit, seiner Version zu trauen. Die Welt hat weitergearbeitet. Ihr Verdacht auch.",
      worldChanges: [
        "Lindqvist ist zurück in München — sein Signatur-Befund ist mit ihm gegangen. Es sei denn, Sie haben ihn gehört, bevor er fuhr.",
        "Fontaine lässt nachts das Licht in der Werkstatt brennen. Frau Brunner hat es ihr verboten — die Werkstatt bleibt trotzdem hell.",
        "In der Garderobe im Wintergarten hängen die Mäntel heute alle frisch gebürstet. Ein dunkler Fleck wollte nicht weg.",
        "Die Alibis im Haus klingen runder. Nicht wahrer — runder.",
      ],
    },
    {
      number: 3,
      title: "Dritte Nacht — Die letzte Nacht",
      intro:
        "Die letzte Nacht. Morgen trägt die Brücke wieder Lastwagen — und mit ihnen kommt die Staatsanwaltschaft, mit Akten, nicht mit Fragen. Sie haben vier Zeitfenster, um den Fall zu beenden. Benennen — oder Übergabe.",
      worldChanges: [
        "Fontaine packt Kisten. „Restaurierungen in externen Beständen“, heißt es im Haus. Die Kisten sind zu klein für Skulpturen.",
        "Der Wintergarten ist heute abgeriegelt — jemand will nicht, dass man noch einmal in die Garderobe sieht.",
        "Im Haus spricht niemand mehr über die Auktion. Im Haus spricht niemand mehr.",
      ],
    },
  ],

  truth: {
    culpritId: "fontaine",
    courseOfEvents: [
      "21:05 — Harlfinger ruft wutentbrannt in München an: Lindqvists Vorab-Gutachten bestätigt seinen Verdacht. Der Anruf endet mit der toten Leitung des Sturms. (Frau Brunner hörte „Schwindler“ — Katharina, auf dem Dachboden, hörte das Ende: „Lügnerin“. Beides war wahr.)",
      "21:15 — Harlfinger lässt das Telegramm und seine eigene Silbernotiz auf den Schreibtisch legen: „Sonnabend. F.“ Er klingelt nach der Restauratorin. Isabelle Fontaine kommt hoch.",
      "21:25 — Konfrontation: Er zeigt auf die Denkerin — „Von Ihnen“. Er kündigt das Ende der Auktion, die Anzeige, das Ende ihres Namens an. Neun Jahre lang hat sie diese Sammlung mit Lügen am Leben gehalten — mit ihm, für ihn, für Reiss.",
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
