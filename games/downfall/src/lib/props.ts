// Seeded, deterministic scatter for Windcrag (`01-world.png`, design §4.4):
// - 330 lush multi-cluster clump canopy trees (emerald meadows → golden-ochre terraces)
// - 85 valley & riverbank flat-top umbrella trees
// - 220 multi-shard grounded crag boulders
// - 250 sculpted vertical 3D cliff-wall rock buttresses & overhanging slate shelves
// - 340 weathered stepping-stone cobble clusters along East & West cliff trails
// - 460 multi-lobe bushes, hedgerow shrubs & bracken ferns
// - 320 swaying waterside reeds & cattails along riverbanks and cove shallows
// - 2,200 swaying meadow grass tufts & 640 wildflower clusters
// - 22 puffy multi-lobe sky clouds + 36 circling canyon gulls / seabirds!

import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { SKY_ISLANDS } from "@/lib/sky-islands";
import { ALL_TRAILS, WORLD, cx, terrainHeight, trailDistance } from "@/lib/terrain";

const ATTEMPT_CAP = 42000;
const BOUND = WORLD.size / 2 - 20;

function groundSlope(x: number, z: number): { nx: number; ny: number; nz: number } {
  const e = 1;
  const dx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
  const dz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
  const len = Math.hypot(dx, dz, 1);
  return { nx: -dx / len, ny: 1 / len, nz: -dz / len };
}

function groundNormalY(x: number, z: number): number {
  return groundSlope(x, z).ny;
}

function inBridgeClearance(x: number, z: number): boolean {
  return Math.abs(z - 88) < 18 && Math.abs(x) < 74;
}

const LANDMARKS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 48, 46], // Bottom Horizontal Portal Well Sanctuary Basin
  [-30, 48, 22], // Abyss Root Tunnel Outlet
  [-40, 10, 22], // Abyss Root Tunnel Intake
  [-86, 128, 21], // Cliffside Bastion fortress & viaduct
  [-68, 128, 12], // Forward Crane Gatehouse
  [88, 114, 16], // East Cliff Trader Outpost
  [46, 205, 22], // Sailor's Tinker Cove tavern & piers
  [34, 200, 11], // Tinker Cove Fisherman's Boathouse
  [62, 212, 10], // Beacon Lighthouse
  [cx(148), 148, 16], // Canyon Stone Arch & Waterwheel mill
  [-62, 62, 15], // West multi-tier waterfall basin
  [56, 70, 12], // East cliff waterfall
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
export interface BirdInstance {
  cx: number;
  cy: number;
  cz: number;
  radius: number;
  speed: number;
  phase: number;
  bobAmp: number;
  scale: number;
}

function scatterClumpTrees(): TreeInstance[] {
  const rand = mulberry32(2026);
  const emerald = new THREE.Color(PALETTE.landmarks.treeEmerald);
  const olive = new THREE.Color("#7ab548");
  const ochre = new THREE.Color(PALETTE.landmarks.treeOchre);
  const out: TreeInstance[] = [];
  let attempts = 0;
  while (out.length < 330 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 6.2 || h >= 115) continue;
    if (groundNormalY(x, z) <= 0.75) continue;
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
      y: h - 0.1,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.76 + rand() * 0.68,
      tint: jitterTint(rand, base, 0.042),
    });
  }
  return out;
}

function scatterUmbrellaTrees(): TreeInstance[] {
  const rand = mulberry32(2027);
  const out: TreeInstance[] = [];
  let attempts = 0;
  while (out.length < 85 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (Math.abs(x - cx(z)) >= 76) continue;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 4.0 || h >= 32) continue;
    if (groundNormalY(x, z) <= 0.72) continue;
    out.push({
      x,
      y: h - 0.1,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.9 + rand() * 0.88,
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
  while (out.length < 220 && attempts < ATTEMPT_CAP) {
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
        groundNormalY(x, z - 10, ) < 0.7);
    if (!steep && !nearSteep && !(h > 0.5 && h < 6.4)) continue;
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

/** 3D Sculpted `low-poly-3.png` Angular Cliff-Wall Rock Massifs & Alpine Crags
 *  — embedded directly into sheer canyon walls, mountain flanks, and summit
 *  horns so cliffs feature bold vertical & overhanging planar rock blocks! */
function scatterCliffOutcrops(): BoulderInstance[] {
  const rand = mulberry32(2031);
  const cliffSlate = new THREE.Color(PALETTE.terrain.cliffSlate);
  const cliffDeep = new THREE.Color("#9894ae");
  const cliffHigh = new THREE.Color(PALETTE.terrain.cliffHigh);
  const out: BoulderInstance[] = [];
  let attempts = 0;

  while (out.length < 85 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * (BOUND - 15);
    const z = (rand() * 2 - 1) * (BOUND - 15);
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    if (trailDistance(x, z) < 6.5) continue;
    const h = terrainHeight(x, z);
    if (h < 14 || h > 125) continue;
    const slope = groundSlope(x, z);
    if (slope.ny < 0.14 || slope.ny > 0.48) continue;

    // Socket cleanly into sheer canyon & alpine cliffs (`low-poly-3.png`)
    const outwardYaw = Math.atan2(slope.nx, slope.nz) + (rand() - 0.5) * 0.28;
    const sx = 3.6 + rand() * 3.8;
    const sy = 4.2 + rand() * 5.4;
    const sz = 3.2 + rand() * 3.0;
    const base = h > 64 ? cliffHigh : rand() < 0.72 ? cliffSlate : cliffDeep;

    out.push({
      x: x - slope.nx * (sz * 0.58),
      y: h - sy * 0.32,
      z: z - slope.nz * (sz * 0.58),
      rotY: outwardYaw,
      sx,
      sy,
      sz,
      tint: jitterTint(rand, base, 0.022),
    });
  }
  return out;
}

/** Weathered Stepping-Stone Cobble Clusters along East & West Cliff Trails (`01-world.png`). */
function scatterTrailCobbles(): FloraInstance[] {
  const rand = mulberry32(2032);
  const warmStone = new THREE.Color("#b59c84");
  const slateStone = new THREE.Color("#9e99ad");
  const out: FloraInstance[] = [];

  for (const spline of ALL_TRAILS) {
    for (let s = 0; s < spline.length - 1; s++) {
      const [ax, az] = spline[s];
      const [bx, bz] = spline[s + 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(3, Math.floor(segLen / 1.85));
      const dirYaw = Math.atan2(bx - ax, bz - az);
      for (let k = 0; k < steps; k++) {
        const u = (k + rand() * 0.65) / steps;
        const jitterLat = (rand() - 0.5) * 1.4;
        const px = ax + (bx - ax) * u + Math.cos(dirYaw) * jitterLat;
        const pz = az + (bz - az) * u - Math.sin(dirYaw) * jitterLat;
        const py = terrainHeight(px, pz);
        if (py < 3.0 || groundNormalY(px, pz) < 0.56) continue;
        out.push({
          x: px,
          y: py + 0.02,
          z: pz,
          rotY: dirYaw + (rand() - 0.5) * 0.8,
          scale: 0.72 + rand() * 0.55,
          tint: jitterTint(rand, rand() < 0.6 ? warmStone : slateStone, 0.03),
        });
      }
    }
  }
  return out;
}

function scatterClouds(): CloudInstance[] {
  const rand = mulberry32(2029);
  const out: CloudInstance[] = [];
  let attempts = 0;
  // Multi-deck clouds layered from 240 m up to 2,850 m around the 3 km spire
  // (keeping the central chute corridor clear for unobstructed diving!)
  while (out.length < 48 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * 780;
    const z = (rand() * 2 - 1) * 780;
    const y = 240 + rand() * 2620;
    // Keep clear of the 3 km mountain core & guided chutes
    if (Math.hypot(x, z + 120) < 360) continue;
    out.push({
      x,
      y,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 7.5 + rand() * 13.0,
      tint: gainTint(rand, 0),
    });
  }
  return out;
}

function scatterFlora(): {
  grass: FloraInstance[];
  flowers: FloraInstance[];
  bushes: FloraInstance[];
  reeds: FloraInstance[];
} {
  const rand = mulberry32(2030);
  const lush = new THREE.Color("#5cb043");
  const lime = new THREE.Color("#88c854");
  const highland = new THREE.Color("#b5ba55");
  const bushDeep = new THREE.Color("#3e8838");
  const bushOlive = new THREE.Color("#63a344");
  const bushAutumn = new THREE.Color("#c49642");
  const reedGreen = new THREE.Color("#5da346");
  const reedGold = new THREE.Color("#9db052");

  const flowerGold = new THREE.Color("#f5c258");
  const flowerWhite = new THREE.Color("#f7fbff");
  const flowerCoral = new THREE.Color("#e36d4d");
  const flowerBlue = new THREE.Color("#68aef2");

  const grass: FloraInstance[] = [];
  const flowers: FloraInstance[] = [];
  const bushes: FloraInstance[] = [];
  const reeds: FloraInstance[] = [];

  // 1) Sky-island decks: sparse clean `low-poly-2.png` perimeter grass & shrubs
  //    so the flat-shaded turf decks stay velvety smooth & uncluttered!
  for (const { center: [ix, iy, iz], size } of SKY_ISLANDS) {
    const half = size * 0.42;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + 0.5;
      const gx = ix + Math.cos(a) * half * 0.85;
      const gz = iz + Math.sin(a) * half * 0.85;
      if (ix === 0 && Math.abs(gx) < 2.2) continue;
      grass.push({
        x: gx,
        y: iy - 0.02,
        z: gz,
        rotY: rand() * Math.PI * 2,
        scale: 0.85 + rand() * 0.35,
        tint: jitterTint(rand, rand() < 0.6 ? lush : lime, 0.03),
      });
      if (k % 2 === 0) {
        bushes.push({
          x: gx * 0.98,
          y: iy - 0.05,
          z: gz * 0.98,
          rotY: rand() * Math.PI * 2,
          scale: 0.72 + rand() * 0.38,
          tint: jitterTint(rand, bushDeep, 0.03),
        });
      }
    }
  }

  // 2) Sparse `low-poly-2.png` accent grass tufts & wildflowers tucked near
  //    cliff edges & rocks — zero 1-pixel meadow carpet speckle!
  let attempts = 0;
  while (grass.length < 160 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    const h = terrainHeight(x, z);
    if (h < 4.5 || h >= 104) continue;
    const ny = groundNormalY(x, z);
    if (ny <= 0.76) continue;
    // Tuck tufts near slope breaks / rock bases just like `low-poly-2.png`
    const nearEdge =
      groundNormalY(x + 6, z) < 0.74 ||
      groundNormalY(x - 6, z) < 0.74 ||
      groundNormalY(x, z + 6) < 0.74 ||
      groundNormalY(x, z - 6) < 0.74;
    if (!nearEdge) continue;
    if (inLandmarkClearance(x, z)) continue;

    const base = h < 42 ? (rand() < 0.55 ? lush : lime) : highland;
    grass.push({
      x,
      y: h - 0.04,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.95 + rand() * 0.55,
      tint: jitterTint(rand, base, 0.03),
    });

    if (flowers.length < 55 && rand() < 0.35) {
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
        scale: 0.9 + rand() * 0.45,
        tint: fCol,
      });
    }
  }

  // 3) Multi-lobe bushes & bracken shrubs along forest edges, trails, and cliff rims
  attempts = 0;
  while (bushes.length < 460 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 4.8 || h >= 104) continue;
    if (groundNormalY(x, z) <= 0.72) continue;
    const bBase =
      h > 64
        ? rand() < 0.5
          ? bushAutumn
          : bushOlive
        : rand() < 0.6
          ? bushDeep
          : bushOlive;
    bushes.push({
      x,
      y: h - 0.08,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.75 + rand() * 0.85,
      tint: jitterTint(rand, bBase, 0.04),
    });
  }

  // 4) Waterside reeds & cattails along shallow riverbanks and Tinker Cove beaches
  attempts = 0;
  while (reeds.length < 320 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * (BOUND - 10);
    const z = (rand() * 2 - 1) * (BOUND - 10);
    if (inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 1.95 || h > 3.05) continue;
    if (groundNormalY(x, z) <= 0.68) continue;
    reeds.push({
      x,
      y: h - 0.06,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.85 + rand() * 0.65,
      tint: jitterTint(rand, rand() < 0.7 ? reedGreen : reedGold, 0.035),
    });
  }

  return { grass, flowers, bushes, reeds };
}

/** 4 thermal flocks of wheeling white canyon gulls / seabirds. */
function scatterSkyBirds(): BirdInstance[] {
  const rand = mulberry32(2034);
  const flocks: Array<[number, number, number, number, number]> = [
    [0, 326, -18, 28, 9], // Sky-Arch Sanctum thermal flock
    [0, 118, 88, 36, 10], // Chasm Suspension Bridge canyon flock
    [-46, 68, 64, 24, 8], // West Waterfall mist flock
    [44, 34, 214, 32, 9], // Sailor's Tinker Cove harbor gulls
  ];
  const out: BirdInstance[] = [];
  for (const [fx, fy, fz, baseR, count] of flocks) {
    for (let i = 0; i < count; i++) {
      out.push({
        cx: fx + (rand() - 0.5) * 10,
        cy: fy + (rand() - 0.5) * 14,
        cz: fz + (rand() - 0.5) * 10,
        radius: baseR * (0.7 + rand() * 0.65),
        speed: (0.28 + rand() * 0.18) * (i % 2 === 0 ? 1 : -1),
        phase: rand() * Math.PI * 2,
        bobAmp: 1.2 + rand() * 1.8,
        scale: 0.75 + rand() * 0.45,
      });
    }
  }
  return out;
}

export const CLUMP_TREES = scatterClumpTrees();
export const UMBRELLA_TREES = scatterUmbrellaTrees();
export const BOULDERS = scatterBoulders();
export const CLIFF_OUTCROPS = scatterCliffOutcrops();
export const TRAIL_COBBLES = scatterTrailCobbles();
export const CLOUDS = scatterClouds();
export const SKY_BIRDS = scatterSkyBirds();
const FLORA = scatterFlora();
export const GRASS_TUFTS = FLORA.grass;
export const WILDFLOWERS = FLORA.flowers;
export const BUSHES = FLORA.bushes;
export const REEDS = FLORA.reeds;
