"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";

// The wingsuit membranes (world design §3.4 State 3,
// .opencode/design/downfall-world/design.md): flat-facet quad strips —
// per side one arm wing (brass spar rail + cream/teal/cream bands + a
// serrated rust/teal/cream feather edge) spanning gauntlet clasp →
// shoulder → waist harness, plus one tail web between the shin wraps
// and the crotch (teal sail, rust/cream trailing feathers). Anchors
// are settled-pose body space, derived against the live §3.4 jumpsuit
// targets (arms x 0.22 / z ∓1.12, legs x 0.18 / z ∓0.32): the glove
// settles at (±0.503, 0.183, −0.035) and the puttees at
// (±0.198, −0.356, −0.061) — the design's idealized gauntlet point
// (±0.51, 0.26, −0.06) sits ~8 cm above where the shipped rig's hand
// actually flies, so the wing tip embeds at the derived glove instead
// (its silhouette goal: membranes clipped to the brass wrist
// gauntlets); the shoulder, waist-harness and crotch anchors are the
// design's own coordinates. Two meshes, one shared DoubleSide toon
// material (the prone camera sees the back faces), module-scope
// geometry — zero per-frame vertex writes. Inflation keeps the aerial
// doc's §4.5 contract (one eased scalar, k 10, pivot groups at the
// torso center and the crotch so the suit fills from the body out);
// mounted only in jumpsuit — unmount destroys the inflation state, so
// every entry re-inflates.

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const suitColors = {
  sail: new THREE.Color(PALETTE.character.canvas),
  spar: new THREE.Color(PALETTE.character.brass),
  chevron: new THREE.Color(PALETTE.character.featherTeal),
  rust: new THREE.Color(PALETTE.character.featherRust),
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

// Arm-wing anchors, body space at the settled jumpsuit pose (§3.4
// State 3) — right side; the left mirrors x. A rides the arm axis from
// the shoulder pivot to the gauntlet: every station sits inside the
// sleeve/gauntlet/glove radius (the anti-detach embed — the ram-air
// bow displaces A1/A2 only 12/18 mm camera-side, inside those radii
// too), with A3 buried 15 mm into the glove; the flutter envelope
// (arms x ±0.04, z ±0.03) moves the glove ~15 mm at most, so the tip
// never surfaces. B runs the torso flank, embedded under the tunic
// and belt surfaces, and lands on the design's waist-harness point.
const ARM_PIVOT = V(0, 0.19, 0);
const A = [
  V(0.21, 0.321, -0.004),
  V(0.341, 0.259, -0.03),
  V(0.449, 0.208, -0.048),
  V(0.49, 0.189, -0.034),
];
const B = [
  V(0.115, 0.335, 0.006),
  V(0.138, 0.19, -0.01),
  V(0.15, 0.07, -0.016),
  V(0.14, -0.04, -0.02),
];
// Spar split rail at 30% of the chord (lerp carries the bow for free).
const C = A.map((a, i) => a.clone().lerp(B[i], 0.3));
// Outward-down, camera-side serration lean — trailing downstream.
const SCALLOP_N = V(0.45, -0.89, -0.3).normalize();

function armWingGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  for (const side of [1, -1]) {
    const sx = (v: THREE.Vector3) =>
      v.clone().setX(side === 1 ? v.x : -v.x);
    for (let i = 0; i < 3; i++) {
      // Spar quads (brass): the arm-side 30% of the chord — the
      // brass-reinforced leading-edge strip (§3.4 State 3).
      m.quad(
        sx(A[i]),
        sx(A[i + 1]),
        sx(C[i + 1]),
        sx(C[i]),
        suitColors.spar,
      );
    }
    // Bands: cream sail / teal chevron / cream sail.
    m.quad(sx(C[0]), sx(C[1]), sx(B[1]), sx(B[0]), suitColors.sail);
    m.quad(sx(C[1]), sx(C[2]), sx(B[2]), sx(B[1]), suitColors.chevron);
    m.quad(sx(C[2]), sx(C[3]), sx(B[3]), sx(B[2]), suitColors.sail);
    // Serrated feather scales off the outer boundary A3→B3,
    // alternating rust / teal / cream (§3.4 State 3).
    const p = (u: number) => sx(A[3].clone().lerp(B[3], u));
    const tip = (u: number) =>
      sx(A[3].clone().lerp(B[3], u).addScaledVector(SCALLOP_N, 0.06));
    m.triangle(p(0), p(0.25), tip(0.125), suitColors.rust);
    m.triangle(p(0.25), p(0.5), tip(0.375), suitColors.chevron);
    m.triangle(p(0.5), p(0.75), tip(0.625), suitColors.sail);
    m.triangle(p(0.75), p(1), tip(0.875), suitColors.rust);
  }
  return m.build(ARM_PIVOT);
}

// Tail web: a quad strip flaring crotch → shin wraps with the M ridge
// carrying the ram-air bow (progressively camera-side, −0.02 / −0.03 /
// −0.05 behind the side stations); serrated trailing feathers hang off
// the bowed shin-wrap edge, alternating rust / cream (§3.4 State 3).
// The legs hold their targets statically in jumpsuit, and the side
// stations embed inside the thigh and puttee silhouettes — no detach.
const LEG_PIVOT = V(0, -0.06, 0);
const ST = [
  [V(-0.055, -0.05, 0.02), V(0, -0.06, 0), V(0.055, -0.05, 0.02)],
  [V(-0.11, -0.17, -0.02), V(0, -0.195, -0.05), V(0.11, -0.17, -0.02)],
  [V(-0.16, -0.355, -0.05), V(0, -0.38, -0.1), V(0.16, -0.355, -0.05)],
];
// Trailing-feather lean: downstream, camera-side.
const FEATHER_N = V(0, -0.35, -0.9).normalize();

function legWebGeometry(): THREE.BufferGeometry {
  const m = new MeshBuilder();
  // [L, M, R] columns × [st0, st1, st2] rows → 4 web quads.
  m.quad(ST[0][0], ST[1][0], ST[1][1], ST[0][1], suitColors.chevron);
  m.quad(ST[0][1], ST[1][1], ST[1][2], ST[0][2], suitColors.chevron);
  m.quad(ST[1][0], ST[2][0], ST[2][1], ST[1][1], suitColors.chevron);
  m.quad(ST[1][1], ST[2][1], ST[2][2], ST[1][2], suitColors.chevron);
  // Trailing feathers off the shin-wrap row — the base follows the
  // bowed L→M→R polyline, tips leaning downstream.
  const w = (u: number) =>
    u < 0.5
      ? ST[2][0].clone().lerp(ST[2][1], u * 2)
      : ST[2][1].clone().lerp(ST[2][2], (u - 0.5) * 2);
  const wtip = (u: number) => w(u).addScaledVector(FEATHER_N, 0.13);
  m.triangle(w(0), w(0.25), wtip(0.125), suitColors.rust);
  m.triangle(w(0.25), w(0.5), wtip(0.375), suitColors.sail);
  m.triangle(w(0.5), w(0.75), wtip(0.625), suitColors.rust);
  m.triangle(w(0.75), w(1), wtip(0.875), suitColors.sail);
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
      <group ref={arm} position={[0, 0.19, 0]}>
        <mesh geometry={armGeo} material={suitMaterial} />
      </group>
      <group ref={leg} position={[0, -0.06, 0]}>
        <mesh geometry={legGeo} material={suitMaterial} />
      </group>
    </>
  );
}
