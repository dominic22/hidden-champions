"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";

// Sculpted Feathered Wingsuit (`04-jumpsuit.png`, design §3.4 State 3):
// - Anchored directly along the Skyfarer's settled dive-pose sleeve & flank
//   rails (zero detachment during flutter) with smooth chordwise camber
// - Brass leading-edge spar rail + twin bronze dorsal shoulder stabilizer fins
// - Multi-band cream (#f2e5cb), sea-teal (#1f6670), and rust (#c84b39) fabric
//   with 7 sculpted overlapping feather blades per wing
// - 6-feather scalloped tail web stretched between the shin wraps & crotch.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const suitColors = {
  cream: new THREE.Color(PALETTE.character.canvas),
  spar: new THREE.Color(PALETTE.character.brass),
  teal: new THREE.Color(PALETTE.character.featherTeal),
  rust: new THREE.Color(PALETTE.character.featherRust),
};

const suitMaterial = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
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

// Settled Skyfarer jumpsuit anchors (arms x=0.22, z=∓1.12; legs x=0.18, z=∓0.32)
const ARM_PIVOT = V(0, 0.19, 0);
const ARM_KEY = [
  V(0.21, 0.321, -0.004),
  V(0.341, 0.259, -0.028),
  V(0.449, 0.208, -0.044),
  V(0.495, 0.186, -0.034),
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
  // Ram-air aerodynamic belly-up camber toward trailing camera (-z)
  const camber =
    0.026 * Math.sin(uSpan * Math.PI * 0.9) * Math.sin(vChord * Math.PI);
  p.z -= camber;
  p.x *= side;
  return p;
}

function armWingGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  const spanSegs = 6;
  const chordSplits = [0, 0.2, 0.46, 0.74, 1.0];
  const bandColors = [
    suitColors.spar,
    suitColors.cream,
    suitColors.teal,
    suitColors.cream,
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
        const col =
          s === spanSegs - 1 && c === 1 ? suitColors.rust : bandColors[c];
        m.quad(p00, p10, p11, p01, col);
      }
    }

    // 7 sculpted layered feather blades along outer boundary A_end → B_end
    const featherCount = 7;
    const outDir = V(side * 0.42, -0.88, -0.26).normalize();
    for (let f = 0; f < featherCount; f++) {
      const v0 = f / featherCount;
      const v1 = (f + 1) / featherCount;
      const vMid = (v0 + v1) * 0.5;
      const rootA = sampleWing(side, 1, v0);
      const rootB = sampleWing(side, 1, v1);
      const len = 0.088 - 0.028 * vMid;
      const midL = rootA
        .clone()
        .lerp(rootB, 0.2)
        .addScaledVector(outDir, len * 0.56);
      const midR = rootA
        .clone()
        .lerp(rootB, 0.8)
        .addScaledVector(outDir, len * 0.56);
      const tip = rootA
        .clone()
        .lerp(rootB, 0.5)
        .addScaledVector(outDir, len);
      const fCol =
        f % 3 === 0
          ? suitColors.rust
          : f % 3 === 1
            ? suitColors.teal
            : suitColors.cream;
      m.quad(rootA, rootB, midR, midL, fCol);
      m.triangle(midL, midR, tip, fCol);
    }

    // Bronze dorsal shoulder stabilizer fin
    const finA = V(side * 0.145, 0.34, -0.055);
    const finB = V(side * 0.155, 0.24, -0.07);
    const finTip = V(side * 0.215, 0.275, -0.14);
    m.triangle(finA, finB, finTip, suitColors.spar);
  }
  return m.build(ARM_PIVOT);
}

const LEG_PIVOT = V(0, -0.06, 0);
const ST = [
  [V(-0.055, -0.05, 0.02), V(0, -0.06, 0), V(0.055, -0.05, 0.02)],
  [V(-0.095, -0.14, -0.01), V(0, -0.165, -0.038), V(0.095, -0.14, -0.01)],
  [V(-0.132, -0.25, -0.032), V(0, -0.275, -0.072), V(0.132, -0.25, -0.032)],
  [V(-0.165, -0.36, -0.052), V(0, -0.388, -0.104), V(0.165, -0.36, -0.052)],
];
const FEATHER_N = V(0, -0.42, -0.88).normalize();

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

  for (let f = 0; f < 6; f++) {
    const u0 = f / 6;
    const u1 = (f + 1) / 6;
    const p0 = w(u0);
    const p1 = w(u1);
    const tip = w((u0 + u1) * 0.5).addScaledVector(FEATHER_N, 0.125);
    const col =
      f % 3 === 0
        ? suitColors.rust
        : f % 3 === 1
          ? suitColors.cream
          : suitColors.teal;
    m.triangle(p0, p1, tip, col);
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
