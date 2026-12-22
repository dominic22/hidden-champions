"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { useGameStore, type GamePhase } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { gradientMap, PALETTE } from "@/lib/palette";

// The authored low-poly pilot. This file is the living rig spec; the
// aerial poses implement .opencode/design/downfall-aerial/design.md
// (§2 falling, §3 jumpsuit, §5 goggles, §6 state table) — the gliding
// hang pose is the shipped original, frozen. Authored facing +z: ecctrl's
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
  goggleLens: toon(PALETTE.canopy.cream),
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

// Stride/air pose mix for the grounded pilot (module scope — no
// per-frame closure allocation): `airBlend` 1 replaces the stride with
// the airborne pose, itself mixed between fall and takeoff by
// `riseBlend` (the live vertical speed tips the pose as the ascent
// turns into a descent).
function mixPose(
  stride: number,
  fall: number,
  rise: number,
  airBlend: number,
  riseBlend: number,
) {
  return stride * (1 - airBlend) + (fall + (rise - fall) * riseBlend) * airBlend;
}

export function Pilot({ mode }: { mode: GamePhase }) {
  const menuOpen = useGameStore((s) => s.menuOpen);
  const rootBob = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Mesh>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const sway = useRef<THREE.Group>(null);
  const anim = useRef({ phase: 0, t: 0, air: 0 });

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
      // controller stops writing moveSpeed, so the phase freezes here
      // and the stride holds mid-pose instead of running in place;
      // mid-jump it freezes too — the airborne pose takes over.
      const airborne = playerTracking.airborne;
      if (!menuOpen && !airborne) a.phase += playerTracking.moveSpeed * dt * 3.4;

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

      // Airborne pose blend: takeoff sweeps the arms up and tucks the
      // lead leg; the fall spreads the arms out. The blend eases both
      // ways (k 10 ≈ 100 ms settle), so jumping out of a stride and
      // landing back into it read as sweeps, never snaps.
      a.air += ((airborne ? 1 : 0) - a.air) * (1 - Math.exp(-10 * dt));
      const ab = a.air;
      const rb = THREE.MathUtils.clamp(
        (playerTracking.verticalSpeed + 3) / 6,
        0,
        1,
      );

      if (armL.current) {
        armL.current.rotation.x = mixPose(
          -Math.sin(a.phase) * armAmp + idleArm,
          -0.45,
          -2.35,
          ab,
          rb,
        );
        armL.current.rotation.z = mixPose(0, -1.05, -0.25, ab, rb);
      }
      if (armR.current) {
        armR.current.rotation.x = mixPose(
          Math.sin(a.phase) * armAmp + idleArm,
          -0.45,
          -2.35,
          ab,
          rb,
        );
        armR.current.rotation.z = mixPose(0, 1.05, 0.25, ab, rb);
      }
      if (legL.current) {
        legL.current.rotation.x = mixPose(
          Math.sin(a.phase) * legAmp,
          0.35,
          0.85,
          ab,
          rb,
        );
        legL.current.rotation.z = mixPose(0, -0.08, -0.08, ab, rb);
      }
      if (legR.current) {
        legR.current.rotation.x = mixPose(
          -Math.sin(a.phase) * legAmp,
          -0.3,
          -0.2,
          ab,
          rb,
        );
        legR.current.rotation.z = mixPose(0, 0.08, 0.08, ab, rb);
      }
      if (rootBob.current)
        rootBob.current.position.y =
          Math.sin(2 * a.phase) * 0.02 * moveBlend * (1 - ab) +
          breath * 0.006 * idleBlend;
      if (torso.current) {
        const s = 1 + breath * 0.015 * idleBlend;
        torso.current.scale.set(s, 1, s);
      }
    } else {
      // Aerial poses: exponential reach against mode-static base targets
      // (k 8 ≈ 125 ms settle — every transition sweeps, never snaps);
      // flutter is fed through the target on the cosmetic clock, so a
      // pause holds the base pose while the flutter idles. The pendulum
      // sway lives in the wrapper group — never on the airborne root,
      // whose rotation is overwritten every frame.
      const k = 1 - Math.exp(-8 * dt);
      if (mode === "gliding") {
        // The shipped hang pose — frozen, untouched.
        if (armL.current) reachLimb(armL.current, -2.35, -0.12, k);
        if (armR.current) reachLimb(armR.current, -2.35, 0.12, k);
        if (legL.current) reachLimb(legL.current, -0.3, 0.05, k);
        if (legR.current) reachLimb(legR.current, -0.22, -0.05, k);
        if (sway.current) {
          sway.current.rotation.x = Math.sin(a.t * 0.9) * 0.035;
          sway.current.rotation.z = Math.sin(a.t * 0.62) * 0.045;
        }
      } else if (mode === "falling") {
        // Freefall (design §2, retuned for the prone root): the
        // belly-down X-arch — arms near-lateral in the classic arch
        // (the old −x would point the hands at the ground), legs
        // spread and trailing with the feet slightly up, everything
        // buffeted on mutually detuned ~1 Hz clocks so the buffet
        // never loops.
        const fx = Math.cos(a.t * 5.8);
        const fz = Math.sin(a.t * 6.5);
        const fl = Math.sin(a.t * 6.0);
        if (armL.current)
          reachLimb(armL.current, 0.12 + fx * 0.09, -1.05 + fz * 0.08, k);
        if (armR.current)
          reachLimb(armR.current, 0.12 - fx * 0.09, 1.05 + fz * 0.08, k);
        if (legL.current)
          reachLimb(legL.current, 0.15 + fl * 0.11, -0.28, k);
        if (legR.current)
          reachLimb(legR.current, 0.15 - fl * 0.11, 0.28, k);
        if (rootBob.current) rootBob.current.position.y = fz * 0.008;
        if (torso.current) {
          const s = 1 + Math.sin(a.t * 6.5 + 0.9) * 0.012;
          torso.current.scale.set(s, 1, s);
        }
        if (sway.current) {
          sway.current.rotation.x = Math.sin(a.t * 0.7) * 0.045;
          sway.current.rotation.z = Math.sin(a.t * 0.53) * 0.055;
        }
      } else if (mode === "jumpsuit") {
        // Jumpsuit dive (design §3): the taut swept delta — arms a
        // fine-buzzed wing frame, legs a static V-tail the membranes
        // anchor to (design §4.6).
        const bz = Math.sin(a.t * 9.0);
        const bx = Math.sin(a.t * 7.5 + 1.3);
        if (armL.current)
          reachLimb(armL.current, 0.22 + bx * 0.04, -1.12 + bz * 0.03, k);
        if (armR.current)
          reachLimb(armR.current, 0.22 + bx * 0.04, 1.12 + bz * 0.03, k);
        if (legL.current) reachLimb(legL.current, 0.18, -0.32, k);
        if (legR.current) reachLimb(legR.current, 0.18, 0.32, k);
        if (rootBob.current) rootBob.current.position.y = bz * 0.004;
        if (torso.current) {
          const s = 1 + bz * 0.004;
          torso.current.scale.set(s, 1, s);
        }
        if (sway.current) {
          sway.current.rotation.x = Math.sin(a.t * 1.6) * 0.01;
          sway.current.rotation.z = Math.sin(a.t * 1.1) * 0.012;
        }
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
      {/* Flight goggles (design §5): permanently worn — the dive's
          "locked on" beat; static (the rig has no head pivot), zero
          per-frame cost. Strap just under the cap line, lens on the
          face catching the golden light. */}
      <mesh position={[0, 0.452, 0]} material={mats.boots}>
        <cylinderGeometry args={[0.132, 0.132, 0.035, 12]} />
      </mesh>
      <mesh position={[0, 0.452, 0.125]} material={mats.goggleLens}>
        <boxGeometry args={[0.15, 0.035, 0.02]} />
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

  // The sway wrapper mounts for every aerial mode with one tree shape so
  // aerial↔aerial transitions never remount the limbs (the no-snap
  // guarantee, design §1); grounded renders the body bare (shipped).
  return mode === "grounded" ? body : <group ref={sway}>{body}</group>;
}
