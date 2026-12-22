"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { useGameStore, type GamePhase } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { gradientMap, PALETTE } from "@/lib/palette";

// The Skyfarer — high-detail procedural character rig (1.25 m tall, faces +z,
// grounded in .opencode/design/downfall-visuals/02-character.png):
// - Smooth stylized head with expressive eyes, catchlights, eyebrows, ears,
//   nose, and layered swept hair tufts under the hood brow
// - Draped 16-segment peaked adventurer hood with folded brim & shoulder cowl
// - Dual-barrel brass aviator goggles with knurled bezels, rivets & cyan lenses
// - Layered flared tunic with embroidered gold/cream hem, X-harness straps,
//   buckled utility belt, glowing cyan altimeter buckle & twin leather pouches
// - Sculpted rigger's flight pack: buckled leather flap, strapped bedroll,
//   brass-capped map scroll tubes, multi-coil hemp rope, crossed wooden spars,
//   spinning 4-blade brass wind-vane, and a caged glowing ember lantern
// - Tapered sleeves, buckled forearm gauntlets with 3-feather brass wing clasps,
//   diamond knee-pad trousers, criss-cross puttee shin wraps & laced boots.

const toon = (hex: string) =>
  new THREE.MeshToonMaterial({ color: hex, gradientMap });

const mats = {
  tunic: toon(PALETTE.character.tunic),
  tunicTrim: toon("#1b5768"),
  pants: toon(PALETTE.character.pants),
  boots: toon(PALETTE.character.boots),
  skin: toon(PALETTE.character.skin),
  hood: toon(PALETTE.character.hood),
  hoodDark: toon("#9e3627"),
  canvas: toon(PALETTE.character.canvas),
  brass: toon(PALETTE.character.brass),
  sparWood: toon(PALETTE.character.sparWood),
  hair: toon("#563622"),
  rope: toon(PALETTE.character.rope),
  eyeDark: toon("#1b2434"),
  eyeWhite: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
  goggleLens: new THREE.MeshToonMaterial({
    color: PALETTE.character.goggleLens,
    emissive: new THREE.Color("#1c7b88"),
    emissiveIntensity: 0.35,
    gradientMap,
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
]);

const bodyPants = merged([
  put(new THREE.BoxGeometry(0.034, 0.33, 0.016), 0, 0.225, 0.138, -0.12, 0, 0.52),
  put(new THREE.BoxGeometry(0.034, 0.33, 0.016), 0, 0.225, 0.138, -0.12, 0, -0.52),
  put(new THREE.BoxGeometry(0.042, 0.02, 0.16), -0.088, 0.368, 0.01, 0.08),
  put(new THREE.BoxGeometry(0.042, 0.02, 0.16), 0.088, 0.368, 0.01, 0.08),
  put(new THREE.BoxGeometry(0.056, 0.072, 0.048), 0.128, 0.042, 0.085, 0, 0.52, -0.08),
  put(new THREE.BoxGeometry(0.052, 0.066, 0.045), -0.128, 0.044, 0.085, 0, -0.52, 0.08),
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
    a.t += dt;
    const breath = Math.sin(a.t * 1.8);

    if (mode === "grounded") {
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
      const k = 1 - Math.exp(-8 * dt);
      if (mode === "gliding") {
        if (armL.current) reachLimb(armL.current, -2.62, -0.08, k);
        if (armR.current) reachLimb(armR.current, -2.62, 0.08, k);
        if (legL.current) reachLimb(legL.current, 0.28, 0.05, k);
        if (legR.current) reachLimb(legR.current, 0.42, -0.05, k);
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
        const bz = Math.sin(a.t * 9.0);
        const bx = Math.sin(a.t * 7.5 + 1.3);
        if (armL.current)
          reachLimb(armL.current, 0.22 + bx * 0.04, -1.12 + bz * 0.03, k);
        if (armR.current)
          reachLimb(armR.current, 0.22 + bx * 0.04, 1.12 + bz * 0.03, k);
        if (legL.current) reachLimb(legL.current, 0.18, -0.32, k);
        if (legR.current) reachLimb(legL.current, 0.18, 0.32, k);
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

      <group ref={armL} position={[-0.17, 0.34, 0]}>
        <mesh geometry={armSleeve} material={mats.tunic} castShadow receiveShadow />
        <mesh geometry={armLeather} material={mats.boots} castShadow receiveShadow />
        <mesh geometry={armClaspL} material={mats.brass} castShadow />
      </group>
      <group ref={armR} position={[0.17, 0.34, 0]}>
        <mesh geometry={armSleeve} material={mats.tunic} castShadow receiveShadow />
        <mesh geometry={armLeather} material={mats.boots} castShadow receiveShadow />
        <mesh geometry={armClaspR} material={mats.brass} castShadow />
      </group>

      <group ref={legL} position={[-0.085, -0.02, 0]}>
        <mesh geometry={legTrouser} material={mats.pants} castShadow receiveShadow />
        <mesh geometry={legKneePad} material={mats.boots} castShadow />
        <mesh geometry={legPuttee} material={mats.canvas} castShadow receiveShadow />
        <mesh geometry={legBoot} material={mats.boots} castShadow receiveShadow />
        <mesh geometry={legLacesAndBuckles} material={mats.brass} />
      </group>
      <group ref={legR} position={[0.085, -0.02, 0]}>
        <mesh geometry={legTrouser} material={mats.pants} castShadow receiveShadow />
        <mesh geometry={legKneePad} material={mats.boots} castShadow />
        <mesh geometry={legPuttee} material={mats.canvas} castShadow receiveShadow />
        <mesh geometry={legBoot} material={mats.boots} castShadow receiveShadow />
        <mesh geometry={legLacesAndBuckles} material={mats.brass} />
      </group>
    </group>
  );

  return mode === "grounded" ? body : <group ref={sway}>{body}</group>;
}
