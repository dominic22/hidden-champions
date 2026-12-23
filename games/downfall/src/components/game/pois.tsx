"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { ALL_TRAILS, cx, terrainHeight } from "@/lib/terrain";
import { SEA_LEVEL } from "./water";

// Iteration-2 High-Detail Windcrag Landmarks + Cliff Trail Rope Railings
// (`01-world.png`, `03-gliding.png`, `04-jumpsuit.png`, `05-freefall.png`,
// design rev 2 §4.3):
// 1 · Flag-Hung Chasm Suspension Bridge (carved bridgehead braziers, crisscross
//     rope safety trusses, bolted planks, wind-fluttering pennants) + Trail railings
// 2 · Cliffside Bastion Fortress (ashlar stone quoins, timber machicolations,
//     ribbed terracotta roofs, royal wall banners, 3-arch stone viaduct, spoked
//     winch cargo crane)
// 3 · Animated Cascading Multi-Tier Canyon Waterfalls (scrolling foam shader +
//     mossy boulders + frothy splash rings)
// 4 · East Cliff Trader Outpost (Tudor half-timbering, shutters, flowerboxes,
//     guild sign, amphorae, spice sacks, firewood stack & scalloped awning)
// 5 · Sailor's Tinker Cove Bustling Hamlet (2-story Ship-Mast Tavern with wheel
//     & balustrade, Waterfront Fisherman's Boathouse & Net Rack, Fish-Market
//     Stall, Festooned String-Lantern Piers, 17.5 m Stair-Climbed Beacon Tower
//     with flickering blaze, and 2 bobbing striped-sail skiffs)
// 6 · Canyon Stone Fly-Through Arch & Turning Riverside Waterwheel Mill with flume.

type Vec3 = [number, number, number];

const C = {
  stone: PALETTE.landmarks.bastionStone,
  stoneDark: "#7e7a99",
  stoneLight: "#c5c1d8",
  terracotta: PALETTE.landmarks.terracottaRoof,
  terracottaDark: "#b85c3b",
  pennantBlue: PALETTE.landmarks.pennantBlue,
  timber: PALETTE.landmarks.timber,
  timberDark: "#6e4125",
  lattice: PALETTE.landmarks.latticeOrange,
  plaster: PALETTE.landmarks.plaster,
  ember: PALETTE.landmarks.ember,
  flameBright: "#ffd98a",
  rust: PALETTE.character.featherRust,
  cream: PALETTE.character.canvas,
  teal: PALETTE.character.featherTeal,
  brass: PALETTE.character.brass,
  rope: PALETTE.character.rope,
  water: PALETTE.waterShallow,
  waterDeep: PALETTE.waterDeep,
  foam: "#eefbff",
  smoke: "#f2f7fc",
  iron: "#353947",
  moss: "#5ca344",
} as const;

const UP = new THREE.Vector3(0, 1, 0);

function part(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  hex: string,
  pos: Vec3,
  rot?: Vec3,
  scale?: Vec3,
): void {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  flat.deleteAttribute("uv");
  if (scale) flat.scale(scale[0], scale[1], scale[2]);
  if (rot) {
    if (rot[0]) flat.rotateX(rot[0]);
    if (rot[1]) flat.rotateY(rot[1]);
    if (rot[2]) flat.rotateZ(rot[2]);
  }
  flat.translate(pos[0], pos[1], pos[2]);
  flat.computeVertexNormals();
  const c = new THREE.Color(hex);
  const n = flat.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  bucket.push(flat);
}

function beam(
  bucket: THREE.BufferGeometry[],
  from: Vec3,
  to: Vec3,
  radius: number,
  hex: string,
  segs = 6,
): void {
  const dir = new THREE.Vector3(
    to[0] - from[0],
    to[1] - from[1],
    to[2] - from[2],
  );
  const len = dir.length();
  if (len < 0.001) return;
  const geo = new THREE.CylinderGeometry(radius, radius, len, segs);
  geo.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
  );
  part(bucket, geo, hex, [
    (from[0] + to[0]) * 0.5,
    (from[1] + to[1]) * 0.5,
    (from[2] + to[2]) * 0.5,
  ]);
}

function barrel(
  toon: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  scale = 1,
): void {
  part(
    toon,
    new THREE.CylinderGeometry(0.42 * scale, 0.42 * scale, 1.05 * scale, 9),
    C.timber,
    [x, y + 0.525 * scale, z],
  );
  part(
    toon,
    new THREE.CylinderGeometry(0.48 * scale, 0.48 * scale, 0.55 * scale, 9),
    C.timber,
    [x, y + 0.525 * scale, z],
  );
  for (const hy of [0.22, 0.83]) {
    part(
      toon,
      new THREE.CylinderGeometry(0.46 * scale, 0.46 * scale, 0.07 * scale, 9),
      C.iron,
      [x, y + hy * scale, z],
    );
  }
}

function crate(
  toon: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  size = 1.1,
  yaw = 0,
): void {
  part(
    toon,
    new THREE.BoxGeometry(size, size, size),
    C.cream,
    [x, y + size * 0.5, z],
    [0, yaw, 0],
  );
  for (const ry of [0.12, 0.88]) {
    part(
      toon,
      new THREE.BoxGeometry(size * 1.05, size * 0.13, size * 1.05),
      C.timberDark,
      [x, y + size * ry, z],
      [0, yaw, 0],
    );
  }
  part(
    toon,
    new THREE.BoxGeometry(size * 1.03, size * 0.1, size * 1.25),
    C.timber,
    [x, y + size * 0.5, z],
    [0.72, yaw, 0],
  );
}

function amphora(
  toon: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  hex: string = C.terracotta,
): void {
  part(toon, new THREE.SphereGeometry(0.32, 8, 7), hex, [x, y + 0.34, z], undefined, [1, 1.25, 1]);
  part(toon, new THREE.CylinderGeometry(0.14, 0.18, 0.28, 7), hex, [x, y + 0.72, z]);
  part(toon, new THREE.TorusGeometry(0.16, 0.035, 5, 8), C.brass, [x, y + 0.85, z], [Math.PI / 2, 0, 0]);
}

function lanternPost(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  armDir = 1,
): void {
  part(toon, new THREE.CylinderGeometry(0.09, 0.14, 3.25, 7), C.timberDark, [
    x,
    y + 1.62,
    z,
  ]);
  part(toon, new THREE.BoxGeometry(0.98, 0.09, 0.09), C.timberDark, [
    x + armDir * 0.4,
    y + 3.08,
    z,
  ]);
  beam(
    toon,
    [x, y + 2.55, z],
    [x + armDir * 0.55, y + 3.08, z],
    0.04,
    C.timber,
  );
  const lx = x + armDir * 0.78;
  part(toon, new THREE.ConeGeometry(0.25, 0.22, 7), C.brass, [
    lx,
    y + 2.88,
    z,
  ]);
  part(
    glow,
    new THREE.OctahedronGeometry(0.2, 1),
    C.ember,
    [lx, y + 2.64, z],
    undefined,
    [0.9, 1.28, 0.9],
  );
}

function lanternGarland(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  p0: Vec3,
  p1: Vec3,
  bulbs = 5,
): void {
  const segs = bulbs + 1;
  for (let i = 0; i < segs; i++) {
    const u0 = i / segs;
    const u1 = (i + 1) / segs;
    const sag0 = 0.75 * (1 - (2 * u0 - 1) ** 2);
    const sag1 = 0.75 * (1 - (2 * u1 - 1) ** 2);
    const a: Vec3 = [
      p0[0] + (p1[0] - p0[0]) * u0,
      p0[1] + (p1[1] - p0[1]) * u0 - sag0,
      p0[2] + (p1[2] - p0[2]) * u0,
    ];
    const b: Vec3 = [
      p0[0] + (p1[0] - p0[0]) * u1,
      p0[1] + (p1[1] - p0[1]) * u1 - sag1,
      p0[2] + (p1[2] - p0[2]) * u1,
    ];
    beam(toon, a, b, 0.025, C.rope);
    if (i > 0) {
      part(toon, new THREE.ConeGeometry(0.14, 0.12, 6), C.brass, [
        a[0],
        a[1] - 0.06,
        a[2],
      ]);
      part(glow, new THREE.OctahedronGeometry(0.13, 1), C.flameBright, [
        a[0],
        a[1] - 0.2,
        a[2],
      ], undefined, [0.9, 1.25, 0.9]);
    }
  }
}

function shutteredWindow(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  yaw: number,
  w = 1.25,
  h = 1.35,
  flowerBox = false,
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const local = (lx: number, ly: number, lz: number): Vec3 => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  part(glow, new THREE.BoxGeometry(w, h, 0.16), C.ember, local(0, 0, 0), [0, yaw, 0]);
  part(toon, new THREE.BoxGeometry(w + 0.16, 0.1, 0.22), C.timberDark, local(0, 0, 0.03), [0, yaw, 0]);
  part(toon, new THREE.BoxGeometry(0.1, h + 0.16, 0.22), C.timberDark, local(0, 0, 0.03), [0, yaw, 0]);
  part(toon, new THREE.BoxGeometry(w + 0.34, 0.14, 0.32), C.timberDark, local(0, -h * 0.5 - 0.06, 0.08), [0, yaw, 0]);
  for (const side of [-1, 1]) {
    part(
      toon,
      new THREE.BoxGeometry(w * 0.42, h, 0.08),
      C.teal,
      local(side * (w * 0.74), 0, 0.08),
      [0, yaw - side * 0.24, 0],
    );
  }
  if (flowerBox) {
    part(toon, new THREE.BoxGeometry(w * 0.95, 0.24, 0.34), C.timber, local(0, -h * 0.5 - 0.2, 0.18), [0, yaw, 0]);
    for (const fx of [-w * 0.3, 0, w * 0.3]) {
      part(toon, new THREE.IcosahedronGeometry(0.18, 0), C.moss, local(fx, -h * 0.5 - 0.02, 0.2), [0, yaw, 0]);
      part(toon, new THREE.OctahedronGeometry(0.1, 0), fx === 0 ? C.flameBright : C.rust, local(fx, -h * 0.5 + 0.12, 0.22), [0, yaw, 0]);
    }
  }
}

function bastionTower(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  flags: THREE.BufferGeometry[],
  x: number,
  baseY: number,
  z: number,
  radius: number,
  height: number,
  roofH: number,
): void {
  const sink = 14;
  part(
    toon,
    new THREE.CylinderGeometry(radius * 1.05, radius * 1.26, sink, 8),
    C.stoneDark,
    [x, baseY - sink * 0.5 + 0.5, z],
  );
  part(
    toon,
    new THREE.CylinderGeometry(radius * 0.96, radius * 1.04, height, 8),
    C.stone,
    [x, baseY + height * 0.5, z],
  );
  for (const frac of [0.34, 0.68]) {
    part(
      toon,
      new THREE.CylinderGeometry(radius * 1.04, radius * 1.04, 0.38, 8),
      C.stoneLight,
      [x, baseY + height * frac, z],
    );
  }

  // Protruding ashlar stone blocks textured around the tower shaft (`01-world.png`)
  for (let b = 0; b < 18; b++) {
    const ba = b * 2.15;
    const by = baseY + 1.4 + ((b * 1.9) % (height - 2.6));
    const br = radius * 1.0;
    part(
      toon,
      new THREE.BoxGeometry(0.88, 0.52, 0.28),
      b % 2 === 0 ? C.stoneLight : C.stoneDark,
      [x + Math.sin(ba) * br, by, z + Math.cos(ba) * br],
      [0, ba, 0],
    );
  }

  const topY = baseY + height;
  part(
    toon,
    new THREE.CylinderGeometry(radius * 1.14, radius * 0.98, 0.95, 8),
    C.stoneLight,
    [x, topY + 0.35, z],
  );
  for (let m = 0; m < 8; m++) {
    const a = (m / 8) * Math.PI * 2 + Math.PI / 8;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    part(
      toon,
      new THREE.BoxGeometry(0.28, 0.72, 0.45),
      C.timberDark,
      [x + sa * (radius * 1.02), topY - 0.18, z + ca * (radius * 1.02)],
      [0, a, 0],
    );
    part(
      toon,
      new THREE.BoxGeometry(radius * 0.54, 0.88, 0.46),
      C.stone,
      [x + sa * (radius * 1.06), topY + 1.14, z + ca * (radius * 1.06)],
      [0, a, 0],
    );
    part(
      toon,
      new THREE.BoxGeometry(radius * 0.58, 0.14, 0.52),
      C.stoneLight,
      [x + sa * (radius * 1.06), topY + 1.62, z + ca * (radius * 1.06)],
      [0, a, 0],
    );

    if (m % 2 === 0) {
      const wy = baseY + height * 0.76;
      part(
        glow,
        new THREE.BoxGeometry(0.52, 1.38, 0.2),
        C.ember,
        [x + sa * (radius * 0.98), wy, z + ca * (radius * 0.98)],
        [0, a, 0],
      );
      part(
        toon,
        new THREE.BoxGeometry(0.84, 0.22, 0.34),
        C.stoneLight,
        [x + sa * (radius * 1.0), wy + 0.74, z + ca * (radius * 1.0)],
        [0, a, 0],
      );
      part(
        toon,
        new THREE.BoxGeometry(0.88, 0.18, 0.36),
        C.stoneDark,
        [x + sa * (radius * 1.0), wy - 0.74, z + ca * (radius * 1.0)],
        [0, a, 0],
      );
    }
  }

  part(
    flags,
    new THREE.BoxGeometry(0.1, 3.2, 1.05),
    C.pennantBlue,
    [x + radius * 1.03, baseY + height * 0.52, z],
  );
  part(
    flags,
    new THREE.BoxGeometry(0.12, 0.24, 1.15),
    C.brass,
    [x + radius * 1.03, baseY + height * 0.52 + 1.62, z],
  );

  part(
    toon,
    new THREE.ConeGeometry(radius * 1.24, roofH * 0.62, 8),
    C.terracotta,
    [x, topY + 0.85 + roofH * 0.31, z],
  );
  part(
    toon,
    new THREE.ConeGeometry(radius * 0.84, roofH * 0.56, 8),
    C.terracotta,
    [x, topY + 0.85 + roofH * 0.72, z],
  );
  part(
    toon,
    new THREE.CylinderGeometry(radius * 1.22, radius * 1.28, 0.34, 8),
    C.terracottaDark,
    [x, topY + 0.96, z],
  );
  const apexY = topY + 0.85 + roofH;
  for (let r = 0; r < 8; r++) {
    const ra = (r / 8) * Math.PI * 2;
    beam(
      toon,
      [x + Math.sin(ra) * (radius * 1.22), topY + 0.96, z + Math.cos(ra) * (radius * 1.22)],
      [x, apexY, z],
      0.065,
      C.terracottaDark,
      5,
    );
  }
  part(toon, new THREE.CylinderGeometry(0.06, 0.085, 2.9, 6), C.brass, [
    x,
    apexY + 1.35,
    z,
  ]);
  part(toon, new THREE.SphereGeometry(0.17, 8, 6), C.brass, [
    x,
    apexY + 2.85,
    z,
  ]);
  part(
    flags,
    new THREE.ConeGeometry(0.56, 2.35, 4),
    C.pennantBlue,
    [x + 1.18, apexY + 2.28, z],
    [0, 0, -Math.PI / 2],
    [1, 1, 0.14],
  );
}

function buildWaterfall(
  toon: THREE.BufferGeometry[],
  falls: THREE.BufferGeometry[],
  sheer: THREE.BufferGeometry[],
  topX: number,
  topY: number,
  botX: number,
  z: number,
  width: number,
): void {
  const midX = (topX + botX) * 0.52;
  const midY = (topY + SEA_LEVEL) * 0.54;

  for (const side of [-1, 1]) {
    part(
      toon,
      new THREE.DodecahedronGeometry(width * 0.44, 0),
      C.stoneDark,
      [topX, topY - 0.55, z + side * width * 0.64],
      [0.2, side * 0.5, 0],
      [1.25, 0.85, 1.15],
    );
    part(
      toon,
      new THREE.IcosahedronGeometry(width * 0.3, 0),
      C.moss,
      [topX, topY + 0.15, z + side * width * 0.66],
      undefined,
      [1.2, 0.45, 1.1],
    );
    part(
      toon,
      new THREE.DodecahedronGeometry(width * 0.5, 0),
      C.stoneDark,
      [midX, midY - 0.45, z + side * width * 0.7],
      [0.3, -side * 0.4, 0],
      [1.3, 0.88, 1.18],
    );
  }

  const segments: Array<[Vec3, Vec3, number]> = [
    [[topX, topY, z], [midX, midY, z], width],
    [[midX, midY + 1.2, z], [botX, SEA_LEVEL - 0.3, z], width * 1.2],
  ];

  for (const [p0, p1, w] of segments) {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    const tilt = Math.atan2(dx, -dy);
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;
    const outSign = Math.sign(dx || 1);

    part(
      falls,
      new THREE.BoxGeometry(0.95, len, w, 1, 12, 4),
      C.water,
      [mx, my, z],
      [0, 0, tilt],
    );
    for (const zOff of [-0.32, 0, 0.32]) {
      part(
        falls,
        new THREE.BoxGeometry(1.14, len * 0.98, w * 0.22, 1, 12, 2),
        C.foam,
        [mx + outSign * 0.14, my, z + w * zOff],
        [0, 0, tilt],
      );
    }
  }

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    part(
      sheer,
      new THREE.IcosahedronGeometry(width * 0.38, 1),
      C.foam,
      [midX + Math.cos(a) * 1.3, midY + 0.65, z + Math.sin(a) * (width * 0.48)],
    );
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rad = width * 0.62 + (i % 3) * 0.95;
    part(
      sheer,
      new THREE.IcosahedronGeometry(1.4 - (i % 3) * 0.22, 1),
      C.foam,
      [
        botX + Math.cos(a) * rad,
        SEA_LEVEL + 0.32 + (i % 2) * 0.26,
        z + Math.sin(a) * (rad * 0.88),
      ],
      undefined,
      [1.35, 0.62, 1.35],
    );
  }
}

function buildSkiffGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  part(
    parts,
    new THREE.CylinderGeometry(1.08, 0.65, 5.0, 8),
    C.timberDark,
    [0, 0.32, 0],
    [Math.PI / 2, 0, 0],
    [1.0, 1.0, 0.54],
  );
  part(
    parts,
    new THREE.ConeGeometry(0.88, 1.7, 6),
    C.timber,
    [0, 0.56, 2.95],
    [Math.PI / 2 - 0.22, 0, 0],
    [0.95, 1, 0.62],
  );
  part(parts, new THREE.BoxGeometry(1.5, 0.12, 0.45), C.timber, [0, 0.58, 0.5]);
  part(parts, new THREE.BoxGeometry(1.38, 0.12, 0.45), C.timber, [0, 0.58, -0.95]);
  beam(parts, [-0.62, 0.66, -1.5], [-0.62, 0.66, 1.4], 0.04, C.cream);
  beam(parts, [0.62, 0.66, -1.5], [0.62, 0.66, 1.4], 0.04, C.cream);
  part(parts, new THREE.TorusGeometry(0.24, 0.055, 6, 10), C.rope, [0, 0.62, 1.65], [Math.PI / 2, 0, 0]);

  part(parts, new THREE.CylinderGeometry(0.075, 0.105, 5.5, 8), C.timberDark, [
    0,
    2.95,
    0.35,
  ]);
  beam(parts, [0, 1.45, 0.35], [0, 1.65, -2.25], 0.058, C.timber);
  beam(parts, [0, 5.15, 0.35], [0, 4.0, -1.85], 0.052, C.timber);
  beam(parts, [0, 5.25, 0.35], [0, 0.72, 2.75], 0.025, C.rope);
  for (let s = 0; s < 6; s++) {
    const y0 = 1.65 + s * 0.52;
    const w = 2.25 - s * 0.2;
    part(
      parts,
      new THREE.BoxGeometry(0.085, 0.5, w),
      s % 2 === 0 ? C.rust : C.cream,
      [0.14 * Math.sin(((s + 1) / 6) * Math.PI), y0 + 0.25, 0.32 - w * 0.48],
    );
  }
  part(
    parts,
    new THREE.ConeGeometry(0.2, 0.98, 4),
    C.pennantBlue,
    [0, 5.68, -0.14],
    [-Math.PI / 2, 0, 0],
    [0.3, 1, 1],
  );

  const out = mergeGeometries(parts);
  if (!out) throw new Error("skiff merge failed");
  return out;
}

function buildWaterwheelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const R = 3.5;
  for (const side of [-0.54, 0.54]) {
    part(
      parts,
      new THREE.TorusGeometry(R, 0.16, 7, 22),
      C.timberDark,
      [side, 0, 0],
      [0, Math.PI / 2, 0],
    );
    part(
      parts,
      new THREE.TorusGeometry(R * 0.62, 0.11, 6, 18),
      C.timber,
      [side, 0, 0],
      [0, Math.PI / 2, 0],
    );
  }
  part(
    parts,
    new THREE.CylinderGeometry(0.34, 0.34, 1.65, 10),
    C.timberDark,
    [0, 0, 0],
    [0, 0, Math.PI / 2],
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const cy = Math.cos(a);
    const cz = Math.sin(a);
    for (const side of [-0.52, 0.52]) {
      beam(parts, [side, 0, 0], [side, cy * R, cz * R], 0.075, C.timber);
    }
    part(
      parts,
      new THREE.BoxGeometry(1.22, 0.58, 0.12),
      i % 2 === 0 ? C.timber : C.timberDark,
      [0, cy * (R + 0.18), cz * (R + 0.18)],
      [-a, 0, 0],
    );
  }
  const out = mergeGeometries(parts);
  if (!out) throw new Error("waterwheel merge failed");
  return out;
}

interface ColliderSpec {
  pos: Vec3;
  half: Vec3;
}

function buildAllLandmarks(): {
  toon: THREE.BufferGeometry;
  flags: THREE.BufferGeometry;
  falls: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  sheer: THREE.BufferGeometry;
  skiff: THREE.BufferGeometry;
  wheel: THREE.BufferGeometry;
  colliders: ColliderSpec[];
  archX: number;
  archY: number;
  beaconFlamePos: Vec3;
} {
  const toon: THREE.BufferGeometry[] = [];
  const flags: THREE.BufferGeometry[] = [];
  const falls: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const sheer: THREE.BufferGeometry[] = [];
  const colliders: ColliderSpec[] = [];

  // =========================================================================
  // 1 · THE CHASM SUSPENSION BRIDGE (z = 88, x = -56..+56, deck y = 94 m)
  // =========================================================================
  const bridgeZ = 88;
  const bridgeY = 94;
  const bridgeHalfSpan = 56;

  for (const side of [-1, 1] as const) {
    const px = side * bridgeHalfSpan;
    const groundY = terrainHeight(px, bridgeZ);
    const abutTop = bridgeY;
    const abutBot = Math.min(groundY - 8, bridgeY - 12);
    const abutH = abutTop - abutBot;

    part(
      toon,
      new THREE.BoxGeometry(5.8, abutH, 6.4),
      C.stoneDark,
      [px + side * 1.4, abutBot + abutH * 0.5, bridgeZ],
    );
    part(
      toon,
      new THREE.BoxGeometry(6.4, 1.15, 7.0),
      C.stoneLight,
      [px + side * 1.4, bridgeY - 0.45, bridgeZ],
    );
    for (const zOff of [-2.6, 2.6]) {
      part(toon, new THREE.BoxGeometry(1.1, 2.4, 1.1), C.stone, [
        px + side * 3.6,
        bridgeY + 1.2,
        bridgeZ + zOff,
      ]);
      part(toon, new THREE.CylinderGeometry(0.52, 0.28, 0.4, 8), C.iron, [
        px + side * 3.6,
        bridgeY + 2.55,
        bridgeZ + zOff,
      ]);
      part(glow, new THREE.OctahedronGeometry(0.34, 1), C.ember, [
        px + side * 3.6,
        bridgeY + 2.85,
        bridgeZ + zOff,
      ], undefined, [1, 1.35, 1]);
    }
    colliders.push({
      pos: [px + side * 1.4, abutBot + abutH * 0.5, bridgeZ],
      half: [2.9, abutH * 0.5, 3.2],
    });

    for (const zOff of [-1.85, 1.85]) {
      beam(
        toon,
        [px - side * 0.6, bridgeY - 0.3, bridgeZ + zOff * 1.18],
        [px + side * 0.5, bridgeY + 11.5, bridgeZ + zOff * 0.82],
        0.26,
        C.timberDark,
        7,
      );
      beam(
        toon,
        [px + side * 2.4, bridgeY - 0.3, bridgeZ + zOff * 1.18],
        [px + side * 0.5, bridgeY + 11.5, bridgeZ + zOff * 0.82],
        0.24,
        C.timberDark,
        7,
      );
    }
    beam(
      toon,
      [px + side * 0.5, bridgeY + 11.2, bridgeZ - 1.9],
      [px + side * 0.5, bridgeY + 11.2, bridgeZ + 1.9],
      0.24,
      C.timber,
    );
    beam(
      toon,
      [px + side * 0.8, bridgeY + 6.2, bridgeZ - 2.0],
      [px + side * 0.8, bridgeY + 6.2, bridgeZ + 2.0],
      0.18,
      C.timber,
    );
    beam(
      toon,
      [px + side * 0.8, bridgeY + 6.2, bridgeZ - 1.9],
      [px + side * 0.5, bridgeY + 11.2, bridgeZ + 1.9],
      0.1,
      C.timberDark,
    );
    beam(
      toon,
      [px + side * 0.8, bridgeY + 6.2, bridgeZ + 1.9],
      [px + side * 0.5, bridgeY + 11.2, bridgeZ - 1.9],
      0.1,
      C.timberDark,
    );
    for (const zOff of [-1.55, 1.55]) {
      beam(
        toon,
        [px + side * 0.5, bridgeY + 11.1, bridgeZ + zOff],
        [px + side * 9.5, Math.max(groundY, bridgeY - 6), bridgeZ + zOff],
        0.1,
        C.rope,
      );
    }
  }

  const deckYAt = (u: number) => bridgeY - 4.6 * (1 - u * u);
  const handrailY = (u: number) => deckYAt(u) + 1.18;
  const mainCableY = (u: number) => 91.7 + 13.4 * u * u;

  const plankCount = 38;
  const pennantPalette = [C.rust, C.pennantBlue, C.brass, C.cream];

  for (let i = 0; i < plankCount; i++) {
    const u0 = -1 + (2 * i) / plankCount;
    const u1 = -1 + (2 * (i + 1)) / plankCount;
    const um = (u0 + u1) * 0.5;
    const x0 = u0 * bridgeHalfSpan;
    const x1 = u1 * bridgeHalfSpan;
    const xm = um * bridgeHalfSpan;
    const ym = deckYAt(um);

    part(
      toon,
      new THREE.BoxGeometry(2.55, 0.22, 3.65),
      i % 3 === 0 ? C.timberDark : C.timber,
      [xm, ym, bridgeZ],
      [0, (i % 2 === 0 ? 1 : -1) * 0.012, 0],
    );
    for (const zEnd of [-1.62, 1.62]) {
      part(toon, new THREE.BoxGeometry(2.58, 0.25, 0.14), C.iron, [
        xm,
        ym + 0.01,
        bridgeZ + zEnd,
      ]);
    }
    colliders.push({
      pos: [xm, ym, bridgeZ],
      half: [1.55, 0.22, 1.82],
    });

    for (const zSide of [-1.58, 1.58]) {
      beam(
        toon,
        [x0, mainCableY(u0), bridgeZ + zSide],
        [x1, mainCableY(u1), bridgeZ + zSide],
        0.115,
        C.rope,
      );
      beam(
        toon,
        [x0, handrailY(u0), bridgeZ + zSide],
        [x1, handrailY(u1), bridgeZ + zSide],
        0.055,
        C.rope,
      );
      beam(
        toon,
        [x0, deckYAt(u0) + 0.08, bridgeZ + zSide],
        [x1, deckYAt(u1) + 0.08, bridgeZ + zSide],
        0.065,
        C.rope,
      );
      beam(
        toon,
        [x0, deckYAt(u0) + 0.1, bridgeZ + zSide],
        [x1, handrailY(u1), bridgeZ + zSide],
        0.024,
        C.rope,
      );

      if (i % 2 === 1) {
        beam(
          toon,
          [xm, ym + 0.1, bridgeZ + zSide],
          [xm, mainCableY(um), bridgeZ + zSide],
          0.036,
          C.rope,
        );
        const pCol =
          pennantPalette[(i + (zSide > 0 ? 1 : 0)) % pennantPalette.length];
        part(
          flags,
          new THREE.ConeGeometry(0.48, 1.35, 3),
          pCol,
          [xm, ym - 0.72, bridgeZ + zSide],
          [Math.PI, 0, 0],
          [1, 1, 0.12],
        );
      }
    }
  }

  // East & West Cliff Switchback Trail Post-and-Rope Railings + Milepost Lanterns
  for (const spline of ALL_TRAILS) {
    let postIdx = 0;
    let prevPost: Vec3 | null = null;
    for (let s = 0; s < spline.length - 1; s++) {
      const [ax, az] = spline[s];
      const [bx, bz] = spline[s + 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.floor(segLen / 4.8));
      for (let k = 0; k <= steps; k++) {
        if (s > 0 && k === 0) continue;
        const u = k / steps;
        const tx = ax + (bx - ax) * u;
        const tz = az + (bz - az) * u;
        const canyonSign = Math.sign(cx(tz) - tx) || 1;
        const rx = tx + canyonSign * 2.15;
        const rz = tz;
        const ry = terrainHeight(rx, rz);
        const dh = Math.abs(
          terrainHeight(rx + 1, rz) - terrainHeight(rx - 1, rz),
        );
        if (ry < 3.6 || dh > 1.4) {
          prevPost = null;
          continue;
        }
        part(
          toon,
          new THREE.CylinderGeometry(0.11, 0.145, 1.38, 6),
          C.timberDark,
          [rx, ry + 0.56, rz],
        );
        part(toon, new THREE.ConeGeometry(0.14, 0.18, 6), C.brass, [
          rx,
          ry + 1.32,
          rz,
        ]);
        const topPt: Vec3 = [rx, ry + 1.12, rz];
        if (
          prevPost &&
          Math.hypot(topPt[0] - prevPost[0], topPt[2] - prevPost[2]) < 8.5
        ) {
          beam(toon, prevPost, topPt, 0.044, C.rope);
          beam(
            toon,
            [prevPost[0], prevPost[1] - 0.45, prevPost[2]],
            [topPt[0], topPt[1] - 0.45, topPt[2]],
            0.032,
            C.rope,
          );
        }
        if (postIdx % 6 === 2) {
          lanternPost(toon, glow, rx - canyonSign * 0.4, ry, rz, canyonSign);
        }
        prevPost = topPt;
        postIdx++;
      }
    }
  }

  // =========================================================================
  // 2 · CLIFFSIDE BASTION FORTRESS, 3-ARCH VIADUCT & CARGO CRANE (-86, h, 128)
  // =========================================================================
  const bx = -86;
  const bz = 128;
  const bGround = terrainHeight(bx, bz);

  part(toon, new THREE.BoxGeometry(22.5, 16, 26.5), C.stoneDark, [
    bx,
    bGround - 7.6,
    bz,
  ]);
  part(toon, new THREE.BoxGeometry(23.2, 0.95, 27.2), C.stoneLight, [
    bx,
    bGround + 0.46,
    bz,
  ]);
  colliders.push({ pos: [bx, bGround - 3, bz], half: [11.2, 3.9, 13.2] });

  bastionTower(toon, glow, flags, bx - 4.5, bGround + 0.8, bz - 0.5, 4.5, 20.0, 7.8);
  bastionTower(toon, glow, flags, bx + 2.5, bGround + 0.8, bz - 9.5, 3.5, 14.8, 6.0);
  bastionTower(toon, glow, flags, bx + 2.0, bGround + 0.8, bz + 9.2, 3.3, 13.5, 5.6);
  colliders.push(
    { pos: [bx - 4.5, bGround + 10, bz - 0.5], half: [4.3, 10, 4.3] },
    { pos: [bx + 2.5, bGround + 8, bz - 9.5], half: [3.3, 8, 3.3] },
    { pos: [bx + 2.0, bGround + 7.5, bz + 9.2], half: [3.1, 7.5, 3.1] },
  );

  part(toon, new THREE.BoxGeometry(2.4, 8.6, 18.8), C.stone, [
    bx + 2.2,
    bGround + 5.0,
    bz,
  ]);
  for (let cm = -7.5; cm <= 7.5; cm += 2.5) {
    part(toon, new THREE.BoxGeometry(0.65, 0.9, 1.35), C.stoneLight, [
      bx + 3.15,
      bGround + 9.7,
      bz + cm,
    ]);
  }
  part(glow, new THREE.BoxGeometry(0.65, 4.4, 3.0), C.ember, [
    bx + 3.2,
    bGround + 2.9,
    bz,
  ]);
  for (const tzOff of [-2.4, 2.4]) {
    part(toon, new THREE.CylinderGeometry(0.12, 0.06, 0.85, 6), C.iron, [
      bx + 3.55,
      bGround + 4.4,
      bz + tzOff,
    ], [0, 0, -0.35]);
    part(glow, new THREE.OctahedronGeometry(0.26, 1), C.flameBright, [
      bx + 3.72,
      bGround + 4.92,
      bz + tzOff,
    ], undefined, [0.9, 1.4, 0.9]);
  }

  const gateX = -68;
  const gateGround = Math.min(bGround - 2, terrainHeight(gateX, bz));
  const viaMidX = (bx + 2.2 + gateX) * 0.5;
  part(toon, new THREE.BoxGeometry(15.6, 1.4, 4.8), C.stoneLight, [
    viaMidX,
    bGround + 3.9,
    bz,
  ]);
  for (const zSide of [-2.15, 2.15]) {
    for (let vx = -82; vx <= -71; vx += 2.2) {
      part(toon, new THREE.BoxGeometry(1.3, 0.85, 0.45), C.stone, [
        vx,
        bGround + 5.0,
        bz + zSide,
      ]);
    }
  }
  for (const pierX of [-80.5, -75.0, -69.8]) {
    part(toon, new THREE.BoxGeometry(1.9, 14.5, 4.5), C.stoneDark, [
      pierX,
      bGround - 4.0,
      bz,
    ]);
  }
  bastionTower(
    toon,
    glow,
    flags,
    gateX,
    gateGround + 2,
    bz,
    3.2,
    Math.max(11.5, bGround - gateGround + 8.2),
    5.2,
  );

  const craneY = bGround + 6.4;
  beam(toon, [gateX + 1.4, craneY, bz - 1.35], [gateX + 10.6, craneY + 4.0, bz], 0.23, C.timberDark);
  beam(toon, [gateX + 1.4, craneY, bz + 1.35], [gateX + 10.6, craneY + 4.0, bz], 0.23, C.timberDark);
  beam(toon, [gateX + 2.0, craneY - 3.3, bz], [gateX + 8.6, craneY + 3.0, bz], 0.2, C.timber);
  part(toon, new THREE.CylinderGeometry(0.45, 0.45, 1.8, 8), C.timber, [
    gateX + 2.2,
    craneY + 0.5,
    bz,
  ], [Math.PI / 2, 0, 0]);
  part(toon, new THREE.TorusGeometry(0.6, 0.11, 6, 14), C.iron, [
    gateX + 10.4,
    craneY + 3.45,
    bz,
  ]);
  beam(
    toon,
    [gateX + 10.4, craneY + 3.45, bz],
    [gateX + 10.4, craneY - 5.4, bz],
    0.058,
    C.rope,
  );
  crate(toon, gateX + 10.4, craneY - 7.1, bz, 1.72, 0.38);

  // =========================================================================
  // 3 · ANIMATED CASCADING CANYON WATERFALLS (West z=62 + East z=70)
  // =========================================================================
  const westLipX = -64;
  const westTopY = Math.max(72, terrainHeight(westLipX - 6, 62));
  buildWaterfall(toon, falls, sheer, westLipX, westTopY, cx(62) - 34, 62, 7.4);

  const eastLipX = 56;
  const eastTopY = Math.max(58, terrainHeight(eastLipX + 8, 70));
  buildWaterfall(toon, falls, sheer, eastLipX, eastTopY, cx(70) + 22, 70, 5.0);

  // =========================================================================
  // 4 · EAST CLIFF TRADER OUTPOST (88, terrainHeight, 114)
  // =========================================================================
  const ox = 88;
  const oz = 114;
  const oy = terrainHeight(ox, oz);

  part(toon, new THREE.BoxGeometry(14.2, 10.5, 13.2), C.stoneDark, [
    ox,
    oy - 4.9,
    oz,
  ]);
  part(toon, new THREE.BoxGeometry(14.6, 0.6, 13.6), C.stoneLight, [
    ox,
    oy + 0.25,
    oz,
  ]);
  part(toon, new THREE.BoxGeometry(8.8, 5.4, 7.6), C.plaster, [
    ox + 1.2,
    oy + 2.95,
    oz,
  ]);
  colliders.push({ pos: [ox + 1.2, oy + 2.95, oz], half: [4.4, 2.9, 3.8] });

  for (const sx of [-4.42, 0, 4.42]) {
    for (const sz of [-3.82, 3.82]) {
      part(toon, new THREE.BoxGeometry(0.3, 5.5, 0.3), C.timberDark, [
        ox + 1.2 + sx,
        oy + 2.95,
        oz + sz,
      ]);
    }
  }
  part(toon, new THREE.BoxGeometry(9.0, 0.28, 7.8), C.timberDark, [
    ox + 1.2,
    oy + 2.95,
    oz,
  ]);
  part(toon, new THREE.BoxGeometry(9.0, 0.28, 7.8), C.timberDark, [
    ox + 1.2,
    oy + 5.55,
    oz,
  ]);
  shutteredWindow(toon, glow, ox - 3.22, oy + 3.85, oz - 1.75, -Math.PI / 2, 1.25, 1.3, true);
  shutteredWindow(toon, glow, ox - 3.22, oy + 3.85, oz + 1.75, -Math.PI / 2, 1.25, 1.3, true);
  shutteredWindow(toon, glow, ox + 1.2, oy + 3.85, oz + 3.82, 0, 1.35, 1.3, true);

  part(
    toon,
    new THREE.ConeGeometry(7.0, 4.0, 4),
    C.terracotta,
    [ox + 1.2, oy + 7.55, oz],
    [0, Math.PI / 4, 0],
  );
  part(toon, new THREE.BoxGeometry(9.6, 0.26, 0.32), C.timberDark, [
    ox + 1.2,
    oy + 9.48,
    oz,
  ]);
  part(toon, new THREE.BoxGeometry(1.18, 4.0, 1.18), C.stone, [
    ox + 3.4,
    oy + 7.9,
    oz - 2.1,
  ]);
  for (let sm = 0; sm < 4; sm++) {
    part(
      sheer,
      new THREE.IcosahedronGeometry(0.5 + sm * 0.22, 0),
      C.smoke,
      [ox + 3.4 - sm * 0.38, oy + 10.3 + sm * 1.12, oz - 2.1],
    );
  }

  beam(toon, [ox - 3.2, oy + 4.9, oz], [ox - 4.8, oy + 4.9, oz], 0.06, C.iron);
  part(flags, new THREE.BoxGeometry(0.95, 0.72, 0.08), C.brass, [
    ox - 4.35,
    oy + 4.38,
    oz,
  ]);

  const awningX = ox - 5.0;
  for (let st = 0; st < 8; st++) {
    const sz = oz - 3.15 + st * 0.9;
    const col = st % 2 === 0 ? C.rust : C.cream;
    part(
      toon,
      new THREE.BoxGeometry(3.9, 0.15, 0.92),
      col,
      [awningX, oy + 3.25, sz],
      [0, 0, 0.26],
    );
    part(
      flags,
      new THREE.BoxGeometry(0.1, 0.38, 0.88),
      col,
      [awningX - 1.88, oy + 2.62, sz],
    );
  }
  for (const sz of [oz - 3.35, oz + 3.35]) {
    part(toon, new THREE.CylinderGeometry(0.11, 0.13, 2.9, 6), C.timberDark, [
      awningX - 1.72,
      oy + 1.45,
      sz,
    ]);
  }
  part(toon, new THREE.BoxGeometry(1.15, 1.05, 4.6), C.timber, [
    awningX - 0.65,
    oy + 0.55,
    oz,
  ]);
  amphora(toon, awningX - 0.65, oy + 1.08, oz - 1.3, C.terracotta);
  amphora(toon, awningX - 0.55, oy + 1.08, oz - 0.6, C.teal);
  barrel(toon, awningX - 2.0, oy + 0.05, oz - 2.5, 0.95);
  barrel(toon, awningX - 1.55, oy + 0.05, oz - 1.5, 0.85);
  crate(toon, awningX - 1.8, oy + 0.05, oz + 2.35, 1.05, 0.3);
  crate(toon, awningX - 1.65, oy + 1.1, oz + 2.4, 0.8, -0.2);
  for (let lw = 0; lw < 6; lw++) {
    part(
      toon,
      new THREE.CylinderGeometry(0.16, 0.16, 1.3, 6),
      C.timberDark,
      [ox + 0.2 + (lw % 3) * 0.34, oy + 0.22 + Math.floor(lw / 3) * 0.28, oz + 4.15],
      [0, 0, Math.PI / 2],
    );
  }
  lanternPost(toon, glow, awningX - 2.7, oy + 0.05, oz + 3.9, -1);

  // =========================================================================
  // 5 · SAILOR'S TINKER COVE BUSTLING HAMLET (Tavern, Boathouse, Beacon, Piers)
  // =========================================================================
  const tx = 46;
  const tz = 205;
  const ty = Math.max(SEA_LEVEL + 0.85, terrainHeight(tx, tz));

  part(toon, new THREE.BoxGeometry(14.8, 6.2, 12.8), C.timberDark, [
    tx,
    ty - 2.8,
    tz,
  ]);
  part(toon, new THREE.BoxGeometry(15.6, 0.36, 13.6), C.timber, [
    tx,
    ty + 0.18,
    tz,
  ]);
  for (let rx = -7.4; rx <= 7.4; rx += 1.85) {
    for (const rz of [-6.5, 6.5]) {
      part(toon, new THREE.CylinderGeometry(0.08, 0.09, 1.05, 6), C.timberDark, [
        tx + rx,
        ty + 0.85,
        tz + rz,
      ]);
    }
  }
  part(toon, new THREE.BoxGeometry(15.2, 0.1, 0.12), C.timberDark, [tx, ty + 1.35, tz + 6.5]);
  part(toon, new THREE.BoxGeometry(15.2, 0.1, 0.12), C.timberDark, [tx, ty + 1.35, tz - 6.5]);

  part(toon, new THREE.BoxGeometry(10.8, 4.5, 8.8), C.plaster, [
    tx,
    ty + 2.6,
    tz,
  ]);
  part(
    toon,
    new THREE.BoxGeometry(9.0, 3.7, 7.4),
    C.plaster,
    [tx + 0.4, ty + 6.5, tz - 0.3],
    [0, 0.04, 0.02],
  );
  colliders.push({ pos: [tx, ty + 4.3, tz], half: [5.5, 4.3, 4.5] });

  part(toon, new THREE.BoxGeometry(11.1, 0.34, 9.1), C.timberDark, [
    tx,
    ty + 4.8,
    tz,
  ]);
  for (const sx of [-5.4, 0, 5.4]) {
    for (const sz of [-4.4, 4.4]) {
      part(toon, new THREE.BoxGeometry(0.3, 4.6, 0.3), C.timberDark, [
        tx + sx,
        ty + 2.6,
        tz + sz,
      ]);
    }
  }
  for (const wx of [-3.3, 3.3]) {
    shutteredWindow(toon, glow, tx + wx, ty + 2.75, tz + 4.44, 0, 1.35, 1.4, true);
    shutteredWindow(toon, glow, tx + wx, ty + 2.75, tz - 4.44, Math.PI, 1.35, 1.4, false);
  }
  shutteredWindow(toon, glow, tx - 1.6, ty + 6.55, tz + 3.45, 0, 1.4, 1.25, false);
  shutteredWindow(toon, glow, tx + 2.3, ty + 6.55, tz + 3.45, 0, 1.4, 1.25, false);
  part(glow, new THREE.BoxGeometry(1.75, 2.5, 0.25), C.ember, [tx, ty + 1.6, tz + 4.42]);
  part(toon, new THREE.TorusGeometry(0.58, 0.14, 7, 14), C.rust, [tx, ty + 3.85, tz + 4.52]);
  part(toon, new THREE.TorusGeometry(0.72, 0.09, 6, 14), C.brass, [tx + 0.4, ty + 6.6, tz - 4.05]);

  part(toon, new THREE.CylinderGeometry(0.22, 0.36, 16.0, 8), C.timberDark, [
    tx + 0.4,
    ty + 8.7,
    tz - 0.3,
  ]);
  part(toon, new THREE.CylinderGeometry(0.95, 0.72, 1.05, 9), C.timber, [
    tx + 0.4,
    ty + 13.8,
    tz - 0.3,
  ]);
  beam(
    toon,
    [tx, ty + 7.6, tz + 3.2],
    [tx - 4.4, ty + 9.8, tz + 8.8],
    0.19,
    C.timberDark,
  );
  for (let s = 0; s < 10; s++) {
    const sx = tx - 5.4 + s * 1.2;
    const sag = 0.92 * Math.cos(((s - 4.5) / 5) * Math.PI * 0.5);
    part(
      toon,
      new THREE.BoxGeometry(1.26, 0.22, 9.8),
      s % 2 === 0 ? C.rust : C.cream,
      [sx, ty + 8.5 + sag, tz - 0.3],
      [0, 0, (4.5 - s) * 0.058],
    );
  }
  part(
    flags,
    new THREE.ConeGeometry(0.48, 2.4, 4),
    C.rust,
    [tx + 1.6, ty + 16.2, tz - 0.3],
    [0, 0, -Math.PI / 2],
    [1, 1, 0.15],
  );
  beam(toon, [tx + 0.4, ty + 15.5, tz - 0.3], [tx - 5.6, ty + 8.6, tz + 4.4], 0.052, C.rope);
  beam(toon, [tx + 0.4, ty + 15.5, tz - 0.3], [tx + 6.3, ty + 8.6, tz - 4.8], 0.052, C.rope);

  // Waterfront Fisherman's Boathouse, Drying Net Rack & Fish-Market Stall (34, ..., 200)
  const fhx = 34;
  const fhz = 200;
  const fhy = Math.max(SEA_LEVEL + 0.9, terrainHeight(fhx, fhz));
  part(toon, new THREE.BoxGeometry(7.2, 4.8, 6.4), C.timberDark, [
    fhx,
    fhy - 2.2,
    fhz,
  ]);
  part(toon, new THREE.BoxGeometry(6.6, 3.8, 5.8), C.plaster, [
    fhx,
    fhy + 2.0,
    fhz,
  ]);
  part(
    toon,
    new THREE.ConeGeometry(5.4, 2.9, 4),
    C.timber,
    [fhx, fhy + 5.2, fhz],
    [0, Math.PI / 4, 0],
  );
  shutteredWindow(toon, glow, fhx, fhy + 2.1, fhz + 2.92, 0, 1.2, 1.15, true);
  colliders.push({ pos: [fhx, fhy + 2.0, fhz], half: [3.3, 2.1, 2.9] });

  beam(toon, [fhx - 4.8, fhy, fhz + 1.2], [fhx - 4.8, fhy + 2.7, fhz + 1.2], 0.09, C.timberDark);
  beam(toon, [fhx - 4.8, fhy, fhz + 4.4], [fhx - 4.8, fhy + 2.7, fhz + 4.4], 0.09, C.timberDark);
  beam(toon, [fhx - 4.8, fhy + 2.6, fhz + 1.0], [fhx - 4.8, fhy + 2.6, fhz + 4.6], 0.07, C.timber);
  part(flags, new THREE.BoxGeometry(0.06, 1.75, 3.1), C.rope, [
    fhx - 4.8,
    fhy + 1.65,
    fhz + 2.8,
  ]);
  for (let ms = 0; ms < 5; ms++) {
    part(
      toon,
      new THREE.BoxGeometry(0.72, 0.12, 2.8),
      ms % 2 === 0 ? C.teal : C.cream,
      [38.5 + ms * 0.7, fhy + 2.45, 202.2],
      [0.18, 0, 0],
    );
  }
  for (const mxOff of [38.3, 41.5]) {
    for (const mzOff of [201.0, 203.4]) {
      beam(toon, [mxOff, fhy - 0.4, mzOff], [mxOff, fhy + 2.4, mzOff], 0.07, C.timberDark);
    }
  }

  // 17.5 m Blazing Timber Lattice Beacon Lighthouse with interior stairs (`(62, ly, 212)`)
  const lx = 62;
  const lz = 212;
  const ly = Math.max(SEA_LEVEL + 0.5, terrainHeight(lx, lz));
  part(toon, new THREE.CylinderGeometry(3.0, 3.6, 4.8, 8), C.stoneDark, [
    lx,
    ly - 1.5,
    lz,
  ]);
  part(toon, new THREE.CylinderGeometry(3.15, 3.15, 0.45, 8), C.stoneLight, [
    lx,
    ly + 0.72,
    lz,
  ]);
  const beaconH = 16.8;
  const cornerBot = 2.35;
  const cornerTop = 1.08;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beam(
        toon,
        [lx + sx * cornerBot, ly + 0.6, lz + sz * cornerBot],
        [lx + sx * cornerTop, ly + beaconH, lz + sz * cornerTop],
        0.2,
        C.lattice,
      );
    }
  }
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const f0 = t / tiers;
    const f1 = (t + 1) / tiers;
    const y0 = ly + 0.6 + (beaconH - 0.6) * f0;
    const y1 = ly + 0.6 + (beaconH - 0.6) * f1;
    const w0 = cornerBot + (cornerTop - cornerBot) * f0;
    const w1 = cornerBot + (cornerTop - cornerBot) * f1;

    const stairSide = t % 2 === 0 ? -0.55 : 0.55;
    beam(
      toon,
      [lx - w0 * 0.72, y0, lz + stairSide * w0],
      [lx + w1 * 0.72, y1, lz - stairSide * w1],
      0.14,
      C.timber,
    );

    for (const side of [-1, 1]) {
      beam(toon, [lx - w0, y0, lz + side * w0], [lx + w1, y1, lz + side * w1], 0.1, C.lattice);
      beam(toon, [lx + w0, y0, lz + side * w0], [lx - w1, y1, lz + side * w1], 0.1, C.lattice);
      beam(toon, [lx - w1, y1, lz + side * w1], [lx + w1, y1, lz + side * w1], 0.13, C.timberDark);
      beam(toon, [lx + side * w0, y0, lz - w0], [lx + side * w1, y1, lz + w1], 0.1, C.lattice);
      beam(toon, [lx + side * w0, y0, lz + w0], [lx + side * w1, y1, lz - w1], 0.1, C.lattice);
      beam(toon, [lx + side * w1, y1, lz - w1], [lx + side * w1, y1, lz + w1], 0.13, C.timberDark);
    }
  }
  part(toon, new THREE.BoxGeometry(3.4, 0.36, 3.4), C.timberDark, [
    lx,
    ly + beaconH + 0.16,
    lz,
  ]);
  for (const sx of [-1.55, 1.55]) {
    for (const sz of [-1.55, 1.55]) {
      part(toon, new THREE.CylinderGeometry(0.06, 0.07, 0.95, 5), C.timberDark, [
        lx + sx,
        ly + beaconH + 0.8,
        lz + sz,
      ]);
    }
  }
  part(toon, new THREE.CylinderGeometry(1.22, 0.74, 1.15, 8), C.iron, [
    lx,
    ly + beaconH + 0.88,
    lz,
  ]);
  colliders.push({ pos: [lx, ly + 8, lz], half: [2.3, 8.6, 2.3] });

  // Twin Plank Harbor Piers + Festooned String-Lanterns + Dock Cargo Davit
  const pierY = SEA_LEVEL + 0.75;
  const piers: Array<{ x0: number; x1: number; z0: number; z1: number }> = [
    { x0: 24, x1: 42, z0: 204, z1: 207.4 },
    { x0: 43, x1: 46.4, z0: 210, z1: 228 },
  ];

  for (const p of piers) {
    const isX = p.x1 - p.x0 > p.z1 - p.z0;
    const len = isX ? p.x1 - p.x0 : p.z1 - p.z0;
    const wid = isX ? p.z1 - p.z0 : p.x1 - p.x0;
    const count = Math.floor(len / 0.82);
    const midX = (p.x0 + p.x1) * 0.5;
    const midZ = (p.z0 + p.z1) * 0.5;

    if (isX) {
      part(toon, new THREE.BoxGeometry(len, 0.26, 0.24), C.timberDark, [midX, pierY - 0.22, p.z0 + 0.4]);
      part(toon, new THREE.BoxGeometry(len, 0.26, 0.24), C.timberDark, [midX, pierY - 0.22, p.z1 - 0.4]);
    } else {
      part(toon, new THREE.BoxGeometry(0.24, 0.26, len), C.timberDark, [p.x0 + 0.4, pierY - 0.22, midZ]);
      part(toon, new THREE.BoxGeometry(0.24, 0.26, len), C.timberDark, [p.x1 - 0.4, pierY - 0.22, midZ]);
    }

    for (let k = 0; k < count; k++) {
      const f = (k + 0.5) / count;
      const px = isX ? p.x0 + len * f : midX;
      const pz = isX ? midZ : p.z0 + len * f;
      part(
        toon,
        new THREE.BoxGeometry(isX ? 0.7 : wid, 0.12, isX ? wid : 0.7),
        k % 3 === 0 ? C.timberDark : C.timber,
        [px, pierY - 0.06, pz],
      );
      if (k % 4 === 0) {
        for (const s of [-1, 1]) {
          const pileX = isX ? px : midX + s * (wid * 0.44);
          const pileZ = isX ? midZ + s * (wid * 0.44) : pz;
          part(toon, new THREE.CylinderGeometry(0.17, 0.19, 5.8, 7), C.timberDark, [
            pileX,
            pierY - 2.1,
            pileZ,
          ]);
          part(toon, new THREE.CylinderGeometry(0.18, 0.15, 0.48, 7), C.timberDark, [
            pileX,
            pierY + 0.24,
            pileZ,
          ]);
        }
      }
    }
    colliders.push({
      pos: [midX, pierY - 0.25, midZ],
      half: [(p.x1 - p.x0) * 0.5, 0.25, (p.z1 - p.z0) * 0.5],
    });
  }

  for (const lxPos of [25.0, 41.2]) {
    beam(toon, [lxPos, pierY, 204.3], [lxPos, pierY + 3.4, 204.3], 0.08, C.timberDark);
  }
  lanternGarland(toon, glow, [25.0, pierY + 3.3, 204.3], [41.2, pierY + 3.3, 204.3], 5);

  for (const lzPos of [211.0, 227.2]) {
    beam(toon, [43.3, pierY, lzPos], [43.3, pierY + 3.4, lzPos], 0.08, C.timberDark);
  }
  lanternGarland(toon, glow, [43.3, pierY + 3.3, 211.0], [43.3, pierY + 3.3, 227.2], 5);

  beam(toon, [45.8, pierY, 226.5], [45.8, pierY + 3.8, 226.5], 0.14, C.timberDark);
  beam(toon, [45.8, pierY + 3.6, 226.5], [47.6, pierY + 4.3, 227.8], 0.11, C.timber);
  beam(toon, [47.5, pierY + 4.2, 227.7], [47.5, pierY + 1.8, 227.7], 0.035, C.rope);
  barrel(toon, 26.5, pierY, 205.0, 0.9);
  barrel(toon, 27.4, pierY, 204.9, 0.82);
  crate(toon, 27.6, pierY, 206.2, 0.95, 0.2);
  crate(toon, 44.8, pierY, 219.5, 0.9, -0.35);

  // =========================================================================
  // 6 · CANYON STONE FLY-THROUGH ARCH & WATERWHEEL MILL (z = 148)
  // =========================================================================
  const az = 148;
  const ax = cx(az);
  const archSpanR = 14.5;
  const archBaseY = SEA_LEVEL;

  for (const side of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(4.4, 8.8, 4.8), C.stoneDark, [
      ax + side * archSpanR,
      archBaseY + 1.8,
      az,
    ]);
  }
  const archSegs = 15;
  for (let v = 0; v < archSegs; v++) {
    const theta = Math.PI * ((v + 0.5) / archSegs);
    const vx = ax - Math.cos(theta) * archSpanR;
    const vy = archBaseY + 3.2 + Math.sin(theta) * 13.2;
    const isKey = v === 7;
    part(
      toon,
      new THREE.BoxGeometry(isKey ? 2.7 : 2.4, isKey ? 2.5 : 2.0, 3.9),
      v % 2 === 0 ? C.stone : C.stoneLight,
      [vx, vy, az],
      [0, 0, theta - Math.PI * 0.5],
    );
    if (v % 3 === 1) {
      part(
        toon,
        new THREE.IcosahedronGeometry(0.62, 0),
        C.moss,
        [vx, vy + 1.05, az + (v % 2 === 0 ? 1.6 : -1.6)],
        undefined,
        [1.2, 0.55, 0.9],
      );
    }
  }

  const millX = ax - archSpanR - 4.4;
  const millY = Math.max(SEA_LEVEL + 1.2, terrainHeight(millX, az + 4));
  part(toon, new THREE.BoxGeometry(7.8, 8.2, 8.8), C.stoneDark, [
    millX,
    millY - 3.6,
    az + 4,
  ]);
  part(toon, new THREE.BoxGeometry(7.0, 4.8, 7.8), C.plaster, [
    millX,
    millY + 2.6,
    az + 4,
  ]);
  part(toon, new THREE.BoxGeometry(7.2, 0.28, 8.0), C.timberDark, [
    millX,
    millY + 2.6,
    az + 4,
  ]);
  part(
    toon,
    new THREE.ConeGeometry(6.0, 3.6, 4),
    C.terracotta,
    [millX, millY + 6.6, az + 4],
    [0, Math.PI / 4, 0],
  );
  shutteredWindow(toon, glow, millX + 3.52, millY + 2.75, az + 4, Math.PI / 2, 1.2, 1.25, true);
  part(toon, new THREE.BoxGeometry(1.4, 0.55, 7.5), C.timberDark, [
    millX + 4.4,
    SEA_LEVEL + 5.35,
    az + 1.2,
  ]);
  part(falls, new THREE.BoxGeometry(0.95, 0.25, 7.4), C.water, [
    millX + 4.4,
    SEA_LEVEL + 5.55,
    az + 1.2,
  ]);
  colliders.push({ pos: [millX, millY + 2.6, az + 4], half: [3.5, 2.6, 3.9] });

  const mustMerge = (arr: THREE.BufferGeometry[]) => {
    const m = mergeGeometries(arr);
    if (!m) throw new Error("landmark geometry merge failed");
    return m;
  };

  return {
    toon: mustMerge(toon),
    flags: mustMerge(flags),
    falls: mustMerge(falls),
    glow: mustMerge(glow),
    sheer: mustMerge(sheer),
    skiff: buildSkiffGeometry(),
    wheel: buildWaterwheelGeometry(),
    colliders,
    archX: millX + 4.4,
    archY: SEA_LEVEL + 1.65,
    beaconFlamePos: [lx, ly + beaconH + 1.95, lz],
  };
}

const uPoiTime = { value: 0 };

const toonMat = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
});

const flagMat = (() => {
  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uPoiTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float flutter = sin(uTime * 5.2 + position.x * 1.4 + position.y * 1.9 + position.z * 0.8) * 0.14;
        transformed.x += flutter * 0.55;
        transformed.z += flutter;`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-poi-flags-v3";
  return mat;
})();

const waterfallMat = (() => {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uPoiTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec3 vFallPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vFallPos = position;
        transformed.x += sin(position.y * 0.65 + uTime * 7.5) * 0.08;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec3 vFallPos;`,
      )
      .replace(
        "#include <dithering_fragment>",
        `float rushA = sin(vFallPos.y * 0.85 + uTime * 9.5 + sin(vFallPos.z * 1.7) * 1.4);
        float rushB = sin(vFallPos.y * 1.9 + uTime * 14.0 - vFallPos.z * 2.3);
        float froth = smoothstep(0.35, 0.85, rushA * 0.65 + rushB * 0.45);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.95, 0.99, 1.0), froth * 0.58);
        #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-poi-falls-v2";
  return mat;
})();

const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const sheerMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.84,
  depthWrite: false,
});

const flameOuterMat = new THREE.MeshBasicMaterial({ color: C.ember });
const flameInnerMat = new THREE.MeshBasicMaterial({ color: C.flameBright });

export function Pois() {
  const geo = useMemo(() => buildAllLandmarks(), []);
  const wheelRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Group>(null);
  const skiffA = useRef<THREE.Group>(null);
  const skiffB = useRef<THREE.Group>(null);
  const worldIndex = useGameStore((s) => s.worldIndex);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    uPoiTime.value += dt;
    const t = uPoiTime.value;
    if (wheelRef.current) {
      wheelRef.current.rotation.x = -t * 0.95;
    }
    if (flameRef.current) {
      const flicker = 1 + Math.sin(t * 9.5) * 0.1 + Math.cos(t * 15.3) * 0.06;
      flameRef.current.scale.set(
        1 + Math.sin(t * 7.2) * 0.06,
        flicker,
        1 + Math.cos(t * 8.1) * 0.06,
      );
      flameRef.current.rotation.y = t * 1.2;
    }
    if (skiffA.current) {
      skiffA.current.position.y = SEA_LEVEL + 0.05 + Math.sin(t * 1.6) * 0.08;
      skiffA.current.rotation.z = Math.sin(t * 1.3) * 0.05;
      skiffA.current.rotation.x = Math.cos(t * 1.1) * 0.03;
    }
    if (skiffB.current) {
      skiffB.current.position.y =
        SEA_LEVEL + 0.05 + Math.sin(t * 1.45 + 2.1) * 0.08;
      skiffB.current.rotation.z = Math.sin(t * 1.2 + 1.4) * 0.055;
      skiffB.current.rotation.x = Math.cos(t * 1.05 + 0.9) * 0.035;
    }
  });

  if (worldIndex !== 0) return null;

  return (
    <group>
      <mesh geometry={geo.toon} material={toonMat} castShadow receiveShadow />
      <mesh geometry={geo.flags} material={flagMat} castShadow />
      <mesh geometry={geo.falls} material={waterfallMat} />
      <mesh geometry={geo.glow} material={glowMat} />
      <mesh geometry={geo.sheer} material={sheerMat} />

      <group ref={flameRef} position={geo.beaconFlamePos}>
        <mesh scale={[1.05, 1.65, 1.05]} material={flameOuterMat}>
          <octahedronGeometry args={[1.28, 1]} />
        </mesh>
        <mesh position={[0, 0.32, 0]} scale={[0.72, 1.75, 0.72]} material={flameInnerMat}>
          <octahedronGeometry args={[0.92, 1]} />
        </mesh>
      </group>

      <group ref={wheelRef} position={[geo.archX, geo.archY, 152]}>
        <mesh geometry={geo.wheel} material={toonMat} castShadow receiveShadow />
      </group>

      <group
        ref={skiffA}
        position={[21.2, SEA_LEVEL + 0.05, 209.2]}
        rotation={[0, 0.42, 0]}
      >
        <mesh geometry={geo.skiff} material={toonMat} castShadow receiveShadow />
      </group>
      <group
        ref={skiffB}
        position={[49.2, SEA_LEVEL + 0.05, 224.5]}
        rotation={[0, -0.65, 0]}
      >
        <mesh geometry={geo.skiff} material={toonMat} castShadow receiveShadow />
      </group>

      <RigidBody type="fixed" colliders={false}>
        {geo.colliders.map((c, idx) => (
          <CuboidCollider key={idx} args={c.half} position={c.pos} />
        ))}
        <CylinderCollider
          args={[2.5, 0.8]}
          position={[geo.archX, geo.archY, 152]}
        />
      </RigidBody>
    </group>
  );
}
