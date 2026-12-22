// Terrain of Windcrag (design rev 2 — .opencode/design/downfall-world/
// design.md: §4.1 topology, §2.2 faceted face colours).
//
// The rev-2 height function is deliberately ASYMMETRIC in x/z (the
// S-curve canyon, cove bowl and river-mouth flare). The Rapier
// heightfield matrix convention in terrain.tsx — column-major,
// j -> x / i -> z — is therefore load-bearing: it was probed against
// the rev-2 asymmetric shape after rev 2 broke the old flip/swap
// invariance (downward ray casts against the built 161² collider agree
// with the visible mesh to 0.00 m island-wide, while a row/column
// swap would displace hits by 33–153 m at the asymmetric sample
// points). The terrace retune keeps the same asymmetry class, so the
// probe stands. Do not "symmetrize" the formula or reorder the matrix
// without re-probing.
//
// Every constant was fitted numerically (standalone probe) against the
// design's invariant table: riverbed 0.4–1.8 m along the spine for
// z ∈ [-260, 220], 55–80 m waterline, terraced walls with absolute
// flats at 38/76/114 m between sheer steps, west summit ~142 m /
// east ~156 m, and h < 0 beyond r = 265 m at every angle. Landmark
// grounding on the tuned surface: h(±56, 88) ≈ 75/41 (the Chasm
// Suspension Bridge deck is fixed at y = 94 over the river — its
// ends hang off the west 76 m shelf and the east 38 m shelf),
// h(−86, 128) ≈ 85 (Bastion shelf), h(88, 114) ≈ 76 (Trader Outpost),
// h(46, 205) ≈ 3.3 (Sailor's Tinker Cove tavern), h(cx(148), 148)
// ≈ 0.7 (Canyon Stone Arch riverbed).

import * as THREE from "three";

import { PALETTE } from "@/lib/palette";

export const WORLD = {
  /** World extent in metres (x and z). */
  size: 640,
  /** Plane subdivisions per axis — (segments + 1)² height samples
   *  (4 m cells, 51,200 flat-shaded triangles in one draw call). */
  segments: 160,
  /** Rev-2 spawn: freefall off the Sanctum launch plank. */
  spawnPos: [0, 342, -10] as const,
  /** Rev-1 spawn altitude — the store still reads it until its spawn
   *  task migrates to `spawnPos`; the cleanup task deletes it. */
  spawnAltitude: 300,
} as const;

/** Hermite smoothstep, clamped to [0, 1]. */
function smoothstep(x: number, lo: number, hi: number): number {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/** The canyon spine: the S-curve centreline of the river (§4.1). */
export function cx(z: number): number {
  return 24 * Math.sin(z * 0.009);
}

/** Upland silhouette (meadow base + twin canyon ridges + cove headland
 *  − the z-gated lagoon bowl): the height the canyon carve lifts from
 *  the riverbed. The lagoon bowl only opens south of z ≈ 140–165, so
 *  the canyon's south reach keeps river proportions until it flares
 *  into Sailor's Tinker Cove (§4.1.3). */
function uplandAt(x: number, z: number): number {
  // Meadow base: keeps the canyon rim above the waterline where the
  // ridge windows below are closed. Fades radially into the island
  // falloff, so the far-north river opens into a shallow delta over
  // the island lip instead of a wall of meadow.
  const base = 12 * (1 - smoothstep(Math.hypot(x, z), 235, 258));

  // Twin canyon ridges: flat-topped super-Gaussian domes in x whose
  // reach breathes along z through window envelopes. West ridge
  // centres at x = -118 (summit ~142 m), east at x = +122 (~156 m).
  const envW = 1 - smoothstep(Math.abs(z - 50), 70, 90);
  const envE = 1 - smoothstep(Math.abs(z - 40), 60, 87);
  const west = 125 * envW * Math.exp(-(((x + 118) / 72) ** 4));
  const east = 142 * envE * Math.exp(-(((x - 122) / 73) ** 4));

  // Cove headland knoll counterweights the lagoon bowl so the tavern
  // terrace stays above water.
  const head =
    42 * Math.exp(-(((x - 58) ** 2 + (z - 205) ** 2) / (2 * 22 ** 2)));
  const cove =
    40 *
    smoothstep(z, 140, 165) *
    Math.exp(-(((x - 35) ** 2 + (z - 205) ** 2) / (2 * 52 ** 2)));
  return base + west + east + head - cove;
}

/** Deterministic terrain height in metres for a world-space (x, z) point. */
export function terrainHeight(x: number, z: number): number {
  // Gentle rolling relief across meadows and shelves.
  const rolling =
    4.5 * Math.cos(x * 0.013) * Math.cos(z * 0.013) +
    2.5 * Math.cos(x * 0.031 + 1.7) * Math.cos(z * 0.027 + 0.9);

  // Asymmetric river banks: a wide western meadow bank, a narrower
  // eastern bank pinched at the cove latitude and flared into the
  // river mouth (§4.1).
  const d = x - cx(z);
  const edgeW = 41 + 4 * Math.sin(z * 0.008 - 1.05);
  const edgeE =
    20 + 9 * Math.sin(z * 0.006 + 1.95) -
    8 * Math.exp(-(((z - 205) / 14) ** 2)) +
    10 * smoothstep(z, 208, 226);
  const edge = d >= 0 ? edgeE : edgeW;
  const sgn = d >= 0 ? 1 : -1;
  const dAbs = Math.abs(d);
  const bed = 1.1 + 0.7 * Math.sin(z * 0.021 + 0.6);
  const budget = uplandAt(x, z) - bed;

  // Terrace probe (§4.1.2): this column's full wall potential, sampled
  // 65 m past the bank — beyond the whole band stack below — so every
  // terrace gate stays constant along a column instead of dying at the
  // bank where the ridge quartic has not ramped up yet.
  const probe = uplandAt(cx(z) + sgn * (edge + 65), z) - bed;

  // Terraced wall (§4.1.2): sheer 10 m rises to absolute flats at
  // 38/76/114 m — the design's grassy shelves — each band starting
  // 18 m further out than the last; whatever budget remains climbs to
  // the ridge in one final run. The flats read §2.2's elevation bands
  // (meadow / terrace / ochre shelf); the sheer steps read its
  // faceted cliffs.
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

  // Rolling relief joins past the bank edge over the same window the
  // wall blends through, so shelves stay flat and the bed stays smooth.
  let h = bed + wall + rolling * smoothstep(dAbs, edge, edge + 11);

  // Stepped terraces (§4.1.2): quantize 32% towards the nearest 38 m
  // shelf so cliff facets step cleanly near the design's ~38/~78/~116 m
  // benches. Ramped in from 14–30 m so riverbed and beaches stay smooth.
  const ramp = smoothstep(h, 14, 30);
  if (ramp > 0) {
    const q = Math.round(h / 38) * 38;
    h += (q - h) * 0.32 * ramp;
  }

  // Island falloff (§4.1.3): the whole landmass drops beneath the sea
  // beyond r = 265 m — a vertical island in open turquoise water.
  const t = smoothstep(Math.hypot(x, z), 257, 279);
  h += (-16 - h) * t;
  return h;
}

// The chord surface's height matrix: terrainHeight sampled at the
// same 161² grid vertices the collider and the visible mesh sample
// (terrain.tsx's column-major j -> x / i -> z convention — load-
// bearing here exactly as there). Built eagerly at module scope:
// ~26k terrainHeight evals, the same work terrain.tsx's collider
// useMemo does at mount, so no first-query hitch mid-flight.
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

/** The surface the player actually lands on and stands over:
 *  `terrainHeight` interpolated piecewise-linearly over the 4 m grid —
 *  the exact surface the visible plane mesh and the Rapier heightfield
 *  collider build (downward collider raycasts agree to 0.0002 m over
 *  6,000 island-wide samples; each cell carries the mesh's own NW–SE
 *  diagonal — probed, do not flip it). terrainHeight itself is the
 *  smooth curve, and on the rev-2 sheer terraces curve and chords
 *  diverge by up to ~26 m: a landing mounted at the curve height there
 *  starts the character capsule INSIDE the collider, and heightfields
 *  push from above only — the character falls through the mountain.
 *  Every ground-relative player query (landing check, glide float,
 *  landing mount, walk-off rules) must sample this, not terrainHeight;
 *  visual placement (props, water, POIs) keeps the smooth curve —
 *  sheer walls spawn nothing, and the deviation on gentle ground is
 *  centimetres. */
export function terrainSurface(x: number, z: number): number {
  const n = WORLD.segments + 1;
  const cell = WORLD.size / WORLD.segments;
  const half = WORLD.size / 2;
  // Cell indices clamped to the grid interior; callers stay well
  // inside (the flight bounds clamp to ±300 vs ±320), so the clamp
  // only pins world-edge extrapolation to the boundary triangles.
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
  // Cell corner heights: SW (x0, z0), NW (x0, z0+cell),
  // NE (x0+cell, z0+cell), SE (x0+cell, z0).
  const hSW = SURFACE_GRID[ix * n + iz];
  const hNW = SURFACE_GRID[ix * n + iz + 1];
  const hNE = SURFACE_GRID[(ix + 1) * n + iz + 1];
  const hSE = SURFACE_GRID[(ix + 1) * n + iz];
  // NW–SE diagonal: triangle (SW, NW, SE) below it, (NW, NE, SE) above
  // — barycentric weights per triangle, continuous across cells.
  if (v <= 1 - u) {
    return hSW * (1 - u - v) + hNW * v + hSE * u;
  }
  return hNW * (1 - u) + hNE * (u + v - 1) + hSE * (1 - v);
}

// Faceted face colours (§2.2). sRGB hexes convert to linear working
// space once here: color attributes hold linear values (design §0), so
// raw sRGB floats would render washed out.
const FACE_COLORS = {
  cliffSlate: new THREE.Color(PALETTE.terrain.cliffSlate),
  cliffHigh: new THREE.Color(PALETTE.terrain.cliffHigh),
  trail: new THREE.Color(PALETTE.terrain.trail),
  sand: new THREE.Color(PALETTE.terrain.sand),
  meadow: new THREE.Color(PALETTE.terrain.meadow),
  terrace: new THREE.Color(PALETTE.terrain.terrace),
  ochreShelf: new THREE.Color(PALETTE.terrain.ochreShelf),
  snow: new THREE.Color(PALETTE.terrain.snow),
} as const;

/** The west-cliff trail spline (§2.2 `trail`): the winding terracotta
 *  switchback from the Chasm Bridge's west pylons down past the Bastion
 *  into Sailor's Tinker Cove. 2-D waypoints [x, z]; sampled heights on
 *  the tuned surface run 80 → 113 → 84 → 11 → 10 → 7 → −3 m. The 3.2 m
 *  corridor paints only flat faces (`normal.y ≥ 0.62` gate), so steep
 *  cliff stretches stay unpainted by design (sparse patches accepted;
 *  the trail's posts and railings land with the landmark task). */
export const TRAIL: ReadonlyArray<readonly [number, number]> = [
  [-56, 88],
  [-70, 100],
  [-86, 128],
  [-98, 148],
  [-95, 168],
  [-70, 182],
  [-40, 196],
];

/** Horizontal distance in metres from (x, z) to the TRAIL spline. */
export function trailDistance(x: number, z: number): number {
  let best = Infinity;
  for (let s = 0; s < TRAIL.length - 1; s++) {
    const [ax, az] = TRAIL[s];
    const [bx, bz] = TRAIL[s + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const u = Math.min(
      1,
      Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
    );
    best = Math.min(
      best,
      Math.hypot(ax + u * dx - x, az + u * dz - z),
    );
  }
  return best;
}

/** §2.2 faceted face rule: the colour for one flat triangle, from its
 *  centroid height `h`, its slope `normalY` (face normal.y; 1 = flat) and
 *  its distance to the trail spline. Steep faces read stone (slate below
 *  112 m, pale alpine above); flat faces read their elevation band; the
 *  trail corridor overrides both on walkable faces. Returns linear-space
 *  floats, ready for the color attribute. */
export function faceColor(
  h: number,
  normalY: number,
  trailDist: number,
): [number, number, number] {
  let band: THREE.Color;
  if (normalY >= 0.62 && trailDist <= 3.2) {
    band = FACE_COLORS.trail;
  } else if (normalY < 0.66) {
    band =
      h < 4.5
        ? FACE_COLORS.sand
        : h >= 112
          ? FACE_COLORS.cliffHigh
          : FACE_COLORS.cliffSlate;
  } else if (h < 4.5) {
    band = FACE_COLORS.sand;
  } else if (h < 42) {
    band = FACE_COLORS.meadow;
  } else if (h < 88) {
    band = FACE_COLORS.terrace;
  } else if (h < 134) {
    band = FACE_COLORS.ochreShelf;
  } else {
    band = FACE_COLORS.snow;
  }
  return [band.r, band.g, band.b];
}
