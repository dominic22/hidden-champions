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
//   tier 0 (d ≤ 3):   160 m chunks, 64 segments — 2.5 m cells, the
//                     landed/walked world; collider + registry + props.
//   tier 1 (d ≤ 4):   160 m chunks, 32 segments — silhouettes in the
//                     fog band.
//   tier 2 (tiles):   320 m tiles (2×2 chunk groups), 32 segments —
//                     far shorelines out to ~2 km, where the fog is
//                     ≥ 89% and the sea skirt takes over.
// Segment counts divide the tier-0 grid (64 = 2·32, 10 m = 4·2.5 m)
// so tier boundaries share vertices — cracks stay sub-metre and
// fog-softened. Colliders span only the uniform tier-0 ring: no
// physics seams.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial } from "@/lib/palette";
import {
  faceColor,
  registerSurface,
  terrainHeight,
  trailDistance,
  unregisterSurface,
  type SurfaceGrid,
} from "@/lib/terrain";
import { findTunnelAt, isInsideTunnelCutout } from "@/lib/tunnels";
import { getActiveIndex, resolveWorld, RING } from "@/lib/worlds";

/** Chunk edge in metres (tiers 0 and 1). */
export const CHUNK = 160;
/** Tier-2 tile edge (2×2 chunk groups). */
export const TILE = 320;
/** Segments per tier (index = tier):
 *  - Tier 0 (160 m, d ≤ 3 -> ±560 m): 64 segs = 2.5 m crisp facets across the entire 3 km massif
 *  - Tier 1 (160 m, d ≤ 4 -> ±720 m): 32 segs = 5.0 m mid-range islands
 *  - Tier 2 (320 m tiles): 32 segs = 10.0 m horizon spires (16 per 160 m) */
export const TIER_SEGMENTS = [64, 32, 32] as const;
/** Physics collider + analytic SurfaceGrid resolution on Tier-0. */
export const COLLIDER_SEGMENTS = 64;
/** Chebyshev CHUNK radius for tier 0 and 1. */
export const CHUNK_RADIUS = [3, 4] as const;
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
  /** Tier 0 only: the exact chord grid for the analytic landing registry. */
  grid: SurfaceGrid | null;
  /** Tier 0 only: local-space vertex & index buffers for Rapier's
   *  `TrimeshCollider` (with tunnel entrance/exit portals cut out!). */
  colliderVertices: Float32Array | null;
  colliderIndices: Uint32Array | null;
  /** Tier 0 only: deterministic scatter instances. */
  trees: TreeInstance[] | null;
  boulders: BoulderInstance[] | null;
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

/** Build one patch of any tier: high-craft low-poly terrain (`low-poly-3.png`,
 *  `low-poly-2.png`) with COLLIDER_SEGMENTS physics chords on Tier 0,
 *  high-resolution visual vertices (96 / 48 / 48), subtle tangential jitter,
 *  and crease/ridge-aligned quad triangulation so mountain arêtes & planar
 *  Voronoi rock creases read razor-sharp without sawtooth grid artifacts! */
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
    }
  }

  // Regular visual height sample + discrete Laplacian |∇²h| for crease snapping
  const grid = new Float64Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      grid[j * n + i] = terrainHeight(x0 + j * cell, z0 + i * cell);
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
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  if (tier === 2) {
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
      trees: null,
      boulders: null,
      crags: null,
    };
  }

  if (tier === 1) {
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
      trees: null,
      boulders: null,
      crags: scatterChunkCrags(x0, z0),
    };
  }

  const surface: SurfaceGrid = {
    x0,
    z0,
    cell: physCell,
    n: physN,
    heights: physGrid!,
  };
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
    colliderVertices: vPos,
    colliderIndices: trimmedIndices,
    trees,
    boulders,
    crags: scatterChunkCrags(x0, z0),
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
 *  so every triangle facet catches warm golden light & cool lavender shade. */
const streamTreeGeometry = mergedOrThrow([
  paint(flatFacet(new THREE.CylinderGeometry(0.14, 0.28, 2.25, 6)), "#7a5842")
    .translate(0, 1.08, 0)
    .rotateZ(0.09),
  paint(flatFacet(new THREE.CylinderGeometry(0.06, 0.12, 0.9, 5)), "#7a5842")
    .rotateZ(-0.62)
    .translate(0.28, 1.65, 0.05),
  paint(flatFacet(new THREE.CylinderGeometry(0.055, 0.1, 0.8, 5)), "#7a5842")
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

/** Velvety matte flat-shaded PBR material for streamed props. */
export const streamPropMaterial = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.88,
  metalness: 0.01,
});
/** Shared prop geometries (module scope — one upload, every chunk). */
export const STREAM_GEOMETRY = {
  tree: streamTreeGeometry,
  boulder: streamBoulderGeometry,
  crag: streamCragGeometry,
} as const;

// The Cloud-Ring portal's lane — scatter keeps clear of it (the ring
// must always read against open water; terrain already does, see
// lib/terrain.ts PORTAL_LANE).
const PORTAL_LANE = { x: RING.x, z: RING.z, clearance: 38 } as const;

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
    if (h < 6 || h > Math.min(snowLine - 8, 220)) continue;
    if (groundNormalY(x, z) <= 0.72) continue;
    if (findTunnelAt(x, h + 2, z, 10)) continue;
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

/** Deterministic 3D `low-poly-3.png` cliff-crag massif scatter on steep
 *  mountain flanks & alpine ridges for streamed archipelago islands
 *  (Tier 0 & Tier 1; World 0's origin island uses authored CLIFF_OUTCROPS). */
function scatterChunkCrags(x0: number, z0: number): BoulderInstance[] {
  const crags: BoulderInstance[] = [];
  const world = resolveWorld(getActiveIndex());
  const originIsland = getActiveIndex() === 0;
  const cliffSlate = new THREE.Color(world.palette.terrain.cliffSlate);
  const cliffHigh = new THREE.Color(world.palette.terrain.cliffHigh);
  const rng = chunkRng(world.seed ^ 0x51f3, x0 | 0, z0 | 0);

  for (let k = 0; k < 56 && crags.length < 9; k++) {
    const x = x0 + rng() * CHUNK;
    const z = z0 + rng() * CHUNK;
    if (originIsland && x * x + z * z < 340 * 340) continue;
    if (Math.hypot(x - PORTAL_LANE.x, z - PORTAL_LANE.z) < PORTAL_LANE.clearance)
      continue;
    const h = terrainHeight(x, z);
    if (h < 16 || h > 2400) continue;
    if (findTunnelAt(x, h + 2, z, 14)) continue;
    const e = 1.5;
    const gx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
    const gz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
    const len = Math.hypot(gx, gz, 1);
    const ny = 1 / len;
    if (ny > 0.48) continue;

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
      tint: jitterTint(rng, base),
    });
  }
  return crags;
}
