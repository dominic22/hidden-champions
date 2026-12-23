"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { SKY_ISLANDS, WALKABLE_RECTS } from "@/lib/sky-islands";

// Enriched Floating Sky-Island Sanctuaries (`01-world.png`, `05-freefall.png`,
// design rev 2 §4.2):
// - Stepped mossy turf decks with overhanging sod ledges & stone curbing
// - Multi-spire fractured crag monolith undersides, hanging stalactite points,
//   and trailing cliff-ivy clusters
// - Sky-Arch Sanctum: 11-voussoir curved Roman ruin archway with keystone,
//   twin braziers, corner tree, and 18-plank cantilevered timber launch pier
// - West Cloud Spire: crenellated stone ruin tower, golden-ochre tree,
//   conical-roofed windmill with 4 lattice canvas sails, cascading skyfall & mist
// - Bridge Overlook Isle: ruined colonnade, multi-shard satellite crag,
//   12-plank catenary rope sky-bridge with vertical rope hangers, launch ramp
// - Cove Leap Crag: stone cairn, shrubs, and striped 4-ring windsock.

type Vec3 = [number, number, number];

const C = {
  turf: PALETTE.terrain.meadow,
  turfLush: "#5da341",
  turfSun: "#84c456",
  crag: PALETTE.terrain.cliffSlate,
  cragDeep: "#716f8c",
  cragLight: PALETTE.terrain.cliffHigh,
  stone: PALETTE.landmarks.bastionStone,
  stoneWarm: "#c2bdd4",
  timber: PALETTE.landmarks.timber,
  timberDark: "#754628",
  terracotta: PALETTE.landmarks.terracottaRoof,
  brass: PALETTE.character.brass,
  canvas: PALETTE.character.canvas,
  rust: PALETTE.character.featherRust,
  trunk: PALETTE.landmarks.trunk,
  emerald: PALETTE.landmarks.treeEmerald,
  ochre: PALETTE.landmarks.treeOchre,
  rope: PALETTE.character.rope,
  ember: PALETTE.landmarks.ember,
  water: PALETTE.waterShallow,
  foam: "#eefbff",
  mist: PALETTE.landmarks.cloudWhite,
} as const;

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

const UP = new THREE.Vector3(0, 1, 0);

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
    (from[0] + to[0]) / 2,
    (from[1] + to[1]) / 2,
    (from[2] + to[2]) / 2,
  ]);
}

function brazier(
  bucket: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  x: number,
  top: number,
  z: number,
): void {
  // Stepped stone pedestal + ornate brass stem & bowl + glowing coals
  part(bucket, new THREE.CylinderGeometry(0.42, 0.5, 0.24, 8), C.stone, [
    x,
    top + 0.12,
    z,
  ]);
  part(bucket, new THREE.CylinderGeometry(0.14, 0.24, 0.95, 8), C.brass, [
    x,
    top + 0.7,
    z,
  ]);
  part(bucket, new THREE.TorusGeometry(0.18, 0.04, 6, 10), C.brass, [
    x,
    top + 0.85,
    z,
  ], [Math.PI / 2, 0, 0]);
  part(bucket, new THREE.CylinderGeometry(0.62, 0.3, 0.42, 8), C.brass, [
    x,
    top + 1.34,
    z,
  ]);
  part(glow, new THREE.IcosahedronGeometry(0.34, 1), C.ember, [
    x,
    top + 1.58,
    z,
  ], undefined, [1.1, 1.35, 1.1]);
}

/** Sculpted tree placed directly on a sky-island deck. */
function islandTree(
  bucket: THREE.BufferGeometry[],
  x: number,
  top: number,
  z: number,
  foliageHex: string,
  scale = 1,
): void {
  part(
    bucket,
    new THREE.CylinderGeometry(0.16 * scale, 0.28 * scale, 2.3 * scale, 7),
    C.trunk,
    [x, top + 1.15 * scale, z],
    [0.05, 0, -0.07],
  );
  const lobes: Array<[number, number, number, number, string]> = [
    [0, 2.65, 0, 1.25, foliageHex],
    [0.65, 2.35, 0.35, 0.92, foliageHex],
    [-0.6, 2.45, -0.25, 0.96, foliageHex],
    [0.2, 3.35, -0.15, 0.88, foliageHex],
    [-0.25, 2.95, 0.5, 0.78, foliageHex],
  ];
  for (const [lx, ly, lz, r, col] of lobes) {
    part(
      bucket,
      new THREE.IcosahedronGeometry(r * scale, 1),
      col,
      [x + lx * scale, top + ly * scale, z + lz * scale],
      [lx, lz, 0],
      [1.08, 0.82, 1.04],
    );
  }
}

function cragHash(a: number, b: number, salt: number): number {
  let h =
    (Math.imul(a | 0, 374761393) ^
      Math.imul(b | 0, 668265263) ^
      Math.imul(salt | 0, 1274126177)) >>>
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Single watertight sculpted crystalline low-poly cliff monolith
 *  (`low-poly-2.png`, `low-poly-3.png`): displaced radial rings tapering to
 *  an asymmetric stalactite tip, zero smooth cylinders or spiky green shards! */
function buildMonolithBase(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  cx: number,
  top: number,
  cz: number,
  size: number,
  depth: number,
  seedOffset: number,
): void {
  const half = size * 0.5;
  const seed = Math.round(seedOffset * 100);

  // Clean, velvety matte flat-shaded turf cap (`low-poly-2.png` lawn shelf)
  part(toon, new THREE.BoxGeometry(size, 0.72, size), C.turf, [
    cx,
    top - 0.36,
    cz,
  ]);
  // Stepped inner sunny lawn bevels & scattered courtyard flagstones
  for (let f = 0; f < 10; f++) {
    const fa = f * 2.399 + seedOffset;
    const fr = half * (0.2 + 0.56 * (((f * 29) % 11) / 11));
    const fx = cx + Math.cos(fa) * fr;
    const fz = cz + Math.sin(fa) * fr;
    part(
      toon,
      new THREE.CylinderGeometry(0.46 + (f % 3) * 0.16, 0.52 + (f % 3) * 0.16, 0.055, 6),
      f % 2 === 0 ? C.stone : C.stoneWarm,
      [fx, top + 0.015, fz],
      [0, fa, 0],
    );
  }

  // Sculpted crystalline rock monolith: 5 irregular radial rings -> tip
  const RADIAL = 10;
  const RINGS = 5;
  const verts: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= RINGS; r++) {
    const v = r / RINGS; // 0 (under turf) -> 1 (near tip)
    const baseRadius = half * (1.06 * Math.pow(1 - v * 0.84, 0.78));
    const baseY = top - 0.58 - depth * Math.pow(v, 1.08);
    for (let s = 0; s < RADIAL; s++) {
      const baseAng = (s / RADIAL) * Math.PI * 2 + seedOffset * 0.4 + r * 0.24;
      const angJitter = r === 0 ? 0 : (cragHash(r, s, seed + 7) - 0.5) * 0.34;
      const radScale =
        r === 0 ? 0.96 + 0.12 * cragHash(0, s, seed + 13) : 0.72 + 0.56 * cragHash(r, s, seed + 19);
      const yJitter =
        r === 0 ? 0 : (cragHash(r, s, seed + 31) - 0.5) * depth * 0.16;

      // Square-ish top collar transitioning to jagged polygonal crag below
      const ang = baseAng + angJitter;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const sqFactor = 1 / Math.max(Math.abs(ca), Math.abs(sa));
      const shapeBlend = Math.max(0, 1 - v * 2.1);
      const rad = baseRadius * radScale * (1 + (sqFactor - 1) * shapeBlend * 0.78);

      verts.push(cx + ca * rad, baseY + yJitter, cz + sa * rad);
    }
  }
  // Asymmetric bottom stalactite apex vertex
  const tipIdx = (RINGS + 1) * RADIAL;
  verts.push(
    cx + (cragHash(9, 1, seed) - 0.5) * size * 0.18,
    top - 0.9 - depth * 1.16,
    cz + (cragHash(9, 2, seed) - 0.5) * size * 0.18,
  );

  for (let r = 0; r < RINGS; r++) {
    for (let s = 0; s < RADIAL; s++) {
      const sn = (s + 1) % RADIAL;
      const a = r * RADIAL + s;
      const b = r * RADIAL + sn;
      const c = (r + 1) * RADIAL + s;
      const d = (r + 1) * RADIAL + sn;
      if (cragHash(r, s, seed + 53) > 0.5) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, c, d, a, d, b);
      }
    }
  }
  for (let s = 0; s < RADIAL; s++) {
    const sn = (s + 1) % RADIAL;
    indices.push(RINGS * RADIAL + s, tipIdx, RINGS * RADIAL + sn);
  }

  const cragGeo = new THREE.BufferGeometry();
  cragGeo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  cragGeo.setIndex(indices);
  const flatCrag = cragGeo.toNonIndexed();
  cragGeo.dispose();
  flatCrag.computeVertexNormals();

  const fPos = flatCrag.attributes.position;
  const fNor = flatCrag.attributes.normal;
  const fColors = new Float32Array(fPos.count * 3);
  const cLight = new THREE.Color(C.cragLight);
  const cMid = new THREE.Color(C.crag);
  const cDeep = new THREE.Color(C.cragDeep);
  const cTmp = new THREE.Color();
  for (let v = 0; v < fPos.count; v += 3) {
    const ny = fNor.getY(v);
    const cy = (fPos.getY(v) + fPos.getY(v + 1) + fPos.getY(v + 2)) / 3;
    const uDepth = Math.max(0, Math.min(1, (top - cy) / (depth * 1.15)));
    if (ny > -0.15) {
      cTmp.lerpColors(cLight, cMid, uDepth * 0.7);
    } else {
      cTmp.lerpColors(cMid, cDeep, Math.min(1, (-ny) * 0.75 + uDepth * 0.35));
    }
    for (let k = 0; k < 3; k++) {
      fColors[(v + k) * 3] = cTmp.r;
      fColors[(v + k) * 3 + 1] = cTmp.g;
      fColors[(v + k) * 3 + 2] = cTmp.b;
    }
  }
  flatCrag.setAttribute("color", new THREE.BufferAttribute(fColors, 3));
  toon.push(flatCrag);

  // 4 bold angular side cliff-ledge boulders (`low-poly-2.png` rock shelves)
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + seedOffset * 1.1 + 0.4;
    const rOff = half * 0.78;
    part(
      toon,
      new THREE.DodecahedronGeometry(size * 0.16, 0),
      k % 2 === 0 ? C.cragLight : C.crag,
      [cx + Math.cos(a) * rOff, top - 2.1 - k * 0.7, cz + Math.sin(a) * rOff],
      [0.25 * k, a, 0.18],
      [1.25, 1.45, 1.05],
    );
    if (k % 2 === 1) {
      part(
        glow,
        new THREE.OctahedronGeometry(0.38, 0),
        "#74eef7",
        [
          cx + Math.cos(a) * (rOff + size * 0.11),
          top - 2.8 - k * 0.7,
          cz + Math.sin(a) * (rOff + size * 0.11),
        ],
        [0.4, a, 0.35],
        [0.65, 1.85, 0.65],
      );
    }
  }
}

/** Planked wooden pier / ramp helper with side rope-post bollards. */
function buildPlankRamp(
  toon: THREE.BufferGeometry[],
  x: number,
  top: number,
  zStart: number,
  zEnd: number,
  width: number,
  plankCount: number,
): void {
  const zMin = Math.min(zStart, zEnd);
  const zMax = Math.max(zStart, zEnd);
  const len = zMax - zMin;
  const midZ = (zMin + zMax) * 0.5;

  // Twin longitudinal under-stringer beams
  for (const side of [-1, 1]) {
    part(
      toon,
      new THREE.BoxGeometry(0.22, 0.28, len),
      C.timberDark,
      [x + side * (width * 0.38), top - 0.24, midZ],
    );
  }
  // Individual weathered cross-planks + side rope-posts
  const step = len / plankCount;
  let prevLeft: Vec3 | null = null;
  let prevRight: Vec3 | null = null;
  for (let i = 0; i < plankCount; i++) {
    const pz = zMin + (i + 0.5) * step;
    const col = i % 3 === 0 ? C.timberDark : C.timber;
    part(
      toon,
      new THREE.BoxGeometry(width, 0.12, step * 0.84),
      col,
      [x, top - 0.06, pz],
    );
    if (i % 5 === 1 && i < plankCount - 2) {
      const lx = x - width * 0.46;
      const rx = x + width * 0.46;
      part(toon, new THREE.CylinderGeometry(0.07, 0.09, 0.78, 6), C.timberDark, [
        lx,
        top + 0.36,
        pz,
      ]);
      part(toon, new THREE.CylinderGeometry(0.07, 0.09, 0.78, 6), C.timberDark, [
        rx,
        top + 0.36,
        pz,
      ]);
      const curL: Vec3 = [lx, top + 0.68, pz];
      const curR: Vec3 = [rx, top + 0.68, pz];
      if (prevLeft && prevRight) {
        beam(toon, prevLeft, curL, 0.032, C.rope);
        beam(toon, prevRight, curR, 0.032, C.rope);
      }
      prevLeft = curL;
      prevRight = curR;
    }
  }
}

function buildIslands(): {
  toon: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  sheer: THREE.BufferGeometry;
  blades: THREE.BufferGeometry;
} {
  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const sheer: THREE.BufferGeometry[] = [];

  SKY_ISLANDS.forEach(({ center: [cx, top, cz], size, depth }, idx) => {
    buildMonolithBase(toon, glow, cx, top, cz, size, depth, idx * 1.17 + 0.3);

    if (cx === 0 && cz === -26) {
      // --- 1 · Sky-Arch Sanctum (Spawn Island, `01-world.png` / `05-freefall.png`) ---
      const archZ = cz - 4.8;
      const archR = 3.2;
      const pierH = 4.6;

      // Stone paving courtyard slabs leading to the launch plank
      for (let s = 0; s < 7; s++) {
        part(
          toon,
          new THREE.BoxGeometry(2.8 - (s % 2) * 0.3, 0.08, 1.3),
          s % 2 === 0 ? C.stone : C.stoneWarm,
          [0, top + 0.03, archZ + 1.8 + s * 1.55],
        );
      }

      // Twin sculpted archway columns (stepped plinth + shaft + molded capital)
      for (const side of [-1, 1]) {
        const px = side * archR;
        part(toon, new THREE.BoxGeometry(1.75, 0.55, 1.85), C.stone, [
          px,
          top + 0.275,
          archZ,
        ]);
        part(toon, new THREE.BoxGeometry(1.28, pierH, 1.42), C.stoneWarm, [
          px,
          top + 0.55 + pierH * 0.5,
          archZ,
        ]);
        part(toon, new THREE.BoxGeometry(1.65, 0.42, 1.72), C.stone, [
          px,
          top + 0.55 + pierH + 0.21,
          archZ,
        ]);
      }

      // 11 radial voussoir wedge blocks forming a true semicircular stone arch
      const archSpringY = top + 0.55 + pierH + 0.35;
      const voussoirs = 11;
      for (let v = 0; v < voussoirs; v++) {
        const theta = Math.PI * ((v + 0.5) / voussoirs); // 0 → π
        const isKeystone = v === 5;
        const vx = -Math.cos(theta) * archR;
        const vy = archSpringY + Math.sin(theta) * archR;
        part(
          toon,
          new THREE.BoxGeometry(
            isKeystone ? 1.15 : 0.96,
            isKeystone ? 1.38 : 1.08,
            isKeystone ? 1.62 : 1.44,
          ),
          isKeystone || v % 2 === 0 ? C.stone : C.stoneWarm,
          [vx, vy, archZ],
          [0, 0, theta - Math.PI * 0.5],
        );
      }
      // Mossy turf tufts perched atop the ancient arch crown
      part(toon, new THREE.IcosahedronGeometry(0.65, 0), C.turfLush, [
        -0.9,
        archSpringY + archR + 0.55,
        archZ,
      ], undefined, [1.5, 0.5, 1.1]);
      part(toon, new THREE.IcosahedronGeometry(0.5, 0), C.turf, [
        1.1,
        archSpringY + archR + 0.4,
        archZ,
      ], undefined, [1.3, 0.45, 1.0]);

      // Twin ornate braziers + lush emerald sanctuary tree + fallen ruin stones
      brazier(toon, glow, -5.6, top, cz - 3.6);
      brazier(toon, glow, 5.6, top, cz - 3.6);
      islandTree(toon, -6.2, top, cz + 4.2, C.emerald, 1.05);
      part(toon, new THREE.BoxGeometry(1.1, 0.7, 0.9), C.stone, [
        5.8,
        top + 0.35,
        cz + 3.2,
      ], [0.12, 0.4, -0.08]);

      // 18-plank cantilevered timber launch pier to (0, 344, -13)
      buildPlankRamp(toon, 0, top, cz, cz + 13, 3.0, 18);
      // Heavy diagonal under-deck timber A-struts
      beam(toon, [-1.15, top - 3.6, cz + 5.5], [-1.15, top - 0.3, cz + 11.2], 0.16, C.timberDark);
      beam(toon, [1.15, top - 3.6, cz + 5.5], [1.15, top - 0.3, cz + 11.2], 0.16, C.timberDark);
      // Rope side-railings & twin tall wind-banner standards at the plank tip
      for (const side of [-1, 1]) {
        for (let p = 0; p < 4; p++) {
          const pz = cz + 3.5 + p * 3.1;
          part(toon, new THREE.CylinderGeometry(0.07, 0.08, 1.05, 6), C.timber, [
            side * 1.45,
            top + 0.52,
            pz,
          ]);
        }
        beam(toon, [side * 1.45, top + 0.92, cz + 3.5], [side * 1.45, top + 0.92, cz + 12.8], 0.028, C.rope);

        // Tall tip banner pole + crossbar + layered rust/gold swallowtail banner
        part(toon, new THREE.CylinderGeometry(0.065, 0.085, 3.4, 7), C.timberDark, [
          side * 1.62,
          top + 1.7,
          cz + 12.8,
        ]);
        part(toon, new THREE.SphereGeometry(0.11, 8, 6), C.brass, [
          side * 1.62,
          top + 3.45,
          cz + 12.8,
        ]);
        part(toon, new THREE.BoxGeometry(0.95, 0.09, 0.09), C.timber, [
          side * 1.62,
          top + 3.15,
          cz + 12.8,
        ]);
        part(toon, new THREE.BoxGeometry(0.82, 1.75, 0.045), C.rust, [
          side * 1.62,
          top + 2.22,
          cz + 12.8,
        ]);
        part(toon, new THREE.BoxGeometry(0.84, 0.18, 0.052), C.brass, [
          side * 1.62,
          top + 1.48,
          cz + 12.8,
        ]);
      }
    }

    if (cx === -54 && cz === 42) {
      // --- 2 · West Cloud Spire & Skyfall (§4.2.2) ---
      // Crenellated stone ruin watchtower
      part(toon, new THREE.CylinderGeometry(2.5, 3.0, 2.8, 8), C.stone, [
        -56.8,
        top + 1.4,
        44.2,
      ]);
      part(toon, new THREE.CylinderGeometry(2.1, 2.45, 2.4, 8), C.stoneWarm, [
        -56.8,
        top + 3.9,
        44.2,
      ]);
      for (let m = 0; m < 8; m++) {
        const a = (m / 8) * Math.PI * 2;
        part(
          toon,
          new THREE.BoxGeometry(0.65, 0.65, 0.45),
          C.stone,
          [-56.8 + Math.sin(a) * 1.95, top + 5.35, 44.2 + Math.cos(a) * 1.95],
          [0, a, 0],
        );
      }

      // Golden-ochre canopy tree
      islandTree(toon, -50.8, top, 37.8, C.ochre, 0.95);

      // Rustic stone-and-timber windmill with terracotta cap (sails at (-50.5, 269.9, 46.85))
      part(toon, new THREE.CylinderGeometry(1.25, 1.45, 1.2, 8), C.stone, [
        -50.5,
        top + 0.6,
        45.6,
      ]);
      part(toon, new THREE.CylinderGeometry(0.88, 1.2, 2.8, 8), C.timber, [
        -50.5,
        top + 2.6,
        45.6,
      ]);
      part(toon, new THREE.ConeGeometry(1.18, 1.48, 8), C.terracotta, [
        -50.5,
        top + 4.72,
        45.6,
      ]);
      // Scalloped 3D roof-tile shingle skirt on the windmill cone (`low-poly-2.png`)
      for (let ring = 0; ring < 3; ring++) {
        const rr = 1.14 - ring * 0.28;
        const ry = top + 4.12 + ring * 0.38;
        const tiles = 8;
        for (let ti = 0; ti < tiles; ti++) {
          const ta = ((ti + (ring % 2) * 0.5) / tiles) * Math.PI * 2;
          part(
            toon,
            new THREE.BoxGeometry(rr * 0.68, 0.34, 0.12),
            (ti + ring) % 2 === 0 ? C.terracotta : "#eb8f67",
            [-50.5 + Math.sin(ta) * rr, ry, 45.6 + Math.cos(ta) * rr],
            [-0.58, ta, 0],
          );
        }
      }
      part(toon, new THREE.CylinderGeometry(0.14, 0.14, 1.3, 8), C.timberDark, [
        -50.5,
        top + 3.9,
        46.25,
      ], [Math.PI / 2, 0, 0]);
      part(toon, new THREE.SphereGeometry(0.2, 8, 6), C.brass, [
        -50.5,
        top + 3.9,
        46.9,
      ]);

      // Cascading sky-waterfall spillway + twin water ribbons + frothy mist cloud
      part(toon, new THREE.BoxGeometry(2.2, 0.75, 3.0), C.stone, [
        -47.4,
        top - 0.35,
        42,
      ]);
      part(sheer, new THREE.BoxGeometry(0.85, 35, 2.0), C.water, [
        -47.2,
        top - 18.2,
        42,
      ]);
      part(sheer, new THREE.BoxGeometry(0.45, 35, 1.1), C.foam, [
        -46.95,
        top - 18.2,
        42,
      ]);
      const mistOffsets: Vec3[] = [
        [0, 0, 0],
        [1.4, -1.2, 1.1],
        [-1.1, -0.8, -1.3],
        [0.6, 1.5, -0.9],
      ];
      for (const [mx, my, mz] of mistOffsets) {
        part(
          sheer,
          new THREE.IcosahedronGeometry(2.1, 1),
          C.mist,
          [-47.2 + mx, top - 36 + my, 42 + mz],
          undefined,
          [1.25, 0.85, 1.2],
        );
      }

      // Planked wooden jump-ramp off the south edge
      buildPlankRamp(toon, -54, top, 48, 54, 2.5, 9);
    }

    if (cx === 50 && cz === 108) {
      // --- 3 · Bridge Overlook Isle (§4.2.3) ---
      // Ruined colonnade plinth + two fluted-look columns + broken lintel
      part(toon, new THREE.BoxGeometry(3.8, 0.65, 3.2), C.stone, [
        52.4,
        top + 0.325,
        104.2,
      ]);
      part(toon, new THREE.CylinderGeometry(0.42, 0.48, 3.2, 8), C.stoneWarm, [
        51.1,
        top + 2.25,
        103.6,
      ]);
      part(toon, new THREE.CylinderGeometry(0.42, 0.48, 2.1, 8), C.stoneWarm, [
        53.7,
        top + 1.7,
        103.6,
      ]);
      part(toon, new THREE.BoxGeometry(2.2, 0.55, 0.9), C.stone, [
        51.6,
        top + 4.1,
        103.6,
      ], [0, 0, -0.06]);
      brazier(toon, glow, 45.8, top, 104.5);
      islandTree(toon, 45.5, top, 111.5, C.emerald, 0.9);

      // Multi-shard satellite crag at (64, 207.8, 117)
      buildMonolithBase(toon, glow, 64, 207.8, 117, 7.6, 11.5, 4.2);
      islandTree(toon, 65.2, 207.8, 118.2, C.ochre, 0.72);

      // Detailed 12-plank catenary rope sky-bridge
      const a: Vec3 = [57.2, top + 0.05, 110.2];
      const b: Vec3 = [61.2, 207.85, 114.4];
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      const perpX = Math.cos(yaw) * 0.62;
      const perpZ = -Math.sin(yaw) * 0.62;

      for (const side of [-1, 1]) {
        part(toon, new THREE.CylinderGeometry(0.09, 0.11, 1.45, 6), C.timberDark, [
          a[0] + perpX * side,
          a[1] + 0.72,
          a[2] + perpZ * side,
        ]);
        part(toon, new THREE.CylinderGeometry(0.09, 0.11, 1.45, 6), C.timberDark, [
          b[0] + perpX * side,
          b[1] + 0.72,
          b[2] + perpZ * side,
        ]);
      }

      const bridgeSteps = 10;
      for (let i = 0; i < bridgeSteps; i++) {
        const t0 = i / bridgeSteps;
        const t1 = (i + 1) / bridgeSteps;
        const tm = (t0 + t1) * 0.5;
        const sagM = 0.85 * Math.sin(Math.PI * tm);
        const px = a[0] + (b[0] - a[0]) * tm;
        const py = a[1] + (b[1] - a[1]) * tm - sagM;
        const pz = a[2] + (b[2] - a[2]) * tm;
        part(
          toon,
          new THREE.BoxGeometry(1.18, 0.09, 0.42),
          i % 2 === 0 ? C.timber : C.timberDark,
          [px, py, pz],
          [0, yaw, 0],
        );

        // Catenary handrail cable segments + vertical hanger ropes
        const railSag0 = 0.65 * Math.sin(Math.PI * t0);
        const railSag1 = 0.65 * Math.sin(Math.PI * t1);
        for (const side of [-1, 1]) {
          const r0: Vec3 = [
            a[0] + (b[0] - a[0]) * t0 + perpX * side,
            a[1] + 1.25 + (b[1] - a[1]) * t0 - railSag0,
            a[2] + (b[2] - a[2]) * t0 + perpZ * side,
          ];
          const r1: Vec3 = [
            a[0] + (b[0] - a[0]) * t1 + perpX * side,
            a[1] + 1.25 + (b[1] - a[1]) * t1 - railSag1,
            a[2] + (b[2] - a[2]) * t1 + perpZ * side,
          ];
          beam(toon, r0, r1, 0.026, C.rope);
          if (i % 2 === 1) {
            beam(
              toon,
              [px + perpX * side, py, pz + perpZ * side],
              [(r0[0] + r1[0]) * 0.5, (r0[1] + r1[1]) * 0.5, (r0[2] + r1[2]) * 0.5],
              0.016,
              C.rope,
            );
          }
        }
      }

      // Planked south canyon launch ramp
      buildPlankRamp(toon, 50, top, 114.5, 123, 2.5, 12);
    }

    if (cx === -28 && cz === 174) {
      // --- 4 · Cove Leap Crag (§4.2.4) ---
      // Stacked stone navigator cairn + shrubs + striped 4-ring windsock
      part(toon, new THREE.DodecahedronGeometry(0.85, 0), C.stone, [
        -31.2,
        top + 0.45,
        171.2,
      ], undefined, [1.2, 0.7, 1.1]);
      part(toon, new THREE.DodecahedronGeometry(0.55, 0), C.stoneWarm, [
        -31.1,
        top + 1.05,
        171.2,
      ], undefined, [1.1, 0.75, 1.0]);
      part(toon, new THREE.DodecahedronGeometry(0.32, 0), C.stone, [
        -31.1,
        top + 1.5,
        171.2,
      ]);

      part(toon, new THREE.CylinderGeometry(0.08, 0.11, 3.8, 7), C.timberDark, [
        -26.2,
        top + 1.9,
        175.5,
      ]);
      part(toon, new THREE.SphereGeometry(0.12, 8, 6), C.brass, [
        -26.2,
        top + 3.85,
        175.5,
      ]);
      // 4-band rust & cream tapered windsock streaming east toward Sailor's Cove
      for (let w = 0; w < 4; w++) {
        const r0 = 0.36 - w * 0.06;
        const r1 = 0.36 - (w + 1) * 0.06;
        part(
          toon,
          new THREE.CylinderGeometry(r1, r0, 0.46, 8),
          w % 2 === 0 ? C.rust : C.canvas,
          [-25.7 + w * 0.44, top + 3.55 - w * 0.06, 175.5],
          [0, 0, -Math.PI / 2 + 0.14],
        );
      }
    }
  });

  // 4-blade rustic timber-lattice + canvas windmill sails
  const bladeParts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const arm = new THREE.Group();
    void arm;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // Main wooden spar + offset cream canvas sail panel
    part(
      bladeParts,
      new THREE.CylinderGeometry(0.045, 0.06, 2.35, 6),
      C.timberDark,
      [ca * 1.18, sa * 1.18, 0],
      [0, 0, a - Math.PI / 2],
    );
    part(
      bladeParts,
      new THREE.BoxGeometry(0.56, 1.85, 0.04),
      i % 2 === 0 ? C.canvas : C.rust,
      [ca * 1.38 - sa * 0.24, sa * 1.38 + ca * 0.24, 0.03],
      [0, 0.16, a - Math.PI / 2],
    );
  }

  const merged = (bucket: THREE.BufferGeometry[]) => {
    const out = mergeGeometries(bucket);
    if (!out) throw new Error("sky islands failed to merge");
    return out;
  };
  return {
    toon: merged(toon),
    glow: merged(glow),
    sheer: merged(sheer),
    blades: merged(bladeParts),
  };
}

const toonMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.88,
  metalness: 0.02,
});
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const sheerMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.92,
  metalness: 0,
  emissive: "#effaff",
  emissiveIntensity: 0.24,
});

export function SkyIslands() {
  const geo = useMemo(() => buildIslands(), []);
  const sails = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (sails.current) {
      sails.current.rotation.z += Math.min(delta, 1 / 20) * 1.35;
    }
  });

  return (
    <group>
      <mesh geometry={geo.toon} material={toonMat} castShadow receiveShadow />
      <mesh geometry={geo.glow} material={glowMat} />
      <mesh geometry={geo.sheer} material={sheerMat} />
      <group ref={sails} position={[-50.5, 269.9, 46.95]}>
        <mesh geometry={geo.blades} material={toonMat} castShadow />
      </group>
      <RigidBody type="fixed" colliders={false}>
        {WALKABLE_RECTS.map((r, i) => (
          <CuboidCollider
            key={i}
            args={[(r.x1 - r.x0) / 2, 2, (r.z1 - r.z0) / 2]}
            position={[
              (r.x0 + r.x1) / 2,
              r.top - 2,
              (r.z0 + r.z1) / 2,
            ]}
          />
        ))}
      </RigidBody>
    </group>
  );
}
