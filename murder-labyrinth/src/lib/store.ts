"use client";

import { useCallback, useEffect, useState } from "react";

import {
  chainProgress,
  concludeAction,
  createInitialState,
  identify,
  nextNight,
  runAction,
  surrenderCase,
  type IdentificationResult,
} from "@/lib/engine";
import type { Case, GameState, Suspicion } from "@/lib/types";

const STORAGE_KEY = (caseId: string) => `murder-labyrinth:${caseId}:v1`;

export interface LastAction {
  locationName: string;
  personName?: string;
  type: "interrogation" | "search";
  clueIds: string[];
  foundSomething: boolean;
  changes: import("@/lib/types").BoardChanges;
}

export function useGame(caseData: Case) {
  const [state, setState] = useState<GameState | null>(null);
  const [ready, setReady] = useState(false);
  const [lastAction, setLastAction] = useState<LastAction | null>(null);
  const [lastIdentification, setLastIdentification] = useState<IdentificationResult | null>(null);

  // Load the saved state (browser only). Deferred via a timeout so the
  // setState does not fire synchronously inside the effect.
  useEffect(() => {
    const load = () => {
      const raw = window.localStorage.getItem(STORAGE_KEY(caseData.id));
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as GameState;
          if (parsed?.caseId === caseData.id) {
            // Migration for pre-crime-board states: suspicions used to be
            // plain strings without the clue that caused them.
            for (const suspect of Object.values(parsed.board ?? {})) {
              suspect.suspicions = ((suspect.suspicions ?? []) as unknown[]).map(
                (entry): Suspicion =>
                  typeof entry === "string"
                    ? { clueId: "", reason: entry }
                    : (entry as Suspicion),
              );
            }
            setState(parsed);
          }
        } catch {
          // Corrupted state → start fresh.
        }
      }
      setReady(true);
    };
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [caseData.id]);

  // Persist every state change.
  useEffect(() => {
    if (state) window.localStorage.setItem(STORAGE_KEY(caseData.id), JSON.stringify(state));
  }, [state, caseData.id]);

  const start = useCallback(() => {
    setLastAction(null);
    setLastIdentification(null);
    setState(createInitialState(caseData));
  }, [caseData]);

  const reset = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY(caseData.id));
    setLastAction(null);
    setLastIdentification(null);
    setState(null);
  }, [caseData.id]);

  const act = useCallback(
    (type: "interrogation" | "search", locationId: string, personId?: string) => {
      setState((prev) => {
        if (!prev || prev.phase !== "planning") return prev;
        const next: GameState = structuredClone(prev);
        const result = runAction(caseData, next, { type, locationId, personId });
        const location = caseData.locations.find((l) => l.id === locationId);
        const person = personId
          ? [...caseData.suspects, ...caseData.witnesses].find((p) => p.id === personId)
          : undefined;
        setLastAction({
          locationName: location?.name ?? locationId,
          personName: person?.name,
          type,
          clueIds: result.clues.map((c) => c.id),
          foundSomething: result.foundSomething,
          changes: result.boardChanges,
        });
        return next;
      });
    },
    [caseData],
  );

  const proceed = useCallback(() => {
    setState((prev) => {
      if (!prev || prev.phase !== "result") return prev;
      const next: GameState = structuredClone(prev);
      return concludeAction(caseData, next);
    });
  }, [caseData]);

  const beginNextNight = useCallback(() => {
    setState((prev) => {
      if (!prev || prev.phase !== "night-end") return prev;
      const next: GameState = structuredClone(prev);
      return nextNight(caseData, next);
    });
  }, [caseData]);

  const identifySuspect = useCallback(
    (suspectId: string) => {
      let result: IdentificationResult | null = null;
      setState((prev) => {
        if (!prev) return prev;
        const next: GameState = structuredClone(prev);
        result = identify(caseData, next, suspectId);
        return next;
      });
      if (result) setLastIdentification(result);
      return result;
    },
    [caseData],
  );

  const giveUp = useCallback(() => {
    setState((prev) => {
      if (!prev) return prev;
      const next: GameState = structuredClone(prev);
      return surrenderCase(next);
    });
  }, []);

  const evidence = state ? chainProgress(caseData, state) : { collected: [], total: 0 };

  return {
    state,
    ready,
    lastAction,
    lastIdentification,
    evidence,
    start,
    reset,
    act,
    proceed,
    beginNextNight,
    identifySuspect,
    giveUp,
  };
}
