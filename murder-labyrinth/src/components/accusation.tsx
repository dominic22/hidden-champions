"use client";

import { useState } from "react";

import { isStanding } from "@/lib/engine";
import type { Case, GameState } from "@/lib/types";

interface AccusationProps {
  caseData: Case;
  state: GameState;
  onAccuse: (suspectId: string) => void;
  onClose: () => void;
}

/** Accusation modal: possible at any time — correct = win, wrong = 1 strike. */
export function Accusation({ caseData, state, onAccuse, onClose }: AccusationProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const standing = caseData.suspects.filter((s) => isStanding(state.board[s.id]));
  const chain = caseData.clues.filter((c) => c.chain);
  const chainCollected = chain.filter((c) => state.clues.includes(c.id)).length;

  const selected = caseData.suspects.find((s) => s.id === selectedId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/90 p-4">
      <div className="ml-karte max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-sm p-5">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl text-gold">Anklage erheben</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted transition-colors hover:text-cream"
          >
            schließen ✕
          </button>
        </div>

        <p className="mt-2 text-sm text-muted">
          Wer richtig anklagt, gewinnt den Fall. Wer falsch anklagt, verbrennt einen Strike — und
          spricht den Angeklagten frei. Nach drei Fehlanklagen übernimmt die Staatsanwaltschaft.
          Beweisstand:{" "}
          <span className="text-gold">
            {chainCollected} von {chain.length}
          </span>{" "}
          Kettenbeweisen{selected && chainCollected < chain.length ? " — ein Wagnis." : "."}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {standing.map((suspect) => (
            <button
              key={suspect.id}
              type="button"
              onClick={() => setSelectedId(suspect.id === selectedId ? null : suspect.id)}
              className={`rounded-sm border px-2 py-2 text-left transition-colors ${
                selectedId === suspect.id
                  ? "border-gold bg-gold/10"
                  : "border-line hover:border-gold/50"
              }`}
            >
              <p className="font-display text-sm">{suspect.name}</p>
              <p className="text-[10px] text-muted">{suspect.role}</p>
            </button>
          ))}
          {standing.length === 0 && (
            <p className="col-span-full text-sm italic text-muted">
              Niemand steht mehr im Raster. Ein trauriger Rekord, Kommissar.
            </p>
          )}
        </div>

        {selected && (
          <div className="mt-4 rounded-sm border border-line p-3 text-sm">
            <p className="font-display">{selected.name}</p>
            <p className="mt-1 text-xs text-muted">{selected.claim}</p>
            {state.board[selected.id]?.suspicions.length ? (
              <ul className="mt-2 list-disc pl-4 text-xs text-muted">
                {state.board[selected.id].suspicions.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs italic text-muted">
                Keine Verdachtsmomente gegen diese Person. Beunruhigend — oder beruhigend.
              </p>
            )}
            {!confirmed ? (
              <button
                type="button"
                onClick={() => setConfirmed(true)}
                className="mt-3 w-full rounded-sm border border-blood px-3 py-2 font-display text-sm uppercase tracking-widest text-blood transition-colors hover:bg-blood hover:text-cream"
              >
                Ich klage {selected.name} an
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onAccuse(selected.id)}
                className="mt-3 w-full rounded-sm border border-blood bg-blood px-3 py-2 font-display text-sm uppercase tracking-widest text-cream"
              >
                Endgültig. Anklage in Nacht {state.night}, {caseData.slots[state.slot].label}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
