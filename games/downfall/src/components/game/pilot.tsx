"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { useGameStore, type GamePhase } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { gradientMap, PALETTE } from "@/lib/palette";

// The Skyfarer — the rev-2 pilot (design §3.3,
// .opencode/design/downfall-world/design.md): a 1.25 m rigger in a
// pointed hood and tunic, brass goggles perched on the hood brow, a
// flight pack crowned with a spinning wind-vane and a swinging ember
// lantern, and a 2-hinge scarf that streams per state (§3.4).
// Authored facing +z: ecctrl's autoBalance yaws the grounded body's
// +z along movement and children inherit it — never counter-rotate
// inside the Ecctrl subtree. Sole at y ≈ −0.59, origin mid-pilot
// (the 0.2 m floatHeight hover is an accepted toon convention).
// Static accessories merge per material at module scope (§3.3's
// draw-call rule — the sky-islands bucket pattern); only the
// breathing tunic, the limb pivots and the designed moving pivots
// (scarf hinges, vane, lantern) are their own meshes. Aerial poses
// implement the world design §3.4 plus the aerial doc (§2 falling,
// §3 jumpsuit, §5 goggles); the falling block's numbers belong to
// the parallel flight-attitude loop — read from the live tree,
// untouched. All parts share the palette's toon ramp (§2.9);
// materials are created once at module scope.

const toon = (hex: string) =>
  new THREE.MeshToonMaterial({ color: hex, gradientMap });

const mats = {
  tunic: toon(PALETTE.character.tunic),
  pants: toon(PALETTE.character.pants),
  boots: toon(PALETTE.character.boots),
  skin: toon(PALETTE.character.skin),
  hood: toon(PALETTE.character.hood),
  canvas: toon(PALETTE.character.canvas),
  brass: toon(PALETTE.character.brass),
  sparWood: toon(PALETTE.character.sparWood),
  rope: toon(PALETTE.character.rope),
  goggleLens: toon(PALETTE.character.goggleLens),
  // The lantern's ember — the design's own key lives in the
  // landmark group (§2.5).
  ember: toon(PALETTE.landmarks.ember),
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

// §3.3 static-accessory merge: transform a fresh primitive (rotations,
// then translation) and hand it to a per-material bucket. One merged
// mesh per material at module scope (the sky-islands bucket pattern)
// keeps the Skyfarer inside §7's draw-call guard; primitives keep
// their authored normals, so no recompute after the merge.
function put(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
): THREE.BufferGeometry {
  geo.rotateX(rx);
  geo.rotateY(ry);
  geo.rotateZ(rz);
  geo.translate(x, y, z);
  return geo;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // Uniform index state is a merge precondition: polyhedron primitives
  // (the DodecahedronGeometry clasp glove) carry no index attribute
  // while box/cylinder parts do, and mergeGeometries rejects the mix
  // at module scope — a boot crash. The sky-islands bucket rule: flatten
  // every indexed part to a triangle soup first; authored normals ride
  // along untouched and the rendered triangles are identical.
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p));
  const out = mergeGeometries(flat);
  if (!out) throw new Error("pilot accessories failed to merge");
  return out;
}

// The breathing tunic cylinder stays its own mesh — it is the scaled
// `torso` ref (§3.3's rule: merged parts carry no per-frame refs).
const tunicTorso = new THREE.CylinderGeometry(0.12, 0.175, 0.36, 6);

// Torso, belt, head and pack statics — one merged mesh per material.
const bodyCanvas = merged([
  // Embroidered hem band around the tunic skirt.
  put(new THREE.CylinderGeometry(0.178, 0.182, 0.055, 6), 0, 0.0375, 0),
  // Bedroll lashed across the pack top.
  put(
    new THREE.CylinderGeometry(0.055, 0.055, 0.27, 8),
    0,
    0.41,
    -0.155,
    0,
    0,
    Math.PI / 2,
  ),
]);
const bodyBrass = merged([
  // Hem trim ring on the skirt's bottom edge.
  put(new THREE.CylinderGeometry(0.184, 0.185, 0.014, 6), 0, 0.03, 0),
  // Compass-buckle rim on the belt front (the altimeter).
  put(
    new THREE.CylinderGeometry(0.028, 0.028, 0.02, 6),
    0,
    0.078,
    0.163,
    Math.PI / 2,
  ),
  // Carabiner clip at the left hip.
  put(
    new THREE.TorusGeometry(0.018, 0.005, 5, 8),
    -0.118,
    0.045,
    0.1,
    0,
    Math.PI / 2,
  ),
  // Goggle frames perched on the hood brow: §3.3's rotX -0.35 tilts
  // the lens plane, so each frame's own axis sits at π/2 - 0.35.
  put(
    new THREE.CylinderGeometry(0.044, 0.044, 0.042, 6),
    -0.049,
    0.525,
    0.115,
    Math.PI / 2 - 0.35,
  ),
  put(
    new THREE.CylinderGeometry(0.044, 0.044, 0.042, 6),
    0.049,
    0.525,
    0.115,
    Math.PI / 2 - 0.35,
  ),
]);
const bodyPants = merged([
  // Cross-chest leather harness straps.
  put(
    new THREE.BoxGeometry(0.035, 0.34, 0.016),
    0,
    0.215,
    0.13,
    0,
    0,
    0.5,
  ),
  put(
    new THREE.BoxGeometry(0.035, 0.34, 0.016),
    0,
    0.215,
    0.13,
    0,
    0,
    -0.5,
  ),
]);
const bodyBoots = merged([
  // Leather belt ring, worn proud of the hem.
  put(new THREE.CylinderGeometry(0.163, 0.17, 0.045, 6), 0, 0.078, 0),
  // Hip coin pouch.
  put(new THREE.BoxGeometry(0.055, 0.06, 0.035), 0.115, 0.035, 0.09),
  // Goggle brow strap: an open arc ringing the hood.
  put(
    new THREE.CylinderGeometry(0.118, 0.118, 0.032, 10, 1, true, -1.95, 3.9),
    0,
    0.52,
    0.012,
  ),
]);
const bodySkin = put(new THREE.IcosahedronGeometry(0.13, 1), 0, 0.47, 0);
const bodySpar = merged([
  // The rigger's flight pack.
  put(new THREE.BoxGeometry(0.23, 0.29, 0.13), 0, 0.21, -0.155),
  // Hair tuft under the hood brow.
  put(new THREE.BoxGeometry(0.16, 0.045, 0.09), 0, 0.512, 0.075, -0.2),
  // Two stowed spar tubes, crossed on the pack back.
  put(
    new THREE.CylinderGeometry(0.013, 0.013, 0.26, 6),
    0.05,
    0.21,
    -0.228,
    0,
    0,
    0.3,
  ),
  put(
    new THREE.CylinderGeometry(0.013, 0.013, 0.26, 6),
    -0.05,
    0.21,
    -0.228,
    0,
    0,
    -0.3,
  ),
  // The wind-vane's diagonal staff, base on the pack's right
  // shoulder, tip at the vane pivot.
  put(
    new THREE.CylinderGeometry(0.011, 0.011, 0.34, 6),
    0.09,
    0.51,
    -0.275,
    -0.447,
    0,
    -0.127,
  ),
]);
const bodyHood = merged([
  // Peaked hood cone, tilted back.
  put(new THREE.ConeGeometry(0.16, 0.25, 6), 0, 0.53, -0.03, -0.35),
  // Neck cowl ring.
  put(new THREE.CylinderGeometry(0.15, 0.17, 0.055, 6), 0, 0.4, -0.01),
]);
const bodyRope = merged([
  // Coiled rope on the pack's right flank.
  put(
    new THREE.TorusGeometry(0.045, 0.012, 6, 12),
    0.135,
    0.21,
    -0.155,
    0,
    Math.PI / 2,
  ),
  // The lantern's hang strap off the pack back.
  put(
    new THREE.CylinderGeometry(0.006, 0.006, 0.117, 5),
    0,
    0.25,
    -0.2775,
    -1.741,
  ),
]);
const bodyLens = merged([
  // Beveled cyan goggle lenses.
  put(
    new THREE.CylinderGeometry(0.033, 0.033, 0.014, 6),
    -0.049,
    0.532,
    0.135,
    Math.PI / 2 - 0.35,
  ),
  put(
    new THREE.CylinderGeometry(0.033, 0.033, 0.014, 6),
    0.049,
    0.532,
    0.135,
    Math.PI / 2 - 0.35,
  ),
  // The compass buckle's glowing cyan center.
  put(
    new THREE.CylinderGeometry(0.02, 0.02, 0.026, 6),
    0,
    0.078,
    0.163,
    Math.PI / 2,
  ),
]);

// The scarf (§3.3): a 2-hinge chain from under the cowl — rust
// segments with cream stripes near the tips.
const scarfSeg = put(new THREE.BoxGeometry(0.095, 0.025, 0.24), 0, 0, -0.12);
const scarfBand1 = put(
  new THREE.BoxGeometry(0.098, 0.028, 0.05),
  0,
  0,
  -0.175,
);
const scarfBand2 = merged([
  put(new THREE.BoxGeometry(0.098, 0.028, 0.05), 0, 0, -0.08),
  put(new THREE.BoxGeometry(0.098, 0.028, 0.05), 0, 0, -0.2),
]);

// The pack's wind-vane pinwheel (§3.3): 4 brass blades + hub in one
// merged mesh, spinning on its pivot facing the relative wind (+z).
const vaneBlade = new THREE.BoxGeometry(0.013, 0.082, 0.026);
vaneBlade.translate(0, 0.052, 0);
const vaneParts: THREE.BufferGeometry[] = [
  put(
    new THREE.CylinderGeometry(0.011, 0.011, 0.05, 6),
    0,
    0,
    0,
    Math.PI / 2,
  ),
];
for (let i = 0; i < 4; i++) {
  const blade = vaneBlade.clone();
  blade.rotateZ((i * Math.PI) / 2);
  vaneParts.push(blade);
}
const vaneWheel = merged(vaneParts);

// The pack's mini-lantern (§3.3): brass cap over an ember, swinging
// on the pivot where the strap ends.
const lanternCap = put(
  new THREE.CylinderGeometry(0.026, 0.02, 0.022, 6),
  0,
  -0.006,
  0,
);
const lanternGlow = put(new THREE.IcosahedronGeometry(0.034, 0), 0, -0.046, 0);

// Limb statics (§3.3): one geometry set shared by L and R — the
// subtrees are mirror-symmetric, only the pivots differ.
const armSleeve = put(new THREE.BoxGeometry(0.085, 0.24, 0.085), 0, -0.12, 0);
const armLeather = merged([
  // Gauntlet bracer with the wing-clasp glove at the hand.
  put(new THREE.BoxGeometry(0.078, 0.11, 0.078), 0, -0.285, 0),
  put(new THREE.DodecahedronGeometry(0.048, 0), 0, -0.37, 0),
]);
const armClasp = put(
  new THREE.BoxGeometry(0.032, 0.05, 0.02),
  0,
  -0.285,
  0.045,
);
const legTrouser = put(
  new THREE.BoxGeometry(0.105, 0.26, 0.105),
  0,
  -0.14,
  0,
);
const legPuttee = put(
  new THREE.CylinderGeometry(0.052, 0.046, 0.16, 6),
  0,
  -0.36,
  0,
);
const legBoot = put(
  new THREE.BoxGeometry(0.12, 0.115, 0.165),
  0,
  -0.5125,
  0.02,
);
const legBuckle = put(
  new THREE.BoxGeometry(0.05, 0.014, 0.012),
  0,
  -0.54,
  0.104,
);

export function Pilot({ mode }: { mode: GamePhase }) {
  const menuOpen = useGameStore((s) => s.menuOpen);
  const rootBob = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Mesh>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const sway = useRef<THREE.Group>(null);
  const scarf1 = useRef<THREE.Group>(null);
  const scarf2 = useRef<THREE.Group>(null);
  const vane = useRef<THREE.Group>(null);
  const lantern = useRef<THREE.Group>(null);
  const anim = useRef({ phase: 0, t: 0, air: 0, vane: 0 });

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
        // Gliding hang (§3.4 State 2): arms raised to the trapeze
        // crossbar, knees softly bent and dangling; the wrapper
        // carries the design's pendulum plus the shipped gentle roll.
        if (armL.current) reachLimb(armL.current, -2.62, -0.08, k);
        if (armR.current) reachLimb(armR.current, -2.62, 0.08, k);
        if (legL.current) reachLimb(legL.current, 0.28, 0.05, k);
        if (legR.current) reachLimb(legR.current, 0.42, -0.05, k);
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

    // §3.4 pack accents — scarf, wind-vane, lantern. Rotation writes
    // on the cosmetic clock only (the limb-flutter contract: pause
    // holds the base while the clock-fed whip idles). One block for
    // all four states after the pose branches, reached through the
    // same k-8 ease so every switch sweeps — a landing streams the
    // scarf down the back over ~125 ms instead of snapping.
    const ak = 1 - Math.exp(-8 * dt);
    let scarfX: number;
    let whip: number;
    let tipX: number;
    let lanternX: number;
    let vaneSpeed: number;
    if (mode === "falling") {
      // §3.4 State 1: scarf and lantern stream above the pilot
      // (+1.25 pitch, 11 Hz whip), the vane spinning fast.
      scarfX = 1.25;
      whip = Math.sin(a.t * 11) * 0.22;
      tipX = whip * 1.3;
      lanternX = 1.25 + Math.sin(a.t * 9.7) * 0.12;
      vaneSpeed = 16;
    } else if (mode === "gliding") {
      // §3.4 State 2: scarf horizontal back with a slow ripple, the
      // lantern swaying gently beneath the pack.
      scarfX = 0;
      whip = Math.sin(a.t * 2.1) * 0.05;
      tipX = Math.sin(a.t * 2.1 + 0.9) * 0.06;
      lanternX = 0.18 + Math.sin(a.t * 1.6) * 0.06;
      vaneSpeed = 4;
    } else if (mode === "jumpsuit") {
      // §3.4 State 3: vane at top speed, scarf and lantern trailing
      // tight along the body's back.
      scarfX = 1.3;
      whip = Math.sin(a.t * 11) * 0.1;
      tipX = whip * 1.15;
      lanternX = 1.2 + Math.sin(a.t * 10) * 0.06;
      vaneSpeed = 24;
    } else {
      // Grounded rest: scarf hanging down the back, lantern under
      // its strap, vane idling on the breeze.
      scarfX = -0.22;
      whip = Math.sin(a.t * 1.4) * 0.05;
      tipX = -0.1 + Math.sin(a.t * 1.4 + 0.7) * 0.06;
      lanternX = 0.08 + Math.sin(a.t * 1.5) * 0.04;
      vaneSpeed = 1.5;
    }
    if (scarf1.current) reachLimb(scarf1.current, scarfX + whip, 0, ak);
    if (scarf2.current) reachLimb(scarf2.current, tipX, 0, ak);
    if (lantern.current)
      reachLimb(lantern.current, lanternX, Math.sin(a.t * 1.1) * 0.05, ak);
    if (vane.current) {
      a.vane += vaneSpeed * dt;
      vane.current.rotation.z = a.vane;
    }
  });

  const body = (
    <group ref={rootBob}>
      {/* Tunic torso (§3.3) — the breathing-scaled mesh. */}
      <mesh
        ref={torso}
        position={[0, 0.19, 0]}
        geometry={tunicTorso}
        material={mats.tunic}
      />
      {/* Merged statics, one mesh per material (§3.3 draw-call rule):
          hem/trim/harness/belt around the tunic, hooded head with
          perched goggles, rigger pack with bedroll, rope, spars and
          the vane's diagonal staff. */}
      <mesh geometry={bodyCanvas} material={mats.canvas} />
      <mesh geometry={bodyBrass} material={mats.brass} />
      <mesh geometry={bodyPants} material={mats.pants} />
      <mesh geometry={bodyBoots} material={mats.boots} />
      <mesh geometry={bodySkin} material={mats.skin} />
      <mesh geometry={bodySpar} material={mats.sparWood} />
      <mesh geometry={bodyHood} material={mats.hood} />
      <mesh geometry={bodyRope} material={mats.rope} />
      <mesh geometry={bodyLens} material={mats.goggleLens} />
      {/* Scarf (§3.3): a 2-hinge chain from under the cowl; cream
          stripes band the rust segments. */}
      <group ref={scarf1} position={[0, 0.38, -0.11]}>
        <mesh geometry={scarfSeg} material={mats.hood} />
        <mesh geometry={scarfBand1} material={mats.canvas} />
        <group ref={scarf2} position={[0, 0, -0.24]}>
          <mesh geometry={scarfSeg} material={mats.hood} />
          <mesh geometry={scarfBand2} material={mats.canvas} />
        </group>
      </group>
      {/* Pack child pivots (§3.3): the spinning wind-vane at the
          staff's tip and the lantern at its strap's end — pack-local
          (0.11, 0.44, -0.19) / (0, 0.03, -0.18) plus the pack center
          (0, 0.21, -0.155). */}
      <group ref={vane} position={[0.11, 0.65, -0.345]}>
        <mesh geometry={vaneWheel} material={mats.brass} />
      </group>
      <group ref={lantern} position={[0, 0.24, -0.335]}>
        <mesh geometry={lanternCap} material={mats.brass} />
        <mesh geometry={lanternGlow} material={mats.ember} />
      </group>
      {/* Arms pivot at the shoulders, legs at the hips (§3.3); the
          L/R subtrees share the merged geometries. */}
      <group ref={armL} position={[-0.17, 0.34, 0]}>
        <mesh geometry={armSleeve} material={mats.tunic} />
        <mesh geometry={armLeather} material={mats.boots} />
        <mesh geometry={armClasp} material={mats.brass} />
      </group>
      <group ref={armR} position={[0.17, 0.34, 0]}>
        <mesh geometry={armSleeve} material={mats.tunic} />
        <mesh geometry={armLeather} material={mats.boots} />
        <mesh geometry={armClasp} material={mats.brass} />
      </group>
      <group ref={legL} position={[-0.085, -0.02, 0]}>
        <mesh geometry={legTrouser} material={mats.pants} />
        <mesh geometry={legPuttee} material={mats.canvas} />
        <mesh geometry={legBoot} material={mats.boots} />
        <mesh geometry={legBuckle} material={mats.brass} />
      </group>
      <group ref={legR} position={[0.085, -0.02, 0]}>
        <mesh geometry={legTrouser} material={mats.pants} />
        <mesh geometry={legPuttee} material={mats.canvas} />
        <mesh geometry={legBoot} material={mats.boots} />
        <mesh geometry={legBuckle} material={mats.brass} />
      </group>
    </group>
  );

  // The sway wrapper mounts for every aerial mode with one tree shape so
  // aerial↔aerial transitions never remount the limbs (the no-snap
  // guarantee, design §1); grounded renders the body bare (shipped).
  return mode === "grounded" ? body : <group ref={sway}>{body}</group>;
}
