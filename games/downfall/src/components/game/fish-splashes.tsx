"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { mulberry32 } from "@/lib/props";
import { playerTracking as pilot } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { SEA_LEVEL, terrainHeight } from "@/lib/terrain";
import { resolveWorld } from "@/lib/worlds";

// B2 · jumping fish: the shallows get a life of their own. A few
// seeded spots near the player (in the 1.2–3.2 m shore band — deep
// enough that the whole leap stays over water, shallow enough to
// read as shoreline, not open ocean) fire a fish arc every few
// seconds: a small silver body thrown along a straight line in a
// parabola, with a spray of foam flecks at the exit and the
// splashdown. One InstancedMesh — the flecks are the SAME cone
// geometry scaled down and re-tinted, so fish and spray share one
// draw call. Everything is authored math (the VFX discipline): no
// physics, no per-frame allocations, and the clock freezes on pause.
// Spots re-seed whenever the player crosses a 64 m cell and are
// keyed by the world's RESOLVED seed plus the cell, so a revisit
// finds the same fish — the chunk streamer's deterministic-scatter
// convention. Fish tint and foam come from the active world's
// palette (single color truth).
const FISH = {
  /** Leaping spots alive near the player. */
  spots: 6,
  /** Spray flecks per splash (exit + landing each fire one set). */
  spray: 5,
  /** Shore band: water depth the spots sample (metres). */
  depthFrom: 1.2,
  depthTo: 3.2,
  /** Leap airtime (seconds). */
  airtime: 0.85,
  /** Leap travel distance (metres). */
  travel: 2.6,
  /** Leap peak height above the waterline (metres). */
  peak: 0.85,
  /** Spray fleck lifetime (seconds). */
  sprayLife: 0.5,
  /** Re-anchor cell size (metres) — spots re-seed when crossed. */
  cell: 64,
} as const;

const SLOT_COUNT = FISH.spots + FISH.spots * 2 * FISH.spray;

const fishGeometry = (() => {
  const g = new THREE.ConeGeometry(0.075, 0.46, 5);
  g.rotateX(Math.PI / 2);
  return g;
})();

const fishMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });

const WHITE = new THREE.Color("#ffffff");
const fishTint = new THREE.Color();
const sprayTint = new THREE.Color();
const pose = new THREE.Object3D();

interface Spot {
  x: number;
  z: number;
  yaw: number;
  /** Seconds between leaps. */
  period: number;
  /** Cycle offset — the leaps never sync. */
  phase: number;
  /** Last cycle time, for wrap/landing edge detection. */
  prev: number;
}

interface Fleck {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
}

// Module-scope pools (the land-puff pattern): one fish system ever
// mounts at a time, and Props keys it per world so a remount resets
// everything below.
const spots: Spot[] = [];
const flecks: Fleck[] = Array.from(
  { length: FISH.spots * 2 * FISH.spray },
  () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: FISH.sprayLife + 1 }),
);
let cellX = NaN;
let cellZ = NaN;
let clock = 0;
let emitCursor = 0;

/** Deterministic re-seed for the player's current cell. */
function reseed(px: number, pz: number, worldIndex: number) {
  const cx = Math.floor(px / FISH.cell);
  const cz = Math.floor(pz / FISH.cell);
  if (cx === cellX && cz === cellZ) return;
  cellX = cx;
  cellZ = cz;
  spots.length = 0;
  const seed = resolveWorld(worldIndex).seed;
  const rand = mulberry32(
    (seed ^ Math.imul(cx, 0x9e37)) >>> 0 ^ Math.imul(cz, 0x85eb),
  );
  const ox = (cx + 0.5) * FISH.cell;
  const oz = (cz + 0.5) * FISH.cell;
  let attempts = 0;
  while (spots.length < FISH.spots && attempts < 96) {
    attempts++;
    const x = ox + (rand() - 0.5) * FISH.cell * 2;
    const z = oz + (rand() - 0.5) * FISH.cell * 2;
    const depth = SEA_LEVEL - terrainHeight(x, z);
    if (depth < FISH.depthFrom || depth > FISH.depthTo) continue;
    spots.push({
      x,
      z,
      yaw: rand() * Math.PI * 2,
      period: 3.5 + rand() * 5.5,
      phase: rand() * 12,
      prev: 0,
    });
  }
}

/** Spray flecks at a point (the exit and the splashdown). */
function spray(x: number, y: number, z: number, yaw: number) {
  for (let i = 0; i < FISH.spray; i++) {
    const f = flecks[emitCursor++ % flecks.length];
    const ang = yaw + (Math.random() - 0.5) * 2.4;
    f.x = x;
    f.y = y;
    f.z = z;
    f.vx = Math.sin(ang) * (0.6 + Math.random() * 0.9);
    f.vy = 1.1 + Math.random() * 1.3;
    f.vz = Math.cos(ang) * (0.6 + Math.random() * 0.9);
    f.age = 0;
  }
}

export function FishSplashes({ world }: { world: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  // Per-mount reset: the pool is module scope, but a keyed remount
  // (every world swap) starts the system fresh, and the world's own
  // palette tints fish and foam (single color truth).
  useLayoutEffect(() => {
    cellX = NaN;
    cellZ = NaN;
    clock = 0;
    emitCursor = 0;
    for (const f of flecks) f.age = FISH.sprayLife + 1;
    const pal = resolveWorld(world).palette;
    // §6 · the spray IS the splash: it reads the world's foam, the
    // waterline's own (single color truth with the shore scallops
    // and the wave crests). The fish body keeps its silver glint —
    // white leaned to the shallows — the leap, not the splash.
    fishTint.copy(WHITE).lerp(new THREE.Color(pal.water.shallow), 0.42);
    sprayTint.set(pal.water.foam);
  }, [world]);

  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im || useGameStore.getState().menuOpen) return;
    const dt = Math.min(delta, 0.1);
    clock += dt;
    reseed(pilot.pos.x, pilot.pos.z, world);

    let n = 0;
    for (const s of spots) {
      const tt = (clock + s.phase) % s.period;
      // Splash edges: the leap's start (cycle wrap) and its
      // splashdown (crossing the airtime).
      if (tt < s.prev) spray(s.x, SEA_LEVEL + 0.04, s.z, s.yaw);
      if (s.prev < FISH.airtime && tt >= FISH.airtime) {
        spray(
          s.x + Math.sin(s.yaw) * FISH.travel,
          SEA_LEVEL + 0.04,
          s.z + Math.cos(s.yaw) * FISH.travel,
          s.yaw,
        );
      }
      s.prev = tt;

      if (tt < FISH.airtime) {
        // The arc: constant horizontal speed, a parabola in y, the
        // nose pitched along the (analytic) velocity direction.
        const u = tt / FISH.airtime;
        const vy = ((4 * FISH.peak) / FISH.airtime) * (1 - 2 * u);
        pose.position.set(
          s.x + Math.sin(s.yaw) * FISH.travel * u,
          SEA_LEVEL - 0.1 + 4 * FISH.peak * u * (1 - u),
          s.z + Math.cos(s.yaw) * FISH.travel * u,
        );
        pose.rotation.set(
          -Math.atan2(vy, FISH.travel / FISH.airtime),
          s.yaw,
          0,
          "YXZ",
        );
        pose.scale.setScalar(1);
        pose.updateMatrix();
        im.setMatrixAt(n, pose.matrix);
        im.setColorAt(n, fishTint);
        n++;
      }
    }
    for (const f of flecks) {
      if (f.age > FISH.sprayLife) continue;
      f.age += dt;
      if (f.age > FISH.sprayLife) continue;
      f.vy -= 7.5 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      pose.position.set(f.x, f.y, f.z);
      pose.rotation.set(0, 0, 0);
      pose.scale.setScalar(0.22 * (1 - f.age / FISH.sprayLife) + 0.04);
      pose.updateMatrix();
      im.setMatrixAt(n, pose.matrix);
      im.setColorAt(n, sprayTint);
      n++;
    }
    im.count = n;
    if (n) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[fishGeometry, fishMaterial, SLOT_COUNT]}
      frustumCulled={false}
    />
  );
}
