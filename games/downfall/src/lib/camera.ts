import * as THREE from "three";

// The shipped chase offset (0, 4, -7) — the orbit's zero. yaw 0 with
// pitch atan2(4, 7) reproduces it exactly, so an untouched mouse keeps
// the shipped view, and every orbit keeps its follow distance.
const OFFSET = new THREE.Vector3(0, 4, -7);
const DISTANCE = OFFSET.length();
const BASE_PITCH = Math.atan2(OFFSET.y, Math.hypot(OFFSET.x, OFFSET.z));

// Pitch limits (radians). PITCH_MIN (≈7°) is the horizon read: the
// camera stays ~1 m above the pilot, so terrain rising behind can
// still occlude it on steep slopes — a trait the shipped 4 m-up chase
// camera already had. PITCH_MAX (≈86°) goes near top-down: reading the
// terrain is the glide's core verb, so the mouse can climb all the way
// up to it.
export const PITCH_MIN = 0.12;
export const PITCH_MAX = 1.5;

// Mouse-look sensitivity, radians per CSS pixel of movement — ≈2.9°
// per 20 px sweep, yaw and pitch alike, pointer capture and drag both.
export const MOUSE_SENS = 0.0025;

// Mouse-look orbit state — written by the camera rig's pointer
// listeners, read by the rig's frame for the follow offset. Like
// playerTracking it lives outside React state: it changes per mouse
// event, never per render.
export const cameraOrbit = {
  /** Horizontal angle around the player (radians, unbounded). 0 = the
   * shipped chase view (camera behind, world −z). Positive swings the
   * camera toward the player's left (+x) and pans the view right —
   * mouse-right turns the view right at any yaw. */
  yaw: 0,
  /** Camera elevation above the player (radians): how steeply the view
   * looks down. Starts at the shipped chase angle; the rig clamps
   * every mouse delta between PITCH_MIN and PITCH_MAX. */
  pitch: BASE_PITCH,
};

/** World-space camera offset for the current orbit, written into `out`
 * (no per-frame allocation): the shipped chase distance, swung around
 * the player by yaw and tilted from horizon to top-down by pitch. */
export function orbitOffset(out: THREE.Vector3): THREE.Vector3 {
  const flat = Math.cos(cameraOrbit.pitch) * DISTANCE;
  return out.set(
    Math.sin(cameraOrbit.yaw) * flat,
    Math.sin(cameraOrbit.pitch) * DISTANCE,
    -Math.cos(cameraOrbit.yaw) * flat,
  );
}
