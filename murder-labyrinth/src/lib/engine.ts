import type {
  ActionResult,
  BoardChanges,
  Case,
  Clue,
  Effect,
  Elimination,
  GameState,
  Night,
  Slot,
  Suspect,
  SuspectState,
} from "@/lib/types";

// ─── Initialisation ──────────────────────────────────────────────────────────

export function createInitialState(caseData: Case): GameState {
  const board: Record<string, SuspectState> = {};
  for (const s of caseData.suspects) {
    board[s.id] = { activeEliminations: [], revertedEliminations: [], suspicions: [] };
  }
  return {
    caseId: caseData.id,
    phase: "planning",
    night: 1,
    slot: 0,
    clues: [],
    board,
    interrogated: [],
    searched: [],
    strikes: [],
    log: [],
    missed: [],
    startedAt: Date.now(),
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export interface Person {
  id: string;
  name: string;
  role: string;
  age: number;
  witness?: boolean;
}

export function allPeople(caseData: Case): Person[] {
  return [
    ...caseData.suspects.map((s) => ({ id: s.id, name: s.name, role: s.role, age: s.age })),
    ...caseData.witnesses.map((w) => ({
      id: w.id,
      name: w.name,
      role: w.role,
      age: w.age,
      witness: true,
    })),
  ];
}

export function personById(caseData: Case, id: string) {
  return allPeople(caseData).find((p) => p.id === id);
}

export function locationById(caseData: Case, id: string) {
  return caseData.locations.find((l) => l.id === id);
}

export function clueById(caseData: Case, id: string) {
  return caseData.clues.find((c) => c.id === id);
}

export function suspectById(caseData: Case, id: string): Suspect | undefined {
  return caseData.suspects.find((s) => s.id === id);
}

/** Who is at this location during the given slot? */
export function peopleAtLocation(
  caseData: Case,
  night: Night,
  slot: Slot,
  locationId: string,
): Person[] {
  const plan = caseData.positions[night];
  if (!plan) return [];
  return Object.entries(plan)
    .filter(([, locations]) => locations[slot] === locationId)
    .map(([id]) => personById(caseData, id))
    .filter((p): p is Person => Boolean(p));
}

/** Is the person still in the house during this night? */
export function isPersonPresent(caseData: Case, personId: string, night: Night) {
  return Boolean(caseData.positions[night]?.[personId]);
}

/** Is the face still standing (neither eliminated nor acquitted)? */
export function isStanding(state: SuspectState | undefined) {
  if (!state) return false;
  return !state.acquitted && state.activeEliminations.length === 0;
}

export function standingCount(state: GameState) {
  return Object.values(state.board).filter(isStanding).length;
}

// ─── Clue availability ───────────────────────────────────────────────────────

/**
 * Available clues for an interrogation / a search in the current slot.
 * – Night (fromNight/onlyNight) and slot must match.
 * – `requires` clues must already be collected (confrontations).
 * – Collected clues are never handed out twice.
 */
export function availableClues(
  caseData: Case,
  state: GameState,
  source: Clue["source"],
): Clue[] {
  const { night, slot } = state;
  return caseData.clues.filter((c) => {
    if (c.source.type !== source.type) return false;
    if (
      c.source.type === "interrogation" &&
      source.type === "interrogation" &&
      c.source.personId !== source.personId
    )
      return false;
    if (c.source.type === "search" && source.type === "search" && c.source.locationId !== source.locationId)
      return false;
    if (c.onlyNight !== undefined && c.onlyNight !== night) return false;
    if (c.fromNight !== undefined && night < c.fromNight) return false;
    if (c.slots !== undefined && !c.slots.includes(slot)) return false;
    if (state.clues.includes(c.id)) return false;
    if (c.requires && !c.requires.every((id) => state.clues.includes(id))) return false;
    return true;
  });
}

// ─── Applying effects ─────────────────────────────────────────────────────────

function emptyChanges(): BoardChanges {
  return {
    eliminated: [],
    restored: [],
    suspicions: [],
  };
}

function applyEffects(
  caseData: Case,
  state: GameState,
  effects: Effect[],
  changes: BoardChanges,
  clueId: string,
) {
  for (const effect of effects) {
    switch (effect.type) {
      case "eliminate": {
        for (const id of effect.suspects) {
          const suspect = state.board[id];
          if (!suspect) continue;
          if (suspect.acquitted) continue; // Acquitted faces stay down.
          if (
            suspect.activeEliminations.some(
              (e) => e.clueId === clueId && e.reason === effect.reason,
            )
          )
            continue;
          const elimination: Elimination = { clueId, reason: effect.reason };
          suspect.activeEliminations.push(elimination);
          changes.eliminated.push({ suspectId: id, reason: effect.reason });
        }
        break;
      }
      case "revert": {
        const revertedBy = clueById(caseData, clueId)?.title ?? clueId;
        for (const [id, suspect] of Object.entries(state.board)) {
          const affected = suspect.activeEliminations.filter(
            (e) => e.clueId === effect.targetClueId,
          );
          if (affected.length === 0) continue;
          suspect.activeEliminations = suspect.activeEliminations.filter(
            (e) => e.clueId !== effect.targetClueId,
          );
          for (const e of affected) {
            if (!suspect.acquitted) {
              suspect.revertedEliminations.push({ ...e, revertedBy, revertedByClueId: clueId });
              changes.restored.push({ suspectId: id, reason: effect.text });
            }
          }
        }
        break;
      }
      case "suspicion": {
        const suspect = state.board[effect.suspectId];
        if (
          suspect &&
          !suspect.suspicions.some((s) => s.clueId === clueId && s.reason === effect.reason)
        ) {
          suspect.suspicions.push({ clueId, reason: effect.reason });
          changes.suspicions.push({ suspectId: effect.suspectId, reason: effect.reason });
        }
        break;
      }
    }
  }
}

// ─── Actions ─────────────────────────────────────────────────────────────────

/**
 * Performs an interrogation or a search in the current slot.
 * Mutates `state` (the caller passes a clone) and returns the result
 * for the result screen.
 */
export function runAction(
  caseData: Case,
  state: GameState,
  action: { type: "interrogation" | "search"; locationId: string; personId?: string },
): ActionResult {
  const source: Clue["source"] =
    action.type === "interrogation"
      ? { type: "interrogation", personId: action.personId! }
      : { type: "search", locationId: action.locationId };

  const changes = emptyChanges();
  const clues = availableClues(caseData, state, source);

  for (const clue of clues) {
    applyEffects(caseData, state, clue.effects ?? [], changes, clue.id);
    state.clues.push(clue.id);
  }

  // Deduplicate the change lists.
  changes.eliminated = changes.eliminated.filter(
    (c, i, arr) => arr.findIndex((x) => x.suspectId === c.suspectId && x.reason === c.reason) === i,
  );
  changes.restored = changes.restored.filter(
    (c, i, arr) => arr.findIndex((x) => x.suspectId === c.suspectId && x.reason === c.reason) === i,
  );

  if (action.type === "interrogation" && action.personId) {
    state.interrogated.push(`${action.personId}:${state.night}`);
  } else {
    state.searched.push(`${action.locationId}:${state.night}`);
  }

  state.log.push({
    night: state.night,
    slot: state.slot,
    locationId: action.locationId,
    type: action.type,
    personId: action.personId,
    clueIds: clues.map((c) => c.id),
    foundSomething: clues.length > 0,
  });

  state.phase = "result";

  return {
    action: {
      night: state.night,
      slot: state.slot,
      locationId: action.locationId,
      type: action.type,
      personId: action.personId,
    },
    clues,
    foundSomething: clues.length > 0,
    boardChanges: changes,
  };
}

/** Confirm the result → next slot or night recap. */
export function concludeAction(caseData: Case, state: GameState): GameState {
  if (state.slot >= 3) {
    // Check this night's one-time clues: record missed chances.
    const missed = caseData.clues.filter(
      (c) =>
        c.once &&
        c.onlyNight === state.night &&
        !state.clues.includes(c.id) &&
        !state.missed.includes(c.id),
    );
    for (const c of missed) state.missed.push(c.id);
    state.phase = "night-end";
  } else {
    state.slot = (state.slot + 1) as Slot;
    state.phase = "planning";
  }
  return state;
}

/** Confirm the night recap → next night (or the case ends). */
export function nextNight(caseData: Case, state: GameState): GameState {
  if (state.night >= 3) {
    state.phase = "end";
    state.endType = state.identification?.correct ? "won" : "lost-time";
    return state;
  }
  state.night = (state.night + 1) as Night;
  state.slot = 0;
  state.phase = "planning";
  return state;
}

/** Let the last night pass without accusing → case lost. */
export function surrenderCase(state: GameState): GameState {
  state.phase = "end";
  state.endType = "lost-time";
  return state;
}

export interface IdentificationResult {
  correct: boolean;
  suspectId: string;
  name: string;
  strikes: number;
  lost: boolean;
}

/** Naming the culprit is possible at any time: correct = win, wrong = 1 strike. */
export function identify(
  caseData: Case,
  state: GameState,
  suspectId: string,
): IdentificationResult {
  const suspect = suspectById(caseData, suspectId);
  const correct = caseData.truth.culpritId === suspectId;
  state.identification = {
    night: state.night,
    slot: state.slot,
    suspectId,
    correct,
  };
  if (correct) {
    state.phase = "end";
    state.endType = "won";
    return {
      correct: true,
      suspectId,
      name: suspect?.name ?? suspectId,
      strikes: state.strikes.length,
      lost: false,
    };
  }
  state.strikes.push(suspectId);
  const suspectState = state.board[suspectId];
  if (suspectState) {
    suspectState.acquitted = { night: state.night, slot: state.slot };
    suspectState.activeEliminations = [];
  }
  const lost = state.strikes.length >= 3;
  if (lost) {
    state.phase = "end";
    state.endType = "lost-strikes";
  }
  return {
    correct: false,
    suspectId,
    name: suspect?.name ?? suspectId,
    strikes: state.strikes.length,
    lost,
  };
}

/** Evidence status: how much of the chain has been collected so far. */
export function chainProgress(caseData: Case, state: GameState) {
  const chain = caseData.clues.filter((c) => c.chain);
  const collected = chain.filter((c) => state.clues.includes(c.id));
  return { collected, total: chain.length };
}
