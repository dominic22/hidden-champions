"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { playerTracking } from "@/lib/player";
import { useGameStore, type AerialPhase } from "@/lib/store";
import { gustAt, uWindTime } from "./props";

// State-reactive airflow VFX needles (`03-gliding.png`, `04-jumpsuit.png`,
// `05-freefall.png`, design §3.4):
// - `falling`: 16 crisp vertical wind-streak needles rushing upward past the
//   skydiver
// - `gliding`: 2 subtle wingtip vortex threads streaming aft from the outer
//   wooden spars (a pair per tip), plus up to 18 dive-revealed rush streaks
// - `jumpsuit`: 22 elongated high-speed slipstream streaks rushing aft along
//   the dive vector, each gated by the live speed (the A2 density scale).
// The hold-Space dive blend (`playerTracking.dive`, 0..1) intensifies every
// state — faster, longer, denser streaks — and in gliding fades in vertical
// rush streaks under the sail: the air screaming past an open canopy that
// is sinking ~5x its cruise.
// Single InstancedMesh (1 draw call, zero per-frame allocations).

const MAX_LINES = 22;

// A2 · speed-scaled density for the jumpsuit slipstream: each slot
// fades in as the live forward speed (easing 14 → 42 into the
// wingsuit's cruise) crosses its threshold — a handful of streaks
// at the entry, all 22 on the committed line. One continuous scale,
// so the gate never pops a slot in mid-fade.
const SLIPSTREAM = { from: 14, to: 42 } as const;

const needleGeo = (() => {
  const g = new THREE.CylinderGeometry(0.008, 0.0015, 1, 5);
  g.deleteAttribute("uv");
  return g;
})();

const needleMat = new THREE.MeshBasicMaterial({
  color: PALETTE.character.wind,
  transparent: true,
  opacity: 0.52,
  depthWrite: false,
});

interface StreakSlot {
  angle: number;
  radius: number;
  progress: number;
  speed: number;
  len: number;
}

const SLOTS: StreakSlot[] = Array.from({ length: MAX_LINES }, (_, i) => ({
  angle: (i / MAX_LINES) * Math.PI * 2 + (i % 3) * 0.41,
  radius: 0.95 + ((i * 37) % 100) * 0.014,
  progress: (i / MAX_LINES) % 1,
  speed: 0.85 + ((i * 53) % 100) * 0.004,
  len: 1.5 + ((i * 29) % 100) * 0.012,
}));

const scratch = {
  m: new THREE.Matrix4(),
  p: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  s: new THREE.Vector3(),
  zero: new THREE.Matrix4().makeScale(0, 0, 0),
};
const ROT_X_90 = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  Math.PI / 2,
);
const IDENTITY_Q = new THREE.Quaternion();

export function WindLines({ phase }: { phase: AerialPhase }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const clock = useRef(0);

  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    for (let i = 0; i < MAX_LINES; i++) {
      im.setMatrixAt(i, scratch.zero);
    }
    im.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im) return;
    if (!menuOpen) {
      clock.current += Math.min(delta, 1 / 20);
    }
    const t = clock.current;
    // The Space-dive blend (0..1): every intensifier below is a
    // continuous scale on it — the streaks ride the same ease the
    // flight targets do, never a pop.
    const dive = playerTracking.dive;
    // The one gust field (props.tsx gustAt): the needles thin and
    // slow in the calm, thicken and rush in the swell — the air
    // itself has weather, the same the sail flutters on.
    const gust = gustAt(uWindTime.value);
    const gustOpacity = 0.78 + 0.4 * gust;
    const gustSpeed = 0.85 + 0.3 * gust;

    if (phase === "falling") {
      // Note: Airborne group is pitched ~1.2 rad in freefall, so relative
      // upward airflow in body-local space streams along -z/+y (~ -z in prone).
      // The dive pushes the same needles faster and longer — the -60 m/s
      // cap is ~30% past the -46 cruise, and the streaks say so.
      needleMat.opacity = (0.48 + 0.12 * dive) * gustOpacity;
      for (let i = 0; i < MAX_LINES; i++) {
        if (i >= 16) {
          im.setMatrixAt(i, scratch.zero);
          continue;
        }
        const sl = SLOTS[i];
        const u = (sl.progress + t * sl.speed * (1.9 + 1.1 * dive) * gustSpeed) % 1;
        const fade = Math.sin(u * Math.PI);
        const x = Math.cos(sl.angle) * sl.radius;
        const y = Math.sin(sl.angle) * sl.radius * 0.75;
        const z = 2.4 - u * 5.2;
        scratch.p.set(x, y, z);
        scratch.q.copy(ROT_X_90);
        scratch.s.set(1, sl.len * (0.6 + 0.6 * fade) * (1 + 0.25 * dive), 1);
        scratch.m.compose(scratch.p, scratch.q, scratch.s);
        im.setMatrixAt(i, scratch.m);
      }
    } else if (phase === "jumpsuit") {
      // Dense fast slipstream needles rushing aft along -y (body length axis
      // when pitched +1.34 rad prone: head is +y, feet are -y!). The dive
      // steepens the committed line — the streaks run faster and stretch.
      needleMat.opacity = (0.62 + 0.1 * dive) * gustOpacity;
      // A2 · the speed gate (see SLIPSTREAM): slot i joins as the
      // live speed crosses i/MAX_LINES of the build — the
      // slipstream thickens with the dive instead of holding a
      // fixed count.
      const speedK =
        (playerTracking.moveSpeed - SLIPSTREAM.from) /
        (SLIPSTREAM.to - SLIPSTREAM.from);
      for (let i = 0; i < MAX_LINES; i++) {
        const gate = THREE.MathUtils.clamp(speedK * MAX_LINES - i, 0, 1);
        if (gate <= 0.02) {
          im.setMatrixAt(i, scratch.zero);
          continue;
        }
        const sl = SLOTS[i];
        const u = (sl.progress + t * sl.speed * (3.1 + 1.3 * dive) * gustSpeed) % 1;
        const fade = Math.sin(u * Math.PI);
        const x = Math.cos(sl.angle) * (sl.radius * 0.95);
        const z = Math.sin(sl.angle) * (sl.radius * 0.55) - 0.1;
        const y = 2.2 - u * 5.6;
        scratch.p.set(x, y, z);
        scratch.q.copy(IDENTITY_Q);
        scratch.s.set(
          1.15,
          sl.len * 1.45 * (0.5 + 0.65 * fade) * (1 + 0.2 * dive) * gate,
          1.15,
        );
        scratch.m.compose(scratch.p, scratch.q, scratch.s);
        im.setMatrixAt(i, scratch.m);
      }
    } else {
      // Gliding: 2 delicate wingtip slipstream threads streaming along -z,
      // and under a dive the idle slots fade in as vertical rush streaks:
      // the craft sinks belly-first, so the relative wind screams upward
      // past the pilot, feet -> head (+y in body space). Travel -1.7..+0.7
      // with lengths <= 2.75 keeps the streak edges (top <= ~1.1) under the
      // canopy's flight mount (+1.42) and the wingtip anchors (+1.12) —
      // wind past the body, never through the sail. Length IS the fade
      // (sin · dive), so the streaks grow out of nothing with the blend:
      // no pop at ease-in.
      needleMat.opacity = (0.3 + 0.2 * dive) * gustOpacity;
      for (let i = 0; i < MAX_LINES; i++) {
        if (i >= 4) {
          const sl = SLOTS[i];
          const u = (sl.progress + t * sl.speed * 2.2 * gustSpeed) % 1;
          const fade = Math.sin(u * Math.PI) * dive;
          scratch.p.set(
            Math.cos(sl.angle) * sl.radius * 1.35,
            -1.7 + u * 2.4,
            Math.sin(sl.angle) * sl.radius * 0.6,
          );
          scratch.q.copy(IDENTITY_Q);
          scratch.s.set(0.9, sl.len * fade * 0.95, 0.9);
          scratch.m.compose(scratch.p, scratch.q, scratch.s);
          im.setMatrixAt(i, scratch.m);
          continue;
        }
        const side = i % 2 === 0 ? -1 : 1;
        const pair = Math.floor(i / 2);
        const u = (pair * 0.5 + t * (1.35 + 1.6 * dive) * gustSpeed) % 1;
        const fade = Math.sin(u * Math.PI);
        scratch.p.set(side * 1.86, 1.12, -0.4 - u * 2.8);
        scratch.q.copy(ROT_X_90);
        scratch.s.set(0.85, 1.8 * fade, 0.85);
        scratch.m.compose(scratch.p, scratch.q, scratch.s);
        im.setMatrixAt(i, scratch.m);
      }
    }
    im.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[needleGeo, needleMat, MAX_LINES]}
      frustumCulled={false}
    />
  );
}
