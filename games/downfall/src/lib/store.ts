import { create } from "zustand";
import * as THREE from "three";

import { WORLD, setActiveWorld } from "@/lib/terrain";
import { resolveWorld } from "@/lib/worlds";

export type GamePhase = "falling" | "gliding" | "jumpsuit" | "grounded";
/** The three airborne states — mid-air transitions switch only the phase. */
export type AerialPhase = Exclude<GamePhase, "grounded">;

/** A Cloud-Ring world jump in flight (plan Task 5): `active` gates
 *  the airborne portal/landing/bounds logic for the whole beat, `veil`
 *  is the HUD curtain's opacity target (Task 6 renders it), `respawn`
 *  tells the airborne controller to reposition to the spawn column
 *  (heading/speed/phase carry through). */
export interface JumpState {
  active: boolean;
  veil: boolean;
  /** The world this jump lands in — set on begin, consumed on commit. */
  toWorld: number;
  respawn: boolean;
}

interface GameState {
  phase: GamePhase;
  worldName: string;
  /** The active world (absolute cycle index — worlds.ts resolves it). */
  worldIndex: number;
  jump: JumpState;
  /** HUD values — only updated when the rounded integer changes. */
  altitude: number;
  speed: number;
  /** Where the character stands after a landing. */
  landingPoint: THREE.Vector3;
  /** The flight's heading at touchdown (radians) — the facing the
   *  grounded Ecctrl mounts with, so the walk continues the line the
   *  glide ended on (a fresh rigid body mounts at identity, world +z,
   *  which is up to 180° off the line the camera still looks along). */
  landingHeading: number;
  /** The flight's HORIZONTAL velocity at touchdown (m/s, y ignored)
   *  — the momentum the grounded mount continues with, instead of a
   *  full stop at the landing point. Clamped to the world's slide
   *  top speed by the consumer; written by every `land()` call, so
   *  it is always fresh at the mount that reads it. */
  landingVel: THREE.Vector3;
  /** Where the flight starts (initial sky spawn or redeploy). */
  glideStart: THREE.Vector3;
  /** Heading (radians) the flight starts with, for phase continuity. */
  glideHeading: number;
  /** Vertical velocity (m/s) carried into the deploy — the live jump
   * arc, so the wing catches the motion the character already has. */
  glideVelY: number;
  /** Esc pause menu: also the game's pause flag. */
  menuOpen: boolean;
  /** The flight's horizontal momentum at touchdown, cloned into
   *  `landingVel` (y ignored) — the glide doesn't end at touchdown,
   *  its motion carries into the walk. */
  land: (pos: THREE.Vector3, heading: number, vel?: THREE.Vector3) => void;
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
  /** Dive through the Cloud-Ring aperture: raise the veil and hold
   *  the airborne logic off — the world-jump driver's clock fires
   *  commit → reveal → end over the next 1.75 s. */
  beginWorldJump: () => void;
  /** Behind the curtain (~0.55 s in): swap the world — terrain math,
   *  chunks, scene palette and the HUD name all key off this. */
  commitWorldJump: () => void;
  /** ~1.35 s: drop the veil — the new world bursts through. */
  revealWorldJump: () => void;
  /** ~1.75 s: the beat ends — airborne logic resumes. */
  endWorldJump: () => void;
  /** The airborne controller repositioned to the spawn column. */
  consumeRespawn: () => void;
  toggleMenu: () => void;
  setMenuOpen: (open: boolean) => void;
}

export const useGameStore = create<GameState>()((set, get) => ({
  // The entry experience (design §3.1): you step off the Sky-Arch
  // launch plank into freefall — the canopy is folded until F opens it.
  phase: "falling",
  worldName: "Windcrag",
  worldIndex: 0,
  jump: { active: false, veil: false, toWorld: 0, respawn: false },
  altitude: WORLD.spawnPos[1],
  speed: 0,
  landingPoint: new THREE.Vector3(0, 0, 0),
  landingHeading: 0,
  landingVel: new THREE.Vector3(0, 0, 0),
  glideStart: new THREE.Vector3(...WORLD.spawnPos),
  glideHeading: 0,
  glideVelY: 0,
  menuOpen: false,
  land: (pos, heading, vel) =>
    set({
      phase: "grounded",
      landingPoint: pos.clone(),
      landingHeading: heading,
      landingVel: vel
        ? new THREE.Vector3(vel.x, 0, vel.z)
        : new THREE.Vector3(0, 0, 0),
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
  beginWorldJump: () =>
    set((s) => ({
      jump: {
        active: true,
        veil: true,
        toWorld: s.worldIndex + 1,
        respawn: false,
      },
    })),
  commitWorldJump: () => {
    const to = get().jump.toWorld;
    // Swap the terrain math first (single writer) — everything that
    // rebuilds on worldIndex (chunks, water, scene palette) renders
    // after this action and must sample the NEW world.
    setActiveWorld(to);
    set({
      worldIndex: to,
      worldName: resolveWorld(to).name,
      jump: { ...get().jump, respawn: true },
    });
  },
  revealWorldJump: () =>
    set((s) => ({ jump: { ...s.jump, veil: false } })),
  endWorldJump: () => set((s) => ({ jump: { ...s.jump, active: false } })),
  consumeRespawn: () =>
    set((s) => ({ jump: { ...s.jump, respawn: false } })),
  toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
  setMenuOpen: (open) => set({ menuOpen: open }),
}));
