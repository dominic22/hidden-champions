import * as THREE from "three";

import { SEA_LEVEL } from "@/lib/terrain";
import { surfaceHeight } from "@/lib/sky-islands";
import { findTunnelAt } from "@/lib/tunnels";
import { RING } from "@/lib/worlds";

// §3.2 per-state camera framing (design
// .opencode/design/downfall-world/design.md): each phase owns an
// orbit HOME — the follow offset an untouched mouse keeps, the look
// bias past the player (eased by the rig), and the FOV. The mouse
// orbit swings around the CURRENT home: yaw/pitch deltas are measured
// from it, so an untouched mouse holds each state's design framing
// (falling steeply down the canyon, gliding on the horizon, the dive
// tight and low with a wide 64°), and a phase switch carries the
// mouse's offset-from-home across (see setPhaseHome) — the view
// re-frames as a short sweep, never a snap. The boom also collides
// with the world (occludeBoom + cameraFloorAt, the section after the
// orbit math): the camera never enters the terrain, the sea plane, or
// a sky-island deck.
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

// Pitch limits (radians). PITCH_MIN (≈ −57°) opens the SKYWARD read:
// the mouse can swing the camera below the player's horizon — canyon
// rims, sky islands, and the canopy overhead. Nothing guards that
// range with a pitch floor; the boom collision below does it against
// the world itself: pitching skyward while low parks the camera at
// CAMERA_CLEARANCE above the surface (a low, near-level ground read,
// never a view from inside the hill or under the sea). PITCH_MAX
// (≈86°) goes near top-down: reading the terrain is the glide's core
// verb, so the mouse can climb all the way up to it.
export const PITCH_MIN = -1.0;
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
  /** Camera elevation from the horizontal (radians, absolute): how
   * steeply the view looks down — negative is skyward, the camera
   * below the player looking up. `setPhaseHome` re-bases it on phase
   * switches — the offset from the phase's home is what carries —
   * and the rig clamps every mouse delta between PITCH_MIN and
   * PITCH_MAX. Starts at the boot phase's home: freefall's steep
   * down-canyon read. */
  pitch: PHASE_HOME.falling.basePitch,
};

/** World-space camera offset for the current orbit, written into `out`
 * (no per-frame allocation): the active home's follow distance, swung
 * around the player by yaw and tilted from skyward (camera below the
 * player) to near top-down by pitch. */
export function orbitOffset(out: THREE.Vector3): THREE.Vector3 {
  const flat = Math.cos(cameraOrbit.pitch) * home.distance;
  return out.set(
    Math.sin(cameraOrbit.yaw) * flat,
    Math.sin(cameraOrbit.pitch) * home.distance,
    -Math.cos(cameraOrbit.yaw) * flat,
  );
}

// ---------------------------------------------------------------------------
// Boom collision — the camera never enters the hill.
// ---------------------------------------------------------------------------

// The follow camera swings on a boom of the phase's home distance, and
// the terrain is a closed ONE-SIDED surface: a boom that crosses it
// renders the hill's hollow interior — the emptiness you see when
// orbiting next to a steep slope. Two guards, both sampling the one
// analytic surface the landing check, the glide float, and the
// grounded hand-off already agree on (`surfaceHeight`: the
// terrainSurface chords + sky-island decks + the world-0 landmark
// tops of lib/poi-surfaces — the load-bearing
// collider/visual/landing agreement; standing on the suspension
// bridge pulls the boom in against the deck the same way a
// sky-island does):
//   - occludeBoom (the rig calls it on the desired offset, before the
//     follow smoothing) marches the boom from the player and pulls it
//     in to the last clear stretch of its own segment — orbiting next
//     to a hill rides the wall, keeping the §3.2 framing on the player
//     instead of popping over the crest;
//   - cameraFloorAt (the rig's post-smoothing clamp) is the hard
//     per-frame guarantee: the follow lerp can cut its chord straight
//     through a hill between two clear targets (a fast yaw swing), and
//     the floor catches that transient every frame.

/** The camera's clearance above the analytic floor (m), measured
 *  vertically. It covers the visible mesh's deviation from the chord
 *  surface — the steep-wall crag facet carve, ±1.05 m
 *  (lib/chunks.ts buildPatch) — and keeps the 0.5 m near plane off
 *  sheer terrace flanks (75° walls: 2.2 m vertical ≈ 0.6 m
 *  horizontal). */
export const CAMERA_CLEARANCE = 2.2;

/** The boom never pulls in closer to the player than this (m) —
 *  inside it the pilot model crowds the near plane. It binds when the
 *  floor crowds the player (pitching skyward while standing: the boom
 *  wants below the ground): the pull-in parks here and the rig's
 *  cameraFloorAt clamp then lifts the camera to just above the
 *  surface — the low, near-level ground read. */
const MIN_BOOM = 2.0;

// March resolution: 12 taps cover the ≤ 8 m boom at ~0.6 m (terrain
// walls are 10 m+ wide at this game's steepest — every crossing is
// caught), then 5 binary refinements pin the exit to ~2 cm.
const MARCH_STEPS = 12;
const MARCH_REFINEMENTS = 5;

// Module-scope scratch — no per-frame allocation (the orbitOffset pattern).
const boomDir = new THREE.Vector3();

/** The analytic floor under a camera point (m): the landing surface at
 *  (x, z) — and, only while the player rides above the sea plane
 *  (`sea`; the rig passes `playerTracking.pos.y >= SEA_LEVEL`), the
 *  sea surface itself, a one-sided mesh the camera must never render
 *  from below. A submerged player (a deep splashdown wading on the
 *  seabed) keeps the terrain-only floor — the shipped see-through
 *  wading read, unchanged. `refY` is the sky-island deck discount's
 *  reference and is the PLAYER's height, never the camera's: the whole
 *  boom collides with the ground the player stands on (pitching
 *  skyward on a deck pulls in against the deck, instead of discounting
 *  it mid-boom and swinging under the planks), while a player BELOW a
 *  deck (refY under its top − 2 m) keeps it discounted for the whole
 *  boom — the landing rule: flying under an island never snaps the
 *  camera up through it. */
export function cameraFloorAt(
  x: number,
  z: number,
  refY: number,
  sea: boolean,
): number {
  const h = surfaceHeight(x, z, refY);
  const inPortalWell = Math.hypot(x - RING.x, z - RING.z) < RING.aperture + 2;
  return sea && !inPortalWell ? Math.max(h, SEA_LEVEL) : h;
}

/** Is the boom point at fraction `t` of anchor→dir under the floor or outside
 *  the active 3D rock tunnel bore? */
function boomBlocked(
  anchor: THREE.Vector3,
  dir: THREE.Vector3,
  t: number,
  sea: boolean,
): boolean {
  const bx = anchor.x + dir.x * t;
  const by = anchor.y + dir.y * t;
  const bz = anchor.z + dir.z * t;

  // Keep camera strictly inside the arched cavern ceiling & walls when inside a tunnel!
  const anchorTunnel = findTunnelAt(anchor.x, anchor.y, anchor.z, 1.5);
  if (anchorTunnel) {
    const tunAtBoom = findTunnelAt(bx, by, bz, 1.5);
    if (!tunAtBoom) return true;
    const hDist = Math.hypot(bx - tunAtBoom.cx, bz - tunAtBoom.cz);
    if (hDist > tunAtBoom.tunnel.radius - 1.4) return true;
    if (by > tunAtBoom.ceilingY - 1.3) return true;
    if (by < tunAtBoom.floorY + 1.4) return true;
    return false;
  }

  return by < cameraFloorAt(bx, bz, anchor.y, sea) + CAMERA_CLEARANCE;
}

/** Pull the boom in against the world (writes into `out`, no per-frame
 *  allocation): marches the anchor→desired segment — the boom —
 *  against cameraFloorAt + CAMERA_CLEARANCE and returns the last
 *  clear point on it; `desired` itself when nothing blocks. The
 *  anchor is clear by definition (it is the player), even when the
 *  floor crowds it (standing, boom pitched skyward): the march then
 *  bottoms out at MIN_BOOM, and the rig's floor clamp lifts that
 *  point above the surface. The blocked test is one-sided by design —
 *  once the boom is under the floor it stays pulled in to the FIRST
 *  crossing, never to a far-side re-emerge behind a crest. */
export function occludeBoom(
  anchor: THREE.Vector3,
  desired: THREE.Vector3,
  out: THREE.Vector3,
  sea: boolean,
): THREE.Vector3 {
  boomDir.copy(desired).sub(anchor);
  const len = boomDir.length();
  if (len <= MIN_BOOM) return out.copy(desired);

  // Coarse march: the first tap under the floor.
  let blocked = -1;
  for (let k = 1; k <= MARCH_STEPS; k++) {
    const t = k / MARCH_STEPS;
    if (boomBlocked(anchor, boomDir, t, sea)) {
      blocked = t;
      break;
    }
  }
  if (blocked < 0) return out.copy(desired);

  // Binary refinement between the last clear and first blocked taps.
  let lo = blocked - 1 / MARCH_STEPS;
  let hi = blocked;
  for (let i = 0; i < MARCH_REFINEMENTS; i++) {
    const t = (lo + hi) / 2;
    if (boomBlocked(anchor, boomDir, t, sea)) hi = t;
    else lo = t;
  }
  return out
    .copy(anchor)
    .addScaledVector(boomDir, Math.max(lo, MIN_BOOM / len));
}
