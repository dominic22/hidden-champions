// Landmark walkable tops for Windcrag (world 0): the analytic half of the
// fixed cuboid colliders `components/game/pois.tsx` builds in
// `buildAllLandmarks()`. `surfaceHeight` (lib/sky-islands.ts) composes these
// rects exactly like the sky-island decks, so the three gameplay readers of
// the surface — the airborne landing check, the glide float, and the
// grounded character's air-transition gates — all agree with what the
// character physically rests on. Without them, a glide onto the suspension
// bridge or the bastion courtyard mounted the character at the terrain far
// beneath the structure, and every jump over a POI read "60 m of air" and
// auto-fell straight through the deck.
//
// The piers precedent (lib/sky-islands.ts `PLANKS`): the geometry and its
// colliders live in `pois.tsx`, the walkable truth is duplicated here. Every
// constant below cross-references its `pois.tsx` source — if a landmark moves
// or grows, re-derive this table in the same change.
//
// Match the COLLIDER tops, never the visible mesh: the bridge plank
// colliders (half 0.22) stand 0.1 m above the rendered planks (0.24 thick,
// centered at `ym`), so their tops are what a body rests on — same rule as
// the heightfield chords vs the smooth `terrainHeight` curve (commit 697d314
// "land on the heightfield's chords, not the smooth curve"). The bridge deck
// is therefore the 38-step plank staircase the colliders build, not the
// smooth sag curve; adjacent planks overlap ~0.15 m and max-composition
// picks the higher neighbor, exactly the edge the capsule rests on.
//
// World gate: these tops exist only in Windcrag. `Pois` renders (and mounts
// its colliders) only at store `worldIndex === 0`, and `terrainHeight` serves
// the authored Windcrag terrain only at active index 0 — an absolute index,
// not the roster name, so world 5 ("Windcrag" again) has no POIs. The gate
// lives in `surfaceHeight`, not here: this module is pure data.
//
// Only surfaces a body can actually rest on are listed. The viaduct deck,
// gate tower, Great Hall keep and curtain walls have no colliders at all —
// an analytic top without a collider would be a phantom surface, so they
// stay unlisted (and unlandable in every regime). The bastion tower cone
// roofs are visual only; their colliders end at the parapet.

import type { DeckRect } from "@/lib/sky-islands";
import { cx, SEA_LEVEL, terrainHeight } from "@/lib/terrain";

// =========================================================================
// 1 · THE CHASM SUSPENSION BRIDGE (pois.tsx §1: bridgeZ 88, bridgeY 94,
//     bridgeHalfSpan 56, deck sag 4.6 `deckYAt(u) = 94 − 4.6(1 − u²)`,
//     plankCount 38, collider half [1.55, 0.22, 1.82] at [xm, ym, 88])
// =========================================================================
const BRIDGE = {
  z: 88,
  y: 94,
  halfSpan: 56,
  planks: 38,
  sag: 4.6,
  /** Plank collider half-extents (x, y, z) — constant; the width jitter is
   *  mesh-only. */
  half: [1.55, 0.22, 1.82] as const,
} as const;

function bridgeRects(): DeckRect[] {
  const rects: DeckRect[] = [];
  // One rect per plank collider: `um = −1 + (2i+1)/38`, `xm = 56·um`,
  // `ym = deckYAt(um)`, top = collider top `ym + 0.22`.
  for (let i = 0; i < BRIDGE.planks; i++) {
    const um = -1 + (2 * i + 1) / BRIDGE.planks;
    const xm = um * BRIDGE.halfSpan;
    const ym = BRIDGE.y - BRIDGE.sag * (1 - um * um);
    rects.push({
      x0: xm - BRIDGE.half[0],
      x1: xm + BRIDGE.half[0],
      z0: BRIDGE.z - BRIDGE.half[2],
      z1: BRIDGE.z + BRIDGE.half[2],
      top: ym + BRIDGE.half[1],
    });
  }
  // Bridgehead abutments (pois.tsx: pos `[px ± 1.4, ·, 88]`, half
  // [2.9, ·, 3.2], top flush with the deck ends at 94).
  for (const side of [-1, 1] as const) {
    const ax = side * (BRIDGE.halfSpan + 1.4);
    rects.push({
      x0: ax - 2.9,
      x1: ax + 2.9,
      z0: BRIDGE.z - 3.2,
      z1: BRIDGE.z + 3.2,
      top: BRIDGE.y,
    });
  }
  return rects;
}

// =========================================================================
// 2 · CLIFFSIDE BASTION FORTRESS (pois.tsx §2: bx −86, bz 128)
//     Courtyard foundation: pos [−86, bGround − 3, 128], half [11.2, 3.9,
//     13.2] → top bGround + 0.9, bGround = terrainHeight(−86, 128).
//     Tower colliders: pos [−86 + dx, bGround + cy, 128 + dz], half
//     [h, cy, h] → top bGround + 2·cy — the parapet level the body rests
//     on; the cone roofs above are visual only.
// =========================================================================
const BASTION_X = -86;
const BASTION_Z = 128;
const BASTION_TOWERS: readonly {
  dx: number;
  dz: number;
  cy: number;
  h: number;
}[] = [
  { dx: -5.2, dz: -5.8, cy: 10, h: 4.1 },
  { dx: 2.5, dz: -9.8, cy: 8, h: 3.3 },
  { dx: 2.0, dz: 9.4, cy: 7.5, h: 3.1 },
];

function bastionRects(): DeckRect[] {
  const g = terrainHeight(BASTION_X, BASTION_Z);
  return [
    // Courtyard foundation block.
    {
      x0: BASTION_X - 11.2,
      x1: BASTION_X + 11.2,
      z0: BASTION_Z - 13.2,
      z1: BASTION_Z + 13.2,
      top: g - 3 + 3.9,
    },
    // Tower parapets.
    ...BASTION_TOWERS.map((t) => ({
      x0: BASTION_X + t.dx - t.h,
      x1: BASTION_X + t.dx + t.h,
      z0: BASTION_Z + t.dz - t.h,
      z1: BASTION_Z + t.dz + t.h,
      top: g + 2 * t.cy,
    })),
  ];
}

// =========================================================================
// 3 · EAST CLIFF TRADER OUTPOST (pois.tsx §4: ox 88, oz 114)
//     pos [89.2, oy + 2.95, 114], half [4.4, 2.9, 3.8] → top oy + 5.85,
//     the cottage's eave level — the gable roof above is visual only.
// =========================================================================
function outpostRect(): DeckRect {
  // pos [89.2, oy + 2.95, 114] (ox 88 + the cottage's +1.2 offset), half
  // [4.4, 2.9, 3.8].
  const oy = terrainHeight(88, 114);
  return {
    x0: 89.2 - 4.4,
    x1: 89.2 + 4.4,
    z0: 114 - 3.8,
    z1: 114 + 3.8,
    top: oy + 2.95 + 2.9,
  };
}

// =========================================================================
// 4 · SAILOR'S TINKER COVE (pois.tsx §5)
//     Tavern (tx 46, tz 205): pos [46, ty + 4.3, 205], half [5.5, 4.3, 4.5]
//     → top ty + 8.6, ty = max(SEA_LEVEL + 0.85, terrainHeight(46, 205)).
//     Fisherman's Boathouse (fhx 34, fhz 200): pos [34, fhy + 2.0, 200],
//     half [3.3, 2.1, 2.9] → top fhy + 4.1 (eave level).
//     Beacon Tower (lx 62, lz 212): pos [62, ly + 8, 212], half [2.3, 8.6,
//     2.3] → top ly + 16.6 — the platform under the flickering blaze.
//     The two harbor piers are already lib/sky-islands.ts `PLANKS`
//     (top 3.15 = the pier collider top) — not duplicated here.
// =========================================================================
function tavernRect(): DeckRect {
  const ty = Math.max(SEA_LEVEL + 0.85, terrainHeight(46, 205));
  return { x0: 40.5, x1: 51.5, z0: 200.5, z1: 209.5, top: ty + 4.3 + 4.3 };
}

function boathouseRect(): DeckRect {
  const fhy = Math.max(SEA_LEVEL + 0.9, terrainHeight(34, 200));
  return { x0: 30.7, x1: 37.3, z0: 197.1, z1: 202.9, top: fhy + 2.0 + 2.1 };
}

function beaconRect(): DeckRect {
  const ly = Math.max(SEA_LEVEL + 0.5, terrainHeight(62, 212));
  return { x0: 59.7, x1: 64.3, z0: 209.7, z1: 214.3, top: ly + 8 + 8.6 };
}

// =========================================================================
// 5 · WATERWHEEL MILL (pois.tsx §6: az 148, ax = cx(148), archSpanR 14.5)
//     pos [millX, millY + 2.6, 152], half [3.5, 2.6, 3.9] → top millY + 5.2,
//     millX = cx(148) − 14.5 − 4.4, millY = max(SEA_LEVEL + 1.2,
//     terrainHeight(millX, 152)) (eave level; the wheel spins beside it).
// =========================================================================
function millRect(): DeckRect {
  const az = 148;
  const millX = cx(az) - 14.5 - 4.4;
  const millY = Math.max(SEA_LEVEL + 1.2, terrainHeight(millX, az + 4));
  return {
    x0: millX - 3.5,
    x1: millX + 3.5,
    z0: az + 4 - 3.9,
    z1: az + 4 + 3.9,
    top: millY + 2.6 + 2.6,
  };
}

/** Every walkable landmark top of Windcrag, as analytic rects: 49 entries —
 *  38 bridge planks, 2 abutments, the bastion courtyard + 3 tower tops,
 *  the outpost, tavern, boathouse, beacon platform and mill. Consumed only
 *  by `surfaceHeight` (never a collider source, unlike
 *  `WALKABLE_RECTS` — see lib/sky-islands.ts). Evaluated once at import —
 *  before any world jump can run (the only `setActiveIndex` writer fires
 *  from `commitWorldJump`, long after the client-only Scene mounts), so the
 *  baked `terrainHeight` samples are always Windcrag's. */
export const POI_RECTS: readonly DeckRect[] = [
  ...bridgeRects(),
  ...bastionRects(),
  outpostRect(),
  tavernRect(),
  boathouseRect(),
  beaconRect(),
  millRect(),
];
