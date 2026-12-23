"use client";

// The Horizontal Bottom Portal Well (`RING` at `(0, 3.4, 48)`):
// - Embedded flush into the lowest central chasm floor at the foot of the
//   3 km mountain — NEVER floating in the air!
// - Sculpted 16-voussoir horizontal stone-and-brass gateway ring (`XZ` plane),
//   stepped circular sanctuary plaza curb, 4 tall corner brazier pylons,
//   deep abyss shaft walls (`y = -24 .. 3.4 m`), counter-rotating horizontal
//   golden cloud-vortex discs & spiral needles, and a slender vertical golden
//   beacon thread rising from the center so divers can spot the bottom well
//   from 3,000 m overhead.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { RING } from "@/lib/worlds";

type Vec3 = [number, number, number];

const C = {
  stone: PALETTE.landmarks.bastionStone,
  stoneDark: "#7e7a99",
  stoneLight: "#dedbe8",
  brass: PALETTE.character.brass,
  rune: PALETTE.landmarks.ember,
  swirl: "#ffe9b8",
  swirlDeep: "#f2b63d",
  needle: "#ffd98a",
  ribbonHalo: "#f2b63d",
  ribbonCore: "#fff0b8",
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

const R_MID = RING.aperture + 3.2;
const BAND = 6.4;
const BLOCKS = 16;
const RIBBON_TOP = 2960;

/** Horizontal spiral needles built in the XZ plane (`y = 0`) so rotating the
 *  group around Y churns the horizontal ground-well vortex! */
function buildHorizontalNeedles(
  bucket: THREE.BufferGeometry[],
  count: number,
  turns: number,
  r0: number,
  rStep: number,
  len0: number,
  lenStep: number,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 * turns;
    const r = r0 + i * rStep;
    const len = len0 + i * lenStep;
    part(
      bucket,
      new THREE.OctahedronGeometry(1, 0),
      C.needle,
      [Math.cos(a) * r, 0, Math.sin(a) * r],
      [Math.PI / 2, -a, 0],
      [0.5, len, 0.45],
    );
  }
}

function buildPortal() {
  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];

  // 1) Deep sunken stone abyss shaft lining (`y = -22 .. RING.y`) grounded in the basin
  part(
    toon,
    new THREE.CylinderGeometry(RING.aperture + 1.2, RING.aperture - 1.5, 25, 16, 1, true),
    C.stoneDark,
    [RING.x, RING.y - 12.2, RING.z],
  );
  // Dark abyss floor cap deep beneath the glowing vortex
  part(
    glow,
    new THREE.CylinderGeometry(RING.aperture - 1.2, RING.aperture - 1.2, 0.6, 16),
    "#2a1f4a",
    [RING.x, RING.y - 23.5, RING.z],
  );

  // 2) Horizontal 16-voussoir ornate stone-and-brass ring flush with the basin floor (`y = RING.y + 0.8`)
  const arc = (2 * Math.PI * R_MID) / BLOCKS;
  for (let i = 0; i < BLOCKS; i++) {
    const a = (i / BLOCKS) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);

    // Voussoir curb stone lying flat in XZ around the well rim
    part(
      toon,
      new THREE.BoxGeometry(BAND, 2.8, arc * 0.92),
      i % 2 === 0 ? C.stoneLight : C.stone,
      [RING.x + ca * R_MID, RING.y + 0.7, RING.z + sa * R_MID],
      [0, -a, 0],
    );

    // Stepped outer sanctuary plaza paving step
    part(
      toon,
      new THREE.BoxGeometry(4.6, 1.2, arc * 1.12),
      i % 2 === 0 ? C.stone : C.stoneDark,
      [RING.x + ca * (R_MID + 4.8), RING.y + 0.35, RING.z + sa * (R_MID + 4.8)],
      [0, -a, 0],
    );

    // Brass rim stud on top of each voussoir
    part(
      toon,
      new THREE.OctahedronGeometry(1.05, 0),
      C.brass,
      [RING.x + ca * (R_MID + 1.6), RING.y + 2.35, RING.z + sa * (R_MID + 1.6)],
      [0, -a, 0],
    );

    // Upward-facing lit golden rune glyph on the top face of the well rim (visible from 3 km up!)
    part(
      glow,
      new THREE.BoxGeometry(2.1, 0.35, 1.7),
      C.rune,
      [RING.x + ca * (RING.aperture + 1.4), RING.y + 2.15, RING.z + sa * (RING.aperture + 1.4)],
      [0, -a + Math.PI / 4, 0],
    );
  }

  // 3) Four grounded ancient Sanctuary Brazier Pylons framing the bottom well on the valley floor
  for (let p = 0; p < 4; p++) {
    const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
    const pr = R_MID + 6.4;
    const px = RING.x + Math.cos(a) * pr;
    const pz = RING.z + Math.sin(a) * pr;
    part(toon, new THREE.BoxGeometry(3.6, 2.2, 3.6), C.stoneDark, [px, RING.y + 1.1, pz], [0, -a, 0]);
    part(toon, new THREE.CylinderGeometry(1.15, 1.55, 7.6, 6), C.stoneLight, [px, RING.y + 5.8, pz]);
    part(toon, new THREE.CylinderGeometry(1.65, 1.1, 1.1, 6), C.brass, [px, RING.y + 10.0, pz]);
    part(
      glow,
      new THREE.OctahedronGeometry(1.45, 0),
      C.rune,
      [px, RING.y + 11.6, pz],
      undefined,
      [1.0, 1.6, 1.0],
    );
  }

  const merge = (arr: THREE.BufferGeometry[]) => {
    const m = mergeGeometries(arr);
    if (!m) throw new Error("portal geometry failed to merge");
    return m;
  };

  // Horizontal swirl discs in the XZ plane
  const discA = new THREE.CircleGeometry(RING.aperture - 0.5, 28);
  discA.rotateX(-Math.PI / 2);
  const discB = new THREE.CircleGeometry(RING.aperture - 3.2, 24);
  discB.rotateX(-Math.PI / 2);

  const needlesA: THREE.BufferGeometry[] = [];
  const needlesB: THREE.BufferGeometry[] = [];
  buildHorizontalNeedles(needlesA, 11, 1.2, 3.2, 1.65, 6.5, 0.7);
  buildHorizontalNeedles(needlesB, 8, 0.95, 3.8, 1.9, 5.5, 0.65);

  // Slender vertical golden guide-thread rising from the well center up to the 3 km summit
  const beamH = RIBBON_TOP - RING.y;
  const ribbonHalo = new THREE.CylinderGeometry(2.2, 4.8, beamH, 8, 1, true);
  ribbonHalo.translate(RING.x, RING.y + beamH / 2, RING.z);
  const ribbonCore = new THREE.CylinderGeometry(0.55, 1.2, beamH, 6, 1, true);
  ribbonCore.translate(RING.x, RING.y + beamH / 2, RING.z);

  return {
    toon: merge(toon),
    glow: merge(glow),
    discA,
    discB,
    needlesA: merge(needlesA),
    needlesB: merge(needlesB),
    ribbonHalo,
    ribbonCore,
  };
}

const toonMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.86,
  metalness: 0.04,
});
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
const discMat = new THREE.MeshBasicMaterial({
  color: C.swirl,
  transparent: true,
  opacity: 0.28,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});
const discDeepMat = new THREE.MeshBasicMaterial({
  color: C.swirlDeep,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});
const ribbonMat = new THREE.MeshBasicMaterial({
  color: C.ribbonHalo,
  transparent: true,
  opacity: 0.11,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});
const ribbonCoreMat = new THREE.MeshBasicMaterial({
  color: C.ribbonCore,
  transparent: true,
  opacity: 0.36,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  fog: false,
});

export function Portal() {
  const geo = useMemo(() => buildPortal(), []);
  const swirlA = useRef<THREE.Group>(null);
  const swirlB = useRef<THREE.Group>(null);
  const t = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    t.current += dt;
    if (swirlA.current) swirlA.current.rotation.y = t.current * 0.55;
    if (swirlB.current) swirlB.current.rotation.y = -t.current * 0.36 + 1.2;
  });

  return (
    <group>
      <mesh geometry={geo.toon} material={toonMat} castShadow receiveShadow />
      <mesh geometry={geo.glow} material={glowMat} />
      <group ref={swirlA} position={[RING.x, RING.y + 0.2, RING.z]}>
        <mesh geometry={geo.discA} material={discMat} />
        <mesh geometry={geo.needlesA} material={glowMat} />
      </group>
      <group ref={swirlB} position={[RING.x, RING.y - 1.1, RING.z]}>
        <mesh geometry={geo.discB} material={discDeepMat} />
        <mesh geometry={geo.needlesB} material={glowMat} />
      </group>
      <mesh geometry={geo.ribbonHalo} material={ribbonMat} />
      <mesh geometry={geo.ribbonCore} material={ribbonCoreMat} />
    </group>
  );
}
