import * as THREE from "three";
import { SUMMIT } from "./tunnels";

// Per-frame player tracking, shared between the active controller (ecctrl or
// glider) and the camera rig. Kept outside React state: the position changes
// every frame and must not trigger re-renders.
export const playerTracking = {
  /** Player position in world space, updated by the active controller.
   * Grounded, this is the RENDERED body transform — r3f-rapier's
   * interpolation between the fixed 1/60 physics steps — so the
   * camera follows at full frame rate (raw body positions stair-step
   * at 60 Hz). Airborne writes the authored per-frame position. */
  pos: new THREE.Vector3(...SUMMIT.spawnPos),
  /** Horizontal speed in m/s, written by the active controller (grounded
   * ecctrl or the airborne flight states) and read by the pilot's stride
   * and the camera's speed-scaled smoothing — still outside React state. */
  moveSpeed: 0,
  /** Vertical speed in m/s (up axis), written by the grounded controller
   * and read by the pilot's takeoff/fall pose blend. */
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
};
