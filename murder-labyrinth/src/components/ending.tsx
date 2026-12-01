"use client";

import { useState } from "react";

import { avatarDataUri } from "@/lib/avatars";
import { chainProgress } from "@/lib/engine";
import type { Case, GameState } from "@/lib/types";

interface EndingProps {
  caseData: Case;
  state: GameState;
  onRestart: () => void;
}

function routeAsText(caseData: Case, state: GameState): string {
  const lines: string[] = [
    `MORDLABYRINTH — ${caseData.title}`,
    `Ende: ${
      state.endType === "won"
        ? "Fall gelöst."
        : state.endType === "lost-strikes"
          ? "Drei Fehlgriffe — Fall an die Staatsanwaltschaft verloren."
          : "Der Täter blieb unbenannt — Fall an die Staatsanwaltschaft verloren."
    }`,
  ];
  if (state.identification) {
    const name = caseData.suspects.find((s) => s.id === state.identification?.suspectId)?.name;
    lines.push(
      `Benannt: ${name} in Nacht ${state.identification.night}, ${
        caseData.slots[state.identification.slot].label
      } — ${state.identification.correct ? "richtig" : "falsch"}`,
    );
  }
  const chain = chainProgress(caseData, state);
  lines.push(`Beweiskette: ${chain.collected.length}/${chain.total}`);
  lines.push(`Fehlgriffe: ${state.strikes.length}`);
  for (const night of [1, 2, 3] as const) {
    lines.push(`— Nacht ${night} —`);
    const log = state.log.filter((entry) => entry.night === night);
    if (log.length === 0) lines.push("  (verstrichen)");
    for (const entry of log) {
      const location = caseData.locations.find((l) => l.id === entry.locationId);
      const person = entry.personId
        ? [...caseData.suspects, ...caseData.witnesses].find((p) => p.id === entry.personId)
        : undefined;
      lines.push(
        `  ${caseData.slots[entry.slot].label}: ${
          entry.type === "interrogation"
            ? `Verhör ${person?.name}`
            : `Durchsuchung ${location?.name}`
        }${entry.foundSomething ? "" : " (verbrannt)"}`,
      );
    }
  }
  if (state.missed.length > 0) {
    lines.push("Verpasst:");
    for (const id of state.missed) {
      const clue = caseData.clues.find((c) => c.id === id);
      if (clue) lines.push(`  - ${clue.title}`);
    }
  }
  return lines.join("\n");
}

export function Ending({ caseData, state, onRestart }: EndingProps) {
  const [copied, setCopied] = useState(false);
  const culprit = caseData.suspects.find((s) => s.id === caseData.truth.culpritId);
  const chain = chainProgress(caseData, state);
  const won = state.endType === "won";

  const copyRoute = async () => {
    try {
      await navigator.clipboard.writeText(routeAsText(caseData, state));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Verdict */}
      <div className={`rounded-sm border-2 p-5 text-center ${won ? "border-gold" : "border-blood"}`}>
        <h3
          className={`ml-stempel inline-block px-3 py-1 font-display text-3xl uppercase tracking-widest ${
            won ? "border-gold text-gold" : "border-blood text-blood"
          }`}
        >
          {won ? "Fall gelöst" : state.endType === "lost-strikes" ? "Fall verloren" : "Fall abgegeben"}
        </h3>
        <p className="mt-3 text-sm text-muted">
          {won
            ? state.identification &&
              `Benannt in Nacht ${state.identification.night} — ${culprit?.name} schweigt. Die Beweiskette hält.`
            : state.endType === "lost-strikes"
              ? "Drei Fehlgriffe. Die Staatsanwaltschaft übernimmt — mit Ihren Akten und ohne Ihren Namen."
              : "Die dritte Nacht ist verstrichen. Die Brücke trägt, die Akten gehen weiter — ohne Ihren Täter."}
        </p>
      </div>

      {/* Truth */}
      <div className="ml-karte rounded-sm p-5">
        <p className="text-xs uppercase tracking-[0.25em] text-muted">Die Wahrheit</p>
        <div className="mt-2 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
          <img
            src={avatarDataUri(caseData.truth.culpritId)}
            alt=""
            aria-hidden
            className="size-16 shrink-0 rounded-full ring-2 ring-blood/50"
          />
          <div>
            <h4 className="font-display text-xl text-blood">
              {culprit?.name} — {culprit?.role}
            </h4>
          </div>
        </div>
        <p className="mt-2 text-sm leading-relaxed">{caseData.truth.motive}</p>
        <p className="mt-4 font-display text-sm uppercase tracking-widest text-gold">Tathergang</p>
        <ol className="mt-2 flex list-none flex-col gap-2">
          {caseData.truth.courseOfEvents.map((step, i) => (
            <li key={i} className="text-sm leading-relaxed">
              <span className="font-display text-gold">{i + 1}.</span> {step}
            </li>
          ))}
        </ol>
      </div>

      {/* Route as fingerprint */}
      <div className="ml-karte rounded-sm p-5">
        <p className="font-display text-sm uppercase tracking-widest text-gold">
          Deine Route — der Fingerabdruck
        </p>
        <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {[1, 2, 3].map((night) => (
            <div key={night} className="flex flex-col gap-1">
              <p className="text-center text-[10px] uppercase tracking-widest text-muted">
                Nacht {night}
              </p>
              <div className="flex flex-col gap-0.5">
                {caseData.slots.map((slot, slotIndex) => {
                  const entry = state.log.find(
                    (l) => l.night === night && l.slot === slotIndex,
                  );
                  const location = entry
                    ? caseData.locations.find((l) => l.id === entry.locationId)
                    : undefined;
                  const person = entry?.personId
                    ? [...caseData.suspects, ...caseData.witnesses].find(
                        (p) => p.id === entry.personId,
                      )
                    : undefined;
                  return (
                    <div
                      key={slotIndex}
                      title={`${slot.label}: ${
                        entry
                          ? entry.type === "interrogation"
                            ? `Verhör ${person?.name}`
                            : `Durchsuchung ${location?.name}`
                          : "verstrichen"
                      }`}
                      className={`rounded-sm border px-1 py-1.5 text-center text-[10px] leading-tight ${
                        entry
                          ? entry.foundSomething
                            ? "border-gold/60 bg-gold/10 text-cream"
                            : "border-blood/60 bg-blood/10 text-muted"
                          : "border-line text-muted/50"
                      }`}
                    >
                      {entry
                        ? entry.type === "interrogation"
                          ? (person?.name.split(" ")[0] ?? "?")
                          : (location?.name.split(" ")[0] ?? "?")
                        : "—"}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="col-span-3 flex flex-col justify-center gap-1 rounded-sm border border-line p-2 text-center text-xs sm:col-span-3">
            <p>
              Beweiskette{" "}
              <span className="font-display text-gold">
                {chain.collected.length}/{chain.total}
              </span>
            </p>
            <p>
              Fehlgriffe <span className="font-display text-blood">{state.strikes.length}</span>
              {state.identification && (
                <>
                  {" "}· Benennung Nacht{" "}
                  <span className="font-display text-cream">{state.identification.night}</span>
                </>
              )}
            </p>
          </div>
        </div>

        {state.missed.length > 0 && (
          <p className="mt-3 text-xs text-muted">
            Verpasste Chancen:{" "}
            {state.missed
              .map((id) => caseData.clues.find((c) => c.id === id)?.title)
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>

      {/* Share & restart */}
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={copyRoute}
          className="rounded-sm border border-gold px-5 py-2 font-display text-sm uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-night"
        >
          {copied ? "Route kopiert ✓" : "Route kopieren & vergleichen"}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="rounded-sm border border-line px-5 py-2 text-sm text-muted transition-colors hover:text-cream"
        >
          Neuer Versuch
        </button>
      </div>
    </div>
  );
}
