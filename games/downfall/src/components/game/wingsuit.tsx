"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";

// Iteration-2 Multi-Row Feathered Falcon Wingsuit (`04-jumpsuit.png`, `wingsuite.png`):
// - Anchored directly along the Skyfarer's settled dive-pose sleeve & flank
//   rails with smooth chordwise ram-air camber
// - Radiating brass rib spars + dorsal bronze shoulder stabilizer fins
// - 3-tier layered plumage per wing (cream upper coverts, sea-teal middle
//   secondaries, and 10 rust-and-gold tipped outer primary flight feathers)
// - 9-feather fanned falcon tail web stretched between the shin wraps.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const suitColors = {
  cream: new THREE.Color(PALETTE.character.canvas),
  creamShade: new THREE.Color("#ded0b4"),
  spar: new THREE.Color(PALETTE.character.brass),
  teal: new THREE.Color(PALETTE.character.featherTeal),
  tealDeep: new THREE.Color("#164c54"),
  rust: new THREE.Color(PALETTE.character.featherRust),
};

const suitMaterial = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.85,
  metalness: 0.02,
  side: THREE.DoubleSide,
});

class MeshBuilder {
  positions: number[] = [];
  colors: number[] = [];
  triangle(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    color: THREE.Color,
  ) {
    for (const v of [a, b, c]) {
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(color.r, color.g, color.b);
    }
  }
  quad(
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    color: THREE.Color,
  ) {
    this.triangle(a, b, c, color);
    this.triangle(a, c, d, color);
  }
  featherBlade(
    rootA: THREE.Vector3,
    rootB: THREE.Vector3,
    dir: THREE.Vector3,
    len: number,
    baseCol: THREE.Color,
    tipCol: THREE.Color,
  ) {
    const midL = rootA.clone().lerp(rootB, 0.16).addScaledVector(dir, len * 0.58);
    const midR = rootA.clone().lerp(rootB, 0.84).addScaledVector(dir, len * 0.58);
    const tip = rootA.clone().lerp(rootB, 0.5).addScaledVector(dir, len);
    this.quad(rootA, rootB, midR, midL, baseCol);
    this.triangle(midL, midR, tip, tipCol);
  }
  build(pivot: THREE.Vector3): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const count = this.positions.length / 3;
    for (let i = 0; i < count; i++) {
      this.positions[i * 3] -= pivot.x;
      this.positions[i * 3 + 1] -= pivot.y;
      this.positions[i * 3 + 2] -= pivot.z;
    }
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(this.positions, 3),
    );
    geo.setAttribute("color", new THREE.Float32BufferAttribute(this.colors, 3));
    geo.computeVertexNormals();
    return geo;
  }
}

const ARM_PIVOT = V(0, 0.19, 0);
const ARM_KEY = [
  V(0.21, 0.321, -0.004),
  V(0.35, 0.258, -0.028),
  V(0.462, 0.206, -0.044),
  V(0.515, 0.184, -0.034),
];
const TORSO_KEY = [
  V(0.115, 0.335, 0.006),
  V(0.138, 0.19, -0.01),
  V(0.15, 0.07, -0.016),
  V(0.14, -0.04, -0.02),
];

function lerpPolyline(pts: THREE.Vector3[], u: number): THREE.Vector3 {
  const scaled = u * (pts.length - 1);
  const idx = Math.min(pts.length - 2, Math.max(0, Math.floor(scaled)));
  return pts[idx].clone().lerp(pts[idx + 1], scaled - idx);
}

function sampleWing(side: -1 | 1, uSpan: number, vChord: number): THREE.Vector3 {
  const a = lerpPolyline(ARM_KEY, uSpan);
  const b = lerpPolyline(TORSO_KEY, uSpan);
  const p = a.clone().lerp(b, vChord);
  const camber =
    0.03 * Math.sin(uSpan * Math.PI * 0.92) * Math.sin(vChord * Math.PI);
  p.z -= camber;
  p.x *= side;
  return p;
}

function armWingGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const spanSegs = 8;
  const chordSplits = [0, 0.16, 0.42, 0.7, 1.0];
  const bandColors = [
    suitColors.spar,
    suitColors.cream,
    suitColors.teal,
    suitColors.creamShade,
  ];

  for (const side of [1, -1] as const) {
    for (let s = 0; s < spanSegs; s++) {
      const u0 = s / spanSegs;
      const u1 = (s + 1) / spanSegs;
      for (let c = 0; c < chordSplits.length - 1; c++) {
        const p00 = sampleWing(side, u0, chordSplits[c]);
        const p10 = sampleWing(side, u1, chordSplits[c]);
        const p11 = sampleWing(side, u1, chordSplits[c + 1]);
        const p01 = sampleWing(side, u0, chordSplits[c + 1]);
        // Radiating brass rib highlight every 3rd span cell
        let col = bandColors[c];
        if (s >= spanSegs - 2 && c === 1) col = suitColors.rust;
        else if (s % 3 === 2 && c === 2) col = suitColors.tealDeep;
        m.quad(p00, p10, p11, p01, col);
      }
    }

    const outDir = V(side * 0.44, -0.86, -0.28).normalize();
    const covDir = V(side * 0.35, -0.78, -0.45).normalize();

    // Row 1: 6 overlapping upper covert feathers (cream/gold) at uSpan = 0.68
    const covertCount = 6;
    for (let f = 0; f < covertCount; f++) {
      const v0 = (f / covertCount) * 0.88;
      const v1 = ((f + 1) / covertCount) * 0.88;
      const rA = sampleWing(side, 0.68, v0).add(V(0, 0, -0.008));
      const rB = sampleWing(side, 0.68, v1).add(V(0, 0, -0.008));
      m.featherBlade(rA, rB, covDir, 0.068, suitColors.cream, suitColors.spar);
    }

    // Row 2: 10 sculpted outer primary & secondary flight feathers!
    const primaryCount = 10;
    for (let f = 0; f < primaryCount; f++) {
      const v0 = f / primaryCount;
      const v1 = (f + 1) / primaryCount;
      const vMid = (v0 + v1) * 0.5;
      const rootA = sampleWing(side, 1, v0);
      const rootB = sampleWing(side, 1, v1);
      const len = 0.115 - 0.042 * vMid;
      const fanDir = outDir
        .clone()
        .add(V(side * (0.24 * (1 - vMid)), 0, -0.08))
        .normalize();
      const baseCol =
        f < 4 ? suitColors.rust : f % 2 === 0 ? suitColors.teal : suitColors.cream;
      const tipCol = f < 4 ? suitColors.spar : suitColors.rust;
      m.featherBlade(rootA, rootB, fanDir, len, baseCol, tipCol);
    }

    // Twin bronze dorsal shoulder stabilizer fins
    const finA = V(side * 0.145, 0.34, -0.055);
    const finB = V(side * 0.155, 0.24, -0.07);
    const finTip = V(side * 0.225, 0.285, -0.155);
    m.triangle(finA, finB, finTip, suitColors.spar);
  }
  return m.build(ARM_PIVOT);
}

const LEG_PIVOT = V(0, -0.06, 0);
const ST = [
  [V(-0.055, -0.05, 0.02), V(0, -0.06, 0), V(0.055, -0.05, 0.02)],
  [V(-0.098, -0.14, -0.01), V(0, -0.165, -0.038), V(0.098, -0.14, -0.01)],
  [V(-0.136, -0.25, -0.032), V(0, -0.275, -0.072), V(0.136, -0.25, -0.032)],
  [V(-0.172, -0.36, -0.052), V(0, -0.388, -0.104), V(0.172, -0.36, -0.052)],
];
const FEATHER_N = V(0, -0.44, -0.88).normalize();

function legWebGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (let r = 0; r < ST.length - 1; r++) {
    const col = r === 1 ? suitColors.cream : suitColors.teal;
    m.quad(ST[r][0], ST[r + 1][0], ST[r + 1][1], ST[r][1], col);
    m.quad(ST[r][1], ST[r + 1][1], ST[r + 1][2], ST[r][2], col);
  }

  const w = (u: number) =>
    u < 0.5
      ? ST[3][0].clone().lerp(ST[3][1], u * 2)
      : ST[3][1].clone().lerp(ST[3][2], (u - 0.5) * 2);

  // 9-feather fanned falcon tail web
  const tailFeathers = 9;
  for (let f = 0; f < tailFeathers; f++) {
    const u0 = f / tailFeathers;
    const u1 = (f + 1) / tailFeathers;
    const uMid = (u0 + u1) * 0.5;
    const spread = (uMid - 0.5) * 0.35;
    const dir = FEATHER_N.clone().add(V(spread, 0, 0)).normalize();
    const len = 0.145 - Math.abs(uMid - 0.5) * 0.05;
    const baseCol =
      f % 3 === 0
        ? suitColors.rust
        : f % 3 === 1
          ? suitColors.cream
          : suitColors.teal;
    const tipCol = f === 4 ? suitColors.spar : suitColors.rust;
    m.featherBlade(w(u0), w(u1), dir, len, baseCol, tipCol);
  }
  return m.build(LEG_PIVOT);
}

const armGeo = armWingGeometry();
const legGeo = legWebGeometry();

export function Wingsuit() {
  const arm = useRef<THREE.Group>(null);
  const leg = useRef<THREE.Group>(null);
  const inflate = useRef({ s: 0 });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const s = inflate.current;
    s.s += (1 - s.s) * (1 - Math.exp(-10 * dt));
    if (arm.current) arm.current.scale.setScalar(s.s);
    if (leg.current) leg.current.scale.setScalar(s.s);
  });

  return (
    <>
      <group ref={arm} position={[0, 0.19, 0]}>
        <mesh geometry={armGeo} material={suitMaterial} castShadow receiveShadow />
      </group>
      <group ref={leg} position={[0, -0.06, 0]}>
        <mesh geometry={legGeo} material={suitMaterial} castShadow receiveShadow />
      </group>
    </>
  );
}
