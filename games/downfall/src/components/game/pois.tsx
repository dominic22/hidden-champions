"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { poiHash, streamedPlacement } from "@/lib/poi-sites";
import { useGameStore } from "@/lib/store";
import { ALL_TRAILS, cx, SEA_LEVEL, terrainHeight } from "@/lib/terrain";
import { BOTTOM_PORTAL } from "@/lib/tunnels";
import { resolveWorld, type ResolvedWorld, WORLDS } from "@/lib/worlds";
import { pushShaft, SHAFT_SUN_DRIFT, shaftMaterial } from "./light-shafts";

// The six authored Firstlight landmarks + cliff-trail rope railings
// (PAINTED DAY §8 re-dress: geometry & placement stay deterministic;
// every family reads palette truth — stone cliffSlate/cliffHigh/deep,
// roofs & trim trees.accent, pennants & cloth lights.bounce, timber
// trailEdge, plaster sand, lantern glow trees.accent, flames the
// marigold ribbon):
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
  stoneDark: PALETTE.landmarks.bastionStoneDark,
  stoneLight: PALETTE.landmarks.bastionStoneLight,
  terracotta: PALETTE.landmarks.terracottaRoof,
  terracottaLight: PALETTE.landmarks.terracottaRoof,
  terracottaDark: PALETTE.landmarks.terracottaRoof,
  pennantBlue: PALETTE.landmarks.pennantBlue,
  timber: PALETTE.landmarks.timber,
  timberDark: PALETTE.landmarks.timber,
  lattice: PALETTE.landmarks.latticeOrange,
  plaster: PALETTE.landmarks.plaster,
  ember: PALETTE.landmarks.ember,
  flameBright: PALETTE.portal.ribbon,
  rust: PALETTE.landmarks.pennantBlue,
  cream: PALETTE.character.canvas,
  teal: PALETTE.landmarks.terracottaRoof,
  brass: PALETTE.character.brass,
  rope: PALETTE.character.rope,
  water: PALETTE.waterShallow,
  waterDeep: PALETTE.waterDeep,
  foam: resolveWorld(0).palette.water.foam,
  smoke: PALETTE.landmarks.cloudWhite,
  iron: "#353947",
  moss: PALETTE.landmarks.treeEmerald,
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
  glowHex: string = C.ember,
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
    glowHex,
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
  bulbHex: string = C.flameBright,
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
      part(glow, new THREE.OctahedronGeometry(0.13, 1), bulbHex, [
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
  glowHex: string = C.ember,
  shutterHex: string = C.teal,
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const local = (lx: number, ly: number, lz: number): Vec3 => [
    x + lx * cos + lz * sin,
    y + ly,
    z - lx * sin + lz * cos,
  ];
  part(glow, new THREE.BoxGeometry(w, h, 0.16), glowHex, local(0, 0, 0), [0, yaw, 0]);
  part(toon, new THREE.BoxGeometry(w + 0.16, 0.1, 0.22), C.timberDark, local(0, 0, 0.03), [0, yaw, 0]);
  part(toon, new THREE.BoxGeometry(0.1, h + 0.16, 0.22), C.timberDark, local(0, 0, 0.03), [0, yaw, 0]);
  part(toon, new THREE.BoxGeometry(w + 0.34, 0.14, 0.32), C.timberDark, local(0, -h * 0.5 - 0.06, 0.08), [0, yaw, 0]);
  for (const side of [-1, 1]) {
    part(
      toon,
      new THREE.BoxGeometry(w * 0.42, h, 0.08),
      shutterHex,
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

/** Sculpted `low-poly-2.png` / `low-poly-3.png` angular rock foundation +
 *  3D inlaid courtyard cobblestones (replaces blocky rectangular slabs!). */
function rockyCliffFoundation(
  toon: THREE.BufferGeometry[],
  cxPos: number,
  topY: number,
  czPos: number,
  spanX: number,
  spanZ: number,
  dropH: number,
  seed: number,
): void {
  const rx = spanX * 0.5;
  const rz = spanZ * 0.5;
  // Core tapered irregular polygonal stone plinth recessed under the terrace
  part(
    toon,
    new THREE.CylinderGeometry(
      Math.max(rx, rz) * 0.92,
      Math.max(rx, rz) * 0.68,
      dropH,
      7,
    ),
    C.stoneDark,
    [cxPos, topY - dropH * 0.5 - 0.15, czPos],
    [0, seed * 0.7, 0],
    [rx / Math.max(rx, rz), 1, rz / Math.max(rx, rz)],
  );

  // Ring of 16 bold angular low-poly cliff boulders hugging the perimeter
  const rockCols = [C.stone, C.stoneDark, C.stoneLight];
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + seed * 0.37;
    const jitterR = 0.78 + poiHash(seed + k, 11) * 0.28;
    const bx = cxPos + Math.cos(a) * rx * jitterR;
    const bz = czPos + Math.sin(a) * rz * jitterR;
    const bh = dropH * (0.45 + poiHash(seed + k, 23) * 0.52);
    const bw = 1.6 + poiHash(seed + k, 37) * 1.9;
    part(
      toon,
      k % 2 === 0
        ? new THREE.IcosahedronGeometry(1, 0)
        : new THREE.DodecahedronGeometry(1, 0),
      rockCols[k % 3],
      [bx, topY - bh * 0.44 + 0.1, bz],
      [
        (poiHash(k, seed + 3) - 0.5) * 0.35,
        a,
        (poiHash(k, seed + 7) - 0.5) * 0.35,
      ],
      [bw, bh * 0.58, bw * 0.92],
    );
  }

  // Raised 3D cobblestone terrace floor (`low-poly-2.png` courtyard stones)
  const cobbleCount = Math.min(34, Math.floor((spanX * spanZ) / 5.2));
  for (let c = 0; c < cobbleCount; c++) {
    const ux = (poiHash(seed * 13 + c, 51) - 0.5) * (spanX * 0.78);
    const uz = (poiHash(seed * 13 + c, 67) - 0.5) * (spanZ * 0.78);
    const cr = 0.44 + poiHash(c, seed + 83) * 0.38;
    part(
      toon,
      new THREE.CylinderGeometry(cr * 0.92, cr, 0.14, 6),
      c % 3 === 0 ? C.stoneLight : c % 3 === 1 ? C.stone : C.stoneDark,
      [cxPos + ux, topY + 0.04, czPos + uz],
      [0, poiHash(c, 91) * Math.PI, 0],
    );
  }
}

/** Protruding 3D corner stone quoins + scattered ashlar wall stones (`low-poly-2.png`). */
function stoneMasonryAccents(
  toon: THREE.BufferGeometry[],
  cxPos: number,
  baseY: number,
  czPos: number,
  wX: number,
  hY: number,
  dZ: number,
  seed: number,
): void {
  const hx = wX * 0.5;
  const hz = dZ * 0.5;
  const rows = Math.max(4, Math.floor(hY / 0.68));
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let r = 0; r < rows; r++) {
        const longX = r % 2 === 0;
        const qw = longX ? 0.72 : 0.44;
        const qd = longX ? 0.44 : 0.72;
        part(
          toon,
          new THREE.BoxGeometry(qw, 0.52, qd),
          (r + (sx > 0 ? 1 : 0)) % 2 === 0 ? C.stoneLight : C.stone,
          [
            cxPos + sx * (hx - qw * 0.5 + 0.09),
            baseY + 0.32 + r * (hY / rows),
            czPos + sz * (hz - qd * 0.5 + 0.09),
          ],
        );
      }
    }
  }
  // Scattered protruding 3D stone blocks across all 4 walls
  for (let b = 0; b < 18; b++) {
    const face = b % 4;
    const u = (poiHash(seed + b, 101) - 0.5) * 0.72;
    const vy = baseY + 0.55 + poiHash(seed + b, 113) * (hY - 1.1);
    const col = b % 2 === 0 ? C.stone : C.stoneLight;
    if (face < 2) {
      const s = face === 0 ? -1 : 1;
      part(
        toon,
        new THREE.BoxGeometry(0.82, 0.4, 0.18),
        col,
        [cxPos + u * wX, vy, czPos + s * (hz + 0.05)],
      );
    } else {
      const s = face === 2 ? -1 : 1;
      part(
        toon,
        new THREE.BoxGeometry(0.18, 0.4, 0.82),
        col,
        [cxPos + s * (hx + 0.05), vy, czPos + u * dZ],
      );
    }
  }
}

/** Arched stone-voussoir oak doorway (`low-poly-2.png`). */
function archedStoneDoorway(
  toon: THREE.BufferGeometry[],
  x: number,
  baseY: number,
  z: number,
  yaw: number,
  w = 1.45,
  h = 2.35,
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const loc = (lx: number, ly: number, lz: number): Vec3 => [
    x + lx * cos + lz * sin,
    baseY + ly,
    z - lx * sin + lz * cos,
  ];
  const archR = w * 0.52;
  const jamH = h - archR;
  // Recessed planked oak door
  for (let p = -2; p <= 2; p++) {
    part(
      toon,
      new THREE.BoxGeometry(w * 0.18, h - 0.12, 0.14),
      p % 2 === 0 ? C.timberDark : C.timber,
      loc(p * (w * 0.19), (h - 0.12) * 0.5, 0.02),
      [0, yaw, 0],
    );
  }
  // Iron strap hinges + ring handle
  for (const hy of [0.55, jamH - 0.15]) {
    part(
      toon,
      new THREE.BoxGeometry(w * 0.72, 0.09, 0.18),
      C.iron,
      loc(-w * 0.08, hy, 0.05),
      [0, yaw, 0],
    );
  }
  // Stone jamb pillars
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      part(
        toon,
        new THREE.BoxGeometry(0.32, jamH / 4 - 0.03, 0.34),
        j % 2 === 0 ? C.stoneLight : C.stone,
        loc(side * (w * 0.5 + 0.14), (j + 0.5) * (jamH / 4), 0.09),
        [0, yaw, 0],
      );
    }
  }
  // 7-voussoir stone arch ring
  for (let v = 0; v < 7; v++) {
    const ang = Math.PI * ((v + 0.5) / 7);
    const vx = -Math.cos(ang) * (archR + 0.12);
    const vy = jamH + Math.sin(ang) * (archR + 0.12);
    part(
      toon,
      new THREE.BoxGeometry(0.34, 0.32, 0.36),
      v % 2 === 0 ? C.stoneLight : C.stone,
      loc(vx, vy, 0.1),
      [0, yaw, ang - Math.PI * 0.5],
    );
  }
}

/** Stone-framed arched Gothic lattice window (`low-poly-2.png`). */
function gothicWindow(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  x: number,
  midY: number,
  z: number,
  yaw: number,
  w = 1.05,
  h = 1.55,
): void {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const loc = (lx: number, ly: number, lz: number): Vec3 => [
    x + lx * cos + lz * sin,
    midY + ly,
    z - lx * sin + lz * cos,
  ];
  part(glow, new THREE.BoxGeometry(w * 0.82, h * 0.84, 0.12), C.ember, loc(0, 0, 0.01), [0, yaw, 0]);
  // Stone sill + jambs + arched lintel
  part(toon, new THREE.BoxGeometry(w + 0.38, 0.2, 0.34), C.stoneLight, loc(0, -h * 0.5 - 0.06, 0.1), [0, yaw, 0]);
  for (const side of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(0.22, h, 0.28), C.stone, loc(side * (w * 0.5 + 0.06), 0, 0.08), [0, yaw, 0]);
  }
  for (let v = 0; v < 5; v++) {
    const ang = Math.PI * ((v + 0.5) / 5);
    part(
      toon,
      new THREE.BoxGeometry(0.28, 0.24, 0.3),
      v % 2 === 0 ? C.stoneLight : C.stone,
      loc(-Math.cos(ang) * (w * 0.46), h * 0.44 + Math.sin(ang) * (w * 0.36), 0.09),
      [0, yaw, ang - Math.PI * 0.5],
    );
  }
  // Diamond-lattice mullions (`low-poly-2.png`)
  for (const tilt of [-0.68, 0.68]) {
    for (const off of [-0.22, 0.22]) {
      part(
        toon,
        new THREE.BoxGeometry(0.055, h * 0.82, 0.16),
        C.stoneDark,
        loc(off * w, 0, 0.05),
        [0, yaw, tilt],
      );
    }
  }
}

/** Tapered stone-masonry chimney + terracotta pot + soft geodesic smoke (`low-poly-2.png`). */
function stoneChimney(
  toon: THREE.BufferGeometry[],
  sheer: THREE.BufferGeometry[],
  x: number,
  baseY: number,
  z: number,
  h: number,
): void {
  // 4-sided tapered stone shaft (rotated Math.PI/4 so faces align axis-square!)
  part(
    toon,
    new THREE.CylinderGeometry(0.62, 0.84, h, 4),
    C.stone,
    [x, baseY + h * 0.5, z],
    [0, Math.PI / 4, 0],
  );
  // Corner stone courses + corbelled stone necking collar + terracotta pot
  for (let c = 0; c < 4; c++) {
    const cy = baseY + 0.55 + c * ((h - 0.9) / 4);
    part(
      toon,
      new THREE.BoxGeometry(1.12 - c * 0.06, 0.26, 1.12 - c * 0.06),
      c % 2 === 0 ? C.stoneLight : C.stoneDark,
      [x, cy, z],
    );
  }
  part(toon, new THREE.BoxGeometry(1.22, 0.28, 1.22), C.stoneLight, [
    x,
    baseY + h + 0.08,
    z,
  ]);
  part(toon, new THREE.CylinderGeometry(0.28, 0.34, 0.52, 7), C.terracottaDark, [
    x,
    baseY + h + 0.42,
    z,
  ]);
  // Soft puffy geodesic icosahedron (`detail=1`) smoke wisps
  for (let sm = 0; sm < 5; sm++) {
    const sr = 0.34 + sm * 0.14;
    part(
      sheer,
      new THREE.IcosahedronGeometry(sr, 1),
      C.smoke,
      [
        x - sm * 0.34 + Math.sin(sm * 1.4) * 0.14,
        baseY + h + 0.95 + sm * 0.82,
        z + Math.cos(sm * 1.1) * 0.12,
      ],
      [sm * 0.4, sm * 0.7, 0],
      [1.12, 0.88, 1.08],
    );
  }
}

/** Pitched `low-poly-2.png` Gable Roof with solid gable end-walls, timber
 *  bargeboards, true apex ridge beam, and staggered 3D terracotta roof shingles! */
function shingledGableRoof(
  toon: THREE.BufferGeometry[],
  cxPos: number,
  eaveY: number,
  czPos: number,
  widthX: number,
  depthZ: number,
  riseH: number,
  wallHex: string = C.plaster,
  shingleTones: readonly [string, string, string] = [
    C.terracottaLight,
    C.terracotta,
    C.terracottaDark,
  ],
): void {
  const hd = depthZ * 0.5;
  const overhangZ = hd + 0.48;
  const overhangX = widthX * 0.5 + 0.42;
  const slopeLen = Math.hypot(overhangZ, riseH);
  const pitch = Math.atan2(riseH, overhangZ);

  // 1) Two solid triangular gable end-walls (`ExtrudeGeometry` rotated onto YZ plane)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-hd, 0);
  gableShape.lineTo(hd, 0);
  gableShape.lineTo(0, riseH - 0.08);
  gableShape.closePath();
  for (const xSide of [-1, 1]) {
    const gGeo = new THREE.ExtrudeGeometry(gableShape, {
      depth: 0.42,
      bevelEnabled: false,
    });
    gGeo.translate(0, 0, -0.21);
    gGeo.rotateY(Math.PI / 2);
    part(toon, gGeo, wallHex, [
      cxPos + xSide * (widthX * 0.5 - 0.21),
      eaveY,
      czPos,
    ]);

    // Overhanging stepped timber gable vergeboards (`low-poly-2.png`)
    const vx = cxPos + xSide * overhangX;
    beam(
      toon,
      [vx, eaveY - 0.12, czPos - overhangZ],
      [vx, eaveY + riseH + 0.08, czPos],
      0.14,
      C.timberDark,
      6,
    );
    beam(
      toon,
      [vx, eaveY - 0.12, czPos + overhangZ],
      [vx, eaveY + riseH + 0.08, czPos],
      0.14,
      C.timberDark,
      6,
    );
  }

  // 2) Solid sub-roof planes on ±Z so zero sky ever peeks between tiles
  for (const zSide of [-1, 1]) {
    part(
      toon,
      new THREE.BoxGeometry(widthX + 0.72, 0.16, slopeLen),
      shingleTones[2],
      [cxPos, eaveY + riseH * 0.5 - 0.06, czPos + zSide * (overhangZ * 0.5)],
      [zSide * pitch, 0, 0],
    );
  }

  // 3) Staggered courses of physical 3D terracotta shingles (`low-poly-2.png`!)
  const rows = Math.max(4, Math.round(slopeLen / 0.88));
  const cols = Math.max(6, Math.round((widthX + 0.7) / 0.92));
  const tileW = (widthX + 0.72) / cols;
  const tileL = (slopeLen / rows) * 1.12;

  for (const zSide of [-1, 1]) {
    for (let r = 0; r < rows; r++) {
      const frac = (r + 0.5) / rows; // 0 = eave, 1 = ridge
      const zOff = zSide * overhangZ * (1 - frac);
      const yOff = eaveY + riseH * frac + 0.07;
      const stagger = (r % 2) * 0.42;
      for (let c = 0; c < cols; c++) {
        const xOff =
          -(widthX + 0.72) * 0.5 + (c + 0.5 + stagger * 0.35) * tileW;
        if (Math.abs(xOff) > overhangX + 0.1) continue;
        const hVal = poiHash(r * 31 + c, zSide > 0 ? 17 : 53);
        const tone = shingleTones[(r + c + (hVal > 0.6 ? 1 : 0)) % 3];
        const tiltJit = (hVal - 0.5) * 0.075;
        const rollJit = (poiHash(c * 19 + r, 79) - 0.5) * 0.06;
        part(
          toon,
          new THREE.BoxGeometry(tileW * 0.92, 0.13, tileL),
          tone,
          [cxPos + xOff, yOff, czPos + zOff],
          [zSide * (pitch + 0.05) + tiltJit, 0, rollJit],
        );
      }
    }
  }

  // 4) Sculpted terracotta ridge-cap tiles + snug timber ridge beam right along the apex!
  const ridgeCount = Math.max(5, Math.round((widthX + 0.8) / 0.95));
  const ridgeStep = (widthX + 0.82) / ridgeCount;
  for (let rc = 0; rc < ridgeCount; rc++) {
    const rx = cxPos - (widthX + 0.82) * 0.5 + (rc + 0.5) * ridgeStep;
    part(
      toon,
      new THREE.CylinderGeometry(0.22, 0.22, ridgeStep * 0.94, 5),
      rc % 2 === 0 ? shingleTones[0] : shingleTones[1],
      [rx, eaveY + riseH + 0.12, czPos],
      [0, 0, Math.PI / 2],
    );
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

  // Protruding ashlar stone blocks around the octagonal tower (`low-poly-2.png`)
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
    new THREE.CylinderGeometry(radius * 1.16, radius * 0.98, 0.98, 8),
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
      const wy = baseY + height * 0.74;
      gothicWindow(
        toon,
        glow,
        x + sa * (radius * 0.97),
        wy,
        z + ca * (radius * 0.97),
        a,
        0.92,
        1.55,
      );
    }
  }

  // Scalloped 5-tier 3D terracotta shingle cone roof (`low-poly-2.png` signature spire!)
  const roofBase = topY + 0.95;
  part(
    toon,
    new THREE.ConeGeometry(radius * 1.18, roofH, 8),
    C.terracottaDark,
    [x, roofBase + roofH * 0.5, z],
  );
  const courses = 5;
  const tones = [C.terracottaLight, C.terracotta, C.terracottaDark];
  for (let c = 0; c < courses; c++) {
    const f = c / courses;
    // Slight concave witch-hat flare at the bottom eaves (`(1 - f)^1.22`)
    const ringR = radius * 1.25 * Math.pow(1 - f * 0.82, 1.15);
    const ringY = roofBase + roofH * (f * 0.82 + 0.06);
    const tileCount = Math.max(6, 12 - c);
    const tileW = ((2 * Math.PI * ringR) / tileCount) * 0.96;
    const tileH = (roofH / courses) * 1.28;
    const conePitch = Math.atan2(radius * 1.22, roofH);
    for (let t = 0; t < tileCount; t++) {
      const ta = ((t + (c % 2) * 0.5) / tileCount) * Math.PI * 2;
      const jit = (poiHash(c * 23 + t, 41) - 0.5) * 0.07;
      part(
        toon,
        new THREE.BoxGeometry(tileW, tileH, 0.16),
        tones[(c + t) % 3],
        [x + Math.sin(ta) * ringR, ringY, z + Math.cos(ta) * ringR],
        [-conePitch + jit, ta, 0],
      );
    }
  }

  const apexY = roofBase + roofH;
  part(toon, new THREE.CylinderGeometry(0.08, 0.14, 2.5, 6), C.brass, [
    x,
    apexY + 1.1,
    z,
  ]);
  part(toon, new THREE.IcosahedronGeometry(0.24, 0), C.brass, [
    x,
    apexY + 2.38,
    z,
  ]);
  part(
    flags,
    new THREE.ConeGeometry(0.56, 2.35, 4),
    C.pennantBlue,
    [x + 1.18, apexY + 1.95, z],
    [0, 0, -Math.PI / 2],
    [1, 1, 0.14],
  );
}

function buildWaterfall(
  toon: THREE.BufferGeometry[],
  falls: THREE.BufferGeometry[],
  sheer: THREE.BufferGeometry[],
  shafts: THREE.BufferGeometry[],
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

  // W1 · painted god rays (light-shafts.ts): additive light shafts
  // hang through the falls' tiers from the lip down into the plunge
  // mist, leaning with the world's one sun (SHAFT_SUN_DRIFT) like the
  // light the throwing water catches. Three on the wide west column,
  // two on the narrower east one; anchors ride the fall's own two
  // segment lines so the beams follow its tiers, spread across the
  // water's width so they read as light through falling spray, not a
  // curtain. The hour's tint + strength live on the shared material
  // (uSwell pattern) — Firstlight's low peach sun carries these.
  const nShafts = width >= 6 ? 3 : 2;
  for (let i = 0; i < nShafts; i++) {
    const ti = nShafts === 3 ? [0.06, 0.42, 0.78][i] : [0.18, 0.6][i];
    const lipX = topX + (midX - topX) * ti;
    const lipY = topY + (midY - topY) * ti + 1.3;
    const spread = ((i + 0.5) / nShafts - 0.5) * width * 0.9;
    const fallM = lipY - (SEA_LEVEL + 1.1);
    pushShaft(
      shafts,
      new THREE.Vector3(lipX, lipY, z + spread * 0.55),
      new THREE.Vector3(
        lipX + spread * 0.7 + SHAFT_SUN_DRIFT.x * fallM,
        SEA_LEVEL + 1.1,
        z + spread * 0.55 + SHAFT_SUN_DRIFT.z * fallM,
      ),
      width * 0.42,
      width * 0.64,
      0.34,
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

/** Merge one category's part bucket into its single render geometry
 *  (the landmark discipline — one merged draw call per material
 *  category). */
function mustMergeBuckets(arr: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const m = mergeGeometries(arr);
  if (!m) throw new Error("landmark geometry merge failed");
  return m;
}

function buildAllLandmarks(): {
  toon: THREE.BufferGeometry;
  flags: THREE.BufferGeometry;
  falls: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  sheer: THREE.BufferGeometry;
  /** W1 · the canyon waterfalls' painted god-ray shafts (additive,
   *  one merged draw — see light-shafts.ts). */
  shafts: THREE.BufferGeometry | null;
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
  const shafts: THREE.BufferGeometry[] = [];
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

    rockyCliffFoundation(
      toon,
      px + side * 2.2,
      bridgeY - 0.1,
      bridgeZ,
      9.4,
      9.8,
      Math.max(12, abutH),
      side > 0 ? 19 : 31,
    );
    // Towering angular crystalline cliff crag spires flanking the bridgehead (`low-poly-3.png`)
    for (const [zOff, cragH, cragW] of [
      [-5.2, 8.8, 3.6],
      [5.4, 7.6, 3.2],
    ] as const) {
      part(
        toon,
        new THREE.IcosahedronGeometry(1, 0),
        C.stoneLight,
        [px + side * 3.8, bridgeY + cragH * 0.34, bridgeZ + zOff],
        [0.14 * side, zOff * 0.3, -0.1 * side],
        [cragW, cragH * 0.56, cragW * 0.92],
      );
    }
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
  const pennantPalette = [C.terracotta, C.pennantBlue, C.brass, C.cream];

  for (let i = 0; i < plankCount; i++) {
    const u0 = -1 + (2 * i) / plankCount;
    const u1 = -1 + (2 * (i + 1)) / plankCount;
    const um = (u0 + u1) * 0.5;
    const x0 = u0 * bridgeHalfSpan;
    const x1 = u1 * bridgeHalfSpan;
    const xm = um * bridgeHalfSpan;
    const ym = deckYAt(um);

    const plankW = 3.55 + (poiHash(i, 12) - 0.5) * 0.45;
    const plankRoll = (poiHash(i, 27) - 0.5) * 0.048;
    const plankYaw = (poiHash(i, 43) - 0.5) * 0.036;
    part(
      toon,
      new THREE.BoxGeometry(2.42, 0.24, plankW),
      i % 3 === 0 ? C.timberDark : C.timber,
      [xm, ym, bridgeZ],
      [plankRoll, plankYaw, 0],
    );
    // Occasional protruding under-plank sleeper beam (`low-poly-3.png` signature detail!)
    if (i % 7 === 3) {
      part(
        toon,
        new THREE.BoxGeometry(0.42, 1.35, 0.46),
        C.timberDark,
        [xm, ym - 0.68, bridgeZ + (i % 2 === 0 ? 1.1 : -1.1)],
      );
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
        const leanX = (poiHash(postIdx, 14) - 0.5) * 0.14;
        const leanZ = (poiHash(postIdx, 29) - 0.5) * 0.14;
        part(
          toon,
          new THREE.CylinderGeometry(0.11, 0.15, 1.48, 6),
          C.timber,
          [rx, ry + 0.62, rz],
          [leanX, postIdx * 0.7, leanZ],
        );
        // Hemp rope lashing collar (`low-poly-3.png` wooden trail stakes)
        part(
          toon,
          new THREE.CylinderGeometry(0.145, 0.145, 0.16, 6),
          C.rope,
          [rx, ry + 1.12, rz],
        );
        const topPt: Vec3 = [rx, ry + 1.14, rz];
        if (
          prevPost &&
          Math.hypot(topPt[0] - prevPost[0], topPt[2] - prevPost[2]) < 8.5
        ) {
          // Sagging 2-segment catenary hemp trail rope (`low-poly-3.png`)
          const midPt: Vec3 = [
            (prevPost[0] + topPt[0]) * 0.5,
            (prevPost[1] + topPt[1]) * 0.5 - 0.18,
            (prevPost[2] + topPt[2]) * 0.5,
          ];
          beam(toon, prevPost, midPt, 0.056, C.rope);
          beam(toon, midPt, topPt, 0.056, C.rope);
          beam(
            toon,
            [prevPost[0], prevPost[1] - 0.44, prevPost[2]],
            [midPt[0], midPt[1] - 0.42, midPt[2]],
            0.042,
            C.rope,
          );
          beam(
            toon,
            [midPt[0], midPt[1] - 0.42, midPt[2]],
            [topPt[0], topPt[1] - 0.44, topPt[2]],
            0.042,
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

  rockyCliffFoundation(toon, bx, bGround + 0.85, bz, 24.5, 28.5, 16, 41);
  colliders.push({ pos: [bx, bGround - 3, bz], half: [11.2, 3.9, 13.2] });

  bastionTower(toon, glow, flags, bx - 5.2, bGround + 0.8, bz - 5.8, 4.3, 19.5, 7.6);
  bastionTower(toon, glow, flags, bx + 2.5, bGround + 0.8, bz - 9.8, 3.5, 14.8, 6.0);
  bastionTower(toon, glow, flags, bx + 2.0, bGround + 0.8, bz + 9.4, 3.3, 13.5, 5.6);
  colliders.push(
    { pos: [bx - 5.2, bGround + 10, bz - 5.8], half: [4.1, 10, 4.1] },
    { pos: [bx + 2.5, bGround + 8, bz - 9.8], half: [3.3, 8, 3.3] },
    { pos: [bx + 2.0, bGround + 7.5, bz + 9.4], half: [3.1, 7.5, 3.1] },
  );

  // Shingled Great Hall Keep nestled inside the courtyard (`low-poly-2.png` centerpiece!)
  const hallX = bx - 3.6;
  const hallZ = bz + 3.4;
  part(toon, new THREE.BoxGeometry(9.6, 7.4, 8.2), C.stone, [
    hallX,
    bGround + 4.5,
    hallZ,
  ]);
  stoneMasonryAccents(toon, hallX, bGround + 0.85, hallZ, 9.6, 7.4, 8.2, 57);
  shingledGableRoof(toon, hallX, bGround + 8.2, hallZ, 9.8, 8.4, 4.2, C.stone);
  stoneChimney(toon, sheer, hallX - 2.6, bGround + 9.6, hallZ - 2.0, 3.1);
  gothicWindow(toon, glow, hallX + 4.82, bGround + 5.6, hallZ - 1.8, Math.PI / 2, 1.0, 1.65);
  gothicWindow(toon, glow, hallX + 4.82, bGround + 5.6, hallZ + 1.8, Math.PI / 2, 1.0, 1.65);
  archedStoneDoorway(toon, hallX + 4.82, bGround + 0.85, hallZ, Math.PI / 2, 1.6, 2.6);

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
  archedStoneDoorway(toon, bx + 3.42, bGround + 0.85, bz, Math.PI / 2, 2.6, 4.2);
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
  // 3D inlaid cobblestones along the Bastion viaduct roadway (`low-poly-2.png` bridge!)
  for (let cb = 0; cb < 18; cb++) {
    const cbx = -82.5 + cb * 0.72 + (cb % 2) * 0.15;
    const cbz = bz + ((cb * 7) % 5 - 2) * 0.65;
    part(
      toon,
      new THREE.CylinderGeometry(0.42, 0.45, 0.12, 6),
      cb % 2 === 0 ? C.stone : C.stoneDark,
      [cbx, bGround + 4.64, cbz],
      [0, cb * 0.6, 0],
    );
  }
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
  buildWaterfall(
    toon,
    falls,
    sheer,
    shafts,
    westLipX,
    westTopY,
    cx(62) - 34,
    62,
    7.4,
  );

  const eastLipX = 56;
  const eastTopY = Math.max(58, terrainHeight(eastLipX + 8, 70));
  buildWaterfall(
    toon,
    falls,
    sheer,
    shafts,
    eastLipX,
    eastTopY,
    cx(70) + 22,
    70,
    5.0,
  );

  // =========================================================================
  // 4 · EAST CLIFF TRADER OUTPOST (88, terrainHeight, 114) — `low-poly-2.png`
  // =========================================================================
  const ox = 88;
  const oz = 114;
  const oy = terrainHeight(ox, oz);

  // Sculpted angular low-poly cliff boulders + 3D cobblestone terrace
  // (replaces the flat grey rectangular box slab!)
  rockyCliffFoundation(toon, ox + 0.4, oy + 0.25, oz, 15.2, 14.2, 11.5, 73);

  // Stone-and-plaster cottage body with 3D corner quoins & ashlar stones on all 4 sides
  part(toon, new THREE.BoxGeometry(8.8, 1.5, 7.6), C.stone, [
    ox + 1.2,
    oy + 1.0,
    oz,
  ]);
  part(toon, new THREE.BoxGeometry(8.6, 4.1, 7.4), C.plaster, [
    ox + 1.2,
    oy + 3.75,
    oz,
  ]);
  stoneMasonryAccents(toon, ox + 1.2, oy + 0.3, oz, 8.6, 5.4, 7.4, 89);
  colliders.push({ pos: [ox + 1.2, oy + 2.95, oz], half: [4.4, 2.9, 3.8] });

  // Chunky half-timber corner posts, belt course & diagonal knee braces
  for (const sx of [-4.32, 0, 4.32]) {
    for (const sz of [-3.72, 3.72]) {
      part(toon, new THREE.BoxGeometry(0.32, 5.45, 0.32), C.timberDark, [
        ox + 1.2 + sx,
        oy + 3.0,
        oz + sz,
      ]);
    }
  }
  part(toon, new THREE.BoxGeometry(8.85, 0.28, 7.65), C.timberDark, [
    ox + 1.2,
    oy + 2.85,
    oz,
  ]);
  part(toon, new THREE.BoxGeometry(8.9, 0.3, 7.7), C.timberDark, [
    ox + 1.2,
    oy + 5.65,
    oz,
  ]);

  // Windows & arched doors on ALL 4 walls (including the East/trail wall!)
  shutteredWindow(toon, glow, ox - 3.14, oy + 3.95, oz - 1.8, -Math.PI / 2, 1.2, 1.3, true);
  shutteredWindow(toon, glow, ox - 3.14, oy + 3.95, oz + 1.8, -Math.PI / 2, 1.2, 1.3, true);
  archedStoneDoorway(toon, ox - 3.14, oy + 0.3, oz, -Math.PI / 2, 1.45, 2.35);

  // East (trail-side) facade — what you see walking up the mountain switchback!
  archedStoneDoorway(toon, ox + 5.54, oy + 0.3, oz - 1.5, Math.PI / 2, 1.45, 2.35);
  shutteredWindow(toon, glow, ox + 5.54, oy + 3.95, oz + 1.55, Math.PI / 2, 1.25, 1.3, true);
  gothicWindow(toon, glow, ox + 5.54, oy + 4.15, oz - 1.5, Math.PI / 2, 0.95, 1.35);

  // North & South gable walls + upper attic diamond-lattice gable windows
  shutteredWindow(toon, glow, ox + 1.2, oy + 3.95, oz + 3.74, 0, 1.3, 1.3, true);
  gothicWindow(toon, glow, ox + 1.2, oy + 3.95, oz - 3.74, Math.PI, 1.05, 1.45);
  gothicWindow(toon, glow, ox + 5.56, oy + 6.95, oz, Math.PI / 2, 0.85, 1.15);
  gothicWindow(toon, glow, ox - 3.16, oy + 6.95, oz, -Math.PI / 2, 0.85, 1.15);

  // True `low-poly-2.png` 3D Shingled Gable Roof + Tapered Stone Chimney + Geodesic Smoke!
  shingledGableRoof(toon, ox + 1.2, oy + 5.75, oz, 8.8, 7.6, 3.6, C.plaster);
  stoneChimney(toon, sheer, ox + 2.8, oy + 7.2, oz - 1.85, 3.15);

  beam(toon, [ox - 3.1, oy + 4.9, oz], [ox - 4.7, oy + 4.9, oz], 0.07, C.iron);
  part(flags, new THREE.BoxGeometry(0.95, 0.72, 0.08), C.brass, [
    ox - 4.25,
    oy + 4.38,
    oz,
  ]);

  const awningX = ox - 5.0;
  for (let st = 0; st < 8; st++) {
    const sz = oz - 3.15 + st * 0.9;
    const col = st % 2 === 0 ? C.rust : C.cream;
    part(
      toon,
      new THREE.BoxGeometry(3.9, 0.16, 0.88),
      col,
      [awningX, oy + 3.25, sz],
      [(poiHash(st, 31) - 0.5) * 0.04, 0, 0.26],
    );
    part(
      flags,
      new THREE.BoxGeometry(0.1, 0.38, 0.86),
      col,
      [awningX - 1.88, oy + 2.62, sz],
    );
  }
  for (const sz of [oz - 3.35, oz + 3.35]) {
    part(toon, new THREE.CylinderGeometry(0.12, 0.15, 2.95, 6), C.timberDark, [
      awningX - 1.72,
      oy + 1.48,
      sz,
    ]);
  }
  part(toon, new THREE.BoxGeometry(1.15, 1.05, 4.6), C.timber, [
    awningX - 0.65,
    oy + 0.65,
    oz,
  ]);
  amphora(toon, awningX - 0.65, oy + 1.18, oz - 1.3, C.terracotta);
  amphora(toon, awningX - 0.55, oy + 1.18, oz - 0.6, C.teal);
  barrel(toon, awningX - 2.0, oy + 0.25, oz - 2.5, 0.95);
  barrel(toon, awningX - 1.55, oy + 0.25, oz - 1.5, 0.85);
  crate(toon, awningX - 1.8, oy + 0.25, oz + 2.35, 1.05, 0.3);
  crate(toon, awningX - 1.65, oy + 1.3, oz + 2.4, 0.8, -0.2);
  for (let lw = 0; lw < 6; lw++) {
    part(
      toon,
      new THREE.CylinderGeometry(0.16, 0.16, 1.3, 6),
      C.timberDark,
      [ox + 0.2 + (lw % 3) * 0.34, oy + 0.42 + Math.floor(lw / 3) * 0.28, oz + 4.15],
      [0, 0, Math.PI / 2],
    );
  }
  lanternPost(toon, glow, awningX - 2.7, oy + 0.25, oz + 3.9, -1);
  lanternPost(toon, glow, ox + 6.3, oy + 0.25, oz - 2.9, 1);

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
  rockyCliffFoundation(toon, fhx, fhy + 0.1, fhz, 8.2, 7.2, 5.2, 97);
  part(toon, new THREE.BoxGeometry(6.6, 3.8, 5.8), C.plaster, [
    fhx,
    fhy + 2.0,
    fhz,
  ]);
  stoneMasonryAccents(toon, fhx, fhy + 0.1, fhz, 6.6, 3.8, 5.8, 103);
  shingledGableRoof(
    toon,
    fhx,
    fhy + 3.9,
    fhz,
    6.8,
    6.0,
    2.7,
    C.plaster,
    [C.timber, C.terracotta, C.timberDark],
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
  // 5b · THE CLIFFSIDE SHIP-HOUSE — the cove's hero (`low-poly.png`'s
  // pirate-island signature): a weathered galleon hull beached stern-
  // first into the harbor's east wall shelf, its bow jutting out over
  // the north shore. A gabled deckhouse rides the deck, a striped
  // square sail hangs from the mainmast, cannon barrels poke the
  // gunwale ports, portholes glow at the waterline, and moss grips
  // the buried stern. The ship frame: bow at local +x, port at local
  // +z, yawed 2.556 so the bow aims northwest over the harbor mouth.
  // =========================================================================
  const shx = 58.5;
  const shz = 195;
  const shy = terrainHeight(shx, shz); // the wall shelf the keel beds on
  const SH_YAW = 2.556;
  const shCos = Math.cos(SH_YAW);
  const shSin = Math.sin(SH_YAW);
  // Ship-space → world: rotateY(SH_YAW) about the stern grounding point.
  const shAt = (lx: number, ly: number, lz: number): Vec3 => [
    shx + lx * shCos + lz * shSin,
    ly,
    shz - lx * shSin + lz * shCos,
  ];
  const keelY = shy - 0.4; // the keel beds 0.4 m into the shelf rock
  const shipDeck = keelY + 4.1; // gunwale & plank deck level

  // 5b-1 · The rocky shelf: the wall's stone grip around the buried
  // stern. The cliff-foundation helper assumes flat ground (its boulder
  // ring would float on this slope), so these nine rocks each sample
  // their own bed and ride the wall cleanly — plus two flat landing
  // rocks under the bow-side rope ladder.
  const shelfRocks: Array<[number, number, number, number]> = [
    // [local x, local z, size, seed]
    [-3.5, 3.2, 2.6, 61],
    [-5.6, 3.8, 2.0, 62],
    [-7.8, 3.0, 2.8, 63],
    [-3.9, -3.4, 2.4, 64],
    [-6.2, -3.9, 2.2, 65],
    [-8.4, -3.2, 2.6, 66],
    [-9.6, 0.4, 2.2, 67],
    [-1.9, 4.4, 1.6, 68],
    [-9.0, -4.6, 1.8, 69],
  ];
  for (const [lx, lz, sz, sd] of shelfRocks) {
    const p = shAt(lx, 0, lz);
    const g = terrainHeight(p[0], p[2]);
    part(
      toon,
      sd % 2 === 0
        ? new THREE.IcosahedronGeometry(1, 0)
        : new THREE.DodecahedronGeometry(1, 0),
      sd % 3 === 0 ? C.stoneLight : sd % 3 === 1 ? C.stone : C.stoneDark,
      [p[0], g + sz * 0.3, p[2]],
      [
        (poiHash(sd, 3) - 0.5) * 0.4,
        poiHash(sd, 5) * Math.PI,
        (poiHash(sd, 7) - 0.5) * 0.4,
      ],
      [sz, sz * 0.72, sz * 0.92],
    );
  }

  // 5b-2 · The hull: keel + bilge + flanking sides + raised transom +
  // a five-sided wedge bow with a stem post — the buried stern reads
  // as swallowed by the slope, the bow floats over the shore below.
  part(toon, new THREE.BoxGeometry(19, 0.55, 1.5), C.timberDark, shAt(0, keelY - 0.25, 0), [0, SH_YAW, 0]);
  part(toon, new THREE.BoxGeometry(14, 1.3, 4.6), C.timberDark, shAt(-1.2, keelY + 0.5, 0), [0, SH_YAW, 0]);
  for (const side of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(15.2, 3.9, 0.5), C.timberDark, shAt(-1.7, keelY + 2.05, side * 2.62), [0, SH_YAW, 0]);
    // Gunwale cap rail — the walkable top edge, proud of the bulwark.
    part(toon, new THREE.BoxGeometry(15.2, 0.22, 0.34), C.timber, shAt(-1.7, shipDeck + 0.11, side * 2.82), [0, SH_YAW, 0]);
  }
  // The transom — the stern wall closing the buried end, its top edge
  // rising just proud of the deck as the taffrail.
  part(toon, new THREE.BoxGeometry(0.7, 4.4, 5.4), C.timberDark, shAt(-9.4, keelY + 2.2, 0), [0, SH_YAW, 0]);
  // The prow: a six-sided cone (the skiff's own bow idiom, scaled up) —
  // its scaled base matches the side panels' profile exactly (2.62 m
  // half-beam, 1.95 m half-height), tapering to a stem tip at local x
  // 9.8. part() rotates X→Y→Z, so the tip-then-yaw order below is what
  // lays the cone's +y axis along the ship's +x bow direction.
  part(toon, new THREE.ConeGeometry(2.7, 3.6, 6), C.timberDark, shAt(8.0, keelY + 2.05, 0), [Math.PI / 2, SH_YAW + Math.PI / 2, 0], [0.97, 1, 0.72]);
  part(toon, new THREE.BoxGeometry(0.5, 5.2, 0.9), C.timber, shAt(9.4, keelY + 2.4, 0), [0, SH_YAW, 0]);
  // Bowsprit: a tapered spar thrust off the stem over the harbor.
  beam(toon, shAt(9.2, shipDeck + 0.5, 0), shAt(13.2, shipDeck + 2.0, 0), 0.16, C.timberDark);

  // 5b-3 · The deck: alternating planks across the beam (ending where
  // the prow cone begins), a cargo hatch, and a stern lantern posted
  // on the taffrail glowing over the buried stern.
  for (let p = 0; p < 16; p++) {
    const px = -8.2 + p * 0.97;
    part(
      toon,
      new THREE.BoxGeometry(0.92, 0.14, 4.9),
      p % 3 === 0 ? C.timberDark : C.timber,
      shAt(px, shipDeck + 0.07, 0),
      [0, SH_YAW, 0],
    );
  }
  part(toon, new THREE.BoxGeometry(1.6, 0.18, 1.4), C.timberDark, shAt(3.0, shipDeck + 0.2, 0), [0, SH_YAW, 0]);
  beam(toon, shAt(-9.4, keelY + 4.4, 0), shAt(-9.4, keelY + 5.6, 0), 0.07, C.timberDark);
  part(glow, new THREE.OctahedronGeometry(0.28, 1), C.ember, shAt(-9.4, keelY + 5.85, 0), undefined, [0.8, 1.3, 0.8]);

  // 5b-4 · The gabled deckhouse: plaster walls, pitched shingle-tone
  // roof slabs + ridge, glowing shuttered windows on both sides, and a
  // plank door on the aft wall. Set aft of the mast (its front face at
  // local x −1.4) so the masthead shrouds reach the abeam rails clean
  // past the house's front corners.
  part(toon, new THREE.BoxGeometry(6.4, 3.1, 5.0), C.plaster, shAt(-4.6, shipDeck + 1.55, 0), [0, SH_YAW, 0]);
  for (const side of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(7.0, 0.22, 3.1), C.terracotta, shAt(-4.6, shipDeck + 3.6, side * 1.28), [side * 0.42, SH_YAW, 0]);
  }
  part(toon, new THREE.BoxGeometry(7.0, 0.24, 0.5), C.terracottaDark, shAt(-4.6, shipDeck + 4.32, 0), [0, SH_YAW, 0]);
  for (const side of [-1, 1]) {
    for (const wx of [-6.0, -3.2]) {
      shutteredWindow(toon, glow, ...shAt(wx, shipDeck + 1.9, side * 2.52), side > 0 ? SH_YAW : SH_YAW + Math.PI, 1.15, 1.2, false);
    }
  }
  for (let p = -2; p <= 2; p++) {
    part(
      toon,
      new THREE.BoxGeometry(0.14, 1.7, 0.19),
      p % 2 === 0 ? C.timberDark : C.timber,
      shAt(-7.85, shipDeck + 0.95, p * 0.21),
      [0, SH_YAW, 0],
    );
  }
  // Moss grips the roof ridge and the buried starboard stern — the
  // hull has ridden this shelf for seasons (`low-poly.png`'s lived-in
  // weathering).
  part(toon, new THREE.IcosahedronGeometry(0.8, 0), C.moss, shAt(-4.6, shipDeck + 4.5, 0.4), [0.3, 0.7, 0], [2.0, 0.45, 0.9]);
  for (const [mx, my, mz] of [
    [-7.6, keelY + 2.6, 2.55],
    [-8.8, keelY + 3.1, 2.2],
    [-6.8, keelY + 3.4, 2.6],
    [-8.2, keelY + 1.9, 2.5],
  ] as const) {
    part(toon, new THREE.IcosahedronGeometry(0.7, 0), C.moss, shAt(mx, my, mz), [0, 0.5, 0.2], [1.7, 0.5, 1.3]);
  }

  // 5b-5 · The mainmast, crow's nest, yards and STRIPED SAILS — the
  // tavern-awning rust/cream stripes, the cove's shared dress code.
  part(toon, new THREE.CylinderGeometry(0.14, 0.24, 12.6, 7), C.timberDark, shAt(0.6, shipDeck + 6.3, 0));
  part(toon, new THREE.CylinderGeometry(0.3, 0.22, 0.6, 7), C.timber, shAt(0.6, shipDeck + 12.5, 0));
  beam(toon, shAt(0.6, shipDeck + 7.6, -3.4), shAt(0.6, shipDeck + 7.6, 3.4), 0.12, C.timberDark);
  part(toon, new THREE.CylinderGeometry(0.55, 0.42, 0.7, 7), C.timberDark, shAt(0.6, shipDeck + 8.8, 0));
  // The square sail: eight horizontal slats lashed down the mast's aft
  // side, shading the walk up to the deckhouse's fore wall — a striped
  // canopy-sail.
  for (let s = 0; s < 8; s++) {
    part(
      toon,
      new THREE.BoxGeometry(0.12, 0.55, 6.6),
      s % 2 === 0 ? C.rust : C.cream,
      shAt(0.3, shipDeck + 3.4 + s * 0.55, 0),
      [0, SH_YAW, 0],
    );
  }
  // The stern gaff rising off the deckhouse's aft ridge end, its smaller
  // striped sail hung beneath — both aft of the house's walls.
  beam(toon, shAt(-8.15, shipDeck + 4.6, 0), shAt(-9.9, shipDeck + 6.4, 0), 0.09, C.timberDark);
  for (let s = 0; s < 5; s++) {
    part(
      toon,
      new THREE.BoxGeometry(0.1, 0.5, 3.4),
      s % 2 === 0 ? C.rust : C.cream,
      shAt(-9.0, shipDeck + 3.15 + s * 0.5, 0),
      [0, SH_YAW, 0],
    );
  }
  // Rigging: shrouds to the gunwale rails (anchored at the rail caps),
  // a forestay to the bowsprit, a backstay to the gaff — the taut rope
  // silhouette of a working ship.
  for (const side of [-1, 1]) {
    for (const [gx, gz] of [
      [-1.5, 2.7],
      [2.5, 2.7],
    ] as const) {
      beam(toon, shAt(0.6, shipDeck + 12.2, 0), shAt(gx, shipDeck + 0.15, side * gz), 0.035, C.rope, 4);
    }
  }
  beam(toon, shAt(0.6, shipDeck + 12.4, 0), shAt(12.6, shipDeck + 1.8, 0), 0.04, C.rope, 4);
  beam(toon, shAt(0.6, shipDeck + 12.4, 0), shAt(-9.9, shipDeck + 6.2, 0), 0.04, C.rope, 4);
  // Pennants: the masthead streams rust, the gaff teal, the bowsprit
  // the island's blue — each mounted flush on its spar tip.
  part(toon, new THREE.ConeGeometry(0.42, 1.9, 4), C.rust, shAt(0.6, shipDeck + 13.1, 0), [-Math.PI / 2, SH_YAW, 0], [0.3, 1, 1]);
  part(toon, new THREE.ConeGeometry(0.34, 1.5, 4), C.teal, shAt(-9.9, shipDeck + 6.75, 0), [-Math.PI / 2, SH_YAW, 0], [0.3, 1, 1]);
  part(toon, new THREE.ConeGeometry(0.34, 1.5, 4), C.pennantBlue, shAt(13.0, shipDeck + 2.35, 0), [-Math.PI / 2, SH_YAW + 0.9, 0], [0.3, 1, 1]);
  // Lantern garlands: masthead → stern gaff over the deckhouse, and
  // bowsprit → starboard yardarm over the fore deck — the cove's string
  // lights, strung high enough that their sagging bulbs clear the deck.
  lanternGarland(toon, glow, shAt(0.6, shipDeck + 11.8, 0), shAt(-9.7, shipDeck + 6.5, 0), 6);
  lanternGarland(toon, glow, shAt(13.2, shipDeck + 2.0, 0), shAt(0.6, shipDeck + 7.6, -3.4), 5);

  // 5b-6 · The cannon battery: iron barrels poking the gunwale ports
  // fore and aft (the aft gun sits in the stern cockpit, clear of the
  // deckhouse's aft wall), brass rings at every port — the harbor's
  // guard.
  for (const side of [-1, 1]) {
    for (const cx of [4.2, 5.8, -8.4]) {
      part(toon, new THREE.CylinderGeometry(0.16, 0.2, 2.4, 7), C.iron, shAt(cx, shipDeck + 0.62, side * 2.9), [Math.PI / 2, SH_YAW, 0]);
      part(toon, new THREE.TorusGeometry(0.3, 0.07, 6, 10), C.brass, shAt(cx, shipDeck + 0.62, side * 2.8), [0, SH_YAW, 0]);
      part(toon, new THREE.BoxGeometry(0.7, 0.5, 1.4), C.timberDark, shAt(cx, shipDeck + 0.07, side * 2.1), [0, SH_YAW, 0]);
    }
  }

  // 5b-7 · Portholes along both hull sides — warm glows behind brass
  // rings at the mid-hull band, the lights of a lived-in hull.
  for (const side of [-1, 1]) {
    for (let w = 0; w < 4; w++) {
      const wx = 0.5 + w * 1.7;
      part(glow, new THREE.BoxGeometry(0.5, 0.5, 0.14), C.ember, shAt(wx, keelY + 2.6, side * 2.83), [0, SH_YAW, 0]);
      part(toon, new THREE.TorusGeometry(0.32, 0.06, 6, 10), C.brass, shAt(wx, keelY + 2.6, side * 2.82), [0, SH_YAW, 0]);
    }
  }

  // 5b-8 · Deck cargo & the rope ladder ashore — barrels and crates
  // lashed where the gun crews leave room (the centerline forward and
  // the deckhouse's forward shoulders), and the gangway down the cliff.
  barrel(toon, ...shAt(5.0, shipDeck, 0), 0.9);
  crate(toon, ...shAt(1.9, shipDeck, -1.7), 0.85, -0.2);
  barrel(toon, ...shAt(-0.6, shipDeck, 1.3), 0.8);
  crate(toon, ...shAt(-0.4, shipDeck, -1.5), 0.8, 0.35);
  // The anchor lashed to the port bow — stocked and ready, hugging the
  // prow cone's base chine (the cone tapers fast toward the stem, so
  // the shank rides its widest station; the port side keeps the anchor
  // clear of the rope ladder).
  beam(toon, shAt(6.3, keelY + 3.4, 2.6), shAt(6.3, keelY + 1.4, 2.9), 0.11, C.iron);
  beam(toon, shAt(5.9, keelY + 3.3, 3.0), shAt(6.7, keelY + 3.3, 2.35), 0.09, C.timberDark);
  part(toon, new THREE.ConeGeometry(0.22, 0.6, 4), C.iron, shAt(5.95, keelY + 1.45, 3.0), [0, 0, 0.7]);
  part(toon, new THREE.ConeGeometry(0.22, 0.6, 4), C.iron, shAt(6.62, keelY + 1.45, 2.5), [0, 0, -0.7]);
  // The rope ladder: off the starboard bow, down the cliff to the
  // north shore — a 9–12 m drop from deck to the beach rocks, the
  // ship's own gangway ashore. Both feet sample their bed, and two
  // flat mossy landing rocks hold the bottom rungs out of the sand.
  const ladTop = shAt(4.6, shipDeck - 0.1, -2.85);
  const ladTop2 = shAt(5.7, shipDeck - 0.1, -2.85);
  const footA = shAt(6.0, 0, -5.6);
  const footB = shAt(8.4, 0, -5.6);
  const ladBot: Vec3 = [footA[0], terrainHeight(footA[0], footA[2]) - 0.15, footA[2]];
  const ladBot2: Vec3 = [footB[0], terrainHeight(footB[0], footB[2]) - 0.15, footB[2]];
  for (const foot of [ladBot, ladBot2]) {
    part(
      toon,
      new THREE.IcosahedronGeometry(0.9, 0),
      C.stone,
      [foot[0], foot[1] + 0.25, foot[2]],
      [0.1, poiHash(foot[0], 9) * Math.PI, 0.08],
      [1.5, 0.5, 1.3],
    );
  }
  beam(toon, ladTop, ladBot, 0.04, C.rope, 4);
  beam(toon, ladTop2, ladBot2, 0.04, C.rope, 4);
  for (let r = 1; r <= 6; r++) {
    const t = r / 7;
    beam(
      toon,
      [
        ladTop[0] + (ladBot[0] - ladTop[0]) * t,
        ladTop[1] + (ladBot[1] - ladTop[1]) * t,
        ladTop[2] + (ladBot[2] - ladTop[2]) * t,
      ],
      [
        ladTop2[0] + (ladBot2[0] - ladTop2[0]) * t,
        ladTop2[1] + (ladBot2[1] - ladTop2[1]) * t,
        ladTop2[2] + (ladBot2[2] - ladTop2[2]) * t,
      ],
      0.045,
      C.timberDark,
      4,
    );
  }

  // 5b-9 · Colliders — five square pads stride the yawed hull strip
  // (the pier/roundel approximation discipline): the two aft pads
  // block the hull solid from keel to the plank tops (the embedded
  // half), the three forward pads are thin deck plates flush with
  // the planks so the deck reads landable while the bow's underside
  // stays flyable, and the deckhouse core gets its own block ending
  // at the ridge — nothing floats above a roof.
  const deckTop = shipDeck + 0.14;
  for (let k = 0; k < 5; k++) {
    const lx = -7.6 + k * 3.8;
    const aft = k < 2;
    const halfY = aft ? (deckTop - keelY) * 0.5 : 0.32;
    const cy = aft ? keelY + halfY : deckTop - 0.32;
    const c = shAt(lx, cy, 0);
    colliders.push({ pos: [c[0], c[1], c[2]], half: [3.5, halfY, 3.5] });
  }
  const dhc = shAt(-4.6, shipDeck + 2.0, 0);
  colliders.push({ pos: [dhc[0], dhc[1], dhc[2]], half: [2.6, 2.4, 2.6] });

  // =========================================================================
  // 5c · HARBOR DEFENSES & MOORINGS (`low-poly.png`'s cannon battery): a
  // two-gun emplacement on the south headland shelf, its terraced stone
  // parapet stepping down the seaward slope, powder barrels lashed
  // uphill — plus three mooring buoys riding the harbor water and taut
  // mooring ropes lashing the piers to their shore bollards and the
  // ship-house's bow to the beach. All static merged toon — no new
  // animated buckets, no colliders (terrain-walked dressing, the
  // barrel/crate discipline).
  // =========================================================================

  // 5c-1 · The headland battery: both guns share one bearing — the aim
  // yaw that carries (56.5, 217.6) toward the harbor channel mouth at
  // (44.5, 206.5) — and each beds on its own sampled shelf ground (the
  // headland slopes; the guns sit the way the slope sits them).
  const batAim = Math.atan2(-(206.5 - 217.6), 44.5 - 56.5);
  const bCos = Math.cos(batAim);
  const bSin = Math.sin(batAim);
  for (const [gx, gz] of [
    [55.6, 216.8],
    [57.6, 218.6],
  ] as const) {
    const gy = terrainHeight(gx, gz);
    const gAt = (lx: number, ly: number, lz: number): Vec3 => [
      gx + lx * bCos + lz * bSin,
      gy + ly,
      gz - lx * bSin + lz * bCos,
    ];
    // Timber carriage with disc wheels on the axle, a trunnion block,
    // then the iron barrel as a beam whose end points carry the gun's
    // natural elevation — no rotation math, just a rising line.
    part(toon, new THREE.BoxGeometry(2.2, 0.6, 1.1), C.timberDark, gAt(0, 0.45, 0), [0, batAim, 0]);
    for (const side of [-1, 1]) {
      part(toon, new THREE.CylinderGeometry(0.5, 0.5, 0.16, 8), C.timber, gAt(-0.3, 0.5, side * 0.78), [Math.PI / 2, batAim, 0]);
    }
    part(toon, new THREE.BoxGeometry(0.5, 0.5, 0.9), C.timber, gAt(0.1, 1.05, 0), [0, batAim, 0]);
    beam(toon, gAt(-0.55, 1.15, 0), gAt(1.75, 1.55, 0), 0.14, C.iron, 7);
    beam(toon, gAt(1.45, 1.49, 0), gAt(1.75, 1.55, 0), 0.19, C.brass, 7);
    part(toon, new THREE.SphereGeometry(0.18, 7, 6), C.iron, gAt(-0.78, 1.13, 0));
  }
  // The terraced parapet: bold stones arced around the battery's
  // seaward side (open only to the uphill east approach), each sampled
  // onto its own bed so the rampart steps down the headland slope the
  // way a real shore battery would. One station is left unstoned on
  // purpose: the arc opens into an embrasure at the guns' shared aim
  // bearing (the stones there would stand taller than the muzzles), so
  // the battery fires through its own wall's gap.
  const batCx = 56.6;
  const batCz = 217.7;
  // The aim bearing in the arc's atan2(z, x) degrees — the yaw's mirror.
  const batAimArc = (((-batAim * 180) / Math.PI) % 360 + 360) % 360;
  for (let s = 0; s < 8; s++) {
    const aDeg = 45 + s * 37.5;
    const dd = Math.abs(aDeg - batAimArc) % 360;
    if (Math.min(dd, 360 - dd) < 15) continue; // the embrasure
    const a = (aDeg * Math.PI) / 180;
    const px = batCx + 3.6 * Math.cos(a);
    const pz = batCz + 3.6 * Math.sin(a);
    const g = terrainHeight(px, pz);
    part(
      toon,
      new THREE.BoxGeometry(1.7, 1.15, 0.55),
      s % 2 === 0 ? C.stone : C.stoneDark,
      [px, g + 0.5, pz],
      [0, Math.atan2(-Math.cos(a), -Math.sin(a)), 0],
    );
  }
  // The powder store lashed uphill of the guns, clear of the parapet's
  // arc + a lantern post at the battery's south shoulder, its arm
  // swinging out over the wall.
  barrel(toon, 60.6, terrainHeight(60.6, 219.0), 219.0, 0.85);
  barrel(toon, 61.3, terrainHeight(61.3, 219.9), 219.9, 0.75);
  crate(toon, 60.6, terrainHeight(60.6, 220.7), 220.7, 0.9, 0.4);
  lanternPost(toon, glow, 60.3, terrainHeight(60.3, 219.8), 219.8, -1);

  // 5c-2 · Three mooring buoys riding the harbor water — cream drums
  // with rust bands half-swallowed by the sea, timber spars carrying
  // brass mooring rings and small blue pennants. Static toon: the sea
  // itself is the animation.
  for (const [bx, bz] of [
    [30, 196],
    [37.5, 191.5],
    [26, 201],
  ] as const) {
    part(toon, new THREE.CylinderGeometry(0.5, 0.5, 0.7, 8), C.cream, [bx, SEA_LEVEL - 0.15, bz]);
    part(toon, new THREE.CylinderGeometry(0.52, 0.52, 0.24, 8), C.rust, [bx, SEA_LEVEL + 0.28, bz]);
    part(toon, new THREE.CylinderGeometry(0.055, 0.07, 1.5, 6), C.timberDark, [bx, SEA_LEVEL + 1.0, bz]);
    part(toon, new THREE.TorusGeometry(0.16, 0.04, 5, 8), C.brass, [bx, SEA_LEVEL + 1.78, bz], [Math.PI / 2, 0, 0]);
    part(toon, new THREE.ConeGeometry(0.22, 0.7, 4), C.pennantBlue, [bx, SEA_LEVEL + 2.15, bz], [-Math.PI / 2, batAim, 0], [0.3, 1, 1]);
  }

  // 5c-3 · Shore bollards & the mooring ropes: a stubbed timber post
  // with a cross pin, and one taut rope per landing — pier one's spring
  // line, pier two's line down from the headland bollard above its
  // south end (the shore there is all water — the mooring crosses the
  // shallows to the pier's corner), and the ship-house's own bow line
  // down to a stake in the north beach.
  const bollard = (bx: number, bz: number): number => {
    const h = terrainHeight(bx, bz);
    beam(toon, [bx, h - 0.2, bz], [bx, h + 0.95, bz], 0.16, C.timberDark);
    beam(toon, [bx - 0.3, h + 0.8, bz], [bx + 0.3, h + 0.8, bz], 0.07, C.timber);
    return h + 0.85;
  };
  const b1 = bollard(43.5, 209);
  beam(toon, [43.5, b1, 209], [42.0, pierY + 0.2, 207.4], 0.045, C.rope, 5);
  const b2 = bollard(52.5, 221);
  beam(toon, [52.5, b2, 221], [46.2, pierY + 0.2, 228.0], 0.045, C.rope, 5);
  const b3 = bollard(49, 191);
  beam(toon, [49, b3, 191], shAt(9.4, keelY + 3.0, 0), 0.05, C.rope, 5);

  // =========================================================================
  // 6 · CANYON STONE FLY-THROUGH ARCH & WATERWHEEL MILL (z = 148)
  // =========================================================================
  const az = 148;
  const ax = cx(az);
  const archSpanR = 14.5;
  const archBaseY = SEA_LEVEL;

  // Sculpted crystalline cliff-rock abutments anchoring the arch into both canyon walls
  for (const side of [-1, 1]) {
    const abX = ax + side * archSpanR;
    part(toon, new THREE.DodecahedronGeometry(4.2, 0), C.stoneDark, [
      abX + side * 1.4,
      archBaseY + 1.4,
      az,
    ], [0.15, side * 0.4, -side * 0.12], [1.45, 1.55, 1.18]);
    part(toon, new THREE.IcosahedronGeometry(3.4, 0), C.stone, [
      abX + side * 3.8,
      archBaseY + 3.2,
      az + 0.6,
    ], [0.22, -0.3, side * 0.2], [1.6, 1.7, 1.25]);
    part(toon, new THREE.IcosahedronGeometry(2.8, 0), C.stoneLight, [
      abX - side * 0.8,
      archBaseY + 0.4,
      az - 1.1,
    ], [-0.18, 0.5, 0], [1.2, 1.1, 1.15]);
  }
  const archSegs = 15;
  for (let v = 0; v < archSegs; v++) {
    const theta = Math.PI * ((v + 0.5) / archSegs);
    const vx = ax - Math.cos(theta) * archSpanR;
    const vy = archBaseY + 3.2 + Math.sin(theta) * 13.2;
    const isKey = v === 7;
    part(
      toon,
      new THREE.BoxGeometry(isKey ? 2.8 : 2.45, isKey ? 2.6 : 2.05, 3.9),
      v % 2 === 0 ? C.stone : C.stoneLight,
      [vx, vy, az],
      [0, 0, theta - Math.PI * 0.5],
    );
  }

  const millX = ax - archSpanR - 4.4;
  const millY = Math.max(SEA_LEVEL + 1.2, terrainHeight(millX, az + 4));
  const millZ = az + 4;
  rockyCliffFoundation(toon, millX, millY + 0.15, millZ, 9.2, 10.2, 8.2, 131);
  part(toon, new THREE.BoxGeometry(7.0, 4.8, 7.8), C.plaster, [
    millX,
    millY + 2.6,
    millZ,
  ]);
  stoneMasonryAccents(toon, millX, millY + 0.2, millZ, 7.0, 4.8, 7.8, 139);
  part(toon, new THREE.BoxGeometry(7.35, 0.3, 8.15), C.timberDark, [
    millX,
    millY + 2.6,
    millZ,
  ]);
  shingledGableRoof(toon, millX, millY + 5.0, millZ, 7.2, 8.0, 3.3, C.plaster);
  stoneChimney(toon, sheer, millX - 2.1, millY + 6.2, az + 2.2, 2.6);
  // North & south architectural details so the Mill reads richly from upstream & downstream!
  archedStoneDoorway(toon, millX - 1.1, millY + 0.2, millZ - 3.92, Math.PI, 1.35, 2.25);
  shutteredWindow(toon, glow, millX + 1.55, millY + 2.95, millZ - 3.92, Math.PI, 1.15, 1.2, true);
  shutteredWindow(toon, glow, millX, millY + 3.0, millZ + 3.92, 0, 1.25, 1.25, true);
  shutteredWindow(toon, glow, millX + 3.52, millY + 2.75, millZ, Math.PI / 2, 1.2, 1.25, true);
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

  const mustMerge = mustMergeBuckets;

  return {
    toon: mustMerge(toon),
    flags: mustMerge(flags),
    falls: mustMerge(falls),
    glow: mustMerge(glow),
    sheer: mustMerge(sheer),
    shafts: mergeBucket(shafts),
    skiff: buildSkiffGeometry(),
    wheel: buildWaterwheelGeometry(),
    colliders,
    archX: millX + 4.4,
    archY: SEA_LEVEL + 1.65,
    beaconFlamePos: [lx, ly + beaconH + 1.95, lz],
  };
}

// =========================================================================
// B3 · PER-WORLD LANDMARKS for the streamed worlds (plan Tasks 26–29):
// Canopyreach's world-tree temple & rope-bridge canopy walk, Sunspire's
// domed bazaar, Frostfjord's stilt village, Starfall's lantern bridges.
// Each build keeps the category-bucket discipline above — a handful of
// merged toon/glow/flags draws plus static landable colliders — but is
// dressed from the world's OWN palette (lib/worlds stays the single
// color truth) and placed by a deterministic poiHash ring-search that
// samples terrainHeight for the ACTIVE world. The store's world jump
// swaps the terrain math before worldIndex updates, so a build memoized
// on worldIndex samples the island it renders; every revisit of the
// same absolute index rebuilds the identical landmark, while each new
// cycle of the roster re-rolls its seed and placement.
// =========================================================================

/** One streamed world's landmark build — buildAllLandmarks' bucket
 *  shape, with the buckets a given world may not use left null. */
interface WorldLandmarks {
  toon: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
  flags: THREE.BufferGeometry | null;
  falls: THREE.BufferGeometry | null;
  sheer: THREE.BufferGeometry | null;
  colliders: ColliderSpec[];
}

/** Merge one category bucket, tolerating an empty one — a world with
 *  no waterfall, say, simply renders no waterfall draw. */
function mergeBucket(arr: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  return arr.length ? mustMergeBuckets(arr) : null;
}

/** Two-tone mix as a css color string for `part` — the palette
 *  endpoints stay the color truth; this only shades between them (the
 *  jitterTint idea from lib/props, at build time). */
function mixHex(a: string, b: string, t: number): string {
  return new THREE.Color(a).lerp(new THREE.Color(b), t).getStyle();
}

/** The roster slot for an absolute world index (cycle-aware). */
function worldSlot(worldIndex: number): number {
  return ((worldIndex % WORLDS.length) + WORLDS.length) % WORLDS.length;
}

/** Route an absolute world index to its landmark build (Tasks 26–29).
 *  Streamed roster-slot-0 Firstlights keep their scatter-only look. */
function buildWorldLandmarks(worldIndex: number): WorldLandmarks | null {
  const world = resolveWorld(worldIndex);
  const slot = worldSlot(worldIndex);
  if (slot === 1) return buildCanopyreachLandmarks(world);
  if (slot === 2) return buildSunspireLandmarks(world);
  if (slot === 3) return buildFrostfjordLandmarks(world);
  if (slot === 4) return buildStarfallLandmarks(world);
  return null;
}

// =========================================================================
// B3-1 · CANOPYREACH — The World-Tree Temple & Rope-Bridge Canopy Walk
// (PAINTED DAY §8 · Honeylight's amber afternoon: temple stone from
// the island's cliff strata, jade cenotes its water, torch light its
// sun, all timber one trailEdge tone). A colossal buttressed world
// tree rises ~80 m
// straight through a three-tier mossy stone temple; a square timber
// walk rings its bole 30 m up, and two dead-level rope bridges stride
// out along the cardinal rays to satellite tree platforms — sized so
// the whole composition reads as a silhouette from 1–2 km out on the
// 3 km spawn descent.
// =========================================================================

/** Deterministic Canopyreach placement — the shared site search with
 *  the jungle temple's tuning (a gentle mid-island shelf). The search
 *  itself + every slot's tuning live in lib/poi-sites.ts (the single
 *  truth the far-field scatter also guards against). */
function canopyreachPlacement(world: ResolvedWorld): {
  x: number;
  z: number;
  base: number;
} {
  return streamedPlacement(world, 1);
}

function buildCanopyreachLandmarks(world: ResolvedWorld): WorldLandmarks {
  const pal = world.palette;
  // The world's own tones — single color truth: temple stone is the
  // island's cliff slate, the canopy its trees, lanterns its sun, all
  // timber one trailEdge tone.
  const stone = pal.terrain.cliffSlate;
  const stoneDeep = pal.terrain.cliffDeep;
  const stoneWarm = pal.terrain.cliffWarm;
  const canopyDeep = pal.trees.canopy;
  const canopySun = pal.trees.accent;
  const moss = pal.terrain.meadowSun;
  const jade = pal.water.mid;
  const torch = pal.lights.sun;
  const timber = pal.terrain.trailEdge;

  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const flags: THREE.BufferGeometry[] = [];
  const colliders: ColliderSpec[] = [];

  const spot = canopyreachPlacement(world);
  const tx = spot.x;
  const tz = spot.z;
  const by = spot.base; // temple floor datum (skirts buried below)
  const yD = by + 30; // canopy-walk deck datum

  // The four cardinal rays the bridges and deck rails are laid along
  // (colliders are axis-aligned cuboids, so the walks are too — the
  // pier discipline).
  const CARD: Vec3[] = [
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
  ];

  // =========================================================================
  // 1 · SATELLITE SITES — resolved first so the ring deck knows which
  // sides carry bridges. Two distinct cardinals (poiHash-chosen); each
  // site is searched along its ray for ground that sits a good 16 m
  // under the walk (the platform tree needs bole to stand on), keeping
  // clear of the portal basin and the spawn column.
  // =========================================================================
  const c0 = Math.floor(poiHash(world.seed, 41) * 4);
  const c1v = (c0 + 1 + Math.floor(poiHash(world.seed, 42) * 3)) % 4;
  const satellites: Array<{
    side: number;
    x: number;
    z: number;
    g: number;
    span: number;
  }> = [];
  for (const c of [c0, c1v]) {
    const span = 42 + poiHash(world.seed, 43 + c) * 20;
    const reach = 8.9 + span + 3.4;
    let side = c;
    let x = tx + CARD[c][0] * reach;
    let z = tz + CARD[c][2] * reach;
    let g = terrainHeight(x, z);
    const siteOkay =
      (gg: number) => gg <= yD - 16 && gg >= SEA_LEVEL - 14;
    if (!siteOkay(g) || Math.hypot(x, z + 62) < 34 ||
        Math.hypot(x - BOTTOM_PORTAL.x, z - BOTTOM_PORTAL.z) < 58) {
      for (const alt of [(c + 2) % 4, (c + 1) % 4, (c + 3) % 4]) {
        const ax = tx + CARD[alt][0] * reach;
        const az = tz + CARD[alt][2] * reach;
        const ag = terrainHeight(ax, az);
        if (
          siteOkay(ag) &&
          Math.hypot(ax, az + 62) >= 34 &&
          Math.hypot(ax - BOTTOM_PORTAL.x, az - BOTTOM_PORTAL.z) >= 58
        ) {
          side = alt;
          x = ax;
          z = az;
          g = ag;
          break;
        }
      }
      // No ray qualifies: keep the seeded site — a tall stilt-tree over
      // the lagoon shallows reads fine in a jungle.
    }
    satellites.push({ side, x, z, g, span });
  }
  // If both walks resolved onto the same deck side, swing the second
  // to the opposite ray — one bridge per side, always.
  if (satellites[1].side === satellites[0].side) {
    const s = satellites[1];
    const opp = (satellites[0].side + 2) % 4;
    const reach = 8.9 + s.span + 3.4;
    s.side = opp;
    s.x = tx + CARD[opp][0] * reach;
    s.z = tz + CARD[opp][2] * reach;
    s.g = terrainHeight(s.x, s.z);
  }

  // =========================================================================
  // 2 · THE WORLD TREE — a colossal buttressed banyan carrying the
  // temple on its roots and the walk on its bole.
  // =========================================================================
  // 2a) Seven flared buttress roots knuckled into the shelf.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.35;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    beam(
      toon,
      [tx + ca * 8.2, by + 0.3, tz + sa * 8.2],
      [tx + ca * 2.9, by + 9.5, tz + sa * 2.9],
      1.35,
      stoneDeep,
      6,
    );
    part(
      toon,
      new THREE.IcosahedronGeometry(1.2, 0),
      mixHex(stoneDeep, stoneWarm, 0.5),
      [tx + ca * 7.7, by + 0.5, tz + sa * 7.7],
    );
  }
  // 2b) The bole: three tapered sections to ~58 m, timber above the
  // mossy root collar, all sharing the temple's axis.
  part(
    toon,
    new THREE.CylinderGeometry(3.0, 4.4, 21, 9),
    timber,
    [tx, by + 10.5, tz],
  );
  part(
    toon,
    new THREE.CylinderGeometry(2.3, 3.0, 20, 9),
    timber,
    [tx, by + 31, tz],
  );
  part(
    toon,
    new THREE.CylinderGeometry(1.6, 2.3, 17, 9),
    timber,
    [tx, by + 49.5, tz],
  );
  colliders.push({ pos: [tx, by + 29, tz], half: [3.2, 29, 3.2] });
  // 2c) Six mighty boughs sweeping out from the crown of the bole.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.5;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const reach = 9 + (i % 2) * 3.5;
    beam(
      toon,
      [tx + ca * 2.0, by + 50 + (i % 3) * 2.2, tz + sa * 2.0],
      [tx + ca * reach, by + 61 + (i % 3) * 3, tz + sa * reach],
      0.9,
      timber,
      7,
    );
  }
  // 2d) The crown: twelve deep-to-sunlit icosahedron clusters, ~80 m
  // up — the silhouette the descent reads first.
  const crownClusters: Array<[number, number, number, number, number]> = [
    [0, 74, 0, 10.5, 0.45],
    [7.5, 70, 2.5, 7.5, 0.6],
    [-8, 69, -1.5, 8, 0.5],
    [2.5, 71, -9, 7, 0.65],
    [-3, 68, 8.5, 7.5, 0.55],
    [12, 64, -6, 5.5, 0.7],
    [-12.5, 65, 5, 5.5, 0.6],
    [6, 63, 12, 5, 0.75],
    [-7, 62, -11, 4.8, 0.65],
    [0, 79, 0, 6.5, 0.8],
    [4.5, 76, 4, 4.5, 0.85],
    [-4, 77, -3.5, 4, 0.9],
  ];
  for (const [dx, dy, dz, r, tone] of crownClusters) {
    part(
      toon,
      new THREE.IcosahedronGeometry(r, 1),
      mixHex(canopyDeep, canopySun, tone),
      [tx + dx, by + dy, tz + dz],
      undefined,
      [1, 0.82, 1],
    );
  }
  // 2e) Hanging jungle vines dangle from the crown's rim.
  for (let i = 0; i < 7; i++) {
    const a = poiHash(world.seed, 70 + i) * Math.PI * 2;
    const rad = 11 + poiHash(world.seed, 80 + i) * 5;
    const drop = 5 + poiHash(world.seed, 90 + i) * 5;
    const vx = tx + Math.cos(a) * rad;
    const vz = tz + Math.sin(a) * rad;
    beam(
      toon,
      [vx, by + 62, vz],
      [vx, by + 62 - drop, vz],
      0.07,
      mixHex(moss, canopyDeep, 0.4),
      4,
    );
    part(
      toon,
      new THREE.IcosahedronGeometry(0.4, 0),
      moss,
      [vx, by + 61.4 - drop, vz],
    );
  }

  // =========================================================================
  // 3 · THE WORLD-TREE TEMPLE — three terraced stone rings stepping up
  // the trunk's root collar, mossy and half-swallowed by the jungle.
  // =========================================================================
  // 3a) Buried skirt walls + corner boulders settle the tiers into the
  // shelf (the rockyCliffFoundation idea, ring-shaped).
  for (const s of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(27.8, 7, 1.5), stoneDeep, [
      tx,
      by - 3.2,
      tz + s * 13.35,
    ]);
    part(toon, new THREE.BoxGeometry(1.5, 7, 25.2), stoneDeep, [
      tx + s * 13.35,
      by - 3.2,
      tz,
    ]);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      part(
        toon,
        new THREE.IcosahedronGeometry(2.4, 0),
        mixHex(stoneDeep, stoneWarm, 0.4),
        [tx + sx * 12.6, by - 1, tz + sz * 12.6],
      );
    }
  }
  // 3b) The three tier rings — hollow squares the trunk rises through,
  // outer edges stepping in 27 → 23 → 19, walls of temple stone.
  const tiers: Array<[number, number, number, number]> = [
    // [outerHalf, wallThick, height, centerY]
    [13.5, 7, 1.5, 0.75],
    [11.5, 5, 1.4, 2.2],
    [9.5, 2.7, 1.3, 3.55],
  ];
  for (const [outer, thick, h, cy] of tiers) {
    const inner = outer - thick;
    const mid = (outer + inner) * 0.5;
    const tone = cy < 2 ? stone : mixHex(stone, stoneWarm, 0.35);
    for (const s of [-1, 1]) {
      part(toon, new THREE.BoxGeometry(outer * 2, h, thick), tone, [
        tx,
        by + cy,
        tz + s * mid,
      ]);
      part(toon, new THREE.BoxGeometry(thick, h, inner * 2), tone, [
        tx + s * mid,
        by + cy,
        tz,
      ]);
    }
    // Tier colliders: four ring runs per tier (the hollow stays hollow
    // — the root collar's moss floor is walkable ground, not a lid).
    colliders.push({ pos: [tx, by + cy, tz + mid], half: [outer, h / 2, thick / 2] });
    colliders.push({ pos: [tx, by + cy, tz - mid], half: [outer, h / 2, thick / 2] });
    colliders.push({ pos: [tx + mid, by + cy, tz], half: [thick / 2, h / 2, inner] });
    colliders.push({ pos: [tx - mid, by + cy, tz], half: [thick / 2, h / 2, inner] });
  }
  // 3c) Three short stair runs climb the south face, one per tier —
  // each run's steps stack on the ring walk below it.
  const stairRuns: Array<[number, number, number, number, number]> = [
    // [stepW, stepH, stepD, zStart, yBaseTop]
    [5.2, 0.75, 0.85, 15.1, 0],
    [4.6, 0.7, 0.75, 12.6, 1.5],
    [4.0, 0.65, 0.7, 10.9, 2.9],
  ];
  for (const [w, sh, sd, z0, yb] of stairRuns) {
    for (let i = 0; i < 2; i++) {
      const sy = by + yb + sh * (0.5 + i);
      const szz = tz + z0 - sd * (0.5 + i);
      part(
        toon,
        new THREE.BoxGeometry(w, sh, sd),
        mixHex(stone, stoneWarm, 0.3),
        [tx, sy, szz],
      );
      colliders.push({ pos: [tx, sy, szz], half: [w / 2, sh / 2, sd / 2] });
    }
  }
  // 3d) Moss courses creep along every tier's outer lip.
  for (const [outer, , , cy] of tiers) {
    const h = 0.16;
    for (const s of [-1, 1]) {
      part(toon, new THREE.BoxGeometry(outer * 2 + 0.4, h, 0.55), moss, [
        tx,
        by + cy + 0.75 + h,
        tz + s * (outer - 0.28),
      ]);
      part(toon, new THREE.BoxGeometry(0.55, h, outer * 2 + 0.4), moss, [
        tx + s * (outer - 0.28),
        by + cy + 0.75 + h,
        tz,
      ]);
    }
  }
  // 3e) The pillar colonnade on the top walk: eight mossy columns,
  // two broken, with lintel beams spanning the long sides.
  const pillarRing: Array<[number, number, number]> = [
    [8.15, 0, 8.15],
    [-8.15, 0, -8.15],
    [8.15, 0, -8.15],
    [-8.15, 0, 8.15],
    [8.15, 0, 0],
    [-8.15, 0, 0],
    [0, 0, 8.15],
    [0, 0, -8.15],
  ];
  pillarRing.forEach(([dx, , dz], i) => {
    const broken = i === 4 || i === 6;
    const h = broken ? 1.7 : 4.6;
    part(
      toon,
      new THREE.CylinderGeometry(0.42, 0.52, h, 7),
      mixHex(stone, stoneWarm, 0.25),
      [tx + dx, by + 4.2 + h / 2, tz + dz],
    );
    if (broken) {
      part(toon, new THREE.IcosahedronGeometry(0.5, 0), moss, [
        tx + dx,
        by + 4.2 + h + 0.15,
        tz + dz,
      ]);
    } else {
      part(toon, new THREE.BoxGeometry(1.2, 0.3, 1.2), stoneWarm, [
        tx + dx,
        by + 4.2 + h + 0.15,
        tz + dz,
      ]);
    }
  });
  for (const s of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(9.4, 0.55, 0.7), stoneWarm, [
      tx,
      by + 9.35,
      tz + s * 8.15,
    ]);
    part(toon, new THREE.BoxGeometry(0.7, 0.55, 9.4), stoneWarm, [
      tx + s * 8.15,
      by + 9.35,
      tz,
    ]);
  }
  // 3f) The jade cenote — a sunken pool on the second tier's NE corner
  // (the mockup's jade cenote, as temple furniture).
  part(toon, new THREE.CylinderGeometry(1.85, 2.05, 0.8, 8), stone, [
    tx + 9.8,
    by + 3.3,
    tz + 9.8,
  ]);
  part(toon, new THREE.CylinderGeometry(1.62, 1.62, 0.5, 8), jade, [
    tx + 9.8,
    by + 3.15,
    tz + 9.8,
  ]);
  // 3g) Freestanding mossy gateway arch on the south approach,
  // flanked by fallen blocks.
  archedStoneDoorway(toon, tx, by + 0.2, tz + 17.6, 0, 2.2, 3.6);
  for (const s of [-1, 1]) {
    part(
      toon,
      new THREE.IcosahedronGeometry(1.2, 0),
      mixHex(stoneDeep, stoneWarm, 0.45),
      [tx + s * 3.4, by + 0.5, tz + 17.4],
    );
  }
  // 3h) Torch lanterns on the temple's four corners + trade goods
  // scattered across the walks (jade-glazed amphora, crates, barrel).
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      lanternPost(
        toon,
        glow,
        tx + sx * 12.3,
        by + 1.5,
        tz + sz * 12.3,
        -sx,
        torch,
      );
    }
  }
  crate(toon, tx - 7.7, by + 4.2, tz + 3.2, 1.1, 0.4);
  amphora(toon, tx + 7.7, by + 4.2, tz - 3.5, jade);
  barrel(toon, tx - 3.2, by + 4.2, tz - 7.6, 0.9);
  amphora(toon, tx - 11.8, by + 1.5, tz - 4.2, jade);

  // =========================================================================
  // 4 · THE CANOPY WALK — a square timber ring 30 m up the bole, rope-
  // railed, with two rope bridges striding to the satellite platforms.
  // =========================================================================
  // 4a) Deck slabs (square ring, outer half 8.9 → inner half 6.3).
  for (const s of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(17.8, 0.42, 2.6), timber, [
      tx,
      yD,
      tz + s * 7.6,
    ]);
    part(toon, new THREE.BoxGeometry(2.6, 0.42, 12.6), timber, [
      tx + s * 7.6,
      yD,
      tz,
    ]);
  }
  colliders.push({ pos: [tx, yD, tz + 7.6], half: [8.9, 0.21, 1.3] });
  colliders.push({ pos: [tx, yD, tz - 7.6], half: [8.9, 0.21, 1.3] });
  colliders.push({ pos: [tx + 7.6, yD, tz], half: [1.3, 0.21, 6.3] });
  colliders.push({ pos: [tx - 7.6, yD, tz], half: [1.3, 0.21, 6.3] });
  // 4b) Four diagonal struts brace the ring into the bole.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    beam(
      toon,
      [tx + ca * 6.4, yD - 0.1, tz + sa * 6.4],
      [tx + ca * 2.7, yD + 4.6, tz + sa * 2.7],
      0.3,
      timber,
      6,
    );
  }
  // 4c) Rope rails around the ring — posts every ~4.3 m, twin ropes,
  // with a bridge mouth left open on the two bridged sides.
  for (let side = 0; side < 4; side++) {
    const d = CARD[side];
    const bridged = satellites.some((s) => s.side === side);
    const lineX = tx + d[0] * 8.55;
    const lineZ = tz + d[2] * 8.55;
    const axx = d[2];
    const axz = -d[0];
    const postAt = (a: number) => {
      part(
        toon,
        new THREE.CylinderGeometry(0.1, 0.13, 1.15, 6),
        timber,
        [lineX + axx * a, yD + 0.785, lineZ + axz * a],
      );
    };
    // Corner posts live on the east & west sides only (one per corner).
    if (side % 2 === 0) {
      postAt(-8.55);
      postAt(8.55);
    }
    postAt(-8.55 / 2);
    postAt(8.55 / 2);
    if (!bridged) postAt(0);
    const runs: Array<[number, number]> = bridged
      ? [
          [-8.55, -1.35],
          [1.35, 8.55],
        ]
      : [[-8.55, 8.55]];
    for (const [a0, a1] of runs) {
      for (const ry of [yD + 0.76, yD + 1.26]) {
        beam(
          toon,
          [lineX + axx * a0, ry, lineZ + axz * a0],
          [lineX + axx * a1, ry, lineZ + axz * a1],
          0.04,
          C.rope,
          4,
        );
      }
    }
  }
  // 4d) Pennants flutter from the four corner posts (the bridge
  // pennant shape, in the world's own accent tones).
  const pennantTones = [canopySun, C.brass, C.cream, pal.terrain.sand];
  let pi = 0;
  for (const cz of [-8.55, 8.55]) {
    for (const cx of [-8.55, 8.55]) {
      part(
        toon,
        new THREE.CylinderGeometry(0.03, 0.03, 0.55, 4),
        timber,
        [tx + cx, yD + 1.63, tz + cz],
      );
      part(
        flags,
        new THREE.ConeGeometry(0.48, 1.35, 3),
        pennantTones[pi++ % pennantTones.length],
        [tx + cx, yD + 1.15, tz + cz],
        [Math.PI, 0, 0],
        [1, 1, 0.12],
      );
    }
  }

  // =========================================================================
  // 5 · THE ROPE BRIDGES & SATELLITE TREE PLATFORMS — dead-level plank
  // walks (the pier discipline: flat planks, one flush cuboid per
  // span) striding out to tree-crown platforms under their canopies.
  // =========================================================================
  for (const s of satellites) {
    const d = CARD[s.side];
    const isX = d[0] !== 0;
    // The walk marches OUTWARD along the ray: uStart is the deck edge
    // on the SATELLITE'S side (the ring deck spans ±8.9 on both
    // axes), dirU signs the march, and every box size stays positive —
    // the span is s.span long by construction (reach = 8.9 + span +
    // 3.4), so uAt(1) meets the platform's near edge exactly.
    const dirU = isX ? d[0] : d[2];
    const uStart = (isX ? tx : tz) + dirU * 8.9;
    const L = s.span; // positive span length
    const mid = uStart + dirU * (L * 0.5);
    const fixed = isX ? tz : tx; // the walk's cross-axis line
    const uAt = (t: number) => uStart + dirU * t * L;

    // 5a) The bridge: twin stringers, alternating planks, rope rails.
    for (const o of [-0.85, 0.85]) {
      part(
        toon,
        new THREE.BoxGeometry(isX ? L : 0.22, 0.3, isX ? 0.22 : L),
        timber,
        isX ? [mid, yD - 0.2, fixed + o] : [fixed + o, yD - 0.2, mid],
      );
    }
    const steps = Math.max(4, Math.floor(L / 0.82));
    for (let k = 0; k < steps; k++) {
      const u = uAt((k + 0.5) / steps);
      part(
        toon,
        new THREE.BoxGeometry(isX ? 0.7 : 2.2, 0.12, isX ? 2.2 : 0.7),
        timber,
        isX ? [u, yD - 0.06, fixed] : [fixed, yD - 0.06, u],
      );
    }
    // Rails: posts at the mouths and every ~7 planks (~5.7 m), twin
    // ropes per side spanning post to post.
    const railPosts: number[] = [0];
    for (let k = 7; k < steps - 2; k += 7) railPosts.push(k);
    railPosts.push(steps - 1);
    for (const o of [-1.05, 1.05]) {
      for (const k of railPosts) {
        const u = uAt((k + 0.5) / steps);
        part(
          toon,
          new THREE.CylinderGeometry(0.09, 0.11, 1.15, 6),
          timber,
          isX ? [u, yD + 0.575, fixed + o] : [fixed + o, yD + 0.575, u],
        );
      }
      for (let i = 0; i + 1 < railPosts.length; i++) {
        const ua = uAt((railPosts[i] + 0.5) / steps);
        const ub = uAt((railPosts[i + 1] + 0.5) / steps);
        for (const ry of [yD + 0.55, yD + 1.02]) {
          beam(
            toon,
            isX ? [ua, ry, fixed + o] : [fixed + o, ry, ua],
            isX ? [ub, ry, fixed + o] : [fixed + o, ry, ub],
            0.035,
            C.rope,
            4,
          );
        }
      }
    }
    // One flat cuboid spans the walk, top flush with the planks.
    colliders.push(
      isX
        ? { pos: [mid, yD - 0.34, fixed], half: [L / 2 + 0.3, 0.34, 1.25] }
        : { pos: [fixed, yD - 0.34, mid], half: [1.25, 0.34, L / 2 + 0.3] },
    );

    // 5b) The satellite tree: a straight timber bole from its ground
    // to 10 m over the walk, root knuckles, boughs and a five-cluster
    // crown shading the platform.
    const trunkTop = yD + 10;
    const trunkH = trunkTop - s.g;
    part(
      toon,
      new THREE.CylinderGeometry(1.15, 1.9, trunkH, 8),
      timber,
      [s.x, s.g + trunkH * 0.5, s.z],
    );
    colliders.push({
      pos: [s.x, s.g + trunkH * 0.5, s.z],
      half: [1.5, trunkH * 0.5, 1.5],
    });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + s.side;
      part(
        toon,
        new THREE.IcosahedronGeometry(1.0, 0),
        mixHex(timber, stoneDeep, 0.4),
        [
          s.x + Math.cos(a) * 2.4,
          s.g + 0.3,
          s.z + Math.sin(a) * 2.4,
        ],
      );
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      beam(
        toon,
        [s.x + Math.cos(a) * 1.1, trunkTop - 3, s.z + Math.sin(a) * 1.1],
        [s.x + Math.cos(a) * 6.5, trunkTop + 1.5, s.z + Math.sin(a) * 6.5],
        0.5,
        timber,
        6,
      );
    }
    const satClusters: Array<[number, number, number, number, number]> = [
      [0, 13.5, 0, 5.6, 0.55],
      [5.2, 10.5, 1.6, 4.2, 0.7],
      [-4.8, 10.8, -2.4, 4.4, 0.6],
      [1.6, 10.6, -5.4, 3.8, 0.75],
      [-1.8, 9.8, 5.0, 4.0, 0.65],
    ];
    for (const [dx, dy, dz, r, tone] of satClusters) {
      part(
        toon,
        new THREE.IcosahedronGeometry(r, 1),
        mixHex(canopyDeep, canopySun, tone),
        [s.x + dx, yD + 2 + dy, s.z + dz],
        undefined,
        [1, 0.82, 1],
      );
    }

    // 5c) The platform deck + rails on the three sides away from the
    // bridge mouth (the mouth faces the temple), with a torch lantern
    // and a festoon garland across the outer rail.
    part(toon, new THREE.BoxGeometry(6.4, 0.4, 6.4), timber, [
      s.x,
      yD,
      s.z,
    ]);
    colliders.push({ pos: [s.x, yD - 0.2, s.z], half: [3.2, 0.4, 3.2] });
    const mouth = (s.side + 2) % 4;
    for (let j = 0; j < 4; j++) {
      if (j === mouth) continue;
      const e = CARD[j];
      const lineX = s.x + e[0] * 2.9;
      const lineZ = s.z + e[2] * 2.9;
      const jxx = e[2];
      const jzz = -e[0];
      for (const a of [-2.7, 0, 2.7]) {
        part(
          toon,
          new THREE.CylinderGeometry(0.09, 0.12, 1.15, 6),
          timber,
          [lineX + jxx * a, yD + 0.785, lineZ + jzz * a],
        );
      }
      for (const ry of [yD + 0.76, yD + 1.26]) {
        beam(
          toon,
          [lineX - jxx * 2.7, ry, lineZ - jzz * 2.7],
          [lineX + jxx * 2.7, ry, lineZ + jzz * 2.7],
          0.04,
          C.rope,
          4,
        );
      }
    }
    const axx = d[2];
    const axz = -d[0];
    lanternPost(
      toon,
      glow,
      s.x + d[0] * 2.35 - axx * 2.35,
      yD + 0.2,
      s.z + d[2] * 2.35 - axz * 2.35,
      1,
      torch,
    );
    lanternGarland(
      toon,
      glow,
      [
        s.x + d[0] * 2.7 - axx * 2.7,
        yD + 1.3,
        s.z + d[2] * 2.7 - axz * 2.7,
      ],
      [
        s.x + d[0] * 2.7 + axx * 2.7,
        yD + 1.3,
        s.z + d[2] * 2.7 + axz * 2.7,
      ],
      6,
      torch,
    );
  }

  return {
    toon: mustMergeBuckets(toon),
    glow: mergeBucket(glow),
    flags: mergeBucket(flags),
    falls: null,
    sheer: null,
    colliders,
  };
}

// =========================================================================
// B3-2 · SUNSPIRE — The Turquoise-Domed Bazaar & Obelisk Avenue
// (PAINTED DAY §8 · Terramar's fresh morning: bazaar stone from the
// island's cliff strata, domes its water turquoise, sails its
// snow-paper, all timber one trailEdge tone). An octagonal sandstone
// plaza
// carries a great domed rotunda with two flanking pavilions, striped
// market stalls and a shimmering oasis pool; a 90 m avenue of
// turquoise-banded obelisks between low knee walls marches away along
// one cardinal ray, under a wind-sail gate. The domes are the
// silhouette the descent reads first — desert-blue crowns on red
// sandstone.
// =========================================================================

function buildSunspireLandmarks(world: ResolvedWorld): WorldLandmarks {
  const pal = world.palette;
  // The world's own tones — single color truth: the bazaar is carved
  // from the island's own cliff stone, its domes glazed its water
  // turquoise, its sails its snow-paper, its timber one trailEdge
  // tone.
  const sandstone = pal.terrain.cliffSlate;
  const sandstoneHigh = pal.terrain.cliffHigh;
  const sandstoneDeep = pal.terrain.cliffDeep;
  const paving = pal.terrain.sand;
  const turquoise = pal.water.deep;
  const turquoiseMid = pal.water.mid;
  const turquoiseShallow = pal.water.shallow;
  const sail = pal.terrain.snow;
  const torch = pal.lights.sun;
  const timber = pal.terrain.trailEdge;

  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const flags: THREE.BufferGeometry[] = [];
  const falls: THREE.BufferGeometry[] = [];
  const colliders: ColliderSpec[] = [];

  // The site search's desert tuning: a commanding mid-island shelf —
  // the bazaar pads its slope with a deep skirt, the obelisks each
  // ground themselves. (lib/poi-sites.ts holds the tuning.)
  const spot = streamedPlacement(world, 2);
  const sx = spot.x;
  const sz = spot.z;
  const by = spot.base;

  // The avenue marches along one poiHash-chosen cardinal ray (the
  // axis-aligned walks/colliders discipline).
  const CARD: Vec3[] = [
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
  ];
  const ave = Math.floor(poiHash(world.seed, 61) * 4);
  const d = CARD[ave];
  const isX = d[0] !== 0; // avenue along x → across is z, and vice versa

  // =========================================================================
  // 1 · THE BAZAAR PLAZA — an octagonal paved platform with a buried
  // skirt, turquoise inlay ring, and entry steps to the avenue.
  // =========================================================================
  part(
    toon,
    new THREE.CylinderGeometry(16.4, 17.0, 2.6, 8),
    sandstoneDeep,
    [sx, by - 1.0, sz],
  );
  part(
    toon,
    new THREE.CylinderGeometry(15.0, 15.8, 1.2, 8),
    paving,
    [sx, by + 0.6, sz],
  );
  // Turquoise inlay ring + centre roundel, laid just proud of the
  // paving (no coplanar faces — no z-fighting).
  part(
    toon,
    new THREE.CylinderGeometry(11.4, 11.4, 0.07, 8),
    turquoiseMid,
    [sx, by + 1.24, sz],
  );
  part(
    toon,
    new THREE.CylinderGeometry(2.6, 2.6, 0.07, 8),
    turquoiseShallow,
    [sx, by + 1.24, sz],
  );
  colliders.push({ pos: [sx, by + 0.6, sz], half: [14, 0.6, 5.5] });
  colliders.push({ pos: [sx, by + 0.6, sz], half: [5.5, 0.6, 14] });
  // Entry steps down to the avenue.
  for (let i = 0; i < 2; i++) {
    const stepY = by + 0.4 + i * 0.4;
    const stepPos: Vec3 = [
      sx + d[0] * (16.3 + i * 1.0),
      stepY,
      sz + d[2] * (16.3 + i * 1.0),
    ];
    part(
      toon,
      new THREE.BoxGeometry(isX ? 1.0 : 6.4, 0.8, isX ? 6.4 : 1.0),
      mixHex(sandstone, sandstoneHigh, 0.4),
      stepPos,
    );
    colliders.push({
      pos: stepPos,
      half: [isX ? 0.5 : 3.2, 0.4, isX ? 3.2 : 0.5],
    });
  }

  // =========================================================================
  // 2 · THE DOMED ROTUNDA — the bazaar's heart: an octagonal
  // sandstone drum, cornice, great turquoise dome and brass finial,
  // with an arched entrance facing the avenue and lit lattice windows
  // on the other three faces.
  // =========================================================================
  const drumBase = by + 1.2;
  part(
    toon,
    new THREE.CylinderGeometry(6.6, 7.0, 4.6, 8),
    mixHex(sandstone, sandstoneHigh, 0.35),
    [sx, drumBase + 2.3, sz],
  );
  part(
    toon,
    new THREE.CylinderGeometry(7.25, 6.95, 0.55, 8),
    sandstoneHigh,
    [sx, drumBase + 4.85, sz],
  );
  part(
    toon,
    new THREE.SphereGeometry(6.2, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2),
    turquoise,
    [sx, drumBase + 5.1, sz],
  );
  part(
    toon,
    new THREE.CylinderGeometry(0.32, 0.4, 0.8, 6),
    C.brass,
    [sx, drumBase + 11.3, sz],
  );
  part(toon, new THREE.OctahedronGeometry(0.7, 0), C.brass, [
    sx,
    drumBase + 12.1,
    sz,
  ]);
  // Finial halyard + fluttering desert pennant.
  part(
    flags,
    new THREE.ConeGeometry(0.48, 1.35, 3),
    turquoiseMid,
    [sx, drumBase + 11.2, sz],
    [Math.PI, 0, 0],
    [1, 1, 0.12],
  );
  // Drum colliders: two crossing cuboids approximate the octagon.
  colliders.push({ pos: [sx, drumBase + 2.3, sz], half: [7.0, 2.3, 2.9] });
  colliders.push({ pos: [sx, drumBase + 2.3, sz], half: [2.9, 2.3, 7.0] });
  // The arched entrance, facing out along the avenue.
  archedStoneDoorway(
    toon,
    sx + d[0] * 6.55,
    drumBase + 0.1,
    sz + d[2] * 6.55,
    Math.atan2(d[0], d[2]),
    1.7,
    2.8,
  );
  // Lit lattice windows on the three non-avenue faces.
  for (let j = 0; j < 4; j++) {
    if (j === ave) continue;
    const e = CARD[j];
    shutteredWindow(
      toon,
      glow,
      sx + e[0] * 6.75,
      drumBase + 2.7,
      sz + e[2] * 6.75,
      Math.atan2(e[0], e[2]),
      1.3,
      1.5,
      true,
      torch,
      sail,
    );
  }

  // =========================================================================
  // 3 · THE FLANKING PAVILIONS — two square sandstone shops with small
  // turquoise domes and striped wind-sail awnings over their plaza
  // faces, mirrored across the avenue.
  // =========================================================================
  const p = CARD[(ave + 1) % 4];
  for (const s of [-1, 1]) {
    const px = sx + p[0] * s * 12.5;
    const pz = sz + p[2] * s * 12.5;
    part(
      toon,
      new THREE.BoxGeometry(5.4, 3.2, 5.4),
      mixHex(sandstone, sandstoneHigh, 0.5),
      [px, by + 2.8, pz],
    );
    part(
      toon,
      new THREE.BoxGeometry(5.8, 0.4, 5.8),
      sandstoneHigh,
      [px, by + 4.6, pz],
    );
    part(
      toon,
      new THREE.CylinderGeometry(2.6, 2.9, 1.2, 8),
      mixHex(sandstone, sandstoneDeep, 0.3),
      [px, by + 5.4, pz],
    );
    part(
      toon,
      new THREE.SphereGeometry(2.6, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2),
      turquoiseMid,
      [px, by + 6.0, pz],
    );
    part(toon, new THREE.OctahedronGeometry(0.34, 0), C.brass, [
      px,
      by + 8.9,
      pz,
    ]);
    // Striped wind-sail awning over the plaza-facing wall: three
    // sail/turquoise slats on two poles. The pavilion's forward axis
    // is the avenue's across axis (p is the perpendicular cardinal),
    // so slats are deep along forward and divided along across.
    const fx = -p[0] * s;
    const fz = -p[2] * s;
    const pavFwdX = fx !== 0;
    const awx = px + fx * 3.3;
    const awz = pz + fz * 3.3;
    for (let k = 0; k < 3; k++) {
      const o = (k - 1) * 0.78;
      part(
        toon,
        new THREE.BoxGeometry(
          pavFwdX ? 1.6 : 0.78,
          0.08,
          pavFwdX ? 0.78 : 1.6,
        ),
        k % 2 === 0 ? sail : turquoiseShallow,
        [awx + (pavFwdX ? 0 : o), by + 3.4, awz + (pavFwdX ? o : 0)],
        [pavFwdX ? 0 : 0.18, 0, pavFwdX ? 0.18 : 0],
      );
    }
    for (const o of [-0.9, 0.9]) {
      part(
        toon,
        new THREE.CylinderGeometry(0.07, 0.09, 3.3, 5),
        timber,
        [
          awx + (pavFwdX ? o : -fx * 0.7),
          by + 1.65,
          awz + (pavFwdX ? -fz * 0.7 : o),
        ],
      );
    }
    // A fluttering pennant on each pavilion finial.
    part(
      flags,
      new THREE.ConeGeometry(0.38, 1.1, 3),
      s > 0 ? sail : turquoiseMid,
      [px, by + 8.35, pz],
      [Math.PI, 0, 0],
      [1, 1, 0.12],
    );
    colliders.push({ pos: [px, by + 2.8, pz], half: [2.9, 2.4, 2.9] });
  }

  // =========================================================================
  // 4 · THE MARKET STALLS — three striped-canopy counters of trade
  // goods on the plaza rim, facing the rotunda across the three
  // non-avenue cardinals.
  // =========================================================================
  for (let j = 0; j < 4; j++) {
    if (j === ave) continue;
    const e = CARD[j];
    const fx = -e[0];
    const fz = -e[2];
    // The stall's own axes: forward points at the rotunda, across is
    // its perpendicular (a stall on a z-cardinal trades x/z roles
    // against one on an x-cardinal, whatever the avenue does).
    const stallFwdX = fx !== 0;
    const acrossX = stallFwdX ? 0 : 1;
    const acrossZ = stallFwdX ? 1 : 0;
    const cx = sx + e[0] * 10.8;
    const cz = sz + e[2] * 10.8;
    // Four corner posts + a striped flat canopy.
    for (const a of [-1.15, 1.15]) {
      for (const f of [-0.75, 0.75]) {
        part(
          toon,
          new THREE.CylinderGeometry(0.09, 0.11, 2.3, 6),
          timber,
          [
            cx + acrossX * a + fx * f,
            by + 2.35,
            cz + acrossZ * a + fz * f,
          ],
        );
      }
    }
    for (let k = 0; k < 3; k++) {
      const o = (k - 1) * 0.78;
      part(
        toon,
        new THREE.BoxGeometry(
          stallFwdX ? 2.0 : 0.78,
          0.07,
          stallFwdX ? 0.78 : 2.0,
        ),
        k % 2 === 0 ? sail : turquoiseShallow,
        [cx + (stallFwdX ? 0 : o), by + 2.4, cz + (stallFwdX ? o : 0)],
      );
    }
    // The counter + its wares (jade-glazed amphora, crate, barrel).
    const counterPos: Vec3 = [
      cx + fx * 0.5,
      by + 1.62,
      cz + fz * 0.5,
    ];
    part(
      toon,
      new THREE.BoxGeometry(
        stallFwdX ? 1.15 : 2.2,
        0.85,
        stallFwdX ? 2.2 : 1.15,
      ),
      mixHex(sandstone, sandstoneHigh, 0.45),
      counterPos,
    );
    colliders.push({
      pos: counterPos,
      half: [stallFwdX ? 0.58 : 1.1, 0.43, stallFwdX ? 1.1 : 0.58],
    });
    amphora(
      toon,
      cx + fx * 0.5 + acrossX * 0.55,
      by + 2.05,
      cz + fz * 0.5 + acrossZ * 0.55,
      mixHex(turquoiseMid, "#ffffff", 0.15),
    );
    crate(toon, cx - fx * 1.1, by + 1.2, cz - fz * 1.1, 0.95, 0.5);
    barrel(
      toon,
      cx - fx * 1.1 + acrossX * 1.1,
      by + 1.2,
      cz - fz * 1.1 + acrossZ * 1.1,
      0.8,
    );
  }

  // =========================================================================
  // 5 · THE OASIS POOL & WELL — a turquoise spring off the plaza's far
  // side, shimmering on the shared waterfall clock, with a rope-and-
  // bucket well head beside it.
  // =========================================================================
  const poolX = sx - d[0] * 18.5;
  const poolZ = sz - d[2] * 18.5;
  const poolY = terrainHeight(poolX, poolZ) - 0.3;
  part(
    toon,
    new THREE.CylinderGeometry(3.6, 3.95, 0.9, 10),
    sandstoneDeep,
    [poolX, poolY + 0.45, poolZ],
  );
  part(
    falls,
    new THREE.CylinderGeometry(3.3, 3.3, 0.5, 10),
    turquoiseShallow,
    [poolX, poolY + 0.42, poolZ],
  );
  // The well head: two posts, cross beam, rope and bucket.
  const wellX = poolX - d[2] * 6.2 - d[0] * 2.4;
  const wellZ = poolZ + d[0] * 6.2 - d[2] * 2.4;
  const wellY = terrainHeight(wellX, wellZ) - 0.3;
  const wellAcrossX = d[2] === 0 ? 1 : 0;
  const wellAcrossZ = d[2] === 0 ? 0 : 1;
  for (const o of [-0.9, 0.9]) {
    part(
      toon,
      new THREE.CylinderGeometry(0.11, 0.14, 2.2, 6),
      timber,
      [
        wellX + wellAcrossX * o,
        wellY + 1.1,
        wellZ + wellAcrossZ * o,
      ],
    );
  }
  beam(
    toon,
    [wellX - wellAcrossX * 0.9, wellY + 2.2, wellZ - wellAcrossZ * 0.9],
    [wellX + wellAcrossX * 0.9, wellY + 2.2, wellZ + wellAcrossZ * 0.9],
    0.06,
    timber,
    5,
  );
  beam(
    toon,
    [wellX, wellY + 2.2, wellZ],
    [wellX, wellY + 1.4, wellZ],
    0.025,
    C.rope,
    4,
  );
  part(toon, new THREE.BoxGeometry(0.5, 0.45, 0.5), timber, [
    wellX,
    wellY + 1.18,
    wellZ,
  ]);

  // =========================================================================
  // 6 · THE OBELISK AVENUE — seven turquoise-banded red-sandstone
  // obelisks marching 90 m out from the plaza between low knee walls,
  // under a striped wind-sail gate.
  // =========================================================================
  // 6a) The wind-sail gate at the plaza rim.
  for (const o of [-3.4, 3.4]) {
    part(
      toon,
      new THREE.CylinderGeometry(0.14, 0.18, 5.4, 6),
      timber,
      [sx + d[0] * 15.4 + (isX ? 0 : o), by + 2.7, sz + d[2] * 15.4 + (isX ? o : 0)],
    );
    part(
      flags,
      new THREE.ConeGeometry(0.42, 1.2, 3),
      o < 0 ? sail : turquoiseMid,
      [
        sx + d[0] * 15.4 + (isX ? 0 : o),
        by + 5.1,
        sz + d[2] * 15.4 + (isX ? o : 0),
      ],
      [Math.PI, 0, 0],
      [1, 1, 0.12],
    );
  }
  for (let k = 0; k < 3; k++) {
    const o = (k - 1) * 2.3;
    part(
      toon,
      new THREE.BoxGeometry(isX ? 0.08 : 2.25, 1.5, isX ? 2.25 : 0.08),
      k % 2 === 0 ? sail : turquoiseShallow,
      [
        sx + d[0] * 15.4 + (isX ? 0 : o),
        by + 4.5,
        sz + d[2] * 15.4 + (isX ? o : 0),
      ],
      [isX ? 0.15 : 0, 0, isX ? 0 : 0.15],
    );
  }
  // 6b) The obelisks — each grounds itself on the sampled terrain, so
  // the avenue rides the desert slope cleanly.
  for (let i = 0; i < 7; i++) {
    const dist = 17 + i * 12.5;
    const ox = sx + d[0] * dist;
    const oz = sz + d[2] * dist;
    const oy = terrainHeight(ox, oz) - 0.3;
    part(toon, new THREE.BoxGeometry(2.3, 0.85, 2.3), sandstoneDeep, [
      ox,
      oy + 0.43,
      oz,
    ]);
    part(
      toon,
      new THREE.CylinderGeometry(0.62, 0.95, 9.2, 4),
      mixHex(sandstone, sandstoneHigh, 0.4),
      [ox, oy + 5.45, oz],
      [0, Math.PI / 4, 0],
    );
    for (const bandY of [3.2, 7.4]) {
      part(
        toon,
        new THREE.CylinderGeometry(0.8, 0.8, 0.3, 4),
        turquoiseMid,
        [ox, oy + bandY, oz],
        [0, Math.PI / 4, 0],
      );
    }
    part(
      toon,
      new THREE.ConeGeometry(0.68, 1.5, 4),
      mixHex(turquoise, "#ffffff", 0.2),
      [ox, oy + 10.8, oz],
      [0, Math.PI / 4, 0],
    );
    colliders.push({ pos: [ox, oy + 5.5, oz], half: [0.95, 5.5, 0.95] });
  }
  // 6c) The knee walls flanking the avenue, buried into the slope.
  for (const o of [-3.6, 3.6]) {
    const wallPos: Vec3 = [
      sx + d[0] * 54.75 + (isX ? 0 : o),
      by - 0.2,
      sz + d[2] * 54.75 + (isX ? o : 0),
    ];
    part(
      toon,
      new THREE.BoxGeometry(isX ? 78.5 : 0.5, 1.6, isX ? 0.5 : 78.5),
      mixHex(sandstoneDeep, sandstone, 0.4),
      wallPos,
    );
    colliders.push({
      pos: [wallPos[0], by + 0.3, wallPos[2]],
      half: [isX ? 39.25 : 0.25, 0.3, isX ? 0.25 : 39.25],
    });
  }

  // =========================================================================
  // 7 · TORCH LANTERNS — four posts on the plaza's diagonal rim
  // points, desert-gold glow (the dusk bazaar).
  // =========================================================================
  for (const gx of [-1, 1]) {
    for (const gz of [-1, 1]) {
      lanternPost(
        toon,
        glow,
        sx + gx * 10.6,
        by + 1.2,
        sz + gz * 10.6,
        -gx,
        torch,
      );
    }
  }

  return {
    toon: mustMergeBuckets(toon),
    glow: mergeBucket(glow),
    flags: mergeBucket(flags),
    falls: mergeBucket(falls),
    sheer: null,
    colliders,
  };
}

// =========================================================================
// B3-3 · FROSTFJORD — The Stilt-Village Lagoon & Ice Arch Gate
// (PAINTED DAY §8 · Vesper's mirror dusk: basalt from the island's
// cliff stone, glacier ice its glacier-tinted shallows, lagoon its
// water, hearths its amber accent, all timber one trailEdge tone). A
// fishing
// village of timber stilt houses stands on plank boardwalks over its
// lagoon — ice-shingled gables, hearth-lit windows, smoking chimneys —
// with a great glacial arch for a village gate and ice floes drifting
// at its moorings. The houses self-ground their piles on the sampled
// seabed, so the village rides any lagoon shelf cleanly.
// =========================================================================

function buildFrostfjordLandmarks(world: ResolvedWorld): WorldLandmarks {
  const pal = world.palette;
  // The world's own tones — single color truth: basalt skirting from
  // the island's own cliff stone, ice from its glacier-tinted
  // shallows, shingles from its snow and scree, hearths from its
  // amber accent.
  const basalt = pal.terrain.cliffSlate;
  const basaltDeep = pal.terrain.cliffDeep;
  const snow = pal.terrain.snow;
  const iceShelf = pal.terrain.wetSand;
  const lagoon = pal.water.shallow;
  const hearth = pal.trees.accent;
  const timber = pal.terrain.trailEdge;

  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const flags: THREE.BufferGeometry[] = [];
  const falls: THREE.BufferGeometry[] = [];
  const sheer: THREE.BufferGeometry[] = [];
  const colliders: ColliderSpec[] = [];

  // The lagoon tuning: a shore-shelf site near the waterline — stilts
  // don't care about slope, so the early-out accepts the first site
  // in the band and the scoring pulls toward sea level. lib/poi-sites'
  // streamedPlacement also runs the shoreward fallback walk (if this
  // cycle's island holds no lagoon band at the searched ring, the site
  // walks outward along its bearing to the waterline, stopping short
  // of the descent column's ray bands and the portal sanctuary).
  const spot = streamedPlacement(world, 3);
  const fx = spot.x;
  const fz = spot.z;
  const deckY = SEA_LEVEL + 1.7; // boardwalk deck datum

  const CARD: Vec3[] = [
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
  ];
  const ave = Math.floor(poiHash(world.seed, 81) * 4);
  const d = CARD[ave];
  const isX = d[0] !== 0; // boardwalk along x → across is z, etc.

  // =========================================================================
  // 1 · THE BOARDWALKS — a plank spine along the village axis with a
  // cross pier, every pile self-grounded on the sampled seabed (the
  // pier discipline: flat planks, one flush cuboid per span).
  // =========================================================================
  const buildWalk = (cx: number, cz: number, len: number, walkIsX: boolean) => {
    const axX = walkIsX ? 1 : 0;
    const axZ = walkIsX ? 0 : 1;
    // Twin stringers under the planks.
    for (const o of [-0.85, 0.85]) {
      part(
        toon,
        new THREE.BoxGeometry(
          walkIsX ? len : 0.22,
          0.3,
          walkIsX ? 0.22 : len,
        ),
        timber,
        [cx + (walkIsX ? 0 : o), deckY - 0.2, cz + (walkIsX ? o : 0)],
      );
    }
    const steps = Math.max(4, Math.floor(len / 0.82));
    for (let k = 0; k < steps; k++) {
      const u = ((k + 0.5) / steps - 0.5) * len;
      part(
        toon,
        new THREE.BoxGeometry(
          walkIsX ? 0.7 : 2.6,
          0.12,
          walkIsX ? 2.6 : 0.7,
        ),
        timber,
        [cx + axX * u, deckY - 0.06, cz + axZ * u],
      );
      // A self-grounded pile pair every fourth plank.
      if (k % 4 === 0) {
        for (const o of [-1.0, 1.0]) {
          const px = cx + axX * u + (walkIsX ? 0 : o);
          const pz = cz + axZ * u + (walkIsX ? o : 0);
          const g = terrainHeight(px, pz);
          const h = Math.max(0.6, deckY - g + 0.6);
          part(
            toon,
            new THREE.CylinderGeometry(0.15, 0.19, h, 6),
            timber,
            [px, deckY - h * 0.5, pz],
          );
        }
      }
    }
    colliders.push({
      pos: [cx, deckY - 0.34, cz],
      half: [walkIsX ? len / 2 + 0.4 : 1.3, 0.34, walkIsX ? 1.3 : len / 2 + 0.4],
    });
  };
  buildWalk(fx, fz, 44, isX);
  // The cross pier rides out between the second and third houses —
  // clear of every platform's corner — and its far end lands at the
  // fifth house's door.
  buildWalk(fx + d[0] * -4.5, fz + d[2] * -4.5, 26, !isX);

  // =========================================================================
  // 2 · THE STILT HOUSES — five hearth-lit timber homes on basalt-
  // skirted piles: ice-shingled gables, smoking stone chimneys, and
  // plank doors opening onto the walk.
  // =========================================================================
  const houseSites: Array<[number, number]> = [
    // [along the spine, across from it] — the fifth stands at the
    // cross pier's far end.
    [-17, 4.6],
    [-9, -4.6],
    [1, 4.6],
    [11, -4.6],
    [-4.5, 14.6],
  ];
  for (const [along, across] of houseSites) {
    const hx = fx + d[0] * along + (isX ? 0 : across);
    const hz = fz + d[2] * along + (isX ? across : 0);
    // The house kit: door and stoop face the walk, one step back along
    // the across offset (facing is the unit step toward the walk).
    const facing = -Math.sign(across);
    const wallHalf = isX ? 2.05 : 2.35; // body wall half-extent across
    const doorX = isX ? hx : hx + facing * (wallHalf + 0.07);
    const doorZ = isX ? hz + facing * (wallHalf + 0.07) : hz;

    // Six self-grounded piles (corners + long-side mids).
    for (const lx of [-2.1, 0, 2.1]) {
      for (const lz of [-1.7, 1.7]) {
        const px = hx + (isX ? lz : lx);
        const pz = hz + (isX ? lx : lz);
        const g = terrainHeight(px, pz);
        const h = Math.max(0.6, deckY - g + 0.6);
        part(
          toon,
          new THREE.CylinderGeometry(0.16, 0.2, h, 6),
          timber,
          [px, deckY - h * 0.5, pz],
        );
        // Basalt skid stone at the seabed for the corner piles.
        if (lx !== 0 && g < SEA_LEVEL - 0.4) {
          part(
            toon,
            new THREE.IcosahedronGeometry(0.55, 0),
            mixHex(basaltDeep, basalt, 0.4),
            [px, g + 0.15, pz],
          );
        }
      }
    }
    // Floor platform, body walls, ice-shingled gable roof, chimney.
    part(toon, new THREE.BoxGeometry(5.4, 0.4, 4.8), timber, [
      hx,
      deckY + 0.4,
      hz,
    ]);
    part(
      toon,
      new THREE.BoxGeometry(4.7, 2.5, 4.1),
      pal.terrain.meadow,
      [hx, deckY + 1.85, hz],
    );
    shingledGableRoof(
      toon,
      hx,
      deckY + 3.1,
      hz,
      5.5,
      4.8,
      2.0,
      pal.terrain.meadow,
      [snow, iceShelf, pal.terrain.scree],
    );
    stoneChimney(toon, sheer, hx + 1.3, deckY + 4.4, hz + 0.9, 2.2);
    // Hearth-lit lattice windows flanking the door on the
    // street-facing wall (the wall run's half-extent differs per
    // orientation — the body is 4.7 × 4.1 — so the offsets squeeze
    // to fit inside it).
    for (const off of isX ? [-1.6, 1.6] : [-1.4, 1.4]) {
      shutteredWindow(
        toon,
        glow,
        isX ? hx + off : hx + facing * wallHalf,
        deckY + 2.1,
        isX ? hz + facing * wallHalf : hz + off,
        isX ? 0 : Math.PI / 2,
        1.05,
        1.15,
        true,
        hearth,
        iceShelf,
      );
    }
    // Plank door flush on the wall face (its lower planks sink into
    // the platform skirt, so it reads as rising from the floor).
    for (let p = -2; p <= 2; p++) {
      part(
        toon,
        new THREE.BoxGeometry(isX ? 0.19 : 0.14, 1.7, isX ? 0.14 : 0.19),
        timber,
        [
          doorX + (isX ? p * 0.21 : 0),
          deckY + 1.25,
          doorZ + (isX ? 0 : p * 0.21),
        ],
      );
    }
    // The stoop: a chunky timber landing rooted to the waterline,
    // spanning the deck edge and the door threshold — one 0.3 m riser
    // from deck to landing, another onto the platform skirt.
    const stepOff = (4.6 + wallHalf - 1.3) / 2;
    const stepPos: Vec3 = [
      isX ? hx : hx + facing * stepOff,
      deckY - 0.7,
      isX ? hz + facing * stepOff : hz,
    ];
    part(
      toon,
      new THREE.BoxGeometry(isX ? 1.0 : 1.7, 2.0, isX ? 1.7 : 1.0),
      timber,
      stepPos,
    );
    colliders.push({
      pos: [stepPos[0], deckY + 0.15, stepPos[2]],
      half: [isX ? 0.5 : 0.85, 0.15, isX ? 0.85 : 0.5],
    });
    colliders.push({ pos: [hx, deckY + 1.5, hz], half: [2.7, 1.5, 2.4] });
  }

  // =========================================================================
  // 3 · THE ICE ARCH GATE — the village mouth: two glacial pillars
  // with a semicircular arch, snow caps and hanging icicles, standing
  // in the lagoon off the boardwalk's far end.
  // =========================================================================
  const gateX = fx + d[0] * 27;
  const gateZ = fz + d[2] * 27;
  const acrossX = isX ? 0 : 1;
  const acrossZ = isX ? 1 : 0;
  const pillarTops: number[] = [];
  for (const o of [-3.4, 3.4]) {
    const px = gateX + acrossX * o;
    const pz = gateZ + acrossZ * o;
    const g = terrainHeight(px, pz) - 0.3;
    const segs: Array<[number, number, number, number]> = [
      // [w, h, yOffset, tone] — three stacked tapering ice courses.
      [2.5, 5.2, 0, 0.2],
      [2.0, 4.6, 5.2, 0.4],
      [1.5, 3.8, 9.8, 0.6],
    ];
    let top = g;
    for (const [w, h, dy, tone] of segs) {
      part(
        toon,
        new THREE.BoxGeometry(w, h, w),
        mixHex(lagoon, snow, tone),
        [px, g + dy + h / 2, pz],
        [0, 0.12 * o, 0],
      );
      top = g + dy + h;
    }
    // Snow cap + a fluttering village pennant.
    part(toon, new THREE.BoxGeometry(1.7, 0.35, 1.7), snow, [
      px,
      top + 0.18,
      pz,
    ]);
    part(
      flags,
      new THREE.ConeGeometry(0.42, 1.2, 3),
      o < 0 ? lagoon : hearth,
      [px, top + 0.8, pz],
      [Math.PI, 0, 0],
      [1, 1, 0.12],
    );
    colliders.push({
      pos: [px, g + 6.8, pz],
      half: [1.3, 6.8, 1.3],
    });
    pillarTops.push(top);
  }
  // The arch itself: six beams riding a semicircle between the pillar
  // tops — each end pinned to ITS own pillar, since the seabed can
  // differ under the two — plus hanging icicles under its crown.
  const pt = (t: number): Vec3 => [
    gateX - acrossX * Math.cos(Math.PI * t) * 3.4,
    pillarTops[0] +
      (pillarTops[1] - pillarTops[0]) * t +
      Math.sin(Math.PI * t) * 2.4,
    gateZ - acrossZ * Math.cos(Math.PI * t) * 3.4,
  ];
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6;
    const t1 = (i + 1) / 6;
    beam(
      toon,
      pt(t0),
      pt(t1),
      0.55,
      mixHex(lagoon, snow, 0.5),
      6,
    );
    if (i === 2 || i === 3) {
      const mid = pt((t0 + t1) / 2);
      part(
        toon,
        new THREE.ConeGeometry(0.16, 1.1 + (i - 2) * 0.5, 5),
        mixHex(lagoon, "#ffffff", 0.35),
        [mid[0], mid[1] - 0.85, mid[2]],
        [Math.PI, 0, 0],
      );
    }
  }

  // =========================================================================
  // 4 · THE LAGOON DRESSING — drifting ice floes at the moorings and
  // two static moored skiffs riding the waterline.
  // =========================================================================
  for (let i = 0; i < 8; i++) {
    const a = poiHash(world.seed, 100 + i) * Math.PI * 2;
    const rad = 32 + poiHash(world.seed, 110 + i) * 22;
    const px = fx + Math.cos(a) * rad;
    const pz = fz + Math.sin(a) * rad;
    const g = terrainHeight(px, pz);
    if (g > SEA_LEVEL - 0.3) continue; // floes float on open water only
    const r = 1.4 + poiHash(world.seed, 120 + i) * 1.2;
    part(
      toon,
      new THREE.IcosahedronGeometry(r, 0),
      mixHex(lagoon, snow, 0.55),
      [px, SEA_LEVEL - 0.3, pz],
      [0, poiHash(world.seed, 130 + i) * Math.PI, 0],
      [1, 0.5, 1],
    );
    part(
      toon,
      new THREE.IcosahedronGeometry(r * 0.55, 0),
      snow,
      [px + 0.3, SEA_LEVEL - 0.05, pz - 0.2],
    );
  }
  // Moored skiffs, cloned from the Firstlight hull (already
  // vertex-colored — merged straight into the toon bucket).
  // Moored at the gate's flanks, bows out into the lagoon — clear of
  // every house band, the spine's end and the gate pillars.
  const skiffSites: Array<[number, number, number]> = [
    [24, 8.5, 0.35],
    [24, -8.5, Math.PI - 0.55],
  ];
  for (const [along, across, yaw] of skiffSites) {
    const px = fx + d[0] * along + (isX ? 0 : across);
    const pz = fz + d[2] * along + (isX ? across : 0);
    toon.push(
      buildSkiffGeometry()
        .rotateY(isX ? yaw : yaw + Math.PI / 2)
        .translate(px, SEA_LEVEL + 0.05, pz),
    );
  }

  // =========================================================================
  // 5 · HEARTH LANTERNS — three warm-amber lamp posts along the walk
  // (the mockup's hearth glow against the blue dusk).
  // =========================================================================
  // The lamp hangs off the post's ±x arm: for a z-running walk it
  // reaches over the deck (arm toward the walk line); for an x-running
  // walk the arm runs parallel, so the post sits close enough that the
  // lamp still hovers just off the deck edge.
  for (const [along, across] of [
    [-20, 1.55],
    [5, -1.55],
    [20, 1.55],
  ]) {
    lanternPost(
      toon,
      glow,
      fx + d[0] * along + (isX ? 0 : across),
      deckY,
      fz + d[2] * along + (isX ? across : 0),
      isX ? 1 : -Math.sign(across),
      hearth,
    );
  }

  return {
    toon: mustMergeBuckets(toon),
    glow: mergeBucket(glow),
    flags: mergeBucket(flags),
    falls: mergeBucket(falls),
    sheer: mergeBucket(sheer),
    colliders,
  };
}

// =========================================================================
// B3-4 · STARFALL — The Crystal Spire Garden & Lantern Bridges
// (PAINTED DAY §8 · Moonwake's silver night: shrine stone from the
// island's dusk slate, maples from its trees, crystals from its
// bioluminescent water and magenta bounce, lanterns ginkgo gold, all
// timber one trailEdge tone). A ringed stone
// shrine plaza cups a bioluminescent pool where three great crystal
// spires rise; autumn maples garland the rim in ginkgo-gold lanterns
// while two lantern bridges stride over the caldera's dips to
// plinth-grounded pillar knolls crowned with crystal — the glowing
// spires read as a crown of light from the 3 km descent.
// =========================================================================

function buildStarfallLandmarks(world: ResolvedWorld): WorldLandmarks {
  const pal = world.palette;
  // The world's own tones — single color truth: shrine stone from the
  // island's own dusk slate, maples from its trees, crystals from its
  // bioluminescent water and magenta bounce, lanterns ginkgo gold.
  const stone = pal.terrain.cliffSlate;
  const stoneDeep = pal.terrain.cliffDeep;
  const pavingWarm = pal.terrain.terrace;
  const maple = pal.trees.canopy;
  const ginkgo = pal.trees.accent;
  const crystalCyan = pal.water.deep;
  const crystalMagenta = pal.lights.bounce;
  const dusk = pal.sky.zenith;
  const shardTone = pal.terrain.scree;
  const timber = pal.terrain.trailEdge;

  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const flags: THREE.BufferGeometry[] = [];
  const falls: THREE.BufferGeometry[] = [];
  const colliders: ColliderSpec[] = [];

  // The caldera-shrine tuning: a commanding mid-island shelf.
  // (lib/poi-sites.ts holds the tuning.)
  const spot = streamedPlacement(world, 4);
  const sx = spot.x;
  const sz = spot.z;
  const by = spot.base;
  const deckY = by + 1.3; // plaza top, bridge decks & knoll decks

  const CARD: Vec3[] = [
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
  ];

  // =========================================================================
  // 1 · SATELLITE KNOCKS — resolved first so the spire ring can keep
  // clear of the bridge corridors. Two distinct cardinals
  // (poiHash-chosen); each ray is searched for a knoll near the walk
  // datum — a touch below is ideal, the bridge striding over the dip —
  // keeping clear of the descent column and the portal sanctuary.
  // =========================================================================
  const c0 = Math.floor(poiHash(world.seed, 201) * 4);
  const c1 = (c0 + 1 + Math.floor(poiHash(world.seed, 202) * 3)) % 4;
  const satellites: Array<{
    side: number;
    x: number;
    z: number;
    g: number;
    span: number;
  }> = [];
  for (const c of [c0, c1]) {
    const span = 30 + poiHash(world.seed, 203 + c) * 16;
    const reach = 12.4 + span + 3.2;
    let side = c;
    let x = sx + CARD[c][0] * reach;
    let z = sz + CARD[c][2] * reach;
    let g = terrainHeight(x, z);
    const okay = (gg: number) => gg <= deckY + 6 && gg >= deckY - 18;
    if (!okay(g) || Math.hypot(x, z + 62) < 34 ||
        Math.hypot(x - BOTTOM_PORTAL.x, z - BOTTOM_PORTAL.z) < 58) {
      for (const alt of [(c + 2) % 4, (c + 1) % 4, (c + 3) % 4]) {
        const ax = sx + CARD[alt][0] * reach;
        const az = sz + CARD[alt][2] * reach;
        const ag = terrainHeight(ax, az);
        if (
          okay(ag) &&
          Math.hypot(ax, az + 62) >= 34 &&
          Math.hypot(ax - BOTTOM_PORTAL.x, az - BOTTOM_PORTAL.z) >= 58
        ) {
          side = alt;
          x = ax;
          z = az;
          g = ag;
          break;
        }
      }
      // No qualifying ray: keep the seeded site — the knoll's plinth
      // grounds whatever it finds (a tall pillar reads fine at dusk).
    }
    satellites.push({ side, x, z, g, span });
  }
  // If both bridges resolved onto the same plaza side, swing the
  // second to the opposite ray — one bridge per side, always.
  if (satellites[1].side === satellites[0].side) {
    const s = satellites[1];
    const opp = (satellites[0].side + 2) % 4;
    const reach = 12.4 + s.span + 3.2;
    s.side = opp;
    s.x = sx + CARD[opp][0] * reach;
    s.z = sz + CARD[opp][2] * reach;
    s.g = terrainHeight(s.x, s.z);
  }

  // =========================================================================
  // 2 · THE SHRINE PLAZA — a dusk-slate roundel with a warm inlay
  // ring, cupping a bioluminescent pool on the shared waterfall clock
  // (the shimmer reads as the caldera's living light).
  // =========================================================================
  part(
    toon,
    new THREE.CylinderGeometry(12.0, 12.8, 1.6, 9),
    stoneDeep,
    [sx, by + 0.5, sz],
  );
  part(
    toon,
    new THREE.CylinderGeometry(11.1, 11.5, 0.16, 9),
    pavingWarm,
    [sx, by + 1.28, sz],
  );
  part(
    falls,
    new THREE.CylinderGeometry(3.3, 3.3, 0.5, 9),
    crystalCyan,
    [sx, by + 1.13, sz],
  );
  // Two crossing cuboids approximate the roundel (top flush). They run
  // to 12.2 so the bridge mouths meet them without a walkable gap
  // (each bridge collider's inner edge sits at 12.1).
  colliders.push({ pos: [sx, by + 0.85, sz], half: [12.2, 0.45, 5.2] });
  colliders.push({ pos: [sx, by + 0.85, sz], half: [5.2, 0.45, 12.2] });

  // =========================================================================
  // 3 · THE CRYSTAL HEART — three great hexagonal spires rising
  // straight out of the pool, magenta veined with cyan, each tipped
  // with a glowing beacon core.
  // =========================================================================
  const heart: Array<[number, number, number, number, number]> = [
    // [dx, dz, height, radius, cyanTone] — the mainmast veined cyan.
    [0, 0, 17.5, 1.55, 0.3],
    [1.9, 0.8, 12.5, 1.15, 0.75],
    [-1.5, -1.2, 9.5, 0.95, 0.55],
  ];
  heart.forEach(([dx, dz, h, r, tone], i) => {
    part(
      toon,
      new THREE.CylinderGeometry(r * 0.42, r, h, 6),
      mixHex(crystalMagenta, crystalCyan, tone),
      [sx + dx, by + 1.1 + h * 0.5, sz + dz],
      [0, poiHash(world.seed, 204 + i) * Math.PI, 0],
    );
    part(
      glow,
      new THREE.OctahedronGeometry(r * 0.7, 1),
      i === 1 ? crystalCyan : crystalMagenta,
      [sx + dx, by + 1.1 + h + 0.3, sz + dz],
      undefined,
      [0.75, 1.4, 0.75],
    );
  });
  colliders.push({ pos: [sx, by + 10, sz], half: [3.4, 9.6, 3.4] });

  // =========================================================================
  // 4 · THE SPIRE RING — six mid spires on poiHash bearings beyond
  // the plaza, each self-grounded and leaning, with glowing cores —
  // skipping any slot that falls inside a bridge corridor or crowds a
  // maple (both resolved deterministically before this loop).
  // =========================================================================
  const mapleSites: Array<[number, number]> = [];
  for (let i = 0; i < 4; i++) {
    // The four diagonals — never a cardinal, so no bridge corridor.
    const a = Math.PI / 4 + (i * Math.PI) / 2 +
      (poiHash(world.seed, 290 + i) - 0.5) * 0.3;
    const rad = 14.2 + poiHash(world.seed, 300 + i) * 2.6;
    mapleSites.push([sx + Math.cos(a) * rad, sz + Math.sin(a) * rad]);
  }
  for (let i = 0; i < 6; i++) {
    const a = poiHash(world.seed, 210 + i) * Math.PI * 2;
    const rad = 14.5 + poiHash(world.seed, 250 + i) * 3;
    const px = sx + Math.cos(a) * rad;
    const pz = sz + Math.sin(a) * rad;
    // Bridge corridors: the walks stride along the two bridged
    // cardinals from the plaza rim outward — no spire in their lane.
    let blocked = false;
    for (const sat of satellites) {
      const e = CARD[sat.side];
      const along = (px - sx) * e[0] + (pz - sz) * e[2];
      const off = Math.abs((px - sx) * e[2] - (pz - sz) * e[0]);
      if (along > 9 && off < 4.2) blocked = true;
    }
    for (const [mx, mz] of mapleSites) {
      if (Math.hypot(px - mx, pz - mz) < 3.4) blocked = true;
    }
    if (blocked) continue; // this ring slot simply has no spire
    const g = terrainHeight(px, pz) - 0.3;
    const h = 3.2 + poiHash(world.seed, 260 + i) * 3.2;
    const r = 0.55 + poiHash(world.seed, 270 + i) * 0.4;
    const magentaVein = poiHash(world.seed, 280 + i) > 0.5;
    const lean = (poiHash(world.seed, 230 + i) - 0.5) * 0.4;
    part(
      toon,
      new THREE.CylinderGeometry(r * 0.4, r, h, 6),
      mixHex(
        magentaVein ? crystalMagenta : crystalCyan,
        dusk,
        0.35,
      ),
      [px, g + h * 0.5, pz],
      [lean * 0.8, poiHash(world.seed, 240 + i) * Math.PI, lean * 0.5],
    );
    // A glowing core tucked inside the tapered tip.
    part(
      glow,
      new THREE.OctahedronGeometry(0.3, 1),
      magentaVein ? crystalMagenta : crystalCyan,
      [px, g + h - 0.25, pz],
      undefined,
      [0.8, 1.3, 0.8],
    );
    colliders.push({
      pos: [px, g + h * 0.5, pz],
      half: [0.85, h * 0.5 + 0.6, 0.85],
    });
  }

  // =========================================================================
  // 5 · THE MAPLE GROVE & GINKGO GARLANDS — four autumn maples on the
  // diagonals, canopies ember-red flecked gold, with ginkgo-bulb
  // garlands strung around the rim between adjacent crowns.
  // =========================================================================
  for (const [mx, mz] of mapleSites) {
    const g = terrainHeight(mx, mz) - 0.2;
    part(
      toon,
      new THREE.CylinderGeometry(0.34, 0.5, 3.4, 7),
      timber,
      [mx, g + 1.7, mz],
    );
    colliders.push({ pos: [mx, g + 1.6, mz], half: [0.55, 1.7, 0.55] });
    const clusters: Array<[number, number, number, number, number]> = [
      [0, 4.4, 0, 2.6, 0.3],
      [1.6, 3.6, 0.9, 1.8, 0.7],
      [-1.4, 3.8, -1.0, 1.9, 0.15],
      [0.3, 3.4, -1.7, 1.6, 0.85],
    ];
    for (const [dx, dy, dz, r, tone] of clusters) {
      part(
        toon,
        new THREE.IcosahedronGeometry(r, 1),
        mixHex(maple, ginkgo, tone),
        [mx + dx, g + dy, mz + dz],
        undefined,
        [1, 0.82, 1],
      );
    }
  }
  for (let i = 0; i < mapleSites.length; i++) {
    const [ax, az] = mapleSites[i];
    const [bx, bz] = mapleSites[(i + 1) % mapleSites.length];
    lanternGarland(
      toon,
      glow,
      [ax, deckY + 2.9, az],
      [bx, deckY + 2.9, bz],
      6,
      ginkgo,
    );
  }
  // Four shrine lanterns under the maples, ginkgo-warm against the
  // dusk (the arm reaches back toward the plaza's heart).
  for (let i = 0; i < mapleSites.length; i++) {
    const a =
      Math.PI / 4 + (i * Math.PI) / 2 +
      (poiHash(world.seed, 290 + i) - 0.5) * 0.3 - 0.15;
    lanternPost(
      toon,
      glow,
      sx + Math.cos(a) * 9.6,
      deckY,
      sz + Math.sin(a) * 9.6,
      Math.cos(a) >= 0 ? -1 : 1,
      ginkgo,
    );
  }

  // =========================================================================
  // 6 · THE LANTERN BRIDGES — garlanded plank walks (the pier
  // discipline: flat planks, one flush cuboid per span) marching
  // outward along each ray, ginkgo garlands riding high above the
  // rails mouth to mouth.
  // =========================================================================
  for (const s of satellites) {
    const e = CARD[s.side];
    const isX = e[0] !== 0;
    // The outward march (the canopy-bridge fix): uStart is the plaza
    // edge on the SATELLITE'S side, dirU signs the march, sizes stay
    // positive, and uAt(1) meets the knoll deck's near edge exactly
    // (reach = 12.4 + span + 3.2).
    const dirU = isX ? e[0] : e[2];
    const uStart = (isX ? sx : sz) + dirU * 12.4;
    const L = s.span;
    const mid = uStart + dirU * (L * 0.5);
    const fixed = isX ? sz : sx;
    const uAt = (t: number) => uStart + dirU * t * L;

    // 6a) Twin stringers + alternating planks.
    for (const o of [-0.85, 0.85]) {
      part(
        toon,
        new THREE.BoxGeometry(isX ? L : 0.22, 0.3, isX ? 0.22 : L),
        timber,
        isX ? [mid, deckY - 0.2, fixed + o] : [fixed + o, deckY - 0.2, mid],
      );
    }
    const steps = Math.max(4, Math.floor(L / 0.82));
    for (let k = 0; k < steps; k++) {
      const u = uAt((k + 0.5) / steps);
      part(
        toon,
        new THREE.BoxGeometry(isX ? 0.7 : 2.2, 0.12, isX ? 2.2 : 0.7),
        timber,
        isX ? [u, deckY - 0.06, fixed] : [fixed, deckY - 0.06, u],
      );
    }
    // 6b) Rope rails: posts at the mouths and every ~7 planks, twin
    // ropes per side spanning post to post.
    const railPosts: number[] = [0];
    for (let k = 7; k < steps - 2; k += 7) railPosts.push(k);
    railPosts.push(steps - 1);
    for (const o of [-1.05, 1.05]) {
      for (const k of railPosts) {
        const u = uAt((k + 0.5) / steps);
        part(
          toon,
          new THREE.CylinderGeometry(0.09, 0.11, 1.15, 6),
          timber,
          isX ? [u, deckY + 0.575, fixed + o]
              : [fixed + o, deckY + 0.575, u],
        );
      }
      for (let i = 0; i + 1 < railPosts.length; i++) {
        const ua = uAt((railPosts[i] + 0.5) / steps);
        const ub = uAt((railPosts[i + 1] + 0.5) / steps);
        for (const ry of [deckY + 0.55, deckY + 1.02]) {
          beam(
            toon,
            isX ? [ua, ry, fixed + o] : [fixed + o, ry, ua],
            isX ? [ub, ry, fixed + o] : [fixed + o, ry, ub],
            0.035,
            C.rope,
            4,
          );
        }
      }
      // 6c) A tall garland post at each mouth (on the rail line), the
      // ginkgo garland strung full-span above the walk.
      for (const t of [0.02, 0.98]) {
        const u = uAt(t);
        part(
          toon,
          new THREE.CylinderGeometry(0.1, 0.13, 2.7, 6),
          timber,
          isX ? [u, deckY + 1.35, fixed + o]
              : [fixed + o, deckY + 1.35, u],
        );
      }
      const garlandBulbs = Math.min(11, Math.max(5, Math.round(L / 4.5)));
      lanternGarland(
        toon,
        glow,
        isX
          ? [uAt(0.02), deckY + 2.8, fixed + o]
          : [fixed + o, deckY + 2.8, uAt(0.02)],
        isX
          ? [uAt(0.98), deckY + 2.8, fixed + o]
          : [fixed + o, deckY + 2.8, uAt(0.98)],
        garlandBulbs,
        ginkgo,
      );
    }
    // One flat cuboid spans the walk, top flush with the planks.
    colliders.push(
      isX
        ? { pos: [mid, deckY - 0.34, fixed], half: [L / 2 + 0.3, 0.34, 1.25] }
        : { pos: [fixed, deckY - 0.34, mid], half: [1.25, 0.34, L / 2 + 0.3] },
    );
    // 6d) Pennants on the plaza-mouth garland posts, crystal tones.
    const mouthTones = [crystalMagenta, crystalCyan, ginkgo];
    for (const o of [-1.05, 1.05]) {
      const u = uAt(0.02);
      part(
        flags,
        new THREE.ConeGeometry(0.42, 1.2, 3),
        mouthTones[(o > 0 ? 1 : 0) + (s.side % 2)],
        isX ? [u, deckY + 2.35, fixed + o]
            : [fixed + o, deckY + 2.35, u],
        [Math.PI, 0, 0],
        [1, 1, 0.12],
      );
    }

    // =========================================================================
    // 7 · THE PILLAR KNOLL — a plinth self-grounded on the sampled
    // bed, carrying a crystal crown: a deck, three small spires, glow
    // cores and scattered shards, with a pennant on the tallest tip.
    // =========================================================================
    const plinthH = deckY - s.g + 0.5;
    part(
      toon,
      new THREE.CylinderGeometry(2.6, 3.3, plinthH, 7),
      mixHex(stoneDeep, stone, 0.3),
      [s.x, deckY - plinthH * 0.5 + 0.25, s.z],
    );
    part(toon, new THREE.BoxGeometry(5.6, 0.4, 5.6), timber, [
      s.x,
      deckY,
      s.z,
    ]);
    colliders.push({
      pos: [s.x, deckY - plinthH * 0.5 + 0.25, s.z],
      half: [2.7, plinthH * 0.5, 2.7],
    });
    colliders.push({ pos: [s.x, deckY - 0.2, s.z], half: [2.9, 0.2, 2.9] });
    // The crystal crown.
    const crown: Array<[number, number, number, number]> = [
      // [dx, dz, height, radius]
      [0, 0, 4.5, 0.8],
      [1.5, 0.9, 3.2, 0.6],
      [-1.3, -1.0, 2.4, 0.5],
    ];
    crown.forEach(([dx, dz, h, r], i) => {
      const tone = poiHash(world.seed, 310 + s.side * 4 + i);
      const hex = mixHex(
        tone > 0.5 ? crystalMagenta : crystalCyan,
        dusk,
        0.25,
      );
      part(
        toon,
        new THREE.CylinderGeometry(r * 0.4, r, h, 6),
        hex,
        [s.x + dx, deckY + 0.2 + h * 0.5, s.z + dz],
        [0, poiHash(world.seed, 320 + s.side * 4 + i) * Math.PI, 0],
      );
      part(
        glow,
        new THREE.OctahedronGeometry(0.26, 1),
        tone > 0.5 ? crystalMagenta : crystalCyan,
        [s.x + dx, deckY + 0.2 + h - 0.2, s.z + dz],
        undefined,
        [0.8, 1.3, 0.8],
      );
    });
    colliders.push({
      pos: [s.x, deckY + 2.2, s.z],
      half: [1.7, 2.6, 1.7],
    });
    // Scattered shards on the deck.
    for (let i = 0; i < 5; i++) {
      const a = poiHash(world.seed, 330 + s.side * 5 + i) * Math.PI * 2;
      const rad = 1.6 + poiHash(world.seed, 340 + s.side * 5 + i) * 1.1;
      const r = 0.22 + poiHash(world.seed, 350 + s.side * 5 + i) * 0.3;
      part(
        toon,
        new THREE.OctahedronGeometry(r, 0),
        mixHex(shardTone, crystalCyan, 0.4),
        [s.x + Math.cos(a) * rad, deckY + 0.28, s.z + Math.sin(a) * rad],
        [0.5, poiHash(world.seed, 360 + s.side * 5 + i) * Math.PI, 0],
      );
    }
    // A pennant on the crown's tallest tip.
    part(
      flags,
      new THREE.ConeGeometry(0.38, 1.1, 3),
      s.side % 2 === 0 ? crystalCyan : crystalMagenta,
      [s.x, deckY + 5.6, s.z],
      [Math.PI, 0, 0],
      [1, 1, 0.12],
    );
  }

  // =========================================================================
  // 8 · PLAZA SHARDS — crystal shards strewn across the warm inlay
  // (deterministic poiHash scatter, clear of the pool and the bridge
  // mouths).
  // =========================================================================
  for (let i = 0; i < 8; i++) {
    const a = poiHash(world.seed, 370 + i) * Math.PI * 2;
    const rad = 4.6 + poiHash(world.seed, 380 + i) * 6.0;
    const px = sx + Math.cos(a) * rad;
    const pz = sz + Math.sin(a) * rad;
    let inMouth = false;
    for (const sat of satellites) {
      const e = CARD[sat.side];
      const along = (px - sx) * e[0] + (pz - sz) * e[2];
      const off = Math.abs((px - sx) * e[2] - (pz - sz) * e[0]);
      if (along > 9 && off < 1.5) inMouth = true;
    }
    if (inMouth) continue;
    const r = 0.2 + poiHash(world.seed, 390 + i) * 0.3;
    part(
      toon,
      new THREE.OctahedronGeometry(r, 0),
      mixHex(
        poiHash(world.seed, 400 + i) > 0.5 ? crystalMagenta : crystalCyan,
        shardTone,
        0.3,
      ),
      [px, by + 1.42, pz],
      [0.4, poiHash(world.seed, 410 + i) * Math.PI, 0.2],
    );
  }

  return {
    toon: mustMergeBuckets(toon),
    glow: mergeBucket(glow),
    flags: mergeBucket(flags),
    falls: mergeBucket(falls),
    sheer: null,
    colliders,
  };
}

const uPoiTime = { value: 0 };

const toonMat = createLowPolyMaterial({ vertexColors: true });

const flagMat = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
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
  mat.customProgramCacheKey = () => "windcrag-poi-flags-v4";
  return mat;
})();

const waterfallMat = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
    // Water-family gloss (water.tsx, Task 5): the falls + flume keep
    // the surface roughness; everything else in this file is matte.
    roughness: 0.58,
    emissive: PALETTE.landmarks.cloudWhite,
    emissiveIntensity: 0.22,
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
        transformed.x += sin(position.y * 0.65 + uTime * 6.5) * 0.09;`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-poi-falls-v4";
  return mat;
})();

const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const sheerMat = createLowPolyMaterial({
  vertexColors: true,
  // §6 paper mist: the shared sheer curtain (chimney smoke, falls
  // haze — it renders in every world) glows day-neutral paper.
  emissive: PALETTE.landmarks.cloudWhite,
  emissiveIntensity: 0.24,
});

const flameOuterMat = new THREE.MeshBasicMaterial({ color: C.ember });
const flameInnerMat = new THREE.MeshBasicMaterial({ color: C.flameBright });

export function Pois() {
  const worldIndex = useGameStore((s) => s.worldIndex);
  const geo = useMemo(() => buildAllLandmarks(), []);
  // B3 · the streamed worlds' own landmarks: rebuilt on every world
  // swap (each cycle's fresh seed re-rolls the placement) and the
  // previous build disposed — the water.tsx swap pattern.
  // buildWorldLandmarks samples terrainHeight, which reads the ACTIVE
  // world: the store's world jump swaps the terrain math before
  // worldIndex updates, so this memo always samples the island it
  // renders. Strict mode's remount cycle may dispose a
  // still-referenced geometry — dev-only, self-healing (water.tsx).
  const streamed = useMemo(
    () => buildWorldLandmarks(worldIndex),
    [worldIndex],
  );
  useLayoutEffect(() => {
    return () => {
      if (!streamed) return;
      streamed.toon.dispose();
      streamed.glow?.dispose();
      streamed.flags?.dispose();
      streamed.falls?.dispose();
      streamed.sheer?.dispose();
    };
  }, [streamed]);
  const wheelRef = useRef<THREE.Group>(null);
  const flameRef = useRef<THREE.Group>(null);
  const skiffA = useRef<THREE.Group>(null);
  const skiffB = useRef<THREE.Group>(null);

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

  if (worldIndex !== 0) {
    // The streamed worlds: their own landmark build, or nothing for
    // the roster's slot-0 Firstlight re-rolls (scatter-only look).
    if (!streamed) return null;
    return (
      <group>
        <mesh geometry={streamed.toon} material={toonMat} castShadow receiveShadow />
        {streamed.glow && <mesh geometry={streamed.glow} material={glowMat} />}
        {streamed.flags && (
          <mesh geometry={streamed.flags} material={flagMat} castShadow />
        )}
        {streamed.falls && (
          <mesh geometry={streamed.falls} material={waterfallMat} />
        )}
        {streamed.sheer && (
          <mesh geometry={streamed.sheer} material={sheerMat} />
        )}
        <RigidBody type="fixed" colliders={false}>
          {streamed.colliders.map((c, idx) => (
            <CuboidCollider key={idx} args={c.half} position={c.pos} />
          ))}
        </RigidBody>
      </group>
    );
  }

  return (
    <group>
      <mesh geometry={geo.toon} material={toonMat} castShadow receiveShadow />
      <mesh geometry={geo.flags} material={flagMat} castShadow />
      <mesh geometry={geo.falls} material={waterfallMat} />
      <mesh geometry={geo.glow} material={glowMat} />
      <mesh geometry={geo.sheer} material={sheerMat} />
      {/* W1 · the canyon falls' painted god-ray shafts — additive,
          depth-write-free, so they read as light through the spray. */}
      {geo.shafts && <mesh geometry={geo.shafts} material={shaftMaterial} />}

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
