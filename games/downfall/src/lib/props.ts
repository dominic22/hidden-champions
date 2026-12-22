// Seeded, deterministic prop placement for Larkfell (design §6,
// .opencode/design/downfall-world/design.md): fixed counts, a spawn/glide
// corridor exclusion so the first attention beat reads clean, band-aware
// accept rules that share BANDS with terrainColor, and a mulberry32 stream
// with a fixed seed so every reload scatters identically. Client-only
// (the scene mounts with ssr: false) — no hydration surface.
import * as THREE from "three";

import { BANDS } from "@/lib/palette";
import { WORLD, terrainHeight } from "@/lib/terrain";

const ATTEMPT_CAP = 20000;
/** Scatter bound: the heightfield spans WORLD.size; tall props stay inside
 * the reachable play area (the glider clamps to the same bound). */
const BOUND = WORLD.size / 2 - 20;

// Spawn column / initial glide corridor (§6.1): the glider spawns at
// [0, 300, 0] over the massif and flies +z at 24 m/s — 200 m ≈ 8.3 s is
// the full first attention beat, 40 m half-width covers steering drift.
function inCorridor(x: number, z: number) {
  return Math.abs(x) < 40 && z >= 0 && z <= 200;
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

// Per-instance tint (§6.2–6.4): a near-white multiplier for instanceColor
// — lightness gain, plus a per-channel lean that reads as slight hue
// jitter. instanceColor multiplies the geometry's vertex colors.
function tint(
  rand: () => number,
  gainMin: number,
  gainMax: number,
  spread: number,
) {
  const gain = gainMin + rand() * (gainMax - gainMin);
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

// Conifers (§6.2): the forest band (plus the upper grass at 30%), base
// sunk 0.06 m, uniform scale 0.75–1.3.
function scatterTrees(): TreeInstance[] {
  const rand = mulberry32(1337);
  const out: TreeInstance[] = [];
  let attempts = 0;
  while (out.length < 440 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inCorridor(x, z)) continue;
    const h = terrainHeight(x, z);
    const inForest = h >= BANDS.grass && h < BANDS.forest;
    const upperGrass = h >= 8 && h < BANDS.grass && rand() < 0.3;
    if (!inForest && !upperGrass) continue;
    out.push({
      x,
      y: h - 0.06,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.55,
      tint: tint(rand, 0.92, 1.08, 0.015),
    });
  }
  return out;
}

// Boulders (§6.3): the rock band plus blend probabilities into forest and
// shore; non-uniform scale, ~60% sunk (center at terrain + 0.4 · sy).
function scatterBoulders(): BoulderInstance[] {
  const rand = mulberry32(1338);
  const out: BoulderInstance[] = [];
  let attempts = 0;
  while (out.length < 140 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inCorridor(x, z)) continue;
    const h = terrainHeight(x, z);
    // §6.3: rock band [22, 30) unconditional; forest blend [15, 22) at
    // 50%; shore stones [4, 8) at 10%. h < BANDS.rock keeps the snowcap
    // (≥ 30) clean.
    const inRock = h >= BANDS.forest && h < BANDS.rock;
    const inForest = h >= 15 && h < BANDS.forest && rand() < 0.5;
    const atShore = h >= 4 && h < 8 && rand() < 0.1;
    if (!inRock && !inForest && !atShore) continue;
    const sx = 0.6 + rand();
    const sy = sx * (0.5 + rand() * 0.35);
    const sz = sx * (0.6 + rand() * 0.7);
    out.push({
      x,
      y: h + 0.4 * sy,
      z,
      rotY: rand() * Math.PI * 2,
      sx,
      sy,
      sz,
      tint: tint(rand, 0.9, 1.1, 0),
    });
  }
  return out;
}

// Clouds (§6.4): 10 blobs drifting at 150–250 m — below the spawn, the
// glide descends through the layer. Wider exclusion than the ground
// corridor (blobs are 6–14 m wide).
function scatterClouds(): CloudInstance[] {
  const rand = mulberry32(1339);
  const out: CloudInstance[] = [];
  let attempts = 0;
  while (out.length < 10 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * 480;
    const z = (rand() * 2 - 1) * 480;
    if (Math.abs(x) < 70 && z >= -80 && z <= 240) continue;
    out.push({
      x,
      y: 150 + rand() * 100,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 6 + rand() * 8,
      tint: tint(rand, 0.96, 1.04, 0),
    });
  }
  return out;
}

export const CONIFERS = scatterTrees();
export const BOULDERS = scatterBoulders();
export const CLOUDS = scatterClouds();
