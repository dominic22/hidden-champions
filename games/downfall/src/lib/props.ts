// Seeded, deterministic scatter for Windcrag (design §4.4,
// .opencode/design/downfall-world/design.md): fixed counts — 240 clump
// canopy trees + 65 umbrella trees + 185 boulders + 14 clouds = 504
// ≤ 530 — from mulberry32 streams per type, rooted at the design's
// seed (2026 clump trees, 2027 umbrella, 2028 boulders, 2029 clouds)
// so every reload scatters identically. Accept rules read the analytic
// terrain (height bands + finite-difference slope); clearance rules
// keep the bridge span and the landmark anchors (§4.3) clean. The
// spawn column only matters for clouds (75 m around (0, −10)) — the
// freefall lands in the open riverbed below. Client-only (the scene
// mounts with ssr: false) — no hydration surface.
import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { WORLD, cx, terrainHeight } from "@/lib/terrain";

const ATTEMPT_CAP = 20000;
/** Ground-scatter bound: the heightfield spans WORLD.size, but the
 * landmass falls into open sea beyond r ≈ 257–279 — ground props stay
 * inside the island proper (the falloff ring is under water). */
const BOUND = WORLD.size / 2 - 20;

/** The terrain normal's y component (1 m finite differences): 1 on a
 * flat shelf, → 0 on a sheer facet. */
function groundNormalY(x: number, z: number): number {
  const e = 1;
  const dx =
    (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const dz =
    (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  return 1 / Math.hypot(dx, dz, 1);
}

/** Chasm Bridge clearance (§4.3 span: z 88, |x| ≤ 56): ground props
 * keep 20 m clear so the A-frames, trail heads and the fly-under read. */
function inBridgeClearance(x: number, z: number): boolean {
  return Math.abs(z - 88) < 20 && Math.abs(x) < 76;
}

/** Landmark anchors (§4.3): 15 m clearance so the authored POIs sit
 * clean on their shelves. */
const LANDMARKS: ReadonlyArray<readonly [number, number]> = [
  [-86, 128], // Cliffside Bastion shelf
  [88, 114], // Trader Outpost plateau
  [46, 205], // Sailor's Tinker Cove tavern
  [cx(148), 148], // Canyon Stone Arch riverbed
];
function inLandmarkClearance(x: number, z: number): boolean {
  return LANDMARKS.some(([lx, lz]) => Math.hypot(x - lx, z - lz) < 15);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per-instance tint: a base color × lightness gain ± a small
 * per-channel lean that reads as hue jitter. instanceColor multiplies
 * the geometry's vertex colors (linear space — THREE.Color from a hex
 * already holds linear values). */
function jitterTint(
  rand: () => number,
  base: THREE.Color,
  spread = 0.02,
): THREE.Color {
  const gain = 0.92 + rand() * 0.16;
  const lean = () => 1 + (rand() * 2 - 1) * spread;
  return new THREE.Color(
    base.r * gain * lean(),
    base.g * gain * lean(),
    base.b * gain * lean(),
  );
}

/** Near-white gain multiplier — the paint stays in the geometry. */
function gainTint(rand: () => number, spread = 0.015): THREE.Color {
  const gain = 0.92 + rand() * 0.16;
  const lean = () => 1 + (rand() * 2 - 1) * spread;
  return new THREE.Color(gain * lean(), gain * lean(), gain * lean());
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
export interface CloudInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  tint: THREE.Color;
}

// Clump canopy trees (§4.4): flat shelves only (normal.y > 0.78) in the
// 8–110 m band — lower meadows tint emerald, mid/upper terraces tint
// golden-ochre. Base sunk 0.06 m, uniform scale 0.75–1.3.
function scatterClumpTrees(): TreeInstance[] {
  const rand = mulberry32(2026);
  const emerald = new THREE.Color(PALETTE.landmarks.treeEmerald);
  const ochre = new THREE.Color(PALETTE.landmarks.treeOchre);
  const out: TreeInstance[] = [];
  let attempts = 0;
  while (out.length < 240 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 8 || h >= 110) continue;
    if (groundNormalY(x, z) <= 0.78) continue;
    out.push({
      x,
      y: h - 0.06,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.55,
      tint: jitterTint(rand, h < 42 ? emerald : ochre),
    });
  }
  return out;
}

// Umbrella / mushroom valley trees (§4.4): the moist canyon floor and
// riverbanks — 4.5–28 m, within 68 m of the river spine. The geometry
// is ~4.8 m tall; instance scale spans the design's 4.5–8.5 m.
function scatterUmbrellaTrees(): TreeInstance[] {
  const rand = mulberry32(2027);
  const out: TreeInstance[] = [];
  let attempts = 0;
  while (out.length < 65 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (Math.abs(x - cx(z)) >= 68) continue;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 4.5 || h >= 28) continue;
    out.push({
      x,
      y: h - 0.06,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.95 + rand() * 0.8,
      tint: gainTint(rand),
    });
  }
  return out;
}

// Boulders & crag spires (§4.4): slate and sandstone shards on steep
// cells (normal.y < 0.7), within 10 m of one (cliff bases), and on the
// shore band above the sea floor (−2 < h < 6 — deep water is skipped).
// ~15% of the cliff-face stones stretch into tall spires. Slate
// dominates the cliff faces, sandstone the shore.
function scatterBoulders(): BoulderInstance[] {
  const rand = mulberry32(2028);
  const slate = new THREE.Color(PALETTE.landmarks.boulderSlate);
  const sand = new THREE.Color(PALETTE.landmarks.boulderSand);
  const out: BoulderInstance[] = [];
  let attempts = 0;
  while (out.length < 185 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    const steep = groundNormalY(x, z) < 0.7;
    const nearSteep =
      !steep &&
      (groundNormalY(x + 10, z) < 0.7 ||
        groundNormalY(x - 10, z) < 0.7 ||
        groundNormalY(x, z + 10) < 0.7 ||
        groundNormalY(x, z - 10) < 0.7);
    if (!steep && !nearSteep && !(h > -2 && h < 6)) continue;
    const sx = 0.6 + rand() * 1.1;
    const sy = sx *
      (steep && rand() < 0.15
        ? 1.3 + rand() * 0.9
        : 0.5 + rand() * 0.35);
    const sz = sx * (0.6 + rand() * 0.7);
    const base = steep
      ? rand() < 0.75
        ? slate
        : sand
      : rand() < 0.6
        ? sand
        : slate;
    // ~60% sunk: the center sits at terrain + 0.4 · sy.
    out.push({
      x,
      y: h + 0.4 * sy,
      z,
      rotY: rand() * Math.PI * 2,
      sx,
      sy,
      sz,
      tint: jitterTint(rand, base, 0),
    });
  }
  return out;
}

// Drifting faceted clouds (§4.4): 14 multi-lobe blobs at 195–315 m —
// below the 342 m spawn, so the freefall descends past the layer —
// scattered ±580 with a 75 m clearance around the spawn column
// (0, −10). Drift (west, 0.45 m/s) and the ±780 wrap live in
// props.tsx; the wrap point never re-enters the spawn column.
function scatterClouds(): CloudInstance[] {
  const rand = mulberry32(2029);
  const out: CloudInstance[] = [];
  let attempts = 0;
  while (out.length < 14 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * 580;
    const z = (rand() * 2 - 1) * 580;
    if (Math.hypot(x, z + 10) < 75) continue;
    out.push({
      x,
      y: 195 + rand() * 120,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 6 + rand() * 8,
      tint: gainTint(rand, 0),
    });
  }
  return out;
}

export const CLUMP_TREES = scatterClumpTrees();
export const UMBRELLA_TREES = scatterUmbrellaTrees();
export const BOULDERS = scatterBoulders();
export const CLOUDS = scatterClouds();
