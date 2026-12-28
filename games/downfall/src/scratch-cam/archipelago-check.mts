// Beat A verification (plan `.opencode/plans/downfall-archipelago-richness/`):
// the tier-2 far-field archipelago scatter + the streamed origin
// carpets, built through the REAL sliced builder (startPatch) against
// the REAL terrain math. Checks determinism (across runs AND across
// world swaps — the per-world caches must never poison a rebuild),
// the lane/landmark/origin guards, per-tile budgets, and the
// chord-grid grounding. Headless — run from games/downfall/:
//   npx tsx src/scratch-cam/archipelago-check.mts

import {
  TILE,
  TIER_SEGMENTS,
  startPatch,
  type PatchBuild,
} from "../lib/chunks";
import { streamedLandmarkSite, streamedPlacement } from "../lib/poi-sites";
import {
  BUSHES,
  GRASS_TUFTS,
  PALM_TREES,
  REEDS,
  WILDFLOWERS,
  scatterOriginCarpetForWorld,
  scatterShoreFoamForWorld,
} from "../lib/props";
import {
  ISLAND_CELL,
  SEA_LEVEL,
  islandParams,
  originIslandParams,
  terrainHeight,
} from "../lib/terrain";
import { RING, resolveWorld, setActiveIndex } from "../lib/worlds";

let failures = 0;
function check(ok: boolean, label: string): void {
  if (!ok) {
    failures++;
    console.error(`FAIL ${label}`);
  }
}

// The tier-2 chord surface, recomputed exactly as buildPatchSteps fills
// it (col-major j→x, i→z; bilinear identical to sampleChordGrid).
// Derived from TIER_SEGMENTS[2] so Beat D's resolution bump keeps
// this check honest.
const SEG2 = TIER_SEGMENTS[2];
const N2 = SEG2 + 1;
const CELL2 = TILE / SEG2;

function chordAt(
  grid: Float64Array,
  x0: number,
  z0: number,
  x: number,
  z: number,
): number {
  const u = Math.max(0, Math.min(SEG2 - 1e-6, (x - x0) / CELL2));
  const v = Math.max(0, Math.min(SEG2 - 1e-6, (z - z0) / CELL2));
  const j0 = Math.floor(u);
  const i0 = Math.floor(v);
  const fu = u - j0;
  const fv = v - i0;
  const h00 = grid[j0 * N2 + i0];
  const h10 = grid[(j0 + 1) * N2 + i0];
  const h01 = grid[j0 * N2 + (i0 + 1)];
  const h11 = grid[(j0 + 1) * N2 + (i0 + 1)];
  const h0 = h00 + (h10 - h00) * fu;
  const h1 = h01 + (h11 - h01) * fu;
  return h0 + (h1 - h0) * fv;
}

/** Build one tier-2 tile to completion through the real builder. */
function buildTile(x0: number, z0: number, run: number): PatchBuild {
  const builder = startPatch(`scratch:${run}:${x0}:${z0}`, x0, z0, TILE, 2);
  while (!builder.step(50)) {
    // sliced exactly like the streaming manager
  }
  return builder.finish();
}

/** Deterministic serialization (THREE.Color → hex). */
function serialize(b: PatchBuild): string {
  const t = (b.trees ?? []).map((i) => [
    i.x,
    i.y,
    i.z,
    i.rotY,
    i.scale,
    i.tint.getHex(),
  ]);
  const bo = (b.boulders ?? []).map((i) => [
    i.x,
    i.y,
    i.z,
    i.rotY,
    i.sx,
    i.sy,
    i.sz,
    i.tint.getHex(),
  ]);
  return JSON.stringify({ t, bo });
}

/** Tile sample for one world: up to six real lattice islands, one
 *  open-ocean (radius-0) cell, and the origin tile (+ streamed
 *  neighbours where the origin disk spans tiles). */
function tilesForWorld(world: number): Array<[number, number]> {
  const tiles: Array<[number, number]> = [];
  const seen = new Set<string>();
  const push = (x: number, z: number) => {
    const tx = Math.floor(x / TILE) * TILE;
    const tz = Math.floor(z / TILE) * TILE;
    const key = `${tx},${tz}`;
    if (!seen.has(key)) {
      seen.add(key);
      tiles.push([tx, tz]);
    }
  };
  let found = 0;
  for (let j = -2; j <= 2 && found < 6; j++) {
    for (let i = -2; i <= 2 && found < 6; i++) {
      if (i === 0 && j === 0) continue;
      const p = islandParams(i, j);
      if (p.radius === 0) continue;
      push(p.cx, p.cz);
      found++;
    }
  }
  let oceanDone = false;
  for (let j = -3; j <= 3 && !oceanDone; j++) {
    for (let i = -3; i <= 3 && !oceanDone; i++) {
      if (i === 0 && j === 0) continue;
      if (islandParams(i, j).radius === 0) {
        oceanDone = true;
        push(i * ISLAND_CELL + ISLAND_CELL / 2, j * ISLAND_CELL + ISLAND_CELL / 2);
      }
    }
  }
  push(0, 0);
  if (world !== 0) {
    push(TILE, 0);
    push(0, TILE);
  }
  return tiles;
}

/** All per-instance guard/grounding asserts for one built tile. */
function assertTile(world: number, build: PatchBuild): void {
  const label = `w${world} tile ${build.x0},${build.z0}`;
  check(build.trees !== null && build.boulders !== null, `${label}: carries arrays`);
  const trees = build.trees ?? [];
  const boulders = build.boulders ?? [];
  check(trees.length <= 66, `${label}: tree budget (${trees.length})`);
  check(boulders.length <= 18, `${label}: boulder budget (${boulders.length})`);

  const grid = new Float64Array(N2 * N2);
  for (let j = 0; j < N2; j++) {
    for (let i = 0; i < N2; i++) {
      grid[j * N2 + i] = terrainHeight(build.x0 + j * CELL2, build.z0 + i * CELL2);
    }
  }
  const site = world === 0 ? null : streamedLandmarkSite();
  for (const t of trees) {
    const h = terrainHeight(t.x, t.z);
    const ch = chordAt(grid, build.x0, build.z0, t.x, t.z);
    check(Math.abs(h - ch) <= 0.85, `${label}: tree grounded (|Δ| ${Math.abs(h - ch).toFixed(2)})`);
    check(
      Math.abs(t.y - (ch - 0.06)) < 1e-6 || Math.abs(t.y - (ch - 0.12)) < 1e-6,
      `${label}: tree embed`,
    );
    check(Math.hypot(t.x - RING.x, t.z - RING.z) >= 38 - 1e-9, `${label}: tree clear of lane`);
    if (world === 0) {
      check(t.x * t.x + t.z * t.z >= 470 * 470, `${label}: tree outside origin disk`);
    }
    if (site) {
      check(
        Math.hypot(t.x - site.x, t.z - site.z) >= site.clear - 1e-9,
        `${label}: tree clear of landmark`,
      );
    }
  }
  for (const b of boulders) {
    const h = terrainHeight(b.x, b.z);
    const ch = chordAt(grid, build.x0, build.z0, b.x, b.z);
    check(Math.abs(h - ch) <= 0.85, `${label}: boulder grounded`);
    check(Math.hypot(b.x - RING.x, b.z - RING.z) >= 38 - 1e-9, `${label}: boulder clear of lane`);
    if (world === 0) {
      check(b.x * b.x + b.z * b.z >= 470 * 470, `${label}: boulder outside origin disk`);
    }
    if (site) {
      check(
        Math.hypot(b.x - site.x, b.z - site.z) >= site.clear - 1e-9,
        `${label}: boulder clear of landmark`,
      );
    }
  }
}

// ---- 1 · streamed landmark site truth --------------------------------------
console.log("== streamed landmark sites ==");
setActiveIndex(0);
check(streamedLandmarkSite() === null, "world 0 site is null");
const CLEARS: Record<number, number> = { 1: 80, 2: 96, 3: 48, 4: 66 };
for (let w = 1; w <= 4; w++) {
  setActiveIndex(w);
  const site = streamedLandmarkSite();
  check(site !== null, `w${w} site exists`);
  if (!site) continue;
  check(site.clear === CLEARS[w], `w${w} clear radius ${site.clear}`);
  const again = streamedLandmarkSite();
  check(
    again !== null && again.x === site.x && again.z === site.z && again.clear === site.clear,
    `w${w} site memo-stable`,
  );
  const direct = streamedPlacement(resolveWorld(w), w);
  check(direct.x === site.x && direct.z === site.z, `w${w} streamedPlacement matches`);
  const h = terrainHeight(site.x, site.z);
  console.log(
    `  w${w}: (${site.x.toFixed(1)}, ${site.z.toFixed(1)}) clear ${site.clear} h=${h.toFixed(1)}`,
  );
  if (w === 3 && h > SEA_LEVEL + 5) {
    console.error(`  WARN w3 site above waterline (${h.toFixed(1)}) — fallback guard-broke`);
  }
}

// ---- 2 · tier-2 far-field scatter -------------------------------------------
console.log("== tier-2 far-field scatter ==");
for (const world of [0, 1, 3]) {
  setActiveIndex(world);
  let dressedTiles = 0;
  let totalTrees = 0;
  let totalBoulders = 0;
  for (const [x0, z0] of tilesForWorld(world)) {
    const build = buildTile(x0, z0, 0);
    assertTile(world, build);
    const trees = build.trees?.length ?? 0;
    const boulders = build.boulders?.length ?? 0;
    totalTrees += trees;
    totalBoulders += boulders;
    if (trees + boulders > 0) dressedTiles++;
    console.log(`  w${world} tile ${x0},${z0}: ${trees} trees, ${boulders} boulders`);
  }
  check(dressedTiles > 0, `w${world}: at least one dressed tile`);
  console.log(
    `  w${world}: ${dressedTiles} dressed tiles, ${totalTrees} trees, ${totalBoulders} boulders`,
  );
}

// Determinism across runs AND across a world swap in between (the
// ISLAND_PARAMS / ORIGIN / SITE_MEMO caches are per-index — a rebuild
// after visiting another world must be byte-identical).
setActiveIndex(1);
const runA = tilesForWorld(1).map(([x0, z0]) => serialize(buildTile(x0, z0, 1)));
setActiveIndex(0);
setActiveIndex(1);
const runB = tilesForWorld(1).map(([x0, z0]) => serialize(buildTile(x0, z0, 2)));
check(
  JSON.stringify(runA) === JSON.stringify(runB),
  "tier-2 scatter deterministic across runs + world swaps",
);

// ---- 3 · streamed origin carpets --------------------------------------------
console.log("== streamed origin carpets ==");
function serCarpet(c: { grass: unknown[]; flowers: unknown[] }): string {
  return JSON.stringify(c);
}
for (let w = 1; w <= 4; w++) {
  setActiveIndex(w);
  const carpet = scatterOriginCarpetForWorld(w);
  const site = streamedLandmarkSite();
  check(carpet.grass.length <= 140, `w${w} carpet grass cap (${carpet.grass.length})`);
  check(carpet.flowers.length <= 45, `w${w} carpet flower cap (${carpet.flowers.length})`);
  check(carpet.grass.length > 0, `w${w} carpet non-empty`);
  for (const g of carpet.grass) {
    const h = terrainHeight(g.x, g.z);
    check(h >= 6 && h <= 40, `w${w} grass band (${h.toFixed(1)})`);
    const dx = (terrainHeight(g.x + 1, g.z) - terrainHeight(g.x - 1, g.z)) / 2;
    const dz = (terrainHeight(g.x, g.z + 1) - terrainHeight(g.x, g.z - 1)) / 2;
    check(1 / Math.hypot(dx, dz, 1) >= 0.7 - 1e-9, `w${w} grass slope`);
    check(Math.hypot(g.x - RING.x, g.z - RING.z) >= 38 - 1e-9, `w${w} grass lane`);
    if (site) {
      check(
        Math.hypot(g.x - site.x, g.z - site.z) >= site.clear - 1e-9,
        `w${w} grass clear of landmark`,
      );
    }
    check(Math.abs(g.y - (h - 0.04)) < 1e-9, `w${w} grass embed`);
  }
  for (const f of carpet.flowers) {
    // Flowers ride the accepted grass spot ±0.3 m of jitter — the
    // band/slope gates applied to the base spot; only the wide
    // guards get the jitter slack here.
    check(Math.hypot(f.x - RING.x, f.z - RING.z) >= 37.5, `w${w} flower lane`);
    if (site) {
      check(
        Math.hypot(f.x - site.x, f.z - site.z) >= site.clear - 0.5,
        `w${w} flower clear of landmark`,
      );
    }
  }
  check(
    serCarpet(carpet) === serCarpet(scatterOriginCarpetForWorld(w)),
    `w${w} carpet deterministic`,
  );
  console.log(`  w${w}: ${carpet.grass.length} grass, ${carpet.flowers.length} flowers`);
}

// ---- 4 · waterline foam (Beat B) ---------------------------------------------
console.log("== shore foam ==");
for (const world of [0, 1, 3]) {
  setActiveIndex(world);
  const foam = scatterShoreFoamForWorld(world);
  check(foam.length > 0, `w${world} foam non-empty`);
  check(foam.length <= 530, `w${world} foam cap (${foam.length})`);
  for (const f of foam) {
    // Every scallop centres on a SEA_LEVEL waterline: the bisection
    // lands |h - SEA| < 2 mm; the ±0.35 m along-ray jitter adds at
    // most ~0.61 m on the steepest accepted shore (ny >= 0.5).
    const h = terrainHeight(f.x, f.z);
    check(
      Math.abs(h - SEA_LEVEL) <= 0.8,
      `w${world} foam on the waterline (${h.toFixed(2)})`,
    );
    check(
      Math.hypot(f.x - RING.x, f.z - RING.z) >= 38 - 1e-9,
      `w${world} foam clear of the lane`,
    );
    check(
      f.y >= SEA_LEVEL - 0.03 && f.y <= SEA_LEVEL + 0.07,
      `w${world} foam rides the sea plane`,
    );
    check(Math.abs(f.pitch) <= 0.08, `w${world} foam pitch band`);
  }
  if (world === 0) {
    for (const f of foam) {
      check(
        !(f.x > 21.5 && f.x < 44.5 && f.z > 201.5 && f.z < 209.9) &&
          !(f.x > 40.8 && f.x < 48.9 && f.z > 207.5 && f.z < 230.5),
        `w0 foam off the piers`,
      );
    }
  } else {
    const site = streamedLandmarkSite();
    if (site) {
      for (const f of foam) {
        check(
          Math.hypot(f.x - site.x, f.z - site.z) >= site.clear - 1e-9,
          `w${world} foam clear of landmark`,
        );
      }
    }
  }
  const ser = (fs: typeof foam): string =>
    JSON.stringify(
      fs.map((f) => [f.x, f.y, f.z, f.rotY, f.pitch, f.scale, f.tint.getHex()]),
    );
  check(ser(foam) === ser(scatterShoreFoamForWorld(world)), `w${world} foam deterministic`);
  console.log(`  w${world}: ${foam.length} scallops`);
}

// ---- 5 · world-0 density pass (Beat C) ---------------------------------------
console.log("== world-0 density ==");
check(PALM_TREES.length === 70, `palms 70 (${PALM_TREES.length})`);
check(BUSHES.length === 700, `bushes 700 (${BUSHES.length})`);
check(REEDS.length === 460, `reeds 460 (${REEDS.length})`);
check(GRASS_TUFTS.length === 4706, `grass 4706 (${GRASS_TUFTS.length})`);
check(WILDFLOWERS.length === 1225, `flowers 1225 (${WILDFLOWERS.length})`);

// ---- 6 · tier ladder (Beat D) -------------------------------------------------
console.log("== tier resolution ==");
check(
  TIER_SEGMENTS[0] % TIER_SEGMENTS[1] === 0 && TIER_SEGMENTS[1] % TIER_SEGMENTS[2] === 0,
  "segment divisibility ladder",
);
const cells = [
  160 / TIER_SEGMENTS[0],
  160 / TIER_SEGMENTS[1],
  320 / TIER_SEGMENTS[2],
];
check(
  Math.abs(cells[1] / cells[0] - 2) < 1e-9 && Math.abs(cells[2] / cells[1] - 2) < 1e-9,
  `cell ladder 2.5 -> 5 -> 10 m (${cells.map((c) => c.toFixed(1)).join(" -> ")})`,
);
check(TIER_SEGMENTS[0] === 64, "tier 0 stays at the collider/registry 64");
for (let t = 0; t <= 2; t++) {
  const seg = TIER_SEGMENTS[t];
  const size = t === 2 ? 320 : 160;
  console.log(
    `  tier ${t}: ${seg} segs = ${(size / seg).toFixed(1)} m cells, ${
      seg * seg * 2
    } tris/patch, ${(seg + 1) ** 2} samples/patch`,
  );
}

// ---- 7 · origin island sanity ------------------------------------------------
setActiveIndex(1);
const o = originIslandParams();
check(o.radius > 300 && o.radius < 500, `origin radius sane (${o.radius.toFixed(0)})`);

if (failures === 0) {
  console.log("ALL CHECKS PASSED");
} else {
  console.error(`${failures} FAILURES`);
  process.exitCode = 1;
}
