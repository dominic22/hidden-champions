"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { ALL_TRAILS, cx, SEA_LEVEL, terrainHeight } from "@/lib/terrain";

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
  terracottaLight: "#ed946c",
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

function poiHash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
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
  const pennantPalette = [C.rust, C.pennantBlue, C.brass, C.cream];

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
  buildWaterfall(toon, falls, sheer, westLipX, westTopY, cx(62) - 34, 62, 7.4);

  const eastLipX = 56;
  const eastTopY = Math.max(58, terrainHeight(eastLipX + 8, 70));
  buildWaterfall(toon, falls, sheer, eastLipX, eastTopY, cx(70) + 22, 70, 5.0);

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

const toonMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.88,
  metalness: 0.02,
});

const flagMat = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.01,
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
    roughness: 0.58,
    metalness: 0.02,
    emissive: "#d8f6fc",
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
  roughness: 0.94,
  metalness: 0,
  emissive: "#f4f9ff",
  emissiveIntensity: 0.24,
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
