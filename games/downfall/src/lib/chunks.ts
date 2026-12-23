// Chunk streaming for the endless archipelago (plan
// `.opencode/plans/downfall-endless-worlds/`). The world builds
// around the player as LOD patches: the streaming manager
// (components/game/chunks.tsx) decides what lives where, this module
// produces the builds — flat-faceted terrain geometry from the active
// world's terrainHeight + faceColor, the col-major heightfield matrix
// Rapier's HeightfieldCollider and the SurfaceGrid registry both
// consume (the load-bearing exact-landing convention), and a
// deterministic tree/boulder scatter so streamed islands read alive.
//
// Patch tiers (by chebyshev CHUNK distance from the player chunk):
//   tier 0 (d ≤ 2):   160 m chunks, 64 segments — 2.5 m cells, the
//                     landed/walked world; collider + registry + props.
//   tier 1 (d ≤ 4):   160 m chunks, 16 segments — silhouettes in the
//                     fog band.
//   tier 2 (tiles):   320 m tiles (2×2 chunk groups), 8 segments —
//                     far shorelines out to ~2 km, where the fog is
//                     ≥ 89% and the sea skirt takes over.
// Segment counts divide the tier-0 grid (64 = 4·16, 40 m = 16·2.5 m)
// so tier boundaries share vertices — cracks stay sub-metre and
// fog-softened. Colliders span only the uniform tier-0 ring: no
// physics seams.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap } from "@/lib/palette";
import {
  faceColor,
  registerSurface,
  terrainHeight,
  trailDistance,
  unregisterSurface,
  type SurfaceGrid,
} from "@/lib/terrain";
import { getActiveIndex, resolveWorld } from "@/lib/worlds";

/** Chunk edge in metres (tiers 0 and 1). */
export const CHUNK = 160;
/** Tier-2 tile edge (2×2 chunk groups). */
export const TILE = 320;
/** Segments per tier (index = tier) — tier 2 segments span a TILE.
 *  96 segs on 160 m = 1.67 m cells (2.25x denser facets); 96 = 4*24
 *  and 2*24 = 4*12 keep tier boundaries vertex-aligned. */
export const TIER_SEGMENTS = [96, 24, 12] as const;
/** Chebyshev CHUNK radius for tier 0 and 1. */
export const CHUNK_RADIUS = [2, 4] as const;
/** Chebyshev TILE radius for tier 2 (covers chunks out to ~2 km —
 * pop-in lands at ≥ 89% fog, invisible under the 2100 m haze). */
export const TILE_RADIUS = 6;

export type Tier = 0 | 1 | 2;

/** Chunk/tile coordinates from a world position. */
export function chunkCoords(x: number, z: number): [number, number] {
  return [Math.floor(x / CHUNK), Math.floor(z / CHUNK)];
}
export function tileCoords(x: number, z: number): [number, number] {
  return [Math.floor(x / TILE), Math.floor(z / TILE)];
}

export interface TreeInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  tint: THREE.Color;
}
export interface BoulderInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  sx: number;
  sy: number;
  sz: number;
  tint: THREE.Color;
}

export interface PatchBuild {
  /** Registry/render key (unique among live patches). */
  key: string;
  /** World-space west (x0) and north (z0) edges. */
  x0: number;
  z0: number;
  /** Patch edge length (CHUNK or TILE). */
  size: number;
  tier: Tier;
  /** Flat-faceted, vertex-colored terrain geometry (local space). */
  geometry: THREE.BufferGeometry;
  /** Tier 0 only: the exact chord grid — Rapier's matrix source and
   *  the analytic landing registry share it. */
  grid: SurfaceGrid | null;
  /** Tier 0 only: the same grid as a plain array for Rapier's
   *  HeightfieldArgs. */
  heights: number[] | null;
  /** Tier 0 only: deterministic scatter instances. */
  trees: TreeInstance[] | null;
  boulders: BoulderInstance[] | null;
}

/** Build one patch of any tier: displaced, flat-faceted, per-face
 *  colored terrain (+ tier-0 collider matrix, registry grid, and
 *  scatter). */
export function buildPatch(
  key: string,
  x0: number,
  z0: number,
  size: number,
  tier: Tier,
): PatchBuild {
  const seg = TIER_SEGMENTS[tier];
  const n = seg + 1;
  const cell = size / seg;

  // Sample the chord grid once — mesh displacement, Rapier's matrix,
  // and the landing registry all reuse it (exact agreement; the mesh
  // reads grid nodes back by local index, never re-samples).
  const grid = new Float64Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      grid[j * n + i] = terrainHeight(x0 + j * cell, z0 + i * cell);
    }
  }

  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const position = geo.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const a = Math.round((position.getX(i) + size / 2) / cell);
    const b = Math.round((position.getZ(i) + size / 2) / cell);
    position.setY(i, grid[a * n + b]);
  }

  // Non-indexed so every cell owns crisp per-face normals and colors
  // (the shipped terrain look, patch-local).
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();

  const pos = flat.attributes.position;
  const nor = flat.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const midX = x0 + size / 2;
  const midZ = z0 + size / 2;
  for (let v = 0; v < pos.count; v += 3) {
    const x = midX + (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3;
    const y = (pos.getY(v) + pos.getY(v + 1) + pos.getY(v + 2)) / 3;
    const z = midZ + (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3;
    const [r, g, b] = faceColor(x, y, z, nor.getY(v), trailDistance(x, z));
    for (let k = 0; k < 3; k++) {
      colors[(v + k) * 3] = r;
      colors[(v + k) * 3 + 1] = g;
      colors[(v + k) * 3 + 2] = b;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  if (tier !== 0) {
    return {
      key,
      x0,
      z0,
      size,
      tier,
      geometry: flat,
      grid: null,
      heights: null,
      trees: null,
      boulders: null,
    };
  }

  const surface: SurfaceGrid = { x0, z0, cell, n, heights: grid };
  registerSurface(key, surface);
  const { trees, boulders } = scatterChunkProps(x0, z0);
  return {
    key,
    x0,
    z0,
    size,
    tier,
    geometry: flat,
    grid: surface,
    heights: Array.from(grid),
    trees,
    boulders,
  };
}

/** Dispose a patch build: geometry GPU buffers + the landing registry
 *  entry (mesh/collider unmounts are React's job). */
export function disposePatch(build: PatchBuild): void {
  build.geometry.dispose();
  if (build.grid) unregisterSurface(build.key);
}

// ---------------------------------------------------------------------------
// Streamed prop geometry — the clump-tree / boulder pattern from
// props.tsx, rebuilt locally so this module never fights the authored
// world-0 scatter files (parallel-work ground rule).
// ---------------------------------------------------------------------------

function flatFacet(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

function paint(geo: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const color = new THREE.Color(hex);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

function mergedOrThrow(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("chunk prop geometry failed to merge");
  return merged;
}

/** Clump canopy tree — multi-shaded canopy lobes (#d6d6d6..#ffffff) so
 *  per-instance world tint rides instanceColor with natural inner AO;
 *  flared roots, trunk, and forked limbs keep dark bark. Origin at base. */
const streamTreeGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.ConeGeometry(0.42, 0.55, 6)), "#58402d")
    .translate(0, 0.22, 0),
  paint(flatFacet(new THREE.CylinderGeometry(0.15, 0.27, 2.05, 7)), "#5a4634")
    .translate(0, 1.0, 0)
    .rotateZ(0.08),
  paint(flatFacet(new THREE.CylinderGeometry(0.08, 0.14, 1.05, 5)), "#5a4634")
    .rotateZ(-0.55)
    .translate(0.3, 1.9, 0.08),
  paint(flatFacet(new THREE.CylinderGeometry(0.07, 0.12, 0.95, 5)), "#5a4634")
    .rotateZ(0.5)
    .rotateY(0.9)
    .translate(-0.24, 2.05, -0.14),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#dcdcdc")
    .scale(1.22, 0.88, 1.15)
    .translate(0, 2.25, 0),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#f2f2f2")
    .scale(0.95, 0.78, 0.98)
    .translate(0.56, 2.68, 0.24),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#eaeaea")
    .scale(0.9, 0.74, 0.92)
    .translate(-0.52, 2.62, -0.22),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#f7f7f7")
    .scale(0.82, 0.72, 0.85)
    .translate(0.16, 2.95, -0.46),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#ffffff")
    .scale(0.86, 0.74, 0.86)
    .translate(-0.12, 3.38, 0.08),
]);

/** 3-shard angular boulder cluster — per-instance slate/sand tint. */
const streamBoulderGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.IcosahedronGeometry(1.05, 0)), "#ffffff")
    .scale(1.12, 0.88, 1.0),
  paint(flatFacet(new THREE.DodecahedronGeometry(0.72, 0)), "#e4e4e4")
    .rotateY(0.8)
    .translate(0.55, -0.14, 0.28),
  paint(flatFacet(new THREE.OctahedronGeometry(0.62, 0)), "#ededed")
    .rotateZ(0.45)
    .translate(-0.48, -0.18, -0.24),
]);

/** One shared toon material for every streamed prop instance. */
export const streamPropMaterial = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
});
/** Shared prop geometries (module scope — one upload, every chunk). */
export const STREAM_GEOMETRY = {
  tree: streamTreeGeometry,
  boulder: streamBoulderGeometry,
} as const;

// The Cloud-Ring portal's lane — scatter keeps clear of it (the ring
// must always read against open water; terrain already does, see
// lib/terrain.ts PORTAL_LANE).
const PORTAL_LANE = { x: 46, z: 306, clearance: 34 } as const;

/** Deterministic per-chunk rng (mulberry32 — the props.ts pattern). */
function chunkRng(a: number, b: number, c: number): () => number {
  let s =
    (Math.imul(a, 374761393) ^
      Math.imul(b, 668265263) ^
      Math.imul(c, 2246822519)) >>>
    0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Terrain slope's normal-y at (x, z) — 1 on flats, → 0 on sheers. */
function groundNormalY(x: number, z: number): number {
  const e = 1;
  const dx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const dz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  return 1 / Math.hypot(dx, dz, 1);
}

/** Per-instance tint: base color × lightness gain ± a small hue lean
 *  (lib/props.ts's jitterTint pattern). */
function jitterTint(rand: () => number, base: THREE.Color): THREE.Color {
  const gain = 0.9 + rand() * 0.2;
  const lean = () => 1 + (rand() * 2 - 1) * 0.025;
  return new THREE.Color(
    base.r * gain * lean(),
    base.g * gain * lean(),
    base.b * gain * lean(),
  );
}

/** Deterministic tree/boulder scatter for one tier-0 chunk. On
 *  world 0's origin island every candidate cell within r < 340 is
 *  skipped PER-CELL — the authored scatter (lib/props.ts) owns the
 *  whole island, and a chunk-level skip would double-place trees on
 *  the island rim in boundary chunks. */
function scatterChunkProps(
  x0: number,
  z0: number,
): { trees: TreeInstance[]; boulders: BoulderInstance[] } {
  const trees: TreeInstance[] = [];
  const boulders: BoulderInstance[] = [];
  const world = resolveWorld(getActiveIndex());
  const originIsland = getActiveIndex() === 0;
  const canopy = new THREE.Color(world.palette.trees.canopy);
  const accent = new THREE.Color(world.palette.trees.accent);
  const slate = new THREE.Color(world.palette.terrain.cliffSlate);
  const sand = new THREE.Color(world.palette.terrain.sand);
  const snowLine = world.terrain.snowLine;
  // Seed the stream from the chunk's coordinates — the key's numbers
  // are the coords (`c<cx>,<cz>`), so hash those.
  const rng = chunkRng(world.seed, x0 | 0, z0 | 0);

  // Trees: flat shelves below the snowline, out of the water and the
  // portal lane — canopy-tinted, ~30% accent (autumn mixes, desert
  // palms, hearth timber reads through the per-world tints).
  for (let k = 0; k < 110 && trees.length < 24; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    const h = terrainHeight(x, z);
    if (h < 6 || h > Math.min(snowLine - 8, 120)) continue;
    if (groundNormalY(x, z) <= 0.72) continue;
    trees.push({
      x,
      y: h - 0.06,
      z,
      rotY: rng() * Math.PI * 2,
      scale: 0.8 + rng() * 0.6,
      tint: jitterTint(rng, rng() < 0.3 ? accent : canopy),
    });
  }

  // Boulders: steep cells and shoreline shards — slate on the crags,
  // sand-tone at the shore.
  for (let k = 0; k < 48 && boulders.length < 10; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    const h = terrainHeight(x, z);
    if (h < -1.0 || h > snowLine + 4) continue;
    const ny = groundNormalY(x, z);
    if (ny < 0.44) continue;
    const steep = ny < 0.72;
    if (!steep && h > 8) continue;
    const sx = 0.75 + rng() * 1.3;
    const sy = sx * (steep && rng() < 0.2 ? 1.35 + rng() * 0.85 : 0.55 + rng() * 0.4);
    const sz = sx * (0.65 + rng() * 0.65);
    const lowH = Math.min(
      h,
      terrainHeight(x + sx * 0.6, z),
      terrainHeight(x - sx * 0.6, z),
      terrainHeight(x, z + sz * 0.6),
      terrainHeight(x, z - sz * 0.6),
    );
    boulders.push({
      x,
      y: h * 0.45 + lowH * 0.55 - 0.14 * sy,
      z,
      rotY: rng() * Math.PI * 2,
      sx,
      sy,
      sz,
      tint: jitterTint(rng, steep ? slate : sand),
    });
  }
  return { trees, boulders };
}
