"use client";

// One culled batch per island and material, with walkable surfaces shared
// between landing queries and the island's welded Rapier mesh.

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { resolveWorld } from "@/lib/worlds";
import {
  COMPILED_SKY_WORLDS,
  meadowBank,
  sampleSkyDeck,
  sampleSkyWorldSurface,
  skyCoursePathDist,
  SKY_RADIAL_COUNT,
  SKY_RING_COUNT,
  WALKABLE_RECTS,
  type CompiledSkyWorld,
  type SkyDeck,
} from "@/lib/sky-islands";
import { findTunnelAt, triangleIntersectsTunnel } from "@/lib/tunnels";
import { pushShaft, SHAFT_SUN_DRIFT, shaftMaterial } from "./light-shafts";

type Vec3 = [number, number, number];

// World 0 (Firstlight, §2) — the sky-world wardrobe's palette-truth
// fallbacks; skyColors() re-dresses every family per active world.
const W0 = resolveWorld(0).palette;

const C = {
  grassBright: W0.terrain.meadowSun,
  grassLush: W0.terrain.meadow,
  grassDeep: W0.terrain.meadowLush,
  grassLip: W0.terrain.terrace,
  sand: W0.terrain.sand,
  earthLight: W0.terrain.cliffHigh,
  earthMid: W0.terrain.cliffWarm,
  earthDark: W0.terrain.cliffSlate,
  earthShadow: W0.terrain.cliffDeep,
  slatePeak: W0.terrain.cliffSlate,
  snow: W0.terrain.snow,
  marble: W0.terrain.cliffHigh,
  marbleShade: W0.terrain.cliffSlate,
  plaster: W0.terrain.sand,
  terracotta: W0.trees.accent,
  terracottaDark: W0.trees.accent,
  timber: PALETTE.landmarks.timber,
  timberDark: PALETTE.landmarks.timber,
  brass: PALETTE.character.brass,
  rust: PALETTE.landmarks.pennantBlue,
  pineDark: W0.trees.canopy,
  pineMid: W0.trees.canopy,
  pineBright: W0.trees.accent,
  leafRound: W0.trees.canopy,
  leafSun: W0.trees.accent,
  shroomCap: W0.trees.accent,
  shroomCapLight: W0.trees.accent,
  shroomSpot: PALETTE.landmarks.cloudWhite,
  shroomStem: W0.terrain.sand,
  shroomGill: W0.terrain.wetSand,
  waterDeep: W0.water.deep,
  waterMid: W0.water.mid,
  waterFoam: W0.water.foam,
  lantern: W0.trees.accent,
  sporeGlow: W0.trees.accent,
  deckPath: W0.terrain.trail,
  deckPathEdge: W0.terrain.trailEdge,
} as const;

type SkyColors = Record<keyof typeof C, string> & { biome: string };

function skyColors(index: number): SkyColors {
  const { name, palette } = resolveWorld(index);
  if (name === "Windcrag") return { ...C, biome: name };
  const { terrain, trees, water, lights } = palette;
  return {
    ...C,
    biome: name,
    grassBright: terrain.meadowSun, grassLush: terrain.meadow,
    grassDeep: terrain.meadowLush, grassLip: terrain.terrace,
    earthLight: terrain.cliffHigh, earthMid: terrain.cliffWarm,
    earthDark: terrain.cliffSlate, earthShadow: terrain.cliffDeep,
    slatePeak: terrain.cliffSlate, sand: terrain.sand,
    marble: terrain.cliffHigh, marbleShade: terrain.cliffSlate,
    plaster: terrain.sand,
    terracotta: trees.accent, terracottaDark: trees.accent,
    timber: terrain.trailEdge, timberDark: terrain.trailEdge,
    rust: lights.bounce,
    waterMid: water.mid, waterDeep: water.deep,
    waterFoam: water.foam,
    pineDark: trees.canopy,
    pineMid: trees.canopy, pineBright: trees.accent,
    leafRound: trees.canopy, leafSun: trees.accent,
    shroomCap: trees.accent,
    shroomCapLight: trees.accent,
    shroomStem: terrain.sand, shroomGill: terrain.wetSand,
    lantern: trees.accent,
    sporeGlow: trees.accent,
    // The course path re-dresses with the mainland ribbon's tones, so
    // sky and ground trails swap palettes together.
    deckPath: terrain.trail,
    deckPathEdge: terrain.trailEdge,
  };
}

function hash2(a: number, b: number, salt: number): number {
  let h =
    (Math.imul(a | 0, 374761393) +
      Math.imul(b | 0, 668265263) +
      Math.imul(salt | 0, 1274126177)) >>>
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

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
  const col = new THREE.Color(hex);
  const n = flat.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  bucket.push(flat);
}

const UP_Y = new THREE.Vector3(0, 1, 0);

function beam(
  bucket: THREE.BufferGeometry[],
  a: Vec3,
  b: Vec3,
  radius: number,
  hex: string,
): void {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  if (len < 1e-3) return;
  const mid = va.clone().addScaledVector(dir, 0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(UP_Y, dir.normalize());
  part(
    bucket,
    new THREE.CylinderGeometry(radius, radius, len, 5).applyQuaternion(q),
    hex,
    [mid.x, mid.y, mid.z],
  );
}

/** Appends an axis-aligned / yawed solid box to the Rapier collider mesh so
 *  grounded players collide cleanly with cottages, temples, stairs, & bridges! */
function addColliderBox(
  colVerts: number[],
  colIndices: number[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  yaw = 0,
): void {
  const base = colVerts.length / 3;
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);
  const corners: Vec3[] = [
    [-hx, -hy, -hz],
    [hx, -hy, -hz],
    [hx, hy, -hz],
    [-hx, hy, -hz],
    [-hx, -hy, hz],
    [hx, -hy, hz],
    [hx, hy, hz],
    [-hx, hy, hz],
  ];
  for (const [lx, ly, lz] of corners) {
    colVerts.push(cx + lx * ca + lz * sa, cy + ly, cz - lx * sa + lz * ca);
  }
  const quads = [
    [0, 1, 2, 3],
    [5, 4, 7, 6],
    [4, 0, 3, 7],
    [1, 5, 6, 2],
    [3, 2, 6, 7],
    [4, 5, 1, 0],
  ];
  for (const [a, b, c, d] of quads) {
    colIndices.push(
      base + a,
      base + c,
      base + b,
      base + a,
      base + d,
      base + c,
    );
  }
}

// ---------------------------------------------------------------------------
// 1) Sky-World Polar Terrain + Turf Overhang Lip + Deep Crag Hull + Shards
// ---------------------------------------------------------------------------

function buildSkyWorldBody(
  csw: CompiledSkyWorld,
  swIdx: number,
  C: SkyColors,
  toon: THREE.BufferGeometry[],
  water: THREE.BufferGeometry[],
  colVerts: number[],
  colIndices: number[],
): void {
  const sw = csw.def;
  const posArr: number[] = [];
  const colArr: number[] = [];

  const grassA = new THREE.Color(C.grassBright);
  const grassB = new THREE.Color(C.grassLush);
  const grassC = new THREE.Color(C.grassDeep);
  const sandCol = new THREE.Color(C.sand);
  const peakCol = new THREE.Color(
    sw.theme === "mushroom" ? C.slatePeak : C.earthLight,
  );
  const peakDark = new THREE.Color(C.earthMid);
  const snowCol = new THREE.Color(C.snow);
  const marbleFloor = new THREE.Color(C.marble);

  // Push shared polar-grid vertices once so Rapier's TrimeshCollider welds
  // adjacent triangle edges cleanly (zero internal-edge capsule snagging!).
  const gridColBase = colVerts.length / 3;
  const totalGridVerts = (SKY_RING_COUNT + 1) * SKY_RADIAL_COUNT;
  for (let vi = 0; vi < totalGridVerts; vi++) {
    colVerts.push(csw.xGrid[vi], csw.topGrid[vi], csw.zGrid[vi]);
  }

  const emitTri = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    color: THREE.Color,
    colTri?: [number, number, number],
  ) => {
    if (triangleIntersectsTunnel(ax, ay, az, bx, by, bz, cx, cy, cz)) return;

    posArr.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let k = 0; k < 3; k++) colArr.push(color.r, color.g, color.b);

    if (colTri) {
      colIndices.push(
        gridColBase + colTri[0],
        gridColBase + colTri[1],
        gridColBase + colTri[2],
      );
    }
  };

  const baseTopColor = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    salt: number,
  ): THREE.Color => {
    if (sw.theme === "sanctum") {
      return marbleFloor.clone().multiplyScalar(0.95 + 0.08 * hash2(salt, 3, swIdx));
    }
    const my = (ay + by + cy) / 3;
    const relY = my - sw.baseY;
    // Normal Y for slope coloring
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    const normalY = Math.abs(ny) / nLen;

    const jitter = 0.94 + 0.12 * hash2(salt, swIdx, 19);
    if (sw.pool && relY < -0.2) {
      const mx = (ax + bx + cx) / 3;
      const mz = (az + bz + cz) / 3;
      const pq = Math.hypot(
        (mx - (sw.cx + sw.pool.dx)) / (sw.pool.rx * 1.15),
        (mz - (sw.cz + sw.pool.dz)) / (sw.pool.rz * 1.15),
      );
      if (pq < 1.05) {
        return sandCol.clone().multiplyScalar(jitter);
      }
    }
    if (sw.run) {
      const bank = Math.abs(meadowBank(sw, (ax + bx + cx) / 3, (az + bz + cz) / 3));
      const turf = bank < 0.17 ? grassA : bank < 0.38 ? grassB : grassC;
      return (normalY < 0.72 ? peakCol : turf).clone().multiplyScalar(jitter);
    }
    if (relY > 56 && (C.biome === "Windcrag" || C.biome === "Frostfjord")) {
      return snowCol.clone().multiplyScalar(jitter);
    }
    if (normalY < 0.64 || relY > 18) {
      return (relY > 30 ? peakCol : peakDark).clone().multiplyScalar(jitter);
    }
    const gPick = Math.sin((ax + bx + cx) * 0.024 + sw.seed) + Math.cos((az + bz + cz) * 0.03);
    const baseG = gPick > 0.82 ? grassA : gPick > -0.85 ? grassB : grassC;
    return baseG.clone().multiplyScalar(jitter);
  };

  // The painted course path (sky-trail plan Task 4): a worn ribbon from
  // each stop's entry lip to its takeoff lip, in the mainland ribbon's
  // per-world trail tones (sky and ground trails re-dress together).
  // Only walkable grades take the paint — steep faces stay rock — and
  // the band is hiking-path scale (mirrors faceColor's trail gate).
  const PATH_W = Math.max(4, 0.032 * sw.radius);
  const pathCol = new THREE.Color(C.deckPath);
  const pathEdge = new THREE.Color(C.deckPathEdge);
  const pickTopColor = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    salt: number,
  ): THREE.Color => {
    const base = baseTopColor(ax, ay, az, bx, by, bz, cx, cy, cz, salt);
    if (!csw.course || sw.theme === "sanctum") return base;
    // Face normal Y (the same cross product baseTopColor uses).
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const ny = uz * vx - ux * vz;
    const nLen =
      Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx) || 1;
    if (Math.abs(ny) / nLen < 0.55) return base;
    const d = skyCoursePathDist(csw, (ax + bx + cx) / 3, (az + bz + cz) / 3);
    const jitter = 0.94 + 0.12 * hash2(salt, swIdx, 19);
    if (d <= PATH_W) return pathCol.clone().multiplyScalar(jitter);
    if (d <= PATH_W + 2.2)
      return base.clone().lerp(pathEdge, 1 - (d - PATH_W) / 2.2);
    return base;
  };

  // A) Top Walkable Polar Surface (`r = 0 .. SKY_RING_COUNT`)
  for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
    const sn = (s + 1) % SKY_RADIAL_COUNT;
    // Inner fan (`r = 0 -> 1`)
    {
      const ic = 0;
      const ia = SKY_RADIAL_COUNT + s;
      const ib = SKY_RADIAL_COUNT + sn;
      const col = pickTopColor(
        csw.xGrid[ic],
        csw.topGrid[ic],
        csw.zGrid[ic],
        csw.xGrid[ib],
        csw.topGrid[ib],
        csw.zGrid[ib],
        csw.xGrid[ia],
        csw.topGrid[ia],
        csw.zGrid[ia],
        s * 7 + 1,
      );
      emitTri(
        csw.xGrid[ic],
        csw.topGrid[ic],
        csw.zGrid[ic],
        csw.xGrid[ib],
        csw.topGrid[ib],
        csw.zGrid[ib],
        csw.xGrid[ia],
        csw.topGrid[ia],
        csw.zGrid[ia],
        col,
        [ic, ib, ia],
      );
    }

    // Outer rings (`r = 1 .. SKY_RING_COUNT - 1`) — split along (r,s)->(r+1,sn)
    for (let r = 1; r < SKY_RING_COUNT; r++) {
      const i00 = r * SKY_RADIAL_COUNT + s;
      const i01 = r * SKY_RADIAL_COUNT + sn;
      const i10 = (r + 1) * SKY_RADIAL_COUNT + s;
      const i11 = (r + 1) * SKY_RADIAL_COUNT + sn;

      const c1 = pickTopColor(
        csw.xGrid[i00],
        csw.topGrid[i00],
        csw.zGrid[i00],
        csw.xGrid[i11],
        csw.topGrid[i11],
        csw.zGrid[i11],
        csw.xGrid[i10],
        csw.topGrid[i10],
        csw.zGrid[i10],
        r * 37 + s * 2,
      );
      emitTri(
        csw.xGrid[i00],
        csw.topGrid[i00],
        csw.zGrid[i00],
        csw.xGrid[i11],
        csw.topGrid[i11],
        csw.zGrid[i11],
        csw.xGrid[i10],
        csw.topGrid[i10],
        csw.zGrid[i10],
        c1,
        [i00, i11, i10],
      );

      const c2 = pickTopColor(
        csw.xGrid[i00],
        csw.topGrid[i00],
        csw.zGrid[i00],
        csw.xGrid[i01],
        csw.topGrid[i01],
        csw.zGrid[i01],
        csw.xGrid[i11],
        csw.topGrid[i11],
        csw.zGrid[i11],
        r * 37 + s * 2 + 1,
      );
      emitTri(
        csw.xGrid[i00],
        csw.topGrid[i00],
        csw.zGrid[i00],
        csw.xGrid[i01],
        csw.topGrid[i01],
        csw.zGrid[i01],
        csw.xGrid[i11],
        csw.topGrid[i11],
        csw.zGrid[i11],
        c2,
        [i00, i01, i11],
      );
    }
  }

  // B) Lush Overhanging Faceted Green Turf Lip (`Images 2, 3, & 4`)
  const lipColA = new THREE.Color(C.grassLip);
  const lipColB = new THREE.Color(C.grassDeep);
  const lipDrop = sw.radius > 50 ? 3.4 : 2.3;
  const lipOut = sw.radius > 50 ? 1.6 : 1.0;

  const lipX = new Float32Array(SKY_RADIAL_COUNT);
  const lipY = new Float32Array(SKY_RADIAL_COUNT);
  const lipZ = new Float32Array(SKY_RADIAL_COUNT);

  for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
    const rimIdx = SKY_RING_COUNT * SKY_RADIAL_COUNT + s;
    const ang = (s / SKY_RADIAL_COUNT) * Math.PI * 2;
    const rLip = csw.rimRadii[s] + lipOut * (0.8 + 0.4 * hash2(s, swIdx, 71));
    lipX[s] = sw.cx + Math.cos(ang) * rLip;
    lipZ[s] = sw.cz + Math.sin(ang) * rLip;
    lipY[s] =
      csw.topGrid[rimIdx] - lipDrop * (0.82 + 0.45 * hash2(s, swIdx, 83));
  }

  for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
    const sn = (s + 1) % SKY_RADIAL_COUNT;
    const i0 = SKY_RING_COUNT * SKY_RADIAL_COUNT + s;
    const i1 = SKY_RING_COUNT * SKY_RADIAL_COUNT + sn;
    const lc = (s % 2 === 0 ? lipColA : lipColB)
      .clone()
      .multiplyScalar(0.92 + 0.14 * hash2(s, swIdx, 97));

    emitTri(
      csw.xGrid[i0],
      csw.topGrid[i0],
      csw.zGrid[i0],
      lipX[sn],
      lipY[sn],
      lipZ[sn],
      lipX[s],
      lipY[s],
      lipZ[s],
      lc,
    );
    emitTri(
      csw.xGrid[i0],
      csw.topGrid[i0],
      csw.zGrid[i0],
      csw.xGrid[i1],
      csw.topGrid[i1],
      csw.zGrid[i1],
      lipX[sn],
      lipY[sn],
      lipZ[sn],
      lc,
    );

    // Hanging triangular grass drapes every 2nd segment!
    if (s % 2 === 0 && sw.theme !== "sanctum") {
      const mx = (lipX[s] + lipX[sn]) * 0.5;
      const mz = (lipZ[s] + lipZ[sn]) * 0.5;
      const my = (lipY[s] + lipY[sn]) * 0.5 - (1.8 + 2.2 * hash2(s, swIdx, 109));
      emitTri(lipX[s], lipY[s], lipZ[s], lipX[sn], lipY[sn], lipZ[sn], mx, my, mz, lipColB);
    }
  }

  // C) Deep Chiseled Inverted Terracotta-Umber & Slate Rock Hull
  const HULL_RINGS = 10;
  const hullVertsX = new Float32Array((HULL_RINGS + 1) * SKY_RADIAL_COUNT);
  const hullVertsY = new Float32Array((HULL_RINGS + 1) * SKY_RADIAL_COUNT);
  const hullVertsZ = new Float32Array((HULL_RINGS + 1) * SKY_RADIAL_COUNT);

  const earthPalette = [
    new THREE.Color(C.earthLight),
    new THREE.Color(C.earthMid),
    new THREE.Color(C.earthDark),
    new THREE.Color(C.earthShadow),
  ];

  for (let hr = 0; hr <= HULL_RINGS; hr++) {
    const v = hr / HULL_RINGS; // 0 (under turf lip) -> 1 (near bottom tip)
    for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
      const idx = hr * SKY_RADIAL_COUNT + s;
      if (hr === 0) {
        hullVertsX[idx] = lipX[s];
        hullVertsZ[idx] = lipZ[s];
        hullVertsY[idx] = lipY[s];
        continue;
      }
      const ang =
        (s / SKY_RADIAL_COUNT) * Math.PI * 2 +
        (hash2(hr, s, swIdx * 17 + 3) - 0.5) * 0.14;
      const taper = Math.pow(1 - v * 0.88, 0.78);
      const cragJit = 0.76 + 0.44 * hash2(hr * 11, s * 7, swIdx * 23 + 9);
      const rad = csw.rimRadii[s] * taper * (sw.run ? 0.68 + 0.32 * cragJit : cragJit);
      hullVertsX[idx] = sw.cx + Math.cos(ang) * rad;
      hullVertsZ[idx] = sw.cz + Math.sin(ang) * rad;
      hullVertsY[idx] =
        sw.baseY -
        lipDrop -
        Math.pow(v, 1.06) *
          (sw.depth - lipDrop) *
          (0.88 + 0.24 * hash2(hr, s, swIdx * 29 + 5));
      if (sw.run) {
        hullVertsY[idx] += (1 - v) * (csw.topGrid[SKY_RING_COUNT * SKY_RADIAL_COUNT + s] - sw.baseY);
      }
    }
  }

  for (let hr = 0; hr < HULL_RINGS; hr++) {
    for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
      const sn = (s + 1) % SKY_RADIAL_COUNT;
      const a = hr * SKY_RADIAL_COUNT + s;
      const b = hr * SKY_RADIAL_COUNT + sn;
      const c = (hr + 1) * SKY_RADIAL_COUNT + s;
      const d = (hr + 1) * SKY_RADIAL_COUNT + sn;

      const shadeIdx = Math.min(3, Math.floor((hr / HULL_RINGS) * 3.2));
      const rc1 = earthPalette[shadeIdx]
        .clone()
        .multiplyScalar(0.88 + 0.24 * hash2(hr, s, swIdx + 131));
      const rc2 = earthPalette[Math.min(3, shadeIdx + (s % 2))]
        .clone()
        .multiplyScalar(0.86 + 0.24 * hash2(hr + 5, s, swIdx + 149));

      emitTri(
        hullVertsX[a],
        hullVertsY[a],
        hullVertsZ[a],
        hullVertsX[b],
        hullVertsY[b],
        hullVertsZ[b],
        hullVertsX[d],
        hullVertsY[d],
        hullVertsZ[d],
        rc1,
      );
      emitTri(
        hullVertsX[a],
        hullVertsY[a],
        hullVertsZ[a],
        hullVertsX[d],
        hullVertsY[d],
        hullVertsZ[d],
        hullVertsX[c],
        hullVertsY[c],
        hullVertsZ[c],
        rc2,
      );
    }
  }

  // Bottom apex cap closing the inverted rock cone
  const tipX = sw.cx + (hash2(swIdx, 1, 211) - 0.5) * 5;
  const tipZ = sw.cz + (hash2(swIdx, 2, 223) - 0.5) * 5;
  const tipY = sw.baseY - sw.depth;
  for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
    const sn = (s + 1) % SKY_RADIAL_COUNT;
    const a = HULL_RINGS * SKY_RADIAL_COUNT + s;
    const b = HULL_RINGS * SKY_RADIAL_COUNT + sn;
    emitTri(
      hullVertsX[a],
      hullVertsY[a],
      hullVertsZ[a],
      hullVertsX[b],
      hullVertsY[b],
      hullVertsZ[b],
      tipX,
      tipY,
      tipZ,
      earthPalette[3],
    );
  }

  const bodyGeo = new THREE.BufferGeometry();
  bodyGeo.setAttribute("position", new THREE.Float32BufferAttribute(posArr, 3));
  bodyGeo.setAttribute("color", new THREE.Float32BufferAttribute(colArr, 3));
  bodyGeo.computeVertexNormals();
  toon.push(bodyGeo);

  // D) Floating Low-Poly Rock Shards beneath the crag hull (`Image 4`!)
  const shardCount = sw.radius > 60 ? 9 : 4;
  for (let k = 0; k < shardCount; k++) {
    const sa = (k / shardCount) * Math.PI * 2 + sw.seed;
    const sr = sw.radius * (0.22 + 0.52 * hash2(k, swIdx, 307));
    const sy =
      sw.baseY -
      sw.depth * (0.58 + 0.48 * hash2(k, swIdx, 313)) -
      6 * hash2(k, swIdx, 317);
    const w = 1.4 + 2.2 * hash2(k, swIdx, 331);
    const h = 3.8 + 5.5 * hash2(k, swIdx, 337);
    part(
      toon,
      new THREE.OctahedronGeometry(1, 0),
      k % 2 === 0 ? C.earthLight : C.earthDark,
      [sw.cx + Math.cos(sa) * sr, sy, sw.cz + Math.sin(sa) * sr],
      [
        (hash2(k, 1, swIdx) - 0.5) * 0.25,
        sa,
        (hash2(k, 2, swIdx) - 0.5) * 0.25,
      ],
      [w, h, w * 0.88],
    );
  }

  // E) Turquoise Lagoon Pool + Cascading 3D Waterfalls + Splash Mist (`Images 2, 3, 4`)
  const waterLevel = sw.baseY - 0.35;
  if (sw.pool) {
    const p = sw.pool;
    const poolGeo = new THREE.CylinderGeometry(1, 1, 0.25, 18);
    part(
      water,
      poolGeo,
      C.waterMid,
      [sw.cx + p.dx, waterLevel, sw.cz + p.dz],
      undefined,
      [p.rx * 0.96, 1, p.rz * 0.96],
    );
  }

  for (let wi = 0; wi < sw.waterfalls.length; wi++) {
    const wf = sw.waterfalls[wi];
    const ca = Math.cos(wf.angle);
    const sa = Math.sin(wf.angle);
    let sIdx = Math.round((wf.angle / (Math.PI * 2)) * SKY_RADIAL_COUNT) % SKY_RADIAL_COUNT;
    if (sIdx < 0) sIdx += SKY_RADIAL_COUNT;
    const rimR = csw.rimRadii[sIdx];

    // Stream channel from island interior to the rim lip
    const startR = sw.pool ? rimR * 0.38 : rimR * 0.62;
    const streamLen = rimR - startR + 1.4;
    const midR = (startR + rimR) * 0.5;
    part(
      water,
      new THREE.BoxGeometry(wf.width * 0.85, 0.28, streamLen),
      C.waterMid,
      [sw.cx + ca * midR, waterLevel, sw.cz + sa * midR],
      [0, Math.PI / 2 - wf.angle, 0],
    );

    // Cascading vertical 3D waterfall ribbon + bright white foam streaks!
    const lipWorldX = sw.cx + ca * (rimR + 1.1);
    const lipWorldZ = sw.cz + sa * (rimR + 1.1);
    const fallYaw = Math.atan2(ca, sa);

    const SEGS = 5;
    const segH = wf.drop / SEGS;
    for (let sg = 0; sg < SEGS; sg++) {
      const frac = (sg + 0.5) / SEGS;
      const wTaper = wf.width * 1.18 * (1 - frac * 0.24);
      const ySeg = waterLevel - (sg + 0.5) * segH;
      const outDrift = 0.9 + frac * 2.4;
      part(
        water,
        new THREE.BoxGeometry(wTaper, segH * 1.04, 1.45),
        sg % 2 === 0 ? C.waterMid : C.waterDeep,
        [lipWorldX + ca * outDrift, ySeg, lipWorldZ + sa * outDrift],
        [0.03, fallYaw, 0],
      );
      // Crisp white low-poly foam streak down the waterfall face
      part(
        toon,
        new THREE.BoxGeometry(wTaper * 0.42, segH * 0.94, 1.65),
        C.waterFoam,
        [lipWorldX + ca * (outDrift + 0.18), ySeg, lipWorldZ + sa * (outDrift + 0.18)],
        [0.03, fallYaw, 0],
      );
    }

    // White foam crest puffs at the top lip & splash mist puffs at the bottom!
    for (let pf = -1; pf <= 1; pf++) {
      const tx = -sa * pf * wf.width * 0.32;
      const tz = ca * pf * wf.width * 0.32;
      part(
        toon,
        new THREE.DodecahedronGeometry(0.95 + Math.abs(pf) * -0.2, 0),
        C.waterFoam,
        [lipWorldX + tx, waterLevel + 0.2, lipWorldZ + tz],
      );
      part(
        toon,
        new THREE.DodecahedronGeometry(1.7 - Math.abs(pf) * 0.35, 0),
        C.waterFoam,
        [
          lipWorldX + ca * 3.0 + tx * 1.3,
          waterLevel - wf.drop + 0.6,
          lipWorldZ + sa * 3.0 + tz * 1.3,
        ],
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 2) Low-Poly Buildings, Temples, Mushrooms, Trees, Bridges & Sanctum
// ---------------------------------------------------------------------------

/** Charming white-plaster cottage with terracotta pitched roof (`Images 3 & 4`). */
function addCottage(
  C: SkyColors,
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  colVerts: number[],
  colIndices: number[],
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale = 1,
): void {
  const w = 5.2 * scale;
  const h = 3.8 * scale;
  const d = 4.4 * scale;
  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);

  // Stone foundation plinth (prevents floating corners on slopes!)
  part(toon, new THREE.BoxGeometry(w * 1.08, 2.4, d * 1.08), C.earthDark, [x, y - 0.8, z], [0, yaw, 0]);
  // White plaster walls
  part(toon, new THREE.BoxGeometry(w, h, d), C.plaster, [x, y + h * 0.5, z], [0, yaw, 0]);
  // Terracotta 4-sided / pitched low-poly roof
  part(
    toon,
    new THREE.ConeGeometry(Math.hypot(w, d) * 0.58, 2.5 * scale, 4),
    C.terracotta,
    [x, y + h + 1.15 * scale, z],
    [0, yaw + Math.PI / 4, 0],
  );
  // Dark timber doorway + warm lit window
  const doorDist = d * 0.51;
  part(
    toon,
    new THREE.BoxGeometry(1.0 * scale, 1.8 * scale, 0.18),
    C.timberDark,
    [x + sa * doorDist, y + 0.9 * scale, z + ca * doorDist],
    [0, yaw, 0],
  );
  part(
    glow,
    new THREE.BoxGeometry(0.85 * scale, 0.85 * scale, 0.2),
    C.lantern,
    [
      x + sa * doorDist + ca * w * 0.26,
      y + h * 0.58,
      z + ca * doorDist - sa * w * 0.26,
    ],
    [0, yaw, 0],
  );

  addColliderBox(colVerts, colIndices, x, y + h * 0.5, z, w, h + 1.5, d, yaw);
}

/** Alpine white chapel with tall square bell-tower spire (`Image 4`!). */
function addBellChapel(
  C: SkyColors,
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  colVerts: number[],
  colIndices: number[],
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale = 1,
): void {
  addCottage(C, toon, glow, colVerts, colIndices, x, y, z, yaw, scale * 1.25);
  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);
  const tx = x - ca * 3.4 * scale;
  const tz = z + sa * 3.4 * scale;
  const th = 11.5 * scale;
  part(
    toon,
    new THREE.BoxGeometry(2.8 * scale, th, 2.8 * scale),
    C.plaster,
    [tx, y + th * 0.5, tz],
    [0, yaw, 0],
  );
  part(
    toon,
    new THREE.ConeGeometry(2.3 * scale, 4.2 * scale, 4),
    C.terracottaDark,
    [tx, y + th + 2.0 * scale, tz],
    [0, yaw + Math.PI / 4, 0],
  );
  part(
    glow,
    new THREE.BoxGeometry(0.9 * scale, 1.3 * scale, 3.0 * scale),
    C.lantern,
    [tx, y + th * 0.82, tz],
    [0, yaw, 0],
  );
  addColliderBox(colVerts, colIndices, tx, y + th * 0.5, tz, 2.9 * scale, th + 2, 2.9 * scale, yaw);
}

function makeGablePrism(width: number, height: number, length: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hl = length * 0.5;
  const verts = new Float32Array([
    -hw, 0, -hl,
     hw, 0, -hl,
     0, height, -hl,
    -hw, 0,  hl,
     hw, 0,  hl,
     0, height,  hl,
  ]);
  const idx = [
    0, 2, 1, // -Z pediment
    3, 4, 5, // +Z pediment
    0, 3, 5, 0, 5, 2, // Left roof slope
    1, 2, 5, 1, 5, 4, // Right roof slope
    0, 1, 4, 0, 4, 3, // Bottom soffit
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(verts, 3));
  g.setIndex(idx);
  return g;
}

/** Classical White Marble Colonnade Temple + Hillside Staircase (`Image 3`!). */
function addClassicalTemple(
  C: SkyColors,
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  colVerts: number[],
  colIndices: number[],
  x: number,
  y: number,
  z: number,
  yaw: number,
): void {
  // 3-step marble stylobate
  part(toon, new THREE.BoxGeometry(16.5, 1.4, 21.0), C.marbleShade, [x, y + 0.5, z], [0, yaw, 0]);
  part(toon, new THREE.BoxGeometry(14.8, 0.9, 19.2), C.marble, [x, y + 1.4, z], [0, yaw, 0]);
  addColliderBox(colVerts, colIndices, x, y + 0.5, z, 16.5, 1.4, 21.0, yaw);
  addColliderBox(colVerts, colIndices, x, y + 1.4, z, 14.8, 0.9, 19.2, yaw);

  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);
  const toWorld = (lx: number, ly: number, lz: number): Vec3 => [
    x + lx * ca + lz * sa,
    y + ly,
    z - lx * sa + lz * ca,
  ];

  // Perimeter fluted columns (4 × 5)
  for (let ix = -1.5; ix <= 1.5; ix += 1) {
    for (let iz = -2; iz <= 2; iz += 1) {
      if (Math.abs(ix) < 1.4 && Math.abs(iz) < 1.9) continue;
      const p = toWorld(ix * 4.0, 5.2, iz * 4.0);
      part(toon, new THREE.CylinderGeometry(0.52, 0.62, 6.8, 7), C.marble, p);
    }
  }
  // Inner cella + golden sanctuary brazier
  part(toon, new THREE.BoxGeometry(7.2, 6.4, 10.5), C.marbleShade, toWorld(0, 5.0, 0), [0, yaw, 0]);
  addColliderBox(colVerts, colIndices, ...toWorld(0, 5.0, 0), 7.2, 6.4, 10.5, yaw);
  part(glow, new THREE.OctahedronGeometry(1.1, 0), C.lantern, toWorld(0, 4.2, 6.2));

  // Architrave + upright triangular marble pediment gable roof (`Image 3`!)
  part(toon, new THREE.BoxGeometry(15.2, 1.1, 19.6), C.marble, toWorld(0, 9.1, 0), [0, yaw, 0]);
  part(
    toon,
    makeGablePrism(16.0, 3.6, 20.2),
    C.terracotta,
    toWorld(0, 9.65, 0),
    [0, yaw, 0],
  );
  part(
    toon,
    makeGablePrism(14.4, 2.9, 20.5),
    C.marble,
    toWorld(0, 9.7, 0),
    [0, yaw, 0],
  );

}

/** Giant Spotted Rose-Pink Low-Poly Mushroom (`Image 2`!). */
function addGiantMushroom(
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  C: SkyColors,
  x: number,
  y: number,
  z: number,
  scale: number,
  yaw: number,
): void {
  const stemH = 5.4 * scale;
  // Slightly tilted cream stalk
  part(
    toon,
    new THREE.CylinderGeometry(0.55 * scale, 0.92 * scale, stemH, 7),
    C.shroomStem,
    [x, y + stemH * 0.46, z],
    [0.06, yaw, -0.05],
  );
  // Warm gill collar
  part(
    toon,
    new THREE.CylinderGeometry(2.6 * scale, 0.7 * scale, 0.9 * scale, 9),
    C.shroomGill,
    [x, y + stemH * 0.9, z],
    [0.06, yaw, -0.05],
  );
  // Plump faceted rose-pink cap dome
  const capY = y + stemH * 0.98;
  part(
    toon,
    new THREE.IcosahedronGeometry(3.2 * scale, 1),
    scale > 1.25 ? C.shroomCap : C.shroomCapLight,
    [x, capY, z],
    [0.06, yaw, -0.05],
    [1.18, 0.62, 1.18],
  );
  // Crisp white low-poly spots studded across the cap!
  for (let sp = 0; sp < 7; sp++) {
    const a = (sp / 7) * Math.PI * 2 + yaw;
    const r = (1.3 + (sp % 2) * 1.15) * scale;
    const sy = capY + (1.55 - (sp % 2) * 0.55) * scale;
    part(
      toon,
      new THREE.DodecahedronGeometry(0.46 * scale, 0),
      C.shroomSpot,
      [x + Math.cos(a) * r, sy, z + Math.sin(a) * r],
      undefined,
      [1.1, 0.45, 1.1],
    );
  }
  // Tiny glowing fairy-spore crystal tucked at the base
  part(
    glow,
    new THREE.OctahedronGeometry(0.45 * scale, 0),
    C.sporeGlow,
    [x + Math.cos(yaw) * scale, y + 0.4 * scale, z + Math.sin(yaw) * scale],
  );
}

/** Stacked Conical Spruce/Cypress Pine (`Images 2, 3, & 4`). */
function addPineTree(
  toon: THREE.BufferGeometry[],
  C: SkyColors,
  x: number,
  y: number,
  z: number,
  scale: number,
  cypress = false,
): void {
  part(toon, new THREE.CylinderGeometry(0.24 * scale, 0.36 * scale, 2.2 * scale, 5), C.timberDark, [
    x,
    y + 0.9 * scale,
    z,
  ]);
  if (cypress) {
    part(
      toon,
      new THREE.IcosahedronGeometry(1.45 * scale, 0),
      C.pineMid,
      [x, y + 4.0 * scale, z],
      [0, x * 0.3, 0],
      [0.85, 2.35, 0.85],
    );
  } else {
    part(toon, new THREE.ConeGeometry(1.45 * scale, 3.1 * scale, 6), C.pineDark, [x, y + 2.5 * scale, z]);
    part(toon, new THREE.ConeGeometry(1.15 * scale, 2.8 * scale, 6), C.pineMid, [x, y + 4.2 * scale, z]);
    part(toon, new THREE.ConeGeometry(0.82 * scale, 2.3 * scale, 6), C.pineBright, [x, y + 5.6 * scale, z]);
  }
}

/** Plump Faceted Broadleaf Tree (`Images 2 & 3`). */
function addRoundTree(
  toon: THREE.BufferGeometry[],
  C: SkyColors,
  x: number,
  y: number,
  z: number,
  scale: number,
): void {
  part(toon, new THREE.CylinderGeometry(0.26 * scale, 0.4 * scale, 2.6 * scale, 5), C.timber, [
    x,
    y + 1.1 * scale,
    z,
  ]);
  part(
    toon,
    new THREE.IcosahedronGeometry(2.1 * scale, 1),
    C.leafRound,
    [x, y + 3.6 * scale, z],
    [0.2, z * 0.2, 0],
    [1.1, 0.95, 1.1],
  );
  part(
    toon,
    new THREE.DodecahedronGeometry(1.35 * scale, 0),
    C.leafSun,
    [x + 0.8 * scale, y + 4.4 * scale, z - 0.5 * scale],
  );
}

function addCrossing(
  toon: THREE.BufferGeometry[],
  colVerts: number[],
  colIndices: number[],
  C: SkyColors,
  deck: SkyDeck,
): void {
  const { x, z, yaw, heights, width, length } = deck;
  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);
  const span = length / (heights.length - 1);
  const bridge = deck.kind === "bridge";
  const depth = bridge ? 0.54 : 2;
  const start = colVerts.length / 3;
  const positions: number[] = [];
  const colors: number[] = [];
  const stone = [new THREE.Color(C.marble), new THREE.Color(C.marbleShade)];
  const side = new THREE.Color(bridge ? C.timberDark : C.marbleShade);
  function quad(a: number, b: number, c: number, d: number, color: THREE.Color) {
    for (const idx of [a, b, c, a, c, d]) {
      colIndices.push(idx);
      positions.push(colVerts[3 * idx], colVerts[3 * idx + 1], colVerts[3 * idx + 2]);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let i = 0; i < heights.length; i++) {
    const off = i * span - length / 2;
    const y = heights[i];
    const j = start + 4 * i;
    for (const sign of [-1, 1]) {
      const px = x + sa * off + ca * sign * width / 2;
      const pz = z + ca * off - sa * sign * width / 2;
      colVerts.push(px, y, pz, px, y - depth, pz);
      if (bridge && i % 3 === 0) {
        part(toon, new THREE.BoxGeometry(0.38, 1.6, 0.38), C.timber, [px, y + 0.2, pz], [0, yaw, 0]);
        part(toon, new THREE.BoxGeometry(0.46, 0.15, 0.46), C.brass, [px, y + 1, pz], [0, yaw, 0]);
      }
      if (bridge && (i === 3 || i === 9)) {
        part(toon, new THREE.BoxGeometry(0.96, 4, 1.3), C.marbleShade, [px, y - 2.2, pz], [0, yaw, 0]);
      }
    }
    if (i === 0) {
      quad(j, j + 2, j + 3, j + 1, side);
      continue;
    }
    quad(j - 4, j, j + 2, j - 2, stone[i % 2]);
    quad(j - 3, j - 1, j + 3, j + 1, side);
    quad(j - 4, j - 3, j + 1, j, side);
    quad(j - 2, j + 2, j + 3, j - 1, side);
    if (i === heights.length - 1) quad(j, j + 1, j + 3, j + 2, side);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  toon.push(geo);
}

/** Populates architecture, temples, villages, mushrooms & forests on `csw`. */
function populateSkyWorldProps(
  csw: CompiledSkyWorld,
  swIdx: number,
  C: SkyColors,
  toon: THREE.BufferGeometry[],
  glow: THREE.BufferGeometry[],
  shafts: THREE.BufferGeometry[],
  colVerts: number[],
  colIndices: number[],
): void {
  const sw = csw.def;
  const cx = sw.cx;
  const cz = sw.cz;
  const top = sw.baseY;

  // Special Case 0: 3,000 m Launch Sanctuary Arch-Isle (`launch-sanctum`)
  if (sw.id === "launch-sanctum") {
    // Classical twin marble gateway arch & 24-plank timber skydiving pier to z = -92!
    for (const side of [-1, 1]) {
      part(toon, new THREE.BoxGeometry(2.4, 1.6, 2.4), C.marbleShade, [cx + side * 6.8, top + 0.8, cz - 2]);
      part(toon, new THREE.CylinderGeometry(0.95, 1.15, 11.5, 7), C.marble, [cx + side * 6.8, top + 6.8, cz - 2]);
      part(glow, new THREE.OctahedronGeometry(1.1, 0), C.lantern, [cx + side * 8.5, top + 3.2, cz + 8]);
    }
    part(toon, new THREE.BoxGeometry(16.8, 1.8, 2.6), C.marble, [cx, top + 13.0, cz - 2]);
    part(
      toon,
      makeGablePrism(17.4, 3.4, 2.8),
      C.marbleShade,
      [cx, top + 13.9, cz - 2],
    );

    const pier = WALKABLE_RECTS[0];
    const step = (pier.z1 - pier.z0) / 24;
    for (let i = 0; i < 24; i++) {
      part(
        toon,
        new THREE.BoxGeometry(pier.x1 - pier.x0, 0.28, step * 0.98),
        i % 2 === 0 ? C.timber : C.timberDark,
        [cx, pier.top - 0.14, pier.z0 + (i + 0.5) * step],
      );
    }
    const end = pier.z1;
    beam(toon, [cx - 1.3, top - 5.2, cz + 10], [cx - 1.3, pier.top - 0.28, end - 1.5], 0.22, C.timberDark);
    beam(toon, [cx + 1.3, top - 5.2, cz + 10], [cx + 1.3, pier.top - 0.28, end - 1.5], 0.22, C.timberDark);
    for (const side of [-1, 1]) {
      part(toon, new THREE.CylinderGeometry(0.09, 0.11, 3.8, 6), C.timberDark, [
        cx + side * 1.55,
        pier.top + 1.9,
        end - 0.6,
      ]);
      part(toon, new THREE.BoxGeometry(0.9, 1.9, 0.06), C.rust, [
        cx + side * 1.55,
        pier.top + 2.4,
        end - 0.6,
      ]);
    }

    // W1 · the dawn pair through the gateway (light-shafts.ts): the
    // low sun crosses the arch's opening and pools at the pier's
    // threshold — the painted bar of morning light a diver walks
    // through on the way to the launch. The west member crosses the
    // walk line at knee height (its pool lands on the first planks),
    // the east echo gilds the grass past the opening's far side;
    // both lean with the world's one sun (SHAFT_SUN_DRIFT), so the
    // light stays one weather with the falls and the tunnel bores.
    // The hour rides the shared material — peach at Firstlight's
    // dawn launch, silver if a later night ever catches it.
    {
      const fallM = 11.55;
      pushShaft(
        shafts,
        new THREE.Vector3(cx - 1.9, top + 11.9, cz - 1.5),
        new THREE.Vector3(
          cx - 1.9 + SHAFT_SUN_DRIFT.x * fallM,
          top + 0.35,
          cz - 1.5 + SHAFT_SUN_DRIFT.z * fallM,
        ),
        2.8,
        4.4,
        0.32,
      );
      const fallEcho = 10.75;
      pushShaft(
        shafts,
        new THREE.Vector3(cx + 2.8, top + 11.1, cz - 2.6),
        new THREE.Vector3(
          cx + 2.8 + SHAFT_SUN_DRIFT.x * fallEcho,
          top + 0.35,
          cz - 2.6 + SHAFT_SUN_DRIFT.z * fallEcho,
        ),
        1.9,
        2.9,
        0.26,
      );
    }
    return;
  }

  for (const deck of csw.decks) {
    if (deck.kind !== "temple") addCrossing(toon, colVerts, colIndices, C, deck);
  }

  const surfAt = (wx: number, wz: number): number | null => {
    if (findTunnelAt(wx, top + 4, wz, 8)) return null;
    if (csw.decks.some((d) => sampleSkyDeck(d, wx, wz) !== null)) return null;
    if (sw.pool) {
      const pq = Math.hypot((wx - (cx + sw.pool.dx)) / (sw.pool.rx + 3), (wz - (cz + sw.pool.dz)) / (sw.pool.rz + 3));
      if (pq < 1.0) return null;
    }
    return sampleSkyWorldSurface(csw, wx, wz);
  };

  // The painted course corridor's half-width — the same formula the deck
  // paint uses in `buildSkyWorldBody` (sky-trail plan Tasks 4–5 share the
  // band so the path and its clearance always agree).
  const PATH_W = Math.max(4, 0.032 * sw.radius);

  // Theme Landmark Placements
  if (sw.run) {
    const heading = sw.run.heading;
    const hx = Math.cos(heading);
    const hz = Math.sin(heading);
    const place = (along: number, side: number) => {
      const wx = cx + hx * along * sw.radius - hz * side * sw.radius;
      const wz = cz + hz * along * sw.radius + hx * side * sw.radius;
      return [wx, wz, surfAt(wx, wz)] as const;
    };
    const landmark = place(-0.52, 0.46);
    if (landmark[2] !== null) {
      if (sw.theme === "canals") {
        part(toon, new THREE.CylinderGeometry(2.4, 3.4, 9.2, 8), C.plaster, [landmark[0], landmark[2] + 4.4, landmark[1]]);
        part(toon, new THREE.ConeGeometry(3.1, 3.2, 8), C.terracotta, [landmark[0], landmark[2] + 10.4, landmark[1]]);
        addColliderBox(colVerts, colIndices, landmark[0], landmark[2] + 4.6, landmark[1], 6.2, 10.4, 6.2);
      } else if (sw.theme === "olympus") {
        addBellChapel(C, toon, glow, colVerts, colIndices, landmark[0], landmark[2], landmark[1], heading + 0.4, 1.05);
      } else if (sw.theme === "mushroom") {
        addGiantMushroom(toon, glow, C, landmark[0], landmark[2] - 0.2, landmark[1], 1.7, heading);
      } else {
        addBellChapel(C, toon, glow, colVerts, colIndices, landmark[0], landmark[2], landmark[1], heading + Math.PI, 1.05);
      }
    }
    for (let i = 0; i < 6; i++) {
      const spot = place(-0.34 + i * 0.14, i % 2 === 0 ? 0.36 : -0.4);
      if (spot[2] === null) continue;
      addCottage(C, toon, glow, colVerts, colIndices, spot[0], spot[2], spot[1], heading + (i % 2 ? 0.7 : -0.6), 0.78 + (i % 3) * 0.06);
    }
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? 0.28 : -0.3;
      const spot = place(-0.7 + i * 0.1, side);
      if (spot[2] === null) continue;
      const sc = 0.7 + (i % 4) * 0.12;
      part(toon, new THREE.DodecahedronGeometry(1.15 * sc, 0), i % 3 === 0 ? C.earthLight : C.earthMid, [spot[0], spot[2] + 0.35 * sc, spot[1]], [0.2, i, 0.1], [1.2, 0.7, 1]);
      if (sw.theme === "mushroom" && i % 3 === 0) addGiantMushroom(toon, glow, C, spot[0] + 2.4, spot[2] - 0.15, spot[1] - 1.6, 0.85 + sc * 0.2, heading);
      if (i % 4 === 0) {
        part(toon, new THREE.CylinderGeometry(0.08, 0.1, 3.4, 5), C.timberDark, [spot[0], spot[2] + 1.7, spot[1] + 1.4]);
        part(toon, new THREE.BoxGeometry(1.1, 1.5, 0.05), C.rust, [spot[0] + 0.5, spot[2] + 2.3, spot[1] + 1.4]);
      }
    }
    const lip = place(0.62, 0);
    if (lip[2] !== null) {
      for (const side of [-1, 1]) {
        const post = place(0.58, side * 0.16);
        if (post[2] === null) continue;
        part(toon, new THREE.CylinderGeometry(0.16, 0.2, 4.2, 5), C.timber, [post[0], post[2] + 2.0, post[1]]);
        part(glow, new THREE.OctahedronGeometry(0.38, 0), C.lantern, [post[0], post[2] + 4.2, post[1]]);
      }
    }
  }
  else if (sw.id === "olympus-main") {
    // Classical Temple atop NW lush green Acropolis Knoll (`(-26, -20)`) + bustling Greek/Mediterranean village (`Image 3`!)
    const ty = sampleSkyWorldSurface(csw, cx - 26, cz - 20) ?? top + 12.5;
    addClassicalTemple(C, toon, glow, colVerts, colIndices, cx - 26, ty - 0.25, cz - 20, 0.42);

    const spots: Array<[number, number, number]> = [
      [-46, -6, 0.7],
      [-42, 8, 0.9],
      [-36, 22, 1.0],
      [-26, 36, 0.6],
      [-14, -36, 0.2],
      [-6, -42, 0.0],
      [6, -38, -0.3],
      [38, -28, -0.5],
      [46, -12, -0.9],
      [50, 4, -1.2],
      [44, 22, -1.7],
      [34, 38, -2.1],
      [18, 50, -2.6],
    ];
    for (let i = 0; i < spots.length; i++) {
      const [dx, dz, yaw] = spots[i];
      const hy = surfAt(cx + dx, cz + dz);
      if (hy === null) continue;
      if (i === 1) {
        addBellChapel(C, toon, glow, colVerts, colIndices, cx + dx, hy, cz + dz, yaw, 0.96);
      } else {
        addCottage(
          C,
          toon,
          glow,
          colVerts,
          colIndices,
          cx + dx,
          hy,
          cz + dz,
          yaw,
          0.86 + (i % 3) * 0.08,
        );
      }
    }
  } else if (sw.id === "olympus-terrace-west" || sw.id === "olympus-terrace-east") {
    const sign = sw.id === "olympus-terrace-west" ? -1 : 1;
    const hy1 = sampleSkyWorldSurface(csw, cx + sign * 11, cz - 8) ?? top;
    const hy2 = sampleSkyWorldSurface(csw, cx + sign * 8, cz + 10) ?? top;
    addCottage(C, toon, glow, colVerts, colIndices, cx + sign * 11, hy1, cz - 8, -sign * 0.8, 0.85);
    addCottage(C, toon, glow, colVerts, colIndices, cx + sign * 8, hy2, cz + 10, -sign * 1.4, 0.78);
  } else if (sw.id === "highspire-main") {
    // Summit Abbey crowning the 84m warm-brown central peak + 16 terraced hillside cottages (`Image 4`!)
    const py = sampleSkyWorldSurface(csw, cx, cz - 2) ?? top + 82;
    addBellChapel(C, toon, glow, colVerts, colIndices, cx, py - 0.4, cz - 2, 0.25, 1.15);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.32;
      const r = i % 3 === 0 ? 29 : i % 3 === 1 ? 45 : 60;
      const wx = cx + Math.cos(a) * r;
      const wz = cz + Math.sin(a) * r;
      const hy = surfAt(wx, wz);
      if (hy === null) continue;
      addCottage(C, toon, glow, colVerts, colIndices, wx, hy, wz, -a + Math.PI / 2, 0.86);
    }
  } else if (sw.id === "highspire-chapel-west" || sw.id === "highspire-chapel-east") {
    const hy = sampleSkyWorldSurface(csw, cx, cz - 3) ?? top + 10;
    addBellChapel(C, toon, glow, colVerts, colIndices, cx, hy - 0.3, cz - 3, 0.5, 0.95);
    const hy2 = sampleSkyWorldSurface(csw, cx + 10, cz + 8) ?? top;
    addCottage(C, toon, glow, colVerts, colIndices, cx + 10, hy2, cz + 8, -0.8, 0.78);
  } else if (sw.theme === "mushroom") {
    // Rich Clusters of Giant & Medium Spotted Pink Mushrooms (`Image 2`!)
    const count = sw.id === "sporewood-main" ? 18 : 6;
    for (let m = 0; m < count; m++) {
      const a = (m / count) * Math.PI * 2 + sw.seed + hash2(m, swIdx, 397) * 0.28;
      const r = sw.radius * (0.3 + 0.54 * hash2(m, swIdx, 401));
      const wx = cx + Math.cos(a) * r;
      const wz = cz + Math.sin(a) * r;
      const hy = surfAt(wx, wz);
      if (hy === null) continue;
      // Keep giant mushrooms off the painted course corridor — the same
      // guard as the tree scatter below (sky-trail plan Task 5).
      if (csw.course && skyCoursePathDist(csw, wx, wz) < PATH_W + 4) continue;
      const sc = (sw.id === "sporewood-main" ? 1.05 : 0.8) + 0.95 * hash2(m, swIdx, 409);
      addGiantMushroom(toon, glow, C, wx, hy - 0.2, wz, sc, a);
    }
  } else if (sw.id === "canals-upper") {
    // Windmill Tower on NE knoll `(cx + 22, cz - 18)` + canal bridge + cottages!
    const wy = sampleSkyWorldSurface(csw, cx + 22, cz - 18) ?? top + 15;
    part(toon, new THREE.CylinderGeometry(2.6, 3.8, 10.5, 8), C.plaster, [cx + 22, wy + 5.0, cz - 18]);
    part(toon, new THREE.ConeGeometry(3.4, 3.6, 8), C.terracotta, [cx + 22, wy + 12.0, cz - 18]);
    addColliderBox(colVerts, colIndices, cx + 22, wy + 5.2, cz - 18, 6.8, 12, 6.8, 0);

    const cSpots: Array<[number, number, number]> = [
      [-36, -18, 0.6],
      [-38, 6, 1.1],
      [-22, 32, 0.9],
      [18, 26, -1.4],
      [38, 10, -0.9],
      [34, -26, -0.4],
    ];
    for (const [dx, dz, yaw] of cSpots) {
      const hy = surfAt(cx + dx, cz + dz);
      if (hy !== null) addCottage(C, toon, glow, colVerts, colIndices, cx + dx, hy, cz + dz, yaw, 0.9);
    }
  } else if (sw.id === "canals-middle" || sw.id === "canals-lower") {
    const hy = surfAt(cx + 14, cz - 10);
    if (hy !== null) addCottage(C, toon, glow, colVerts, colIndices, cx + 14, hy, cz - 10, -0.6, 0.85);
    const hy2 = surfAt(cx - 12, cz + 12);
    if (hy2 !== null) addCottage(C, toon, glow, colVerts, colIndices, cx - 12, hy2, cz + 12, 0.8, 0.82);
  } else if (sw.theme === "citadel") {
    if (sw.id === "cloudwatch-main") {
      // Stone Watchtower + bustling outpost village
      const ty = sampleSkyWorldSurface(csw, cx - 14, cz - 12) ?? top + 34;
      part(toon, new THREE.CylinderGeometry(3.4, 4.2, 14, 7), C.marbleShade, [cx - 14, ty + 6.5, cz - 12]);
      part(toon, new THREE.ConeGeometry(4.4, 4.8, 7), C.terracottaDark, [cx - 14, ty + 15.8, cz - 12]);
      part(glow, new THREE.OctahedronGeometry(1.2, 0), C.lantern, [cx - 14, ty + 12.2, cz - 8.2]);
      addColliderBox(colVerts, colIndices, cx - 14, ty + 7, cz - 12, 7.6, 15, 7.6, 0);

      for (let i = 0; i < 8; i++) {
        const a = i * 0.78 + 0.2;
        const wx = cx + Math.cos(a) * 36;
        const wz = cz + Math.sin(a) * 36;
        const hy = surfAt(wx, wz);
        if (hy !== null) addCottage(C, toon, glow, colVerts, colIndices, wx, hy, wz, -a, 0.88);
      }
    } else {
      const hy = surfAt(cx + 6, cz - 6);
      if (hy !== null) addBellChapel(C, toon, glow, colVerts, colIndices, cx + 6, hy, cz - 6, 0.4, 0.85);
    }
  }
  // Lush Forest, Cypress & Pine Grove Scatter (`Images 2, 3, & 4`!)
  const treeCount = sw.radius > 60 ? 86 : sw.radius > 34 ? 34 : 18;
  for (let t = 0; t < treeCount; t++) {
    const a = (t / treeCount) * Math.PI * 2 + hash2(t, swIdx, 503) * 0.55;
    const r = sw.radius * (0.28 + 0.63 * hash2(t, swIdx, 509));
    const wx = cx + Math.cos(a) * r;
    const wz = cz + Math.sin(a) * r;
    const hy = surfAt(wx, wz);
    if (hy === null) continue;
    // Keep the surf channel and landing clear of trunks.
    if (sw.run && Math.abs(meadowBank(sw, wx, wz)) < 0.22) continue;
    // Keep trunks off the painted course corridor (sky-trail plan Task 5):
    // hub stops have no `meadowBank` channel, so the path needs its own
    // reject. Run-meadow placements are clear by construction — the
    // landmark/cottage/rock offsets sit 0.28–0.52 × radius off-axis (lip
    // lanterns 0.16 — ≥ 19 m absolute on the smallest course meadow),
    // far outside the PATH_W + 4 guard band — and `surfAt` already nulls
    // over bridge decks, so nothing sprouts on spans.
    if (csw.course && skyCoursePathDist(csw, wx, wz) < PATH_W + 4) continue;
    if (sw.id === "olympus-main" && Math.hypot(wx - (cx - 26), wz - (cz - 20)) < 17) {
      continue;
    }
    if (sw.radius < 45 && Math.hypot(wx - cx, wz - cz) < 12) continue;

    const sc = 0.82 + 0.72 * hash2(t, swIdx, 521);
    if (sw.theme === "olympus" || sw.theme === "canals") {
      if (t % 3 === 0) addRoundTree(toon, C, wx, hy - 0.15, wz, sc);
      else addPineTree(toon, C, wx, hy - 0.15, wz, sc * 0.98, true);
    } else if (sw.theme === "alpine") {
      addPineTree(toon, C, wx, hy - 0.15, wz, sc * 1.08, false);
    } else {
      if (t % 2 === 0) addPineTree(toon, C, wx, hy - 0.15, wz, sc * 1.12, false);
      else addRoundTree(toon, C, wx, hy - 0.15, wz, sc);
    }
  }
}

/** Builds the 4-blade cloth windmill rotor mounted on `canals-upper`! */
function buildWindmillSails(
  C: SkyColors,
): { geo: THREE.BufferGeometry; pos: Vec3 } {
  const bucket: THREE.BufferGeometry[] = [];
  part(bucket, new THREE.CylinderGeometry(0.42, 0.42, 1.4, 7), C.timberDark, [0, 0, 0], [
    Math.PI / 2,
    0,
    0,
  ]);
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    part(
      bucket,
      new THREE.BoxGeometry(0.22, 6.8, 0.22),
      C.timberDark,
      [ca * 3.5, sa * 3.5, 0.25],
      [0, 0, a - Math.PI / 2],
    );
    part(
      bucket,
      new THREE.BoxGeometry(1.45, 5.4, 0.08),
      C.plaster,
      [ca * 4.0 - sa * 0.72, sa * 4.0 + ca * 0.72, 0.34],
      [0, 0.14, a - Math.PI / 2],
    );
  }
  const merged = mergeGeometries(bucket, false);
  for (const g of bucket) g.dispose();
  if (!merged) throw new Error("windmill sails failed to merge");

  const canalsCsw = COMPILED_SKY_WORLDS.find((c) => c.def.id === "canals-upper")!;
  const wy =
    sampleSkyWorldSurface(
      canalsCsw,
      canalsCsw.def.cx + 22,
      canalsCsw.def.cz - 18,
    ) ?? canalsCsw.def.baseY + 15;
  return {
    geo: merged,
    pos: [canalsCsw.def.cx + 22, wy + 8.6, canalsCsw.def.cz - 14.4],
  };
}

const toonMat = createLowPolyMaterial({
  vertexColors: true,
});

// §6 matte everywhere except the water family's one gloss — the inner
// sea (water.tsx) and the world-0 falls (pois.tsx) share 0.58.
const waterMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.58,
  transparent: true,
  opacity: 0.88,
});

const glowMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  fog: true,
});

interface BuiltIslandItem {
  id: string;
  toonGeo: THREE.BufferGeometry;
  waterGeo: THREE.BufferGeometry | null;
  glowGeo: THREE.BufferGeometry | null;
  shaftGeo: THREE.BufferGeometry | null;
  colliderVertices: Float32Array;
  colliderIndices: Uint32Array;
}

function mergeOptional(arr: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (arr.length === 0) return null;
  const m = mergeGeometries(arr, false);
  for (const g of arr) g.dispose();
  if (!m) return null;
  m.computeBoundingSphere();
  return m;
}

export function SkyIslands() {
  const worldIndex = useGameStore((s) => s.worldIndex);
  const built = useMemo(() => {
    const colors = skyColors(worldIndex);
    const islands: BuiltIslandItem[] = COMPILED_SKY_WORLDS.map((csw, idx) => {
      const toon: THREE.BufferGeometry[] = [];
      const water: THREE.BufferGeometry[] = [];
      const glow: THREE.BufferGeometry[] = [];
      const shafts: THREE.BufferGeometry[] = [];
      const colVerts: number[] = [];
      const colIndices: number[] = [];

      buildSkyWorldBody(csw, idx, colors, toon, water, colVerts, colIndices);
      populateSkyWorldProps(csw, idx, colors, toon, glow, shafts, colVerts, colIndices);

      const toonGeo = mergeOptional(toon);
      if (!toonGeo) throw new Error(`sky-world ${csw.def.id} failed to merge`);

      return {
        id: csw.def.id,
        toonGeo,
        waterGeo: mergeOptional(water),
        glowGeo: mergeOptional(glow),
        shaftGeo: mergeOptional(shafts),
        colliderVertices: new Float32Array(colVerts),
        colliderIndices: new Uint32Array(colIndices),
      };
    });

    const sails = buildWindmillSails(colors);
    sails.geo.computeBoundingSphere();

    return {
      islands,
      sailsGeo: sails.geo,
      sailsPos: sails.pos,
    };
  }, [worldIndex]);

  useEffect(() => {
    return () => {
      for (const isl of built.islands) {
        isl.toonGeo.dispose();
        isl.waterGeo?.dispose();
        isl.glowGeo?.dispose();
        isl.shaftGeo?.dispose();
      }
      built.sailsGeo.dispose();
    };
  }, [built]);

  const sailsRef = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (!sailsRef.current) return;
    sailsRef.current.rotation.z -= Math.min(delta, 1 / 20) * 0.65;
  });

  return (
    <group>
      {built.islands.map((isl) => (
        <group key={isl.id}>
          <mesh
            geometry={isl.toonGeo}
            material={toonMat}
            castShadow
            receiveShadow
          />
          {isl.waterGeo && (
            <mesh
              geometry={isl.waterGeo}
              material={waterMat}
              receiveShadow
            />
          )}
          {isl.glowGeo && <mesh geometry={isl.glowGeo} material={glowMat} />}
          {isl.shaftGeo && <mesh geometry={isl.shaftGeo} material={shaftMaterial} />}
          {isl.colliderIndices.length > 0 && (
            <RigidBody type="fixed" colliders={false}>
              <TrimeshCollider
                args={[isl.colliderVertices, isl.colliderIndices]}
              />
            </RigidBody>
          )}
        </group>
      ))}
      <group ref={sailsRef} position={built.sailsPos}>
        <mesh geometry={built.sailsGeo} material={toonMat} castShadow />
      </group>
      <RigidBody type="fixed" colliders={false}>
        {WALKABLE_RECTS.map((r, i) => (
          <CuboidCollider
            key={i}
            args={[(r.x1 - r.x0) / 2, i === 0 ? 0.14 : 0.5, (r.z1 - r.z0) / 2]}
            position={[
              (r.x0 + r.x1) / 2,
              r.top - (i === 0 ? 0.14 : 0.5),
              (r.z1 + r.z0) / 2,
            ]}
          />
        ))}
      </RigidBody>
    </group>
  );
}
