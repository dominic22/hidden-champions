"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { useGameStore, type GamePhase } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { createLowPolyMaterial, PALETTE } from "@/lib/palette";

// The downhill rider — low-poly procedural character (1.25 m tall, faces +z).
// Street-skater kit: grey baseball cap, painted face, oversized warm-grey
// sweatshirt, baggy charcoal pants, dark skate shoes. Matte cloth (the §6
// paper finish; brass hardware is the one exception). The board rides under
// the feet, floating above the ground, and is carried by the nose while
// walking. Flight hides the board.

// PAINTED DAY §7 · silhouette-first and matte: every cloth,
// leather and skin material reads the paper finish (roughness 1.0,
// metalness 0 — the §6 rule); brass hardware is the one exception
// and keeps its metallic read. The rim light stays the toon read.
const toon = (hex: string, roughness = 1, metalness = 0) => {
  const mat = createLowPolyMaterial({ color: hex, roughness, metalness });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rim = pow(1.0 - clamp(dot(normal, geometryViewDir), 0.0, 1.0), 3.0);
      outgoingLight += vec3(1.0, 0.95, 0.86) * rim * 0.14;
      #include <opaque_fragment>`,
    );
  };
  mat.customProgramCacheKey = () => `skyfarer-lowpoly-v3-${roughness}-${metalness}`;
  return mat;
};

const mats = {
  sweat: toon(PALETTE.character.sweat),
  sweatDark: toon(PALETTE.character.sweatDark),
  cap: toon(PALETTE.character.cap),
  pants: toon(PALETTE.character.pants),
  boots: toon(PALETTE.character.boots),
  skin: (() => {
    const mat = toon(PALETTE.character.skin);
    mat.emissive = new THREE.Color(PALETTE.character.skin).multiplyScalar(0.82);
    mat.emissiveIntensity = 0.28;
    return mat;
  })(),
  canvas: toon(PALETTE.character.canvas),
  brass: toon(PALETTE.character.brass, 0.45, 0.28),
  rail: toon(PALETTE.character.rail),
  wheel: toon(PALETTE.character.canvas),
  skull: (() => {
    const mat = toon("#ffffff");
    mat.emissive = new THREE.Color(PALETTE.character.skin).multiplyScalar(0.45);
    mat.emissiveIntensity = 0.16;
    return mat;
  })(),
  grip: (() => {
    const mat = toon("#ffffff");
    mat.side = THREE.DoubleSide;
    return mat;
  })(),
  graphic: (() => {
    const mat = toon("#ffffff");
    mat.side = THREE.DoubleSide;
    mat.emissive = new THREE.Color("#ffffff");
    mat.emissiveIntensity = 0.22;
    return mat;
  })(),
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
  armX: -0.18,
  armZ: 0.78,
  foreX: 0.28,
  /** Lead foot forward, rear foot back, both kept on the deck. */
  thighLead: -0.58,
  thighRear: -0.92,
  thighZ: 0.18,
  shinX: 1.05,
  footX: -0.04,
  crouchY: -0.12,
  leanX: 0.14,
  /** Lift so the soles sit on the board and the deck floats above the ground. */
  boardY: 0.22,
} as const;

/** Hip pivot → sole, in metres (leg group y −0.02, sole bottom −0.587).
 * Converts stride amplitude into the pelvis drop that keeps the stance
 * foot planted — see the hip-height term of the walk loop. */
const LEG_LEN = 0.567;

// A1 · The landing recovery (≤ 0.4 s): touchdown is a beat, not a
// teleport between systems. A fresh grounded mount always follows a
// landing, so `landT` starts at 1 there and decays over `time`; its
// sin curve is the knee give — a fast compression into the impact,
// a slower settle back to the stride — scaled by the touchdown
// impact speed the store captured (`landingSink`):
//   glide float touchdown (−2.6 m/s)  → a soft step,
//   glide cruise     (−4.2)          → a visible absorb,
//   freefall         (−22)           → a deep crouch + the roll,
//   a rising touchdown (flare lift)  → no beat at all.
// The roll: above `rollSink` the crouch deepens into a tucked
// roll-through — the trunk pitches through a forward arc and the
// arms wrap toward the knees. Cosmetic pose only — never physics,
// never the controller. A surf landing (`slide` rising) fades the
// offsets out: the authored surf stance absorbs, and doubling its
// crouch would break the board stance.
const LAND = {
  /** Impact speed (m/s) that reads as a full crouch. */
  full: 18,
  /** Knee-compression hip drop at full impact (metres). */
  crouchY: -0.34,
  /** Forward weight-settle lean at full impact (radians). */
  leanX: 0.24,
  /** Whole beat length (seconds): compression through the first
   *  ~55%, settle-out over the rest. */
  time: 0.4,
  /** Sink (m/s) above which the tucked roll plays. */
  rollSink: 10,
  /** Impact window over which the roll fades in (m/s, after rollSink). */
  rollSpan: 12,
  /** The roll-through's trunk pitch at full strength (radians). */
  rollPitch: 0.7,
  /** The roll-through's knee tuck (added thigh lift, radians). */
  rollTuck: 0.25,
  /** The roll-through's extra knee fold (added shin flex, radians). */
  rollKnee: 0.5,
  /** The roll-through's shoulder swing toward the knees (radians). */
  rollArm: 0.66,
  /** The roll-through's elbow curl that carries the hands to the
   *  knees (radians). */
  rollFore: 0.8,
} as const;

// A3 · the takeoff beats: the load crouch (ground.ts's ANTICIP
// window holds a stand-still takeoff ~3 frames) and the release
// stretch off the ground. Cosmetic only — the jump physics (height,
// timing, chain rules) are untouched; a hop fires instantly and
// still gets the stretch, so chains stay snappy.
const TAKEOFF = {
  /** Knee bend at full load (metres, added to the hip drop). */
  crouchY: 0.12,
  /** Forward lean at full load (radians). */
  leanX: 0.12,
  /** Stretch: body extension off the ground (scale). */
  stretchY: 0.1,
  /** Stretch: matching lateral squeeze. */
  squeeze: 0.06,
} as const;

// A4 · the freefall flail's terminal damping (see the falling
// branch): sink at which the pose reads fully airflow-stabilized,
// and the fraction of the windmill kept there.
const FLAIL = {
  /** Sink (m/s) that reads as fully stabilized (FLIGHT falling). */
  terminal: 28,
  /** Flail fraction kept at terminal. */
  keep: 0.28,
} as const;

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
  keepUv = false,
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  if (!keepUv) g.deleteAttribute("uv");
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

function wrapDist(u: number, target: number) {
  const d = Math.abs(u - target);
  return Math.min(d, 1 - d);
}

function paintHead(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = "#e8b08e";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#2c3040";
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(w, 0);
  for (let x = w; x >= 0; x--) {
    const u = x / w;
    const dFront = wrapDist(u, 0.25);
    const dBack = wrapDist(u, 0.75);
    const fromFront = Math.min(1, dFront / 0.3);
    const nape = Math.max(0, 1 - dBack / 0.22);
    const wave = Math.sin(u * Math.PI * 10) * 0.012;
    g.lineTo(x, h * (0.28 + 0.2 * fromFront + 0.12 * nape + wave));
  }
  g.closePath();
  g.fill();
  const fx = w * 0.25;
  g.strokeStyle = "#3a2c28";
  g.lineWidth = w * 0.016;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(fx - w * 0.078, h * 0.455);
  g.quadraticCurveTo(fx - w * 0.046, h * 0.438, fx - w * 0.016, h * 0.456);
  g.moveTo(fx + w * 0.016, h * 0.456);
  g.quadraticCurveTo(fx + w * 0.046, h * 0.438, fx + w * 0.078, h * 0.455);
  g.stroke();
  g.fillStyle = "#241e28";
  g.beginPath();
  g.ellipse(fx - w * 0.05, h * 0.508, w * 0.032, h * 0.04, 0, 0, Math.PI * 2);
  g.ellipse(fx + w * 0.05, h * 0.508, w * 0.032, h * 0.04, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f7f1e6";
  g.beginPath();
  g.arc(fx - w * 0.04, h * 0.498, w * 0.011, 0, Math.PI * 2);
  g.arc(fx + w * 0.06, h * 0.498, w * 0.011, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(176, 104, 82, 0.42)";
  g.beginPath();
  g.ellipse(fx, h * 0.548, w * 0.016, h * 0.018, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(196, 112, 92, 0.28)";
  g.beginPath();
  g.ellipse(fx - w * 0.062, h * 0.545, w * 0.028, h * 0.016, 0, 0, Math.PI * 2);
  g.ellipse(fx + w * 0.062, h * 0.545, w * 0.028, h * 0.016, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "#8a5348";
  g.lineWidth = w * 0.012;
  g.beginPath();
  g.moveTo(fx - w * 0.028, h * 0.598);
  g.quadraticCurveTo(fx, h * 0.612, fx + w * 0.028, h * 0.598);
  g.stroke();
}

function paintGrip(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = "#3a3f4e";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 18000; i++) {
    g.fillStyle = Math.random() > 0.5 ? "#6a7186" : "#22262f";
    g.fillRect(Math.random() * w, Math.random() * h, 2.8, 2.8);
  }
  g.fillStyle = "#f4eee4";
  (
    [
      [0.36, 0.2],
      [0.64, 0.2],
      [0.38, 0.24],
      [0.62, 0.24],
      [0.36, 0.78],
      [0.64, 0.78],
      [0.38, 0.82],
      [0.62, 0.82],
    ] as const
  ).forEach(([u, v]) => {
    g.beginPath();
    g.arc(u * w, v * h, 5.5, 0, Math.PI * 2);
    g.fill();
  });
}

function paintGraphic(g: CanvasRenderingContext2D, w: number, h: number) {
  const nose = g.createLinearGradient(0, 0, 0, h * 0.28);
  nose.addColorStop(0, "#efe0cc");
  nose.addColorStop(0.55, "#e8c9a8");
  nose.addColorStop(1, "#e0b48a");
  g.fillStyle = nose;
  g.fillRect(0, 0, w, h * 0.28);
  g.fillStyle = "rgba(214, 186, 150, 0.55)";
  g.beginPath();
  g.ellipse(w * 0.5, h * 0.1, w * 0.28, h * 0.085, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#f4eee4";
  g.fillRect(0, h * 0.275, w, 8);
  const dusk = g.createLinearGradient(0, h * 0.28, 0, h * 0.52);
  dusk.addColorStop(0, "#e4b58a");
  dusk.addColorStop(1, "#c88862");
  g.fillStyle = dusk;
  g.fillRect(0, h * 0.282, w, h * 0.24);
  g.fillStyle = "#8d5838";
  g.beginPath();
  g.moveTo(w * 0.16, h * 0.53);
  g.lineTo(w * 0.34, h * 0.36);
  g.lineTo(w * 0.46, h * 0.48);
  g.lineTo(w * 0.58, h * 0.33);
  g.lineTo(w * 0.78, h * 0.51);
  g.lineTo(w * 0.64, h * 0.55);
  g.lineTo(w * 0.38, h * 0.56);
  g.closePath();
  g.fill();
  g.fillStyle = "#f4eee6";
  g.beginPath();
  g.ellipse(w * 0.62, h * 0.525, w * 0.22, h * 0.03, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#d8cbb8";
  g.fillRect(0, h * 0.55, w, h * 0.1);
  g.fillStyle = "#9a8d7c";
  g.fillRect(0, h * 0.65, w, h * 0.08);
  const ground = g.createLinearGradient(0, h * 0.72, 0, h);
  ground.addColorStop(0, "#6a5a3e");
  ground.addColorStop(1, "#3d3424");
  g.fillStyle = ground;
  g.fillRect(0, h * 0.72, w, h * 0.28);
  const leaves = ["#6a8634", "#7d9840", "#587830", "#8eaa4c"];
  const yucca = (x: number, y: number, scale: number) => {
    g.fillStyle = "#8a6238";
    g.fillRect(x - 6 * scale, y, 12 * scale, h * 0.16);
    for (let i = 0; i < 14; i++) {
      g.save();
      g.translate(x, y + 4);
      g.rotate(-2.7 + i * 0.24);
      g.fillStyle = leaves[i % 4];
      const len = (100 + (i % 4) * 18) * scale;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(len * 0.18, -len * 0.08, len, -len * 0.02);
      g.quadraticCurveTo(len * 0.22, len * 0.1, 0, 0);
      g.fill();
      g.restore();
    }
  };
  yucca(w * 0.24, h * 0.84, 0.92);
  yucca(w * 0.72, h * 0.8, 1.08);
}

function canvasTex(
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  w: number,
  h: number,
) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("pilot canvas unavailable");
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function ensurePilotMaps() {
  if (mats.skull.map || typeof document === "undefined") return;
  mats.skull.map = canvasTex(paintHead, 512, 512);
  mats.skull.needsUpdate = true;
  mats.grip.map = canvasTex(paintGrip, 512, 1024);
  mats.grip.needsUpdate = true;
  mats.graphic.map = canvasTex(paintGraphic, 512, 1024);
  mats.graphic.emissiveMap = mats.graphic.map;
  mats.graphic.needsUpdate = true;
}

const sweatTorso = (() => {
  const g = new THREE.CylinderGeometry(0.168, 0.188, 0.38, 14, 1);
  g.deleteAttribute("uv");
  return g;
})();

const bodySweatTrim = merged([
  put(new THREE.CylinderGeometry(0.178, 0.182, 0.046, 14), 0, 0.02, 0.01),
  put(new THREE.CylinderGeometry(0.07, 0.08, 0.04, 12), 0, 0.38, 0.02),
]);

const bodyHood = scalePut(
  new THREE.SphereGeometry(0.078, 10, 8),
  1.2,
  0.52,
  0.7,
  0,
  0.36,
  -0.12,
);

const bodyPants = merged([
  put(new THREE.CylinderGeometry(0.17, 0.185, 0.12, 12), 0, 0.02, 0),
]);

const bodySkin = merged([
  put(new THREE.CylinderGeometry(0.05, 0.055, 0.045, 10), 0, 0.412, 0.02),
  scalePut(new THREE.SphereGeometry(0.018, 8, 6), 0.85, 0.72, 1.05, 0, 0.511, 0.128),
  scalePut(new THREE.SphereGeometry(0.024, 8, 6), 0.42, 0.95, 0.72, -0.102, 0.515, 0.02),
  scalePut(new THREE.SphereGeometry(0.024, 8, 6), 0.42, 0.95, 0.72, 0.102, 0.515, 0.02),
]);

const skullGeo = (() => {
  const g = new THREE.SphereGeometry(0.112, 18, 14);
  g.scale(0.94, 1.06, 0.92);
  g.translate(0, 0.523, 0.026);
  return g;
})();

const bodyCap = merged([
  scalePut(new THREE.SphereGeometry(0.116, 14, 10), 1.0, 0.72, 0.96, 0, 0.567, 0.01),
  put(new THREE.BoxGeometry(0.142, 0.012, 0.078), 0, 0.553, 0.112, 0.2),
  put(new THREE.SphereGeometry(0.012, 8, 6), 0, 0.641, 0.01),
]);

const armSleeve = merged([
  put(new THREE.SphereGeometry(0.068, 10, 8), 0, -0.002, 0),
  put(new THREE.CylinderGeometry(0.064, 0.058, 0.22, 10), 0, -0.13, 0),
]);

const armFore = merged([
  put(new THREE.CylinderGeometry(0.056, 0.05, 0.16, 10), 0, -0.3, 0),
]);

const armCuff = merged([
  put(new THREE.CylinderGeometry(0.052, 0.05, 0.032, 10), 0, -0.39, 0),
]);

const armHand = merged([
  put(new THREE.SphereGeometry(0.042, 8, 6), 0, -0.445, 0.012),
]);

const legTrouser = merged([
  put(new THREE.SphereGeometry(0.095, 10, 8), 0, -0.004, 0),
  put(new THREE.CylinderGeometry(0.112, 0.108, 0.3, 12), 0, -0.16, 0),
]);

const legShin = merged([
  put(new THREE.CylinderGeometry(0.108, 0.1, 0.22, 12), 0, -0.39, 0),
]);

const legShoe = merged([
  put(new THREE.BoxGeometry(0.118, 0.062, 0.17), 0, -0.516, 0.025),
]);

const legSole = merged([
  put(new THREE.BoxGeometry(0.124, 0.028, 0.205), 0, -0.553, 0.03),
  put(new THREE.BoxGeometry(0.07, 0.028, 0.04), 0, -0.496, 0.09),
]);

function boardShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.52);
  s.bezierCurveTo(0.11, 0.5, 0.175, 0.4, 0.185, 0.22);
  s.bezierCurveTo(0.19, 0.04, 0.185, -0.18, 0.17, -0.34);
  s.bezierCurveTo(0.15, -0.46, 0.09, -0.52, 0.0, -0.5);
  s.bezierCurveTo(-0.09, -0.52, -0.15, -0.46, -0.17, -0.34);
  s.bezierCurveTo(-0.185, -0.18, -0.19, 0.04, -0.185, 0.22);
  s.bezierCurveTo(-0.175, 0.4, -0.11, 0.5, 0, 0.52);
  return s;
}

function deckFace(flipV = false) {
  const geo = new THREE.ShapeGeometry(boardShape(), 24);
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x);
    const v = (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y);
    uv.setXY(i, u, flipV ? 1 - v : v);
  }
  uv.needsUpdate = true;
  return geo;
}

const boardRail = (() => {
  const geo = new THREE.ExtrudeGeometry(boardShape(), {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.012,
    bevelSegments: 1,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.012, 0);
  geo.computeVertexNormals();
  return geo;
})();
const boardTop = deckFace();
const boardBottom = deckFace(true);

const truckHanger = new THREE.BoxGeometry(0.05, 0.03, 0.04);
const truckAxle = new THREE.BoxGeometry(0.22, 0.018, 0.022);
const truckWheel = new THREE.CylinderGeometry(0.038, 0.038, 0.028, 12);
const truckHub = new THREE.CylinderGeometry(0.016, 0.016, 0.03, 8);

// Re-base the split-limb pieces onto their joints.
legShin.translate(0, 0.28, 0);
legShoe.translate(0, 0.452, 0);
legSole.translate(0, 0.452, 0);
armFore.translate(0, 0.24, 0);
armCuff.translate(0, 0.24, 0);
armHand.translate(0, 0.24, 0);

function RideBoard() {
  return (
    <>
      <mesh geometry={boardRail} material={mats.rail} castShadow receiveShadow />
      <mesh
        geometry={boardTop}
        material={mats.grip}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.024, 0]}
        receiveShadow
      />
      <mesh
        geometry={boardBottom}
        material={mats.graphic}
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, -0.024, 0]}
      />
      {[0.28, -0.26].map((z) => (
        <group key={z} position={[0, -0.03, z]}>
          <mesh geometry={truckHanger} material={mats.brass} castShadow />
          <mesh geometry={truckAxle} material={mats.brass} position={[0, -0.012, 0]} castShadow />
          {([-0.1, 0.1] as const).map((x) => (
            <group key={x}>
              <mesh
                geometry={truckWheel}
                material={mats.wheel}
                position={[x, -0.028, 0]}
                rotation={[0, 0, Math.PI / 2]}
                castShadow
              />
              <mesh
                geometry={truckHub}
                material={mats.rail}
                position={[x, -0.028, 0]}
                rotation={[0, 0, Math.PI / 2]}
              />
            </group>
          ))}
        </group>
      ))}
    </>
  );
}

export function Pilot({ mode }: { mode: GamePhase }) {
  const menuOpen = useGameStore((s) => s.menuOpen);
  const rootBob = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Mesh>(null);
  // Trunk split for the stride: the chest (torso + arms)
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
  const rideBoard = useRef<THREE.Group>(null);
  const handBoard = useRef<THREE.Group>(null);
  // air starts at 1: the grounded rig only ever mounts on a landing
  // (the game opens mid-fall), so the fall/tuck pose blends out into
  // the stride over a few frames instead of snapping on touchdown.
  // The A1 landing beat rides three more channels, seeded per-mount
  // by the layout effect below (a grounded mount IS a touchdown):
  // `landT` is the beat clock (1 → 0 over LAND.time), `landK` the
  // captured impact strength, `landR` the tucked-roll blend — seeded
  // per-mount by the layout effect below (a grounded mount IS a
  // touchdown) AND re-armed on the airborne→standing edge (hop
  // landings land inside the phase — see the useFrame). The A3
  // takeoff beats ride `load` (the eased crouch blend), `stretch`
  // (the release, spent over ~0.15 s) and `wasAir` (its standing→air
  // edge arm).
  const anim = useRef({
    phase: 0,
    t: 0,
    air: 1,
    slide: 0,
    landT: 0,
    landK: 0,
    landR: 0,
    load: 0,
    stretch: 0,
    wasAir: false,
  });

  // A1 · Seed the landing beat from the touchdown this mount follows,
  // before the first frame paints (layout effect — the squash is
  // present on frame one, it never pops in). `getState`, not a
  // subscription: `landingSink` is written by every `land()` call, so
  // it is always fresh at the mount that reads it, and the one read
  // costs no re-render. A rising touchdown (the flare's lift) clamps
  // to no beat at all.
  useLayoutEffect(() => {
    ensurePilotMaps();
  }, []);

  useLayoutEffect(() => {
    if (mode !== "grounded") return;
    const sink = Math.max(0, -useGameStore.getState().landingSink);
    const a = anim.current;
    a.landK = THREE.MathUtils.clamp(sink / LAND.full, 0, 1);
    a.landR = THREE.MathUtils.clamp(
      (sink - LAND.rollSink) / LAND.rollSpan,
      0,
      1,
    );
    a.landT = a.landK > 0 ? 1 : 0;
  }, [mode]);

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
      // The landing beat spends its clock — 1 → 0 over LAND.time,
      // frozen while paused (a crouch holds mid-give, the wingsuit
      // rule). It never re-arms inside a mount; only a fresh
      // touchdown (a fresh grounded mount) seeds it again. Takeoff
      // needs no reset: the unmount retires the channels with the
      // instance.
      if (!menuOpen) a.landT = Math.max(0, a.landT - dt / LAND.time);
      // A3 · the jump-load crouch channel (ground.ts ANTICIP): the
      // window is ~3 frames, so this eases in fast enough to read
      // as a flick-crouch — and eases out into the takeoff stretch,
      // armed on the standing→air edge and spent over ~0.15 s as
      // the body extends off the ground (the load's release; hops
      // get it too — the pose never gates the physics).
      a.load +=
        (playerTracking.load - a.load) * (1 - Math.exp(-24 * dt));
      // The takeoff stretch arms on the standing→air edge — and the
      // hop-landing beat on the air→standing edge: the mount seed
      // above only covers touchdowns from an air phase (a fresh
      // grounded mount), while a hop lands INSIDE the grounded
      // phase, so the same beat re-arms here from the touchdown
      // impact the controller captured (`playerTracking.impact`).
      // A flare's rising touchdown never sets one; a hop reads as
      // the soft absorb its sink sizes (see LAND above).
      if (airborne && !a.wasAir) a.stretch = 1;
      else if (!airborne && a.wasAir) {
        const sink = Math.max(0, playerTracking.impact);
        a.landK = THREE.MathUtils.clamp(sink / LAND.full, 0, 1);
        a.landR = THREE.MathUtils.clamp(
          (sink - LAND.rollSink) / LAND.rollSpan,
          0,
          1,
        );
        a.landT = a.landK > 0 ? 1 : 0;
      }
      a.wasAir = airborne;
      a.stretch += (0 - a.stretch) * (1 - Math.exp(-14 * dt));
      const ab = a.air;
      // The surf's share of the mix, with the air blend's part carved
      // out: a slide-hop keeps the fall/rise poses (the airborne mix
      // stays intact), and the surf re-blends on touchdown.
      const surfK = a.slide * (1 - ab);
      const grabK = playerTracking.grab * ab;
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
      // A1 · the beat, live: `give` is the knee-give envelope — a
      // fast compression into the impact (the first ~55% of the
      // beat) easing back out over the rest — scaled by the impact
      // the mount captured. landK 0 is no beat at all. The offsets
      // below ride the walk terms INSIDE the surf mix, so a rising
      // slide fades them out on its own: the authored surf stance
      // already absorbs a carve landing, and doubling its crouch
      // would break the board stance.
      const give =
        a.landK *
        (a.landT > 0.45
          ? Math.sin(((1 - a.landT) / 0.55) * (Math.PI / 2))
          : Math.cos(((0.45 - a.landT) / 0.45) * (Math.PI / 2)));
      // The tucked roll-through shares the envelope under its own
      // blend (0 below LAND.rollSink): trunk arc, knee tuck and
      // arm wrap all scale on it.
      const roll = a.landR * give;

      if (armL.current) {
        armL.current.rotation.x = surf(
          mixPose(
            -Math.sin(th) * armAmpS * (1 - roll) + idleArm,
            -0.45,
            -2.35,
            ab,
            rb,
          ) +
            grabK * 0.85 -
            roll * LAND.rollArm,
          SURF.armX,
        );
        armL.current.rotation.z = surf(
          mixPose(0, -1.05, -0.25, ab, rb),
          -SURF.armZ,
        );
      }
      if (armR.current) {
        armR.current.rotation.x = surf(
          mixPose(
            Math.sin(th) * armAmpS * (1 - roll) + idleArm,
            -0.45,
            -2.35,
            ab,
            rb,
          ) +
            grabK * 0.85 -
            roll * LAND.rollArm,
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
            elbowBase +
              elbowSwing * Math.max(0, -Math.sin(th)) * (1 - roll),
            0.45,
            0.3,
            ab,
            rb,
          ) +
            roll * LAND.rollFore,
          SURF.foreX,
        );
      if (foreR.current)
        foreR.current.rotation.x = surf(
          mixPose(
            elbowBase +
              elbowSwing * Math.max(0, Math.sin(th)) * (1 - roll),
            0.45,
            0.3,
            ab,
            rb,
          ) +
            roll * LAND.rollFore,
          SURF.foreX,
        );
      const carrying = !airborne && a.slide < 0.5 && a.landT <= 0;
      if (carrying && armL.current) {
        armL.current.rotation.x = 0.55;
        armL.current.rotation.z = -0.08;
      }
      if (carrying && foreL.current) foreL.current.rotation.x = 0.12;
      if (legL.current) {
        legL.current.rotation.x = surf(
          mixPose(poseL.thigh, 0.35, 0.85, ab, rb) - roll * LAND.rollTuck,
          SURF.thighLead,
        );
        legL.current.rotation.z = surf(
          mixPose(0, -0.08, -0.08, ab, rb),
          -SURF.thighZ,
        );
      }
      if (shinL.current)
        shinL.current.rotation.x = surf(
          mixPose(-poseL.knee, -0.28, -0.65, ab, rb) + roll * LAND.rollKnee,
          SURF.shinX,
        );
      if (footL.current)
        footL.current.rotation.x = surf(
          mixPose(poseL.ankle, 0.3, 0.45, ab, rb),
          SURF.footX,
        );
      if (legR.current) {
        legR.current.rotation.x = surf(
          mixPose(poseR.thigh, -0.3, -0.2, ab, rb) - roll * LAND.rollTuck,
          SURF.thighRear,
        );
        legR.current.rotation.z = surf(
          mixPose(0, 0.08, 0.08, ab, rb),
          SURF.thighZ,
        );
      }
      if (shinR.current)
        shinR.current.rotation.x = surf(
          mixPose(-poseR.knee, -0.22, -0.5, ab, rb) + roll * LAND.rollKnee,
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
        // channel as the joints). The A3 load crouch adds its hip
        // drop on top of the stride terms.
        const boardOn = a.slide > 0.18 || airborne;
        rootBob.current.position.y =
          surf(
            -(reachDrop + flexDrop) * (1 - 0.65 * runBlend) * (1 - ab) +
              breath * 0.006 * idleBlend +
              give * LAND.crouchY -
              a.load * TAKEOFF.crouchY,
            SURF.crouchY,
          ) + (boardOn ? SURF.boardY : 0);
        // Weight shifts over the stance foot, once per stride — faded
        // out with the slide (the carve bank replaces it).
        rootBob.current.position.x =
          0.024 * Math.cos(th) * moveBlend * (1 - ab) * surfFade;
        // A sprint leans into its stride; the surf leans into the fall
        // line — and banks into the carve (slideLean carries the
        // into-turn sign, the glide's bank convention). The landing
        // beat adds its weight-settle lean on top of the sprint term.
        rootBob.current.rotation.x = surf(
          0.14 * runBlend * moveBlend * (1 - ab) +
            give * LAND.leanX +
            a.load * TAKEOFF.leanX,
          SURF.leanX,
        );
        rootBob.current.rotation.z = playerTracking.slideLean * 0.34 * surfK;
        // A3 · the release stretch: the body extends off the ground
        // for a beat after takeoff (squash-and-stretch, the load's
        // answer) — a hop fires it too, so chains stay snappy. The
        // scale is written fresh every frame and eases back to 1.
        const stretchY = 1 + a.stretch * TAKEOFF.stretchY;
        const stretchXZ = 1 - a.stretch * TAKEOFF.squeeze;
        rootBob.current.scale.set(stretchXZ, stretchY, stretchXZ);
      }
      // Ride side-on, leading with one foot. The shoulders stay open,
      // looking down the run and twisting into the upcoming turn.
      if (pelvis.current)
        pelvis.current.rotation.y =
          0.1 * Math.sin(th) * moveBlend * (1 - ab) * surfFade + surfK * 0.78;
      if (chest.current) {
        chest.current.rotation.y =
          -0.16 * Math.sin(th) * moveBlend * (1 - ab) * surfFade +
          surfK * (0.34 - playerTracking.slideLean * 0.32);
        // The roll-through's trunk arc — the chest pitches over the
        // tucked knees while the pelvis keeps the stride. Written
        // outside the surf mix, so it carries the surf fade by hand.
        chest.current.rotation.x = roll * LAND.rollPitch * (1 - surfK);
      }
      if (torso.current) {
        const s = 1 + breath * 0.015 * idleBlend;
        torso.current.scale.set(s, 1, s);
      }
    } else {
      const k = 1 - Math.exp(-8 * dt);
      // Walk-cycle leftovers ease out: the trunk yaw, run lean and stance
      // weight shift have no meaning in the air.
      if (pelvis.current) pelvis.current.rotation.y *= 1 - k;
      if (chest.current) {
        chest.current.rotation.y *= 1 - k;
        // Defensive only, same as the rootBob axes below: the grounded
        // Pilot unmounts on the phase change, so the landing roll's
        // trunk arc cannot survive into an air pose — kept so the air
        // branch owns every axis the grounded branch ever writes.
        chest.current.rotation.x *= 1 - k;
      }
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
        // A4 · the flail damps toward terminal: the windmill is the
        // panic of a fresh drop; as the sink closes on the terminal
        // line the airflow stabilizes the body — a skydiver's fall,
        // not a puppet's windmill. Quadratic ease so the panic owns
        // the first second; `keep` is the residual tremble at full
        // stabilization. The oscillators are damped at the source,
        // so every limb (and the root bob) shares one read.
        const stab = THREE.MathUtils.clamp(
          -playerTracking.verticalSpeed / FLAIL.terminal,
          0,
          1,
        );
        const damp = 1 - (1 - FLAIL.keep) * stab * stab;
        const fx = Math.cos(a.t * 5.8) * damp;
        const fz = Math.sin(a.t * 6.5) * damp;
        const fl = Math.sin(a.t * 6.0) * damp;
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

    const ride = mode === "grounded" ? a.slide : 0;
    const hop = mode === "grounded" && playerTracking.airborne;
    if (rideBoard.current) {
      rideBoard.current.visible = ride > 0.18 || hop;
      rideBoard.current.scale.setScalar(1);
      const ny = Math.max(0.35, playerTracking.groundNy);
      const yaw = playerTracking.heading;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      const along =
        playerTracking.groundNx * fx + playerTracking.groundNz * fz;
      const side = playerTracking.groundNx * rx + playerTracking.groundNz * rz;
      rideBoard.current.rotation.x = hop ? 0 : Math.atan2(-along, ny);
      rideBoard.current.rotation.z = hop
        ? playerTracking.trickRoll
        : Math.atan2(side, ny);
    }
    if (handBoard.current) {
      handBoard.current.visible = mode === "grounded" && !hop && ride < 0.5;
    }
  });

  const body = (
    <group ref={rootBob}>
      <group ref={rideBoard} position={[0, -0.492, 0.05]} visible={false}>
        <RideBoard />
      </group>
      <group ref={chest}>
        <mesh
          ref={torso}
          position={[0, 0.19, 0.01]}
          geometry={sweatTorso}
          material={mats.sweat}
          castShadow
          receiveShadow
        />
        <mesh geometry={bodySweatTrim} material={mats.sweatDark} castShadow receiveShadow />
        <mesh geometry={bodyHood} material={mats.sweat} castShadow receiveShadow />
        <mesh geometry={bodyPants} material={mats.pants} castShadow receiveShadow />
        <mesh geometry={bodySkin} material={mats.skin} castShadow />
        <mesh geometry={skullGeo} material={mats.skull} castShadow />
        <mesh geometry={bodyCap} material={mats.cap} castShadow receiveShadow />

        <group ref={armL} position={[-0.2, 0.345, 0]}>
          <mesh geometry={armSleeve} material={mats.sweat} castShadow receiveShadow />
          <group ref={foreL} position={[0, -0.24, 0]}>
            <mesh geometry={armFore} material={mats.sweat} castShadow receiveShadow />
            <mesh geometry={armCuff} material={mats.sweatDark} castShadow />
            <mesh geometry={armHand} material={mats.skin} castShadow />
          </group>
          <group
            ref={handBoard}
            position={[-0.02, -0.42, 0.08]}
            rotation={[0.1, Math.PI + 0.15, 1.35]}
            scale={0.88}
            visible={false}
          >
            <RideBoard />
          </group>
        </group>
        <group ref={armR} position={[0.2, 0.345, 0]}>
          <mesh geometry={armSleeve} material={mats.sweat} castShadow receiveShadow />
          <group ref={foreR} position={[0, -0.24, 0]}>
            <mesh geometry={armFore} material={mats.sweat} castShadow receiveShadow />
            <mesh geometry={armCuff} material={mats.sweatDark} castShadow />
            <mesh geometry={armHand} material={mats.skin} castShadow />
          </group>
        </group>
      </group>

      <group ref={pelvis}>
        <group ref={legL} position={[-0.1, -0.02, 0]}>
          <mesh geometry={legTrouser} material={mats.pants} castShadow receiveShadow />
          <group ref={shinL} position={[0, -0.28, 0]}>
            <mesh geometry={legShin} material={mats.pants} castShadow receiveShadow />
            <group ref={footL} position={[0, -0.172, 0]}>
              <mesh geometry={legShoe} material={mats.boots} castShadow receiveShadow />
              <mesh geometry={legSole} material={mats.canvas} castShadow receiveShadow />
            </group>
          </group>
        </group>
        <group ref={legR} position={[0.1, -0.02, 0]}>
          <mesh geometry={legTrouser} material={mats.pants} castShadow receiveShadow />
          <group ref={shinR} position={[0, -0.28, 0]}>
            <mesh geometry={legShin} material={mats.pants} castShadow receiveShadow />
            <group ref={footR} position={[0, -0.172, 0]}>
              <mesh geometry={legShoe} material={mats.boots} castShadow receiveShadow />
              <mesh geometry={legSole} material={mats.canvas} castShadow receiveShadow />
            </group>
          </group>
        </group>
      </group>
    </group>
  );

  return mode === "grounded" ? body : <group ref={sway}>{body}</group>;
}
