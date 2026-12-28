"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { mulberry32 } from "@/lib/props";
import { playerTracking as pilot } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { SEA_LEVEL, terrainHeight } from "@/lib/terrain";
import { resolveWorld, WORLDS } from "@/lib/worlds";

// B2 → §11 · the air's motes: every world's air carries its own life
// on the fireflies' grammar (anchored homes, lissajous drift, color-
// fade blink), authored per hour in the AIR_MOTES roster below —
//   Firstlight · pollen — the dawn meadows' dim gold drift, never lit
//   Honeylight · honey — the warm afternoon's slow float
//   Terramar   · sea spores — the spring terraces' pale shimmer
//   Vesper     · fireflies — the dusk reeds' dry amber hard-flash
//   Moonwake   · lantern sparks — the night pines' gold show
// A few dozen motes wander slow lissajous loops around anchored
// homes near the player (re-seeded on a 24 m cell cross, homes
// sampled above the waterline). The blink rides per-instance COLOR
// (the wade-ripple discipline: fade in color, not opacity) with a
// scale swell, so a mote reads as a light, not a ball. One
// InstancedMesh of tiny unlit octahedra, module-scope pool, zero
// per-frame allocations, frozen on pause. PAINTED DAY §6 · the tint
// is the world's own trees.accent (single color truth), so every
// world's motes read its brush: pollen, honey, spores, embers,
// lantern gold.
const FIREFLIES = {
  /** Motes alive near the player (the pool ceiling). */
  count: 26,
  /** Home re-anchor cell size (metres). */
  cell: 24,
  /** Wander loop amplitude (metres, horizontal / vertical). */
  roamXZ: 4.5,
  roamY: 1.8,
  /** Base hover height above the sampled ground (metres). */
  hover: 1.6,
} as const;

// The per-world voice (roster order): `flash` mixes the firefly's
// hard-on/slow-off blink against a pollen drift's slow breathing
// swell (0 = pure drift, 1 = pure flash), `dim` is the hour's
// loudness — daylight pollen CATCHES light (dim), dusk motes emit
// (full). Count draws only that many of the pool's homes.
const AIR_MOTES = [
  { count: 18, flash: 0, dim: 0.3 }, // Firstlight · pollen
  { count: 16, flash: 0.12, dim: 0.34 }, // Honeylight · honey
  { count: 18, flash: 0.2, dim: 0.4 }, // Terramar · sea spores
  { count: 26, flash: 1, dim: 1 }, // Vesper · fireflies
  { count: 26, flash: 1, dim: 1 }, // Moonwake · lantern sparks
] as const;

const moteGeometry = new THREE.OctahedronGeometry(0.05, 0);
const moteMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });

const tint = new THREE.Color();
const lit = new THREE.Color();
const pose = new THREE.Object3D();

interface Mote {
  hx: number;
  hy: number;
  hz: number;
  ax: number;
  ay: number;
  az: number;
  fx: number;
  fy: number;
  fz: number;
  phase: number;
  blinkRate: number;
}

// Module-scope pool (the land-puff pattern): one fireflies system
// ever mounts at a time, and Props keys it per world.
const motes: Mote[] = Array.from({ length: FIREFLIES.count }, () => ({
  hx: 0,
  hy: 0,
  hz: 0,
  ax: 0,
  ay: 0,
  az: 0,
  fx: 0.3,
  fy: 0.5,
  fz: 0.4,
  phase: 0,
  blinkRate: 1,
}));
let cellX = NaN;
let cellZ = NaN;
let clock = 0;

/** Deterministic home re-seed for the player's current cell. */
function reseed(worldIndex: number) {
  const cx = Math.floor(pilot.pos.x / FIREFLIES.cell);
  const cz = Math.floor(pilot.pos.z / FIREFLIES.cell);
  if (cx === cellX && cz === cellZ) return;
  cellX = cx;
  cellZ = cz;
  const seed = resolveWorld(worldIndex).seed;
  const rand = mulberry32(
    (seed ^ Math.imul(cx, 0x27d4)) >>> 0 ^ Math.imul(cz, 0x1657),
  );
  const ox = (cx + 0.5) * FIREFLIES.cell;
  const oz = (cz + 0.5) * FIREFLIES.cell;
  for (const m of motes) {
    // Homes try a handful of spots for dry ground — over open water
    // a mote simply anchors to the shallows' ceiling instead.
    let hx = 0;
    let hz = 0;
    let hy = SEA_LEVEL;
    for (let attempt = 0; attempt < 8; attempt++) {
      hx = ox + (rand() - 0.5) * FIREFLIES.cell * 2.4;
      hz = oz + (rand() - 0.5) * FIREFLIES.cell * 2.4;
      const h = terrainHeight(hx, hz);
      hy = h + FIREFLIES.hover;
      if (h > SEA_LEVEL + 0.4) break;
    }
    m.hx = hx;
    m.hy = hy;
    m.hz = hz;
    m.ax = 1.6 + rand() * FIREFLIES.roamXZ;
    m.az = 1.6 + rand() * FIREFLIES.roamXZ;
    m.ay = 0.5 + rand() * FIREFLIES.roamY;
    m.fx = 0.2 + rand() * 0.35;
    m.fy = 0.15 + rand() * 0.3;
    m.fz = 0.2 + rand() * 0.35;
    m.phase = rand() * Math.PI * 2;
    m.blinkRate = 0.5 + rand() * 1.1;
  }
}

export function Fireflies({ world }: { world: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);

  // The world's voice (roster order — every world's air carries its
  // own motes; dusk and night keep the full firefly show).
  const slot = ((world % WORLDS.length) + WORLDS.length) % WORLDS.length;
  const voice = AIR_MOTES[slot];

  useLayoutEffect(() => {
    cellX = NaN;
    cellZ = NaN;
    clock = 0;
    // §6 · the motes read the world's trees.accent: Firstlight's
    // pollen gold, Terramar's pale spore green, Vesper's dry amber
    // reeds, Moonwake's lantern gold.
    tint.set(resolveWorld(world).palette.trees.accent);
  }, [world]);

  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im || useGameStore.getState().menuOpen) return;
    const dt = Math.min(delta, 0.1);
    clock += dt;
    reseed(world);

    let n = 0;
    for (const m of motes) {
      if (n >= voice.count) break;
      const x = m.hx + Math.sin(clock * m.fx + m.phase) * m.ax;
      const z = m.hz + Math.cos(clock * m.fz + m.phase * 1.7) * m.az;
      const y = m.hy + Math.sin(clock * m.fy + m.phase * 2.3) * m.ay;
      // The blink grammar: `flash` mixes the firefly's hard-on /
      // slow-off blink against a drifting pollen's slow breathing
      // swell; `dim` is the hour's loudness (daylight catches,
      // dusk emits). Full flash keeps the shipped firefly read
      // exactly.
      const beat = Math.max(0, Math.sin(clock * m.blinkRate + m.phase));
      const flash = Math.pow(beat, 6);
      const breathe =
        0.55 + 0.45 * Math.sin(clock * m.blinkRate * 0.4 + m.phase * 2.3);
      const blink =
        (flash * voice.flash + breathe * (1 - voice.flash)) * voice.dim;
      pose.position.set(x, y, z);
      pose.rotation.set(0, m.phase, 0);
      pose.scale.setScalar(0.6 + blink * 1.4);
      pose.updateMatrix();
      im.setMatrixAt(n, pose.matrix);
      lit.copy(tint).multiplyScalar(0.07 + 0.93 * blink);
      im.setColorAt(n, lit);
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[moteGeometry, moteMaterial, FIREFLIES.count]}
      frustumCulled={false}
    />
  );
}
