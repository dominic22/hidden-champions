"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { GRASS_TUFTS, mulberry32 } from "@/lib/props";
import { playerTracking as pilot } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { resolveWorld } from "@/lib/worlds";

// B2 · butterflies: the home island's meadows get their day-flying
// life. A handful of butterflies flutter low over the grass — each
// homed on a seeded GRASS_TUFTS position (the scatter already
// validated meadow slope, height and landmark clearance, so the
// runtime never samples terrain) and wandering a slow lissajous
// loop around it. The wings are two flat triangles laid across the
// instance's x axis, so the flap is the instance's x scale folding
// them toward the body line — no shader, no per-wing transforms.
// One InstancedMesh, module-scope pool, deterministic homes per
// player cell, zero per-frame allocations, frozen on pause. World-0
// only (Props mounts this in the authored island branch); the
// two-tone wings both read Firstlight's meadowSun (§6 — the
// butterfly's named tint), split pale and deep.
const FLUTTER = {
  /** Butterflies alive near the player. */
  count: 18,
  /** Home re-anchor cell size (metres). */
  cell: 16,
  /** Only tufts within this radius of the player host a butterfly. */
  near: 48,
  /** Wander loop amplitude (metres, horizontal / vertical). */
  roamXZ: 2.2,
  roamY: 0.6,
  /** Hover height above the tuft (metres). */
  hover: 0.9,
} as const;

const butterflyGeometry = (() => {
  // Two wings mirrored across the body hinge (the x axis) and laid
  // flat — instance scale.x folds them together for the flap.
  const left = new THREE.PlaneGeometry(0.15, 0.1)
    .rotateX(-Math.PI / 2)
    .translate(-0.095, 0, 0)
    .toNonIndexed();
  const right = new THREE.PlaneGeometry(0.15, 0.1)
    .rotateX(-Math.PI / 2)
    .translate(0.095, 0, 0)
    .toNonIndexed();
  left.deleteAttribute("uv");
  right.deleteAttribute("uv");
  return mergeGeometries([left, right])!;
})();

const wingMaterial = new THREE.MeshBasicMaterial({
  color: "#ffffff",
  side: THREE.DoubleSide,
});

const creamTint = new THREE.Color();
const meadowTint = new THREE.Color();
const pose = new THREE.Object3D();

interface Wing {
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
  flap: number;
  size: number;
  meadow: boolean;
}

// Module-scope pool (the land-puff pattern): one butterfly system
// ever mounts at a time (world-0 branch only).
const wings: Wing[] = Array.from({ length: FLUTTER.count }, () => ({
  hx: 0,
  hy: 0,
  hz: 0,
  ax: 0,
  ay: 0,
  az: 0,
  fx: 0.6,
  fy: 0.8,
  fz: 0.5,
  phase: 0,
  flap: 11,
  size: 1,
  meadow: false,
}));
let cellX = NaN;
let cellZ = NaN;
let clock = 0;

/** Deterministic home re-seed for the player's current cell: seeded
 *  picks among the grass tufts near the player (already-validated
 *  meadow points). */
function reseed() {
  const cx = Math.floor(pilot.pos.x / FLUTTER.cell);
  const cz = Math.floor(pilot.pos.z / FLUTTER.cell);
  if (cx === cellX && cz === cellZ) return;
  cellX = cx;
  cellZ = cz;
  const rand = mulberry32(
    (2026 ^ Math.imul(cx, 0x1b8c)) >>> 0 ^ Math.imul(cz, 0x2545),
  );
  let picked = 0;
  let attempts = 0;
  while (picked < FLUTTER.count && attempts < 240) {
    attempts++;
    const t = GRASS_TUFTS[Math.floor(rand() * GRASS_TUFTS.length)];
    const dx = t.x - pilot.pos.x;
    const dz = t.z - pilot.pos.z;
    if (dx * dx + dz * dz > FLUTTER.near * FLUTTER.near) continue;
    const w = wings[picked++];
    w.hx = t.x;
    w.hy = t.y + FLUTTER.hover;
    w.hz = t.z;
    w.ax = 1.1 + rand() * FLUTTER.roamXZ;
    w.az = 1.1 + rand() * FLUTTER.roamXZ;
    w.ay = 0.3 + rand() * FLUTTER.roamY;
    w.fx = 0.4 + rand() * 0.5;
    w.fy = 0.5 + rand() * 0.6;
    w.fz = 0.4 + rand() * 0.5;
    w.phase = rand() * Math.PI * 2;
    w.flap = 9 + rand() * 5;
    w.size = 0.8 + rand() * 0.5;
    w.meadow = rand() < 0.4;
  }
  // Whatever the cell didn't fill (mountain shoulders, open water,
  // the summit column) simply doesn't flutter.
  for (let i = picked; i < wings.length; i++) {
    wings[i].ax = 0;
    wings[i].ay = 0;
    wings[i].az = 0;
  }
}

export function Butterflies() {
  const mesh = useRef<THREE.InstancedMesh>(null);

  // Firstlight's own palette dyes the wings (single color truth):
  // §6 maps butterflies to meadowSun — a pale lean over most of
  // the wings, a deeper lean for the minority (was an accent +
  // meadow two-tone).
  useLayoutEffect(() => {
    cellX = NaN;
    cellZ = NaN;
    clock = 0;
    const pal = resolveWorld(0).palette;
    creamTint.set("#ffffff").lerp(new THREE.Color(pal.terrain.meadowSun), 0.3);
    meadowTint.set("#ffffff").lerp(new THREE.Color(pal.terrain.meadowSun), 0.55);
  }, []);

  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im || useGameStore.getState().menuOpen) return;
    const dt = Math.min(delta, 0.1);
    clock += dt;
    reseed();

    let n = 0;
    for (const w of wings) {
      if (w.ax === 0) continue;
      const px = Math.sin(clock * w.fx + w.phase) * w.ax;
      const pz = Math.cos(clock * w.fz + w.phase * 1.7) * w.az;
      const py = Math.sin(clock * w.fy + w.phase * 2.3) * w.ay;
      // Heading along the wander's (analytic) velocity, the fish's
      // convention: yaw faces (sin, cos).
      const vx = w.ax * w.fx * Math.cos(clock * w.fx + w.phase);
      const vz = -w.az * w.fz * Math.sin(clock * w.fz + w.phase * 1.7);
      const flap = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(clock * w.flap + w.phase * 5));
      pose.position.set(w.hx + px, w.hy + py, w.hz + pz);
      pose.rotation.set(0, Math.atan2(vx, vz), 0);
      pose.scale.set(w.size * flap, w.size, w.size);
      pose.updateMatrix();
      im.setMatrixAt(n, pose.matrix);
      im.setColorAt(n, w.meadow ? meadowTint : creamTint);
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
      args={[butterflyGeometry, wingMaterial, FLUTTER.count]}
      frustumCulled={false}
    />
  );
}
