// Sky islands of Windcrag (design rev 2 §4.2): four floating sanctuaries
// between y = 166 and 344 m. The lib owns the gameplay truth — deck
// rectangles and the analytic `surfaceHeight` (which also composes the
// landmark walkable tops of `lib/poi-surfaces`, world 0 only) — so the
// airborne landing check, the glide float, and the grounded character all
// agree with the visible decks. The component owns the visuals.

import { POI_RECTS } from "@/lib/poi-surfaces";
import { terrainSurface } from "@/lib/terrain";
import { getActiveIndex } from "@/lib/worlds";

export interface SkyIsland {
  name: string;
  /** Deck centre (x, y, z) — `y` is the walkable deck TOP. */
  center: readonly [number, number, number];
  /** Square deck edge length in metres. */
  size: number;
  /** Faceted inverted-cone crag depth below the deck (visual). */
  depth: number;
}

/** §4.2 island table. */
export const SKY_ISLANDS: readonly SkyIsland[] = [
  { name: "Sky-Arch Sanctum", center: [0, 344, -26], size: 18, depth: 22 },
  { name: "West Cloud Spire", center: [-54, 266, 42], size: 14, depth: 17 },
  { name: "Bridge Overlook Isle", center: [50, 212, 108], size: 15, depth: 18 },
  { name: "Cove Leap Crag", center: [-28, 166, 174], size: 12, depth: 14 },
];

/** A walkable axis-aligned rectangle at a fixed top height. */
export interface DeckRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Walkable surface height (deck top). */
  top: number;
}

// Launch planks / jump ramps (§4.2): flat timber extensions at deck
// height, overlapping their deck by ~1 m so the walkable area is
// contiguous. The Sanctum plank reaches (0, 344, -13) — the rev-2 spawn
// at (0, 342, -10) steps off its tip into freefall (Task: spawn).
const PLANKS: readonly DeckRect[] = [
  // Sky-Arch Sanctum launch plank: 3 m wide, deck centre → past the
  // north edge.
  { x0: -1.5, x1: 1.5, z0: -26, z1: -13, top: 344 },
  // West Cloud Spire jump ramp off the south edge.
  { x0: -55.25, x1: -52.75, z0: 48, z1: 54, top: 266 },
  // Bridge Overlook launch plank, aimed south down the river canyon.
  { x0: 48.75, x1: 51.25, z0: 114.5, z1: 123, top: 212 },
  // Sailor's Tinker Cove harbor piers (dry-foot landing onto the wooden docks).
  { x0: 24, x1: 42, z0: 204, z1: 207.4, top: 3.15 },
  { x0: 43, x1: 46.4, z0: 210, z1: 228, top: 3.15 },
];

/** Every walkable rectangle: the four deck squares plus the planks. */
export const WALKABLE_RECTS: readonly DeckRect[] = [
  ...SKY_ISLANDS.map(({ center: [x, y, z], size }) => ({
    x0: x - size / 2,
    x1: x + size / 2,
    z0: z - size / 2,
    z1: z + size / 2,
    top: y,
  })),
  ...PLANKS,
];

/** Rect-test + max-composition, shared by every surface list: a rect counts
 *  when the player is inside its footprint and at or above its top (within
 *  the 2 m landing clearance), and only raises the surface — `top > h`.
 *  Allocation-free: one scalar in, one scalar out. */
function consider(
  r: DeckRect,
  x: number,
  z: number,
  playerY: number,
  h: number,
): number {
  return x >= r.x0 &&
    x <= r.x1 &&
    z >= r.z0 &&
    z <= r.z1 &&
    r.top <= playerY + 2 &&
    r.top > h
    ? r.top
    : h;
}

/** The analytic landing surface at (x, z) for a player at height
 *  `playerY`: the terrain — sampled as `terrainSurface`, the
 *  piecewise-linear chords the heightfield collider and visible mesh
 *  actually build (the smooth `terrainHeight` curve diverges from the
 *  chords by up to ~26 m on the sheer terraces, and landing on the
 *  curve there mounts the character inside the mountain) — a sky-island
 *  deck, or (in world 0) a landmark walkable top from `lib/poi-surfaces`
 *  — each when the player is at or above its top (within the 2 m landing
 *  clearance). The landmark table mirrors the fixed POI cuboid colliders
 *  (`pois.tsx` mounts them only at world 0, and `getActiveIndex()` reads
 *  the same index live, so a mid-flight world swap drops the POI tops
 *  the same instant their colliders unmount). A deck ABOVE the player is
 *  discounted — flying UNDER a sky-island or the suspension bridge keeps
 *  the terrain (or a lower deck) as the landing surface, so nothing snaps
 *  landings up through the structure. */
export function surfaceHeight(x: number, z: number, playerY: number): number {
  let h = terrainSurface(x, z);
  for (const r of WALKABLE_RECTS) {
    h = consider(r, x, z, playerY, h);
  }
  if (getActiveIndex() === 0) {
    for (const r of POI_RECTS) {
      h = consider(r, x, z, playerY, h);
    }
  }
  return h;
}
