import * as THREE from "three";
import { SUMMIT } from "./tunnels";

// Continuous channels shared between the active controller and the camera.
export const playerTracking = {
  pos: new THREE.Vector3(...SUMMIT.spawnPos),
  /** Direction of travel in radians, from +Z toward +X. */
  heading: 0,
  moveSpeed: 0,
  /** Vertical speed in m/s (up axis), written by BOTH controllers —
   * grounded (jump arcs, the takeoff pose blend) and airborne (the
   * freefall flail's stabilization read, A4). */
  verticalSpeed: 0,
  /** True while the grounded character is not standing — mid-jump
   * (including rising through the ground ray) or properly airborne.
   * Drives the pilot's takeoff/fall pose. */
  airborne: false,
  /** Slope-slide blend (0..1), written by the grounded controller's
   *  slide block and read by the pilot's surf pose — per-frame like
   *  every channel here, never React state. */
  slide: 0,
  /** The slide's carve bank (−1..1, into-the-turn sign — the glide's
   *  own bank convention), written grounded, read by the pilot pose. */
  slideLean: 0,
  /** Hold-Space dive blend (0..1), written by the airborne flight
   *  states' frame loop and read by the wind-line VFX intensifier —
   *  per-frame like every channel here, never React state. */
  dive: 0,
  /** The flight's eased cosmetic bank (radians — the lean into the
   *  turn), written by the airborne controller and read by the
   *  camera rig's roll fraction. The grounded landing mount resets
   *  it; while grounded nothing writes it, so it reads 0. */
  bank: 0,
  /** Jump-trick yaw offset (radians), written grounded while airborne. */
  trickYaw: 0,
  /** Jump-trick pitch (front/back flip), written grounded while airborne. */
  trickPitch: 0,
  /** Jump-trick board roll (kickflip), written grounded while airborne. */
  trickRoll: 0,
  /** Grab pose blend (0..1) while holding forward mid-jump. */
  grab: 0,
  /** The jump-load anticipation (0..1) — 1 while the grounded
   *  controller holds a stand-still takeoff for its crouch beat
   *  (ground.ts ANTICIP), read by the pilot's load crouch. */
  load: 0,
  /** The last touchdown's impact speed (m/s, ≥ 0) — written by the
   *  grounded controller at every landing inside the phase (the
   *  mount's own touchdown arrives through the store's
   *  landingSink), read by the pilot's landing beat on the
   *  airborne→standing edge so a hop squashes too. */
  impact: 0,
  /** Last grounded floor normal, so the ride board can sit on the slope. */
  groundNx: 0,
  groundNy: 1,
  groundNz: 0,
};
