"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { FOOT } from "@/lib/contact";
import { playerTracking as pilot } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { SEA_LEVEL } from "@/lib/terrain";
import { resolveWorld } from "@/lib/worlds";

// A4 · wading ripples: flat rings on the water plane while the pilot
// walks the shallows, plus a concentric burst when a landing
// splashes down in the band (the puff's sea-spray partner). One
// InstancedMesh — the one new ring mesh the plan allows. The fade
// is per-instance COLOR, not opacity: each ring eases from the
// world's foam toward its shallow-water color (§6 — single color
// truth) and dissolves into the plane it lies on — the toon
// answer, no shader work. The tints are read at mount and again on
// every world change (the pool lives at module scope, the
// land-puff pattern), and the clock freezes on pause.
const RIPPLES = {
  /** Rings in the pool. */
  count: 10,
  /** Ring lifetime (seconds) — a slow boil-out, not a splash pop. */
  life: 1.15,
  /** Emit interval while wading (seconds). */
  interval: 0.34,
  /** Ring inner → outer radius at emit (metres). */
  r0: 0.32,
  /** Outer radius at fade-out on a hard splash (metres). */
  r1: 1.7,
  /** The landing burst's ring count (concentric, staggered). */
  burst: 3,
} as const;

const ringGeo = (() => {
  const g = new THREE.RingGeometry(0.82, 1, 20);
  g.deleteAttribute("uv");
  g.rotateX(-Math.PI / 2);
  return g;
})();

const ringMat = new THREE.MeshBasicMaterial({
  color: "#ffffff",
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});

// PAINTED DAY §6 · the ripple's two ends read the active world's
// water: the birth flash is the world's foam — the waterline's
// own, Firstlight milk foam to Moonwake's bio-foam — and the fade
// target its shallow plane color. Character persists across world
// jumps, so readRippleTints re-reads both at mount and on every
// world change (no subscription, no per-frame work).
const FOAM = new THREE.Color(resolveWorld(0).palette.water.foam);
const shallow = new THREE.Color();
const tint = new THREE.Color();
const pose = new THREE.Object3D();
let rippleWorld = -1;
function readRippleTints(worldIndex: number) {
  const pal = resolveWorld(worldIndex).palette;
  FOAM.set(pal.water.foam);
  shallow.set(pal.water.shallow);
}

interface Ring {
  x: number;
  z: number;
  age: number;
  r1: number;
}

const rings: Ring[] = Array.from({ length: RIPPLES.count }, () => ({
  x: 0,
  z: 0,
  age: RIPPLES.life + 1,
  r1: 0,
}));
let cursor = 0;
let stepT: number = RIPPLES.interval;

function emit(x: number, z: number, r1: number, age = 0) {
  const r = rings[cursor++ % RIPPLES.count];
  r.x = x;
  r.z = z;
  r.age = age;
  r.r1 = r1;
}

export function WadeRipples() {
  const mesh = useRef<THREE.InstancedMesh>(null);

  // The world's ripple tints (§6: foam start + shallow fade target)
  // plus the landing splash burst — seeded from the touchdown this
  // mount follows, the land-puff discipline (one getState read,
  // before paint, no subscription). The frame gate below re-reads
  // the tints on world change (see readRippleTints).
  useLayoutEffect(() => {
    const { landingPoint, landingSink, worldIndex } = useGameStore.getState();
    rippleWorld = worldIndex;
    readRippleTints(worldIndex);
    const floor = landingPoint.y - FOOT;
    const impact = THREE.MathUtils.clamp(-landingSink / 18, 0, 1);
    if (floor < SEA_LEVEL + 0.35 && impact > 0.12) {
      for (let i = 0; i < RIPPLES.burst; i++) {
        emit(
          landingPoint.x,
          landingPoint.z,
          RIPPLES.r1 * (0.5 + 0.5 * impact),
          -i * 0.16,
        );
      }
    }
  }, []);

  useFrame((_, delta) => {
    const im = mesh.current;
    const { menuOpen, worldIndex } = useGameStore.getState();
    if (!im || menuOpen) return;
    // §6 · the ripple tints track the ACTIVE world — Character
    // persists across world jumps, so the mount read alone would
    // fade every world's rings toward the first world's shallows.
    if (worldIndex !== rippleWorld) {
      rippleWorld = worldIndex;
      readRippleTints(worldIndex);
    }
    const dt = Math.min(delta, 0.1);
    // Wade emission: rings under the feet while actually wading and
    // moving (the same band the ground controller's drag reads). A
    // standstill stays glassy; the clock resets off-water so the
    // first step in answers at once.
    const floor = pilot.pos.y - FOOT;
    const wading = floor < SEA_LEVEL + 0.15 && floor > SEA_LEVEL - 1.2;
    if (wading && !pilot.airborne && pilot.moveSpeed > 0.7) {
      stepT += dt;
      if (stepT >= RIPPLES.interval) {
        stepT = 0;
        emit(pilot.pos.x, pilot.pos.z, RIPPLES.r1 * 0.55);
      }
    } else {
      stepT = RIPPLES.interval;
    }
    let live = 0;
    for (const r of rings) {
      if (r.age > RIPPLES.life) continue;
      r.age += dt;
      if (r.age < 0 || r.age > RIPPLES.life) continue;
      const u = r.age / RIPPLES.life;
      // Ease-out growth: the ring spends the first beats swelling,
      // the last ones hanging still while the color dissolves it.
      const grow = 1 - Math.pow(1 - u, 2.2);
      const rad = RIPPLES.r0 + (r.r1 - RIPPLES.r0) * grow;
      pose.position.set(r.x, SEA_LEVEL + 0.02, r.z);
      pose.rotation.set(0, 0, 0);
      pose.scale.set(rad, 1, rad);
      pose.updateMatrix();
      im.setMatrixAt(live, pose.matrix);
      tint.copy(FOAM).lerp(shallow, Math.pow(u, 0.7));
      im.setColorAt(live, tint);
      live++;
    }
    im.count = live;
    if (live) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[ringGeo, ringMat, RIPPLES.count]}
      frustumCulled={false}
    />
  );
}
