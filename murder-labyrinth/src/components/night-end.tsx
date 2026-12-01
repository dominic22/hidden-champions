"use client";

import type { Case, GameState } from "@/lib/types";

interface NightEndProps {
  caseData: Case;
  state: GameState;
  onNextNight: () => void;
  onOpenIdentification: () => void;
  canSurrender: boolean;
  onSurrender: () => void;
}

/** Night recap: "What have you got?" — route, missed chances, world changes. */
export function NightEnd({
  caseData,
  state,
  onNextNight,
  onOpenIdentification,
  canSurrender,
  onSurrender,
}: NightEndProps) {
  const nightDef = caseData.nights.find((n) => n.number === state.night);
  const isLastNight = state.night >= 3;

  const actions = state.log.filter((entry) => entry.night === state.night);
  const missed = caseData.clues.filter((c) => state.missed.includes(c.id));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-muted">Ende der Nacht {state.night}</p>
        <h3 className="font-display text-2xl">Was hast du?</h3>
      </div>

      {/* Route recap */}
      <div className="ml-karte rounded-sm p-4">
        <p className="font-display text-sm uppercase tracking-widest text-gold">Deine Route</p>
        <ul className="mt-2 flex flex-col gap-1.5 text-sm">
          {actions.map((entry, i) => {
            const location = caseData.locations.find((l) => l.id === entry.locationId);
            const person = entry.personId
              ? [...caseData.suspects, ...caseData.witnesses].find((p) => p.id === entry.personId)
              : undefined;
            return (
              <li key={i} className="flex items-baseline gap-2">
                <span className="w-16 shrink-0 text-xs text-muted">
                  {caseData.slots[entry.slot].label}
                </span>
                <span>
                  {entry.type === "interrogation"
                    ? `Verhör: ${person?.name ?? entry.personId}`
                    : `Durchsuchung: ${location?.name ?? entry.locationId}`}
                  {!entry.foundSomething && <span className="text-blood"> — verbrannt</span>}
                </span>
              </li>
            );
          })}
          {actions.length === 0 && (
            <li className="text-sm italic text-muted">
              Sie haben die Nacht verstreichen lassen. Das Haus hat es bemerkt.
            </li>
          )}
        </ul>
      </div>

      {/* Missed chances */}
      {missed.length > 0 && (
        <div className="rounded-sm border border-blood/40 bg-blood/5 p-4">
          <p className="font-display text-sm uppercase tracking-widest text-blood">
            Verpasste Chancen
          </p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm text-muted">
            {missed.map((clue) => (
              <li key={clue.id}>„{clue.missedText ?? clue.title}“</li>
            ))}
          </ul>
        </div>
      )}

      {/* World changes */}
      {nightDef && (
        <div className="rounded-sm border border-line p-4">
          <p className="font-display text-sm uppercase tracking-widest text-gold">
            Während Sie geschlafen haben
          </p>
          <ul className="mt-2 flex flex-col gap-1.5 text-sm text-muted">
            {nightDef.worldChanges.map((change, i) => (
              <li key={i}>— {change}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Decisions */}
      <div className="flex flex-col gap-2">
        {!isLastNight ? (
          <>
            <button
              type="button"
              onClick={onOpenIdentification}
              className="rounded-sm border border-blood px-4 py-2 font-display text-sm uppercase tracking-widest text-blood transition-colors hover:bg-blood hover:text-cream"
            >
              Jetzt benennen
            </button>
            <button
              type="button"
              onClick={onNextNight}
              className="rounded-sm border border-gold px-4 py-2 font-display text-sm uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-night"
            >
              Nacht {state.night + 1} beginnen
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenIdentification}
              className="rounded-sm border border-blood px-4 py-2 font-display text-sm uppercase tracking-widest text-blood transition-colors hover:bg-blood hover:text-cream"
            >
              Letzte Chance: Täter benennen
            </button>
            {canSurrender && (
              <button
                type="button"
                onClick={onSurrender}
                className="rounded-sm border border-line px-4 py-2 text-sm text-muted transition-colors hover:text-cream"
              >
                Fall an die Staatsanwaltschaft übergeben
              </button>
            )}
          </>
        )}
        <p className="text-center text-xs text-muted">
          Wer wartet, sammelt Sicherheit — während das Labyrinth sich weiter verengt.
        </p>
      </div>
    </div>
  );
}
