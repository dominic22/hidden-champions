"use client";

import { useState } from "react";

import { avatarDataUri } from "@/lib/avatars";
import { isStanding } from "@/lib/engine";
import type { Case, GameState } from "@/lib/types";

interface IdentificationProps {
  caseData: Case;
  state: GameState;
  onIdentify: (suspectId: string) => void;
  onClose: () => void;
}

/** Identification modal: possible at any time — correct = win, wrong = 1 strike. */
export function Identification({ caseData, state, onIdentify, onClose }: IdentificationProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const chain = caseData.clues.filter((c) => c.chain);
  const chainCollected = chain.filter((c) => state.clues.includes(c.id)).length;

  const selected = caseData.suspects.find((s) => s.id === selectedId);
  const selectedState = selected ? state.board[selected.id] : undefined;
  const selectedStanding = isStanding(selectedState);
  const selectedAcquitted = Boolean(selectedState?.acquitted);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-night/90 p-4">
      <div className="ml-karte max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-sm p-5">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl text-gold">Den Täter benennen</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted transition-colors hover:text-cream"
          >
            schließen ✕
          </button>
        </div>

        <p className="mt-2 text-sm leading-relaxed text-muted">
          Sie sind der Detektiv — kein Staatsanwalt. Aber der Name, den Sie am Ende nennen, muss
          vor jedem Gericht der Welt bestehen. Ihr Raster ist ein Werkzeug, kein Urteil: Auch
          ausgeschlossene Gesichter dürfen benannt werden — mancher Ausschluss war auf einer Lüge
          gebaut. Wer falsch liegt, verbrennt einen Fehlgriff und entlastet den Unschuldigen
          endgültig. Nach drei Fehlgriffen nimmt man Ihnen den Fall ab. Beweisstand:{" "}
          <span className="text-gold">
            {chainCollected} von {chain.length}
          </span>{" "}
          Kettenbeweisen.
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {caseData.suspects.map((suspect) => {
            const suspectState = state.board[suspect.id];
            const standing = isStanding(suspectState);
            const acquitted = Boolean(suspectState?.acquitted);
            const fallen = !standing && !acquitted;
            return (
              <button
                key={suspect.id}
                type="button"
                onClick={() => setSelectedId(suspect.id === selectedId ? null : suspect.id)}
                className={`flex items-center gap-2.5 rounded-sm border px-2 py-2 text-left transition-colors ${
                  selectedId === suspect.id
                    ? "border-gold bg-gold/10"
                    : "border-line hover:border-gold/50"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
                <img
                  src={avatarDataUri(suspect.id)}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  className={`size-9 shrink-0 rounded-full ring-1 ring-cream/10 ${
                    fallen ? "opacity-40" : ""
                  }`}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={`block truncate font-display text-sm ${
                      fallen ? "text-muted line-through decoration-blood/70" : ""
                    }`}
                  >
                    {suspect.name}
                  </span>
                  <span className="block truncate text-[10px] text-muted">{suspect.role}</span>
                  {acquitted && (
                    <span className="block text-[9px] uppercase tracking-widest text-gold">
                      entlastet
                    </span>
                  )}
                  {fallen && (
                    <span className="block text-[9px] uppercase tracking-widest text-blood">
                      ausgeschlossen
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="mt-4 rounded-sm border border-line p-3 text-sm">
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
              <img
                src={avatarDataUri(selected.id)}
                alt=""
                aria-hidden
                className={`size-12 shrink-0 rounded-full ring-1 ring-blood/50 ${
                  !selectedStanding ? "opacity-40" : ""
                }`}
              />
              <div className="min-w-0">
                <p className="font-display">{selected.name}</p>
                <p className="mt-0.5 text-xs text-muted">{selected.claim}</p>
              </div>
            </div>

            {selectedAcquitted && (
              <p className="mt-2 rounded-sm border border-gold/50 bg-gold/5 p-2 text-xs leading-relaxed text-gold">
                Diese Person ist bereits entlastet — Ihre gescheiterte Benennung hat sie aus
                dem Kreis der Verdächtigen genommen. Wer sie erneut benennt, benennt gegen
                das eigene Aktenzeichen.
              </p>
            )}
            {!selectedStanding && !selectedAcquitted && (
              <p className="mt-2 rounded-sm border border-blood/50 bg-blood/5 p-2 text-xs leading-relaxed text-blood">
                In Ihrem Raster gilt diese Person als ausgeschlossen — Sie benennen gegen Ihr
                eigenes Raster. Mancher Ausschluss war auf einer Lüge gebaut. War es dieser?
              </p>
            )}

            {selectedState?.activeEliminations.length ? (
              <ul className="mt-2 list-disc pl-4 text-xs text-muted">
                {selectedState.activeEliminations.map((entry) => (
                  <li key={entry.clueId}>{entry.reason}</li>
                ))}
              </ul>
            ) : null}

            {selectedState?.suspicions.length ? (
              <ul className="mt-2 list-disc pl-4 text-xs text-muted">
                {selectedState.suspicions.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : null}

            {!confirmed ? (
              <button
                type="button"
                onClick={() => setConfirmed(true)}
                className="mt-3 w-full rounded-sm border border-blood px-3 py-2 font-display text-sm uppercase tracking-widest text-blood transition-colors hover:bg-blood hover:text-cream"
              >
                Ich benenne {selected.name}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onIdentify(selected.id)}
                className="mt-3 w-full rounded-sm border border-blood bg-blood px-3 py-2 font-display text-sm uppercase tracking-widest text-cream"
              >
                Endgültig. Benennung in Nacht {state.night}, {caseData.slots[state.slot].label}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
