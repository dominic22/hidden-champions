"use client";

// The Cloud-Ring (design `.opencode/design/downfall-worlds/`, plan
// Task 5): the colossal stone-and-gold ring standing in every
// world's low sea basin — dive through its aperture to fall into
// the next world. Terrain keeps the ring's sea lane open water in
// every world (lib/terrain.ts PORTAL_LANE), so the same coordinates
// always read against open sea: a colossal ornate ring moored just
// offshore, runes lit, golden swirl clouds turning in the aperture,
// and a tall vertical gold light-ribbon climbing out of the ring to
// y ≈ 318 — the high-altitude landmark the freefall dives toward
// (visible from the 342 m spawn).
//
// No colliders: flight is authored math and the ring is a fly-through
// gate — airborne.tsx's plane-crossing check (lib/worlds.ts RING) is
// the jump trigger, not physics.

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { SEA_FLOOR } from "@/lib/terrain";
import { RING } from "@/lib/worlds";

type Vec3 = [number, number, number];

const C = {
  stone: PALETTE.landmarks.bastionStone,
  stoneDark: "#7e7a99",
  stoneLight: "#c5c1d8",
  brass: PALETTE.character.brass,
  rune: PALETTE.landmarks.ember,
  swirl: "#ffe9b8",
  swirlDeep: "#f2b63d",
  needle: "#ffd98a",
  ribbonHalo: "#f2b63d",
  ribbonCore: "#ffd98a",
} as const;

/** Displace/rotate/paint one merged part (the pois.tsx pattern). */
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

// Ring geometry: the stone band's inner edge sits exactly on the
// aperture radius, so what airborne.tsx checks and what the player
// sees are the same disk.
const R_MID = RING.aperture + 3.5;
const BAND = 7;
const DEPTH = 5.5;
const BLOCKS = 12;
/** Where the gold ribbon starts (the top arc block's outer edge). */
const RING_TOP = RING.y + R_MID + BAND / 2;
const RIBBON_TOP = 318;

function buildNeedles(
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
    // Stretched octahedron needles chasing the spiral — the long
    // (scaled y) axis rides the tangent so the disc reads as a
    // turning cloud vortex.
    part(
      bucket,
      new THREE.OctahedronGeometry(1, 0),
      C.needle,
      [Math.cos(a) * r, Math.sin(a) * r, 0],
      [0, 0, a + Math.PI / 2],
      [0.45, len, 0.45],
    );
  }
}

function buildPortal(): {
  toon: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
  discA: THREE.BufferGeometry;
  discB: THREE.BufferGeometry;
  needlesA: THREE.BufferGeometry;
  needlesB: THREE.BufferGeometry;
  ribbonHalo: THREE.BufferGeometry;
  ribbonCore: THREE.BufferGeometry;
} {
  const toon: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];

  // The stone arc: 12 voussoir blocks (alternating tones), a brass
  // stud on each outer rim, a lit rune glyph on each approach-side
  // face. Keystones sit at top and bottom so the ribbon and the
  // plinth join the arc cleanly.
  const arc = (2 * Math.PI * R_MID) / BLOCKS;
  for (let i = 0; i < BLOCKS; i++) {
    const a = (i / BLOCKS) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    part(
      toon,
      new THREE.BoxGeometry(BAND, arc * 0.88, DEPTH),
      i % 2 === 0 ? C.stone : C.stoneLight,
      [RING.x + ca * R_MID, RING.y + sa * R_MID, RING.z],
      [0, 0, a],
    );
    part(
      toon,
      new THREE.OctahedronGeometry(1.15, 0),
      C.brass,
      [RING.x + ca * (R_MID + BAND / 2 + 0.9), RING.y + sa * (R_MID + BAND / 2 + 0.9), RING.z],
      [0, 0, a],
    );
    part(
      glow,
      new THREE.BoxGeometry(1.6, 2.1, 0.3),
      C.rune,
      [
        RING.x + ca * (RING.aperture - 1.5),
        RING.y + sa * (RING.aperture - 1.5),
        RING.z - DEPTH / 2 - 0.15,
      ],
      [0, 0, a + Math.PI / 4],
    );
  }

  // The plinth: a battered stone column from the seabed through the
  // waterline up to the arc's bottom block — the ring reads as moored
  // in the sea, not floating.
  part(
    toon,
    new THREE.BoxGeometry(13.5, 1.6, 6.5),
    C.stoneLight,
    [RING.x, RING.y - R_MID - BAND / 2 + 1.4, RING.z],
  );
  part(
    toon,
    new THREE.CylinderGeometry(5, 6.5, 4.4, 8),
    C.stoneDark,
    [RING.x, 0, RING.z],
  );
  part(
    toon,
    new THREE.CylinderGeometry(8.5, 11, 2.6, 8),
    C.stone,
    [RING.x, SEA_FLOOR + 1.3, RING.z],
  );

  const merge = (arr: THREE.BufferGeometry[]) => {
    const m = mergeGeometries(arr);
    if (!m) throw new Error("portal geometry failed to merge");
    return m;
  };

  // The swirl clouds: two transparent discs of turning gold needles
  // straddling the aperture plane (built in the disc groups' local
  // space — the groups rotate them, the windmill precedent: the
  // swirls keep turning during pause).
  const discA = new THREE.CircleGeometry(RING.aperture - 0.6, 28);
  const discB = new THREE.CircleGeometry(RING.aperture - 3.4, 24);
  const needlesA: THREE.BufferGeometry[] = [];
  const needlesB: THREE.BufferGeometry[] = [];
  buildNeedles(needlesA, 9, 1.15, 3.5, 2.1, 7, 0.8);
  buildNeedles(needlesB, 7, 0.9, 4, 2.3, 6, 0.7);

  // The gold light-ribbon: the high-altitude landmark, additive and
  // fog-exempt so it stays luminous from the spawn column.
  const h = RIBBON_TOP - RING_TOP;
  const ribbonHalo = new THREE.BoxGeometry(4.6, h, 0.8);
  ribbonHalo.translate(RING.x, RING_TOP + h / 2, RING.z);
  const ribbonCore = new THREE.BoxGeometry(1.5, h, 0.4);
  ribbonCore.translate(RING.x, RING_TOP + h / 2, RING.z);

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
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const discMat = new THREE.MeshBasicMaterial({
  color: C.swirl,
  transparent: true,
  opacity: 0.15,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const discDeepMat = new THREE.MeshBasicMaterial({
  color: C.swirlDeep,
  transparent: true,
  opacity: 0.11,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const ribbonMat = new THREE.MeshBasicMaterial({
  color: C.ribbonHalo,
  transparent: true,
  opacity: 0.2,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  fog: false,
});
const ribbonCoreMat = new THREE.MeshBasicMaterial({
  color: C.ribbonCore,
  transparent: true,
  opacity: 0.55,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  fog: false,
});

export function Portal() {
  const geo = useMemo(() => buildPortal(), []);
  const swirlA = useRef<THREE.Group>(null);
  const swirlB = useRef<THREE.Group>(null);
  const t = useRef(0);

  // Deliberately NOT gated on the pause menu (the waterwheel/windmill
  // precedent): the swirl clouds keep turning behind the Esc screen.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    t.current += dt;
    if (swirlA.current) swirlA.current.rotation.z = t.current * 0.5;
    if (swirlB.current)
      swirlB.current.rotation.z = -t.current * 0.32 + 1.2;
  });

  return (
    <group>
      <mesh geometry={geo.toon} material={toonMat} />
      <mesh geometry={geo.glow} material={glowMat} />
      <group ref={swirlA} position={[RING.x, RING.y, RING.z - 0.5]}>
        <mesh geometry={geo.discA} material={discMat} />
        <mesh geometry={geo.needlesA} material={glowMat} />
      </group>
      <group ref={swirlB} position={[RING.x, RING.y, RING.z + 0.5]}>
        <mesh geometry={geo.discB} material={discDeepMat} />
        <mesh geometry={geo.needlesB} material={glowMat} />
      </group>
      <mesh geometry={geo.ribbonHalo} material={ribbonMat} />
      <mesh geometry={geo.ribbonCore} material={ribbonCoreMat} />
    </group>
  );
}
