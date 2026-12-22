// Terrain of Windcrag (design rev 2 — .opencode/design/downfall-world/
// design.md: §4.1 topology, §2.2 faceted face colours, enriched with
// craggy cliff buttresses, alpine peaks, dual cliff trails, and
// geological rock strata).
//
// The height function is ASYMMETRIC in x/z (the S-curve canyon, cove
// bowl and river-mouth flare). The Rapier heightfield matrix convention
// in terrain.tsx — column-major, j -> x / i -> z — is load-bearing and
// shared with `SURFACE_GRID` / `terrainSurface` below so collider and
// analytic landing agree to < 0.001 m across every triangle chord.

import * as THREE from "three";

import {
  getActiveIndex,
  resolveWorld,
  setActiveIndex,
  type WorldPalette,
} from "@/lib/worlds";

export const WORLD = {
  /** World extent in metres (x and z). */
  size: 640,
  /** Plane subdivisions per axis — 2.5 m cells (131,072 crisp flat-shaded
   *  triangles in one draw call, fine enough to resolve cliff spurs,
   *  riverbanks, and the 3.2 m switchback trails). */
  segments: 256,
  /** Rev-2 spawn: freefall off the Sanctum launch plank. */
  spawnPos: [0, 342, -10] as const,
} as const;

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

/** Deterministic terrain height in metres for a world-space (x, z) point. */
export function terrainHeight(x: number, z: number): number {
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
    // Vertical cliff-spur ribs + jagged high-summit peaks above 108 m.
    const spur = (ridge - 0.42) * 5.2;
    const alpinePeak = smoothstep(h, 106, 136) * ridge * 9.5;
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

  // Island falloff (§4.1.3): drops cleanly beneath open turquoise sea.
  const t = smoothstep(r, 257, 279);
  h += (-16 - h) * t;
  return h;
}

// Piecewise-linear chord surface grid matching terrain.tsx's PlaneGeometry
// & Rapier HeightfieldCollider 1:1.
const SURFACE_GRID = (() => {
  const n = WORLD.segments + 1;
  const cell = WORLD.size / WORLD.segments;
  const half = WORLD.size / 2;
  const out = new Float64Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      out[j * n + i] = terrainHeight(-half + j * cell, -half + i * cell);
    }
  }
  return out;
})();

/** Exact piecewise-linear chord surface height matching the visible terrain
 *  mesh and Rapier HeightfieldCollider. */
export function terrainSurface(x: number, z: number): number {
  const n = WORLD.segments + 1;
  const cell = WORLD.size / WORLD.segments;
  const half = WORLD.size / 2;
  const ix = Math.min(
    WORLD.segments - 1,
    Math.max(0, Math.floor((x + half) / cell)),
  );
  const iz = Math.min(
    WORLD.segments - 1,
    Math.max(0, Math.floor((z + half) / cell)),
  );
  const u = (x + half) / cell - ix;
  const v = (z + half) / cell - iz;
  const hSW = SURFACE_GRID[ix * n + iz];
  const hNW = SURFACE_GRID[ix * n + iz + 1];
  const hNE = SURFACE_GRID[(ix + 1) * n + iz + 1];
  const hSE = SURFACE_GRID[(ix + 1) * n + iz];
  if (v <= 1 - u) {
    return hSW * (1 - u - v) + hNW * v + hSE * u;
  }
  return hNW * (1 - u) + hNE * (u + v - 1) + hSE * (1 - v);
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
 *  the worlds module state (single writer) and re-fills the face
 *  palette + snowline. Idempotent — strict-mode double effects and
 *  a scene re-subscribe just re-write the same values. */
export function setActiveWorld(index: number): void {
  setActiveIndex(index);
  const world = resolveWorld(index);
  for (const key of Object.keys(C) as TerrainTone[]) {
    C[key].set(world.palette.terrain[key]);
  }
  SNOWLINE = world.terrain.snowLine;
}

/** The active world index — re-exported for terrain math consumers
 *  that live outside React (seeded streams, scatter). */
export function activeWorldIndex(): number {
  return getActiveIndex();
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
