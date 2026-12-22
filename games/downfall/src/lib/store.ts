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
  /** Where the glider starts (initial sky spawn or redeploy). */
  glideStart: THREE.Vector3;
  /** Heading (radians) the glider starts with, for phase continuity. */
  glideHeading: number;
  /** Vertical velocity (m/s) carried into the deploy — the live jump
   * arc, so the wing catches the motion the character already has. */
  glideVelY: number;
  /** Esc pause menu: also the game's pause flag. */
  menuOpen: boolean;
  land: (pos: THREE.Vector3) => void;
  deployGlide: (pos: THREE.Vector3, heading: number, velY: number) => void;
  /** Mid-air state switch (freefall/glider/jumpsuit) — no re-arm payload:
   * the airborne controller keeps its live position, heading, and speed. */
  setAirPhase: (phase: AerialPhase) => void;
  setHud: (altitude: number, speed: number) => void;
  toggleMenu: () => void;
  setMenuOpen: (open: boolean) => void;
}

export const useGameStore = create<GameState>()((set) => ({
  // The entry experience: you start high in the sky, canopy open.
  phase: "gliding",
  worldName: "Windcrag",
  altitude: WORLD.spawnAltitude,
  speed: 0,
  landingPoint: new THREE.Vector3(0, 0, 0),
  glideStart: new THREE.Vector3(0, WORLD.spawnAltitude, 0),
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
    set({
      phase: "gliding",
      glideStart: pos.clone(),
      glideHeading: heading,
      glideVelY: velY,
    }),
  setAirPhase: (phase) => set({ phase }),
  setHud: (altitude, speed) => set({ altitude, speed }),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
  setMenuOpen: (open) => set({ menuOpen: open }),
}));
