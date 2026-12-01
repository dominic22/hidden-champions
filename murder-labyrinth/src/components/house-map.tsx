"use client";

import { avatarDataUri } from "@/lib/avatars";
import { isStanding, peopleAtLocation } from "@/lib/engine";
import type { Case, GameState, Group } from "@/lib/types";

interface HouseMapProps {
  caseData: Case;
  state: GameState;
  selectedLocationId: string;
  selectedPersonId: string | null;
  onSelectLocation: (locationId: string) => void;
  onSelectPerson: (personId: string) => void;
}

/**
 * Floor plan of the house — murdoku style: rooms as zones on a plan,
 * people as tokens at their position for the current night and slot.
 * Every room is selectable; whether a search is possible there is only
 * revealed in the details panel (rooms without search clues simply offer
 * no search). Rooms without a spot on the plan fall back to a stacked strip.
 */
const ROOM_GRID_AREAS = [
  '"study dining-room salon"',
  '"studio conservatory kitchen"',
  '"entrance entrance entrance"',
].join(" ");

const PLANNED_ROOMS = new Set([
  "study",
  "dining-room",
  "salon",
  "studio",
  "conservatory",
  "kitchen",
  "entrance",
]);

const MAP_MIN_WIDTH_PX = 520;

type TokenGroup = Group | "witness";

const TOKEN_STYLE: Record<TokenGroup, string> = {
  family: "border-gold/70",
  staff: "border-blue/70",
  guest: "border-moss/70",
  witness: "border-dashed border-gold",
};

interface TokenProps {
  id: string;
  name: string;
  role: string;
  group: TokenGroup;
  /** Suspects only: eliminated faces are dimmed and crossed on the map. */
  eliminated: boolean;
  acquitted: boolean;
  /** Interrogated this night → small gold dot. */
  interrogated: boolean;
  suspicionCount: number;
  selected: boolean;
  onSelect: () => void;
}

function Token({
  id,
  name,
  role,
  group,
  eliminated,
  acquitted,
  interrogated,
  suspicionCount,
  selected,
  onSelect,
}: TokenProps) {
  const dimmed = eliminated || acquitted;
  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      title={`${name} — ${role}${eliminated ? " — ausgeschlossen" : ""}${
        interrogated ? " — heute verhört" : ""
      }`}
      aria-label={`${name}, ${role}`}
      className={`relative flex size-8 shrink-0 items-center justify-center rounded-full border bg-panel-hoch transition-all hover:border-gold ${
        TOKEN_STYLE[group]
      } ${dimmed ? "opacity-35" : ""} ${selected ? "outline outline-2 outline-gold" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
      <img
        src={avatarDataUri(id)}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        className="size-[26px] rounded-full"
      />
      {interrogated && (
        <span
          className="absolute -bottom-0.5 -right-0.5 size-2 rounded-full bg-gold"
          title="Heute verhört"
        />
      )}
      {suspicionCount > 0 && (
        <span
          className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-blood px-0.5 text-[9px] font-bold text-cream"
          title="Verdachtsmomente"
        >
          {suspicionCount}
        </span>
      )}
      {dimmed && (
        <span
          className={`absolute left-1/2 top-1/2 h-px w-[130%] -translate-x-1/2 -translate-y-1/2 rotate-[-30deg] ${
            acquitted ? "bg-gold/70" : "bg-blood/70"
          }`}
          aria-hidden
        />
      )}
    </button>
  );
}

export function HouseMap({
  caseData,
  state,
  selectedLocationId,
  selectedPersonId,
  onSelectLocation,
  onSelectPerson,
}: HouseMapProps) {
  const witnessIds = new Set(caseData.witnesses.map((w) => w.id));
  const suspectById = new Map(caseData.suspects.map((s) => [s.id, s]));

  const rooms = caseData.locations;
  const planned = rooms.filter((l) => PLANNED_ROOMS.has(l.id));
  const unplanned = rooms.filter((l) => !PLANNED_ROOMS.has(l.id));

  const renderRoom = (locationId: string, gridArea?: string) => {
    const location = rooms.find((l) => l.id === locationId)!;
    const people = peopleAtLocation(caseData, state.night, state.slot, location.id);
    const isSelected = location.id === selectedLocationId;
    const alreadySearched = state.searched.includes(`${location.id}:${state.night}`);
    const isCrimeScene = location.id === "study";

    return (
      <div
        key={location.id}
        role="button"
        tabIndex={0}
        onClick={() => onSelectLocation(location.id)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelectLocation(location.id);
          }
        }}
        aria-pressed={isSelected}
        title={location.description}
        style={gridArea ? { gridArea } : undefined}
        className={`relative flex min-h-[104px] cursor-pointer flex-col rounded-sm border p-2 text-left transition-all hover:border-gold/70 focus-visible:outline focus-visible:outline-gold ${
          isSelected
            ? "border-gold bg-panel-hoch shadow-[0_0_0_1px_var(--ml-gold)]"
            : "border-line bg-panel"
        } ${isCrimeScene ? "border-blood/60" : ""}`}
      >
        {/* Room header */}
        <span className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="font-display text-[11px] uppercase tracking-widest text-cream">
            {location.name}
          </span>
          {isCrimeScene && (
            <span className="rounded-sm border border-blood/60 px-1 text-[9px] uppercase tracking-widest text-blood">
              Tatort
            </span>
          )}
          {alreadySearched && (
            <span className="text-[10px] text-gold" title="Heute durchsucht">
              ✓
            </span>
          )}
        </span>

        {/* People tokens at their position */}
        <span className="mt-1.5 flex flex-wrap content-start gap-1">
          {people.length === 0 && (
            <span className="text-[10px] italic text-muted/60">niemand hier</span>
          )}
          {people.map((person) => {
            const suspect = suspectById.get(person.id);
            const suspectState = suspect ? state.board[suspect.id] : undefined;
            const group: TokenGroup = suspect
              ? suspect.group
              : witnessIds.has(person.id)
                ? "witness"
                : "guest";
            return (
              <Token
                key={person.id}
                id={person.id}
                name={person.name}
                role={person.role}
                group={group}
                eliminated={
                  suspect != null &&
                  !isStanding(suspectState) &&
                  !suspectState?.acquitted
                }
                acquitted={Boolean(suspectState?.acquitted)}
                interrogated={state.interrogated.includes(`${person.id}:${state.night}`)}
                suspicionCount={suspectState?.suspicions.length ?? 0}
                selected={selectedPersonId === person.id}
                onSelect={() => onSelectPerson(person.id)}
              />
            );
          })}
        </span>

        {/* The detective's position */}
        {isSelected && (
          <span
            className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded-full border border-gold bg-night font-display text-[10px] text-gold"
            title="Ihre Position"
          >
            K
          </span>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-sm uppercase tracking-[0.2em] text-gold">
          Grundriss
        </h3>
        <span className="text-xs text-muted">
          {caseData.slots[state.slot].label} · Nacht {state.night} · wer ist wo?
        </span>
      </div>

      <div className="overflow-x-auto">
        <div
          className="grid gap-1.5 rounded-sm border border-line/60 bg-ink/50 p-1.5"
          style={{
            gridTemplateAreas: ROOM_GRID_AREAS,
            gridTemplateColumns: "repeat(3, 1fr)",
            minWidth: `${MAP_MIN_WIDTH_PX}px`,
          }}
        >
          {planned.map((l) => renderRoom(l.id, l.id))}
        </div>
      </div>

      {/* Rooms without a fixed spot on the plan (other cases). */}
      {unplanned.length > 0 && (
        <div className="grid gap-1.5 sm:grid-cols-2">
          {unplanned.map((l) => renderRoom(l.id))}
        </div>
      )}

      {/* Map legend */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full border border-gold" /> Familie
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full border border-blue" /> Personal
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full border border-moss" /> Gäste
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2 rounded-full border border-dashed border-gold" /> Zeugen
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block h-px w-3 rotate-[-30deg] bg-blood/70" /> ausgeschlossen
        </span>
        <span className="flex items-center gap-1">
          <span className="size-1.5 rounded-full bg-gold" /> heute verhört
        </span>
      </div>
    </div>
  );
}
