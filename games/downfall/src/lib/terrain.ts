// Terrain of the endless Downfall archipelago (worlds design
// .opencode/design/downfall-worlds/ + the rev-2 Windcrag formula,
// .opencode/design/downfall-world/design.md §4.1/§2.2).
//
// The world no longer ends at Windcrag's shore. terrainHeight is a
// max-composition over an endless seeded island lattice:
//
//   terrainHeight(x, z) = max( seabed, originIsland, 3×3 lattice
//                              neighborhood islands )
//
//   - the ORIGIN island is world 0's authored Windcrag (the shipped
//     formula, byte-identical inside r < 279) or, on later worlds,
//     a seeded generic island so every world's home island differs;
//   - the LATTICE islands live on a 1220 m cell grid (jittered
//     centers, 190–270 m radii, ~28% empty cells, per-cell seeds)
//     with a guaranteed open-sea lane around the Cloud-Ring portal;
//   - everything falls off to SEA_FLOOR (−2.5 m): a wading-depth
//     seabed under the 2.4 m sea — landing between islands is a
//     splashdown, never a fail state.
//
// The chunk streamer (lib/chunks.ts) builds meshes and heightfield
// colliders from this function; analytic landing samples the exact
// piecewise-linear chords those builds create (terrainSurface +
// the SurfaceGrid registry below) — the collider/visual/landing
// agreement is load-bearing (the column-major j → x, i → z matrix
// convention is shared with Rapier's HeightfieldCollider).
//
// Per-world terrain character (peak heights, plateaus, crags,
// canyons, snowline) comes from the active world's params in
// lib/worlds.ts; faceColor reads the active world's palette.

import * as THREE from "three";

import { trackProfile } from "@/lib/track";
import {
  applyMainlandTunnelAprons,
  BOTTOM_PORTAL,
  SUMMIT,
} from "@/lib/tunnels";
import {
  getActiveIndex,
  resolveWorld,
  setActiveIndex,
  RING,
  type WorldPalette,
  type WorldTerrainParams,
} from "@/lib/worlds";

export const WORLD = {
  /** The authored mainland extent in metres (x and z). */
  size: 980,
  /** 3,000 m (3 km) spawn: step off the Summit Sanctum launch plank into
   *  the Grand Sun Chute! Every world jump respawns here. */
  spawnPos: SUMMIT.spawnPos,
} as const;

/** The endless seabed (metres). Wading depth under the 2.4 m sea —
 *  the "no fail state" rule extends to open water. */
export const SEA_FLOOR = -2.5;
/** The sea's surface (m) — the water planes (components/game/water.tsx),
 *  the shore-hugging props (components/game/pois.tsx), and the camera's
 *  splash floor (lib/camera.ts) all share the one level. Lives here
 *  beside SEA_FLOOR: the lib owns the world's vertical truths. */
export const SEA_LEVEL = 2.4;
/** The deep-water threshold (m) — the soft-reset line (downhill-tracks
 *  Task 7): a floor below this is a swim, not a wade, and the water
 *  reset re-arms the flight at the last trail checkpoint
 *  (lib/checkpoint.ts). Wading above it keeps the shipped shoreline
 *  behavior — contact.ts's SEA_LEVEL − 0.55 clamp stands. */
export const DEEP_WATER = SEA_LEVEL - 0.9;
/** Lattice cell pitch (m) — guarantees open sea between islands:
 *  min centre distance 562 m > origin 255 + island 270 + gap.
 *  Exported for the far-field prop scatter (lib/chunks.ts walks the
 *  cells around each tile). */
export const ISLAND_CELL = 1720;
/** The Cloud-Ring portal's sea lane (see lib/worlds.ts RING and
 *  components/game/portal.tsx) — lattice islands keep this disk open
 *  water in every world. */
const PORTAL_LANE = { x: RING.x, z: RING.z, clearance: 26 } as const;

/** Hermite smoothstep, clamped to [0, 1]. */
function smoothstep(x: number, lo: number, hi: number): number {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/** Crisp linear ramp in [0, 1] — produces sharp geometric cliff rims & toes
 *  (`low-poly-2.png`, `low-poly-3.png`) instead of rounded S-curve domes! */
function linearRamp(x: number, lo: number, hi: number): number {
  return Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
}

/** Deterministic 2D hash in [0, 1) — zero state, fast sin-free integer mix. */
function hash2(ix: number, iz: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise in [-1, 1]. */
function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  const v = a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  return v * 2 - 1;
}

// Precomputed 16-direction rotation LUT for zero-trig `chiseledRock` &
// 5-plane asymmetric polyhedral normal table for `polyhedralPeak`!
const COS16 = new Float64Array(16);
const SIN16 = new Float64Array(16);
for (let i = 0; i < 16; i++) {
  const a = (i * Math.PI * 2) / 16 + 0.19;
  COS16[i] = Math.cos(a);
  SIN16[i] = Math.sin(a);
}
const POLY5_ANGLES = [0.0, 1.19, 2.46, 3.79, 5.08];
const POLY5_INVR = [1.18, 0.94, 1.12, 0.91, 1.06];
const POLY5_X = POLY5_ANGLES.map((a, i) => Math.cos(a) * POLY5_INVR[i]);
const POLY5_Z = POLY5_ANGLES.map((a, i) => Math.sin(a) * POLY5_INVR[i]);

/** Piecewise-planar Voronoi rock-wedge field (`low-poly-3.png`):
 *  each jittered cell defines an asymmetric, rotated 4-face angular rock
 *  pyramid; taking the maximum over the 3x3 cell neighborhood produces
 *  100% C0-continuous interlocking flat rock slabs meeting along razor-sharp
 *  straight diagonal creases! Zero runtime trig calls via `COS16`/`SIN16`. */
function chiseledRock(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  let best = -1;
  for (let dz = -1; dz <= 1; dz++) {
    const cz = iz + dz;
    for (let dx = -1; dx <= 1; dx++) {
      const cxCell = ix + dx;
      const jx = cxCell + 0.22 + hash2(cxCell * 3 + 1, cz * 5 - 3) * 0.56;
      const jz = cz + 0.22 + hash2(cxCell * 7 - 5, cz * 3 + 7) * 0.56;
      const rx = x - jx;
      const rz = z - jz;

      const dir = ((Math.imul(cxCell, 73856093) ^ Math.imul(cz, 19349663)) >>> 0) & 15;
      const ca = COS16[dir];
      const sa = SIN16[dir];
      const ux = rx * ca + rz * sa;
      const uz = -rx * sa + rz * ca;

      const peakH = 0.72 + hash2(cxCell * 17 - 3, cz * 19 + 5) * 0.28;
      const ax = ux >= 0 ? ux * 0.86 : -ux * 1.08;
      const az = uz >= 0 ? uz * 1.04 : -uz * 0.84;
      const prism =
        peakH - ((ax > az ? ax : az) + 0.16 * (Math.abs(ux) + Math.abs(uz)));
      if (prism > best) best = prism;
    }
  }
  return best;
}

/** Concave-cirque polyhedral alpine horn (`low-poly-3.png`):
 *  Intersection of 5 asymmetric planes around `(px, pz)` sculpted with a
 *  hollow-ground Matterhorn profile (`(1 - maxPlane)^1.36`) so adjacent
 *  cirque faces pinch inward along razor-sharp arête ridges! */
function polyhedralPeak(
  x: number,
  z: number,
  px: number,
  pz: number,
  radius: number,
  height: number,
  _sides: number,
  phase: number,
  elongX = 1,
  elongZ = 1,
): number {
  const dx = (x - px) / elongX;
  const dz = (z - pz) / elongZ;
  if (Math.abs(dx) > radius * 1.15 || Math.abs(dz) > radius * 1.15) return 0;

  const dir = ((phase * 2.546479) | 0) & 15;
  const ca = COS16[dir];
  const sa = SIN16[dir];
  const rx = (dx * ca + dz * sa) / radius;
  const rz = (-dx * sa + dz * ca) / radius;

  let maxPlane = rx * POLY5_X[0] + rz * POLY5_Z[0];
  const p1 = rx * POLY5_X[1] + rz * POLY5_Z[1];
  if (p1 > maxPlane) maxPlane = p1;
  const p2 = rx * POLY5_X[2] + rz * POLY5_Z[2];
  if (p2 > maxPlane) maxPlane = p2;
  const p3 = rx * POLY5_X[3] + rz * POLY5_Z[3];
  if (p3 > maxPlane) maxPlane = p3;
  const p4 = rx * POLY5_X[4] + rz * POLY5_Z[4];
  if (p4 > maxPlane) maxPlane = p4;

  if (maxPlane >= 1) return 0;
  const t = 1 - maxPlane;
  return height * t * Math.sqrt(t);
}

/** Interlocking CSG union (`Math.max`) of steep, spiky flat-planed limestone
 *  pyramids, needle gendarmes, and canyon-wall spires along Windcrag's
 *  West & East Chasm Ranges (`low-poly-3.png`) — zero flat wedding-cake tops! */
function polyhedralWindcragMassif(x: number, z: number): number {
  let m = 0;
  if (x < -22) {
    // West Chasm Range: towering pointed spires & canyon-rim pyramidal crags
    m = Math.max(
      m,
      // Primary high alpine horns
      polyhedralPeak(x, z, -142, -108, 78, 184, 5, 0.35, 0.92, 1.12),
      polyhedralPeak(x, z, -154, -36, 74, 174, 5, 1.18, 0.88, 1.14),
      polyhedralPeak(x, z, -138, 34, 72, 188, 5, 2.05, 0.9, 1.1),
      polyhedralPeak(x, z, -146, 96, 66, 166, 5, 0.85, 0.9, 1.06),
      polyhedralPeak(x, z, -134, 158, 58, 138, 5, 1.65, 0.92, 1.04),
      // Inner canyon-rim spiky gendarmes (flanking the chasm & rope bridge!)
      polyhedralPeak(x, z, -88, -78, 46, 138, 5, 1.75),
      polyhedralPeak(x, z, -84, -14, 44, 132, 5, 2.65),
      polyhedralPeak(x, z, -92, 54, 42, 128, 5, 0.52),
      polyhedralPeak(x, z, -118, 134, 46, 126, 5, 2.25),
      // Outer sea-cliff pyramidal buttresses
      polyhedralPeak(x, z, -186, -68, 52, 124, 5, 0.95),
      polyhedralPeak(x, z, -188, 16, 54, 128, 5, 0.55),
      polyhedralPeak(x, z, -182, 82, 48, 114, 5, 1.95),
      polyhedralPeak(x, z, -118, -156, 56, 136, 5, 2.35),
    );
  }
  if (x > 22) {
    // East Chasm Range: towering pointed horns & canyon-rim pyramidal crags
    m = Math.max(
      m,
      // Primary high alpine horns
      polyhedralPeak(x, z, 144, -102, 80, 188, 5, 0.95, 0.92, 1.12),
      polyhedralPeak(x, z, 156, -28, 76, 178, 5, 1.85, 0.88, 1.14),
      polyhedralPeak(x, z, 142, 42, 74, 192, 5, 2.75, 0.9, 1.1),
      polyhedralPeak(x, z, 148, 106, 66, 162, 5, 0.45, 0.9, 1.06),
      polyhedralPeak(x, z, 132, 156, 52, 124, 5, 2.15, 0.92, 1.02),
      // Inner canyon-rim spiky gendarmes (flanking the chasm & trader outpost!)
      polyhedralPeak(x, z, 92, -70, 46, 140, 5, 2.15),
      polyhedralPeak(x, z, 88, -6, 44, 136, 5, 1.25),
      polyhedralPeak(x, z, 94, 58, 42, 130, 5, 0.38),
      polyhedralPeak(x, z, 122, 132, 44, 122, 5, 1.72),
      // Outer sea-cliff pyramidal buttresses
      polyhedralPeak(x, z, 188, -62, 52, 126, 5, 1.35),
      polyhedralPeak(x, z, 190, 12, 54, 130, 5, 1.55),
      polyhedralPeak(x, z, 184, 78, 48, 116, 5, 2.55),
      polyhedralPeak(x, z, 122, -150, 56, 140, 5, 0.65),
    );
  }
  return m;
}

/** Carves the circular Bottom Horizontal Portal Sanctuary Basin at `(0, 48)`:
 *  a flat stone plaza (`y = 4.6 m`) around the aperture, dropping cleanly
 *  into a `-24 m` abyss well inside `r < aperture` under `y = 3.4 m`! */
function applyBottomPortalBasin(x: number, z: number, h: number): number {
  const r = Math.hypot(x - BOTTOM_PORTAL.x, z - BOTTOM_PORTAL.z);
  if (r >= 52) return h;
  const plazaBlend = smoothstep(r, 25, 52);
  let out = 4.6 + (h - 4.6) * plazaBlend;
  if (r < BOTTOM_PORTAL.aperture + 0.6) {
    const pitT =
      1 - linearRamp(r, BOTTOM_PORTAL.aperture - 3.2, BOTTOM_PORTAL.aperture + 0.6);
    out += (-24 - out) * pitT;
  }
  return out;
}

/** Blend the authored downhill track bench into an island height
 *  (downhill-tracks plan Task 2). Inside the track corridor
 *  (lib/track.ts) the height eases toward the authored profile target
 *  with the profile's shoulder-eased force — the carved biking.png
 *  ribbon that the chunk meshes, Rapier heightfields and analytic
 *  landing all share, because they all sample terrainHeight. `land`
 *  (0..1) fades the bench out with the island's shore falloff so it
 *  never bridges open water. MUST run before applyMainlandTunnelAprons
 *  and applyBottomPortalBasin — the tunnel mouths and the portal plaza
 *  keep winning (composition order is load-bearing). trackProfile
 *  returns module scratch: target/force are read before any other
 *  track call. */
function applyTrackBench(x: number, z: number, h: number, land: number): number {
  const p = trackProfile(x, z);
  if (!p) return h;
  const force = p.force * land;
  if (force <= 0) return h;
  return h + (p.target - h) * force;
}

/** 2-octave FBM in [-1, 1] for botanical / soil / strata organic drift. */
function fbm2(x: number, z: number): number {
  return (
    valueNoise(x, z) * 0.67 +
    valueNoise(x * 2.07 + 31.4, z * 2.07 - 19.8) * 0.33
  );
}

/** The canyon spine: the S-curve centreline of the river (§4.1). */
export function cx(z: number): number {
  return 24 * Math.sin(z * 0.009);
}

/** Soft damping mask around authored landmark foundations so crag noise
 *  never tilts tower bases, tavern piers, or bridge pylons. Returns 0 at
 *  landmark centres and 1 outside their pad radius. */
function landmarkCragMask(x: number, z: number): number {
  let m = 1;
  // Bastion shelf (-86, 128), Trader Outpost (88, 114), Tinker Cove (46, 205),
  // the Cove ship-house's wall shelf (58.5, 195), Bridge West/East pylons
  // (±56, 88), Stone Arch/Mill (cx(148), 148).
  m = Math.min(m, smoothstep(Math.hypot(x + 86, z - 128), 12, 26));
  m = Math.min(m, smoothstep(Math.hypot(x - 88, z - 114), 10, 22));
  m = Math.min(m, smoothstep(Math.hypot(x - 46, z - 205), 16, 30));
  m = Math.min(m, smoothstep(Math.hypot(x - 58.5, z - 195), 10, 20));
  m = Math.min(m, smoothstep(Math.hypot(x + 56, z - 88), 7, 16));
  m = Math.min(m, smoothstep(Math.hypot(x - 56, z - 88), 7, 16));
  m = Math.min(m, smoothstep(Math.hypot(x - cx(148), z - 148), 10, 20));
  return m;
}

/** Compact upland benches supporting Windcrag's authored landmarks
 *  (Bastion, Trader Outpost, Rope Bridge abutments, Tinker Cove headland) —
 *  kept low (`~54–62 m`) and localized so spiky polyhedral mountain crags
 *  dominate the skyline instead of flat-topped horizontal wedding cakes! */
function uplandAt(x: number, z: number): number {
  const base = 15 * (1 - smoothstep(Math.hypot(x, z), 392, 438));
  // Localized green shelves around Bastion/Bridge-West and Outpost/Bridge-East
  const westBench =
    54 *
    Math.exp(-(((x + 78) / 46) ** 4)) *
    Math.exp(-(((z - 108) / 48) ** 4));
  const eastBench =
    58 *
    Math.exp(-(((x - 78) / 46) ** 4)) *
    Math.exp(-(((z - 102) / 46) ** 4));
  // Low coastal foothills along the outer meadow ring
  const foothill =
    22 *
    (1 - smoothstep(Math.abs(z - 20), 115, 165)) *
    (Math.exp(-(((x + 108) / 66) ** 2)) + Math.exp(-(((x - 110) / 66) ** 2)));
  // Outer coastal meadows and headlands — the extra land the fall
  // reveals, still dropping to the same authored canyon core.
  const outerMeadow =
    11 *
    smoothstep(Math.hypot(x, z), 210, 268) *
    (1 - smoothstep(Math.hypot(x, z), 400, 438));
  const westHeadland =
    28 * Math.exp(-(((x + 268) / 54) ** 2 + ((z + 36) / 70) ** 2));
  const eastHeadland =
    26 * Math.exp(-(((x - 274) / 58) ** 2 + ((z - 48) / 64) ** 2));
  const northDowns =
    18 * Math.exp(-(((x + 20) / 90) ** 2 + ((z + 292) / 52) ** 2));

  const head =
    40 * Math.exp(-(((x - 58) ** 2 + (z - 205) ** 2) / (2 * 22 ** 2)));
  const cove =
    40 *
    smoothstep(z, 140, 165) *
    Math.exp(-(((x - 35) ** 2 + (z - 205) ** 2) / (2 * 52 ** 2)));
  return (
    base +
    westBench +
    eastBench +
    foothill +
    outerMeadow +
    westHeadland +
    eastHeadland +
    northDowns +
    head -
    cove
  );
}

/** The authored Windcrag island (world 0's origin island, design §4.1
 *  — unchanged except the falloff now merges into the endless seabed
 *  at SEA_FLOOR instead of ending at an arbitrary −16). ASYMMETRIC in
 *  x/z: the S-curve canyon, cove bowl and river-mouth flare. */
function windcragHeight(x: number, z: number): number {
  // Natural rolling meadow undulation + subtle micro-bumps.
  const rolling =
    4.5 * Math.cos(x * 0.013) * Math.cos(z * 0.013) +
    2.5 * Math.cos(x * 0.031 + 1.7) * Math.cos(z * 0.027 + 0.9) +
    1.1 * fbm2(x * 0.035, z * 0.035);

  const d = x - cx(z);
  const edgeW =
    41 +
    4.5 * Math.sin(z * 0.008 - 1.05) +
    2.4 * Math.sin(z * 0.016 + 0.7);
  const edgeE =
    20 +
    9 * Math.sin(z * 0.006 + 1.95) -
    8 * Math.exp(-(((z - 205) / 14) ** 2)) +
    10 * smoothstep(z, 208, 226) +
    2.2 * Math.sin(z * 0.015 + 2.1);
  const edge = d >= 0 ? edgeE : edgeW;
  const dAbs = Math.abs(d);
  const bed = 1.05 + 0.65 * Math.sin(z * 0.021 + 0.6);
  const budget = uplandAt(x, z) - bed;

  // Clean single linear canyon wall rise to the emerald landmark benches —
  // NO multi-step horizontal wedding-cake layers!
  const wall = budget * linearRamp(dAbs, edge, edge + 16);
  let h = bed + wall + rolling * 0.45 * smoothstep(dAbs, edge, edge + 14);

  // Planar Voronoi cliff bevels on lower canyon walls (`low-poly-3.png`)
  const mask = landmarkCragMask(x, z);
  const cragGate =
    smoothstep(h, 10, 22) *
    linearRamp(dAbs, edge, edge + 8) *
    mask;
  if (cragGate > 0) {
    const td = trailDistance(x, z);
    const trailDamp = td < 6.5 ? smoothstep(td, 2.8, 6.5) : 1;
    const macroSlab = chiseledRock(x * 0.03 + 3.1, z * 0.03 - 5.7);
    h += (macroSlab - 0.34) * 8.5 * cragGate * trailDamp;
  }

  // Pure CSG union (`Math.max`) with interlocking concave-cirque Matterhorn
  // spires + 3-scale chiseled Voronoi stone cleavage facets (`28 m`, `12 m`,
  // `6.2 m`) so every crag face has rich, high-resolution chiseled stone
  // facets (`low-poly-3.png`) instead of giant blank triangles or wavy curves!
  const canyonClear = linearRamp(dAbs, edge + 2, edge + 15) * mask;
  if (canyonClear > 0) {
    const td = trailDistance(x, z);
    const trailClear = td < 5.5 ? linearRamp(td, 2.8, 5.5) : 1;
    const gate = canyonClear * trailClear;
    if (gate > 0) {
      let massif = polyhedralWindcragMassif(x, z);
      if (massif > 16) {
        const rockScale = smoothstep(massif, 16, 48);
        const c28 = chiseledRock(x * 0.036 + 5.3, z * 0.036 - 8.1) - 0.32;
        const c12 = chiseledRock(x * 0.082 - 13.7, z * 0.082 + 6.4) - 0.32;
        const c06 = chiseledRock(x * 0.158 + 21.1, z * 0.158 - 17.3) - 0.32;
        massif += (c28 * 14.5 + c12 * 6.8 + c06 * 2.9) * rockScale;
      }
      const blended = h + (massif - h) * gate;
      if (blended > h) h = blended;
    }
  }

  // Gently recessed flat mountain path shelf (`low-poly-3.png` trail cut).
  if (h > 8 && h < 118) {
    const td = trailDistance(x, z);
    if (td < 3.4) {
      const cut = 1 - smoothstep(td, 1.5, 3.4);
      h -= 0.36 * cut;
    }
  }

  // Coastal sea stacks & chiseled rocky shore outcrops near the outer island rim.
  const r = Math.hypot(x, z);
  const rimRock =
    smoothstep(r, 368, 402) *
    (1 - smoothstep(r, 424, 448)) *
    Math.max(0, chiseledRock(x * 0.042 + 4.2, z * 0.042 - 3.1) - 0.38) *
    20;
  h += rimRock;

  // Island falloff: a wider shore ring around the authored canyon
  // core, then the same drop into the endless seabed.
  const t = smoothstep(r, 418, 454);
  h += (SEA_FLOOR - h) * t;

  // The authored downhill track bench (downhill-tracks plan Task 2):
  // inside the track corridor the island eases toward the authored
  // descent. Runs BEFORE the tunnel aprons and portal basin (below)
  // so the plaza and the tunnel mouths keep winning; `1 - t` fades the
  // bench with the shore falloff so it never bridges open water (the
  // corridor sits well inside r 200, far from the falloff, but the
  // gate keeps the invariant exact).
  if (r < 200) h = applyTrackBench(x, z, h, 1 - t);

  // Carve smooth walk-in aprons for Mainland tunnels & the Bottom Portal Basin at `(0, 48)`!
  const apronH = applyMainlandTunnelAprons(x, z, h);
  h = apronH + (h - apronH) * (1 - mask);
  h = applyBottomPortalBasin(x, z, h);
  return h;
}

// ---------------------------------------------------------------------------
// The endless archipelago — seabed, the seeded island lattice, and the
// generic island generator (the origin island's shape on worlds > 0).
// ---------------------------------------------------------------------------

/** Gentle seabed undulation — faceted dunes under the water so the
 *  sea floor reads as composed terrain, not a flat plane. */
function seabedHeight(x: number, z: number): number {
  return SEA_FLOOR + fbm2(x * 0.012, z * 0.012) * 0.8;
}

/** A lattice island's deterministic placement + shape (per world —
 *  the cache is cleared on world swaps; entries are tiny and the
 *  player crosses a handful of cells per minute). Exported for the
 *  far-field prop scatter (lib/chunks.ts) — the streaming tier-2
 *  tiles dress every island they cover. */
export interface IslandParams {
  cx: number;
  cz: number;
  radius: number;
  seed: number;
}
const ISLAND_PARAMS = new Map<string, IslandParams>();

export function islandParams(i: number, j: number): IslandParams {
  const key = `${getActiveIndex()}:${i},${j}`;
  const cached = ISLAND_PARAMS.get(key);
  if (cached) return cached;
  // Jittered cell centre, ±48 m (keeps the guaranteed inter-island sea).
  const cx = (i + 0.5) * ISLAND_CELL + (hash2(i * 7 + 3, j * 5 - 11) - 0.5) * 96;
  const cz = (j + 0.5) * ISLAND_CELL + (hash2(i * 5 - 7, j * 7 + 3) - 0.5) * 96;
  let radius = 190 + hash2(i * 3 + 1, j * 3 - 1) * 80; // 190–270 m
  // ~28% of cells are open ocean — breathing room between islands.
  if (hash2(i * 11 + 5, j * 13 - 5) > 0.72) radius = 0;
  // The portal's sea lane stays open water in every world: islands
  // whose disk would brush the Cloud-Ring pull back clear of it.
  const lane = Math.hypot(cx - PORTAL_LANE.x, cz - PORTAL_LANE.z);
  if (lane < radius + PORTAL_LANE.clearance) {
    radius = lane - PORTAL_LANE.clearance >= 150 ? lane - PORTAL_LANE.clearance : 0;
  }
  const p: IslandParams = {
    cx,
    cz,
    radius,
    seed: Math.floor(hash2(i * 17 + 2, j * 19 - 2) * 32768),
  };
  ISLAND_PARAMS.set(key, p);
  return p;
}

/** One seeded generic island in LOCAL coordinates (metres from its
 *  centre) — the world's terrain params shape it: broad jungle
 *  plateaus (Canopyreach), jagged desert spires (Sunspire), alpine
 *  fjords (Frostfjord), a twilight caldera (Starfall). Returns below
 *  SEA_FLOOR outside the disk so the max-composition ignores it.
 *  Peaks stay ≤ ~148 m — under the 166 m+ sky-island decks. */
function genericIslandHeight(
  lx: number,
  lz: number,
  radius: number,
  seed: number,
  p: WorldTerrainParams,
): number {
  const r = Math.hypot(lx, lz);
  const q = r / radius;
  if (q >= 1) return SEA_FLOOR - 1;
  // Seeded noise offsets — big translations so islands never rhyme.
  const ox = seed * 13.73 + 31.4;
  const oz = seed * 7.31 - 17.9;

  // 1) Crisp emerald coastal meadow platform (`low-poly-2.png`) around the
  //    outer island ring (`h ≈ 10..24 m`) so steep limestone pyramids erupt
  //    cleanly out of vibrant flat turf shelves instead of shallow cones!
  const coastalShelf =
    (15 + 9 * p.plateau) *
    (1 - linearRamp(q, 0.66, 0.86)) +
    1.8 * valueNoise((lx + ox) * 0.018, (lz + oz) * 0.018) * (1 - q);

  // 2) Monumental CSG cluster (`Math.max`) of 7 interlocking flat-planed
  //    polyhedral limestone spires & jagged flank gendarmes (`low-poly-3.png`)!
  const ph = (seed % 37) * 0.41;
  const peakH = p.peak * (1.08 + 0.16 * p.summit);
  let massif = polyhedralPeak(
    lx,
    lz,
    Math.cos(ph) * radius * 0.08,
    Math.sin(ph) * radius * 0.08,
    radius * 0.45,
    peakH,
    5,
    ph,
    0.92,
    1.12,
  );
  // Twin tall asymmetric sibling horns
  const a1 = ph + 2.15;
  const a2 = ph - 1.95;
  massif = Math.max(
    massif,
    polyhedralPeak(
      lx,
      lz,
      Math.cos(a1) * radius * 0.25,
      Math.sin(a1) * radius * 0.25,
      radius * 0.38,
      peakH * 0.84,
      5,
      ph + 1.1,
      1.08,
      0.94,
    ),
    polyhedralPeak(
      lx,
      lz,
      Math.cos(a2) * radius * 0.28,
      Math.sin(a2) * radius * 0.28,
      radius * 0.35,
      peakH * 0.76,
      6,
      ph + 2.4,
      0.94,
      1.08,
    ),
  );
  // Four sharp peripheral crag buttresses / pyramidal cliff teeth
  for (let b = 0; b < 4; b++) {
    const ba = ph + 0.72 + b * 1.57 + Math.sin(seed + b * 3.1) * 0.28;
    const bd = radius * (0.38 + (b % 2) * 0.07);
    massif = Math.max(
      massif,
      polyhedralPeak(
        lx,
        lz,
        Math.cos(ba) * bd,
        Math.sin(ba) * bd,
        radius * 0.25,
        peakH * (0.48 + (b % 3) * 0.08),
        5,
        ph + b * 1.3,
      ),
    );
  }

  // 3) Carve 3-scale chiseled Voronoi rock cleavage planes (`low-poly-3.png`)
  //    into every island massif so distant & mid-range islands showcase complex
  //    chiseled crag architecture rather than plain geometric cones!
  if (massif > 14) {
    const rockScale = smoothstep(massif, 14, 42) * p.ridge;
    const c26 = chiseledRock((lx + ox) * 0.038, (lz + oz) * 0.038) - 0.32;
    const c12 = chiseledRock((lx - ox) * 0.084, (lz + oz) * 0.084) - 0.32;
    const c06 = chiseledRock((lx + ox) * 0.155, (lz - oz) * 0.155) - 0.32;
    massif += (c26 * 15.0 + c12 * 7.2 + c06 * 3.0) * rockScale;
  }

  // 4) Crisp linear-beveled river canyon slicing between the chiseled spires
  const riverA = radius * 0.18;
  const riverF = 3.2 / radius;
  const rx =
    riverA * Math.sin(lz * riverF + ox * 0.7) +
    riverA * 0.3 * Math.sin(lz * riverF * 2.4 + oz * 0.9);
  const d = Math.abs(lx - rx);
  const w = 11 + radius * 0.028;
  const canyonWall = linearRamp(d, w, w + 16 * Math.min(1.2, p.canyon));

  let h = Math.max(coastalShelf, massif * canyonWall);
  const carve = (1 - linearRamp(d, w * 0.85, w * 1.35)) * smoothstep(q, 0, 0.08);
  if (carve > 0) h -= (h - 1.2) * carve * Math.min(1, p.canyon);

  // Shore falloff: crisp drop to the seabed
  const t = linearRamp(q, 0.84, 0.99);
  h += (SEA_FLOOR - h) * t;
  return h;
}

/** The origin island for worlds > 0 — a generic island centred on the
 *  world's own seed, near enough to the spawn column that the Sanctum
 *  launch plank (y 344) stands over its landmass. Exported for the
 *  far-field prop scatter (lib/chunks.ts). */
let ORIGIN: IslandParams | null = null;
export function originIslandParams(): IslandParams {
  const index = getActiveIndex();
  if (ORIGIN && ORIGIN.seed === index) return ORIGIN;
  const world = resolveWorld(index);
  // Centre within ±24 m of the origin (land under the spawn column)
  // and radius ≤ 255 (clear of the 309 m portal lane by ≥ 30 m sea).
  const cx = (hash2(world.seed, 1) - 0.5) * 48;
  const cz = (hash2(world.seed, 2) - 0.5) * 48;
  const radius = 390 + hash2(world.seed, 3) * 40;
  ORIGIN = { cx, cz, radius, seed: index };
  return ORIGIN;
}

/** Deterministic terrain height in metres for a world-space (x, z)
 *  point — the max-composition over the seabed, the origin island,
 *  and the 3×3 lattice neighbourhood (see the header). */
export function terrainHeight(x: number, z: number): number {
  let h = seabedHeight(x, z);

  // Origin mainland: 3 km Colossal Mountain with Guided Chutes, 5 Tunnels,
  // and the Bottom Portal Basin on EVERY world in the cycle!
  if (getActiveIndex() === 0) {
    const w = windcragHeight(x, z);
    if (w > h) h = w;
  } else {
    const world = resolveWorld(getActiveIndex());
    const o = originIslandParams();
    const d = Math.hypot(x - o.cx, z - o.cz);
    if (d < o.radius) {
      const g = genericIslandHeight(
        x - o.cx,
        z - o.cz,
        o.radius,
        o.seed,
        world.terrain,
      );
      if (g > h) h = g;
    }
    // The same authored downhill bench on every world's origin island
    // (downhill-tracks plan Task 2) — the route is world-invariant
    // authored geometry. Shore-gated exactly like the island's own
    // falloff so the causeway never bridges open water, and before the
    // aprons/basin so those keep winning.
    const shore = linearRamp(d / o.radius, 0.84, 0.99);
    if (shore < 1) h = applyTrackBench(x, z, h, 1 - shore);
    h = applyMainlandTunnelAprons(x, z, h);
    h = applyBottomPortalBasin(x, z, h);
  }

  // Lattice neighbourhood (the origin cell is the origin island).
  const ci = Math.floor(x / ISLAND_CELL);
  const cj = Math.floor(z / ISLAND_CELL);
  for (let j = cj - 1; j <= cj + 1; j++) {
    for (let i = ci - 1; i <= ci + 1; i++) {
      if (i === 0 && j === 0) continue;
      const p = islandParams(i, j);
      if (p.radius === 0) continue;
      const d = Math.hypot(x - p.cx, z - p.cz);
      if (d >= p.radius) continue;
      const g = genericIslandHeight(
        x - p.cx,
        z - p.cz,
        p.radius,
        p.seed,
        resolveWorld(getActiveIndex()).terrain,
      );
      if (g > h) h = g;
    }
  }
  return h;
}

// ---------------------------------------------------------------------------
// The chord surface registry — exact agreement between the rendered
// chunk meshes, the Rapier HeightfieldColliders, and analytic landing.
// Every full-detail chunk build registers its (n+1)² sample grid;
// terrainSurface interpolates the containing grid's piecewise-linear
// chords (the smooth terrainHeight curve diverges from the chords by
// up to ~26 m on sheer terraces — landing on the curve would mount
// the character inside the mountain). Outside registered grids the
// smooth curve is the best available answer (you can only land where
// a chunk exists, so this fallback never serves a real landing).
// ---------------------------------------------------------------------------

export interface SurfaceGrid {
  /** West edge of the grid (min x). */
  x0: number;
  /** North edge of the grid (min z). */
  z0: number;
  /** Cell size in metres. */
  cell: number;
  /** Nodes per axis (segments + 1). */
  n: number;
  /** Column-major heights: [j * n + i] — j → x, i → z. Load-bearing
   *  convention, shared with Rapier's HeightfieldCollider builds. */
  heights: Float64Array;
}

const SURFACE = new Map<string, SurfaceGrid>();

export function registerSurface(key: string, grid: SurfaceGrid): void {
  SURFACE.set(key, grid);
}

export function unregisterSurface(key: string): void {
  SURFACE.delete(key);
}

/** Exact piecewise-linear chord surface height matching the visible
 *  terrain chunks and Rapier HeightfieldColliders. */
export function terrainSurface(x: number, z: number): number {
  for (const g of SURFACE.values()) {
    if (
      x < g.x0 ||
      z < g.z0 ||
      x > g.x0 + g.cell * (g.n - 1) ||
      z > g.z0 + g.cell * (g.n - 1)
    ) {
      continue;
    }
    const ix = Math.min(g.n - 2, Math.max(0, Math.floor((x - g.x0) / g.cell)));
    const iz = Math.min(g.n - 2, Math.max(0, Math.floor((z - g.z0) / g.cell)));
    const u = (x - g.x0) / g.cell - ix;
    const v = (z - g.z0) / g.cell - iz;
    const hSW = g.heights[ix * g.n + iz];
    const hNW = g.heights[ix * g.n + iz + 1];
    const hNE = g.heights[(ix + 1) * g.n + iz + 1];
    const hSE = g.heights[(ix + 1) * g.n + iz];
    if (v <= 1 - u) {
      return hSW * (1 - u - v) + hNW * v + hSE * u;
    }
    return hNW * (1 - u) + hNE * (u + v - 1) + hSE * (1 - v);
  }
  return terrainHeight(x, z);
}

// Rich palette tones converted once from sRGB to linear working space.
// `C` starts at the ACTIVE world's values (world 0 = Firstlight, the
// rose dawn) and `setActiveWorld` re-fills every entry on a world
// swap, before the next world's chunks build — faceColor itself stays
// allocation-free (it mutates the same scratch color every call).
type TerrainTone = keyof WorldPalette["terrain"];
const C = Object.fromEntries(
  (Object.keys(resolveWorld(0).palette.terrain) as TerrainTone[]).map(
    (key) => [key, new THREE.Color(resolveWorld(0).palette.terrain[key])],
  ),
) as Record<TerrainTone, THREE.Color>;

/** faceColor's snowline band — from the active world's terrain
 *  params (PAINTED DAY §4 "hour-appropriate caps": 4500 = never,
 *  the four daylight hours; Moonwake's 60 paints pale moon caps on
 *  its tallest needles — luminance 0.88, so the bloom pass makes
 *  them glow). */
let SNOWLINE = resolveWorld(0).terrain.snowLine;

/** Switch the terrain math's active world (world jump / boot). Sets
 *  the worlds module state (single writer), re-fills the face palette
 *  + snowline, and drops the world-seeded island caches (placement
 *  and shape params are seeded per world). Idempotent — strict-mode
 *  double effects and a scene re-subscribe just re-write the same
 *  values. */
export function setActiveWorld(index: number): void {
  setActiveIndex(index);
  ISLAND_PARAMS.clear();
  ORIGIN = null;
  const world = resolveWorld(index);
  for (const key of Object.keys(C) as TerrainTone[]) {
    C[key].set(world.palette.terrain[key]);
  }
  SNOWLINE = world.terrain.snowLine;
}

const scratchColor = new THREE.Color();
const scratchVegColor = new THREE.Color();
const scratchRockColor = new THREE.Color();

/** West cliff switchback trail from Chasm Bridge west pylon past the
 *  Cliffside Bastion down toward the river valley. */
export const TRAIL: ReadonlyArray<readonly [number, number]> = [
  [-56, 88],
  [-70, 100],
  [-86, 128],
  [-98, 148],
  [-95, 168],
  [-70, 182],
  [-40, 196],
];

/** East cliff switchback trail from Chasm Bridge east pylon past the
 *  Trader Outpost down into Sailor's Tinker Cove (§4.3). */
export const EAST_TRAIL: ReadonlyArray<readonly [number, number]> = [
  [56, 88],
  [74, 98],
  [88, 114],
  [96, 138],
  [84, 164],
  [66, 186],
  [50, 202],
];

export const ALL_TRAILS: ReadonlyArray<
  ReadonlyArray<readonly [number, number]>
> = [TRAIL, EAST_TRAIL];

/** Horizontal distance in metres from (x, z) to either cliff trail spline. */
export function trailDistance(x: number, z: number): number {
  let best = Infinity;
  for (const spline of ALL_TRAILS) {
    for (let s = 0; s < spline.length - 1; s++) {
      const [ax, az] = spline[s];
      const [bx, bz] = spline[s + 1];
      const dx = bx - ax;
      const dz = bz - az;
      const u = Math.min(
        1,
        Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
      );
      best = Math.min(best, Math.hypot(ax + u * dx - x, az + u * dz - z));
    }
  }
  return best;
}

/** The ribbon's cut-rim width, as a fraction of the authored band
 *  half-width w (downhill-tracks plan Task 3): solid C.trail inside a
 *  band, easing to full C.trailEdge across this rim past the band
 *  edge, then the branch cuts to terrain — the biking.png cut edge.
 *  0.65·w ≈ 2.6–3.6 m at the authored w = 4–5.5 — ~30% of one band's
 *  width. */
const TRACK_RIM = 0.65;

/** Look-pass item 13 · painted occlusion — the gouache shadow that
 *  pools in the landform's hollows, painted ON the surfaces instead
 *  of sampled in screen space (no SSAO pass, no contact shadows: the
 *  facet is the brushstroke). Two notes, both multiplies so they ride
 *  every biome's own hue: the valley floor's low band thins toward
 *  deep tone (the meadow's hollows, the wet shore), and a cliff's
 *  foot darkens where the wall meets the ground it stands on. Shared
 *  with the prop scatter (lib/chunks.ts) so ground-contact props —
 *  boulders, shore shards, crags — sit into the same pooled shadow
 *  as the terrain under them. Allocation-free (arithmetic only);
 *  tree crowns stay out of it — a whole-crown tint would read as a
 *  tree in shadow, not contact. */
export function paintedOcclusion(h: number, ny = 1): number {
  // The valley's pooled wash: full at the riverbed band, gone by the
  // first shelves (h in metres — the faceColor ladder's own scale).
  const hollow = 1 - smoothstep(h, 2.2, 11);
  // The cliff foot: steep faces (low macro normal-y) near the
  // meadow darken at their base, easing out up the wall.
  const wallBase =
    (1 - smoothstep(h, 12, 120)) * (1 - smoothstep(ny, 0.5, 0.68));
  return 1 - 0.12 * hollow - 0.14 * wallBase;
}

/** Per-face colour rule (PAINTED DAY §4): the threshold ladder over
 *  elevation and slope `normalY` (riverbed → wet sand → sand →
 *  meadow, patch-driven meadowSun/Lush blend), the three-stop cliff
 *  strata (base elevation band, then the shadow/shelf rule), the
 *  diagonal-invariant biome boundary by `macroNY`, and the snowline
 *  frost band — every tone from the active world's palette (`C`),
 *  re-filled by setActiveWorld on a world swap. */
export function faceColor(
  x: number,
  h: number,
  z: number,
  normalY: number,
  trailDist: number,
  macroNY = normalY,
): [number, number, number] {
  const patch = fbm2(x * 0.032, z * 0.032); // [-1, 1]

  // Trail ribbon (downhill-tracks plan Task 3): one paint system, two
  // distance sources — the legacy cliff trails (TRAIL/EAST_TRAIL,
  // fixed 1.4→3.1 m stops, unchanged) and the downhill track
  // (width-aware stops from trackProfile's authored half-width). Each
  // source normalizes to an edge-ness trailT — 0 = solid path
  // interior, 1 = this source is not painting — and the nearer one
  // wins (min of the two). Flat-ish faces only (normalY >= 0.58):
  // steep tier lips fall through to the rock strata — light path,
  // chiseled cliff, dark cut rim (the biking.png read).
  let trailT = 1;
  if (normalY >= 0.58) {
    trailT = smoothstep(trailDist, 1.4, 3.1); // legacy trails: unchanged
    const tp = trackProfile(x, z); // O(1), global-bounds rejected
    if (tp) {
      const edgeDist = tp.edgeDist; // module scratch — copy out before use
      const overshoot = tp.overshoot;
      const halfW = tp.w;
      // trackDistance's own formula (lib/track.ts): the paint distance
      // also grows past the route's ends, so the corridor's tongue
      // eases into meadow instead of ending in a painted cliff.
      const trackD = Math.hypot(edgeDist, overshoot);
      trailT = Math.min(trailT, smoothstep(trackD, 0, TRACK_RIM * halfW));
    }
  }

  if (trailT < 1) {
    scratchColor.lerpColors(C.trail, C.trailEdge, trailT);
  } else if (h < 2.2) {
    scratchColor.copy(C.riverBed);
  } else if (h < 3.6 && normalY < 0.72) {
    scratchColor.lerpColors(C.riverBed, C.wetSand, smoothstep(h, 1.6, 3.6));
  } else {
    // 1) Vibrant emerald pasture / shoreline ground color (`low-poly-2.png`)
    //    — zero muddy olive-brown gradient where grass meets limestone cliffs!
    const groundCol = scratchVegColor;
    if (h < 3.1) {
      groundCol.lerpColors(C.wetSand, C.sand, smoothstep(h, 2.2, 3.1));
    } else if (h < 4.8) {
      groundCol.lerpColors(C.sand, C.meadow, smoothstep(h, 3.8, 4.8));
    } else if (patch >= 0) {
      groundCol.lerpColors(C.meadow, C.meadowSun, patch * 0.42);
    } else {
      groundCol.lerpColors(C.meadow, C.meadowLush, -patch * 0.38);
    }

    // 2) Three-stop rock strata (PAINTED DAY §4 — the gouache depth:
    //    cliffs get a shadow side and a lit shelf, no texture, no
    //    shader). Base: cliffSlate → cliffHigh by elevation (the
    //    existing band — each world's own stone family grading pale
    //    up the column); then two lerps on inputs already in hand
    //    (macroNY + h): steep faces drop into cliffDeep, high
    //    shallow ledges warm into cliffWarm.
    const rockCol = scratchRockColor;
    const elevRock = smoothstep(h, 22, 1850);
    rockCol.lerpColors(C.cliffSlate, C.cliffHigh, elevRock * 0.94);
    rockCol.lerp(C.cliffDeep, (1 - smoothstep(macroNY, 0.45, 0.62)) * 0.35);
    rockCol.lerp(
      C.cliffWarm,
      smoothstep(macroNY, 0.8, 0.92) * smoothstep(h, 40, 90) * 0.22,
    );

    // 3) Clean diagonal-invariant biome boundary: uses `macroNY` computed
    //    directly from the pre-sampled chunk height grid (zero extra
    //    `terrainHeight` calls and 100% independent of quad diagonal flip!)
    const rockT = Math.max(
      1 - smoothstep(macroNY, 0.72, 0.79),
      smoothstep(h, 95, 118),
    );
    scratchColor.lerpColors(groundCol, rockCol, rockT);

    // 4) Crisp glacial snow shelves on the upper stratospheric peaks (> SNOWLINE)
    if (h > SNOWLINE) {
      const frost =
        smoothstep(h, SNOWLINE, SNOWLINE + 280) *
        smoothstep(normalY, 0.28, 0.56);
      scratchColor.lerp(C.snow, frost);
    }
  }

  // 5) Painted occlusion (look-pass item 13): the landform's pooled
  //    shadow — the valley's low band and the cliff foot thin toward
  //    deep tone (paintedOcclusion, the same factor the
  //    ground-contact props sit into, so boulder and meadow share one
  //    shadow note).
  const occl = paintedOcclusion(h, macroNY);
  scratchColor.r *= occl;
  scratchColor.g *= occl;
  scratchColor.b *= occl;

  // 6) Brushwork (look-pass item 15): the hand's hue lean — a broad
  //    warm/cool wash riding the same field that paints the meadow
  //    patches, plus a quick high-frequency dab, each nipping red
  //    against blue so no two neighbouring faces share a tone (the
  //    gouache underpainting showing through every band — meadow,
  //    sand, stone and snow alike). The authored trail's solid
  //    interior stays calm; the dabs gather at its cut rim like
  //    paint pushed to the edge.
  const dab = fbm2(x * 0.21, z * 0.21);
  const warm = (patch * 0.03 + dab * 0.045) * (0.35 + 0.65 * trailT);
  scratchColor.r *= 1 + warm;
  scratchColor.b *= 1 - warm;

  return [
    Math.max(0, scratchColor.r),
    Math.max(0, scratchColor.g),
    Math.max(0, scratchColor.b),
  ];
}
