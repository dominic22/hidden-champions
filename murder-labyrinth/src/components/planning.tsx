"use client";

import { peopleAtLocation } from "@/lib/engine";
import type { Case, GameState } from "@/lib/types";

interface PlanningProps {
  caseData: Case;
  state: GameState;
  onAction: (type: "interrogation" | "search", locationId: string, personId?: string) => void;
}

export function Planning({ caseData, state, onAction }: PlanningProps) {
  const nightDef = caseData.nights.find((n) => n.number === state.night);
  const slotLabel = caseData.slots[state.slot].label;

  return (
    <div className="flex flex-col gap-4">
      {/* Clock row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-display text-lg">{nightDef?.title ?? `Nacht ${state.night}`}</p>
          <p className="text-xs text-muted">{nightDef?.intro}</p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl text-gold">{slotLabel}</p>
          <div className="mt-1 flex justify-end gap-1" title="Verbleibende Zeitfenster dieser Nacht">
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

      {/* Locations */}
      <div className="grid gap-3 md:grid-cols-2">
        {caseData.locations.map((location) => {
          const present = peopleAtLocation(caseData, state.night, state.slot, location.id);
          const alreadySearched = state.searched.includes(`${location.id}:${state.night}`);

          return (
            <div key={location.id} className="ml-karte flex flex-col rounded-sm p-3">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="font-display">{location.name}</h4>
                <span className="text-[10px] uppercase tracking-widest text-muted">
                  {location.short}
                </span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">{location.description}</p>

              {/* People present */}
              <div className="mt-2 flex flex-col gap-1.5">
                {present.length === 0 && (
                  <p className="text-xs italic text-muted">Niemand ist hier.</p>
                )}
                {present.map((person) => {
                  const alreadyInterrogated = state.interrogated.includes(
                    `${person.id}:${state.night}`,
                  );
                  return (
                    <div key={person.id} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm">
                          {person.name}{" "}
                          {person.witness && (
                            <span className="text-[10px] uppercase tracking-widest text-gold">
                              Zeuge
                            </span>
                          )}
                        </p>
                        <p className="truncate text-[10px] text-muted">{person.role}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAction("interrogation", location.id, person.id)}
                        className="shrink-0 rounded-sm border border-line px-2.5 py-1 text-xs transition-colors hover:border-gold hover:text-gold"
                      >
                        {alreadyInterrogated ? "erneut verhören" : "verhören"}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Search */}
              {location.searchable && (
                <button
                  type="button"
                  onClick={() => onAction("search", location.id)}
                  className="mt-2 rounded-sm border border-line px-2.5 py-1.5 text-xs uppercase tracking-widest text-muted transition-colors hover:border-gold hover:text-gold"
                >
                  {alreadySearched ? "erneut durchsuchen" : "durchsuchen"}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-center text-xs text-muted">
        Jede Handlung verbraucht das aktuelle Zeitfenster. Was Sie nicht tun, tun andere.
      </p>
    </div>
  );
}
