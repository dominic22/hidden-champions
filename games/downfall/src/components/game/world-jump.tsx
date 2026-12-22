"use client";

// The world-jump timeline driver (plan Task 5): once a portal
// crossing raises jump.active, this clock fires the three beats —
//
//   t 0.55  commit — the world swaps behind the curtain (terrain
//            math, chunks, scene palette, water, HUD name, respawn)
//   t 1.35  reveal — the veil drops; the new world bursts through
//   t 1.75  end    — the beat is over; airborne logic resumes
//
// Pause-gated: the Esc menu holds the beat mid-flight and resume
// continues it (the portal's own swirls keep turning regardless —
// the windmill precedent).

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";

import { useGameStore } from "@/lib/store";

const COMMIT_T = 0.55;
const REVEAL_T = 1.35;
const END_T = 1.75;

export function WorldJump() {
  const clock = useRef({ t: 0, step: 0 });

  useFrame((_, delta) => {
    const c = clock.current;
    const store = useGameStore.getState();
    if (!store.jump.active) {
      c.t = 0;
      c.step = 0;
      return;
    }
    if (store.menuOpen) return; // the pause holds the beat

    c.t += Math.min(delta, 1 / 20);
    if (c.step === 0 && c.t >= COMMIT_T) {
      c.step = 1;
      store.commitWorldJump();
    }
    if (c.step === 1 && c.t >= REVEAL_T) {
      c.step = 2;
      store.revealWorldJump();
    }
    if (c.step === 2 && c.t >= END_T) {
      c.step = 3;
      store.endWorldJump();
    }
  });

  return null;
}
