"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { gradientMap, PALETTE } from "@/lib/palette";

// The authored low-poly pilot (design §4,
// .opencode/design/downfall-world/design.md). Authored facing +z: ecctrl's
// autoBalance yaws the grounded body's +z along movement and children
// inherit it — never counter-rotate inside the Ecctrl subtree. Total height
// 1.2 m, feet at y ≈ −0.6, origin = the body origin (the 0.2 m floatHeight
// hover is an accepted toon convention). All parts share the palette's
// toon ramp (§2.9); materials are created once at module scope.

const toon = (hex: string) =>
  new THREE.MeshToonMaterial({ color: hex, gradientMap });

const mats = {
  jacket: toon(PALETTE.pilot.jacket),
  pants: toon(PALETTE.pilot.pants),
  boots: toon(PALETTE.pilot.boots),
  backpack: toon(PALETTE.pilot.backpack),
  bedroll: toon(PALETTE.pilot.bedroll),
  cap: toon(PALETTE.pilot.cap),
  skin: toon(PALETTE.pilot.skin),
};

// Exponential approach for the hang pose (module scope — no per-frame
// closure allocation).
function reachLimb(
  limb: THREE.Group,
  targetX: number,
  targetZ: number,
  k: number,
) {
  limb.rotation.x += (targetX - limb.rotation.x) * k;
  limb.rotation.z += (targetZ - limb.rotation.z) * k;
}

export function Pilot({ mode }: { mode: "grounded" | "gliding" }) {
  const menuOpen = useGameStore((s) => s.menuOpen);
  const rootBob = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Mesh>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const sway = useRef<THREE.Group>(null);
  const anim = useRef({ phase: 0, t: 0 });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const a = anim.current;
    // Cosmetic clock (breath, sway): keeps running while the pause menu is
    // open — the HUD design sanctions cosmetic world motion during pause.
    a.t += dt;
    const breath = Math.sin(a.t * 1.8);

    if (mode === "grounded") {
      // Stride integrates the tracked speed (3.4 rad per metre — no
      // foot-slide at walk). While the menu is open the character
      // controller stops writing moveSpeed, so the phase freezes here and
      // the stride holds mid-pose instead of running in place.
      if (!menuOpen) a.phase += playerTracking.moveSpeed * dt * 3.4;

      const moveBlend = THREE.MathUtils.clamp(
        playerTracking.moveSpeed / 1.2,
        0,
        1,
      );
      const runBlend = THREE.MathUtils.clamp(
        (playerTracking.moveSpeed - 4.5) / 3.5,
        0,
        1,
      );
      const legAmp = (0.55 + 0.35 * runBlend) * moveBlend;
      const armAmp = (0.38 + 0.3 * runBlend) * moveBlend;
      const idleBlend = 1 - moveBlend;
      const idleArm = (-0.05 + breath * 0.02) * idleBlend;

      if (armL.current)
        armL.current.rotation.x = -Math.sin(a.phase) * armAmp + idleArm;
      if (armR.current)
        armR.current.rotation.x = Math.sin(a.phase) * armAmp + idleArm;
      if (legL.current)
        legL.current.rotation.x = Math.sin(a.phase) * legAmp;
      if (legR.current)
        legR.current.rotation.x = -Math.sin(a.phase) * legAmp;
      if (rootBob.current)
        rootBob.current.position.y =
          Math.sin(2 * a.phase) * 0.02 * moveBlend +
          breath * 0.006 * idleBlend;
      if (torso.current) {
        const s = 1 + breath * 0.015 * idleBlend;
        torso.current.scale.set(s, 1, s);
      }
    } else {
      // Gliding: the authored hang pose (§4.3), approached exponentially,
      // plus the cosmetic pendulum sway (§4.4) in the wrapper group — never
      // on the glider root, which is overwritten every frame.
      const k = 1 - Math.exp(-8 * dt);
      if (armL.current) reachLimb(armL.current, -2.35, -0.12, k);
      if (armR.current) reachLimb(armR.current, -2.35, 0.12, k);
      if (legL.current) reachLimb(legL.current, -0.3, 0.05, k);
      if (legR.current) reachLimb(legR.current, -0.22, -0.05, k);
      if (sway.current) {
        sway.current.rotation.x = Math.sin(a.t * 0.9) * 0.035;
        sway.current.rotation.z = Math.sin(a.t * 0.62) * 0.045;
      }
    }
  });

  const body = (
    <group ref={rootBob}>
      <mesh ref={torso} position={[0, 0.21, 0]} material={mats.jacket}>
        <boxGeometry args={[0.28, 0.34, 0.2]} />
      </mesh>
      <mesh position={[0, 0.46, 0]} material={mats.skin}>
        <sphereGeometry args={[0.13, 12, 10]} />
      </mesh>
      {/* Cap + brim: the one warm accent on the head. */}
      <mesh position={[0, 0.465, 0]} material={mats.cap}>
        <sphereGeometry
          args={[0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]}
        />
      </mesh>
      <mesh position={[0, 0.455, 0.135]} material={mats.cap}>
        <boxGeometry args={[0.11, 0.025, 0.07]} />
      </mesh>
      {/* Backpack + bedroll: warm focal cues for the back view — the
          camera's view while gliding. */}
      <mesh position={[0, 0.22, -0.165]} material={mats.backpack}>
        <boxGeometry args={[0.24, 0.3, 0.13]} />
      </mesh>
      <mesh
        position={[0, 0.4, -0.165]}
        rotation={[0, 0, Math.PI / 2]}
        material={mats.bedroll}
      >
        <cylinderGeometry args={[0.05, 0.05, 0.26, 8]} />
      </mesh>
      {/* Arms pivot at the shoulders, legs at the hips. */}
      <group ref={armL} position={[-0.18, 0.34, 0]}>
        <mesh position={[0, -0.18, 0]} material={mats.jacket}>
          <boxGeometry args={[0.08, 0.36, 0.08]} />
        </mesh>
        <mesh position={[0, -0.38, 0.01]} material={mats.boots}>
          <sphereGeometry args={[0.045, 8, 6]} />
        </mesh>
      </group>
      <group ref={armR} position={[0.18, 0.34, 0]}>
        <mesh position={[0, -0.18, 0]} material={mats.jacket}>
          <boxGeometry args={[0.08, 0.36, 0.08]} />
        </mesh>
        <mesh position={[0, -0.38, 0.01]} material={mats.boots}>
          <sphereGeometry args={[0.045, 8, 6]} />
        </mesh>
      </group>
      <group ref={legL} position={[-0.09, -0.05, 0]}>
        <mesh position={[0, -0.25, 0]} material={mats.pants}>
          <boxGeometry args={[0.1, 0.5, 0.1]} />
        </mesh>
        <mesh position={[0, -0.5, 0.03]} material={mats.boots}>
          <boxGeometry args={[0.11, 0.09, 0.15]} />
        </mesh>
      </group>
      <group ref={legR} position={[0.09, -0.05, 0]}>
        <mesh position={[0, -0.25, 0]} material={mats.pants}>
          <boxGeometry args={[0.1, 0.5, 0.1]} />
        </mesh>
        <mesh position={[0, -0.5, 0.03]} material={mats.boots}>
          <boxGeometry args={[0.11, 0.09, 0.15]} />
        </mesh>
      </group>
    </group>
  );

  return mode === "gliding" ? <group ref={sway}>{body}</group> : body;
}
