"use client";

import { useState } from "react";

import { avatarDataUri } from "@/lib/avatars";
import { isStanding } from "@/lib/engine";
import type { Case, GameState, Suspect, SuspectState } from "@/lib/types";

const GROUP_COLORS: Record<string, string> = {
  family: "border-gold/60",
  staff: "border-blue/60",
  guest: "border-moss/60",
};

const GROUP_LABELS: Record<string, string> = {
  family: "Familie",
  staff: "Personal",
  guest: "Gast",
};

interface TokenProps {
  suspect: Suspect;
  state: SuspectState | undefined;
  selected: boolean;
  onClick: () => void;
}

function Token({ suspect, state, selected, onClick }: TokenProps) {
  const standing = isStanding(state);
  const acquitted = Boolean(state?.acquitted);
  const restored = !acquitted && standing && (state?.revertedEliminations.length ?? 0) > 0;
  const suspicionCount = state?.suspicions.length ?? 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex flex-col items-center gap-1 rounded-sm border-2 px-1 pb-2 pt-3 text-center transition-all duration-300 ${
        GROUP_COLORS[suspect.group]
      } ${
        acquitted
          ? "ml-gekippt border-blue/40 bg-blue/5"
          : standing
            ? "bg-panel-hoch hover:border-gold"
            : "ml-gekippt bg-panel"
      } ${selected ? "outline outline-2 outline-gold" : ""}`}
      title={`${suspect.name} — ${suspect.role}`}
    >
      {/* DiceBear face — deterministic per person, murdoku style */}
      {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
      <img
        src={avatarDataUri(suspect.id)}
        alt=""
        aria-hidden
        loading="lazy"
        className="size-11 rounded-full ring-1 ring-cream/10"
      />
      <span className="w-full truncate text-[10px] leading-tight text-muted">{suspect.role}</span>

      {suspicionCount > 0 && (
        <span
          className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blood px-1 text-[10px] font-bold text-cream"
          title="Verdachtsmomente"
        >
          {suspicionCount}
        </span>
      )}
      {restored && (
        <span className="absolute -left-1.5 -top-1.5 text-sm text-gold" title="Dieses Gesicht stand wieder auf">
          ↺
        </span>
      )}
      {acquitted && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="ml-stempel px-1 text-[10px] font-bold uppercase tracking-widest">frei</span>
        </span>
      )}
      {!standing && !acquitted && (
        <span
          className="absolute left-1/2 top-1/2 h-px w-[120%] -translate-x-1/2 -translate-y-1/2 rotate-[-24deg] bg-blood/70"
          aria-hidden
        />
      )}
    </button>
  );
}

interface BoardProps {
  caseData: Case;
  state: GameState;
  compact?: boolean;
}

export function Board({ caseData, state, compact = false }: BoardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const standing = caseData.suspects.filter((s) => isStanding(state.board[s.id]));

  const selected = caseData.suspects.find((s) => s.id === selectedId);
  const selectedState = selectedId ? state.board[selectedId] : undefined;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm uppercase tracking-[0.2em] text-gold">Wer ist es?</h3>
        <span className="text-xs text-muted">
          {standing.length} von {caseData.suspects.length} stehen noch
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {caseData.suspects.map((suspect) => (
          <Token
            key={suspect.id}
            suspect={suspect}
            state={state.board[suspect.id]}
            selected={selectedId === suspect.id}
            onClick={() => setSelectedId((prev) => (prev === suspect.id ? null : suspect.id))}
          />
        ))}
      </div>

      {!compact && selected && selectedState && (
        <div className="ml-karte rounded-sm p-3 text-sm leading-relaxed">
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
          <img
            src={avatarDataUri(selected.id)}
            alt=""
            aria-hidden
            className="size-14 shrink-0 rounded-full ring-1 ring-gold/40"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-display text-base">
                {selected.name}{" "}
                <span className="text-xs text-muted">· {GROUP_LABELS[selected.group]}</span>
              </span>
              <span className="text-xs text-muted">{selected.claim}</span>
            </div>
            <p className="mt-1 text-muted">{selected.profile}</p>
          </div>
        </div>

          {selectedState.activeEliminations.length > 0 && (
            <div className="mt-2">
              <p className="text-xs uppercase tracking-widest text-blood">Ausgeschlossen durch:</p>
              <ul className="mt-1 list-disc pl-4 text-xs text-muted">
                {selectedState.activeEliminations.map((e, i) => (
                  <li key={`${e.clueId}-${i}`}>{e.reason}</li>
                ))}
              </ul>
            </div>
          )}
          {selectedState.revertedEliminations.length > 0 && (
            <div className="mt-2">
              <p className="text-xs uppercase tracking-widest text-gold">
                Wieder aufgenommen (Ausschluss war auf einer Lüge gebaut):
              </p>
              <ul className="mt-1 list-disc pl-4 text-xs text-muted">
                {selectedState.revertedEliminations.map((e, i) => (
                  <li key={`${e.clueId}-${i}`}>
                    {e.reason} <span className="text-gold">— widerlegt durch „{e.revertedBy}“</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {selectedState.suspicions.length > 0 && (
            <div className="mt-2">
              <p className="text-xs uppercase tracking-widest text-blood">Verdachtsmomente:</p>
              <ul className="mt-1 list-disc pl-4 text-xs text-muted">
                {selectedState.suspicions.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
          {selectedState.acquitted && (
            <p className="ml-stempel mt-2 inline-block px-2 py-0.5 text-xs font-bold uppercase tracking-widest">
              entlastet (Nacht {selectedState.acquitted.night})
            </p>
          )}
        </div>
      )}
    </div>
  );
}
