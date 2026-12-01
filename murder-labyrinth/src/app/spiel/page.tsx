"use client";

import { Game } from "@/components/game";
import { theLastStorm } from "@/lib/cases/the-last-storm";
import { useGame } from "@/lib/store";

export default function PlayPage() {
  const { state, ready, lastAction, act, proceed, beginNextNight, identifySuspect, giveUp, start } =
    useGame(theLastStorm);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="animate-pulse font-display text-sm uppercase tracking-[0.3em] text-muted">
          Das Haus erwacht …
        </p>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-5 px-4">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-muted">Mordlabyrinth</p>
          <h1 className="font-display text-4xl">{theLastStorm.title}</h1>
          <p className="mt-1 text-sm text-muted">{theLastStorm.subtitle}</p>
        </div>
        {theLastStorm.intro.map((paragraph, i) => (
          <p key={i} className="text-sm leading-relaxed text-cream/90">
            {paragraph}
          </p>
        ))}
        <div className="ml-karte rounded-sm p-4 text-sm">
          <p className="font-display text-gold">{theLastStorm.victim.name}</p>
          <p className="mt-1 text-muted">
            {theLastStorm.victim.description} Gefunden: {theLastStorm.victim.foundAt}. Todeszeit{" "}
            {theLastStorm.victim.timeOfDeathRough}.
          </p>
        </div>
        <p className="text-xs text-muted">
          Drei Nächte, je vier Zeitfenster. Jede Handlung verbraucht ein Fenster. Den Täter können
          Sie jederzeit benennen — wer dreimal falsch liegt, verliert den Fall.
        </p>
        <button
          type="button"
          onClick={start}
          className="rounded-sm border border-gold bg-gold/10 px-6 py-3 font-display uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-night"
        >
          Fall beginnen
        </button>
      </div>
    );
  }

  return (
    <Game
      caseData={theLastStorm}
      state={state}
      lastAction={lastAction}
      onAction={act}
      onProceed={proceed}
      onNextNight={beginNextNight}
      onIdentify={identifySuspect}
      onSurrender={giveUp}
      onRestart={start}
    />
  );
}
