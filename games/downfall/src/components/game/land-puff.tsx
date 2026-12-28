"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { FOOT } from "@/lib/contact";
import { playerTracking as pilot } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { SEA_LEVEL } from "@/lib/terrain";
import { resolveWorld } from "@/lib/worlds";

// A1 · the touchdown puff — the landing beat's third act (the pilot
// squashes, the camera dips, the ground answers). One InstancedMesh
// bursts a ring of low-poly motes at the touchdown point, tinted by
// the surface the landing point sits on — always from the ACTIVE
// world's palette, never a hardcoded Windcrag color:
//   at/below the wade band    → sea spray (shallows whitened to foam),
//   above the world's snowline → snow kick,
//   the shore band above sea  → sand,
//   otherwise                  → dry trail dust.
// Count, speed and size scale with the same 18 m/s full-impact
// strength as the pilot's LAND and the camera's LAND_DIP, so all
// three beats always agree on how hard the touchdown was. The burst
// is authored, not simulated: a flat ring with a light loft, heavy
// drag and scale-as-fade (the surf-wake fleck discipline — one draw
// call, zero per-frame allocations). The same pool also emits the
// A4 footstep wisps while running (throttled; wading is the ripple
// rings' job, `wade-ripples.tsx`). Pause freezes everything mid-air
// (the surf-wake rule); a quick redeploy simply outruns the motes.
const PUFF = {
  /** Sink (m/s) that reads as a full burst — matches pilot LAND.full. */
  full: 18,
  /** Mote lifetime (seconds). */
  life: 0.62,
  /** A4 · footstep puffs: emit interval while running (s) — every
   *  other footfall at the shipped cadence, a read of dust, not a
   *  step counter. */
  stepInterval: 0.3,
  /** Footstep motes per emit (small, low, a wisp). */
  stepCount: 3,
} as const;

const COUNT = 26;

// A4 · the footstep throttle clock and the round-robin cursor the
// footsteps emit through (the landing burst always claims the pool
// from index 0; footsteps overwrite the oldest slots in flight —
// a burst right after a run simply replaces the wisps in view).
let stepT: number = PUFF.stepInterval;
let cursor = 0;

const WHITE = new THREE.Color("#ffffff");
const tint = new THREE.Color();
const pose = new THREE.Object3D();

/** The active world's surface tint at a ground height (see header).
 *  Returns the shared scratch — read it before the next call. */
function surfaceTint(y: number): THREE.Color {
  const world = resolveWorld(useGameStore.getState().worldIndex);
  const pal = world.palette;
  // Wade band: sea level ± a boot's depth reads as surf and spray.
  if (y < SEA_LEVEL + 0.4) {
    return tint.set(pal.water.shallow).lerp(WHITE, 0.52);
  }
  if (y > world.terrain.snowLine) return tint.set(pal.terrain.snow);
  if (y < SEA_LEVEL + 3.4) return tint.set(pal.terrain.sand);
  return tint.set(pal.terrain.trail);
}

interface Mote {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  size: number;
  rx: number;
  ry: number;
  spin: number;
}

// The mote pool lives at module scope (the wind-lines SLOTS
// pattern): React never owns it, useFrame may mutate it freely, and
// a redeploy→re-land chain simply overwrites the oldest ring while
// any surviving motes keep flying.
const motes: Mote[] = Array.from({ length: COUNT }, () => ({
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  color: new THREE.Color(),
  age: PUFF.life,
  size: 0,
  rx: 0,
  ry: 0,
  spin: 0,
}));

export function LandPuff() {
  const mesh = useRef<THREE.InstancedMesh>(null);

  // Seed from the landing this mount follows — same discipline as
  // the pilot's LAND seed: one `getState` read before the first
  // paint, no subscription, no re-render. A flare's lift (rising
  // touchdown) answers with nothing at all.
  useLayoutEffect(() => {
    const { landingPoint, landingSink } = useGameStore.getState();
    const impact = THREE.MathUtils.clamp(-landingSink / PUFF.full, 0, 1);
    if (impact < 0.08) return;
    const ground = landingPoint.y - FOOT + 0.04;
    surfaceTint(ground);
    const n = Math.round(10 + 16 * impact);
    for (let i = 0; i < n; i++) {
      const m = motes[i];
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.5 + Math.random() * 0.9;
      const out = (1.4 + Math.random() * 1.6) * (0.45 + 0.85 * impact);
      m.pos.set(
        landingPoint.x + Math.cos(ang) * rad,
        ground,
        landingPoint.z + Math.sin(ang) * rad,
      );
      m.vel.set(
        Math.cos(ang) * out,
        (0.9 + Math.random() * 1.3) * (0.5 + 0.7 * impact),
        Math.sin(ang) * out,
      );
      m.color.copy(tint);
      m.age = 0;
      m.size = (0.05 + Math.random() * 0.09) * (0.6 + 0.8 * impact);
      m.rx = Math.random() * Math.PI * 2;
      m.ry = Math.random() * Math.PI * 2;
      m.spin = (Math.random() - 0.5) * 7;
    }
  }, []);

  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im || useGameStore.getState().menuOpen) return;
    const dt = Math.min(delta, 0.1);
    // A4 · footstep puffs: a throttled wisp at the feet while
    // running on dry ground — skipped in the wade band (the ripple
    // rings own water), mid-jump and while surfing (the wake owns
    // the carve). The clock resets when the run stops so the first
    // step on new ground answers at once.
    const dry = pilot.pos.y - FOOT > SEA_LEVEL + 0.1;
    if (
      dry &&
      !pilot.airborne &&
      pilot.slide < 0.3 &&
      pilot.moveSpeed > 3.4
    ) {
      stepT += dt;
      if (stepT >= PUFF.stepInterval) {
        stepT = 0;
        surfaceTint(pilot.pos.y - FOOT);
        for (let j = 0; j < PUFF.stepCount; j++) {
          const m = motes[cursor++ % COUNT];
          const ang = Math.random() * Math.PI * 2;
          m.pos.set(
            pilot.pos.x + Math.cos(ang) * 0.12,
            pilot.pos.y - FOOT + 0.03,
            pilot.pos.z + Math.sin(ang) * 0.12,
          );
          m.vel.set(
            (Math.random() - 0.5) * 0.7,
            0.45 + Math.random() * 0.5,
            (Math.random() - 0.5) * 0.7,
          );
          m.color.copy(tint);
          m.age = 0;
          m.size = 0.03 + Math.random() * 0.026;
          m.rx = Math.random() * Math.PI * 2;
          m.ry = Math.random() * Math.PI * 2;
          m.spin = (Math.random() - 0.5) * 7;
        }
      }
    } else if (
      // §11 · the meadow carve's kick: on dry ground the carve
      // answers with dust and a leaf fleck thrown off its outside
      // edge — the same throttled wisp grammar as the footstep, the
      // dry-land twin of the waterline wake's spray (surf-wake.tsx
      // owns the wet carve; the `dry` gate keeps the two from ever
      // double-answering).
      dry &&
      !pilot.airborne &&
      pilot.slide > 0.3 &&
      pilot.moveSpeed > 4
    ) {
      stepT += dt;
      if (stepT >= PUFF.stepInterval * 0.7) {
        stepT = 0;
        const heading = pilot.heading;
        const fx = Math.sin(heading);
        const fz = Math.cos(heading);
        const rx = Math.cos(heading);
        const rz = -Math.sin(heading);
        const outside = -(Math.sign(pilot.slideLean) || 1);
        surfaceTint(pilot.pos.y - FOOT);
        for (let j = 0; j < 3; j++) {
          const m = motes[cursor++ % COUNT];
          const lateral = outside * (0.25 + Math.random() * 0.25);
          const along = -0.1 - Math.random() * 0.2;
          m.pos.set(
            pilot.pos.x + rx * lateral + fx * along,
            pilot.pos.y - FOOT + 0.03,
            pilot.pos.z + rz * lateral + fz * along,
          );
          // Kicked out off the outside edge and trailing the carve
          // — the flecks stay where the boot tore them while the
          // ride moves on.
          m.vel.set(
            rx * outside * (0.6 + Math.random() * 0.9) -
              fx * (0.8 + Math.random() * 1.4),
            0.9 + Math.random() * 1.1,
            rz * outside * (0.6 + Math.random() * 0.9) -
              fz * (0.8 + Math.random() * 1.4),
          );
          // The wisp's last fleck reads the meadow's leaf litter
          // (the world's trees.accent — the same single-truth the
          // air motes read); the rest are the ground's own dust.
          if (j === 2) {
            m.color.set(
              resolveWorld(useGameStore.getState().worldIndex).palette.trees
                .accent,
            );
          } else {
            m.color.copy(tint);
          }
          m.age = 0;
          m.size = 0.035 + Math.random() * 0.04;
          m.rx = Math.random() * Math.PI * 2;
          m.ry = Math.random() * Math.PI * 2;
          m.spin = (Math.random() - 0.5) * 9;
        }
      }
    } else {
      stepT = PUFF.stepInterval;
    }
    let live = 0;
    for (const m of motes) {
      if (m.age >= PUFF.life) continue;
      m.age += dt;
      if (m.age >= PUFF.life) continue;
      // Heavy drag, light gravity — the motes hang a beat, then
      // settle instead of raining.
      const drag = Math.exp(-3.2 * dt);
      m.vel.x *= drag;
      m.vel.z *= drag;
      m.vel.y = m.vel.y * drag - 1.6 * dt;
      m.pos.addScaledVector(m.vel, dt);
      const u = m.age / PUFF.life;
      const pop = Math.min(u * 5, 1);
      const fade = 1 - u * u;
      pose.position.copy(m.pos);
      pose.rotation.set(m.rx + m.age * m.spin, m.ry + m.age * m.spin * 0.7, 0);
      pose.scale.setScalar(m.size * pop * fade);
      pose.updateMatrix();
      im.setMatrixAt(live, pose.matrix);
      im.setColorAt(live, m.color);
      live++;
    }
    im.count = live;
    if (live) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial transparent opacity={0.62} depthWrite={false} />
    </instancedMesh>
  );
}
