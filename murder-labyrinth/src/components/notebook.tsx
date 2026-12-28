"use client";

import type { Case, GameState } from "@/lib/types";
import { Expandable } from "@/components/expandable";

interface NotebookProps {
  caseData: Case;
  state: GameState;
  onClose: () => void;
}

/** The notebook: all collected clues, grouped by the night they were found. */
export function Notebook({ caseData, state, onClose }: NotebookProps) {
  const collected = caseData.clues.filter((c) => state.clues.includes(c.id));
  const chain = collected.filter((c) => c.chain);

  // Map clue → night it was found (from the action log).
  const nightByClue = new Map<string, number>();
  for (const entry of state.log) {
    for (const clueId of entry.clueIds) nightByClue.set(clueId, entry.night);
  }

  const groups = ([1, 2, 3] as const).map((night) => ({
    night,
    items: collected.filter((c) => nightByClue.get(c.id) === night),
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/90 p-4">
      <div className="ml-karte max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-sm p-5">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl text-gold">Notizbuch</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted transition-colors hover:text-cream"
          >
            schließen ✕
          </button>
        </div>

        <p className="mt-1 text-xs text-muted">
          {collected.length} Hinweise · Beweiskette: {chain.length} von {caseData.chainLength}
        </p>

        {/* Chain of evidence */}
        <div className="mt-4">
          <p className="font-display text-sm uppercase tracking-widest text-gold">Beweiskette</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {caseData.clues
              .filter((c) => c.chain)
              .map((c) => (
                <span
                  key={c.id}
                  className={`rounded-sm border px-2 py-0.5 text-xs ${
                    state.clues.includes(c.id)
                      ? "border-gold bg-gold/10 text-gold"
                      : "border-line text-muted"
                  }`}
                >
                  {state.clues.includes(c.id) ? c.title : "— fehlt —"}
                </span>
              ))}
          </div>
        </div>

        {/* Clues by night */}
        <div className="mt-5 flex flex-col gap-4">
          {groups.map(({ night, items }) => (
            <div key={night}>
              <p className="font-display text-xs uppercase tracking-widest text-muted">
                Nacht {night}
              </p>
              <div className="mt-1.5 flex flex-col gap-2">
                {items.length === 0 && (
                  <p className="text-xs italic text-muted/60">— nichts gesammelt —</p>
                )}
                {items.map((clue) => (
                  <div key={clue.id} className="rounded-sm border border-line p-2.5">
                    <p className="font-display text-sm">
                      {clue.title}
                      {clue.chain && <span className="ml-2 text-[10px] text-gold">KETTE</span>}
                    </p>
                    <p className="mt-0.5 text-sm leading-relaxed text-cream/90">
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
                      <p className="text-xs leading-relaxed text-muted">{clue.text}</p>
                    </Expandable>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
