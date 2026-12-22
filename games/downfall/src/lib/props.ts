// Seeded, deterministic scatter for Windcrag (`01-world.png`, design §4.4):
// - 270 lush clump canopy trees (emerald meadows → golden-ochre highland terraces)
// - 72 valley & riverbank flat-top umbrella trees
// - 215 multi-shard crag boulders & coastal rock spires
// - 18 puffy multi-lobe sky clouds
// - 1,350 swaying meadow grass tufts & 360 wildflower clusters across grassy
//   shelves, riverbanks, and floating sky-island decks!

import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { SKY_ISLANDS } from "@/lib/sky-islands";
import { WORLD, cx, terrainHeight } from "@/lib/terrain";

const ATTEMPT_CAP = 30000;
const BOUND = WORLD.size / 2 - 20;

function groundNormalY(x: number, z: number): number {
  const e = 1;
  const dx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const dz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  return 1 / Math.hypot(dx, dz, 1);
}

function inBridgeClearance(x: number, z: number): boolean {
  return Math.abs(z - 88) < 18 && Math.abs(x) < 74;
}

const LANDMARKS: ReadonlyArray<readonly [number, number, number]> = [
  [-86, 128, 19], // Cliffside Bastion fortress
  [88, 114, 15], // East Cliff Trader Outpost
  [46, 205, 22], // Sailor's Tinker Cove tavern & piers
  [cx(148), 148, 15], // Canyon Stone Arch & Waterwheel mill
  [-62, 62, 14], // Multi-tier waterfall basin
];
function inLandmarkClearance(x: number, z: number): boolean {
  return LANDMARKS.some(([lx, lz, rad]) => Math.hypot(x - lx, z - lz) < rad);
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

function jitterTint(
  rand: () => number,
  base: THREE.Color,
  spread = 0.035,
): THREE.Color {
  const gain = 0.88 + rand() * 0.24;
  const lean = () => 1 + (rand() * 2 - 1) * spread;
  return new THREE.Color(
    base.r * gain * lean(),
    base.g * gain * lean(),
    base.b * gain * lean(),
  );
}

function gainTint(rand: () => number, spread = 0.02): THREE.Color {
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
export interface FloraInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  tint: THREE.Color;
}

function scatterClumpTrees(): TreeInstance[] {
  const rand = mulberry32(2026);
  const emerald = new THREE.Color(PALETTE.landmarks.treeEmerald);
  const olive = new THREE.Color("#7ab548");
  const ochre = new THREE.Color(PALETTE.landmarks.treeOchre);
  const out: TreeInstance[] = [];
  let attempts = 0;
  while (out.length < 270 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 6.5 || h >= 114) continue;
    if (groundNormalY(x, z) <= 0.76) continue;
    const base =
      h < 42
        ? rand() < 0.78
          ? emerald
          : olive
        : h < 78
          ? rand() < 0.55
            ? olive
            : ochre
          : ochre;
    out.push({
      x,
      y: h - 0.08,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.78 + rand() * 0.62,
      tint: jitterTint(rand, base, 0.04),
    });
  }
  return out;
}

function scatterUmbrellaTrees(): TreeInstance[] {
  const rand = mulberry32(2027);
  const out: TreeInstance[] = [];
  let attempts = 0;
  while (out.length < 72 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (Math.abs(x - cx(z)) >= 72) continue;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 4.2 || h >= 30) continue;
    if (groundNormalY(x, z) <= 0.72) continue;
    out.push({
      x,
      y: h - 0.08,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.92 + rand() * 0.85,
      tint: gainTint(rand, 0.025),
    });
  }
  return out;
}

function scatterBoulders(): BoulderInstance[] {
  const rand = mulberry32(2028);
  const slate = new THREE.Color(PALETTE.landmarks.boulderSlate);
  const sand = new THREE.Color(PALETTE.landmarks.boulderSand);
  const out: BoulderInstance[] = [];
  let attempts = 0;
  while (out.length < 215 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < -0.5) continue;
    const ny = groundNormalY(x, z);
    if (ny < 0.44) continue;
    const steep = ny < 0.72;
    const nearSteep =
      !steep &&
      (groundNormalY(x + 10, z) < 0.7 ||
        groundNormalY(x - 10, z) < 0.7 ||
        groundNormalY(x, z + 10) < 0.7 ||
        groundNormalY(x, z - 10) < 0.7);
    if (!steep && !nearSteep && !(h > 0.5 && h < 6.2)) continue;
    const sx = 0.75 + rand() * 1.35;
    const sy =
      sx * (steep && rand() < 0.2 ? 1.35 + rand() * 0.85 : 0.58 + rand() * 0.42);
    const sz = sx * (0.7 + rand() * 0.65);
    const lowH = Math.min(
      h,
      terrainHeight(x + sx * 0.65, z),
      terrainHeight(x - sx * 0.65, z),
      terrainHeight(x, z + sz * 0.65),
      terrainHeight(x, z - sz * 0.65),
    );
    const base = steep
      ? rand() < 0.78
        ? slate
        : sand
      : rand() < 0.58
        ? sand
        : slate;
    out.push({
      x,
      y: h * 0.45 + lowH * 0.55 - 0.14 * sy,
      z,
      rotY: rand() * Math.PI * 2,
      sx,
      sy,
      sz,
      tint: jitterTint(rand, base, 0.02),
    });
  }
  return out;
}

function scatterClouds(): CloudInstance[] {
  const rand = mulberry32(2029);
  const out: CloudInstance[] = [];
  let attempts = 0;
  while (out.length < 18 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * 580;
    const z = (rand() * 2 - 1) * 580;
    if (Math.hypot(x, z + 10) < 75) continue;
    out.push({
      x,
      y: 185 + rand() * 135,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 5.5 + rand() * 7.5,
      tint: gainTint(rand, 0),
    });
  }
  return out;
}

function scatterGrassAndFlowers(): {
  grass: FloraInstance[];
  flowers: FloraInstance[];
} {
  const rand = mulberry32(2030);
  const lush = new THREE.Color("#5cb043");
  const lime = new THREE.Color("#88c854");
  const highland = new THREE.Color("#b5ba55");

  const flowerGold = new THREE.Color("#f5c258");
  const flowerWhite = new THREE.Color("#f7fbff");
  const flowerCoral = new THREE.Color("#e36d4d");
  const flowerBlue = new THREE.Color("#68aef2");

  const grass: FloraInstance[] = [];
  const flowers: FloraInstance[] = [];

  // 1) Scatter tufts on all 4 floating Sky-Island turf decks so landing high up feels lush!
  for (const { center: [ix, iy, iz], size } of SKY_ISLANDS) {
    const half = size * 0.44;
    for (let k = 0; k < 26; k++) {
      const gx = ix + (rand() * 2 - 1) * half;
      const gz = iz + (rand() * 2 - 1) * half;
      // Keep central stone path on Sanctum clear
      if (ix === 0 && Math.abs(gx) < 1.8) continue;
      grass.push({
        x: gx,
        y: iy - 0.02,
        z: gz,
        rotY: rand() * Math.PI * 2,
        scale: 0.7 + rand() * 0.55,
        tint: jitterTint(rand, rand() < 0.6 ? lush : lime, 0.04),
      });
      if (k % 4 === 0) {
        flowers.push({
          x: gx + (rand() - 0.5) * 0.4,
          y: iy - 0.02,
          z: gz + (rand() - 0.5) * 0.4,
          rotY: rand() * Math.PI * 2,
          scale: 0.75 + rand() * 0.45,
          tint: rand() < 0.5 ? flowerGold : flowerWhite,
        });
      }
    }
  }

  // 2) Scatter across Windcrag's grassy riverbanks, meadows, and terraces
  let attempts = 0;
  while (grass.length < 1350 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    const h = terrainHeight(x, z);
    if (h < 4.8 || h >= 106) continue;
    if (groundNormalY(x, z) <= 0.8) continue;
    if (inLandmarkClearance(x, z)) continue;

    const base = h < 42 ? (rand() < 0.55 ? lush : lime) : highland;
    grass.push({
      x,
      y: h - 0.04,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.75,
      tint: jitterTint(rand, base, 0.04),
    });

    if (flowers.length < 360 && rand() < 0.27) {
      const rPick = rand();
      const fCol =
        rPick < 0.35
          ? flowerWhite
          : rPick < 0.65
            ? flowerGold
            : rPick < 0.85
              ? flowerCoral
              : flowerBlue;
      flowers.push({
        x: x + (rand() - 0.5) * 0.6,
        y: h - 0.03,
        z: z + (rand() - 0.5) * 0.6,
        rotY: rand() * Math.PI * 2,
        scale: 0.8 + rand() * 0.55,
        tint: fCol,
      });
    }
  }

  return { grass, flowers };
}

export const CLUMP_TREES = scatterClumpTrees();
export const UMBRELLA_TREES = scatterUmbrellaTrees();
export const BOULDERS = scatterBoulders();
export const CLOUDS = scatterClouds();
const FLORA = scatterGrassAndFlowers();
export const GRASS_TUFTS = FLORA.grass;
export const WILDFLOWERS = FLORA.flowers;
