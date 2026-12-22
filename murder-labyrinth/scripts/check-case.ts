// Consistency check for the case "Der letzte Sturm" (not production code).
// Run with: npx tsx scripts/check-case.ts
import {
  identify,
  concludeAction,
  createInitialState,
  isStanding,
  nextNight,
  runAction,
  suspectById,
} from "@/lib/engine";
import type { Case, GameState } from "@/lib/types";
import { theLastStorm } from "@/lib/cases/the-last-storm";

const caseData: Case = theLastStorm;
const problems: string[] = [];

// 1. Person consistency
const people = new Set([...caseData.suspects, ...caseData.witnesses].map((p) => p.id));
for (const [night, plan] of Object.entries(caseData.positions)) {
  for (const [personId, locations] of Object.entries(plan)) {
    if (!people.has(personId)) problems.push(`Position for unknown person ${personId} (night ${night})`);
    if (locations.length !== 4) problems.push(`${personId} night ${night}: ${locations.length} instead of 4 slots`);
    for (const locationId of locations) {
      if (!caseData.locations.some((l) => l.id === locationId))
        problems.push(`Unknown location ${locationId} (${personId}, night ${night})`);
    }
  }
}

// 2. Clue references
for (const clue of caseData.clues) {
  if (!clue.fact?.trim()) problems.push(`${clue.id}: missing one-line fact`);
  else if (clue.fact.length > 160)
    problems.push(`${clue.id}: fact too long (${clue.fact.length} chars, max 160)`);
  if (!clue.icon?.trim())
    problems.push(`${clue.id}: missing crime-board icon (single emoji/symbol)`);
  else if (clue.icon.length > 8)
    problems.push(`${clue.id}: icon should be a single emoji/symbol (got ${clue.icon.length} chars)`);
  const source = clue.source;
  if (source.type === "interrogation" && !people.has(source.personId))
    problems.push(`${clue.id}: unknown person`);
  if (source.type === "search" && !caseData.locations.some((l) => l.id === source.locationId))
    problems.push(`${clue.id}: unknown location`);
  if (source.type === "search" && !caseData.locations.find((l) => l.id === source.locationId)?.searchable)
    problems.push(`${clue.id}: location is not searchable`);
  for (const id of clue.requires ?? []) {
    if (!caseData.clues.some((c) => c.id === id)) problems.push(`${clue.id} requires unknown clue ${id}`);
  }
  for (const effect of clue.effects ?? []) {
    if (effect.type === "eliminate" || effect.type === "suspicion") {
      const ids = effect.type === "eliminate" ? effect.suspects : [effect.suspectId];
      for (const id of ids) {
        if (!caseData.suspects.some((s) => s.id === id))
          problems.push(`${clue.id}: unknown suspect ${id}`);
      }
    }
    if (effect.type === "revert" && !caseData.clues.some((c) => c.id === effect.targetClueId))
      problems.push(`${clue.id}: reverts unknown clue`);
  }
}

// 3. Chain of evidence
const chainCount = caseData.clues.filter((c) => c.chain).length;
if (chainCount !== caseData.chainLength)
  problems.push(`chainLength ${caseData.chainLength} ≠ ${chainCount} chain clues`);
if (!caseData.suspects.some((s) => s.id === caseData.truth.culpritId))
  problems.push("Culprit is not on the board");

// 4. Simulated target run: at the end, only the culprit may be left standing.
let state: GameState | null = createInitialState(caseData);

const step = (type: "interrogation" | "search", locationId: string, personId?: string) => {
  if (!state || state.phase !== "planning")
    throw new Error(`Phase error at ${locationId}/${personId}`);
  runAction(caseData, state, { type, locationId, personId });
  state = concludeAction(caseData, state);
};

// Night 1: gatekeeper (closed circle), Kovac ("large man" — 7 faces fall),
// study (murder weapon), Brunner in the kitchen.
step("interrogation", "entrance", "vogel");
step("interrogation", "conservatory", "kovac");
step("search", "study");
step("interrogation", "kitchen", "brunner");

// Night 1 ends — Dr. Wendt's chances are missed (he leaves at dawn).
const missedNight1 = state!.missed.length;
if (missedNight1 < 2)
  problems.push(`Night 1: only ${missedNight1} missed chances recorded (Wendt + Lindqvist expected)`);

// Fontaine (small) must have fallen after kovac-1.
if (isStanding(state!.board["fontaine"]))
  problems.push("After kovac-1, Fontaine (small) must be eliminated");

state = nextNight(caseData, state!);

// Night 2: conservatory (wax coat), confront Kovac (revert!), study (report), salon (letters).
step("search", "conservatory");
step("interrogation", "conservatory", "kovac");
if (!isStanding(state!.board["fontaine"]))
  problems.push("After kovac-2 (coat correction), Fontaine must stand again");
step("search", "study");
step("search", "salon");

state = nextNight(caseData, state!);

// Night 3: Eleanore (recants cover), studio (spare key — checkmate), Reiss (confession), identify.
step("interrogation", "salon", "eleanore");
step("search", "studio");
step("interrogation", "salon", "reiss");

const standingAtEnd = caseData.suspects.filter((s) => isStanding(state!.board[s.id]));
if (standingAtEnd.length !== 1 || standingAtEnd[0].id !== caseData.truth.culpritId) {
  problems.push(
    `After the full chain only the culprit may stand — standing: ${standingAtEnd.map((s) => s.id).join(", ")}`,
  );
}

const verdict = identify(caseData, state!, "fontaine");
if (!verdict.correct) problems.push("Identifying the culprit must succeed");

// 5. Wrong identifications: strikes + acquittal
const state2 = createInitialState(caseData);
const first = identify(caseData, state2, "vogel");
if (first.correct || state2.strikes.length !== 1) problems.push("Strike logic: 1st wrong identification");
identify(caseData, state2, "brunner");
const third = identify(caseData, state2, "stern");
if (!third.lost || state2.phase !== "end") problems.push("After 3 strikes the case must be lost");
if (isStanding(state2.board["vogel"])) problems.push("Wrongly identified must be acquitted");

// 6. Summary output
const culprit = suspectById(caseData, caseData.truth.culpritId);
console.log(`\nCase: ${caseData.title}`);
console.log(`Culprit: ${culprit?.name} (${culprit?.role})`);
console.log(`Chain of evidence: ${chainCount} pieces`);
console.log(`Missed chances after night 1: ${missedNight1}`);
console.log(`Clues total: ${caseData.clues.length}`);
console.log(`Icons on the crime board: ${caseData.clues.filter((c) => c.icon).length}`);

if (problems.length > 0) {
  console.error(`\n✗ ${problems.length} problems:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("\n✓ Case consistency and target run: all good.");
