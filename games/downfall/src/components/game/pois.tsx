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

// Six Authored Windcrag Landmarks + Cliff Trail Rope Railings
// (`01-world.png`, `03-gliding.png`, `04-jumpsuit.png`, `05-freefall.png`,
// design rev 2 §4.3):
// 1 · Flag-Hung Chasm Suspension Bridge (z = 88, y = 94, 112 m catenary span)
//     + East & West winding cliffside post-and-rope trail railings
// 2 · Cliffside Bastion Fortress, 3-Arch Stone Viaduct & Overhanging Cargo Crane
// 3 · Cascading Multi-Tier Canyon Waterfalls (West main fall + East cascade)
// 4 · East Cliff Trader Outpost (half-timbered lodge + striped market awning)
// 5 · Sailor's Tinker Cove (Ship-Mast Striped-Sail Tavern, 17.5 m Blazing
//     Lattice Beacon Lighthouse, Twin Plank Piers & 2 Bobbing Sail Skiffs)
// 6 · Canyon Stone Fly-Through Arch & Turning Riverside Waterwheel Mill.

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

/** Wooden cargo barrel with dark iron hoops. */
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

/** Wooden crate with corner framing battens. */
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
  part(
    toon,
    new THREE.BoxGeometry(size * 1.04, size * 0.14, size * 1.04),
    C.timberDark,
    [x, y + size * 0.12, z],
    [0, yaw, 0],
  );
  part(
    toon,
    new THREE.BoxGeometry(size * 1.04, size * 0.14, size * 1.04),
    C.timberDark,
    [x, y + size * 0.88, z],
    [0, yaw, 0],
  );
}

/** Wrought-timber & brass hanging lantern post. */
function lanternPost(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  x: number,
  y: number,
  z: number,
  armDir = 1,
): void {
  part(toon, new THREE.CylinderGeometry(0.09, 0.13, 3.2, 7), C.timberDark, [
    x,
    y + 1.6,
    z,
  ]);
  part(toon, new THREE.BoxGeometry(0.95, 0.09, 0.09), C.timberDark, [
    x + armDir * 0.4,
    y + 3.05,
    z,
  ]);
  const lx = x + armDir * 0.78;
  part(toon, new THREE.ConeGeometry(0.24, 0.22, 7), C.brass, [
    lx,
    y + 2.86,
    z,
  ]);
  part(glow, new THREE.OctahedronGeometry(0.19, 1), C.ember, [
    lx,
    y + 2.62,
    z,
  ], undefined, [0.9, 1.25, 0.9]);
}

/** Octagonal medieval stone bastion tower with crenellations, windows,
 *  steep conical terracotta roof, brass finial, and cobalt pennant. */
function bastionTower(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  x: number,
  baseY: number,
  z: number,
  radius: number,
  height: number,
  roofH: number,
): void {
  const sink = 14;
  // Battered lower foundation plinth extending deep into the cliff slope
  part(
    toon,
    new THREE.CylinderGeometry(radius * 1.04, radius * 1.24, sink, 8),
    C.stoneDark,
    [x, baseY - sink * 0.5 + 0.5, z],
  );
  // Main octagonal tower shaft
  part(
    toon,
    new THREE.CylinderGeometry(radius * 0.96, radius * 1.04, height, 8),
    C.stone,
    [x, baseY + height * 0.5, z],
  );
  // Mid-height decorative stone stringcourse ring
  part(
    toon,
    new THREE.CylinderGeometry(radius * 1.03, radius * 1.03, 0.45, 8),
    C.stoneLight,
    [x, baseY + height * 0.55, z],
  );
  // Corbeled upper parapet collar + 8 crenellated merlons
  const topY = baseY + height;
  part(
    toon,
    new THREE.CylinderGeometry(radius * 1.12, radius * 0.97, 0.95, 8),
    C.stoneLight,
    [x, topY + 0.35, z],
  );
  for (let m = 0; m < 8; m++) {
    const a = (m / 8) * Math.PI * 2 + Math.PI / 8;
    part(
      toon,
      new THREE.BoxGeometry(radius * 0.52, 0.85, 0.45),
      C.stone,
      [
        x + Math.sin(a) * (radius * 1.04),
        topY + 1.12,
        z + Math.cos(a) * (radius * 1.04),
      ],
      [0, a, 0],
    );
    // Warm lit window slits on cardinal facets
    if (m % 2 === 0) {
      part(
        glow,
        new THREE.BoxGeometry(0.48, 1.25, 0.18),
        C.ember,
        [
          x + Math.sin(a) * (radius * 0.98),
          baseY + height * 0.72,
          z + Math.cos(a) * (radius * 0.98),
        ],
        [0, a, 0],
      );
    }
  }
  // Steep conical peach-terracotta roof + lower eaves band + brass mast & cobalt flag
  part(
    toon,
    new THREE.ConeGeometry(radius * 1.22, roofH, 8),
    C.terracotta,
    [x, topY + 0.85 + roofH * 0.5, z],
  );
  part(
    toon,
    new THREE.CylinderGeometry(radius * 1.2, radius * 1.25, 0.32, 8),
    C.terracottaDark,
    [x, topY + 0.95, z],
  );
  const apexY = topY + 0.85 + roofH;
  part(toon, new THREE.CylinderGeometry(0.06, 0.08, 2.8, 6), C.brass, [
    x,
    apexY + 1.3,
    z,
  ]);
  part(toon, new THREE.SphereGeometry(0.16, 8, 6), C.brass, [
    x,
    apexY + 2.75,
    z,
  ]);
  // Fluttering cobalt-blue triangular tower pennant (`01-world.png`)
  part(
    toon,
    new THREE.ConeGeometry(0.52, 2.1, 4),
    C.pennantBlue,
    [x + 1.05, apexY + 2.2, z],
    [0, 0, -Math.PI / 2],
    [1, 1, 0.15],
  );
}

/** Cascading cliffside waterfall helper with frothy splash basin. */
function buildWaterfall(
  toon: THREE.BufferGeometry[],
  sheer: THREE.BufferGeometry[],
  topX: number,
  topY: number,
  botX: number,
  z: number,
  width: number,
): void {
  const midX = (topX + botX) * 0.52;
  const midY = (topY + SEA_LEVEL) * 0.54;

  // Rocky spillway boulders at upper lip & mid shelf
  for (const side of [-1, 1]) {
    part(
      toon,
      new THREE.DodecahedronGeometry(width * 0.42, 0),
      C.stoneDark,
      [topX, topY - 0.6, z + side * width * 0.62],
      [0.2, side * 0.5, 0],
      [1.2, 0.8, 1.1],
    );
    part(
      toon,
      new THREE.DodecahedronGeometry(width * 0.48, 0),
      C.stoneDark,
      [midX, midY - 0.5, z + side * width * 0.68],
      [0.3, -side * 0.4, 0],
      [1.3, 0.85, 1.15],
    );
  }

  // Tier 1 (upper drop: top → mid shelf) & Tier 2 (mid shelf → river)
  const segments: Array<[Vec3, Vec3, number]> = [
    [[topX, topY, z], [midX, midY, z], width],
    [[midX, midY + 1.2, z], [botX, SEA_LEVEL - 0.3, z], width * 1.18],
  ];

  for (const [p0, p1, w] of segments) {
    const dx = p1[0] - p0[0];
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    const tilt = Math.atan2(dx, -dy); // angle from vertical -y toward +x
    const mx = (p0[0] + p1[0]) * 0.5;
    const my = (p0[1] + p1[1]) * 0.5;

    // Turquoise core sheet + twin bright white foam streaks
    part(
      sheer,
      new THREE.BoxGeometry(0.9, len, w),
      C.water,
      [mx, my, z],
      [0, 0, tilt],
    );
    part(
      sheer,
      new THREE.BoxGeometry(1.08, len * 0.98, w * 0.36),
      C.foam,
      [mx + Math.sign(dx || 1) * 0.12, my, z - w * 0.22],
      [0, 0, tilt],
    );
    part(
      sheer,
      new THREE.BoxGeometry(1.08, len * 0.98, w * 0.28),
      C.foam,
      [mx + Math.sign(dx || 1) * 0.12, my, z + w * 0.24],
      [0, 0, tilt],
    );
  }

  // Mid-shelf splash puff
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    part(
      sheer,
      new THREE.IcosahedronGeometry(width * 0.36, 0),
      C.foam,
      [midX + Math.cos(a) * 1.2, midY + 0.6, z + Math.sin(a) * (width * 0.45)],
    );
  }

  // Frothy river-level splash ring (`01-world.png`)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rad = width * 0.65 + (i % 2) * 1.1;
    part(
      sheer,
      new THREE.IcosahedronGeometry(1.35 - (i % 3) * 0.22, 1),
      C.foam,
      [
        botX + Math.cos(a) * rad,
        SEA_LEVEL + 0.35 + (i % 2) * 0.25,
        z + Math.sin(a) * (rad * 0.85),
      ],
      undefined,
      [1.3, 0.65, 1.3],
    );
  }
}

/** Build a moored wooden sailboat geometry with mast & red-and-cream striped sail. */
function buildSkiffGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Tapered wooden hull + raised bow & stern + gunwales + thwarts
  part(parts, new THREE.CylinderGeometry(1.05, 0.65, 4.8, 7), C.timberDark, [
    0,
    0.32,
    0,
  ], [Math.PI / 2, 0, 0], [1.0, 1.0, 0.52]);
  part(parts, new THREE.ConeGeometry(0.85, 1.6, 6), C.timber, [
    0,
    0.55,
    2.85,
  ], [Math.PI / 2 - 0.22, 0, 0], [0.95, 1, 0.6]);
  part(parts, new THREE.BoxGeometry(1.45, 0.12, 0.45), C.timber, [0, 0.58, 0.4]);
  part(parts, new THREE.BoxGeometry(1.35, 0.12, 0.45), C.timber, [0, 0.58, -0.9]);
  // Mast + boom + 5-stripe billowed red-and-cream sail
  part(parts, new THREE.CylinderGeometry(0.07, 0.1, 5.2, 7), C.timberDark, [
    0,
    2.8,
    0.35,
  ]);
  beam(parts, [0, 1.45, 0.35], [0, 1.65, -2.15], 0.055, C.timber);
  beam(parts, [0, 4.95, 0.35], [0, 3.85, -1.75], 0.05, C.timber);
  for (let s = 0; s < 5; s++) {
    const y0 = 1.65 + s * 0.58;
    const w = 2.15 - s * 0.22;
    part(
      parts,
      new THREE.BoxGeometry(0.08, 0.56, w),
      s % 2 === 0 ? C.rust : C.cream,
      [0.12 * Math.sin(((s + 1) / 5) * Math.PI), y0 + 0.28, 0.3 - w * 0.48],
    );
  }
  part(parts, new THREE.ConeGeometry(0.18, 0.9, 4), C.pennantBlue, [
    0,
    5.45,
    -0.1,
  ], [-Math.PI / 2, 0, 0], [0.3, 1, 1]);

  const out = mergeGeometries(parts);
  if (!out) throw new Error("skiff merge failed");
  return out;
}

/** Build the 10-paddle slatted wooden waterwheel geometry. */
function buildWaterwheelGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const R = 3.5;
  // Twin wooden rims + central axle hub + 10 spokes & paddles
  for (const side of [-0.52, 0.52]) {
    part(
      parts,
      new THREE.TorusGeometry(R, 0.16, 7, 20),
      C.timberDark,
      [side, 0, 0],
      [0, Math.PI / 2, 0],
    );
    part(
      parts,
      new THREE.TorusGeometry(R * 0.62, 0.1, 6, 16),
      C.timber,
      [side, 0, 0],
      [0, Math.PI / 2, 0],
    );
  }
  part(
    parts,
    new THREE.CylinderGeometry(0.32, 0.32, 1.6, 10),
    C.timberDark,
    [0, 0, 0],
    [0, 0, Math.PI / 2],
  );
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const cy = Math.cos(a);
    const cz = Math.sin(a);
    for (const side of [-0.5, 0.5]) {
      beam(
        parts,
        [side, 0, 0],
        [side, cy * R, cz * R],
        0.075,
        C.timber,
      );
    }
    part(
      parts,
      new THREE.BoxGeometry(1.18, 0.55, 0.11),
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
  rotY?: number;
}

function buildAllLandmarks(): {
  toon: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  sheer: THREE.BufferGeometry;
  skiff: THREE.BufferGeometry;
  wheel: THREE.BufferGeometry;
  colliders: ColliderSpec[];
  archY: number;
  archX: number;
} {
  const toon: THREE.BufferGeometry[] = [];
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

    // Grounded stone cliff-abutment tower carrying the bridge deck solidly
    part(
      toon,
      new THREE.BoxGeometry(5.6, abutH, 6.2),
      C.stoneDark,
      [px + side * 1.4, abutBot + abutH * 0.5, bridgeZ],
    );
    part(
      toon,
      new THREE.BoxGeometry(6.2, 1.1, 6.8),
      C.stoneLight,
      [px + side * 1.4, bridgeY - 0.45, bridgeZ],
    );
    colliders.push({
      pos: [px + side * 1.4, abutBot + abutH * 0.5, bridgeZ],
      half: [2.8, abutH * 0.5, 3.1],
    });

    // Twin 11.5 m timber A-frame suspension pylons + cross-beams + lanterns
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
    // Anchor backstays into cliff stone
    for (const zOff of [-1.55, 1.55]) {
      beam(
        toon,
        [px + side * 0.5, bridgeY + 11.1, bridgeZ + zOff],
        [px + side * 9.5, Math.max(groundY, bridgeY - 6), bridgeZ + zOff],
        0.1,
        C.rope,
      );
    }
    lanternPost(toon, glow, px + side * 3.2, bridgeY, bridgeZ + 2.4, -side);
  }

  const deckYAt = (u: number) => bridgeY - 4.6 * (1 - u * u);
  const cableYAt = (u: number) => bridgeY + 11.1 * u * u - 0.4 * (1 - u * u) + (bridgeY - bridgeY) + 1.9 * (1 - u * u);
  // Smooth catenary main cable from pylon top (bridgeY + 11.1 at |u|=1) down
  // to (bridgeY - 2.3 at u=0, i.e. 2.3 m above the 89.4 m mid-span planks!)
  const mainCableY = (u: number) => 91.7 + 13.4 * u * u;

  const plankCount = 34;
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
      new THREE.BoxGeometry(2.75, 0.22, 3.6),
      i % 3 === 0 ? C.timberDark : C.timber,
      [xm, ym, bridgeZ],
    );
    colliders.push({
      pos: [xm, ym, bridgeZ],
      half: [1.65, 0.22, 1.8],
    });

    for (const zSide of [-1.58, 1.58]) {
      // Main overhead catenary hemp cable + deck-edge stringer rope
      beam(
        toon,
        [x0, mainCableY(u0), bridgeZ + zSide],
        [x1, mainCableY(u1), bridgeZ + zSide],
        0.11,
        C.rope,
      );
      beam(
        toon,
        [x0, deckYAt(u0) + 0.08, bridgeZ + zSide],
        [x1, deckYAt(u1) + 0.08, bridgeZ + zSide],
        0.065,
        C.rope,
      );

      // Vertical hanger ropes + fluttering triangular signal pennants
      if (i % 2 === 1) {
        beam(
          toon,
          [xm, ym + 0.1, bridgeZ + zSide],
          [xm, mainCableY(um), bridgeZ + zSide],
          0.035,
          C.rope,
        );
        const pCol = pennantPalette[(i + (zSide > 0 ? 1 : 0)) % pennantPalette.length];
        part(
          toon,
          new THREE.ConeGeometry(0.46, 1.25, 3),
          pCol,
          [xm, ym - 0.68, bridgeZ + zSide],
          [Math.PI, 0, 0],
          [1, 1, 0.12],
        );
      }
    }
  }
  void cableYAt;

  // East & West Cliff Switchback Trail Post-and-Rope Railings
  for (const spline of ALL_TRAILS) {
    let postIdx = 0;
    let prevPost: Vec3 | null = null;
    for (let s = 0; s < spline.length - 1; s++) {
      const [ax, az] = spline[s];
      const [bx, bz] = spline[s + 1];
      const segLen = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(2, Math.floor(segLen / 5.5));
      // Offset railing toward the canyon side (toward cx(z))
      for (let k = 0; k <= steps; k++) {
        if (s > 0 && k === 0) continue;
        const u = k / steps;
        const tx = ax + (bx - ax) * u;
        const tz = az + (bz - az) * u;
        const canyonSign = Math.sign(cx(tz) - tx) || 1;
        const rx = tx + canyonSign * 2.1;
        const rz = tz;
        const ry = terrainHeight(rx, rz);
        const dh = Math.abs(terrainHeight(rx + 1, rz) - terrainHeight(rx - 1, rz));
        if (ry < 3.8 || dh > 1.35) {
          prevPost = null;
          continue;
        }
        part(toon, new THREE.CylinderGeometry(0.11, 0.14, 1.35, 6), C.timberDark, [
          rx,
          ry + 0.55,
          rz,
        ]);
        const topPt: Vec3 = [rx, ry + 1.12, rz];
        if (prevPost && Math.hypot(topPt[0] - prevPost[0], topPt[2] - prevPost[2]) < 9) {
          beam(toon, prevPost, topPt, 0.042, C.rope);
        }
        if (postIdx % 7 === 2) {
          lanternPost(toon, glow, rx - canyonSign * 0.4, ry, rz, canyonSign);
        }
        prevPost = topPt;
        postIdx++;
      }
    }
  }

  // =========================================================================
  // 2 · CLIFFSIDE BASTION FORTRESS, STONE VIADUCT & CARGO CRANE (-86, h, 128)
  // =========================================================================
  const bx = -86;
  const bz = 128;
  const bGround = terrainHeight(bx, bz);

  // Fortress courtyard stone terrace platform grounded into cliff
  part(toon, new THREE.BoxGeometry(22, 16, 26), C.stoneDark, [
    bx,
    bGround - 7.6,
    bz,
  ]);
  part(toon, new THREE.BoxGeometry(22.6, 0.9, 26.6), C.stoneLight, [
    bx,
    bGround + 0.45,
    bz,
  ]);
  colliders.push({ pos: [bx, bGround - 3, bz], half: [11, 3.9, 13] });

  // Three grand octagonal stone towers + forward canyon gatehouse tower
  bastionTower(toon, glow, bx - 4.5, bGround + 0.8, bz - 0.5, 4.4, 19.5, 7.6);
  bastionTower(toon, glow, bx + 2.5, bGround + 0.8, bz - 9.5, 3.4, 14.5, 5.8);
  bastionTower(toon, glow, bx + 2.0, bGround + 0.8, bz + 9.2, 3.2, 13.2, 5.4);
  colliders.push(
    { pos: [bx - 4.5, bGround + 10, bz - 0.5], half: [4.2, 10, 4.2] },
    { pos: [bx + 2.5, bGround + 8, bz - 9.5], half: [3.2, 8, 3.2] },
    { pos: [bx + 2.0, bGround + 7.5, bz + 9.2], half: [3.0, 7.5, 3.0] },
  );

  // Connecting crenellated stone curtain walls + warm arched main keep portal
  part(toon, new THREE.BoxGeometry(2.2, 8.5, 18.5), C.stone, [
    bx + 2.2,
    bGround + 5.0,
    bz,
  ]);
  part(glow, new THREE.BoxGeometry(0.6, 4.2, 2.8), C.ember, [
    bx + 3.15,
    bGround + 2.9,
    bz,
  ]);

  // 2-Arch Stone Viaduct Bridge extending east to the Forward Crane Bastion (-68, ..., 128)
  const gateX = -68;
  const gateGround = Math.min(bGround - 2, terrainHeight(gateX, bz));
  part(toon, new THREE.BoxGeometry(15.5, 2.4, 4.6), C.stoneLight, [
    (bx + 2.2 + gateX) * 0.5,
    bGround + 3.2,
    bz,
  ]);
  // Viaduct support pier & Roman arch cutout look
  part(toon, new THREE.BoxGeometry(2.4, 14, 4.4), C.stoneDark, [
    -76.5,
    bGround - 4.2,
    bz,
  ]);
  bastionTower(toon, glow, gateX, gateGround + 2, bz, 3.1, Math.max(11, bGround - gateGround + 8), 5.0);

  // Overhanging Wooden A-Frame Cargo Crane jutting out over the canyon abyss!
  const craneY = bGround + 6.2;
  beam(toon, [gateX + 1.5, craneY, bz - 1.3], [gateX + 10.2, craneY + 3.8, bz], 0.22, C.timberDark);
  beam(toon, [gateX + 1.5, craneY, bz + 1.3], [gateX + 10.2, craneY + 3.8, bz], 0.22, C.timberDark);
  beam(toon, [gateX + 2.2, craneY - 3.2, bz], [gateX + 8.4, craneY + 2.9, bz], 0.2, C.timber);
  // Pulley wheel + hoist rope + suspended cargo crate hanging over the chasm
  part(
    toon,
    new THREE.TorusGeometry(0.55, 0.1, 6, 12),
    C.iron,
    [gateX + 10.1, craneY + 3.3, bz],
  );
  beam(
    toon,
    [gateX + 10.1, craneY + 3.3, bz],
    [gateX + 10.1, craneY - 5.2, bz],
    0.055,
    C.rope,
  );
  crate(toon, gateX + 10.1, craneY - 6.8, bz, 1.65, 0.35);

  // =========================================================================
  // 3 · CASCADING MULTI-TIER CANYON WATERFALLS (West z=62 + East z=70)
  // =========================================================================
  const westLipX = -64;
  const westTopY = Math.max(72, terrainHeight(westLipX - 6, 62));
  buildWaterfall(toon, sheer, westLipX, westTopY, cx(62) - 34, 62, 7.2);

  const eastLipX = 56;
  const eastTopY = Math.max(58, terrainHeight(eastLipX + 8, 70));
  buildWaterfall(toon, sheer, eastLipX, eastTopY, cx(70) + 22, 70, 4.8);

  // =========================================================================
  // 4 · EAST CLIFF TRADER OUTPOST (88, terrainHeight, 114)
  // =========================================================================
  const ox = 88;
  const oz = 114;
  const oy = terrainHeight(ox, oz);

  // Grounded stone terrace + timber-and-plaster merchant lodge
  part(toon, new THREE.BoxGeometry(13.5, 10, 12.5), C.stoneDark, [
    ox,
    oy - 4.7,
    oz,
  ]);
  part(toon, new THREE.BoxGeometry(8.6, 5.2, 7.4), C.plaster, [
    ox + 1.2,
    oy + 2.8,
    oz,
  ]);
  colliders.push({ pos: [ox + 1.2, oy + 2.8, oz], half: [4.3, 2.8, 3.7] });

  // Half-timbered dark wood framing beams + warm lit windows + stone chimney
  for (const sx of [-4.32, 4.32]) {
    for (const sz of [-3.72, 3.72]) {
      part(toon, new THREE.BoxGeometry(0.32, 5.3, 0.32), C.timberDark, [
        ox + 1.2 + sx,
        oy + 2.8,
        oz + sz,
      ]);
    }
  }
  part(toon, new THREE.BoxGeometry(8.8, 0.28, 7.6), C.timberDark, [
    ox + 1.2,
    oy + 2.8,
    oz,
  ]);
  part(glow, new THREE.BoxGeometry(0.2, 1.3, 1.5), C.ember, [
    ox - 3.12,
    oy + 3.4,
    oz - 1.4,
  ]);
  part(glow, new THREE.BoxGeometry(0.2, 1.3, 1.5), C.ember, [
    ox - 3.12,
    oy + 3.4,
    oz + 1.4,
  ]);
  // Pitched shingle roof + chimney + rising smoke puffs
  part(
    toon,
    new THREE.ConeGeometry(6.8, 3.8, 4),
    C.timber,
    [ox + 1.2, oy + 7.2, oz],
    [0, Math.PI / 4, 0],
  );
  part(toon, new THREE.BoxGeometry(1.1, 3.8, 1.1), C.stone, [
    ox + 3.4,
    oy + 7.6,
    oz - 2.1,
  ]);
  for (let sm = 0; sm < 3; sm++) {
    part(
      sheer,
      new THREE.IcosahedronGeometry(0.55 + sm * 0.22, 0),
      C.smoke,
      [ox + 3.4 - sm * 0.35, oy + 10.1 + sm * 1.15, oz - 2.1],
    );
  }

  // Bold 8-Stripe Red-and-Cream Market Awning facing the canyon trail (-x)
  const awningX = ox - 4.9;
  for (let st = 0; st < 8; st++) {
    const sz = oz - 3.15 + st * 0.9;
    part(
      toon,
      new THREE.BoxGeometry(3.8, 0.14, 0.92),
      st % 2 === 0 ? C.rust : C.cream,
      [awningX, oy + 3.15, sz],
      [0, 0, 0.26],
    );
  }
  for (const sz of [oz - 3.3, oz + 3.3]) {
    part(toon, new THREE.CylinderGeometry(0.11, 0.13, 2.8, 6), C.timberDark, [
      awningX - 1.65,
      oy + 1.4,
      sz,
    ]);
  }
  // Merchant counter + barrels + crates + lantern post
  part(toon, new THREE.BoxGeometry(1.1, 1.05, 4.4), C.timber, [
    awningX - 0.6,
    oy + 0.55,
    oz,
  ]);
  barrel(toon, awningX - 1.9, oy, oz - 2.4, 0.95);
  barrel(toon, awningX - 1.5, oy, oz - 1.4, 0.85);
  crate(toon, awningX - 1.7, oy, oz + 2.3, 1.05, 0.3);
  crate(toon, awningX - 1.6, oy + 1.05, oz + 2.35, 0.8, -0.2);
  lanternPost(toon, glow, awningX - 2.6, oy, oz + 3.8, -1);

  // =========================================================================
  // 5 · SAILOR'S TINKER COVE (Striped-Sail Tavern, Beacon Tower & Twin Piers)
  // =========================================================================
  const tx = 46;
  const tz = 205;
  const ty = Math.max(SEA_LEVEL + 0.85, terrainHeight(tx, tz));

  // Stilted timber deck foundation + 2-story shipwreck-and-plaster tavern
  part(toon, new THREE.BoxGeometry(14.5, 6.0, 12.5), C.timberDark, [
    tx,
    ty - 2.7,
    tz,
  ]);
  part(toon, new THREE.BoxGeometry(15.2, 0.35, 13.2), C.timber, [
    tx,
    ty + 0.18,
    tz,
  ]);
  part(toon, new THREE.BoxGeometry(10.6, 4.4, 8.6), C.plaster, [
    tx,
    ty + 2.55,
    tz,
  ]);
  part(toon, new THREE.BoxGeometry(8.8, 3.6, 7.2), C.plaster, [
    tx + 0.4,
    ty + 6.4,
    tz - 0.3,
  ], [0, 0.04, 0.02]);
  colliders.push({ pos: [tx, ty + 4.2, tz], half: [5.4, 4.2, 4.4] });

  // Tavern timber framing + glowing warm hearth windows
  part(toon, new THREE.BoxGeometry(11.0, 0.32, 9.0), C.timberDark, [
    tx,
    ty + 4.7,
    tz,
  ]);
  for (const wx of [-3.2, 0, 3.2]) {
    part(glow, new THREE.BoxGeometry(1.35, 1.45, 0.25), C.ember, [
      tx + wx,
      ty + 2.6,
      tz + 4.32,
    ]);
    part(glow, new THREE.BoxGeometry(1.35, 1.45, 0.25), C.ember, [
      tx + wx,
      ty + 2.6,
      tz - 4.32,
    ]);
  }
  part(glow, new THREE.BoxGeometry(1.5, 1.3, 0.25), C.ember, [
    tx - 1.6,
    ty + 6.4,
    tz + 3.35,
  ]);
  part(glow, new THREE.BoxGeometry(1.5, 1.3, 0.25), C.ember, [
    tx + 2.2,
    ty + 6.4,
    tz + 3.35,
  ]);

  // Central ship mast rising through roof + jutting bowsprit + 10-stripe
  // draped red-and-cream canvas sail roof (`01-world.png`, `03-gliding.png`)
  part(toon, new THREE.CylinderGeometry(0.22, 0.34, 15.5, 8), C.timberDark, [
    tx + 0.4,
    ty + 8.5,
    tz - 0.3,
  ]);
  beam(
    toon,
    [tx, ty + 7.5, tz + 3.2],
    [tx - 4.2, ty + 9.6, tz + 8.4],
    0.18,
    C.timberDark,
  );
  for (let s = 0; s < 10; s++) {
    const sx = tx - 5.4 + s * 1.2;
    const sag = 0.85 * Math.cos(((s - 4.5) / 5) * Math.PI * 0.5);
    part(
      toon,
      new THREE.BoxGeometry(1.24, 0.2, 9.6),
      s % 2 === 0 ? C.rust : C.cream,
      [sx, ty + 8.35 + sag, tz - 0.3],
      [0, 0, (4.5 - s) * 0.055],
    );
  }
  // Masthead cobalt & rust signal flags + rigging ropes
  part(toon, new THREE.ConeGeometry(0.45, 2.2, 4), C.rust, [
    tx + 1.5,
    ty + 15.8,
    tz - 0.3,
  ], [0, 0, -Math.PI / 2], [1, 1, 0.15]);
  beam(toon, [tx + 0.4, ty + 15.2, tz - 0.3], [tx - 5.5, ty + 8.5, tz + 4.2], 0.05, C.rope);
  beam(toon, [tx + 0.4, ty + 15.2, tz - 0.3], [tx + 6.2, ty + 8.5, tz - 4.6], 0.05, C.rope);

  // 17.5 m Blazing Wooden Lattice Beacon Lighthouse (`(62, by, 212)`)
  const lx = 62;
  const lz = 212;
  const ly = Math.max(SEA_LEVEL + 0.5, terrainHeight(lx, lz));
  part(toon, new THREE.CylinderGeometry(2.8, 3.4, 4.5, 8), C.stoneDark, [
    lx,
    ly - 1.4,
    lz,
  ]);
  const beaconH = 16.5;
  const cornerBot = 2.3;
  const cornerTop = 1.05;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beam(
        toon,
        [lx + sx * cornerBot, ly + 0.6, lz + sz * cornerBot],
        [lx + sx * cornerTop, ly + beaconH, lz + sz * cornerTop],
        0.19,
        C.lattice,
      );
    }
  }
  // 4-tier X-bracing bays around all 4 faces
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const f0 = t / tiers;
    const f1 = (t + 1) / tiers;
    const y0 = ly + 0.6 + (beaconH - 0.6) * f0;
    const y1 = ly + 0.6 + (beaconH - 0.6) * f1;
    const w0 = cornerBot + (cornerTop - cornerBot) * f0;
    const w1 = cornerBot + (cornerTop - cornerBot) * f1;

    for (const side of [-1, 1]) {
      // North/South X-braces
      beam(toon, [lx - w0, y0, lz + side * w0], [lx + w1, y1, lz + side * w1], 0.1, C.lattice);
      beam(toon, [lx + w0, y0, lz + side * w0], [lx - w1, y1, lz + side * w1], 0.1, C.lattice);
      beam(toon, [lx - w1, y1, lz + side * w1], [lx + w1, y1, lz + side * w1], 0.12, C.timberDark);
      // East/West X-braces
      beam(toon, [lx + side * w0, y0, lz - w0], [lx + side * w1, y1, lz + w1], 0.1, C.lattice);
      beam(toon, [lx + side * w0, y0, lz + w0], [lx + side * w1, y1, lz - w1], 0.1, C.lattice);
      beam(toon, [lx + side * w1, y1, lz - w1], [lx + side * w1, y1, lz + w1], 0.12, C.timberDark);
    }
  }
  // Watch gallery + iron fire basket + roaring multi-crystal beacon blaze!
  part(toon, new THREE.BoxGeometry(3.2, 0.35, 3.2), C.timberDark, [
    lx,
    ly + beaconH + 0.15,
    lz,
  ]);
  part(toon, new THREE.CylinderGeometry(1.15, 0.72, 1.1, 8), C.iron, [
    lx,
    ly + beaconH + 0.85,
    lz,
  ]);
  part(glow, new THREE.OctahedronGeometry(1.25, 1), C.ember, [
    lx,
    ly + beaconH + 1.95,
    lz,
  ], undefined, [1.0, 1.55, 1.0]);
  part(glow, new THREE.OctahedronGeometry(0.75, 1), C.flameBright, [
    lx,
    ly + beaconH + 2.25,
    lz,
  ], undefined, [0.9, 1.65, 0.9]);
  colliders.push({ pos: [lx, ly + 8, lz], half: [2.2, 8.5, 2.2] });

  // Twin Plank Harbor Piers extending into the cove lagoon at y = 3.15 m
  const pierY = SEA_LEVEL + 0.75; // 3.15 m
  const piers: Array<{ x0: number; x1: number; z0: number; z1: number }> = [
    { x0: 24, x1: 42, z0: 204, z1: 207.4 }, // West pier jutting from tavern into cove
    { x0: 43, x1: 46.4, z0: 210, z1: 228 }, // South pier jutting into open bay
  ];

  for (const p of piers) {
    const isX = p.x1 - p.x0 > p.z1 - p.z0;
    const len = isX ? p.x1 - p.x0 : p.z1 - p.z0;
    const wid = isX ? p.z1 - p.z0 : p.x1 - p.x0;
    const count = Math.floor(len / 0.85);
    const midX = (p.x0 + p.x1) * 0.5;
    const midZ = (p.z0 + p.z1) * 0.5;

    // Longitudinal stringers
    if (isX) {
      part(toon, new THREE.BoxGeometry(len, 0.25, 0.24), C.timberDark, [midX, pierY - 0.22, p.z0 + 0.4]);
      part(toon, new THREE.BoxGeometry(len, 0.25, 0.24), C.timberDark, [midX, pierY - 0.22, p.z1 - 0.4]);
    } else {
      part(toon, new THREE.BoxGeometry(0.24, 0.25, len), C.timberDark, [p.x0 + 0.4, pierY - 0.22, midZ]);
      part(toon, new THREE.BoxGeometry(0.24, 0.25, len), C.timberDark, [p.x1 - 0.4, pierY - 0.22, midZ]);
    }

    for (let k = 0; k < count; k++) {
      const f = (k + 0.5) / count;
      const px = isX ? p.x0 + len * f : midX;
      const pz = isX ? midZ : p.z0 + len * f;
      part(
        toon,
        new THREE.BoxGeometry(isX ? 0.72 : wid, 0.12, isX ? wid : 0.72),
        k % 3 === 0 ? C.timberDark : C.timber,
        [px, pierY - 0.06, pz],
      );
      if (k % 4 === 0) {
        for (const s of [-1, 1]) {
          const pileX = isX ? px : midX + s * (wid * 0.42);
          const pileZ = isX ? midZ + s * (wid * 0.42) : pz;
          part(toon, new THREE.CylinderGeometry(0.16, 0.18, 5.5, 7), C.timberDark, [
            pileX,
            pierY - 2.1,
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
  barrel(toon, 26.5, pierY, 205.0, 0.9);
  crate(toon, 27.6, pierY, 206.1, 0.95, 0.2);
  lanternPost(toon, glow, 24.8, pierY, 206.8, -1);
  lanternPost(toon, glow, 45.8, pierY, 227.2, 1);

  // =========================================================================
  // 6 · CANYON STONE FLY-THROUGH ARCH & WATERWHEEL MILL (z = 148)
  // =========================================================================
  const az = 148;
  const ax = cx(az);
  const archSpanR = 14.5;
  const archBaseY = SEA_LEVEL;

  // 15-voussoir grand stone arch spanning across the canyon river (crown ~17 m!)
  for (const side of [-1, 1]) {
    part(toon, new THREE.BoxGeometry(4.2, 8.5, 4.6), C.stoneDark, [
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
      new THREE.BoxGeometry(isKey ? 2.6 : 2.35, isKey ? 2.4 : 1.95, 3.8),
      v % 2 === 0 ? C.stone : C.stoneLight,
      [vx, vy, az],
      [0, 0, theta - Math.PI * 0.5],
    );
  }

  // Timber & stone riverside Waterwheel Mill house on the west bank
  const millX = ax - archSpanR - 4.2;
  const millY = Math.max(SEA_LEVEL + 1.2, terrainHeight(millX, az + 4));
  part(toon, new THREE.BoxGeometry(7.5, 8.0, 8.5), C.stoneDark, [
    millX,
    millY - 3.6,
    az + 4,
  ]);
  part(toon, new THREE.BoxGeometry(6.8, 4.6, 7.6), C.plaster, [
    millX,
    millY + 2.5,
    az + 4,
  ]);
  part(
    toon,
    new THREE.ConeGeometry(5.8, 3.4, 4),
    C.terracotta,
    [millX, millY + 6.4, az + 4],
    [0, Math.PI / 4, 0],
  );
  part(glow, new THREE.BoxGeometry(0.25, 1.2, 1.3), C.ember, [
    millX + 3.42,
    millY + 2.6,
    az + 4,
  ]);
  colliders.push({ pos: [millX, millY + 2.5, az + 4], half: [3.4, 2.5, 3.8] });

  const mustMerge = (arr: THREE.BufferGeometry[]) => {
    const m = mergeGeometries(arr);
    if (!m) throw new Error("landmark geometry merge failed");
    return m;
  };

  return {
    toon: mustMerge(toon),
    glow: mustMerge(glow),
    sheer: mustMerge(sheer),
    skiff: buildSkiffGeometry(),
    wheel: buildWaterwheelGeometry(),
    colliders,
    archX: millX + 4.2,
    archY: SEA_LEVEL + 1.6,
  };
}

const toonMat = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
});
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const sheerMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  transparent: true,
  opacity: 0.84,
  depthWrite: false,
});

export function Pois() {
  const geo = useMemo(() => buildAllLandmarks(), []);
  const wheelRef = useRef<THREE.Group>(null);
  const skiffA = useRef<THREE.Group>(null);
  const skiffB = useRef<THREE.Group>(null);
  const clock = useRef(0);
  // The six landmarks are authored Windcrag features — their
  // foundations bake against world 0's terrain and would float over
  // later worlds' alien ground, so they exist only on world 0
  // (plan Task 5's authored-content gating).
  const worldIndex = useGameStore((s) => s.worldIndex);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    clock.current += dt;
    const t = clock.current;
    if (wheelRef.current) {
      wheelRef.current.rotation.x = -t * 0.85;
    }
    if (skiffA.current) {
      skiffA.current.position.y = SEA_LEVEL + 0.05 + Math.sin(t * 1.6) * 0.08;
      skiffA.current.rotation.z = Math.sin(t * 1.3) * 0.05;
      skiffA.current.rotation.x = Math.cos(t * 1.1) * 0.03;
    }
    if (skiffB.current) {
      skiffB.current.position.y = SEA_LEVEL + 0.05 + Math.sin(t * 1.45 + 2.1) * 0.08;
      skiffB.current.rotation.z = Math.sin(t * 1.2 + 1.4) * 0.055;
      skiffB.current.rotation.x = Math.cos(t * 1.05 + 0.9) * 0.035;
    }
  });

  if (worldIndex !== 0) return null;

  return (
    <group>
      <mesh geometry={geo.toon} material={toonMat} castShadow receiveShadow />
      <mesh geometry={geo.glow} material={glowMat} />
      <mesh geometry={geo.sheer} material={sheerMat} />

      {/* Turning riverside waterwheel at Landmark 6 */}
      <group ref={wheelRef} position={[geo.archX, geo.archY, 152]}>
        <mesh geometry={geo.wheel} material={toonMat} castShadow receiveShadow />
      </group>

      {/* Two gently bobbing moored striped-sail skiffs in Sailor's Tinker Cove */}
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

      {/* Fixed Rapier colliders for bridge planks, bastion towers, lodges & piers */}
      <RigidBody type="fixed" colliders={false}>
        {geo.colliders.map((c, idx) => (
          <CuboidCollider key={idx} args={c.half} position={c.pos} />
        ))}
        <CylinderCollider args={[2.5, 0.8]} position={[geo.archX, geo.archY, 152]} />
      </RigidBody>
    </group>
  );
}
