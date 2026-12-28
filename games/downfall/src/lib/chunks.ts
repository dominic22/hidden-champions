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
// Builds are SLICED across frames (plan
// `.opencode/plans/downfall-streaming-perf/`): buildPatchSteps is a
// generator that yields between row/candidate batches, and startPatch
// wraps it with a millisecond budget — the streaming manager steps it
// under ~6 ms/frame so no single patch can blow a frame. The tier-0
// landing grid registers only when the build finishes, so an
// abandoned build leaves zero side effects behind.
//
// Patch tiers (by chebyshev CHUNK distance from the player chunk):
//   tier 0 (d ≤ 2):   160 m chunks, 64 segments — 2.5 m cells, the
//                     landed/walked world; collider + registry + props.
//   tier 1 (d ≤ 3):   160 m chunks, 32 segments — silhouettes in the
//                     fog band.
//   tier 2 (tiles):   320 m tiles (2×2 chunk groups), 32 segments —
//                     far shorelines out to ~2 km, past the fog start
//                     (3800 m), where the sea skirt takes over.
// Segment counts divide the tier-0 grid (64 = 2·32, 10 m = 4·2.5 m)
// so tier boundaries share vertices — cracks stay sub-metre and
// fog-softened. Colliders span only the uniform tier-0 ring: no
// physics seams.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { streamedLandmarkSite } from "@/lib/poi-sites";
import {
  faceColor,
  ISLAND_CELL,
  islandParams,
  originIslandParams,
  paintedOcclusion,
  registerSurface,
  terrainHeight,
  trailDistance,
  unregisterSurface,
  type SurfaceGrid,
} from "@/lib/terrain";
import { nearTrack, TRACK_CLEARANCE } from "@/lib/track";
import { findTunnelAt, isInsideTunnelCutout } from "@/lib/tunnels";
import { getActiveIndex, resolveWorld, RING, WORLDS } from "@/lib/worlds";

/** Chunk edge in metres (tiers 0 and 1). */
export const CHUNK = 160;
/** Tier-2 tile edge (2×2 chunk groups). */
export const TILE = 320;
/** Segments per tier (index = tier):
 *  - Tier 0 (160 m, d ≤ 2 -> ±400 m): 64 segs = 2.5 m crisp facets across the entire 3 km massif
 *  - Tier 1 (160 m, d ≤ 3 -> ±560 m): 32 segs = 5.0 m mid-range islands
 *  - Tier 2 (320 m tiles): 32 segs = 10.0 m horizon spires — 10 = 2 × 5 m
 *    keeps tile borders on the tier-1 lattice (the `low-poly.png`
 *    far-field resolution pass: the distant islets' facets double in
 *    density where the empty-islands complaint lived; the 2.5 → 5 →
 *    10 m ladder keeps every divisibility invariant, tier 0/1 and
 *    all physics/landing conventions untouched). */
export const TIER_SEGMENTS = [64, 32, 32] as const;
/** Physics collider + analytic SurfaceGrid resolution on Tier-0. */
export const COLLIDER_SEGMENTS = 64;
/** Chebyshev CHUNK radius for tier 0 and 1. */
export const CHUNK_RADIUS = [2, 3] as const;
/** Chebyshev TILE radius for tier 2 (tiles out to ~2 km. The fog
 * start (3800 m — kept per the user's 2026-12-24 call) leaves the pop
 * ring unfogged, so the softening comes from the coarse tier-2 chords
 * and the in-view-first build order, plan Tasks 4/7). */
export const TILE_RADIUS = 6;

export type Tier = 0 | 1 | 2;

/** Chunk/tile coordinates from a world position. */
export function chunkCoords(x: number, z: number): [number, number] {
  return [Math.floor(x / CHUNK), Math.floor(z / CHUNK)];
}
export function tileCoords(x: number, z: number): [number, number] {
  return [Math.floor(x / TILE), Math.floor(z / TILE)];
}

/** B3 · stream tree species. One geometry per species (`STREAM_GEOMETRY`);
 *  the scatter picks per world + elevation so a forest reads as a
 *  MIX, not a cloned population. */
export type TreeSpecies = "broadleaf" | "conifer" | "palm" | "cactus";

export interface TreeInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  tint: THREE.Color;
  /** B3 · which silhouette this instance renders with. Optional so
   *  legacy pushes (and the static origin-island flora's own shape)
   *  keep the broadleaf read by default. */
  species?: TreeSpecies;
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
  /** Tier 0 only: the exact chord grid for the analytic landing registry. */
  grid: SurfaceGrid | null;
  /** Tier 0 only: local-space vertex & index buffers for Rapier's
   *  `TrimeshCollider` (with tunnel entrance/exit portals cut out!). */
  colliderVertices: Float32Array | null;
  colliderIndices: Uint32Array | null;
  /** Tier 0 (full detail), tier 1 (silhouettes) & tier 2 (far-field
   *  archipelago flora — grounded on the tile's own chord grid):
   *  deterministic scatter instances. */
  trees: TreeInstance[] | null;
  boulders: BoulderInstance[] | null;
  /** Tier 0 only: waterline dressing clusters (B1, no colliders). */
  shore: BoulderInstance[] | null;
  /** Tier 0 & Tier 1: sculpted 3D `low-poly-3.png` cliff crag monoliths. */
  crags: BoulderInstance[] | null;
}

function vtxHash(a: number, b: number, salt: number): number {
  let h =
    (Math.imul(a | 0, 374761393) ^
      Math.imul(b | 0, 668265263) ^
      Math.imul(salt | 0, 1274126177)) >>>
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function sampleChordGrid(
  grid: Float64Array,
  n: number,
  u: number,
  v: number,
): number {
  const seg = n - 1;
  const cu = Math.max(0, Math.min(seg - 1e-6, u));
  const cv = Math.max(0, Math.min(seg - 1e-6, v));
  const j0 = Math.floor(cu);
  const i0 = Math.floor(cv);
  const fu = cu - j0;
  const fv = cv - i0;
  const h00 = grid[j0 * n + i0];
  const h10 = grid[(j0 + 1) * n + i0];
  const h01 = grid[j0 * n + (i0 + 1)];
  const h11 = grid[(j0 + 1) * n + (i0 + 1)];
  const h0 = h00 + (h10 - h00) * fu;
  const h1 = h01 + (h11 - h01) * fu;
  return h0 + (h1 - h0) * fv;
}

/** Build one patch of any tier, sliced across frames: high-craft low-poly
 *  terrain (`low-poly-3.png`, `low-poly-2.png`) with COLLIDER_SEGMENTS
 *  physics chords on Tier 0, subtle tangential jitter, and crease/ridge-
 *  aligned quad triangulation so mountain arêtes & planar Voronoi rock
 *  creases read razor-sharp without sawtooth grid artifacts!
 *
 *  The generator yields between row/candidate batches (~0.5–3 ms each —
 *  a batch of two grid rows is ~130 terrainHeight calls) so startPatch's
 *  deadline check runs often enough to hold a real per-frame budget.
 *  The finalize tail (toNonIndexed + computeVertexNormals) is one
 *  unsliceable block (~2–4 ms); the per-triangle color pass slices again.
 *  Side effects land only at the very end: the tier-0 SurfaceGrid
 *  registers in the final step, so a discarded build never leaks a
 *  registry entry (and its typed arrays are plain garbage). */
function* buildPatchSteps(
  key: string,
  x0: number,
  z0: number,
  size: number,
  tier: Tier,
): Generator<void, PatchBuild, void> {
  const seg = TIER_SEGMENTS[tier];
  const n = seg + 1;
  const cell = size / seg;

  // Tier 0 builds the exact COLLIDER_SEGMENTS=64 chord grid shared by Rapier's
  // HeightfieldCollider and the analytic-landing SurfaceGrid.
  let physGrid: Float64Array | null = null;
  const physN = COLLIDER_SEGMENTS + 1;
  const physCell = size / COLLIDER_SEGMENTS;
  if (tier === 0) {
    physGrid = new Float64Array(physN * physN);
    for (let j = 0; j < physN; j++) {
      for (let i = 0; i < physN; i++) {
        physGrid[j * physN + i] = terrainHeight(x0 + j * physCell, z0 + i * physCell);
      }
      if (j % 2 === 1) yield;
    }
  }

  // Regular visual height sample + discrete Laplacian |∇²h| for crease
  // snapping. On tier 0 the visual grid samples the exact same 65×65
  // positions in the same column-major j→x, i→z convention as `physGrid`
  // (cell === physCell because TIER_SEGMENTS[0] === COLLIDER_SEGMENTS), so
  // the chord grid IS the visual grid — re-filling it would just re-run
  // 4,225 identical terrainHeight samples. The explicit `seg ===
  // COLLIDER_SEGMENTS` guard keeps a future TIER_SEGMENTS[0] change from
  // silently aliasing two mismatched grids.
  const gridChordAligned = tier === 0 && seg === COLLIDER_SEGMENTS;
  const grid: Float64Array = gridChordAligned ? physGrid! : new Float64Array(n * n);
  if (!gridChordAligned) {
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        grid[j * n + i] = terrainHeight(x0 + j * cell, z0 + i * cell);
      }
      if (j % 4 === 3) yield;
    }
  }

  const curv = new Float32Array(n * n);
  for (let j = 1; j < seg; j++) {
    for (let i = 1; i < seg; i++) {
      const h0 = grid[j * n + i];
      const lap =
        grid[(j + 1) * n + i] +
        grid[(j - 1) * n + i] +
        grid[j * n + (i + 1)] +
        grid[j * n + (i - 1)] -
        4 * h0;
      curv[j * n + i] = Math.abs(lap);
    }
  }

  // Smooth organic topology warp + ridge/crease snapping (`low-poly-3.png`):
  // unlike random per-vertex hash jitter (which creates sliver triangles with
  // chaotic normals!), smooth sinusoidal flow + gentle crease pull keeps every
  // facet well-proportioned with consistent normals while breaking X/Z grid lines!
  const vPos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const border = j === 0 || j === seg || i === 0 || i === seg;
      let u = j;
      let v = i;
      if (!border) {
        const wx0 = x0 + j * cell;
        const wz0 = z0 + i * cell;
        const dcx = curv[Math.min(seg, j + 1) * n + i] - curv[Math.max(0, j - 1) * n + i];
        const dcz = curv[j * n + Math.min(seg, i + 1)] - curv[j * n + Math.max(0, i - 1)];
        const cMag = Math.hypot(dcx, dcz);
        // Strong crease snapping pulls vertices directly onto straight polyhedral
        // arête ridges & base seams; sinusoidal flow fades to 0 on creases/slopes!
        const snapAmt = cMag > 0.06 ? Math.min(0.35, (cMag - 0.06) * 0.28) / cMag : 0;
        const flowFade = Math.max(0, 1 - cMag * 3.0);
        const flowX = Math.sin(wz0 * 0.085 + wx0 * 0.045) * 0.14 * flowFade;
        const flowZ = Math.cos(wx0 * 0.082 - wz0 * 0.048) * 0.14 * flowFade;

        u = j + Math.max(-0.36, Math.min(0.36, dcx * snapAmt + flowX));
        v = i + Math.max(-0.36, Math.min(0.36, dcz * snapAmt + flowZ));
      }

      const wx = x0 + u * cell;
      const wz = z0 + v * cell;
      let vy = border ? grid[j * n + i] : terrainHeight(wx, wz);

      // Only lock gently-sloped walkable turf (`curv < 0.04`) to `physGrid`
      // — NEVER snap mountain ridges or cliff creases onto coarse 64×64 chords!
      if (physGrid && !border && curv[j * n + i] < 0.04) {
        const pu = (wx - x0) / physCell;
        const pv = (wz - z0) / physCell;
        const chordY = sampleChordGrid(physGrid, physN, pu, pv);
        if (Math.abs(vy - chordY) < 0.12) {
          vy = chordY;
        }
      }

      const idx = (j * n + i) * 3;
      vPos[idx] = -size / 2 + u * cell;
      vPos[idx + 1] = vy;
      vPos[idx + 2] = -size / 2 + v * cell;
    }
    if (j % 2 === 1) yield;
  }

  // Crease / ridge-aligned quad diagonal split (`low-poly-3.png`):
  // compare collinear linearity error along diagonal A (00->11) vs diagonal B
  // (01->10) so mountain arêtes, couloirs, and Voronoi rock seams form
  // continuous straight ridge lines instead of sawtooth zigzags!
  const yAt = (jj: number, ii: number): number => {
    const cj = jj < 0 ? 0 : jj > seg ? seg : jj;
    const ci = ii < 0 ? 0 : ii > seg ? seg : ii;
    return vPos[(cj * n + ci) * 3 + 1];
  };

  const indices = new Uint32Array(seg * seg * 6);
  const quadMap = new Uint32Array(seg * seg);
  let ptr = 0;
  let qOut = 0;
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const v00 = j * n + i;
      const v01 = j * n + (i + 1);
      const v10 = (j + 1) * n + i;
      const v11 = (j + 1) * n + (i + 1);

      const y00 = vPos[v00 * 3 + 1];
      const y01 = vPos[v01 * 3 + 1];
      const y10 = vPos[v10 * 3 + 1];
      const y11 = vPos[v11 * 3 + 1];

      // Cut open tunnel entrance & exit portals cleanly in both visual mesh
      // and physics trimesh collider so players can fly & walk into caves!
      const qx = x0 + (j + 0.5) * cell;
      const qy = (y00 + y01 + y10 + y11) * 0.25;
      const qz = z0 + (i + 0.5) * cell;
      if (isInsideTunnelCutout(qx, qy, qz)) continue;

      quadMap[qOut++] = j * seg + i;

      const bendA = Math.abs(
        (y00 + y11) - (yAt(j - 1, i - 1) + yAt(j + 2, i + 2)) * 0.5,
      );
      const bendB = Math.abs(
        (y01 + y10) - (yAt(j - 1, i + 2) + yAt(j + 2, i - 1)) * 0.5,
      );

      let flip: boolean;
      if (Math.abs(bendA - bendB) > 0.035) {
        flip = bendA < bendB;
      } else {
        const wxKey = Math.round((x0 + j * cell) * 2);
        const wzKey = Math.round((z0 + i * cell) * 2);
        flip = vtxHash(wxKey, wzKey, 73) > 0.5;
      }

      if (flip) {
        indices[ptr++] = v00;
        indices[ptr++] = v01;
        indices[ptr++] = v11;
        indices[ptr++] = v00;
        indices[ptr++] = v11;
        indices[ptr++] = v10;
      } else {
        indices[ptr++] = v00;
        indices[ptr++] = v01;
        indices[ptr++] = v10;
        indices[ptr++] = v10;
        indices[ptr++] = v01;
        indices[ptr++] = v11;
      }
    }
    if (j % 8 === 7) yield;
  }

  const trimmedIndices = ptr === indices.length ? indices : indices.slice(0, ptr);
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(vPos, 3));
  indexed.setIndex(new THREE.BufferAttribute(trimmedIndices, 1));

  // Non-indexed so every triangle owns crisp flat normals & colors.
  const flat = indexed.toNonIndexed();
  indexed.dispose();
  flat.computeVertexNormals();

  const pos = flat.attributes.position;
  const nor = flat.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  const midX = x0 + size / 2;
  const midZ = z0 + size / 2;
  const inv2Cell = 1 / (2 * cell);
  for (let v = 0; v < pos.count; v += 3) {
    const qOrig = quadMap[(v / 6) | 0];
    const qj = (qOrig / seg) | 0;
    const qi = qOrig - qj * seg;
    const j0 = qj > 0 ? qj - 1 : 0;
    const j1 = qj + 1 <= seg ? qj + 1 : seg;
    const i0 = qi > 0 ? qi - 1 : 0;
    const i1 = qi + 1 <= seg ? qi + 1 : seg;
    const gx = (grid[j1 * n + qi] - grid[j0 * n + qi]) * inv2Cell;
    const gz = (grid[qj * n + i1] - grid[qj * n + i0]) * inv2Cell;
    const macroNY = 1 / Math.hypot(gx, gz, 1);

    const x = midX + (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3;
    const y = (pos.getY(v) + pos.getY(v + 1) + pos.getY(v + 2)) / 3;
    const z = midZ + (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3;
    const [r, g, b] = faceColor(x, y, z, nor.getY(v), trailDistance(x, z), macroNY);
    for (let k = 0; k < 3; k++) {
      colors[(v + k) * 3] = r;
      colors[(v + k) * 3 + 1] = g;
      colors[(v + k) * 3 + 2] = b;
    }
    if ((v / 3) % 512 === 511) yield;
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  if (tier === 2) {
    // A3 · far-field archipelago flora rides the tile build
    // (scatterFarFieldPropsSteps — the "dressed islets" of
    // `low-poly.png`): trees + boulders grounded on THIS tile's own
    // chord grid, handed off to the chunk scatter when the tile
    // upgrades at the streaming seam. No colliders, ever.
    const props = yield* scatterFarFieldPropsSteps(x0, z0, size, grid, n);
    return {
      key,
      x0,
      z0,
      size,
      tier,
      geometry: flat,
      grid: null,
      colliderVertices: null,
      colliderIndices: null,
      trees: props.trees,
      boulders: props.boulders,
      shore: null,
      crags: null,
    };
  }

  if (tier === 1) {
    const crags = yield* scatterChunkCragsSteps(x0, z0);
    // B1 · silhouette trees join the mid-range ring — no colliders,
    // no registry, geometry shared across every tier-1 patch.
    const trees = yield* scatterTier1TreesSteps(x0, z0);
    return {
      key,
      x0,
      z0,
      size,
      tier,
      geometry: flat,
      grid: null,
      colliderVertices: null,
      colliderIndices: null,
      trees,
      boulders: null,
      shore: null,
      crags,
    };
  }

  // Scatter first, registry last: registerSurface is the only side effect,
  // and keeping it in the final (unsliceable) step guarantees a discarded
  // build never leaves a landing-grid entry behind (plan Task 2).
  const { trees, boulders } = yield* scatterChunkPropsSteps(x0, z0);
  const crags = yield* scatterChunkCragsSteps(x0, z0);
  const shore = yield* scatterChunkShoreSteps(x0, z0);
  const surface: SurfaceGrid = {
    x0,
    z0,
    cell: physCell,
    n: physN,
    heights: physGrid!,
  };
  registerSurface(key, surface);
  return {
    key,
    x0,
    z0,
    size,
    tier,
    geometry: flat,
    grid: surface,
    colliderVertices: vPos,
    colliderIndices: trimmedIndices,
    trees,
    boulders,
    shore,
    crags,
  };
}

/** A patch build sliced across frames (plan Task 2): `step` advances the
 *  generator under a millisecond budget and returns true once the build
 *  is complete; `finish` then hands over the PatchBuild (the tier-0
 *  landing grid registers exactly then). `discard` abandons the build —
 *  before `finish` there is nothing registered or GPU-resident, so
 *  dropping the generator is the whole cleanup; a finished-but-unclaimed
 *  build is disposed properly. */
export interface PatchBuilder {
  /** Registry/render key of the patch under construction. */
  readonly key: string;
  /** The patch's tier — recenter's desire-loss check reads it (a
   *  still-wanted builder survives a ring shift; only a dropped key or
   *  a tier change discards it). */
  readonly tier: Tier;
  /** Advance up to `budgetMs` of work (batch granularity); true when done. */
  step(budgetMs: number): boolean;
  /** The finished build — only valid after `step` returned true. */
  finish(): PatchBuild;
  /** Abandon the build; safe at any point. */
  discard(): void;
}

/** Start a sliced patch build of any tier (replaces the old blocking
 *  buildPatch — same output, resumable). */
export function startPatch(
  key: string,
  x0: number,
  z0: number,
  size: number,
  tier: Tier,
): PatchBuilder {
  const gen = buildPatchSteps(key, x0, z0, size, tier);
  let done: PatchBuild | null = null;
  let dead = false;
  return {
    key,
    tier,
    step(budgetMs: number): boolean {
      if (dead) throw new Error(`patch ${key} stepped after discard`);
      if (done) return true;
      const start = performance.now();
      for (;;) {
        const r = gen.next();
        if (r.done) {
          done = r.value;
          return true;
        }
        if (performance.now() - start >= budgetMs) return false;
      }
    },
    finish(): PatchBuild {
      if (!done) throw new Error(`patch ${key} finished before it was built`);
      return done;
    },
    discard(): void {
      if (done) disposePatch(done);
      // A partial build holds only typed arrays — nothing registered,
      // nothing GPU-resident — so dropping the generator (and with it
      // the whole closure state) is the entire cleanup; the `dead`
      // flag keeps a stale builder from ever resuming.
      done = null;
      dead = true;
    },
  };
}

/** Dispose a patch build: geometry GPU buffers + the landing registry
 *  entry (mesh/collider unmounts are React's job). */
export function disposePatch(build: PatchBuild): void {
  build.geometry.dispose();
  if (build.grid) unregisterSurface(build.key);
}

// ---------------------------------------------------------------------------
// Streamed prop geometry — sculpted `low-poly-2.png` geodesic icosphere trees
// & angular crystalline boulders.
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

/** `low-poly-2.png` Geodesic Icosphere Tree: leaning faceted trunk + 2 angled
 *  branch stubs + 4 bold, cleanly separated `IcosahedronGeometry(1, 1)` puffs
 *  so every triangle facet catches warm golden light & cool lavender shade.
 *  PAINTED DAY §6: the baked bark reads the shared trunk tone (the
 *  tier-0 families' own — all wood reads one tone), so the stream
 *  ring meets the re-skinned island trees as one species mid-glide
 *  — the ring-seam continuity check. */
const streamTreeGeometry = mergedOrThrow([
  paint(
    flatFacet(new THREE.CylinderGeometry(0.14, 0.28, 2.25, 6)),
    PALETTE.landmarks.trunk,
  )
    .translate(0, 1.08, 0)
    .rotateZ(0.09),
  paint(
    flatFacet(new THREE.CylinderGeometry(0.06, 0.12, 0.9, 5)),
    PALETTE.landmarks.trunk,
  )
    .rotateZ(-0.62)
    .translate(0.28, 1.65, 0.05),
  paint(
    flatFacet(new THREE.CylinderGeometry(0.055, 0.1, 0.8, 5)),
    PALETTE.landmarks.trunk,
  )
    .rotateZ(0.56)
    .rotateY(0.8)
    .translate(-0.22, 1.85, -0.1),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#eaeaea")
    .scale(1.18, 1.05, 1.15)
    .translate(-0.38, 2.72, 0.14),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#f4f4f4")
    .scale(1.06, 0.98, 1.04)
    .translate(0.56, 2.66, -0.18),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#ededed")
    .scale(0.94, 0.9, 0.96)
    .translate(0.08, 2.58, 0.56),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 1)), "#ffffff")
    .scale(1.12, 1.04, 1.1)
    .translate(0.06, 3.46, -0.06),
]);

/** B1 · tier-1 silhouette tree: a 5-sided trunk and two 20-triangle
 *  detail-0 crowns — ~55 triangles vs the tier-0 tree's ~700, so the
 *  mid-range ring (up to ~2 dozen patches) can carry trees at all.
 *  Neutrally-painted: the per-instance world tint does the reading.
 *  §6: the trunk bakes the shared trunk tone (tier-0's own bark). */
const streamTreeSilhouetteGeometry = mergedOrThrow([
  paint(
    flatFacet(new THREE.CylinderGeometry(0.16, 0.3, 2.4, 5)),
    PALETTE.landmarks.trunk,
  ).translate(0, 1.2, 0),
  paint(flatFacet(new THREE.IcosahedronGeometry(1.35, 0)), "#ffffff")
    .translate(0, 3.1, 0),
  paint(flatFacet(new THREE.IcosahedronGeometry(0.95, 0)), "#f2f2f2")
    .translate(0.75, 2.5, 0.3),
]);

/** B3 · the conifer: the taiga's spire. Four tapering flat-faceted
 *  cone tiers on a slim trunk (the same baked-bark + white-crown
 *  split as the broadleaf — the per-instance canopy tint colors the
 *  tiers while the trunk stays bark). Taller and slimmer than the
 *  broadleaf so a mixed forest reads as two distinct rhythms.
 *  §6: the trunk reads the same shared trunk tone as the broadleaf. */
const streamConiferGeometry = mergedOrThrow([
  paint(
    flatFacet(new THREE.CylinderGeometry(0.11, 0.2, 1.5, 6)),
    PALETTE.landmarks.trunk,
  ).translate(0, 0.72, 0),
  paint(flatFacet(new THREE.ConeGeometry(1.18, 1.75, 7)), "#ffffff")
    .translate(0, 1.78, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.94, 1.6, 7)), "#f4f4f4")
    .translate(0, 2.72, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.68, 1.45, 7)), "#ffffff")
    .translate(0, 3.68, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.36, 1.05, 7)), "#f2f2f2")
    .translate(0, 4.68, 0),
]);

/** B3 · the stream palm: the `low-poly.png` shore palm's silhouette at
 *  single-mesh scale — a leaning segmented tan trunk (baked, so the
 *  per-instance tint only really owns the fronds) with a 7-frond
 *  two-piece arched crown and a tucked coconut cluster. The hero POI
 *  palms stay the two-mesh swaying originals; this is the population
 *  version for the stream ring. */
const streamPalmGeometry = (() => {
  const parts: THREE.BufferGeometry[] = [
    // §6 · the palm family's tan reads tier-0's palm-trunk tone
    // (boulderSand — the hero palms' weathered tan, never bark),
    // and the coconuts ride the same tone (tier-0 leaves them to
    // the trunk material). The per-instance canopy tint still owns
    // the fronds.
    paint(
      flatFacet(new THREE.CylinderGeometry(0.19, 0.27, 1.35, 6)),
      PALETTE.landmarks.boulderSand,
    ).translate(0, 0.64, 0),
    paint(
      flatFacet(new THREE.CylinderGeometry(0.16, 0.19, 1.35, 6)),
      PALETTE.landmarks.boulderSand,
    )
      .rotateZ(0.09)
      .translate(0.08, 1.95, 0),
    paint(
      flatFacet(new THREE.CylinderGeometry(0.13, 0.16, 1.3, 6)),
      PALETTE.landmarks.boulderSand,
    )
      .rotateZ(0.18)
      .translate(0.31, 3.16, 0),
    paint(
      flatFacet(new THREE.CylinderGeometry(0.105, 0.13, 1.2, 6)),
      PALETTE.landmarks.boulderSand,
    )
      .rotateZ(0.27)
      .translate(0.62, 4.26, 0),
    // The crown's heart + the tucked coconut cluster.
    paint(flatFacet(new THREE.IcosahedronGeometry(0.27, 0)), "#ffffff")
      .translate(0.8, 4.78, 0),
    paint(
      flatFacet(new THREE.IcosahedronGeometry(0.11, 0)),
      PALETTE.landmarks.boulderSand,
    ).translate(0.62, 4.56, 0.14),
  ];
  for (let k = 0; k < 7; k++) {
    const yaw = (k / 7) * Math.PI * 2;
    parts.push(
      // Rising inner blade...
      paint(flatFacet(new THREE.BoxGeometry(1.12, 0.06, 0.32)), "#ffffff")
        .translate(0.56, 0.03, 0)
        .rotateZ(0.14)
        .rotateY(yaw)
        .translate(0.8, 4.78, 0),
      // ...and the drooping outer blade pivoting at its tip — the
      // reference's arched silhouette, one tone darker so the arch
      // reads in two shades under the instance tint.
      paint(flatFacet(new THREE.BoxGeometry(1.2, 0.055, 0.3)), "#f1f1f1")
        .translate(0.6, 0, 0)
        .rotateZ(-0.5)
        .translate(1.12, 0.2, 0)
        .rotateY(yaw)
        .translate(0.8, 4.78, 0),
    );
  }
  return mergedOrThrow(parts);
})();

/** B3 · the saguaro: the desert's vertical accent — a 7-sided column
 *  with two staggered arms (riser + connector each) and sphere caps
 *  so every stem end closes clean. Painted white: the per-instance
 *  canopy tint IS the cactus green. Garden stature (~3.2 m at scale
 *  1): the first pass was squat (2.7 m trimmed to 0.8 scale) and
 *  read as a shrub from the 60-100 m the player crosses Sunspire at
 *  — the reference's saguaros are the islands' skyline. */
const streamCactusGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.CylinderGeometry(0.28, 0.34, 3.1, 7)), "#ffffff")
    .translate(0, 1.55, 0),
  paint(flatFacet(new THREE.SphereGeometry(0.28, 6, 4)), "#f6f6f6")
    .translate(0, 3.1, 0),
  // Right arm, high: connector out, riser up, cap.
  paint(flatFacet(new THREE.CylinderGeometry(0.13, 0.15, 0.66, 6)), "#f2f2f2")
    .rotateZ(Math.PI / 2)
    .translate(0.33, 1.95, 0),
  paint(flatFacet(new THREE.CylinderGeometry(0.13, 0.14, 1.3, 6)), "#ffffff")
    .translate(0.66, 2.6, 0),
  paint(flatFacet(new THREE.SphereGeometry(0.13, 6, 4)), "#f6f6f6")
    .translate(0.66, 3.22, 0),
  // Left arm, low and shorter — the classic staggered saguaro read.
  paint(flatFacet(new THREE.CylinderGeometry(0.115, 0.13, 0.56, 6)), "#f2f2f2")
    .rotateZ(Math.PI / 2)
    .translate(-0.29, 1.45, 0.06),
  paint(flatFacet(new THREE.CylinderGeometry(0.115, 0.125, 0.95, 6)), "#ffffff")
    .translate(-0.57, 1.9, 0.06),
  paint(flatFacet(new THREE.SphereGeometry(0.115, 6, 4)), "#f6f6f6")
    .translate(-0.57, 2.37, 0.06),
]);

/** B3 · the conifer's tier-1 silhouette: two cones + trunk, ~30
 *  triangles — the spire reads from the mid-range ring. §6: the
 *  trunk bakes the shared trunk tone, same as its tier-1 parent. */
const streamTreeSilhouetteConiferGeometry = mergedOrThrow([
  paint(
    flatFacet(new THREE.CylinderGeometry(0.15, 0.26, 1.5, 5)),
    PALETTE.landmarks.trunk,
  ).translate(0, 0.74, 0),
  paint(flatFacet(new THREE.ConeGeometry(1.3, 2.7, 6)), "#ffffff")
    .translate(0, 2.75, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.82, 1.9, 6)), "#f2f2f2")
    .translate(0, 4.05, 0),
]);

/** B3 · the palm's tier-1 silhouette: one leaning trunk + four fanned
 *  drooping blades (~20 triangles) — the vertical-plus-star read that
 *  separates an arid islet from a puff-treed one at range. §6: the
 *  trunk reads the palm family's tan (boulderSand), not bark. */
const streamTreeSilhouettePalmGeometry = (() => {
  const parts: THREE.BufferGeometry[] = [
    paint(
      flatFacet(new THREE.CylinderGeometry(0.13, 0.24, 4.1, 5)),
      PALETTE.landmarks.boulderSand,
    )
      .rotateZ(0.1)
      .translate(0.2, 2.02, 0),
  ];
  for (let k = 0; k < 4; k++) {
    const yaw = (k / 4) * Math.PI * 2 + 0.35;
    parts.push(
      paint(flatFacet(new THREE.BoxGeometry(1.35, 0.06, 0.26)), "#ffffff")
        .translate(0.65, 0, 0)
        .rotateZ(-0.42)
        .rotateY(yaw)
        .translate(0.4, 4.02, 0),
    );
  }
  return mergedOrThrow(parts);
})();

/** B3 · the cactus's tier-1 silhouette: a garden-scale column with
 *  the two staggered arm stubs (~16 triangles) — the vertical read
 *  that keeps Sunspire's mid-range islands a garden, not puff
 *  clones. */
const streamTreeSilhouetteCactusGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.CylinderGeometry(0.2, 0.24, 2.3, 5)), "#ffffff")
    .translate(0, 1.15, 0),
  paint(flatFacet(new THREE.BoxGeometry(0.5, 0.16, 0.16)), "#f2f2f2")
    .translate(0.42, 1.75, 0),
  paint(flatFacet(new THREE.BoxGeometry(0.16, 0.5, 0.16)), "#ffffff")
    .translate(0.62, 2.05, 0),
  paint(flatFacet(new THREE.BoxGeometry(0.42, 0.14, 0.14)), "#f2f2f2")
    .translate(-0.36, 1.35, 0.05),
  paint(flatFacet(new THREE.BoxGeometry(0.14, 0.42, 0.14)), "#ffffff")
    .translate(-0.56, 1.6, 0.05),
]);

/** 3-shard angular crystalline boulder cluster (`low-poly-3.png`). */
const streamBoulderGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.IcosahedronGeometry(1.08, 0)), "#ffffff")
    .scale(1.15, 0.92, 1.02),
  paint(flatFacet(new THREE.DodecahedronGeometry(0.74, 0)), "#e8e8e8")
    .rotateY(0.8)
    .translate(0.56, -0.14, 0.28),
  paint(flatFacet(new THREE.IcosahedronGeometry(0.64, 0)), "#f0f0f0")
    .rotateZ(0.45)
    .translate(-0.48, -0.18, -0.24),
]);

/** Clean, architectural `low-poly-3.png` 3D Angular Rock Monolith:
 *  a 5-sided sheared flat-plane rock block + 1 angled flanking wedge
 *  (only 28 large, crisp planar triangles — zero jagged micro-crumple!). */
export function buildChiseledCragGeometry(seed = 1): THREE.BufferGeometry {
  const buildCleanBlock = (
    sides: number,
    wScale: number,
    hScale: number,
    shearX: number,
    shearZ: number,
    salt: number,
    hex: string,
  ): THREE.BufferGeometry => {
    const verts: number[] = [];
    const idx: number[] = [];
    // Single clean base-to-crest wall ring (`rings = 1`) -> large flat rock faces!
    for (let r = 0; r <= 1; r++) {
      const v = r;
      const taper = 1.08 - v * 0.28;
      const yBase = (v - 0.36) * hScale;
      for (let s = 0; s < sides; s++) {
        const ang =
          (s / sides) * Math.PI * 2 +
          salt * 0.5 +
          (vtxHash(0, s, salt + 3) - 0.5) * 0.22;
        const rad = wScale * taper * (0.82 + 0.34 * vtxHash(0, s, salt + 17));
        const x = Math.cos(ang) * rad + v * shearX;
        const z = Math.sin(ang) * rad + v * shearZ;
        // Clean tilted top bevel plane (`low-poly-3.png` sheared slab top)
        const y = yBase + (r === 1 ? x * 0.22 - z * 0.16 : 0);
        verts.push(x, y, z);
      }
    }
    const topCenter = 2 * sides;
    verts.push(shearX * 0.9, 0.72 * hScale, shearZ * 0.9);
    const botCenter = topCenter + 1;
    verts.push(0, -0.4 * hScale, 0);

    for (let s = 0; s < sides; s++) {
      const sn = (s + 1) % sides;
      const a = s;
      const b = sn;
      const c = sides + s;
      const d = sides + sn;
      idx.push(a, c, b, b, c, d);
      idx.push(topCenter, d, c);
      idx.push(botCenter, a, b);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(idx);
    return paint(flatFacet(g), hex);
  };

  return mergedOrThrow([
    buildCleanBlock(5, 1.0, 2.1, 0.18, 0.24, seed * 13 + 1, "#ffffff"),
    buildCleanBlock(4, 0.68, 1.42, -0.12, 0.18, seed * 13 + 7, "#f2f1f8")
      .translate(0.58, -0.26, 0.2),
  ]);
}

const streamCragGeometry = buildChiseledCragGeometry(3);

// B1 · shoreline dressing: one merged cluster geometry per biome
// read — splayed reeds for the meadow and the autumn caldera, a
// leaning palm for the jungle and the desert, a slab-and-shard rock
// cluster for the fjord's glaciated shore. Painted neutrally so the
// per-instance world tint does the reading (the palm's trunk is
// pre-toned woody: a green tint must not turn it grass).
const shoreReedGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.ConeGeometry(0.05, 1.7, 4)), "#e8e2c8")
    .translate(0, 0.85, 0)
    .rotateZ(0.16)
    .translate(0.08, 0, 0.05),
  paint(flatFacet(new THREE.ConeGeometry(0.045, 1.35, 4)), "#efead2")
    .translate(0, 0.675, 0)
    .rotateZ(-0.22)
    .translate(-0.12, 0, -0.08),
  paint(flatFacet(new THREE.ConeGeometry(0.05, 1.5, 4)), "#e2dbc2")
    .translate(0, 0.75, 0)
    .rotateX(0.19)
    .translate(0.03, 0, 0.14),
  paint(flatFacet(new THREE.ConeGeometry(0.042, 1.1, 4)), "#eae4cc")
    .translate(0, 0.55, 0)
    .rotateZ(0.3)
    .translate(0.2, 0, 0.02),
  paint(flatFacet(new THREE.ConeGeometry(0.046, 1.45, 4)), "#e6dfc6")
    .translate(0, 0.725, 0)
    .rotateZ(-0.34)
    .translate(-0.22, 0, 0.04),
  paint(flatFacet(new THREE.ConeGeometry(0.06, 0.8, 4)), "#d8d2b8")
    .scale(1.6, 1, 1)
    .translate(0, 0.4, 0)
    .rotateZ(1.05),
]);

const shorePalmGeometry = mergedOrThrow([
  // §6 · the palm family's tan (boulderSand) — still pre-toned
  // against a green instance tint, now the same tone tier-0's palm
  // trunks read.
  paint(
    flatFacet(new THREE.CylinderGeometry(0.07, 0.14, 2.6, 5)),
    PALETTE.landmarks.boulderSand,
  )
    .translate(0, 1.3, 0)
    .rotateZ(0.22),
  paint(flatFacet(new THREE.ConeGeometry(0.15, 1.5, 4)), "#f2f2f2")
    .scale(1, 1, 0.22)
    .rotateZ(1.15)
    .rotateY(0)
    .translate(-0.5, 2.45, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.15, 1.4, 4)), "#ececec")
    .scale(1, 1, 0.22)
    .rotateZ(1.3)
    .rotateY(1.26)
    .translate(-0.5, 2.45, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.15, 1.45, 4)), "#f6f6f6")
    .scale(1, 1, 0.22)
    .rotateZ(1.22)
    .rotateY(2.51)
    .translate(-0.5, 2.45, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.15, 1.4, 4)), "#e8e8e8")
    .scale(1, 1, 0.22)
    .rotateZ(1.32)
    .rotateY(3.77)
    .translate(-0.5, 2.45, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.15, 1.5, 4)), "#f0f0f0")
    .scale(1, 1, 0.22)
    .rotateZ(1.18)
    .rotateY(5.03)
    .translate(-0.5, 2.45, 0),
  paint(flatFacet(new THREE.ConeGeometry(0.12, 0.9, 4)), "#fafafa")
    .scale(1, 1, 0.24)
    .rotateZ(0.35)
    .translate(-0.5, 2.62, 0),
]);

const shoreRockGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.BoxGeometry(1.05, 0.24, 0.72)), "#f0f0f0")
    .translate(0, 0.08, 0)
    .rotateY(0.3),
  paint(flatFacet(new THREE.IcosahedronGeometry(0.42, 0)), "#e8e8e8")
    .scale(1.1, 0.75, 0.95)
    .translate(0.3, 0.2, -0.18),
  paint(flatFacet(new THREE.IcosahedronGeometry(0.3, 0)), "#f4f4f4")
    .translate(-0.34, 0.14, 0.16)
    .rotateY(0.8),
  paint(flatFacet(new THREE.IcosahedronGeometry(0.2, 0)), "#eeeeee")
    .translate(-0.05, 0.3, 0.28),
]);

/** B1 · roster-keyged shoreline dressing: reeds for Windcrag and
 *  Starfall, palms for Canopyreach and Sunspire, rocks for
 *  Frostfjord — chosen by roster slot so every cycle keeps its
 *  biome's shore. */
export const STREAM_SHORE_GEOMETRY: THREE.BufferGeometry[] = [
  shoreReedGeometry,
  shorePalmGeometry,
  shorePalmGeometry,
  shoreRockGeometry,
  shoreReedGeometry,
];

/** Velvety matte flat-shaded PBR material for streamed props (§6:
 *  no roughness/metalness overrides — the paper defaults carry). */
export const streamPropMaterial = createLowPolyMaterial({
  vertexColors: true,
});
/** Shared prop geometries (module scope — one upload, every chunk). */
export const STREAM_GEOMETRY = {
  tree: streamTreeGeometry,
  treeSilhouette: streamTreeSilhouetteGeometry,
  treeConifer: streamConiferGeometry,
  treePalm: streamPalmGeometry,
  treeCactus: streamCactusGeometry,
  treeSilhouetteConifer: streamTreeSilhouetteConiferGeometry,
  treeSilhouettePalm: streamTreeSilhouettePalmGeometry,
  treeSilhouetteCactus: streamTreeSilhouetteCactusGeometry,
  boulder: streamBoulderGeometry,
  crag: streamCragGeometry,
} as const;

export { SPECIES_SCALE, SPECIES_COLLIDER };

// The Cloud-Ring portal's lane — scatter keeps clear of it (the ring
// must always read against open water; terrain already does, see
// lib/terrain.ts PORTAL_LANE). The downhill track's carved corridor
// guards the same way: nearTrack(x, z, TRACK_CLEARANCE)
// (lib/track.ts) keeps every ring's props off the benches, lips and
// rim paint.
const PORTAL_LANE = { x: RING.x, z: RING.z, clearance: 38 } as const;

// B1 · per-world scatter budgets: the roster's biomes read
// differently from altitude — the jungle is DENSE, the desert
// sparse-but-dramatic (rock gardens over lone palms), the fjord a
// taiga, the caldera an autumn forest. Windcrag keeps its shipped
// meadow baseline (the authored island reads through lib/props).
// Attempt caps scale with each target at the shipped acceptance
// ratios (~4× attempts per tree/boulder, ~6× per crag), and the
// loops yield just as often, so the stepped ~6 ms/frame build
// budget holds at any budget size. Keyed by roster slot — every
// cycle of the roster re-rolls the seed but keeps its biome's
// density, so a revisit reads as the same KIND of world.
const WORLD_DENSITY = [
  { trees: 48, boulders: 18, crags: 14 }, // Windcrag — meadow baseline
  { trees: 144, boulders: 26, crags: 14 }, // Canopyreach — jungle, 4×
  { trees: 26, boulders: 36, crags: 20 }, // Sunspire — desert, dramatic
  { trees: 66, boulders: 22, crags: 16 }, // Frostfjord — taiga
  { trees: 92, boulders: 20, crags: 14 }, // Starfall — autumn caldera
] as const;

function worldDensity(): (typeof WORLD_DENSITY)[number] {
  const n = WORLDS.length;
  return WORLD_DENSITY[
    ((getActiveIndex() % n) + n) % n
  ];
}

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

/** Per-instance tint: base color × lightness gain ± a hue lean
 *  (lib/props.ts's jitterTint pattern). Look-pass item 15: the lean
 *  is now one warm/cool dab — red nipped against blue, green left
 *  to carry the lightness — instead of independent channel noise,
 *  so a clump of instances reads as the painter's brush over a
 *  population, not per-plant static. */
function jitterTint(rand: () => number, base: THREE.Color): THREE.Color {
  const gain = 0.9 + rand() * 0.2;
  const warm = (rand() * 2 - 1) * 0.05;
  return new THREE.Color(
    base.r * gain * (1 + warm),
    base.g * gain,
    base.b * gain * (1 - warm),
  );
}

/** B3 · the conifer base tint: the world's canopy hue at ~⅔
 *  lightness (hue-preserving). The shape mix alone is invisible at
 *  crossing altitude — a 30 px tree shows crown form barely at all —
 *  so what must read at distance is the COLOR MOTTLE, and real
 *  forests read as dark spruce masses against bright deciduous. The
 *  conifers also skip the autumn accent entirely: staying deep green
 *  while the broadleaf answers the world's 30% accent mix is what
 *  makes them read as another species, from the air and up close. */
function coniferTintOf(canopy: THREE.Color): THREE.Color {
  return canopy.clone().multiplyScalar(0.66);
}

/** B3 · the per-world, per-elevation species mix (see TreeSpecies): a
 *  forest must read as a mixed population, not one cloned species.
 *  The roster's biomes each have a character — the fjord is a taiga
 *  (conifer-dominant, hearth-timber broadleaf only near the thaw),
 *  Sunspire a saguaro garden with oasis palms in the low wadi band,
 *  Canopyreach broadleaf-dense with river palms hugging the shore,
 *  and Windcrag/Starfall broadleaf with a CONIFER TREELINE whose
 *  share climbs with altitude exactly where a real treeline lives
 *  (t: 0 at the shore band, 1 at the local treeline). Draw counts are
 *  deterministic per chunk seed either way. The switch reads the
 *  ROSTER SLOT, not the raw cycle index — resolveWorld wraps and
 *  salts terrain seeds by the raw count, so a player two cycles in
 *  stands on Sunspire at index 7, and every species gate must answer
 *  slot 2 there, not the default branch. */
function pickTreeSpecies(
  worldIndex: number,
  h: number,
  snowLine: number,
  rand: () => number,
): TreeSpecies {
  const slot = ((worldIndex % WORLDS.length) + WORLDS.length) % WORLDS.length;
  const t = Math.max(0, Math.min(1, (h - 8) / Math.max(snowLine - 16, 12)));
  switch (slot) {
    case 1:
      // Jungle: banyan shelves everywhere; palms only the low band.
      return h < 14 && rand() < 0.16 ? "palm" : "broadleaf";
    case 2:
      // Desert: saguaro garden; oasis palms below the wadi rim, a
      // few drought-adapted broadleaf stragglers up-slope.
      return h < 10 && rand() < 0.5
        ? "palm"
        : rand() < 0.8
          ? "cactus"
          : "broadleaf";
    case 3:
      // Fjord taiga; the broadleaf share retreats with altitude.
      return rand() < 0.82 + 0.12 * t ? "conifer" : "broadleaf";
    default:
      // Windcrag & Starfall: broadleaf meadows with a conifer
      // treeline. The floor share (22%) keeps even the VALLEY
      // forests the player descends through reading as a mix at
      // crossing altitude — the first pass held it at 12% and the
      // lowlands read as clones again from 150 m — while the ramp
      // (→64% at the local treeline) puts the spires where a real
      // treeline lives.
      return rand() < 0.22 + 0.42 * t ? "conifer" : "broadleaf";
  }
}

/** B3 · per-species size normalization at scale 1: the conifer is the
 *  tall spire, the palm the medium lean, the cactus the vertical
 *  column. The conifer deliberately pokes ~1 m above the broadleaf
 *  canopy so the mix reads as CROWN TEXTURE from the air, not just
 *  at close range; the saguaro holds full stature — squat read as a
 *  shrub from the distances the player actually crosses the desert
 *  at. */
const SPECIES_SCALE: Record<TreeSpecies, number> = {
  broadleaf: 1,
  conifer: 1.12,
  palm: 0.92,
  cactus: 1.0,
};

/** B3 · per-species trunk collider half-height and radius at scale 1
 *  (metres). The broadleaf keeps its thick low trunk; the conifer is
 *  slimmer; the palm's base must catch the LEANING trunk so it is a
 *  touch wider; the cactus is solid nearly to its cap so taller. */
const SPECIES_COLLIDER: Record<TreeSpecies, { half: number; radius: number }> =
  {
    broadleaf: { half: 0.95, radius: 0.22 },
    conifer: { half: 1.0, radius: 0.18 },
    palm: { half: 1.0, radius: 0.3 },
    cactus: { half: 1.55, radius: 0.33 },
  };

/** Deterministic tree/boulder scatter for one tier-0 chunk, sliced across
 *  frames (yields every 4 candidates — each costs a handful of
 *  terrainHeight calls). On world 0's origin island every candidate cell
 *  within r < 340 is skipped PER-CELL — the authored scatter (lib/props.ts)
 *  owns the whole island, and a chunk-level skip would double-place trees
 *  on the island rim in boundary chunks. */
function* scatterChunkPropsSteps(
  x0: number,
  z0: number,
): Generator<void, { trees: TreeInstance[]; boulders: BoulderInstance[] }, void> {
  const trees: TreeInstance[] = [];
  const boulders: BoulderInstance[] = [];
  const activeIndex = getActiveIndex();
  const world = resolveWorld(activeIndex);
  const originIsland = activeIndex === 0;
  const canopy = new THREE.Color(world.palette.trees.canopy);
  const accent = new THREE.Color(world.palette.trees.accent);
  const coniferTint = coniferTintOf(canopy);
  const slate = new THREE.Color(world.palette.terrain.cliffSlate);
  const sand = new THREE.Color(world.palette.terrain.sand);
  const snowLine = world.terrain.snowLine;
  const density = worldDensity();
  // Seed the stream from the chunk's coordinates — the key's numbers
  // are the coords (`c<cx>,<cz>`), so hash those.
  const rng = chunkRng(world.seed, x0 | 0, z0 | 0);

  // Trees: flat shelves below the snowline, out of the water and the
  // portal lane — canopy-tinted, ~30% accent (autumn mixes, desert
  // palms, hearth timber reads through the per-world tints). The
  // per-world budget (B1, WORLD_DENSITY) sets both the target and
  // the attempt cap. The species rides the world + elevation mix
  // (B3, pickTreeSpecies) so the forest reads as a population.
  const treeBudget = density.trees;
  for (let k = 0; k < treeBudget * 4.2 && trees.length < treeBudget; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    const h = terrainHeight(x, z);
    if (h < 6 || h > Math.min(snowLine - 8, 220)) continue;
    if (groundNormalY(x, z) <= 0.72) continue;
    if (findTunnelAt(x, h + 2, z, 10)) continue;
    const species = pickTreeSpecies(activeIndex, h, snowLine, rng);
    trees.push({
      x,
      y: h - 0.06,
      z,
      rotY: rng() * Math.PI * 2,
      scale: (0.8 + rng() * 0.6) * SPECIES_SCALE[species],
      // Conifers render deep canopy green (coniferTintOf); the rest
      // keep the world's ~30% accent read (B3).
      tint:
        species === "conifer"
          ? jitterTint(rng, coniferTint)
          : jitterTint(rng, rng() < 0.3 ? accent : canopy),
      species,
    });
    if (k % 4 === 3) yield;
  }

  // Boulders: steep cells and shoreline shards — slate on the crags,
  // sand-tone at the shore. Same per-world budget scale (B1).
  const boulderBudget = density.boulders;
  for (let k = 0; k < boulderBudget * 4 && boulders.length < boulderBudget; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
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
      // Painted occlusion (look-pass item 13): ground-contact props
      // sit into the same pooled shadow as the terrain under them
      // (terrain.ts paintedOcclusion) — boulders, shore shards and
      // crags only. Tree crowns live in the light; a whole-crown
      // darkening would read as a tree in shadow, not contact.
      tint: jitterTint(rng, steep ? slate : sand).multiplyScalar(
        paintedOcclusion(h, ny),
      ),
    });
    if (k % 4 === 3) yield;
  }
  return { trees, boulders };
}

/** B1 · deterministic waterline dressing for one tier-0 chunk: the
 *  0.5–4 m shore band (hugging SEA_LEVEL 2.4 — some clusters read
 *  through the water, some sit on the wet sand where the foam would
 *  be). The band is a thin slice of most chunks, so attempts run 5×
 *  the budget; open-ocean chunks spend a few terrainHeight calls
 *  and finish immediately. Reuses the boulder instance shape (the
 *  clusters are per-axis scaled); no colliders, tier 0 only.
 *  Tints: waterlogged (riverBed) at the submerged edge, the biome's
 *  shore base (meadow reeds / palm canopy / fjord scree) above. */
function* scatterChunkShoreSteps(
  x0: number,
  z0: number,
): Generator<void, BoulderInstance[], void> {
  const shore: BoulderInstance[] = [];
  const active = getActiveIndex();
  const world = resolveWorld(active);
  const originIsland = active === 0;
  const slot = ((active % WORLDS.length) + WORLDS.length) % WORLDS.length;
  const pal = world.palette;
  const base = new THREE.Color(
    slot === 1 || slot === 2
      ? pal.trees.canopy
      : slot === 3
        ? pal.terrain.scree
        : pal.terrain.meadowLush,
  );
  const wet = new THREE.Color(pal.terrain.riverBed);
  const rng = chunkRng(world.seed ^ 0x50ce, x0 | 0, z0 | 0);
  const budget = 26;
  for (let k = 0; k < budget * 5 && shore.length < budget; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    const h = terrainHeight(x, z);
    if (h < 0.5 || h > 4) continue;
    if (groundNormalY(x, z) <= 0.6) continue;
    if (findTunnelAt(x, h + 2, z, 8)) continue;
    shore.push({
      x,
      y: h - 0.12,
      z,
      rotY: rng() * Math.PI * 2,
      sx: 0.7 + rng() * 0.75,
      sy: 0.7 + rng() * 0.7,
      sz: 0.7 + rng() * 0.75,
      // Painted occlusion (item 13): the waterline clusters sit into
      // the shore band's pooled wash — flats by the gate above, so
      // the hollow note alone applies.
      tint: jitterTint(rng, h < 1.4 ? wet : base).multiplyScalar(
        paintedOcclusion(h),
      ),
    });
    if (k % 4 === 3) yield;
  }
  return shore;
}

/** Deterministic tier-1 SILHOUETTE tree scatter (B1): the tier-0
 *  tree rules — water, slope, snowline, portal lane, tunnels, the
 *  origin island's authored radius — at a silhouette budget (~30%
 *  of the world's tier-0 density, scaled a touch larger so the
 *  mid-range islands read treed from the glide). No colliders,
 *  ever: the tier-0 ring stays the only physics ring. */
function* scatterTier1TreesSteps(
  x0: number,
  z0: number,
): Generator<void, TreeInstance[], void> {
  const trees: TreeInstance[] = [];
  const activeIndex = getActiveIndex();
  const world = resolveWorld(activeIndex);
  const originIsland = activeIndex === 0;
  const canopy = new THREE.Color(world.palette.trees.canopy);
  const accent = new THREE.Color(world.palette.trees.accent);
  const coniferTint = coniferTintOf(canopy);
  const snowLine = world.terrain.snowLine;
  const budget = Math.round(worldDensity().trees * 0.3);
  // A distinct salt from the tier-0 props (no salt) and the crags
  // (0x51f3) so the rings never alias each other's placements.
  const rng = chunkRng(world.seed ^ 0x71ee, x0 | 0, z0 | 0);
  for (let k = 0; k < budget * 4.2 && trees.length < budget; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    const h = terrainHeight(x, z);
    if (h < 6 || h > Math.min(snowLine - 8, 220)) continue;
    if (groundNormalY(x, z) <= 0.72) continue;
    if (findTunnelAt(x, h + 2, z, 10)) continue;
    // The species must MATCH tier-0's mix: the silhouette ring and
    // the detail ring swap at the seam, so a puff where a spire
    // stood would pop at the handoff (B3).
    const species = pickTreeSpecies(activeIndex, h, snowLine, rng);
    trees.push({
      x,
      y: h - 0.06,
      z,
      rotY: rng() * Math.PI * 2,
      scale: (1.0 + rng() * 0.8) * SPECIES_SCALE[species],
      // Match tier-0's species tint exactly — the rings swap at the
      // seam, so a bright silhouette where a dark spire stood would
      // pop at the handoff (B3).
      tint:
        species === "conifer"
          ? jitterTint(rng, coniferTint)
          : jitterTint(rng, rng() < 0.3 ? accent : canopy),
      species,
    });
    if (k % 4 === 3) yield;
  }
  return trees;
}

/** A3 · far-field archipelago flora — the tier-2 dressing pass. Tier
 *  0/1 already dress every island near the player (the chunk scatter
 *  above), but tier-2 tiles carry `trees: null` today, so every island
 *  beyond ~480 m reads as bare terrain — the whole far archipelago as
 *  seen from the origin island and the 3 km spawn descent (the
 *  `low-poly.png` reference dresses every islet). This scatter runs
 *  INSIDE the tier-2 tile build so far-field flora rides the same
 *  streaming handoff as the mesh: props are grounded on the tile's
 *  own chord grid (sampleChordGrid — exact on the rendered surface,
 *  gated |curve − chord| ≤ 0.8 m), and they vanish with the tile when
 *  it upgrades to tier-1/0 chunks — the chunk props take over at the
 *  same seam, so nothing doubles and nothing pops through.
 *
 *  Per island intersecting the tile: ~10 canopy trees (the shelf
 *  band), ~6 accent-tinted shore trees (the beach band — the tier-0
 *  "desert palms" precedent), ~6 boulders (shore shards + steep
 *  crags), budgets split by the tile's share of the island's bbox so
 *  straddling islands dress coherently across their 2–4 tiles. World
 *  0's origin island is skipped entirely (r < 470) — its static
 *  authored flora renders at every distance and already owns the
 *  look. No colliders, ever: tier-2 props are gone before the player
 *  arrives. */
function* scatterFarFieldPropsSteps(
  x0: number,
  z0: number,
  size: number,
  grid: Float64Array,
  n: number,
): Generator<void, { trees: TreeInstance[]; boulders: BoulderInstance[] }, void> {
  const trees: TreeInstance[] = [];
  const boulders: BoulderInstance[] = [];
  const active = getActiveIndex();
  // The roster SLOT for species gates — the raw cycle count salts
  // seeds (resolveWorld) but every per-world species decision below
  // must answer the biome, i.e. the wrapped slot (a player two
  // cycles deep stands on Sunspire at raw index 7).
  const slot = ((active % WORLDS.length) + WORLDS.length) % WORLDS.length;
  const world = resolveWorld(active);
  const canopy = new THREE.Color(world.palette.trees.canopy);
  const accent = new THREE.Color(world.palette.trees.accent);
  const coniferTint = coniferTintOf(canopy);
  const slate = new THREE.Color(world.palette.terrain.cliffSlate);
  const sand = new THREE.Color(world.palette.terrain.sand);
  const snowLine = world.terrain.snowLine;
  const site = streamedLandmarkSite();
  const rng = chunkRng(world.seed ^ 0x8a1f, x0 | 0, z0 | 0);
  const cell = size / (n - 1);
  const chordAt = (x: number, z: number): number =>
    sampleChordGrid(grid, n, (x - x0) / cell, (z - z0) / cell);
  // Chord-plane slope (normal-y): free finite differences on the tile's
  // own grid — no terrainHeight probes. The divergence gate below
  // bounds the chord-vs-curve error, so chord slope ≈ ground slope.
  const chordNy = (x: number, z: number): number => {
    const e = 2;
    const dx = (chordAt(x + e, z) - chordAt(x - e, z)) / (2 * e);
    const dz = (chordAt(x, z + e) - chordAt(x, z - e)) / (2 * e);
    return 1 / Math.hypot(dx, dz, 1);
  };

  // The island walk: the 3×3 lattice cells around the tile's centre
  // (the terrainHeight max-composition's own neighbourhood), plus the
  // streamed origin island on worlds > 0. World 0's origin island is
  // deliberately absent — the static flora owns it.
  const midX = x0 + size / 2;
  const midZ = z0 + size / 2;
  const ci = Math.floor(midX / ISLAND_CELL);
  const cj = Math.floor(midZ / ISLAND_CELL);
  const islands: Array<{ cx: number; cz: number; radius: number }> = [];
  for (let j = cj - 1; j <= cj + 1; j++) {
    for (let i = ci - 1; i <= ci + 1; i++) {
      if (i === 0 && j === 0) continue;
      const p = islandParams(i, j);
      if (p.radius > 0) islands.push({ cx: p.cx, cz: p.cz, radius: p.radius });
    }
  }
  if (active !== 0) {
    const o = originIslandParams();
    islands.push({ cx: o.cx, cz: o.cz, radius: o.radius });
  }

  for (const isl of islands) {
    // The tile's share of the island's bbox — the soft budget split
    // for islands straddling 2–4 tiles (bbox math is exact and
    // deterministic; it mildly over-splits corner tiles, which the
    // attempt caps absorb).
    const bx0 = Math.max(x0, isl.cx - isl.radius);
    const bx1 = Math.min(x0 + size, isl.cx + isl.radius);
    const bz0 = Math.max(z0, isl.cz - isl.radius);
    const bz1 = Math.min(z0 + size, isl.cz + isl.radius);
    if (bx1 <= bx0 || bz1 <= bz0) continue;
    const share = ((bx1 - bx0) * (bz1 - bz0)) / (Math.PI * isl.radius * isl.radius);
    const bands: Array<{
      budget: number;
      kind: "tree" | "palm" | "boulder";
    }> = [
      { budget: 10 * share, kind: "tree" },
      { budget: 6 * share, kind: "palm" },
      { budget: 6 * share, kind: "boulder" },
    ];
    for (const band of bands) {
      let placed = 0;
      for (let k = 0; k < band.budget * 5 && placed < band.budget; k++) {
        const x = bx0 + rng() * (bx1 - bx0);
        const z = bz0 + rng() * (bz1 - bz0);
        // Cheap guards first (no terrain math).
        if (Math.hypot(x - isl.cx, z - isl.cz) > isl.radius * 0.98) continue;
        if (active === 0 && x * x + z * z < 470 * 470) continue;
        if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
          continue;
        if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
        if (site && Math.hypot(x - site.x, z - site.z) < site.clear) continue;
        // Ground truth: the tile's chord (free) vs the curve (one
        // terrainHeight call) — accept only where they agree, so the
        // prop sits on the surface the tile actually renders.
        const ch = chordAt(x, z);
        const h = terrainHeight(x, z);
        if (Math.abs(h - ch) > 0.8) continue;
        const ny = chordNy(x, z);
        if (band.kind === "tree") {
          if (h < 6 || h > Math.min(snowLine - 8, 220)) continue;
          if (ny <= 0.75) continue;
          if (findTunnelAt(x, h + 2, z, 10)) continue;
          const species = pickTreeSpecies(active, h, snowLine, rng);
          trees.push({
            x,
            y: ch - 0.06,
            z,
            rotY: rng() * Math.PI * 2,
            scale: (1.0 + rng() * 0.8) * SPECIES_SCALE[species],
            tint: jitterTint(rng, species === "conifer" ? coniferTint : canopy),
            species,
          });
        } else if (band.kind === "palm") {
          if (h < 2.6 || h > 7.4) continue;
          if (ny <= 0.58) continue;
          // B3: the beach band's species follows the world so the far
          // ring never disagrees with the near ring at the seam — the
          // jungle and desert keep true leaning palms (the accent
          // tint reads sun-bleached fronds), the fjord gets the
          // accent-tinted conifer instead (a golden larch on the
          // thaw gravel — palms would pop into taiga at the tier-1
          // handoff), and the temperate worlds draw their own mix.
          const shoreSpecies: TreeSpecies =
            slot === 3
              ? "conifer"
              : slot === 1 || slot === 2
                ? "palm"
                : pickTreeSpecies(active, h, snowLine, rng);
          trees.push({
            x,
            y: ch - 0.12,
            z,
            rotY: rng() * Math.PI * 2,
            scale: (1.0 + rng() * 0.7) * SPECIES_SCALE[shoreSpecies],
            tint: jitterTint(rng, accent),
            species: shoreSpecies,
          });
        } else {
          if (h < -1.0 || h > snowLine + 4) continue;
          if (ny < 0.44) continue;
          const steep = ny < 0.72;
          if (!steep && h > 8) continue;
          const sx = 0.75 + rng() * 1.3;
          const sy = sx * (steep && rng() < 0.2 ? 1.35 + rng() * 0.85 : 0.55 + rng() * 0.4);
          const sz = sx * (0.65 + rng() * 0.65);
          const lowH = Math.min(
            ch,
            chordAt(x + sx * 0.6, z),
            chordAt(x - sx * 0.6, z),
            chordAt(x, z + sz * 0.6),
            chordAt(x, z - sz * 0.6),
          );
          boulders.push({
            x,
            y: h * 0.45 + lowH * 0.55 - 0.14 * sy,
            z,
            rotY: rng() * Math.PI * 2,
            sx,
            sy,
            sz,
            // Painted occlusion (item 13) — the same factor as
            // tier-0's boulders, so the far ring hands off to the
            // chunk ring without a tone pop at the seam.
            tint: jitterTint(rng, steep ? slate : sand).multiplyScalar(
              paintedOcclusion(h, ny),
            ),
          });
        }
        placed++;
        if (k % 4 === 3) yield;
      }
      if (placed < band.budget) yield;
    }
  }
  return { trees, boulders };
}

/** Deterministic 3D `low-poly-3.png` cliff-crag massif scatter on steep
 *  mountain flanks & alpine ridges for streamed archipelago islands
 *  (Tier 0 & Tier 1; World 0's origin island uses authored
 *  CLIFF_OUTCROPS). Sliced across frames like the prop scatter.
 *  Slope window reaches down to ny 0.62 so mid-steep flanks (trees
 *  stop at 0.75 — crags are the only mountain dressing there) read
 *  dressed from a glide, not just the sheer faces. */
function* scatterChunkCragsSteps(
  x0: number,
  z0: number,
): Generator<void, BoulderInstance[], void> {
  const crags: BoulderInstance[] = [];
  const world = resolveWorld(getActiveIndex());
  const originIsland = getActiveIndex() === 0;
  const cliffSlate = new THREE.Color(world.palette.terrain.cliffSlate);
  const cliffHigh = new THREE.Color(world.palette.terrain.cliffHigh);
  const rng = chunkRng(world.seed ^ 0x51f3, x0 | 0, z0 | 0);
  // The crag budget rides the same per-world density (B1) — the
  // desert's spires and the fjord's basalt stacks scale with it.
  const cragBudget = worldDensity().crags;

  for (let k = 0; k < cragBudget * 6 && crags.length < cragBudget; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    const h = terrainHeight(x, z);
    if (h < 16 || h > 2400) continue;
    if (findTunnelAt(x, h + 2, z, 14)) continue;
    const e = 1.5;
    const gx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
    const gz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
    const len = Math.hypot(gx, gz, 1);
    const ny = 1 / len;
    if (ny > 0.62) continue;

    const nx = -gx / len;
    const nz = -gz / len;
    const outwardYaw = Math.atan2(nx, nz) + (rng() - 0.5) * 0.3;
    const sx = 3.8 + rng() * 3.6;
    const sy = 4.4 + rng() * 5.2;
    const sz = 3.2 + rng() * 3.0;
    const base = h > 62 ? cliffHigh : cliffSlate;
    crags.push({
      x: x - nx * (sz * 0.56),
      y: h - sy * 0.32,
      z: z - nz * (sz * 0.56),
      rotY: outwardYaw,
      sx,
      sy,
      sz,
      // Painted occlusion (item 13): the crag's foot sits into the
      // wall-base shadow of the flank it leans on.
      tint: jitterTint(rng, base).multiplyScalar(paintedOcclusion(h, ny)),
    });
    if (k % 4 === 3) yield;
  }
  return crags;
}
