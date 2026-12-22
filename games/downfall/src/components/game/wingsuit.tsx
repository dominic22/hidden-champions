"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";

// The wingsuit membranes (design §4,
// .opencode/design/downfall-aerial/design.md): canopy-style flat-facet
// quad strips — per side one arm wing (spar + cream/teal/cream bands +
// a scalloped trailing edge) plus one leg web (teal sail, rust notch).
// Two meshes, one shared DoubleSide toon material (the prone camera sees
// the back faces), module-scope geometry — zero per-frame vertex writes.
// Mounted only in jumpsuit; unmount destroys the inflation state, so
// every entry re-inflates (design §4.5).

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const suitColors = {
  membrane: new THREE.Color(PALETTE.wingsuit.membrane),
  spar: new THREE.Color(PALETTE.wingsuit.spar),
  chevron: new THREE.Color(PALETTE.wingsuit.chevron),
  scallop: new THREE.Color(PALETTE.wingsuit.scallop),
  web: new THREE.Color(PALETTE.wingsuit.web),
  webNotch: new THREE.Color(PALETTE.wingsuit.webNotch),
};
const suitMaterial = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
  side: THREE.DoubleSide,
});

// Non-indexed flat facets with a constant color per quad/triangle (the
// canopy cell-color pattern). DoubleSide makes winding irrelevant.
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
    // Pivot-relative: the two pivot groups scale from the torso center
    // and the crotch (design §4.5) — the suit fills from the body out.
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

// Arm wing anchors, body space at the settled dive pose (design §4.2) —
// right side; the left mirrors x. A rides the sleeve axis, B is embedded
// in the jacket flank / thigh top. Mid stations carry the ram-air bow
// (z pushed camera-side: A1/B1 by 12 mm, A2/B2 by 18 mm).
const ARM_PIVOT = V(0, 0.21, 0);
const A = [
  V(0.207, 0.327, -0.002),
  V(0.351, 0.258, -0.014 - 0.012),
  V(0.454, 0.209, -0.021 - 0.018),
  V(0.535, 0.169, -0.027),
];
const B = [
  V(0.135, 0.335, 0.008),
  V(0.132, 0.19, 0.006 - 0.012),
  V(0.126, 0.045, 0.004 - 0.018),
  V(0.108, -0.045, 0),
];
// Spar split rail at 30% of the chord (lerp carries the bow for free).
const C = A.map((a, i) => a.clone().lerp(B[i], 0.3));
// Outward-down, camera-side scallop normal.
const SCALLOP_N = V(0.45, -0.89, -0.3).normalize();

function armWingGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (const side of [1, -1]) {
    const sx = (v: THREE.Vector3) =>
      v.clone().setX(side === 1 ? v.x : -v.x);
    for (let i = 0; i < 3; i++) {
      // Spar quads (brass): the arm-side 30% of the chord.
      m.quad(
        sx(A[i]),
        sx(A[i + 1]),
        sx(C[i + 1]),
        sx(C[i]),
        suitColors.spar,
      );
    }
    // Bands: cream / teal chevron / cream.
    m.quad(sx(C[0]), sx(C[1]), sx(B[1]), sx(B[0]), suitColors.membrane);
    m.quad(sx(C[1]), sx(C[2]), sx(B[2]), sx(B[1]), suitColors.chevron);
    m.quad(sx(C[2]), sx(C[3]), sx(B[3]), sx(B[2]), suitColors.membrane);
    // Scallops sawtooth off the outer boundary A3→B3 (design §4.3).
    const p = (u: number) => sx(A[3].clone().lerp(B[3], u));
    const tip = (u: number) =>
      sx(A[3].clone().lerp(B[3], u).addScaledVector(SCALLOP_N, 0.055));
    m.triangle(p(0.15), p(0.5), tip(0.325), suitColors.scallop);
    m.triangle(p(0.5), p(0.85), tip(0.675), suitColors.chevron);
    m.triangle(
      p(0.85),
      sx(B[3]),
      sx(B[3].clone().addScaledVector(SCALLOP_N, 0.03)),
      suitColors.scallop,
    );
  }
  return m.build(ARM_PIVOT);
}

// Leg web: quad strip crotch → ankles, the M ridge carrying the ram-air
// bow; a rust trailing notch off the ankles (design §4.4).
const LEG_PIVOT = V(0, -0.12, 0.01);
const ST = [
  [
    V(-0.065, -0.115, 0.03),
    V(0, -0.135, 0.008),
    V(0.065, -0.115, 0.03),
  ],
  [
    V(-0.16, -0.33, -0.012),
    V(0, -0.36, -0.045),
    V(0.16, -0.33, -0.012),
  ],
  [
    V(-0.235, -0.545, -0.07),
    V(0, -0.575, -0.105),
    V(0.235, -0.545, -0.07),
  ],
];

function legWebGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // [L, M, R] columns × [st0, st1, st2] rows → 4 web quads.
  m.quad(ST[0][0], ST[1][0], ST[1][1], ST[0][1], suitColors.web);
  m.quad(ST[0][1], ST[1][1], ST[1][2], ST[0][2], suitColors.web);
  m.quad(ST[1][0], ST[2][0], ST[2][1], ST[1][1], suitColors.web);
  m.quad(ST[1][1], ST[2][1], ST[2][2], ST[1][2], suitColors.web);
  // Trailing notch (rust), split by the M ridge.
  m.triangle(
    ST[2][0],
    ST[2][1],
    V(-0.13, -0.6, -0.16),
    suitColors.webNotch,
  );
  m.triangle(
    ST[2][1],
    ST[2][2],
    V(0.13, -0.6, -0.16),
    suitColors.webNotch,
  );
  return m.build(LEG_PIVOT);
}

const armGeo = armWingGeometry();
const legGeo = legWebGeometry();

export function Wingsuit() {
  const arm = useRef<THREE.Group>(null);
  const leg = useRef<THREE.Group>(null);
  const inflate = useRef({ s: 0 });

  // Inflation (design §4.5): one eased scalar 0 → 1 at k 10 (95% at
  // 0.30 s — converging with the k 8 pose reach, which is the
  // anti-detach argument). A settle against a static target, so it
  // keeps finishing while the pause menu is open; unmount pops
  // (symmetric with the sanctioned canopy pop).
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const s = inflate.current;
    s.s += (1 - s.s) * (1 - Math.exp(-10 * dt));
    if (arm.current) arm.current.scale.setScalar(s.s);
    if (leg.current) leg.current.scale.setScalar(s.s);
  });

  return (
    <>
      <group ref={arm} position={[0, 0.21, 0]}>
        <mesh geometry={armGeo} material={suitMaterial} />
      </group>
      <group ref={leg} position={[0, -0.12, 0.01]}>
        <mesh geometry={legGeo} material={suitMaterial} />
      </group>
    </>
  );
}
