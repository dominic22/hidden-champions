"use client";

import Link from "next/link";
import { useState } from "react";

import { Accusation } from "@/components/accusation";
import { Board } from "@/components/board";
import { Ending } from "@/components/ending";
import { NightEnd } from "@/components/night-end";
import { Notebook } from "@/components/notebook";
import { Planning } from "@/components/planning";
import { Result } from "@/components/result";
import { chainProgress } from "@/lib/engine";
import type { AccusationResult } from "@/lib/engine";
import type { Case, GameState } from "@/lib/types";
import type { LastAction } from "@/lib/store";

interface GameProps {
  caseData: Case;
  state: GameState;
  lastAction: LastAction | null;
  onAction: (type: "interrogation" | "search", locationId: string, personId?: string) => void;
  onProceed: () => void;
  onNextNight: () => void;
  onAccuse: (suspectId: string) => AccusationResult | null;
  onSurrender: () => void;
  onRestart: () => void;
}

export function Game({
  caseData,
  state,
  lastAction,
  onAction,
  onProceed,
  onNextNight,
  onAccuse,
  onSurrender,
  onRestart,
}: GameProps) {
  const [accusationOpen, setAccusationOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [accusationResult, setAccusationResult] = useState<AccusationResult | null>(null);

  const chain = chainProgress(caseData, state);
  const canAccuse = state.phase === "planning" || state.phase === "night-end";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div>
          <Link
            href="/"
            className="text-[10px] uppercase tracking-[0.3em] text-muted hover:text-cream"
          >
            Mordlabyrinth
          </Link>
          <h1 className="font-display text-2xl">
            {caseData.title}{" "}
            <span className="text-sm text-muted">· Nacht {state.night} von 3</span>
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-sm border border-line px-2 py-1">
            Kette{" "}
            <span className="font-display text-gold">
              {chain.collected.length}/{chain.total}
            </span>
          </span>
          <span className="rounded-sm border border-line px-2 py-1">
            Fehlanklagen{" "}
            <span className="font-display text-blood">{state.strikes.length}/3</span>
          </span>
          <button
            type="button"
            onClick={() => setNotebookOpen(true)}
            className="rounded-sm border border-line px-2.5 py-1 transition-colors hover:border-gold hover:text-gold"
          >
            Notizbuch ({state.clues.length})
          </button>
          <button
            type="button"
            disabled={!canAccuse}
            onClick={() => {
              setAccusationResult(null);
              setAccusationOpen(true);
            }}
            className="rounded-sm border border-blood px-2.5 py-1 text-blood transition-colors hover:bg-blood hover:text-cream disabled:opacity-40"
          >
            Anklage
          </button>
        </div>
      </header>

      {/* Accusation result banner */}
      {accusationResult && (
        <div
          className={`rounded-sm border p-3 text-center text-sm ${
            accusationResult.correct ? "border-gold bg-gold/10" : "border-blood bg-blood/10"
          }`}
        >
          {accusationResult.correct ? (
            <p>
              Die Anklage trifft. <span className="font-display">{accusationResult.name}</span>{" "}
              bricht zusammen — Sie haben den Fall.
            </p>
          ) : (
            <p>
              Falsch. <span className="font-display">{accusationResult.name}</span> hat ein Alibi,
              das hält — vor Gericht jedenfalls. Fehlanklagen:{" "}
              <span className="font-display">{accusationResult.strikes}/3</span>. Das Gesicht wird
              freigesprochen und kippt endgültig.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        {/* Play area */}
        <main className="min-w-0">
          {state.phase === "planning" && (
            <Planning caseData={caseData} state={state} onAction={onAction} />
          )}
          {state.phase === "result" && (
            <Result
              caseData={caseData}
              night={state.night}
              slotLabel={caseData.slots[state.slot].label}
              action={lastAction}
              onProceed={onProceed}
            />
          )}
          {state.phase === "night-end" && (
            <NightEnd
              caseData={caseData}
              state={state}
              onNextNight={onNextNight}
              onOpenAccusation={() => {
                setAccusationResult(null);
                setAccusationOpen(true);
              }}
              canSurrender={!state.accusation}
              onSurrender={onSurrender}
            />
          )}
          {state.phase === "end" && <Ending caseData={caseData} state={state} onRestart={onRestart} />}
        </main>

        {/* Board — the map of the labyrinth */}
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <div className="ml-karte rounded-sm p-4">
            <Board caseData={caseData} state={state} />
          </div>
        </aside>
      </div>

      {/* Modals */}
      {accusationOpen && canAccuse && (
        <Accusation
          caseData={caseData}
          state={state}
          onClose={() => setAccusationOpen(false)}
          onAccuse={(suspectId) => {
            const result = onAccuse(suspectId);
            setAccusationOpen(false);
            if (result) setAccusationResult(result);
          }}
        />
      )}
      {notebookOpen && (
        <Notebook caseData={caseData} state={state} onClose={() => setNotebookOpen(false)} />
      )}
    </div>
  );
}
