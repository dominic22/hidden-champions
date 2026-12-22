"use client";

import { useState } from "react";

import { HouseMap } from "@/components/house-map";
import { Expandable } from "@/components/expandable";
import { avatarDataUri } from "@/lib/avatars";
import { isStanding, peopleAtLocation } from "@/lib/engine";
import type { LastAction } from "@/lib/store";
import type {
  Case,
  Clue,
  GameState,
  Group,
  Night,
  Slot,
  Suspect,
  Witness,
} from "@/lib/types";

interface PlanningProps {
  caseData: Case;
  state: GameState;
  lastAction: LastAction | null;
  onAction: (type: "interrogation" | "search", locationId: string, personId?: string) => void;
  onProceed: () => void;
}

const GROUP_LABELS: Record<Group, string> = {
  family: "Familie",
  staff: "Personal",
  guest: "Gast",
};

const AVATAR_FRAME: Record<Group | "witness", string> = {
  family: "border-gold/70",
  staff: "border-blue/70",
  guest: "border-moss/70",
  witness: "border-dashed border-gold",
};

type HousePerson =
  | { kind: "suspect"; data: Suspect }
  | { kind: "witness"; data: Witness };

/** Everyone with a position plan tonight, in board order (suspects, then witnesses). */
function peopleTonight(caseData: Case, night: Night): HousePerson[] {
  const plan = caseData.positions[night];
  const entries: HousePerson[] = [];
  for (const suspect of caseData.suspects) {
    if (plan?.[suspect.id]) entries.push({ kind: "suspect", data: suspect });
  }
  for (const witness of caseData.witnesses) {
    if (plan?.[witness.id]) entries.push({ kind: "witness", data: witness });
  }
  return entries;
}

/** Where a person is right now (this night, this slot). */
function locationIdOf(
  caseData: Case,
  night: Night,
  slot: Slot,
  personId: string,
): string | undefined {
  return caseData.positions[night]?.[personId]?.[slot];
}

interface ActionResultProps {
  caseData: Case;
  slotLabel: string;
  action: LastAction;
  onProceed: () => void;
}

/** The burned time window's outcome — shown in the details panel, not on a page of its own. */
function ActionResult({ caseData, slotLabel, action, onProceed }: ActionResultProps) {
  const clues = action.clueIds
    .map((id) => caseData.clues.find((c) => c.id === id))
    .filter((c): c is Clue => Boolean(c));
  const suspectName = (id: string) =>
    caseData.suspects.find((s) => s.id === id)?.name ?? id;
  const hasChanges =
    action.changes.eliminated.length > 0 ||
    action.changes.restored.length > 0 ||
    action.changes.suspicions.length > 0;

  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.25em] text-muted">
        {slotLabel} · verbrannt
      </p>
      <h4 className="font-display text-lg">
        {action.type === "interrogation"
          ? `Verhör: ${action.personName}`
          : `Durchsuchung: ${action.locationName}`}
      </h4>

      {!action.foundSomething && (
        <p className="mt-2 text-sm italic leading-relaxed text-muted">
          {action.type === "interrogation"
            ? "„Ich habe Ihnen alles gesagt, was ich zu sagen habe.“"
            : "Nichts. Staub, Boden, Stille."}
        </p>
      )}

      {clues.map((clue) => (
        <div
          key={clue.id}
          className="mt-3 rounded-sm border border-line/60 bg-ink/40 p-3"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h5 className="font-display text-sm text-gold">{clue.title}</h5>
            {clue.chain && (
              <span className="rounded-sm border border-gold/50 px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-gold">
                Beweiskette
              </span>
            )}
          </div>
          <p className="mt-1.5 text-sm font-medium leading-relaxed text-cream">
            {clue.fact}
          </p>
          <Expandable
            className="mt-1"
            label={
              clue.source.type === "interrogation"
                ? "Aussage im Wortlaut"
                : "Fund im Detail"
            }
          >
            <p className="border-l-2 border-line/60 pl-2.5 text-sm italic leading-relaxed text-cream/70">
              {clue.text}
            </p>
          </Expandable>
        </div>
      ))}

      {hasChanges && (
        <div className="mt-3">
          <p className="font-display text-xs uppercase tracking-widest text-gold">
            Das Netz zieht sich enger
          </p>
          <ul className="mt-1.5 flex flex-col gap-1 text-sm leading-snug">
            {action.changes.eliminated.map((c, i) => (
              <li key={`e-${i}`}>
                <span className="text-blood">✕</span>{" "}
                <span className="font-display">{suspectName(c.suspectId)}</span>{" "}
                <span className="text-xs text-muted">— {c.reason}</span>
              </li>
            ))}
            {action.changes.restored.map((c, i) => (
              <li key={`r-${i}`}>
                <span className="text-gold">↺</span>{" "}
                <span className="font-display">{suspectName(c.suspectId)}</span>{" "}
                <span className="text-xs text-muted">— {c.reason}</span>
              </li>
            ))}
            {action.changes.suspicions.map((c, i) => (
              <li key={`s-${i}`}>
                <span className="text-blood">⚠</span>{" "}
                <span className="font-display">{suspectName(c.suspectId)}</span>{" "}
                <span className="text-xs text-muted">— {c.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={onProceed}
        className="mt-4 w-full rounded-sm border border-gold bg-gold/10 px-4 py-2 font-display text-sm uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-night"
      >
        Nächstes Zeitfenster
      </button>
    </div>
  );
}

export function Planning({
  caseData,
  state,
  lastAction,
  onAction,
  onProceed,
}: PlanningProps) {
  const nightDef = caseData.nights.find((n) => n.number === state.night);
  const slotLabel = caseData.slots[state.slot].label;
  const inResult = state.phase === "result";

  // Default to the crime scene if it exists — otherwise the first room.
  const defaultRoom =
    caseData.locations.find((l) => l.id === "study") ?? caseData.locations[0]!;
  const [selectedLocationId, setSelectedLocationId] = useState(defaultRoom.id);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  const selectLocation = (locationId: string) => {
    setSelectedLocationId(locationId);
    setSelectedPersonId(null);
  };
  const selectPerson = (personId: string) => {
    setSelectedPersonId((prev) => (prev === personId ? null : personId));
  };

  const isInterrogated = (personId: string) =>
    state.interrogated.includes(`${personId}:${state.night}`);

  const location = caseData.locations.find((l) => l.id === selectedLocationId);
  const peopleInRoom = location
    ? peopleAtLocation(caseData, state.night, state.slot, location.id)
    : [];
  const alreadySearched =
    location != null && state.searched.includes(`${location.id}:${state.night}`);

  const selectedSuspect = caseData.suspects.find((s) => s.id === selectedPersonId);
  const selectedWitness =
    selectedSuspect == null
      ? caseData.witnesses.find((w) => w.id === selectedPersonId)
      : undefined;
  const selectedPersonRoomId =
    selectedPersonId != null
      ? locationIdOf(caseData, state.night, state.slot, selectedPersonId)
      : undefined;
  const selectedPersonRoom =
    selectedPersonRoomId != null
      ? caseData.locations.find((l) => l.id === selectedPersonRoomId)
      : undefined;

  // World changes that have already happened (previous nights) — the current
  // night's changes only unfold at its end, so they stay hidden for now.
  const worldChangesSoFar = caseData.nights
    .filter((n) => n.number < state.night)
    .flatMap((n) => n.worldChanges.map((text) => ({ night: n.number, text })));

  const suspectState = selectedSuspect ? state.board[selectedSuspect.id] : undefined;
  const standing = isStanding(suspectState);

  /** While a window is burned, the board freezes — read the report, then move on. */
  const frozen = inResult ? "pointer-events-none opacity-60" : "";

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)_340px] xl:grid-cols-[260px_minmax(0,1fr)_380px]">
      {/* ── Left: the people in the house ──────────────────────────────── */}
      <aside className={`ml-karte rounded-sm p-3 ${frozen}`}>
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="font-display text-sm uppercase tracking-[0.2em] text-gold">
            Personen im Haus
          </h3>
          <span className="text-[11px] text-muted">
            {peopleTonight(caseData, state.night).length}
          </span>
        </div>

        <div className="mt-2 grid max-h-[calc(100vh-8rem)] grid-cols-2 gap-1 overflow-y-auto">
          {peopleTonight(caseData, state.night).map(({ kind, data }) => {
            const suspectStateHere =
              kind === "suspect" ? state.board[data.id] : undefined;
            const fallenHere =
              kind === "suspect" && !isStanding(suspectStateHere);
            const frame =
              kind === "suspect" ? AVATAR_FRAME[data.group] : AVATAR_FRAME.witness;
            const isSelected = selectedPersonId === data.id;

            return (
              <button
                key={data.id}
                type="button"
                onClick={() => selectPerson(data.id)}
                className={`flex flex-col items-center gap-1 rounded-sm border p-1.5 text-center transition-colors ${
                  isSelected
                    ? "border-gold bg-gold/10"
                    : "border-transparent hover:border-line hover:bg-panel-hoch/60"
                }`}
              >
                <span className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
                  <img
                    src={avatarDataUri(data.id)}
                    alt=""
                    aria-hidden
                    loading="lazy"
                    className={`size-12 rounded-full border ${frame} ${
                      fallenHere ? "opacity-35" : ""
                    }`}
                  />
                  {isInterrogated(data.id) && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-gold"
                      title="Heute verhört"
                    />
                  )}
                </span>
                <span className="w-full min-w-0">
                  <span
                    className={`block truncate font-display text-[11px] leading-tight ${
                      fallenHere
                        ? "text-muted line-through decoration-blood/70"
                        : "text-cream"
                    }`}
                  >
                    {data.name}
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-tight text-muted">
                    {data.role}
                  </span>
                  {kind === "witness" && (
                    <span className="mt-0.5 block text-[9px] uppercase tracking-widest text-gold">
                      Zeuge
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </aside>

      {/* ── Center: what happened + the house ─────────────────────────── */}
      <div className="flex min-w-0 flex-col gap-4">
        {/* What happened / changed during the night */}
        <div className="ml-karte rounded-sm p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.25em] text-muted">
                Was geschah diese Nacht
              </p>
              <h3 className="font-display text-lg">
                {nightDef?.title ?? `Nacht ${state.night}`}
              </h3>
            </div>
            <div className="text-right">
              <p className="font-display text-2xl text-gold">{slotLabel}</p>
              <div
                className="mt-1 flex justify-end gap-1"
                title="Verbleibende Zeitfenster dieser Nacht"
              >
                {caseData.slots.map((_, i) => (
                  <span
                    key={i}
                    className={`h-2 w-5 rounded-sm ${
                      i < state.slot ? "bg-line" : i === state.slot ? "bg-gold" : "bg-panel-hoch"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <p className="mt-2 text-sm leading-relaxed text-muted">{nightDef?.intro}</p>

          {state.night === 1 ? (
            <p className="mt-3 rounded-sm border border-line/60 bg-ink/40 p-2 text-xs leading-relaxed text-muted">
              <span className="text-blood">Das Opfer:</span> {caseData.victim.name} —{" "}
              {caseData.victim.description} Gefunden: {caseData.victim.foundAt}, Todeszeit{" "}
              {caseData.victim.timeOfDeathRough}.
            </p>
          ) : (
            worldChangesSoFar.length > 0 && (
              <div className="mt-3 rounded-sm border border-line/60 bg-ink/40 p-2">
                <p className="text-[11px] uppercase tracking-widest text-muted">
                  Was sich seither verändert hat
                </p>
                <ul className="mt-1 flex flex-col gap-1 text-xs leading-relaxed text-muted">
                  {worldChangesSoFar.map((change, i) => (
                    <li key={i} className="flex gap-1.5">
                      <span className="shrink-0 text-gold/70">Nacht {change.night}:</span>
                      <span>{change.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          )}
        </div>

        {/* The house: rooms and who is where */}
        <div className={frozen}>
          <HouseMap
            caseData={caseData}
            state={state}
            selectedLocationId={selectedLocationId}
            selectedPersonId={selectedPersonId}
            onSelectLocation={selectLocation}
            onSelectPerson={selectPerson}
          />
        </div>

        {!inResult && (
          <p className="text-center text-[11px] text-muted">
            Jede Handlung verbraucht das aktuelle Zeitfenster. Was Sie nicht tun, tun andere.
          </p>
        )}
      </div>

      {/* ── Right: details of a person or room — or the burned window's report ── */}
      <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
        <div className="ml-karte rounded-sm p-4">
          {inResult && lastAction ? (
            <ActionResult
              caseData={caseData}
              slotLabel={slotLabel}
              action={lastAction}
              onProceed={onProceed}
            />
          ) : selectedSuspect ? (
            /* ── Person details (suspect) ── */
            <div>
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
                <img
                  src={avatarDataUri(selectedSuspect.id)}
                  alt=""
                  aria-hidden
                  className={`size-16 shrink-0 rounded-full border ${
                    AVATAR_FRAME[selectedSuspect.group]
                  } ${!standing ? "opacity-40" : ""}`}
                />
                <div className="min-w-0">
                  <p className="font-display text-lg leading-tight">{selectedSuspect.name}</p>
                  <p className="text-xs text-muted">{selectedSuspect.role}</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-widest text-gold/80">
                    {GROUP_LABELS[selectedSuspect.group]}
                  </p>
                </div>
              </div>

              <p className="mt-3 rounded-sm border border-line/60 bg-ink/40 p-2 text-sm italic leading-relaxed text-cream/80">
                {selectedSuspect.claim}
              </p>
              <Expandable className="mt-2" label="Mehr zur Person">
                <p className="text-sm leading-relaxed text-muted">
                  {selectedSuspect.profile}
                </p>
              </Expandable>

              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] uppercase tracking-widest">
                {isInterrogated(selectedSuspect.id) && (
                  <span className="rounded-sm border border-gold/60 px-1.5 py-0.5 text-gold">
                    heute verhört
                  </span>
                )}
                {suspectState?.acquitted ? (
                  <span className="rounded-sm border border-gold/60 px-1.5 py-0.5 text-gold">
                    entlastet (Nacht {suspectState.acquitted.night})
                  </span>
                ) : standing ? (
                  <span className="rounded-sm border border-line px-1.5 py-0.5 text-muted">
                    noch unter Verdacht
                  </span>
                ) : (
                  <span className="rounded-sm border border-blood/60 px-1.5 py-0.5 text-blood">
                    ausgeschlossen
                  </span>
                )}
              </div>

              {!standing &&
                !suspectState?.acquitted &&
                suspectState?.activeEliminations.length ? (
                  <ul className="mt-2 list-disc pl-4 text-xs leading-snug text-muted">
                    {suspectState.activeEliminations.map((entry) => (
                      <li key={entry.clueId}>{entry.reason}</li>
                    ))}
                  </ul>
                ) : null}

              {suspectState?.suspicions.length ? (
                <ul className="mt-2 list-disc pl-4 text-xs leading-snug text-muted">
                  {suspectState.suspicions.map((suspicion) => (
                    <li key={`${suspicion.clueId}-${suspicion.reason}`}>{suspicion.reason}</li>
                  ))}
                </ul>
              ) : null}

              {selectedPersonRoom && (
                <p className="mt-2 text-xs text-muted">
                  Jetzt im{" "}
                  <button
                    type="button"
                    onClick={() => selectLocation(selectedPersonRoom.id)}
                    className="text-gold underline-offset-2 hover:underline"
                  >
                    {selectedPersonRoom.name}
                  </button>
                  .
                </p>
              )}

              <button
                type="button"
                disabled={!selectedPersonRoom}
                onClick={() =>
                  selectedPersonRoom &&
                  onAction("interrogation", selectedPersonRoom.id, selectedSuspect.id)
                }
                className="mt-3 w-full rounded-sm border border-line px-2.5 py-2 text-xs uppercase tracking-widest text-muted transition-colors hover:border-gold hover:text-gold disabled:opacity-40"
              >
                {isInterrogated(selectedSuspect.id) ? "erneut verhören" : "verhören"}
              </button>
            </div>
          ) : selectedWitness ? (
            /* ── Person details (witness) ── */
            <div>
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
                <img
                  src={avatarDataUri(selectedWitness.id)}
                  alt=""
                  aria-hidden
                  className={`size-16 shrink-0 rounded-full border ${AVATAR_FRAME.witness}`}
                />
                <div className="min-w-0">
                  <p className="font-display text-lg leading-tight">{selectedWitness.name}</p>
                  <p className="text-xs text-muted">{selectedWitness.role}</p>
                  <p className="mt-0.5 text-[10px] uppercase tracking-widest text-gold/80">
                    Zeuge — kein Verdächtiger
                  </p>
                </div>
              </div>

              {selectedWitness.description && (
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  {selectedWitness.description}
                </p>
              )}

              <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] uppercase tracking-widest">
                {isInterrogated(selectedWitness.id) && (
                  <span className="rounded-sm border border-gold/60 px-1.5 py-0.5 text-gold">
                    heute verhört
                  </span>
                )}
                <span className="rounded-sm border border-line px-1.5 py-0.5 text-muted">
                  reist ab — verhören, solange da
                </span>
              </div>

              {selectedPersonRoom && (
                <p className="mt-2 text-xs text-muted">
                  Jetzt im{" "}
                  <button
                    type="button"
                    onClick={() => selectLocation(selectedPersonRoom.id)}
                    className="text-gold underline-offset-2 hover:underline"
                  >
                    {selectedPersonRoom.name}
                  </button>
                  .
                </p>
              )}

              <button
                type="button"
                disabled={!selectedPersonRoom}
                onClick={() =>
                  selectedPersonRoom &&
                  onAction("interrogation", selectedPersonRoom.id, selectedWitness.id)
                }
                className="mt-3 w-full rounded-sm border border-line px-2.5 py-2 text-xs uppercase tracking-widest text-muted transition-colors hover:border-gold hover:text-gold disabled:opacity-40"
              >
                {isInterrogated(selectedWitness.id) ? "erneut verhören" : "verhören"}
              </button>
            </div>
          ) : location ? (
            /* ── Room details ── */
            <div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-display text-lg">
                  {location.name}{" "}
                  <span className="ml-1 text-xs text-muted">{location.short}</span>
                </h4>
                {location.id === "study" && (
                  <span className="rounded-sm border border-blood/60 px-1 text-[10px] uppercase tracking-widest text-blood">
                    Tatort
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {location.description}
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-widest text-muted">
                {peopleInRoom.length === 0
                  ? "niemand ist hier"
                  : `${peopleInRoom.length} ${
                      peopleInRoom.length === 1 ? "Person" : "Personen"
                    } hier`}
              </p>

              {/* People present — click for details, verhören directly */}
              <div className="mt-3 flex flex-col gap-2">
                {peopleInRoom.map((person) => {
                  const personSuspect = caseData.suspects.find((s) => s.id === person.id);
                  const personState = personSuspect
                    ? state.board[personSuspect.id]
                    : undefined;
                  return (
                    <div key={person.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => selectPerson(person.id)}
                        title={`${person.name} — Details`}
                        className="shrink-0"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
                        <img
                          src={avatarDataUri(person.id)}
                          alt=""
                          aria-hidden
                          loading="lazy"
                          className={`size-9 rounded-full border ${
                            personSuspect
                              ? AVATAR_FRAME[personSuspect.group]
                              : AVATAR_FRAME.witness
                          } ${personSuspect && !isStanding(personState) ? "opacity-35" : ""}`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => selectPerson(person.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block truncate text-sm">
                          {person.name}{" "}
                          {person.witness && (
                            <span className="text-[10px] uppercase tracking-widest text-gold">
                              Zeuge
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {person.role}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onAction("interrogation", location.id, person.id)}
                        className="shrink-0 rounded-sm border border-line px-2.5 py-1 text-xs transition-colors hover:border-gold hover:text-gold"
                      >
                        {isInterrogated(person.id) ? "erneut verhören" : "verhören"}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Search — or the hint that there is nothing to find */}
              {location.searchable ? (
                <button
                  type="button"
                  onClick={() => onAction("search", location.id)}
                  className="mt-3 w-full rounded-sm border border-line px-2.5 py-2 text-xs uppercase tracking-widest text-muted transition-colors hover:border-gold hover:text-gold"
                >
                  {alreadySearched ? "erneut durchsuchen" : "durchsuchen"}
                </button>
              ) : (
                <p className="mt-3 text-center text-[11px] uppercase tracking-widest text-muted/70">
                  Hier gibt es nichts zu durchsuchen
                </p>
              )}
            </div>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
