"use client";

import type { Case } from "@/lib/types";
import type { LastAction } from "@/lib/store";

interface ResultProps {
  caseData: Case;
  night: number;
  slotLabel: string;
  action: LastAction | null;
  onProceed: () => void;
}

export function Result({ caseData, night, slotLabel, action, onProceed }: ResultProps) {
  const clues = action
    ? action.clueIds
        .map((id) => caseData.clues.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c))
    : [];

  const hasChanges =
    action &&
    (action.changes.eliminated.length > 0 ||
      action.changes.restored.length > 0 ||
      action.changes.suspicions.length > 0);

  const suspectName = (id: string) =>
    caseData.suspects.find((s) => s.id === id)?.name ?? id;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs uppercase tracking-[0.25em] text-muted">
        Nacht {night} · {slotLabel} · verbrannt
      </p>
      <h3 className="font-display text-xl">
        {action
          ? action.type === "interrogation"
            ? `Verhör: ${action.personName}`
            : `Durchsuchung: ${action.locationName}`
          : "Ergebnis"}
      </h3>

      {/* Slot card */}
      <div className="ml-karte rounded-sm p-4 text-center">
        {action && !action.foundSomething && (
          <div>
            <p className="font-display text-lg italic">
              {action.type === "interrogation"
                ? "„Ich habe Ihnen alles gesagt, was ich zu sagen habe.“"
                : "Nichts. Staub, Boden, Stille."}
            </p>
            <p className="mt-1 text-sm text-muted">
              Das Fenster ist verbrannt. Im Labyrinth hat auch der Umweg eine Richtung.
            </p>
          </div>
        )}
        {action === null && (
          <p className="text-sm text-muted">Das Ergebnis dieser Nacht liegt hinter Ihnen.</p>
        )}
      </div>

      {/* Clues as dossier */}
      {clues.length > 0 && (
        <div className="flex flex-col gap-3">
          {clues.map((clue, i) => (
            <div key={clue.id} className="ml-karte rounded-sm p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="font-display text-gold">
                  {i + 1}. {clue.title}
                </h4>
                {clue.chain && (
                  <span className="shrink-0 rounded-sm border border-gold/50 px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-gold">
                    Beweiskette
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-sm leading-relaxed">{clue.text}</p>
            </div>
          ))}
        </div>
      )}

      {/* Board reactions */}
      {hasChanges && action && (
        <div className="ml-karte rounded-sm p-4">
          <p className="font-display text-sm uppercase tracking-widest text-gold">
            Das Netz zieht sich enger
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {action.changes.eliminated.map((c, i) => (
              <li key={`e-${i}`}>
                <span className="text-blood">✕ kippt</span>{" "}
                <span className="font-display">{suspectName(c.suspectId)}</span>{" "}
                <span className="text-muted">— {c.reason}</span>
              </li>
            ))}
            {action.changes.restored.map((c, i) => (
              <li key={`r-${i}`}>
                <span className="text-gold">↺ steht wieder auf</span>{" "}
                <span className="font-display">{suspectName(c.suspectId)}</span>{" "}
                <span className="text-muted">— {c.reason}</span>
              </li>
            ))}
            {action.changes.suspicions.map((c, i) => (
              <li key={`s-${i}`}>
                <span className="text-blood">⚠ Verdachtsmoment</span>{" "}
                <span className="font-display">{suspectName(c.suspectId)}</span>{" "}
                <span className="text-muted">— {c.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={onProceed}
        className="mx-auto rounded-sm border border-gold bg-gold/10 px-6 py-2 font-display text-sm uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-night"
      >
        Nächstes Zeitfenster
      </button>
    </div>
  );
}
