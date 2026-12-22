import { create } from "zustand";
import * as THREE from "three";

import { WORLD } from "@/lib/terrain";

export type GamePhase = "falling" | "gliding" | "jumpsuit" | "grounded";
/** The three airborne states — mid-air transitions switch only the phase. */
export type AerialPhase = Exclude<GamePhase, "grounded">;

interface GameState {
  phase: GamePhase;
  worldName: string;
  /** HUD values — only updated when the rounded integer changes. */
  altitude: number;
  speed: number;
  /** Where the character stands after a landing. */
  landingPoint: THREE.Vector3;
  /** Where the flight starts (initial sky spawn or redeploy). */
  glideStart: THREE.Vector3;
  /** Heading (radians) the flight starts with, for phase continuity. */
  glideHeading: number;
  /** Vertical velocity (m/s) carried into the deploy — the live jump
   * arc, so the wing catches the motion the character already has. */
  glideVelY: number;
  /** Esc pause menu: also the game's pause flag. */
  menuOpen: boolean;
  land: (pos: THREE.Vector3) => void;
  deployGlide: (pos: THREE.Vector3, heading: number, velY: number) => void;
  /** Grounded → air hand-off into any aerial phase (F deploy,
   *  Shift-jump into the jumpsuit, auto-fall off a ledge): writes the
   *  phase plus the arm triple the airborne controller reads on its
   *  unarmed → aerial arm. `deployGlide` is the gliding instance. */
  enterAir: (
    phase: AerialPhase,
    pos: THREE.Vector3,
    heading: number,
    velY: number,
  ) => void;
  /** Mid-air state switch (freefall/glider/jumpsuit) — no re-arm payload:
   * the airborne controller keeps its live position, heading, and speed. */
  setAirPhase: (phase: AerialPhase) => void;
  setHud: (altitude: number, speed: number) => void;
  toggleMenu: () => void;
  setMenuOpen: (open: boolean) => void;
}

export const useGameStore = create<GameState>()((set, get) => ({
  // The entry experience (design §3.1): you step off the Sky-Arch
  // launch plank into freefall — the canopy is folded until F opens it.
  phase: "falling",
  worldName: "Windcrag",
  altitude: WORLD.spawnPos[1],
  speed: 0,
  landingPoint: new THREE.Vector3(0, 0, 0),
  glideStart: new THREE.Vector3(...WORLD.spawnPos),
  glideHeading: 0,
  glideVelY: 0,
  menuOpen: false,
  land: (pos) =>
    set({
      phase: "grounded",
      landingPoint: pos.clone(),
      altitude: Math.round(pos.y),
      speed: 0,
    }),
  deployGlide: (pos, heading, velY) =>
    get().enterAir("gliding", pos, heading, velY),
  enterAir: (phase, pos, heading, velY) =>
    set({
      phase,
      glideStart: pos.clone(),
      glideHeading: heading,
      glideVelY: velY,
    }),
  setAirPhase: (phase) => set({ phase }),
  setHud: (altitude, speed) => set({ altitude, speed }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
  setMenuOpen: (open) => set({ menuOpen: open }),
}));
