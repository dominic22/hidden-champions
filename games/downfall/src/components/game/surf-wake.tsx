"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { FOOT } from "@/lib/contact";
import { playerTracking as pilot } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { resolveWorld } from "@/lib/worlds";
import { gustAt, uWindTime } from "./props";

// Two fans of flecks left in world space. A carve throws a wider fan
// from the outside boot, so the turn reads even against a uniform slope.
const COUNT = 32;
// A4 · the wake's speed curve: spray scales from a walk-in carve to
// the 26 m/s top speed — flecks spawn denser, fly wider and higher —
// and past ~19 m/s they stretch into streaks: the light speed-line
// read at full send. Same single InstancedMesh, zero allocations.
const WAKE_SPEED = {
  /** Speed (m/s) where spray starts — a slower carve barely dusts. */
  from: 2,
  /** Top speed (m/s) — full spray (slide.ts TOP_SPEED). */
  to: 26,
  /** Speed (m/s) where flecks start stretching into streaks. */
  streakFrom: 19,
  /** Fleck → streak length multiplier at full speed. */
  streak: 3.2,
  /** §11 · foam fleck lifetime (s) — outlives the spray ~3× so the
   *  wake leaves a fading trace on the waterline. */
  foamLife: 0.92,
  /** §11 · the share of the fan that is foam, not spray. */
  foamShare: 0.34,
} as const;
const pose = new THREE.Object3D();
// PAINTED DAY §6 · the wake reads the active world's foam (single
// color truth with the waterline: Firstlight's milk foam, Moonwake's
// bio-foam; was a hardcoded warm-cream hex). Character persists
// across world jumps, so the tint re-reads on world change inside
// the frame gate — the land-puff discipline: no subscription, no
// per-frame work.
const wakeMaterial = new THREE.MeshBasicMaterial({
  color: resolveWorld(0).palette.water.foam,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
});
let wakeWorld = -1;
export function SurfWake() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const particles = useRef(
    Array.from({ length: COUNT }, () => ({
      point: new THREE.Vector3(),
      age: 1,
      /** §11 · this fleck's lifetime — spray's short arc, or the
       *  foam's lingering trace (see WAKE_SPEED.foamLife). */
      life: 0.34,
      /** §11 · foam flecks hug the waterline and never streak. */
      foam: false,
      yaw: 0,
      spread: 0,
      spray: 0,
      streak: 0,
    })),
  );
  const cursor = useRef(0);
  const clock = useRef(0);
  useFrame((_, delta) => {
    const im = mesh.current;
    const { menuOpen, worldIndex } = useGameStore.getState();
    if (!im || menuOpen) return;
    // §6 · the wake tint tracks the ACTIVE world — written only on
    // change, never per frame.
    if (worldIndex !== wakeWorld) {
      wakeWorld = worldIndex;
      wakeMaterial.color.set(resolveWorld(worldIndex).palette.water.foam);
    }
    const dt = Math.min(delta, 0.1);
    clock.current += dt;
    // The one gust field (props.tsx gustAt): the same swell the sail
    // flutters on grabs the wake too — flecks spawn denser and fly
    // wider through a gust, sparser in the calm. One sample per
    // frame, folded into the spawn gate and the spray channel.
    const gust = gustAt(uWindTime.value);
    // The spray intensity (0..1): denser spawn, wider fan, higher
    // flecks as the ride speeds up.
    const speed = pilot.moveSpeed;
    const spray = THREE.MathUtils.clamp(
      (speed - WAKE_SPEED.from) / (WAKE_SPEED.to - WAKE_SPEED.from),
      0,
      1,
    );
    const streak = THREE.MathUtils.clamp(
      (speed - WAKE_SPEED.streakFrom) / (WAKE_SPEED.to - WAKE_SPEED.streakFrom),
      0,
      1,
    );
    if (
      !pilot.airborne &&
      pilot.slide > 0.3 &&
      spray > 0 &&
      clock.current > (0.03 - 0.014 * spray) * (1.25 - 0.5 * gust)
    ) {
      clock.current = 0;
      for (const side of [-1, 1]) {
        const p = particles.current[cursor.current++ % COUNT];
        p.point.copy(pilot.pos);
        p.point.y -= FOOT - 0.06;
        p.age = 0;
        p.yaw = pilot.heading;
        // The gust swells the throw before it rides the fan: a
        // carve in a gust kicks a bigger, higher fan than the same
        // carve in the calm.
        p.spray = Math.min(1, spray * (0.8 + 0.45 * gust));
        p.spread =
          side * (0.45 + Math.random() * 0.8) * (1 + 0.6 * p.spray) +
          pilot.slideLean * 0.95;
        p.streak = streak;
        // §11 · foam persistence: a third of the fan is foam, not
        // spray — it hugs the waterline where the carve passed and
        // outlives the spray ~3×, so the wake leaves a fading trace
        // on the water (the dry meadow carve answers the same beat
        // with its dust kick, land-puff.tsx).
        p.foam = Math.random() < WAKE_SPEED.foamShare;
        p.life = p.foam ? WAKE_SPEED.foamLife : 0.34;
      }
    }
    let n = 0;
    for (const p of particles.current) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const u = p.age / p.life;
      // Foam hugs the line it was thrown on; spray rides its fan.
      const offset = p.foam
        ? Math.sign(p.spread) * 0.05 + p.spread * 0.22 * u
        : Math.sign(p.spread) * 0.12 + p.spread * p.age;
      pose.position.copy(p.point);
      pose.position.x += Math.cos(p.yaw) * offset;
      pose.position.z -= Math.sin(p.yaw) * offset;
      // The loft lifts and lengthens with speed — a hard carve's
      // flecks hang in the air, a walk-in's barely leave the deck.
      // Foam settles back onto the waterline instead.
      pose.position.y += p.foam
        ? u * (0.1 - 0.1 * u)
        : u * (0.42 + 0.5 * p.spray - (0.26 + 0.2 * p.spray) * u);
      pose.rotation.set(0, p.yaw, u * (p.foam ? 0.8 : 3));
      pose.scale
        .set(
          0.045,
          0.038,
          0.19 * (1 + WAKE_SPEED.streak * (p.foam ? 0 : p.streak)),
        )
        .multiplyScalar((0.55 + 0.45 * p.spray) * (1 - u));
      pose.updateMatrix();
      im.setMatrixAt(n++, pose.matrix);
    }
    im.count = n;
    if (n) im.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, wakeMaterial, COUNT]} frustumCulled={false}>
      <octahedronGeometry />
    </instancedMesh>
  );
}
