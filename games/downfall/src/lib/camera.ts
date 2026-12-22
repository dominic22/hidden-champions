import * as THREE from "three";

// §3.2 per-state camera framing (design
// .opencode/design/downfall-world/design.md): each phase owns an
// orbit HOME — the follow offset an untouched mouse keeps, the look
// bias past the player (eased by the rig), and the FOV. The mouse
// orbit swings around the CURRENT home: yaw/pitch deltas are measured
// from it, so an untouched mouse holds each state's design framing
// (falling steeply down the canyon, gliding on the horizon, the dive
// tight and low with a wide 64°), and a phase switch carries the
// mouse's offset-from-home across (see setPhaseHome) — the view
// re-frames as a short sweep, never a snap.
export type CameraPhase = "falling" | "gliding" | "jumpsuit" | "grounded";

interface PhaseHome {
  /** Follow offset at rest (yaw 0, home pitch) — the orbit's zero. */
  offset: THREE.Vector3;
  /** Look bias past the player (y vertical, z along the view). */
  lookY: number;
  lookZ: number;
  /** Field of view in degrees. */
  fov: number;
  /** |offset| — the orbit's follow distance. */
  distance: number;
  /** Home pitch: the elevation angle of the rest offset. */
  basePitch: number;
}

function makeHome(
  x: number,
  y: number,
  z: number,
  lookY: number,
  lookZ: number,
  fov: number,
): PhaseHome {
  const offset = new THREE.Vector3(x, y, z);
  return {
    offset,
    lookY,
    lookZ,
    fov,
    distance: offset.length(),
    basePitch: Math.atan2(offset.y, Math.hypot(offset.x, offset.z)),
  };
}

/** §3.2 table: falling (0,5.2,−6.0)/(−1.8,1.5)/58° · gliding
 *  (0,2.7,−7.2)/(0.4,2.8)/55° · jumpsuit (0,2.1,−6.4)/(−0.6,4.0)/64°
 *  · grounded (0,3.0,−7.0)/(0.5,1.8)/55°. */
export const PHASE_HOME: Record<CameraPhase, PhaseHome> = {
  falling: makeHome(0, 5.2, -6.0, -1.8, 1.5, 58),
  gliding: makeHome(0, 2.7, -7.2, 0.4, 2.8, 55),
  jumpsuit: makeHome(0, 2.1, -6.4, -0.6, 4.0, 64),
  grounded: makeHome(0, 3.0, -7.0, 0.5, 1.8, 55),
};

// Pitch limits (radians). PITCH_MIN (≈7°) is the horizon read: the
// camera stays roughly level with the player, so terrain rising
// behind can still occlude it on steep slopes — a trait the shipped
// 4 m-up chase camera already had. PITCH_MAX (≈86°) goes near
// top-down: reading the terrain is the glide's core verb, so the
// mouse can climb all the way up to it.
export const PITCH_MIN = 0.12;
export const PITCH_MAX = 1.5;

// Mouse-look sensitivity, radians per CSS pixel of movement — ≈2.9°
// per 20 px sweep, yaw and pitch alike, pointer capture and drag both.
export const MOUSE_SENS = 0.0025;

// The active home (module state, like cameraOrbit: event-driven, never
// per-render). Boot is the store's initial phase — freefall.
let home: PhaseHome = PHASE_HOME.falling;

/** Switch the orbit's home to the phase's §3.2 framing. The mouse's
 *  offset-from-home carries across the switch: the stored pitch is
 *  absolute, so it shifts by the base difference (clamped to the
 *  limits) — a view the player swung 20° above the glide framing is
 *  still 20° above the dive framing afterwards. Yaw is untouched.
 *  Idempotent: same-phase calls (React strict-mode double effects)
 *  do nothing. */
export function setPhaseHome(phase: CameraPhase): void {
  const next = PHASE_HOME[phase];
  if (next === home) return;
  cameraOrbit.pitch = THREE.MathUtils.clamp(
    cameraOrbit.pitch + (next.basePitch - home.basePitch),
    PITCH_MIN,
    PITCH_MAX,
  );
  home = next;
}

// Mouse-look orbit state — written by the camera rig's pointer
// listeners, read by the rig's frame for the follow offset. Like
// playerTracking it lives outside React state: it changes per mouse
// event, never per render.
export const cameraOrbit = {
  /** Horizontal angle around the player (radians, unbounded). 0 = the
   * home chase view (camera behind, world −z). Positive swings the
   * camera toward the player's left (+x) and pans the view right —
   * mouse-right turns the view right at any yaw. */
  yaw: 0,
  /** Camera elevation above the horizontal (radians, absolute): how
   * steeply the view looks down. `setPhaseHome` re-bases it on phase
   * switches — the offset from the phase's home is what carries —
   * and the rig clamps every mouse delta between PITCH_MIN and
   * PITCH_MAX. Starts at the boot phase's home: freefall's steep
   * down-canyon read. */
  pitch: PHASE_HOME.falling.basePitch,
};

/** World-space camera offset for the current orbit, written into `out`
 * (no per-frame allocation): the active home's follow distance, swung
 * around the player by yaw and tilted from horizon to top-down by
 * pitch. */
export function orbitOffset(out: THREE.Vector3): THREE.Vector3 {
  const flat = Math.cos(cameraOrbit.pitch) * home.distance;
  return out.set(
    Math.sin(cameraOrbit.yaw) * flat,
    Math.sin(cameraOrbit.pitch) * home.distance,
    -Math.cos(cameraOrbit.yaw) * flat,
  );
}
