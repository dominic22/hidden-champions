"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { useGameStore, type GamePhase } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { createLowPolyMaterial, PALETTE } from "@/lib/palette";

// The Skyfarer — high-detail low-poly procedural character rig (1.25 m tall,
// faces +z, grounded in .opencode/design/downfall-visuals/02-character.png
// and cohesive with `low-poly-2.png` / `low-poly-3.png` matte flat-shaded PBR):

const toon = (hex: string, roughness = 0.84, metalness = 0.02) => {
  const mat = createLowPolyMaterial({ color: hex, roughness, metalness });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rim = pow(1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0), 3.0);
      outgoingLight += vec3(1.0, 0.95, 0.86) * rim * 0.14;
      #include <opaque_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => `skyfarer-lowpoly-v2-${roughness}-${metalness}`;
  return mat;
};

const mats = {
  tunic: toon(PALETTE.character.tunic),
  tunicTrim: toon("#1b5768"),
  pants: toon(PALETTE.character.pants),
  boots: toon(PALETTE.character.boots, 0.76, 0.04),
  skin: toon(PALETTE.character.skin, 0.88, 0.01),
  hood: toon(PALETTE.character.hood),
  hoodDark: toon("#9e3627"),
  canvas: toon(PALETTE.character.canvas),
  brass: toon(PALETTE.character.brass, 0.45, 0.35),
  sparWood: toon(PALETTE.character.sparWood, 0.86, 0.02),
  hair: toon("#563622"),
  rope: toon(PALETTE.character.rope, 0.9, 0.01),
  eyeDark: toon("#1b2434", 0.5, 0.05),
  eyeWhite: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
  goggleLens: createLowPolyMaterial({
    color: PALETTE.character.goggleLens,
    emissive: new THREE.Color("#1c7b88"),
    emissiveIntensity: 0.42,
    roughness: 0.25,
    metalness: 0.15,
  }),
  ember: new THREE.MeshBasicMaterial({ color: PALETTE.landmarks.ember }),
};

function reachLimb(
  limb: THREE.Group,
  targetX: number,
  targetZ: number,
  k: number,
) {
  limb.rotation.x += (targetX - limb.rotation.x) * k;
  limb.rotation.z += (targetZ - limb.rotation.z) * k;
}

function mixPose(
  stride: number,
  fall: number,
  rise: number,
  airBlend: number,
  riseBlend: number,
) {
  return stride * (1 - airBlend) + (fall + (rise - fall) * riseBlend) * airBlend;
}

// The surf pose (the slope slide's grounded look): a crouched,
// forward-leaning carve with the arms spread wide for balance —
// toon-readable from behind at chase-cam distance. Per-joint
// targets, mixed over the stride by the slide channel (see the
// grounded branch); the carve bank rides rootBob.rotation.z.
const SURF = {
  /** Arms near level (x), spread wide — the fall pose's −1.05 is
   *  the house reference for "out to the side". */
  armX: -0.1,
  armZ: 0.9,
  /** Soft elbows. */
  foreX: 0.4,
  /** Thighs up-forward into the crouch, stance a touch wide. */
  thighX: 0.5,
  thighZ: 0.12,
  /** Knees folded under the crouch. */
  shinX: -0.6,
  /** Soles pitched toward the fall line. */
  footX: 0.25,
  /** The pelvis drop (m): a crouch readable without sinking the
   *  soles — the leg fold already shortens the reach ~4 cm. */
  crouchY: -0.05,
  /** The forward lean (rad) — the surf silhouette's spine. */
  leanX: 0.26,
} as const;

/** Hip pivot → sole, in metres (leg group y −0.02, sole bottom −0.587).
 * Converts stride amplitude into the pelvis drop that keeps the stance
 * foot planted — see the hip-height term of the walk loop. */
const LEG_LEN = 0.567;

// One leg's grounded stride at cycle phase `ph`, authored as a
// ground-tracked walk rather than a bare pendulum:
//  - the thigh swings ±A; the knee folds only through the swing half
//    (max(0, cos ph) — heel strike and toe-off ride a straight leg) and
//    softens toward mid-stance while the leg carries load;
//  - the sole rolls heel → toe while planted (`fw` is its desired WORLD
//    pitch, toes-up positive): toe-up at heel strike, level under the
//    hip, toes-down at the push-off; through swing it dangles with the
//    knee (a planted-flat foot mid-air is the scuffing tell);
//  - the ankle servo solves `fw − thigh + knee` so the sole lands at the
//    authored world pitch — the term that hides the whole joint stack.
function legPose(
  ph: number,
  A: number,
  B: number,
  flex: number,
  fwScale: number,
) {
  const c = Math.cos(ph);
  const sn = Math.sin(ph);
  // Swing mask: 1 mid-swing, 0 through stance, smoothed around the
  // heel-strike/toe-off crossings.
  let s = THREE.MathUtils.clamp((c + 0.15) / 0.3, 0, 1);
  s = s * s * (3 - 2 * s);
  const knee =
    B * Math.pow(Math.max(0, c), 1.15) + flex * (1 - Math.abs(sn)) * (1 - s);
  // Stance progress: 0 at heel strike → 1 at toe-off, mirrored past
  // toe-off so the curve stays continuous across the wrap — the swing
  // half is masked out by (1 − s), but the mask is half-open at the
  // crossing and a discontinuous masked value would leak into the pose.
  const u = ((((ph - Math.PI / 2) / Math.PI) % 2) + 2) % 2;
  const uu = u > 1 ? 2 - u : u;
  const fw =
    (s * (0.06 - 0.28 * Math.max(0, c)) +
      (1 - s) * (0.14 - 0.44 * uu + 0.24 * uu * (1 - uu))) *
    fwScale;
  return { thigh: A * sn, knee, ankle: fw - A * sn + knee };
}

// Normalize index & UV attributes so any mix of smooth spheres/cylinders and
// crisp boxes/polyhedra merges cleanly at module scope.
function put(
  geo: THREE.BufferGeometry,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  flat = false,
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.deleteAttribute("uv");
  if (flat) g.computeVertexNormals();
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  if (x || y || z) g.translate(x, y, z);
  return g;
}

function scalePut(
  geo: THREE.BufferGeometry,
  sx: number,
  sy: number,
  sz: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  flat = false,
): THREE.BufferGeometry {
  geo.scale(sx, sy, sz);
  return put(geo, x, y, z, rx, ry, rz, flat);
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(parts);
  if (!out) throw new Error("pilot accessories failed to merge");
  return out;
}

const tunicTorso = (() => {
  const g = new THREE.CylinderGeometry(0.118, 0.178, 0.365, 16, 2);
  g.deleteAttribute("uv");
  return g;
})();

const bodyTunicTrim = merged([
  put(new THREE.CylinderGeometry(0.124, 0.142, 0.085, 16), 0, 0.335, 0),
  put(new THREE.BoxGeometry(0.032, 0.25, 0.014), 0, 0.22, 0.142, -0.14),
  put(new THREE.CylinderGeometry(0.168, 0.186, 0.055, 16), 0, 0.045, 0),
]);

const bodyCanvas = merged([
  put(new THREE.CylinderGeometry(0.181, 0.189, 0.044, 16), 0, 0.024, 0),
  put(new THREE.CylinderGeometry(0.068, 0.085, 0.045, 12), 0, 0.375, 0.035),
  put(
    new THREE.CylinderGeometry(0.056, 0.056, 0.285, 16),
    0,
    0.405,
    -0.162,
    0,
    0,
    Math.PI / 2,
  ),
  put(
    new THREE.CylinderGeometry(0.034, 0.034, 0.292, 12),
    0,
    0.405,
    -0.162,
    0,
    0,
    Math.PI / 2,
  ),
  put(
    new THREE.CylinderGeometry(0.021, 0.021, 0.18, 12),
    -0.082,
    0.34,
    -0.195,
    -0.18,
    0,
    0.16,
  ),
  put(
    new THREE.CylinderGeometry(0.019, 0.019, 0.16, 12),
    -0.042,
    0.33,
    -0.205,
    -0.22,
    0,
    0.08,
  ),
]);

const bodyBrass = merged([
  put(new THREE.CylinderGeometry(0.185, 0.191, 0.012, 16), 0, 0.014, 0),
  ...Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return put(
      new THREE.BoxGeometry(0.022, 0.022, 0.008),
      Math.sin(a) * 0.186,
      0.032,
      Math.cos(a) * 0.186,
      0,
      a,
      Math.PI / 4,
    );
  }),
  put(new THREE.SphereGeometry(0.014, 8, 6), 0, 0.345, 0.132),
  put(new THREE.TorusGeometry(0.022, 0.0055, 8, 14), 0, 0.225, 0.146),
  put(
    new THREE.CylinderGeometry(0.034, 0.036, 0.022, 16),
    0,
    0.082,
    0.168,
    Math.PI / 2,
  ),
  put(new THREE.TorusGeometry(0.033, 0.005, 8, 16), 0, 0.082, 0.178),
  put(new THREE.SphereGeometry(0.009, 8, 6), 0.132, 0.048, 0.112),
  put(new THREE.SphereGeometry(0.009, 8, 6), -0.132, 0.048, 0.112),
  put(
    new THREE.TorusGeometry(0.019, 0.005, 6, 12),
    -0.148,
    0.052,
    0.04,
    0,
    Math.PI / 2,
  ),
  put(
    new THREE.CylinderGeometry(0.045, 0.047, 0.038, 16),
    -0.05,
    0.526,
    0.116,
    Math.PI / 2 - 0.35,
    0.1,
  ),
  put(
    new THREE.CylinderGeometry(0.045, 0.047, 0.038, 16),
    0.05,
    0.526,
    0.116,
    Math.PI / 2 - 0.35,
    -0.1,
  ),
  put(
    new THREE.TorusGeometry(0.044, 0.0055, 8, 16),
    -0.05,
    0.533,
    0.132,
    -0.35,
    0.1,
  ),
  put(
    new THREE.TorusGeometry(0.044, 0.0055, 8, 16),
    0.05,
    0.533,
    0.132,
    -0.35,
    -0.1,
  ),
  put(new THREE.BoxGeometry(0.026, 0.011, 0.014), 0, 0.531, 0.132, -0.35),
  put(new THREE.BoxGeometry(0.012, 0.026, 0.022), -0.102, 0.522, 0.088, -0.35),
  put(new THREE.BoxGeometry(0.012, 0.026, 0.022), 0.102, 0.522, 0.088, -0.35),
  put(new THREE.BoxGeometry(0.022, 0.024, 0.012), -0.062, 0.19, -0.232),
  put(new THREE.BoxGeometry(0.022, 0.024, 0.012), 0.062, 0.19, -0.232),
  put(
    new THREE.CylinderGeometry(0.023, 0.023, 0.018, 10),
    -0.096,
    0.425,
    -0.21,
    -0.18,
    0,
    0.16,
  ),
  put(
    new THREE.CylinderGeometry(0.015, 0.015, 0.035, 10),
    0.108,
    0.635,
    -0.335,
    -0.447,
    0,
    -0.127,
  ),
  put(
    new THREE.CylinderGeometry(0.007, 0.007, 0.125, 8),
    0,
    0.252,
    -0.278,
    -1.42,
  ),
  // Brass navigator spyglass on right hip + canteen cap + shoulder rivets
  put(new THREE.CylinderGeometry(0.015, 0.02, 0.125, 10), 0.164, 0.025, -0.01, 0.35, 0, -0.15),
  put(new THREE.CylinderGeometry(0.011, 0.011, 0.024, 8), -0.168, 0.075, -0.015),
  put(new THREE.SphereGeometry(0.009, 8, 6), -0.155, 0.358, 0.03),
  put(new THREE.SphereGeometry(0.009, 8, 6), 0.155, 0.358, 0.03),
  put(new THREE.BoxGeometry(0.016, 0.018, 0.012), -0.154, 0.18, -0.158),
  put(new THREE.BoxGeometry(0.016, 0.018, 0.012), 0.154, 0.18, -0.158),
]);

const bodyPants = merged([
  put(new THREE.BoxGeometry(0.034, 0.33, 0.016), 0, 0.225, 0.138, -0.12, 0, 0.52),
  put(new THREE.BoxGeometry(0.034, 0.33, 0.016), 0, 0.225, 0.138, -0.12, 0, -0.52),
  put(new THREE.BoxGeometry(0.042, 0.02, 0.16), -0.088, 0.368, 0.01, 0.08),
  put(new THREE.BoxGeometry(0.042, 0.02, 0.16), 0.088, 0.368, 0.01, 0.08),
  // Quilted leather shoulder pauldrons
  scalePut(new THREE.SphereGeometry(0.064, 12, 8), 1.12, 0.52, 1.05, -0.135, 0.352, 0.004, 0, 0, 0.28),
  scalePut(new THREE.SphereGeometry(0.064, 12, 8), 1.12, 0.52, 1.05, 0.135, 0.352, 0.004, 0, 0, -0.28),
  // Hip utility pouches + side saddle-pockets on the rigger's pack
  put(new THREE.BoxGeometry(0.056, 0.072, 0.048), 0.128, 0.042, 0.085, 0, 0.52, -0.08),
  put(new THREE.BoxGeometry(0.052, 0.066, 0.045), -0.128, 0.044, 0.085, 0, -0.52, 0.08),
  put(new THREE.BoxGeometry(0.042, 0.13, 0.078), -0.132, 0.175, -0.158),
  put(new THREE.BoxGeometry(0.042, 0.13, 0.078), 0.132, 0.175, -0.158),
  // Explorer hip canteen body (left hip)
  scalePut(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 12), 1, 1, 1.1, -0.165, 0.028, -0.015, 0, 0, Math.PI / 2 - 0.18),
  scalePut(
    new THREE.CylinderGeometry(0.115, 0.115, 0.236, 12, 1, false, 0, Math.PI),
    1,
    0.55,
    1.18,
    0,
    0.315,
    -0.16,
    0,
    0,
    Math.PI / 2,
  ),
  put(new THREE.BoxGeometry(0.234, 0.11, 0.022), 0, 0.255, -0.224, 0.08),
]);

const bodyBoots = merged([
  put(new THREE.CylinderGeometry(0.164, 0.171, 0.046, 16), 0, 0.082, 0),
  put(new THREE.BoxGeometry(0.06, 0.024, 0.052), 0.129, 0.068, 0.086, 0.1, 0.52),
  put(new THREE.BoxGeometry(0.056, 0.022, 0.049), -0.129, 0.068, 0.086, 0.1, -0.52),
  put(new THREE.TorusGeometry(0.058, 0.008, 8, 16), -0.078, 0.405, -0.162, 0, Math.PI / 2),
  put(new THREE.TorusGeometry(0.058, 0.008, 8, 16), 0.078, 0.405, -0.162, 0, Math.PI / 2),
  put(new THREE.BoxGeometry(0.02, 0.26, 0.014), -0.062, 0.215, -0.228),
  put(new THREE.BoxGeometry(0.02, 0.26, 0.014), 0.062, 0.215, -0.228),
  put(
    new THREE.CylinderGeometry(0.134, 0.138, 0.03, 18, 1, false),
    0,
    0.514,
    -0.004,
    -0.28,
  ),
]);

const bodySkin = merged([
  scalePut(new THREE.SphereGeometry(0.126, 20, 16), 0.96, 1.04, 0.98, 0, 0.468, 0.008),
  put(new THREE.CylinderGeometry(0.058, 0.068, 0.08, 12), 0, 0.388, 0),
  scalePut(new THREE.SphereGeometry(0.018, 10, 8), 0.75, 1.15, 1.1, 0, 0.462, 0.128),
  scalePut(new THREE.SphereGeometry(0.024, 10, 8), 0.55, 1.15, 0.8, -0.12, 0.462, 0.005),
  scalePut(new THREE.SphereGeometry(0.024, 10, 8), 0.55, 1.15, 0.8, 0.12, 0.462, 0.005),
]);

const bodyHair = merged([
  put(new THREE.ConeGeometry(0.036, 0.095, 8), 0.025, 0.505, 0.112, 2.35, 0.2, -0.45),
  put(new THREE.ConeGeometry(0.03, 0.082, 8), -0.022, 0.508, 0.112, 2.4, -0.15, 0.35),
  put(new THREE.ConeGeometry(0.026, 0.075, 8), 0.065, 0.498, 0.098, 2.5, 0.35, -0.55),
  put(new THREE.ConeGeometry(0.024, 0.085, 8), -0.104, 0.458, 0.068, 2.85, -0.2, 0.15),
  put(new THREE.ConeGeometry(0.024, 0.085, 8), 0.104, 0.458, 0.068, 2.85, 0.2, -0.15),
  put(new THREE.BoxGeometry(0.034, 0.007, 0.008), -0.044, 0.492, 0.122, 0, -0.2, -0.1),
  put(new THREE.BoxGeometry(0.034, 0.007, 0.008), 0.044, 0.492, 0.122, 0, 0.2, 0.1),
]);

const bodyEyeDark = merged([
  scalePut(new THREE.SphereGeometry(0.019, 12, 10), 0.88, 1.22, 0.45, -0.043, 0.468, 0.121, 0, -0.22),
  scalePut(new THREE.SphereGeometry(0.019, 12, 10), 0.88, 1.22, 0.45, 0.043, 0.468, 0.121, 0, 0.22),
  put(new THREE.BoxGeometry(0.026, 0.0045, 0.006), 0, 0.432, 0.122, 0, 0, -0.06),
]);

const bodyEyeWhite = merged([
  put(new THREE.SphereGeometry(0.0065, 8, 6), -0.038, 0.475, 0.128),
  put(new THREE.SphereGeometry(0.0065, 8, 6), 0.048, 0.475, 0.128),
  put(new THREE.SphereGeometry(0.007, 8, 6), -0.038, 0.542, 0.142),
  put(new THREE.SphereGeometry(0.007, 8, 6), 0.062, 0.542, 0.142),
]);

const bodySpar = merged([
  put(new THREE.BoxGeometry(0.228, 0.285, 0.126), 0, 0.205, -0.16),
  put(new THREE.CylinderGeometry(0.014, 0.014, 0.31, 8), -0.118, 0.21, -0.155),
  put(new THREE.CylinderGeometry(0.014, 0.014, 0.31, 8), 0.118, 0.21, -0.155),
  put(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 8), 0, 0.062, -0.16, 0, 0, Math.PI / 2),
  put(
    new THREE.CylinderGeometry(0.014, 0.014, 0.34, 10),
    0.048,
    0.22,
    -0.232,
    0,
    0,
    0.34,
  ),
  put(
    new THREE.CylinderGeometry(0.014, 0.014, 0.34, 10),
    -0.048,
    0.22,
    -0.232,
    0,
    0,
    -0.34,
  ),
  put(
    new THREE.CylinderGeometry(0.012, 0.015, 0.36, 10),
    0.09,
    0.505,
    -0.272,
    -0.447,
    0,
    -0.127,
  ),
]);

const bodyHood = merged([
  scalePut(
    new THREE.SphereGeometry(0.138, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
    1.02,
    1.04,
    1.08,
    0,
    0.474,
    -0.016,
    -0.42,
  ),
  put(new THREE.ConeGeometry(0.118, 0.24, 14), 0, 0.545, -0.115, -0.98),
  put(new THREE.ConeGeometry(0.048, 0.11, 10), 0, 0.565, -0.225, -1.45),
  put(new THREE.CylinderGeometry(0.138, 0.176, 0.068, 16), 0, 0.392, -0.01, 0.06),
]);

const bodyHoodDark = merged([
  put(
    new THREE.TorusGeometry(0.126, 0.016, 10, 20, Math.PI * 1.25),
    0,
    0.475,
    0.042,
    0.22,
    0,
    -Math.PI * 0.125,
  ),
  put(new THREE.TorusGeometry(0.156, 0.012, 8, 16), 0, 0.372, -0.008, Math.PI / 2 + 0.06),
]);

const bodyRope = merged([
  put(new THREE.TorusGeometry(0.048, 0.011, 8, 16), 0.132, 0.215, -0.155, 0, Math.PI / 2),
  put(new THREE.TorusGeometry(0.046, 0.011, 8, 16), 0.148, 0.215, -0.155, 0.08, Math.PI / 2),
  put(new THREE.TorusGeometry(0.043, 0.01, 8, 16), 0.163, 0.215, -0.155, -0.08, Math.PI / 2),
  put(new THREE.SphereGeometry(0.022, 8, 6), 0, 0.22, -0.235),
]);

const bodyLens = merged([
  scalePut(
    new THREE.SphereGeometry(0.038, 14, 10),
    1,
    1,
    0.45,
    -0.05,
    0.533,
    0.134,
    -0.35,
    0.1,
  ),
  scalePut(
    new THREE.SphereGeometry(0.038, 14, 10),
    1,
    1,
    0.45,
    0.05,
    0.533,
    0.134,
    -0.35,
    -0.1,
  ),
  put(
    new THREE.CylinderGeometry(0.023, 0.023, 0.026, 14),
    0,
    0.082,
    0.169,
    Math.PI / 2,
  ),
]);

const scarfSeg1 = merged([
  put(new THREE.BoxGeometry(0.098, 0.022, 0.24), 0, 0, -0.12),
  put(new THREE.BoxGeometry(0.082, 0.026, 0.08), 0, 0.008, -0.05, 0.08),
]);
const scarfSeg2 = merged([
  put(new THREE.BoxGeometry(0.092, 0.02, 0.2), 0, 0, -0.1),
  put(new THREE.ConeGeometry(0.026, 0.09, 6), -0.024, 0, -0.235, -Math.PI / 2),
  put(new THREE.ConeGeometry(0.026, 0.09, 6), 0.024, 0, -0.235, -Math.PI / 2),
]);
const scarfBand1 = put(new THREE.BoxGeometry(0.102, 0.025, 0.044), 0, 0, -0.18);
const scarfBand2 = merged([
  put(new THREE.BoxGeometry(0.096, 0.023, 0.038), 0, 0, -0.065),
  put(new THREE.BoxGeometry(0.094, 0.023, 0.038), 0, 0, -0.155),
]);

const vaneWheel = (() => {
  const parts: THREE.BufferGeometry[] = [
    put(new THREE.CylinderGeometry(0.015, 0.015, 0.046, 12), 0, 0, 0, Math.PI / 2),
    put(new THREE.SphereGeometry(0.016, 10, 8), 0, 0, 0.024),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const blade = new THREE.ConeGeometry(0.026, 0.092, 6);
    blade.scale(1, 1, 0.35);
    blade.rotateY(0.38);
    blade.translate(0, 0.056, 0);
    blade.rotateZ(a);
    parts.push(put(blade, 0, 0, 0));
  }
  return merged(parts);
})();

const lanternBrass = merged([
  put(new THREE.TorusGeometry(0.014, 0.0035, 6, 12), 0, -0.004, 0),
  put(new THREE.ConeGeometry(0.034, 0.028, 8), 0, -0.024, 0),
  put(new THREE.CylinderGeometry(0.026, 0.03, 0.012, 8), 0, -0.038, 0),
  put(new THREE.CylinderGeometry(0.028, 0.02, 0.018, 8), 0, -0.094, 0),
  ...Array.from({ length: 4 }, (_, i) => {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    return put(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.052, 6),
      Math.sin(a) * 0.025,
      -0.064,
      Math.cos(a) * 0.025,
    );
  }),
]);
const lanternGlow = scalePut(
  new THREE.OctahedronGeometry(0.024, 1),
  0.9,
  1.35,
  0.9,
  0,
  -0.064,
  0,
);

const armSleeve = merged([
  put(new THREE.SphereGeometry(0.052, 12, 10), 0, -0.01, 0),
  put(new THREE.CylinderGeometry(0.048, 0.042, 0.21, 12), 0, -0.115, 0),
  put(new THREE.TorusGeometry(0.043, 0.008, 8, 14), 0, -0.215, 0, Math.PI / 2),
]);

const armLeather = merged([
  put(new THREE.CylinderGeometry(0.044, 0.038, 0.125, 12), 0, -0.28, 0),
  put(new THREE.TorusGeometry(0.043, 0.0055, 6, 12), 0, -0.245, 0, Math.PI / 2),
  put(new THREE.TorusGeometry(0.039, 0.0055, 6, 12), 0, -0.32, 0, Math.PI / 2),
  scalePut(new THREE.SphereGeometry(0.045, 12, 10), 0.9, 1.08, 0.85, 0, -0.37, 0.004),
  put(new THREE.CylinderGeometry(0.013, 0.011, 0.038, 8), 0, -0.36, 0.036, 0.65),
]);

function buildWingClasp(side: -1 | 1): THREE.BufferGeometry {
  const ox = side * 0.043;
  return merged([
    put(new THREE.SphereGeometry(0.013, 8, 6), ox, -0.295, 0.012),
    put(
      new THREE.ConeGeometry(0.011, 0.068, 6),
      ox + side * 0.008,
      -0.268,
      -0.016,
      -0.55,
      0,
      -side * 0.28,
    ),
    put(
      new THREE.ConeGeometry(0.0095, 0.056, 6),
      ox + side * 0.007,
      -0.282,
      -0.022,
      -0.82,
      0,
      -side * 0.34,
    ),
    put(
      new THREE.ConeGeometry(0.008, 0.044, 6),
      ox + side * 0.006,
      -0.296,
      -0.024,
      -1.08,
      0,
      -side * 0.38,
    ),
  ]);
}
const armClaspL = buildWingClasp(-1);
const armClaspR = buildWingClasp(1);

const legTrouser = merged([
  put(new THREE.SphereGeometry(0.058, 12, 10), 0, -0.01, 0),
  put(new THREE.CylinderGeometry(0.058, 0.05, 0.255, 12), 0, -0.14, 0),
]);

const legKneePad = merged([
  scalePut(new THREE.SphereGeometry(0.044, 10, 8), 0.95, 1.15, 0.55, 0, -0.245, 0.042),
]);

const legPuttee = merged([
  put(new THREE.CylinderGeometry(0.052, 0.046, 0.165, 12), 0, -0.358, 0),
  put(new THREE.TorusGeometry(0.051, 0.007, 6, 14), 0, -0.295, 0, Math.PI / 2 + 0.24, 0.18),
  put(new THREE.TorusGeometry(0.049, 0.007, 6, 14), 0, -0.335, 0, Math.PI / 2 - 0.24, -0.18),
  put(new THREE.TorusGeometry(0.047, 0.007, 6, 14), 0, -0.375, 0, Math.PI / 2 + 0.24, 0.18),
  put(new THREE.TorusGeometry(0.046, 0.007, 6, 14), 0, -0.415, 0, Math.PI / 2 - 0.24, -0.18),
]);

const legBoot = merged([
  put(new THREE.CylinderGeometry(0.054, 0.05, 0.045, 12), 0, -0.452, 0),
  put(new THREE.CylinderGeometry(0.048, 0.052, 0.075, 12), 0, -0.5, 0.004),
  scalePut(new THREE.SphereGeometry(0.054, 12, 10), 0.96, 0.72, 1.48, 0, -0.532, 0.036),
  put(new THREE.BoxGeometry(0.106, 0.026, 0.174), 0, -0.574, 0.028),
  put(new THREE.CylinderGeometry(0.052, 0.052, 0.026, 12), 0, -0.574, 0.088),
]);

const legLacesAndBuckles = merged([
  put(new THREE.BoxGeometry(0.056, 0.012, 0.012), 0, -0.485, 0.052),
  put(new THREE.BoxGeometry(0.054, 0.012, 0.012), 0, -0.515, 0.068),
  put(new THREE.BoxGeometry(0.042, 0.007, 0.008), 0, -0.502, 0.06, 0.4, 0, 0.28),
  put(new THREE.BoxGeometry(0.042, 0.007, 0.008), 0, -0.502, 0.06, 0.4, 0, -0.28),
  put(new THREE.BoxGeometry(0.04, 0.007, 0.008), 0, -0.526, 0.078, 0.55, 0, 0.28),
]);

// Re-base the split-limb pieces onto their joints — the gait articulates
// knee, ankle and elbow (see legPose), so each geometry must live in the
// group that rotates about its joint:
//   shin (knee pivot −0.28)   ← puttee;
//   foot  (ankle pivot −0.452)← boot & laces;
//   forearm (elbow pivot −0.24)← gauntlet & wing clasps.
// The constants above keep their authored hip/arm-local coordinates; the
// translate is a one-time module-scope shift, not a per-frame cost.
legPuttee.translate(0, 0.28, 0);
legBoot.translate(0, 0.452, 0);
legLacesAndBuckles.translate(0, 0.452, 0);
armLeather.translate(0, 0.24, 0);
armClaspL.translate(0, 0.24, 0);
armClaspR.translate(0, 0.24, 0);

export function Pilot({ mode }: { mode: GamePhase }) {
  const menuOpen = useGameStore((s) => s.menuOpen);
  const rootBob = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Mesh>(null);
  // Trunk split for the stride: the chest (torso + pack + arms)
  // counter-rotates against the pelvis (legs) — see the walk loop.
  const chest = useRef<THREE.Group>(null);
  const pelvis = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const shinL = useRef<THREE.Group>(null);
  const shinR = useRef<THREE.Group>(null);
  const footL = useRef<THREE.Group>(null);
  const footR = useRef<THREE.Group>(null);
  const sway = useRef<THREE.Group>(null);
  const scarf1 = useRef<THREE.Group>(null);
  const scarf2 = useRef<THREE.Group>(null);
  const vane = useRef<THREE.Group>(null);
  const lantern = useRef<THREE.Group>(null);
  // air starts at 1: the grounded rig only ever mounts on a landing
  // (the game opens mid-fall), so the fall/tuck pose blends out into
  // the stride over a few frames instead of snapping on touchdown.
  const anim = useRef({ phase: 0, t: 0, air: 1, vane: 0, slide: 0 });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const a = anim.current;
    a.t += dt;
    const breath = Math.sin(a.t * 1.8);

    if (mode === "grounded") {
      const airborne = playerTracking.airborne;
      const speed = playerTracking.moveSpeed;
      const moveBlend = THREE.MathUtils.clamp(speed / 1.2, 0, 1);
      const runBlend = THREE.MathUtils.clamp((speed - 4.5) / 3.5, 0, 1);
      const idleBlend = 1 - moveBlend;
      // Stride amplitudes: scissor (thigh), knee fold (swing), load flex
      // (stance). The sprint scissor runs wide — the calibrated cadence
      // below keeps even that planted, and a modest swing would skate.
      const legAmp = (0.55 + 0.45 * runBlend) * moveBlend;
      const kneeAmp = (0.62 + 0.55 * runBlend) * moveBlend;
      const armAmp = (0.34 + 0.32 * runBlend) * moveBlend;
      const stanceFlex = 0.24 * moveBlend * (1 - 0.5 * runBlend);
      // The surf pose fades the stride in: amplitude scales with
      // (1 − slide), so the cadence guard below stops the walk
      // cycle exactly as the surf owns the joints.
      const surfFade = 1 - a.slide;
      const legAmpS = legAmp * surfFade;
      const kneeAmpS = kneeAmp * surfFade;
      const armAmpS = armAmp * surfFade;
      const stanceFlexS = stanceFlex * surfFade;

      // Cadence calibrated against the stance foot: a half cycle sweeps
      // 2·LEG_LEN·sin(legAmp) of ground, so this rate plants the foot at
      // any speed instead of skating (the old fixed rate moonwalked),
      // capped just past the sprint rate so a flat-out run doesn't
      // churn. Guarded because sin(legAmp) → 0 as the stride fades out.
      if (!menuOpen && !airborne && legAmpS > 0.04 && speed > 0.1) {
        a.phase +=
          Math.min(
            (Math.PI * speed) / (2 * LEG_LEN * Math.sin(legAmpS)),
            24,
          ) * dt;
      }

      a.air += ((airborne ? 1 : 0) - a.air) * (1 - Math.exp(-10 * dt));
      // The surf blend eases toward the slide channel the same way
      // (k 10): the pose never reads a state change — it fades in.
      // Pause freezes the channel (character.tsx stops writing it);
      // the settled pose holds, the wingsuit rule.
      a.slide +=
        (playerTracking.slide - a.slide) * (1 - Math.exp(-10 * dt));
      const ab = a.air;
      // The surf's share of the mix, with the air blend's part carved
      // out: a slide-hop keeps the fall/rise poses (the airborne mix
      // stays intact), and the surf re-blends on touchdown.
      const surfK = a.slide * (1 - ab);
      const surf = (v: number, s: number) => v + (s - v) * surfK;
      const rb = THREE.MathUtils.clamp(
        (playerTracking.verticalSpeed + 3) / 6,
        0,
        1,
      );
      const th = a.phase;
      const poseL = legPose(th, legAmpS, kneeAmpS, stanceFlexS, moveBlend);
      const poseR = legPose(
        th + Math.PI,
        legAmpS,
        kneeAmpS,
        stanceFlexS,
        moveBlend,
      );
      const idleArm = (-0.05 + breath * 0.02) * idleBlend;
      // Elbows hinge with the swing — a pendulum arm reads as a puppet;
      // the bend peaks as each arm swings forward.
      const elbowBase = 0.1 + 0.08 * moveBlend;
      const elbowSwing = (0.16 + 0.5 * runBlend) * moveBlend;

      if (armL.current) {
        armL.current.rotation.x = surf(
          mixPose(-Math.sin(th) * armAmpS + idleArm, -0.45, -2.35, ab, rb),
          SURF.armX,
        );
        armL.current.rotation.z = surf(
          mixPose(0, -1.05, -0.25, ab, rb),
          -SURF.armZ,
        );
      }
      if (armR.current) {
        armR.current.rotation.x = surf(
          mixPose(Math.sin(th) * armAmpS + idleArm, -0.45, -2.35, ab, rb),
          SURF.armX,
        );
        armR.current.rotation.z = surf(
          mixPose(0, 1.05, 0.25, ab, rb),
          SURF.armZ,
        );
      }
      if (foreL.current)
        foreL.current.rotation.x = surf(
          mixPose(
            elbowBase + elbowSwing * Math.max(0, -Math.sin(th)),
            0.45,
            0.3,
            ab,
            rb,
          ),
          SURF.foreX,
        );
      if (foreR.current)
        foreR.current.rotation.x = surf(
          mixPose(
            elbowBase + elbowSwing * Math.max(0, Math.sin(th)),
            0.45,
            0.3,
            ab,
            rb,
          ),
          SURF.foreX,
        );
      if (legL.current) {
        legL.current.rotation.x = surf(
          mixPose(poseL.thigh, 0.35, 0.85, ab, rb),
          SURF.thighX,
        );
        legL.current.rotation.z = surf(
          mixPose(0, -0.08, -0.08, ab, rb),
          -SURF.thighZ,
        );
      }
      if (shinL.current)
        shinL.current.rotation.x = surf(
          mixPose(-poseL.knee, -0.28, -0.65, ab, rb),
          SURF.shinX,
        );
      if (footL.current)
        footL.current.rotation.x = surf(
          mixPose(poseL.ankle, 0.3, 0.45, ab, rb),
          SURF.footX,
        );
      if (legR.current) {
        legR.current.rotation.x = surf(
          mixPose(poseR.thigh, -0.3, -0.2, ab, rb),
          SURF.thighX,
        );
        legR.current.rotation.z = surf(
          mixPose(0, 0.08, 0.08, ab, rb),
          SURF.thighZ,
        );
      }
      if (shinR.current)
        shinR.current.rotation.x = surf(
          mixPose(-poseR.knee, -0.22, -0.5, ab, rb),
          SURF.shinX,
        );
      if (footR.current)
        footR.current.rotation.x = surf(
          mixPose(poseR.ankle, 0.3, 0.45, ab, rb),
          SURF.footX,
        );
      if (rootBob.current) {
        // Hip height follows the stance leg's reach exactly — highest as
        // the leg passes under the hip, lowest at double support — so
        // the sole stays planted instead of skating or sinking. The old
        // sin(2·phase) bob peaked at max leg spread: a waddle. At a run
        // the reach outgrows the bob and the weight eases off — the
        // flight phase a sprint is supposed to have.
        const reachDrop =
          LEG_LEN * (1 - Math.cos(legAmpS * Math.abs(Math.sin(th))));
        const flexDrop =
          LEG_LEN *
          (1 - Math.cos((stanceFlexS * (1 - Math.abs(Math.sin(th)))) / 2));
        // The surf drops the pelvis into the crouch (surf mix, same
        // channel as the joints).
        rootBob.current.position.y = surf(
          -(reachDrop + flexDrop) * (1 - 0.65 * runBlend) * (1 - ab) +
            breath * 0.006 * idleBlend,
          SURF.crouchY,
        );
        // Weight shifts over the stance foot, once per stride — faded
        // out with the slide (the carve bank replaces it).
        rootBob.current.position.x =
          0.024 * Math.cos(th) * moveBlend * (1 - ab) * surfFade;
        // A sprint leans into its stride; the surf leans into the fall
        // line — and banks into the carve (slideLean carries the
        // into-turn sign, the glide's bank convention).
        rootBob.current.rotation.x = surf(
          0.14 * runBlend * moveBlend * (1 - ab),
          SURF.leanX,
        );
        rootBob.current.rotation.z = playerTracking.slideLean * 0.16 * surfK;
      }
      // Hips swing with the legs, chest counters — the counter-rotation
      // that keeps a walk from reading as a plank on stilts.
      if (pelvis.current)
        pelvis.current.rotation.y =
          0.1 * Math.sin(th) * moveBlend * (1 - ab) * surfFade;
      if (chest.current)
        chest.current.rotation.y =
          -0.16 * Math.sin(th) * moveBlend * (1 - ab) * surfFade;
      if (torso.current) {
        const s = 1 + breath * 0.015 * idleBlend;
        torso.current.scale.set(s, 1, s);
      }
    } else {
      const k = 1 - Math.exp(-8 * dt);
      // Walk-cycle leftovers ease out: the trunk yaw, run lean and stance
      // weight shift have no meaning in the air.
      if (pelvis.current) pelvis.current.rotation.y *= 1 - k;
      if (chest.current) chest.current.rotation.y *= 1 - k;
      if (rootBob.current) {
        rootBob.current.position.x *= 1 - k;
        rootBob.current.rotation.x *= 1 - k;
        // Defensive only: a banked pose cannot actually reach here
        // (the grounded Pilot unmounts on the phase change; this
        // airborne instance starts at rotation.z = 0) — kept so the
        // air branch still owns every axis it can ever read.
        rootBob.current.rotation.z *= 1 - k;
      }
      if (mode === "gliding") {
        if (armL.current) reachLimb(armL.current, -2.62, -0.08, k);
        if (armR.current) reachLimb(armR.current, -2.62, 0.08, k);
        // Arms overhead on the bar, elbows bent to the grip.
        if (foreL.current) reachLimb(foreL.current, 0.55, 0, k);
        if (foreR.current) reachLimb(foreR.current, 0.55, 0, k);
        if (legL.current) reachLimb(legL.current, 0.28, 0.05, k);
        if (legR.current) reachLimb(legR.current, 0.42, -0.05, k);
        if (shinL.current) reachLimb(shinL.current, -0.15, 0, k);
        if (shinR.current) reachLimb(shinR.current, -0.15, 0, k);
        if (footL.current) reachLimb(footL.current, 0.12, 0, k);
        if (footR.current) reachLimb(footR.current, 0.12, 0, k);
        if (sway.current) {
          sway.current.rotation.x = Math.sin(a.t * 0.9) * 0.035;
          sway.current.rotation.z = Math.sin(a.t * 0.62) * 0.045;
        }
      } else if (mode === "falling") {
        const fx = Math.cos(a.t * 5.8);
        const fz = Math.sin(a.t * 6.5);
        const fl = Math.sin(a.t * 6.0);
        if (armL.current)
          reachLimb(armL.current, 0.12 + fx * 0.09, -1.05 + fz * 0.08, k);
        if (armR.current)
          reachLimb(armR.current, 0.12 - fx * 0.09, 1.05 + fz * 0.08, k);
        if (foreL.current) reachLimb(foreL.current, 0.45, 0, k);
        if (foreR.current) reachLimb(foreR.current, 0.45, 0, k);
        if (legL.current)
          reachLimb(legL.current, 0.15 + fl * 0.11, -0.28, k);
        if (legR.current)
          reachLimb(legR.current, 0.15 - fl * 0.11, 0.28, k);
        if (shinL.current) reachLimb(shinL.current, -0.3, 0, k);
        if (shinR.current) reachLimb(shinR.current, -0.3, 0, k);
        // Toes trail the flail, the way a relaxed ankle does.
        if (footL.current) reachLimb(footL.current, 0.35 + fl * 0.08, 0, k);
        if (footR.current) reachLimb(footR.current, 0.35 - fl * 0.08, 0, k);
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
        const bz = Math.sin(a.t * 9.0);
        const bx = Math.sin(a.t * 7.5 + 1.3);
        if (armL.current)
          reachLimb(armL.current, 0.22 + bx * 0.04, -1.12 + bz * 0.03, k);
        if (armR.current)
          reachLimb(armR.current, 0.22 + bx * 0.04, 1.12 + bz * 0.03, k);
        if (foreL.current) reachLimb(foreL.current, 0.4, 0, k);
        if (foreR.current) reachLimb(foreR.current, 0.4, 0, k);
        if (legL.current) reachLimb(legL.current, 0.18, -0.32, k);
        if (legR.current) reachLimb(legR.current, 0.18, 0.32, k);
        if (shinL.current) reachLimb(shinL.current, -0.12, 0, k);
        if (shinR.current) reachLimb(shinR.current, -0.12, 0, k);
        if (footL.current) reachLimb(footL.current, 0.2, 0, k);
        if (footR.current) reachLimb(footR.current, 0.2, 0, k);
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

    const ak = 1 - Math.exp(-8 * dt);
    let scarfX: number;
    let whip: number;
    let tipX: number;
    let lanternX: number;
    let vaneSpeed: number;
    if (mode === "falling") {
      scarfX = 1.25;
      whip = Math.sin(a.t * 11) * 0.22;
      tipX = whip * 1.3;
      lanternX = 1.25 + Math.sin(a.t * 9.7) * 0.12;
      vaneSpeed = 16;
    } else if (mode === "gliding") {
      scarfX = 0;
      whip = Math.sin(a.t * 2.1) * 0.05;
      tipX = Math.sin(a.t * 2.1 + 0.9) * 0.06;
      lanternX = 0.18 + Math.sin(a.t * 1.6) * 0.06;
      vaneSpeed = 4;
    } else if (mode === "jumpsuit") {
      scarfX = 1.3;
      whip = Math.sin(a.t * 11) * 0.1;
      tipX = whip * 1.15;
      lanternX = 1.2 + Math.sin(a.t * 10) * 0.06;
      vaneSpeed = 24;
    } else {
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
      {/* Chest: trunk, pack, head gear and arms — counter-rotates
          against the pelvis through the stride (see the walk loop). */}
      <group ref={chest}>
        <mesh
          ref={torso}
          position={[0, 0.19, 0]}
          geometry={tunicTorso}
          material={mats.tunic}
          castShadow
          receiveShadow
        />
        <mesh geometry={bodyTunicTrim} material={mats.tunicTrim} castShadow receiveShadow />
        <mesh geometry={bodyCanvas} material={mats.canvas} castShadow receiveShadow />
        <mesh geometry={bodyBrass} material={mats.brass} castShadow />
        <mesh geometry={bodyPants} material={mats.pants} castShadow receiveShadow />
        <mesh geometry={bodyBoots} material={mats.boots} castShadow receiveShadow />
        <mesh geometry={bodySkin} material={mats.skin} castShadow receiveShadow />
        <mesh geometry={bodyHair} material={mats.hair} castShadow />
        <mesh geometry={bodyEyeDark} material={mats.eyeDark} />
        <mesh geometry={bodyEyeWhite} material={mats.eyeWhite} />
        <mesh geometry={bodySpar} material={mats.sparWood} castShadow receiveShadow />
        <mesh geometry={bodyHood} material={mats.hood} castShadow receiveShadow />
        <mesh geometry={bodyHoodDark} material={mats.hoodDark} castShadow />
        <mesh geometry={bodyRope} material={mats.rope} castShadow />
        <mesh geometry={bodyLens} material={mats.goggleLens} />

        <group ref={scarf1} position={[0, 0.38, -0.11]}>
          <mesh geometry={scarfSeg1} material={mats.hood} castShadow />
          <mesh geometry={scarfBand1} material={mats.canvas} />
          <group ref={scarf2} position={[0, 0, -0.24]}>
            <mesh geometry={scarfSeg2} material={mats.hood} castShadow />
            <mesh geometry={scarfBand2} material={mats.canvas} />
          </group>
        </group>

        <group ref={vane} position={[0.11, 0.65, -0.345]}>
          <mesh geometry={vaneWheel} material={mats.brass} castShadow />
        </group>
        <group ref={lantern} position={[0, 0.238, -0.34]}>
          <mesh geometry={lanternBrass} material={mats.brass} castShadow />
          <mesh geometry={lanternGlow} material={mats.ember} />
        </group>

        {/* Shoulder → elbow → gauntlet: the forearm hinges on the
            elbow pivot (−0.24). */}
        <group ref={armL} position={[-0.17, 0.34, 0]}>
          <mesh geometry={armSleeve} material={mats.tunic} castShadow receiveShadow />
          <group ref={foreL} position={[0, -0.24, 0]}>
            <mesh geometry={armLeather} material={mats.boots} castShadow receiveShadow />
            <mesh geometry={armClaspL} material={mats.brass} castShadow />
          </group>
        </group>
        <group ref={armR} position={[0.17, 0.34, 0]}>
          <mesh geometry={armSleeve} material={mats.tunic} castShadow receiveShadow />
          <group ref={foreR} position={[0, -0.24, 0]}>
            <mesh geometry={armLeather} material={mats.boots} castShadow receiveShadow />
            <mesh geometry={armClaspR} material={mats.brass} castShadow />
          </group>
        </group>
      </group>

      {/* Pelvis: the legs' yaw pivot — swings with the stride. */}
      <group ref={pelvis}>
        {/* Hip → knee (−0.28) → ankle (−0.452): thigh, puttee shin and
            the laced boot articulate like the walk loop commands. */}
        <group ref={legL} position={[-0.085, -0.02, 0]}>
          <mesh geometry={legTrouser} material={mats.pants} castShadow receiveShadow />
          <mesh geometry={legKneePad} material={mats.boots} castShadow />
          <group ref={shinL} position={[0, -0.28, 0]}>
            <mesh geometry={legPuttee} material={mats.canvas} castShadow receiveShadow />
            <group ref={footL} position={[0, -0.172, 0]}>
              <mesh geometry={legBoot} material={mats.boots} castShadow receiveShadow />
              <mesh geometry={legLacesAndBuckles} material={mats.brass} />
            </group>
          </group>
        </group>
        <group ref={legR} position={[0.085, -0.02, 0]}>
          <mesh geometry={legTrouser} material={mats.pants} castShadow receiveShadow />
          <mesh geometry={legKneePad} material={mats.boots} castShadow />
          <group ref={shinR} position={[0, -0.28, 0]}>
            <mesh geometry={legPuttee} material={mats.canvas} castShadow receiveShadow />
            <group ref={footR} position={[0, -0.172, 0]}>
              <mesh geometry={legBoot} material={mats.boots} castShadow receiveShadow />
              <mesh geometry={legLacesAndBuckles} material={mats.brass} />
            </group>
          </group>
        </group>
      </group>
    </group>
  );

  return mode === "grounded" ? body : <group ref={sway}>{body}</group>;
}
