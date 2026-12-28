// Seeded, deterministic scatter for Windcrag (`01-world.png`, design §4.4):
// - 430 lush multi-cluster clump canopy trees (emerald meadows → golden-ochre terraces)
// - 85 valley & riverbank flat-top umbrella trees
// - 70 leaning shore palms — the outer coast ring, Tinker Cove's harbor drift & lagoon waterline
// - 220 multi-shard grounded crag boulders
// - 220 sculpted vertical 3D cliff-wall rock buttresses & overhanging slate shelves
// - 340 weathered stepping-stone cobble clusters along East & West cliff trails
// - 700 multi-lobe bushes, hedgerow shrubs & bracken ferns
// - 460 swaying waterside reeds & cattails along riverbanks and cove shallows
// - 4,706 swaying meadow grass tufts & 1,225 wildflower clusters
// - 22 puffy multi-lobe sky clouds + 36 circling canyon gulls / seabirds!
//
// Every candidate loop keeps the downhill track's carved corridor
// clear (nearTrack + TRACK_CLEARANCE, lib/track.ts) — the benches,
// lips and rim paint stay rideable; the mountain dresses right up to
// the moat's edge.

import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { streamedLandmarkSite } from "@/lib/poi-sites";
import { SKY_ISLANDS } from "@/lib/sky-islands";
import { nearTrack, TRACK_CLEARANCE } from "@/lib/track";
import { findTunnelAt } from "@/lib/tunnels";
import {
  ALL_TRAILS,
  islandParams,
  originIslandParams,
  SEA_LEVEL,
  WORLD,
  cx,
  terrainHeight,
  trailDistance,
} from "@/lib/terrain";
import { resolveWorld, RING } from "@/lib/worlds";

const ATTEMPT_CAP = 42000;
const BOUND = WORLD.size / 2 - 20;
// The reed band is the scatter's thinnest window (a ~1.1 m slice of
// waterline across the whole island): the shared 42,000-attempt cap
// saturates at ~261 reeds. The `low-poly.png` density pass wants 460,
// so this loop alone gets a wider budget — every other loop keeps
// the shared cap so nothing else's output shifts (the trail cobbles,
// also saturated, stay exactly as shipped).
const REED_ATTEMPTS = 76000;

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
  [58.5, 195, 14], // Cliffside ship-house on the cove's east wall shelf
  [34, 200, 11], // Tinker Cove Fisherman's Boathouse
  [62, 212, 10], // Beacon Lighthouse
  [cx(148), 148, 16], // Canyon Stone Arch & Waterwheel mill
  [-62, 62, 15], // West multi-tier waterfall basin
  [56, 70, 12], // East cliff waterfall
];
function inLandmarkClearance(x: number, z: number): boolean {
  return LANDMARKS.some(([lx, lz, rad]) => Math.hypot(x - lx, z - lz) < rad);
}

export function mulberry32(seed: number): () => number {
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
  while (out.length < 430 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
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
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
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

/** The pirate-island reference's shore palms (`low-poly.png`): leaning
 *  weathered-tan trunks with arched emerald crowns — a silhouette the
 *  meadow's oaks never draw — in three bands: the outer coast ring's
 *  sand shelf, Tinker Cove's harbor shore, and the interior waterline.
 *  Seeded 2037 (the next free stream after the meadow carpet's 2035
 *  and the cloud drift's 2036), so every run palms the same coasts. */
function scatterShorePalms(): TreeInstance[] {
  const rand = mulberry32(2037);
  // Frond tones: the palette's own canopy emerald, sun-bleached a
  // little way toward the ochre accent on some crowns (single color
  // truth — no new hexes, the PALETTE's tree tones carry both).
  const emerald = new THREE.Color(PALETTE.landmarks.treeEmerald);
  const ochre = new THREE.Color(PALETTE.landmarks.treeOchre);
  const out: TreeInstance[] = [];
  const place = (x: number, z: number, h: number, minD = 5.5): boolean => {
    // Palms read as loose drifts, not plantations — keep them apart
    // so each crown silhouettes alone against the water. The authored
    // clusters may sit tighter (real palms clump); scattered ones
    // hold the full drift spacing.
    for (const p of out) {
      if (Math.hypot(p.x - x, p.z - z) < minD) return false;
    }
    out.push({
      x,
      y: h - 0.12,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.85 + rand() * 0.45,
      tint: jitterTint(
        rand,
        new THREE.Color().lerpColors(emerald, ochre, rand() * 0.32),
        0.03,
      ),
    });
    return true;
  };

  // 0) The authored cove cluster: four hand-placed palms framing
  //    Tinker Cove's harbor — two on the north shore below the wall
  //    shelf, two on the south beach by pier two. The tavern's
  //    22 m flora clearance (right for meadow trees that would poke
  //    its eaves) hides the whole shoreline strip from the bands
  //    below, so these are authored the way the rest of world 0 is:
  //    sites verified against the ground and every footprint.
  for (const [x, z] of [
    [50, 189.5],
    [48.5, 193],
    [52, 224],
    [55, 226],
  ]) {
    place(x, z, terrainHeight(x, z), 3.2);
  }

  // 1) The outer coast ring: palms leaning over the sand shelf where
  //    the island meets the sea. The height band keeps them off the
  //    rim's rocky outcrops (those crest +20 m) and off the meadow.
  let attempts = 0;
  while (out.length < 45 && attempts < ATTEMPT_CAP) {
    attempts++;
    const ang = rand() * Math.PI * 2;
    const rad = 372 + rand() * 70;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (inLandmarkClearance(x, z)) continue;
    const h = terrainHeight(x, z);
    if (h < 2.6 || h > 7.4) continue;
    if (groundNormalY(x, z) < 0.58) continue;
    place(x, z, h);
  }

  // 2) Tinker Cove's harbor shore — the palms the piers sit among.
  //    The two pier footprints stay clear (the landmark radii guard
  //    the buildings themselves).
  attempts = 0;
  while (out.length < 56 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = 16 + rand() * 44;
    const z = 188 + rand() * 46;
    if (inLandmarkClearance(x, z)) continue;
    if (x > 21.5 && x < 44.5 && z > 201.5 && z < 209.9) continue; // pier 1
    if (x > 40.8 && x < 48.9 && z > 207.5 && z < 230.5) continue; // pier 2
    const h = terrainHeight(x, z);
    // The cove's shore climbs fast (the wall shelves straight out of
    // the harbor), so this band rides a touch higher than the coast
    // ring's — palms leaning off the low shelf still read beachside.
    if (h < 2.6 || h > 7.8) continue;
    if (groundNormalY(x, z) < 0.58) continue;
    place(x, z, h);
  }

  // 3) The interior waterline: scattered singles over the lagoon
  //    banks and river shallows (the sand-to-meadow band).
  attempts = 0;
  while (out.length < 70 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    const h = terrainHeight(x, z);
    if (h < 2.6 || h > 4.8) continue;
    if (groundNormalY(x, z) < 0.66) continue;
    place(x, z, h);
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
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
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
 *  horns so cliffs feature bold vertical & overhanging planar rock blocks!
 *  Slope window 0.14–0.62 reaches down from sheer faces onto mid-steep
 *  flanks (trees stop at ny 0.75 — crags are the ONLY mountain dressing),
 *  and the height cap clears every spire summit so the snow band gets
 *  dark monoliths to read against. */
function scatterCliffOutcrops(): BoulderInstance[] {
  const rand = mulberry32(2031);
  const cliffSlate = new THREE.Color(PALETTE.terrain.cliffSlate);
  const cliffDeep = new THREE.Color("#9894ae");
  const cliffHigh = new THREE.Color(PALETTE.terrain.cliffHigh);
  const out: BoulderInstance[] = [];
  let attempts = 0;

  while (out.length < 220 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * (BOUND - 15);
    const z = (rand() * 2 - 1) * (BOUND - 15);
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    if (trailDistance(x, z) < 6.5) continue;
    const h = terrainHeight(x, z);
    if (h < 14 || h > 215) continue;
    if (findTunnelAt(x, h + 2, z, 14)) continue;
    const slope = groundSlope(x, z);
    if (slope.ny < 0.14 || slope.ny > 0.62) continue;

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
  // Multi-deck sea-of-clouds ringing all 5 Sky World layers (`Images 2, 3, & 4`!)
  // while keeping every Sky World's walkable meadow & central shaft clear!
  const layerHeights = [2880, 2300, 1710, 1090, 490, 240];
  let attempts = 0;
  while (out.length < 130 && attempts < ATTEMPT_CAP) {
    attempts++;
    const deckY = layerHeights[out.length % layerHeights.length];
    const y = deckY + (rand() - 0.5) * 230;
    const ang = rand() * Math.PI * 2;
    const rad = 68 + rand() * 480;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;

    // Keep clouds clear of Sky World surfaces & tunnel corridors
    let blocked = false;
    for (const { center: [ix, iy, iz], size } of SKY_ISLANDS) {
      if (Math.abs(y - iy) < 52 && Math.hypot(x - ix, z - iz) < size * 0.72 + 22) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;

    out.push({
      x,
      y,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 10.5 + rand() * 17.5,
      tint: gainTint(rand, 0),
    });
  }
  return out;
}

// Meadow tint bands (shared by the accent loop and the B1 carpet
// pass below): lush/lime under 42 m, highland scrub above.
const lush = new THREE.Color("#5cb043");
const lime = new THREE.Color("#88c854");
const highland = new THREE.Color("#b5ba55");
const flowerGold = new THREE.Color("#f5c258");
const flowerWhite = new THREE.Color("#f7fbff");
const flowerCoral = new THREE.Color("#e36d4d");
const flowerBlue = new THREE.Color("#68aef2");

function scatterFlora(): {
  grass: FloraInstance[];
  flowers: FloraInstance[];
  bushes: FloraInstance[];
  reeds: FloraInstance[];
} {
  const rand = mulberry32(2030);
  const bushDeep = new THREE.Color("#3e8838");
  const bushOlive = new THREE.Color("#63a344");
  const bushAutumn = new THREE.Color("#c49642");
  const reedGreen = new THREE.Color("#5da346");
  const reedGold = new THREE.Color("#9db052");

  const grass: FloraInstance[] = [];
  const flowers: FloraInstance[] = [];
  const bushes: FloraInstance[] = [];
  const reeds: FloraInstance[] = [];

  // 1) Sky-island decks: sparse clean `low-poly-2.png` perimeter grass & shrubs
  //    so the flat-shaded turf decks stay velvety smooth & uncluttered!
  for (const { center: [ix, iy, iz], size } of SKY_ISLANDS) {
    const half = size * 0.42;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + 0.5;
      const gx = ix + Math.cos(a) * half * (0.55 + (k % 3) * 0.16);
      const gz = iz + Math.sin(a) * half * (0.55 + (k % 3) * 0.16);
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
  while (grass.length < 280 && attempts < ATTEMPT_CAP) {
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
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;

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
  while (bushes.length < 700 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    if (inBridgeClearance(x, z) || inLandmarkClearance(x, z)) continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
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
  while (reeds.length < 460 && attempts < REED_ATTEMPTS) {
    attempts++;
    const x = (rand() * 2 - 1) * (BOUND - 10);
    const z = (rand() * 2 - 1) * (BOUND - 10);
    if (inLandmarkClearance(x, z)) continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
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

/** B1 · the meadow carpet — the header budget finally true: the
 *  accent loop (above) tucks tufts near slope breaks, which leaves
 *  the big open meadows bald. This pass fills them — posies of 5–8
 *  tufts, roughly one posy in three carrying a single-colour
 *  wildflower cluster — over the same height/slope windows, out of
 *  every landmark clearance. Seeded on its OWN stream (mulberry32
 *  2035) so the shipped 2030 scatter (accent tufts, bushes, reeds)
 *  stays byte-identical. Targets: 4,100 carpet tufts + the 606
 *  shipped sky-deck tufts = 4,706 grass; 1,225 carpet blooms = 1,225
 *  flowers (the shipped accent loop's 55 never fire — the sky decks
 *  outgrew its 280 gate; `low-poly.png`'s density pass) — still one
 *  InstancedMesh per category, still behind the 650 m visibility
 *  gate (props.tsx groundFloraRef). */
function scatterMeadowCarpet(): {
  grass: FloraInstance[];
  flowers: FloraInstance[];
} {
  const rand = mulberry32(2035);
  const grass: FloraInstance[] = [];
  const flowers: FloraInstance[] = [];
  let attempts = 0;
  while (grass.length < 4100 && attempts < ATTEMPT_CAP) {
    attempts++;
    const x = (rand() * 2 - 1) * BOUND;
    const z = (rand() * 2 - 1) * BOUND;
    const h = terrainHeight(x, z);
    if (h < 4.5 || h >= 104) continue;
    if (groundNormalY(x, z) <= 0.74) continue;
    if (inLandmarkClearance(x, z)) continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    // The posy: a few tufts in a 1.3–3.7 m patch, each re-sampled
    // against the terrain so a patch never floats over a dip.
    const n = 5 + Math.floor(rand() * 4);
    const spread = 1.3 + rand() * 2.4;
    for (let k = 0; k < n && grass.length < 4100; k++) {
      const gx = x + (rand() * 2 - 1) * spread;
      const gz = z + (rand() * 2 - 1) * spread;
      const gh = terrainHeight(gx, gz);
      if (gh < 4.5 || gh >= 104) continue;
      if (groundNormalY(gx, gz) <= 0.7) continue;
      const base = gh < 42 ? (rand() < 0.55 ? lush : lime) : highland;
      grass.push({
        x: gx,
        y: gh - 0.04,
        z: gz,
        rotY: rand() * Math.PI * 2,
        scale: 0.8 + rand() * 0.6,
        tint: jitterTint(rand, base, 0.03),
      });
    }
    // ~2 in 5 posies carry a wildflower cluster — one shared colour
    // per cluster so a posy reads as a planted drift, not confetti.
    if (flowers.length < 1225 && rand() < 0.4) {
      const m = 4 + Math.floor(rand() * 3);
      const rPick = rand();
      const fCol =
        rPick < 0.35
          ? flowerWhite
          : rPick < 0.65
            ? flowerGold
            : rPick < 0.85
              ? flowerCoral
              : flowerBlue;
      for (let k = 0; k < m && flowers.length < 1225; k++) {
        const fx = x + (rand() - 0.5) * 1.6;
        const fz = z + (rand() - 0.5) * 1.6;
        const fh = terrainHeight(fx, fz);
        if (fh < 4.5 || fh >= 104) continue;
        flowers.push({
          x: fx,
          y: fh - 0.03,
          z: fz,
          rotY: rand() * Math.PI * 2,
          scale: 0.85 + rand() * 0.5,
          tint: fCol,
        });
      }
    }
  }
  return { grass, flowers };
}

/** 4 thermal flocks of wheeling white canyon gulls / seabirds. */
function scatterSkyBirds(): BirdInstance[] {
  const rand = mulberry32(2034);
  const flocks: Array<[number, number, number, number, number]> = [
    [0, 2962, 12, 48, 9], // Layer 5 Olympus Temple birds (Image 3!)
    [62, 2395, 38, 52, 9], // Layer 4 Highspire Village flock
    [-66, 1775, -14, 46, 8], // Layer 3 Sporewood Lagoon flock
    [50, 1165, -34, 42, 8], // Layer 2 Windmill Canal flock
    [-44, 565, 20, 40, 8], // Layer 1 Cloud-Watch flock
    [0, 118, 88, 36, 9], // Mainland Chasm Suspension Bridge flock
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

/** B2 · per-world flocks for the streamed worlds (world 0 keeps its
 *  authored six-flock Windcrag layout above): five seeded flocks
 *  ringing the world's ORIGIN ISLAND — every world respawns down
 *  the same 3 km column over (0, 0), so the origin island is where
 *  the player arrives, explores and looks. Centres ring the island
 *  at 46–256 m; four flocks ride 34–130 m above the sampled terrain
 *  while the fifth greets the spawn descent high at ~300–400 m.
 *  Seeded off the world's RESOLVED seed, so every cycle of the
 *  roster re-rolls the flocks — no revisit repeats. */
export function scatterSkyBirdsForWorld(worldIndex: number): BirdInstance[] {
  if (worldIndex === 0) return SKY_BIRDS;
  const world = resolveWorld(worldIndex);
  const rand = mulberry32(world.seed ^ 0xb1d5);
  const out: BirdInstance[] = [];
  const FLOCKS = 5;
  for (let f = 0; f < FLOCKS; f++) {
    const ang = rand() * Math.PI * 2;
    const rad = 46 + rand() * 210;
    const fx = Math.cos(ang) * rad;
    const fz = Math.sin(ang) * rad;
    // The last flock wheels high near the spawn column to greet the
    // 3 km dive; the rest hug the island's flanks and mid-field.
    const high = f === FLOCKS - 1;
    const cy = high
      ? 285 + rand() * 120
      : terrainHeight(fx, fz) + 34 + rand() * 95;
    const count = 8 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      out.push({
        cx: fx + (rand() - 0.5) * 14,
        cy: cy + (rand() - 0.5) * 16,
        cz: fz + (rand() - 0.5) * 14,
        radius: (26 + rand() * 26) * (high ? 1.6 : 1),
        speed: (0.28 + rand() * 0.18) * (i % 2 === 0 ? 1 : -1),
        phase: rand() * Math.PI * 2,
        bobAmp: 1.2 + rand() * 1.8,
        scale: 0.75 + rand() * 0.45,
      });
    }
  }
  return out;
}

/** B2 · the per-world flock tint: the world's own accent, read from
 *  its palette — moss-green jungle birds, dune-gold desert finches,
 *  hearth-amber fjord wheelers, lantern-gold dusk birds over the
 *  caldera. World 0 keeps its authored white gulls (null → no
 *  instance color, the shipped look). */
export function skyBirdTint(worldIndex: number): THREE.Color | null {
  if (worldIndex === 0) return null;
  return new THREE.Color(resolveWorld(worldIndex).palette.trees.accent);
}

/** A3 · streamed origin-island ground carpet — the meadow pass for the
 *  islands the player actually lands on (worlds 1–4). World 0's
 *  authored scatter owns its island, and the tier-2 far-field scatter
 *  (lib/chunks.ts) dresses the distant islets — this is the near-field
 *  partner: ~140 grass tufts + ~45 wildflower clusters over the
 *  landing island's gentle shelf band (h 6–40 m, slope ny ≥ 0.7),
 *  out of the streamed landmark's clearance, the portal's sea lane
 *  (the chunk-scatter guard's 38 m) and the downhill track's carved
 *  corridor (lib/track.ts TRACK_CLEARANCE). Seeded off the world's
 *  RESOLVED seed so every roster cycle re-rolls the carpet; runs at
 *  mount, after the world swap has already made the new terrain
 *  active (the commitWorldJump ordering Props' keying relies on). */
export function scatterOriginCarpetForWorld(worldIndex: number): {
  grass: FloraInstance[];
  flowers: FloraInstance[];
} {
  const world = resolveWorld(worldIndex);
  const rand = mulberry32(world.seed ^ 0x6c47);
  const grass: FloraInstance[] = [];
  const flowers: FloraInstance[] = [];
  const origin = originIslandParams();
  const site = streamedLandmarkSite();
  let attempts = 0;
  while (grass.length < 140 && attempts < ATTEMPT_CAP) {
    attempts++;
    // Uniform over the island's disk (sqrt keeps the centre density
    // honest); the h/slope gates below eat the falloff-band attempts.
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * origin.radius;
    const x = origin.cx + Math.cos(a) * r;
    const z = origin.cz + Math.sin(a) * r;
    if (Math.hypot(x - RING.x, z - RING.z) < 38) continue;
    if (nearTrack(x, z, TRACK_CLEARANCE)) continue;
    if (site && Math.hypot(x - site.x, z - site.z) < site.clear) continue;
    const h = terrainHeight(x, z);
    if (h < 6 || h > 40) continue;
    if (groundNormalY(x, z) <= 0.7) continue;
    grass.push({
      x,
      y: h - 0.04,
      z,
      rotY: rand() * Math.PI * 2,
      scale: 0.95 + rand() * 0.55,
      // The h <= 40 gate above means highland never applies here.
      tint: jitterTint(rand, rand() < 0.55 ? lush : lime, 0.03),
    });
    if (flowers.length < 45 && rand() < 0.34) {
      const rPick = rand();
      const fCol =
        rPick < 0.35
          ? flowerWhite
          : rPick < 0.65
            ? flowerGold
            : rPick < 0.85
              ? flowerCoral
              : flowerBlue;
      // Re-ground at the jittered spot (the meadow carpet's precedent):
      // ±0.3 m uphill can leave the base height floating otherwise.
      const fx = x + (rand() - 0.5) * 0.6;
      const fz = z + (rand() - 0.5) * 0.6;
      flowers.push({
        x: fx,
        y: terrainHeight(fx, fz) - 0.03,
        z: fz,
        rotY: rand() * Math.PI * 2,
        scale: 0.9 + rand() * 0.45,
        tint: fCol,
      });
    }
  }
  return { grass, flowers };
}

/** Beat B · one waterline foam scallop (the `low-poly.png` white
 *  ring): a flat arc band whose convex face points OUT along the
 *  ray that found the waterline, pitched ±4° so it never lies
 *  coplanar with the flat outer skirt (z-fight), riding ±4 cm
 *  around SEA_LEVEL so the swell laps over some arcs. */
export interface FoamInstance {
  x: number;
  y: number;
  z: number;
  rotY: number;
  /** Local X-axis tilt in radians (the outward axis — a wave lap). */
  pitch: number;
  scale: number;
  tint: THREE.Color;
}

/** Beat B · the per-world waterline foam walk (`low-poly.png`: foam
 *  scallops hug EVERY waterline — coast, cove, canyon river and the
 *  streamed islands' lagoons). For each island: march seeded
 *  bearings, walk outward in 7 m steps recording every terrainHeight
 *  crossing of SEA_LEVEL (down- AND up-crossings — both riverbanks
 *  ring), refine each with a 12-step bisection, and drop a scallop.
 *  One static instanced draw per world (components/game/props.tsx
 *  FoamScatter), no colliders, no sway. Guards: the portal sea lane
 *  (38 m — the chunk scatter's number), the piers' plank footprints
 *  and every landmark clearance on world 0, the streamed landmark's
 *  whole composition elsewhere. Seeded off the world's RESOLVED seed
 *  so every roster cycle re-rolls the rings; runs at mount, after the
 *  swap has made the new terrain active. */
export function scatterShoreFoamForWorld(worldIndex: number): FoamInstance[] {
  const world = resolveWorld(worldIndex);
  const rand = mulberry32(world.seed ^ 0x8f6a);
  const out: FoamInstance[] = [];
  const foam = new THREE.Color(world.palette.water.foam); // per-world foam (design §5)
  const site = worldIndex === 0 ? null : streamedLandmarkSite();

  const place = (x: number, z: number, bearing: number): boolean => {
    // The portal well's sea lane: the Cloud-Ring's open water.
    if (Math.hypot(x - RING.x, z - RING.z) < 38) return false;
    if (worldIndex === 0) {
      if (inLandmarkClearance(x, z)) return false;
      // The two pier plank footprints (the palms' guard, above).
      if (x > 21.5 && x < 44.5 && z > 201.5 && z < 209.9) return false;
      if (x > 40.8 && x < 48.9 && z > 207.5 && z < 230.5) return false;
    } else if (site) {
      if (Math.hypot(x - site.x, z - site.z) < site.clear) return false;
    }
    // Spacing: broken scallop rings, never a solid line.
    for (let k = out.length - 1; k >= 0; k--) {
      const dx = out[k].x - x;
      const dz = out[k].z - z;
      if (dx * dx + dz * dz < 6.25) return false;
    }
    // Cliff bases stay bare — foam hugs shallow shoreline.
    if (groundNormalY(x, z) < 0.5) return false;
    // The scallop must hug the waterline it marks: the ±0.35 m
    // along-ray jitter can push it down a steep chiseled face whose
    // sampled gradient read gentle — drop those instead of letting
    // the arc float over deep water.
    if (Math.abs(terrainHeight(x, z) - SEA_LEVEL) > 0.8) return false;
    out.push({
      x,
      y: SEA_LEVEL - 0.02 + rand() * 0.08,
      z,
      rotY: bearing + (rand() - 0.5) * 0.7,
      pitch: (rand() - 0.5) * 0.14,
      scale: 0.8 + rand() * 0.7,
      tint: jitterTint(rand, foam, 0.02),
    });
    return true;
  };

  /** March `bearings` rays from one island's heart, walking rMin→rMax
   *  in 7 m steps; every SEA_LEVEL crossing (12-step bisection refine)
   *  drops a scallop until `cap`. */
  const walkDisk = (
    dcx: number,
    dcz: number,
    rMin: number,
    rMax: number,
    bearings: number,
    cap: number,
  ): void => {
    let placed = 0;
    for (let b = 0; b < bearings && placed < cap; b++) {
      const bearing = (b / bearings) * Math.PI * 2 + rand() * 0.1;
      const dx = Math.cos(bearing);
      const dz = Math.sin(bearing);
      let rPrev = rMin;
      let hPrev = terrainHeight(dcx + dx * rMin, dcz + dz * rMin) - SEA_LEVEL;
      for (let r = rMin + 7; r <= rMax && placed < cap; r += 7) {
        const h = terrainHeight(dcx + dx * r, dcz + dz * r) - SEA_LEVEL;
        if ((h >= 0) !== (hPrev >= 0)) {
          let a = rPrev;
          let bb = r;
          for (let k = 0; k < 12; k++) {
            const m = 0.5 * (a + bb);
            const hm = terrainHeight(dcx + dx * m, dcz + dz * m) - SEA_LEVEL;
            if ((hm >= 0) === (hPrev >= 0)) a = m;
            else bb = m;
          }
          const rr = 0.5 * (a + bb) + (rand() - 0.5) * 0.7;
          if (place(dcx + dx * rr, dcz + dz * rr, bearing)) placed++;
        }
        rPrev = r;
        hPrev = h;
      }
    }
  };

  if (worldIndex === 0) {
    // The Mainland: coast ring, Tinker Cove, the canyon river — both
    // banks — out to the palm coast's outer drift.
    walkDisk(0, 0, 60, 560, 64, 190);
  } else {
    // The landing island: its lagoon, riverbanks and coast.
    const o = originIslandParams();
    walkDisk(o.cx, o.cz, 20, o.radius * 1.3, 32, 88);
  }
  // The visible lattice neighbourhood: every real island's waterline
  // (the outer skirt carries no vertex foam at all — these rings are
  // the only dressing the distant coasts get).
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      if (i === 0 && j === 0) continue;
      const p = islandParams(i, j);
      if (p.radius === 0) continue;
      walkDisk(p.cx, p.cz, 20, p.radius * 1.3, 24, 26);
    }
  }
  return out;
}

export const CLUMP_TREES = scatterClumpTrees();
export const UMBRELLA_TREES = scatterUmbrellaTrees();
export const PALM_TREES = scatterShorePalms();
export const BOULDERS = scatterBoulders();
export const CLIFF_OUTCROPS = scatterCliffOutcrops();
export const TRAIL_COBBLES = scatterTrailCobbles();
export const CLOUDS = scatterClouds();
export const SKY_BIRDS = scatterSkyBirds();
const FLORA = scatterFlora();
// B1 · the meadow carpet joins the shipped accent tufts — the
// header's promised 2,200 / 640 budget.
const CARPET = scatterMeadowCarpet();
export const GRASS_TUFTS = [...FLORA.grass, ...CARPET.grass];
export const WILDFLOWERS = [...FLORA.flowers, ...CARPET.flowers];
export const BUSHES = FLORA.bushes;
export const REEDS = FLORA.reeds;
