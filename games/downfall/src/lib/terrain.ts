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

import {
  getActiveIndex,
  resolveWorld,
  setActiveIndex,
  RING,
  type WorldPalette,
  type WorldTerrainParams,
} from "@/lib/worlds";

export const WORLD = {
  /** The authored Windcrag island's extent in metres (x and z).
   *  The chunk streamer has no bound; this is the world-0 scatter
   *  bound (lib/props.ts) and the spawn column's home. */
  size: 640,
  /** Rev-2 spawn: freefall off the Sanctum launch plank. Every world
   *  spawns here — the Cloud-Ring jump respawns at the same column. */
  spawnPos: [0, 342, -10] as const,
} as const;

/** The endless seabed (metres). Wading depth under the 2.4 m sea —
 *  the "no fail state" rule extends to open water. */
export const SEA_FLOOR = -2.5;
/** Lattice cell pitch (m) — guarantees open sea between islands:
 *  min centre distance 562 m > origin 255 + island 270 + gap. */
const ISLAND_CELL = 1220;
/** The Cloud-Ring portal's sea lane (see lib/worlds.ts RING and
 *  components/game/portal.tsx) — lattice islands keep this disk open
 *  water in every world. */
const PORTAL_LANE = { x: RING.x, z: RING.z, clearance: 26 } as const;

/** Hermite smoothstep, clamped to [0, 1]. */
function smoothstep(x: number, lo: number, hi: number): number {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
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

/** Ridged multifractal 2D noise in [0, 1] — carves sharp rock ribs & crags. */
function ridgedNoise(x: number, z: number): number {
  const r1 = 1 - Math.abs(valueNoise(x, z));
  const r2 = 1 - Math.abs(valueNoise(x * 2.13 + 17.3, z * 2.13 - 9.1));
  const r3 = 1 - Math.abs(valueNoise(x * 4.37 - 5.7, z * 4.37 + 23.4));
  return r1 * r1 * 0.58 + r2 * r2 * 0.29 + r3 * 0.13;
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
  // Bridge West/East pylons (±56, 88), Stone Arch/Mill (cx(148), 148).
  m = Math.min(m, smoothstep(Math.hypot(x + 86, z - 128), 12, 26));
  m = Math.min(m, smoothstep(Math.hypot(x - 88, z - 114), 10, 22));
  m = Math.min(m, smoothstep(Math.hypot(x - 46, z - 205), 16, 30));
  m = Math.min(m, smoothstep(Math.hypot(x + 56, z - 88), 7, 16));
  m = Math.min(m, smoothstep(Math.hypot(x - 56, z - 88), 7, 16));
  m = Math.min(m, smoothstep(Math.hypot(x - cx(148), z - 148), 10, 20));
  return m;
}

/** Upland silhouette (meadow base + twin canyon ridges + northern headwall
 *  spurs + cove headland − the z-gated lagoon bowl). */
function uplandAt(x: number, z: number): number {
  const base = 12 * (1 - smoothstep(Math.hypot(x, z), 235, 258));

  const envW = 1 - smoothstep(Math.abs(z - 46), 78, 108);
  const envE = 1 - smoothstep(Math.abs(z - 38), 68, 102);
  const west = 126 * envW * Math.exp(-(((x + 118) / 74) ** 4));
  const east = 143 * envE * Math.exp(-(((x - 122) / 75) ** 4));

  // Secondary flanking alpine crags in the northern highland (-180 < z < -30)
  // so looking north/east/west frames dramatic mountain silhouettes.
  const northW =
    68 *
    Math.exp(-(((x + 105) ** 2 + (z + 115) ** 2) / (2 * 52 ** 2)));
  const northE =
    76 *
    Math.exp(-(((x - 112) ** 2 + (z + 105) ** 2) / (2 * 54 ** 2)));

  const head =
    42 * Math.exp(-(((x - 58) ** 2 + (z - 205) ** 2) / (2 * 22 ** 2)));
  const cove =
    40 *
    smoothstep(z, 140, 165) *
    Math.exp(-(((x - 35) ** 2 + (z - 205) ** 2) / (2 * 52 ** 2)));
  return base + west + east + northW + northE + head - cove;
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
    4 * Math.sin(z * 0.008 - 1.05) +
    2.2 * valueNoise(x * 0.02, z * 0.035);
  const edgeE =
    20 +
    9 * Math.sin(z * 0.006 + 1.95) -
    8 * Math.exp(-(((z - 205) / 14) ** 2)) +
    10 * smoothstep(z, 208, 226) +
    2.0 * valueNoise(x * 0.02 + 9.4, z * 0.035);
  const edge = d >= 0 ? edgeE : edgeW;
  const sgn = d >= 0 ? 1 : -1;
  const dAbs = Math.abs(d);
  const bed = 1.05 + 0.65 * Math.sin(z * 0.021 + 0.6);
  const budget = uplandAt(x, z) - bed;

  const probe = uplandAt(cx(z) + sgn * (edge + 65), z) - bed;

  // Terraced canyon walls: sheer rises to shelves at 38 / 76 / 114 m.
  let wall = 0;
  let stackTop = 0;
  let off = 0;
  for (const level of [38, 76, 114]) {
    const g = smoothstep(probe - (level - bed), 4, 14);
    if (g <= 0) break;
    const rise = level - bed - stackTop;
    stackTop += rise * g;
    wall += rise * g * smoothstep(dAbs, edge + off, edge + off + 10);
    off += 18;
  }
  wall += (budget - stackTop) * smoothstep(dAbs, edge + off, edge + off + 11);

  let h = bed + wall + rolling * smoothstep(dAbs, edge, edge + 11);

  // Stepped terraces: quantize 32% towards 38 m benches above 14 m.
  const ramp = smoothstep(h, 14, 30);
  if (ramp > 0) {
    const q = Math.round(h / 38) * 38;
    h += (q - h) * 0.32 * ramp;
  }

  // Craggy rock buttresses on cliff zones + sharp alpine summit ridges
  // (masked out of riverbed, beaches, and landmark foundations).
  const cragGate =
    smoothstep(h, 14, 28) *
    smoothstep(dAbs, edge - 2, edge + 6) *
    landmarkCragMask(x, z);
  if (cragGate > 0) {
    const ridge = ridgedNoise(x * 0.045, z * 0.045);
    const fineRib = ridgedNoise(x * 0.115 + 8.7, z * 0.115 - 6.3);
    // Vertical cliff-spur ribs + fine rock flutings + jagged alpine peaks.
    const spur = (ridge - 0.42) * 5.6 + (fineRib - 0.48) * 2.35;
    const alpinePeak =
      smoothstep(h, 104, 134) * (ridge * 9.8 + fineRib * 3.2);
    h += (spur + alpinePeak) * cragGate;
  }

  // Coastal sea stacks & rocky shore outcrops near the outer island rim.
  const r = Math.hypot(x, z);
  const rimRock =
    smoothstep(r, 215, 245) *
    (1 - smoothstep(r, 255, 272)) *
    Math.max(0, ridgedNoise(x * 0.06 + 4.2, z * 0.06 - 3.1) - 0.52) *
    16;
  h += rimRock;

  // Island falloff (§4.1.3): drops cleanly beneath the endless
  // turquoise sea — merging into the archipelago's shared seabed.
  const t = smoothstep(r, 257, 279);
  h += (SEA_FLOOR - h) * t;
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
 *  player crosses a handful of cells per minute). */
interface IslandParams {
  cx: number;
  cz: number;
  radius: number;
  seed: number;
}
const ISLAND_PARAMS = new Map<string, IslandParams>();

function islandParams(i: number, j: number): IslandParams {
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

  // Massif dome + central summit spike (0.74 + ≤0.29 of the peak).
  let h = p.peak * 0.74 * (1 - smoothstep(q, 0.14, 0.8));
  h += p.peak * 0.26 * p.summit * Math.exp(-((r / (radius * 0.16)) ** 2));
  // Organic rolling drift — meadow undulation, seeded per island.
  h +=
    3 * valueNoise((lx + ox) * 0.016, (lz + oz) * 0.016) +
    1.4 * valueNoise((lx + ox) * 0.045, (lz + oz) * 0.045);

  // Plateau terraces: quantize toward benches (Windcrag's §4.1 trick,
  // scaled by the world's plateau factor — deserts barely, jungles a
  // lot). Below 6 m the shore bands stay smooth.
  const bench = Math.max(24, p.peak * 0.3);
  const quant = Math.round(h / bench) * bench;
  h += (quant - h) * p.plateau * smoothstep(h, 6, 24);

  // Rim crags on the outer slopes — ridged rock ribs above the
  // terraces, fading before the shore band.
  const rim = smoothstep(q, 0.35, 0.6) * (1 - smoothstep(q, 0.75, 0.95));
  if (rim > 0) {
    h +=
      (ridgedNoise((lx + ox) * 0.02, (lz + oz) * 0.02) - 0.42) *
      p.ridge *
      26 *
      rim;
  }

  // Canyon carve: a seeded meandering river slices the massif down to
  // its bed and exits through the shore — the island's S-canyon, so
  // every island has a glide line to read from altitude.
  const riverA = radius * 0.2;
  const riverF = 3.2 / radius;
  const rx =
    riverA * Math.sin(lz * riverF + ox * 0.7) +
    riverA * 0.35 * Math.sin(lz * riverF * 2.4 + oz * 0.9);
  const d = Math.abs(lx - rx);
  const w = 11 + radius * 0.03;
  const carve = (1 - smoothstep(d, w, w * 1.9)) * smoothstep(q, 0, 0.1);
  if (carve > 0) h -= (h - 1.2) * carve * Math.min(1, p.canyon);

  // Shore falloff: the outer 18% of the disk sinks to the seabed.
  const t = smoothstep(q, 0.82, 1);
  h += (SEA_FLOOR - h) * t;
  return h;
}

/** The origin island for worlds > 0 — a generic island centred on the
 *  world's own seed, near enough to the spawn column that the Sanctum
 *  launch plank (y 344) stands over its landmass. */
let ORIGIN: IslandParams | null = null;
function originIslandParams(): IslandParams {
  const index = getActiveIndex();
  if (ORIGIN && ORIGIN.seed === index) return ORIGIN;
  const world = resolveWorld(index);
  // Centre within ±24 m of the origin (land under the spawn column)
  // and radius ≤ 255 (clear of the 309 m portal lane by ≥ 30 m sea).
  const cx = (hash2(world.seed, 1) - 0.5) * 48;
  const cz = (hash2(world.seed, 2) - 0.5) * 48;
  const radius = 225 + hash2(world.seed, 3) * 30;
  ORIGIN = { cx, cz, radius, seed: index };
  return ORIGIN;
}

/** Deterministic terrain height in metres for a world-space (x, z)
 *  point — the max-composition over the seabed, the origin island,
 *  and the 3×3 lattice neighbourhood (see the header). */
export function terrainHeight(x: number, z: number): number {
  let h = seabedHeight(x, z);

  // Origin island: authored Windcrag on world 0, generic on later
  // worlds (fresh every cycle — the seed rides the world index).
  if (getActiveIndex() === 0) {
    const w = windcragHeight(x, z);
    if (w > h) h = w;
  } else {
    const o = originIslandParams();
    const d = Math.hypot(x - o.cx, z - o.cz);
    if (d < o.radius) {
      const g = genericIslandHeight(
        x - o.cx,
        z - o.cz,
        o.radius,
        o.seed,
        resolveWorld(getActiveIndex()).terrain,
      );
      if (g > h) h = g;
    }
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
// `C` starts at the ACTIVE world's values (world 0 = Windcrag, the
// shipped hexes) and `setActiveWorld` re-fills every entry on a world
// swap, before the next world's chunks build — faceColor itself stays
// allocation-free (it mutates the same scratch color every call).
type TerrainTone = keyof WorldPalette["terrain"];
const C = Object.fromEntries(
  (Object.keys(resolveWorld(0).palette.terrain) as TerrainTone[]).map(
    (key) => [key, new THREE.Color(resolveWorld(0).palette.terrain[key])],
  ),
) as Record<TerrainTone, THREE.Color>;

/** faceColor's snowline band — from the active world's terrain
 *  params (Windcrag's 127 keeps the shipped rule byte-identical;
 *  200 = snowless worlds like the jungle and desert). */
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

/** Enriched per-face colour rule: combines elevation, slope `normalY`,
 *  cliff sedimentary strata bands, wet shoreline/riverbed shading, dappled
 *  botanical variation, and crisp facet micro-contrast so every polygon
 *  reads like hand-crafted diorama art (`01-world.png`). */
export function faceColor(
  x: number,
  h: number,
  z: number,
  normalY: number,
  trailDist: number,
): [number, number, number] {
  const facetJitter =
    (hash2(Math.floor(x * 0.8), Math.floor(z * 0.8)) - 0.5) * 0.065;
  const patch = fbm2(x * 0.032, z * 0.032); // [-1, 1]

  if (normalY >= 0.6 && trailDist <= 3.1) {
    scratchColor.lerpColors(
      C.trail,
      C.trailEdge,
      smoothstep(trailDist, 1.4, 3.1),
    );
  } else if (normalY < 0.67) {
    if (h < 3.6) {
      scratchColor.lerpColors(C.riverBed, C.wetSand, smoothstep(h, 1.6, 3.6));
    } else {
      // Sedimentary rock strata along cliff walls + overhang crevice AO.
      const strata = Math.sin(h * 0.44 + patch * 2.2);
      if (h >= 112) {
        scratchColor.lerpColors(
          C.cliffSlate,
          C.cliffHigh,
          0.55 + 0.45 * smoothstep(strata, -0.5, 0.6),
        );
      } else if (strata > 0.35) {
        scratchColor.lerpColors(C.cliffSlate, C.cliffWarm, (strata - 0.35) * 0.85);
      } else if (strata < -0.3) {
        scratchColor.lerpColors(C.cliffSlate, C.cliffDeep, (-strata - 0.3) * 0.9);
      } else {
        scratchColor.copy(C.cliffSlate);
      }
      // Subtle crevice darkening on sheer / overhanging faces.
      const crevice = 0.86 + 0.14 * smoothstep(normalY, 0.15, 0.65);
      scratchColor.multiplyScalar(crevice);
    }
  } else if (h < 2.2) {
    scratchColor.copy(C.riverBed);
  } else if (h < 3.1) {
    scratchColor.lerpColors(C.wetSand, C.sand, smoothstep(h, 2.2, 3.1));
  } else if (h < 5.0) {
    scratchColor.lerpColors(C.sand, C.meadow, smoothstep(h, 4.1, 5.0));
  } else if (h < 42) {
    // Dappled meadow grass: lush moss near water/shade, sunlit clover on rises.
    if (patch >= 0) {
      scratchColor.lerpColors(C.meadow, C.meadowSun, patch * 0.65);
    } else {
      scratchColor.lerpColors(C.meadow, C.meadowLush, -patch * 0.65);
    }
  } else if (h < 88) {
    const blend = smoothstep(h, 40, 50);
    scratchColor.lerpColors(C.meadow, C.terrace, blend);
    if (patch > 0.1) {
      scratchColor.lerp(C.meadowSun, (patch - 0.1) * 0.35);
    }
  } else if (h < 128) {
    const blend = smoothstep(h, 86, 96);
    scratchColor.lerpColors(C.terrace, C.ochreShelf, blend);
    if (h > 116) {
      scratchColor.lerp(C.scree, smoothstep(h, 116, 128) * 0.5);
    }
  } else {
    // Snowline with wind-swept rock patches (the active world's band).
    const snowBlend = smoothstep(h + patch * 4, SNOWLINE, SNOWLINE + 8);
    scratchColor.lerpColors(C.scree, C.snow, snowBlend);
  }

  const gain = 1 + facetJitter;
  return [
    Math.max(0, scratchColor.r * gain),
    Math.max(0, scratchColor.g * gain),
    Math.max(0, scratchColor.b * gain),
  ];
}
