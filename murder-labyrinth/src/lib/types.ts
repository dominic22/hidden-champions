// ─────────────────────────────────────────────────────────────────────────────
// Case schema for the murder labyrinth
//
// A case = fixed truth + a data grid (see README, decision 1):
// suspect board × time slots × locations × statements (with lies) × evidence
// (with availability windows). The engine derives the game state from it.
// Only the prose content (titles, texts, UI strings) is German by design.
// ─────────────────────────────────────────────────────────────────────────────

export type Night = 1 | 2 | 3;
export type Slot = 0 | 1 | 2 | 3;
export type Group = "family" | "staff" | "guest";

/** A face on the whodunit board. */
export interface Suspect {
  id: string;
  name: string;
  role: string;
  age: number;
  group: Group;
  profile: string;
  /** Claimed alibi for the night of the murder (reconstructed). */
  claim: string;
}

/** Witnesses are NOT on the board, but they can leave (missed chances). */
export interface Witness {
  id: string;
  name: string;
  role: string;
  age: number;
  /** Short description for the people list (planning, left column). */
  description?: string;
}

export interface Location {
  id: string;
  name: string;
  short: string;
  description: string;
  /** Only searchable locations offer a "search" action. */
  searchable: boolean;
}

export interface SlotDefinition {
  /** Display label, e.g. "19–20 Uhr". */
  label: string;
}

export type ClueSource =
  | { type: "interrogation"; personId: string }
  | { type: "search"; locationId: string };

export interface Clue {
  id: string;
  title: string;
  /** One-line key fact (Murdoku style) — always visible, scannable. */
  fact: string;
  /** The prose: testimony or discovery report. One click away, never required. */
  text: string;
  /** Icon on the crime board — a single emoji/symbol (e.g. "🗝"). */
  icon?: string;
  source: ClueSource;
  /** Available from this night onwards (inclusive, ascending). */
  fromNight?: Night;
  /** Available only in exactly this night (e.g. witnesses who leave). */
  onlyNight?: Night;
  /** Available only in these slots (default: all). */
  slots?: Slot[];
  /** Counts towards the case's chain of evidence (shown in the ending). */
  chain?: boolean;
  /** Only appears once all listed clues have been collected. */
  requires?: string[];
  /** Missed once → listed as a missed chance in the night recap. */
  once?: boolean;
  /** Text for the night recap when this clue was missed. */
  missedText?: string;
  effects?: Effect[];
}

export type Effect =
  /** Faces fall — an elimination with a reason. */
  | { type: "eliminate"; suspects: string[]; reason: string }
  /** An earlier clue carried eliminations built on a lie or an error —
   *  they are retracted: faces stand back up. */
  | { type: "revert"; targetClueId: string; text: string }
  /** Record a moment of suspicion (accumulates visibly on the token). */
  | { type: "suspicion"; suspectId: string; reason: string };

/** Where each person is during each slot. */
export type PositionPlan = Record<Night, Record<string, [string, string, string, string]>>;

export interface NightDefinition {
  number: Night;
  title: string;
  intro: string;
  /** World changes that happened by the end of this night. */
  worldChanges: string[];
}

export interface Case {
  id: string;
  title: string;
  subtitle: string;
  place: string;
  year: number;
  intro: string[];
  victim: {
    name: string;
    description: string;
    foundAt: string;
    timeOfDeathRough: string;
  };
  slots: SlotDefinition[];
  locations: Location[];
  suspects: Suspect[];
  witnesses: Witness[];
  positions: PositionPlan;
  clues: Clue[];
  nights: NightDefinition[];
  truth: {
    culpritId: string;
    courseOfEvents: string[];
    motive: string;
  };
  chainLength: number;
}

// ─── Game state (client-side, persisted to localStorage) ────────────────────

export interface Elimination {
  clueId: string;
  reason: string;
}

/** A suspicion moment, tied to the clue that produced it (crime board string). */
export interface Suspicion {
  clueId: string;
  reason: string;
}

export interface SuspectState {
  activeEliminations: Elimination[];
  /** `revertedByClueId` = the clue that exposed the lie (gold string on the
   *  crime board). Missing on states saved before the board existed. */
  revertedEliminations: (Elimination & { revertedBy: string; revertedByClueId?: string })[];
  acquitted?: { night: number; slot: number };
  suspicions: Suspicion[];
}

export interface ActionLog {
  night: Night;
  slot: Slot;
  locationId: string;
  type: "interrogation" | "search";
  personId?: string;
  clueIds: string[];
  foundSomething: boolean;
}

export interface GameState {
  caseId: string;
  phase: "planning" | "result" | "night-end" | "end";
  night: Night;
  slot: Slot;
  /** Collected clue ids, in order of discovery. */
  clues: string[];
  board: Record<string, SuspectState>;
  /** `${personId}:${night}` — interrogated this night. */
  interrogated: string[];
  /** `${locationId}:${night}` — searched this night. */
  searched: string[];
  strikes: string[];
  identification?: { night: number; slot: number; suspectId: string; correct: boolean };
  log: ActionLog[];
  /** Missed one-time clues (missed chances). */
  missed: string[];
  endType?: "won" | "lost-strikes" | "lost-time";
  startedAt: number;
}

/** Result of a performed action (for the result screen). */
export interface ActionResult {
  action: {
    night: Night;
    slot: Slot;
    locationId: string;
    type: "interrogation" | "search";
    personId?: string;
  };
  clues: Clue[];
  foundSomething: boolean;
  boardChanges: BoardChanges;
}

export interface BoardChanges {
  eliminated: { suspectId: string; reason: string }[];
  restored: { suspectId: string; reason: string }[];
  suspicions: { suspectId: string; reason: string }[];
}
