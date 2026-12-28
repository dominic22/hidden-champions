"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";

// PAINTED DAY §7 · the Skyfarer's membrane wingsuit
// (`04-jumpsuit.png`): a clean two-faced ram-air membrane anchored
// along the settled dive-pose sleeve & flank rails with smooth
// chordwise camber. Dark upper / light lower in every hour: the
// upper surface reads the wardrobe's slate-indigo with a marigold
// leading edge (the dive's signature line); the underside is the
// same membrane wound the other way, a hair inboard, reading
// paper; the leg web is slate. The old dress's feathered plumage
// is gone — the membrane is the anatomy (§7).

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// §7 · the suit's wardrobe: slate-indigo membrane, marigold
// leading edge (featherRust is the wardrobe's marigold), paper
// underside.
const suitColors = {
  slate: new THREE.Color(PALETTE.character.suitSlate),
  marigold: new THREE.Color(PALETTE.character.featherRust),
  paper: new THREE.Color(PALETTE.character.canvas),
};

const suitMaterial = createLowPolyMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
});

// §7 · the underside shell's inboard offset (3 mm toward the
// body): with the reversed winding the depth test picks the paper
// shell from below and the slate shell from behind — dark upper /
// light lower with no z-fight.
const UNDER_OFFSET = new THREE.Vector3(0, 0, 0.003);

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

  for (const side of [1, -1] as const) {
    for (let s = 0; s < spanSegs; s++) {
      const u0 = s / spanSegs;
      const u1 = (s + 1) / spanSegs;
      for (let c = 0; c < chordSplits.length - 1; c++) {
        const p00 = sampleWing(side, u0, chordSplits[c]);
        const p10 = sampleWing(side, u1, chordSplits[c]);
        const p11 = sampleWing(side, u1, chordSplits[c + 1]);
        const p01 = sampleWing(side, u0, chordSplits[c + 1]);
        // §7 · membrane upper = slate-indigo, leading edge =
        // marigold (the dive's signature line). The winding faces
        // the chase cam — the dark upper read in every hour.
        const col = c === 0 ? suitColors.marigold : suitColors.slate;
        m.quad(p00, p10, p11, p01, col);
        // §7 · the underside reads paper: the same membrane wound
        // the other way (normals toward the body) and offset a
        // hair inboard, so the depth test picks it from below.
        m.quad(
          p01.clone().add(UNDER_OFFSET),
          p11.clone().add(UNDER_OFFSET),
          p10.clone().add(UNDER_OFFSET),
          p00.clone().add(UNDER_OFFSET),
          suitColors.paper,
        );
      }
    }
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
function legWebGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // §7 · the leg web reads the suit slate — the same dark read as
  // the membrane upper. One DoubleSide shell: both faces share
  // the color, so the two-shell underside trick stays the arm
  // membrane's (its faces differ).
  for (let r = 0; r < ST.length - 1; r++) {
    m.quad(ST[r][0], ST[r + 1][0], ST[r + 1][1], ST[r][1], suitColors.slate);
    m.quad(ST[r][1], ST[r + 1][1], ST[r + 1][2], ST[r][2], suitColors.slate);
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
