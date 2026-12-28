"use client";

import Link from "next/link";
import { useState } from "react";

import { CrimeBoard, CrimeBoardOverlay } from "@/components/crime-board";
import { Ending } from "@/components/ending";
import { Identification } from "@/components/identification";
import { NightEnd } from "@/components/night-end";
import { Notebook } from "@/components/notebook";
import { Planning } from "@/components/planning";
import { chainProgress } from "@/lib/engine";
import type { IdentificationResult } from "@/lib/engine";
import type { Case, GameState } from "@/lib/types";
import type { LastAction } from "@/lib/store";

interface GameProps {
  caseData: Case;
  state: GameState;
  lastAction: LastAction | null;
  onAction: (type: "interrogation" | "search", locationId: string, personId?: string) => void;
  onProceed: () => void;
  onNextNight: () => void;
  onIdentify: (suspectId: string) => IdentificationResult | null;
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
  onIdentify,
  onSurrender,
  onRestart,
}: GameProps) {
  const [identificationOpen, setIdentificationOpen] = useState(false);
  const [notebookOpen, setNotebookOpen] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  const [identificationResult, setIdentificationResult] = useState<IdentificationResult | null>(
    null,
  );

  const chain = chainProgress(caseData, state);
  const canIdentify = state.phase === "planning" || state.phase === "night-end";

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6">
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
            Fehlgriffe{" "}
            <span className="font-display text-blood">{state.strikes.length}/3</span>
          </span>
          <button
            type="button"
            onClick={() => setBoardOpen(true)}
            className="rounded-sm border border-line px-2.5 py-1 transition-colors hover:border-gold hover:text-gold"
          >
            Tafel
          </button>
          <button
            type="button"
            onClick={() => setNotebookOpen(true)}
            className="rounded-sm border border-line px-2.5 py-1 transition-colors hover:border-gold hover:text-gold"
          >
            Notizbuch ({state.clues.length})
          </button>
          <button
            type="button"
            disabled={!canIdentify}
            onClick={() => {
              setIdentificationResult(null);
              setIdentificationOpen(true);
            }}
            className="rounded-sm border border-blood px-2.5 py-1 text-blood transition-colors hover:bg-blood hover:text-cream disabled:opacity-40"
          >
            Täter benennen
          </button>
        </div>
      </header>

      {/* Identification result banner */}
      {identificationResult && (
        <div
          className={`rounded-sm border p-3 text-center text-sm ${
            identificationResult.correct
              ? "border-gold bg-gold/10"
              : "border-blood bg-blood/10"
          }`}
        >
          {identificationResult.correct ? (
            <p>
              Sie haben den Mörder. <span className="font-display">{identificationResult.name}</span>{" "}
              bricht zusammen — der Fall ist Ihr.
            </p>
          ) : (
            <p>
              Falsch. <span className="font-display">{identificationResult.name}</span> hat ein
              Alibi, das hält — und Sie haben soeben Unschuld belastet. Fehlgriffe:{" "}
              <span className="font-display">{identificationResult.strikes}/3</span>. Die Person
              gilt als entlastet und kippt endgültig.
            </p>
          )}
        </div>
      )}

      {state.phase === "planning" || state.phase === "result" ? (
        /* Planning owns the full width — results appear in its details panel. */
        <Planning
          caseData={caseData}
          state={state}
          lastAction={lastAction}
          onAction={onAction}
          onProceed={onProceed}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          {/* Play area */}
          <main className="min-w-0">
            {state.phase === "night-end" && (
              <NightEnd
                caseData={caseData}
                state={state}
                onNextNight={onNextNight}
                onOpenIdentification={() => {
                  setIdentificationResult(null);
                  setIdentificationOpen(true);
                }}
                canSurrender={!state.identification}
                onSurrender={onSurrender}
              />
            )}
            {state.phase === "end" && (
              <Ending caseData={caseData} state={state} onRestart={onRestart} />
            )}
          </main>

          {/* Board — the map of the labyrinth */}
          <aside className="lg:sticky lg:top-6 lg:self-start">
            <div className="ml-karte rounded-sm p-4">
              <CrimeBoard caseData={caseData} state={state} compact />
            </div>
          </aside>
        </div>
      )}

      {/* Modals */}
      {identificationOpen && canIdentify && (
        <Identification
          caseData={caseData}
          state={state}
          onClose={() => setIdentificationOpen(false)}
          onIdentify={(suspectId) => {
            const result = onIdentify(suspectId);
            setIdentificationOpen(false);
            if (result) setIdentificationResult(result);
          }}
        />
      )}
      {boardOpen && (
        <CrimeBoardOverlay caseData={caseData} state={state} onClose={() => setBoardOpen(false)} />
      )}
      {notebookOpen && (
        <Notebook caseData={caseData} state={state} onClose={() => setNotebookOpen(false)} />
      )}
    </div>
  );
}
