"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";

// The authored paraglider canopy (design §5,
// .opencode/design/downfall-world/design.md): a parametric arc wing — 9
// cells between 10 rib stations, anhedral arc, tapered chord, cambered
// scalloped underside — plus 8 suspension lines converging to two riser
// knots at the pilot's hands. Flat shading over the arc curvature turns
// the quads into visible cell ribs; vertex colors carry the band pattern
// (hexes through THREE.Color: sRGB → linear).

const SPAN = 3.6; // full span, metres
const ARC_DROP = 0.55; // y = -ARC_DROP · u² — tips dropped 0.55 m
const CHORD_CENTER = 0.9; // chord at u = 0
const CHORD_TIP = 0.45; // chord at |u| = 1
const LE_Z = 0.3; // leading edge z — straight
const CAMBER = 0.06; // interior chord stations bulge down
const RIBS = 10; // rib stations → 9 cells
const CHORD_STATIONS = 4;

const HALF_SPAN = SPAN / 2;
const chordAt = (u: number) =>
  CHORD_CENTER - (CHORD_CENTER - CHORD_TIP) * Math.abs(u);
const arcAt = (u: number) => -ARC_DROP * u * u;

// Band pattern, cell 0 (left tip) → cell 8 (right tip) — §5.2.
const CELL_COLORS = [
  PALETTE.canopy.tip,
  PALETTE.canopy.cream,
  PALETTE.canopy.sail,
  PALETTE.canopy.sail,
  PALETTE.canopy.sail,
  PALETTE.canopy.sail,
  PALETTE.canopy.sail,
  PALETTE.canopy.cream,
  PALETTE.canopy.tip,
].map((hex) => new THREE.Color(hex));

// Vertex at spanwise station u, chord station j: x along the span, the
// arc's y, chordwise z from the straight leading edge back to the tapered
// trailing edge; interior chord stations carry the camber bulge.
function sailVertex(u: number, j: number, out: THREE.Vector3) {
  const interior = j > 0 && j < CHORD_STATIONS - 1;
  out.set(
    u * HALF_SPAN,
    arcAt(u) - (interior ? CAMBER : 0),
    LE_Z - chordAt(u) * (j / (CHORD_STATIONS - 1)),
  );
  return out;
}

function sailGeometry(): THREE.BufferGeometry {
  // Non-indexed quads (two triangles each) — flat facets between rib
  // stations read as cell ribs; vertex colors are constant per cell.
  const positions: number[] = [];
  const colors: number[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const d = new THREE.Vector3();
  const cells = RIBS - 1;
  const chordStrips = CHORD_STATIONS - 1;
  for (let i = 0; i < cells; i++) {
    const u0 = -1 + (2 * i) / cells;
    const u1 = -1 + (2 * (i + 1)) / cells;
    const color = CELL_COLORS[i];
    for (let j = 0; j < chordStrips; j++) {
      sailVertex(u0, j, a);
      sailVertex(u1, j, b);
      sailVertex(u0, j + 1, c);
      sailVertex(u1, j + 1, d);
      positions.push(
        a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z,
        a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z,
      );
      for (let k = 0; k < 6; k++) colors.push(color.r, color.g, color.b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// Suspension lines (§5.3): per side, four spanwise attachments on the arc
// (0.02 below it) converging to the riser knots. The knots sit at the
// pilot's hands in glider-root space (§5.4); the canopy mounts at
// (0, 1.35, 0.30), so in canopy-local space they are (±0.15, -0.87, -0.14).
const ATTACHMENTS: ReadonlyArray<{ u: number; z: number }> = [
  { u: 0.2, z: 0.18 },
  { u: 0.5, z: 0.18 },
  { u: 0.75, z: -0.05 },
  { u: 0.95, z: -0.05 },
];
const KNOT = new THREE.Vector3(0.15, -0.87, -0.14);

function linesGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const dir = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (const side of [1, -1]) {
    for (const { u, z } of ATTACHMENTS) {
      const from = new THREE.Vector3(side * u * HALF_SPAN, arcAt(u) - 0.02, z);
      const to = new THREE.Vector3(side * KNOT.x, KNOT.y, KNOT.z);
      const length = from.distanceTo(to);
      const line = new THREE.CylinderGeometry(0.01, 0.01, length, 6);
      dir.subVectors(to, from).normalize();
      line.applyQuaternion(
        new THREE.Quaternion().setFromUnitVectors(up, dir),
      );
      line.translate(
        (from.x + to.x) / 2,
        (from.y + to.y) / 2,
        (from.z + to.z) / 2,
      );
      parts.push(line);
    }
  }
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("canopy suspension lines failed to merge");
  return merged;
}

// Module-scope materials, created once and shared (§2.9 ramp). The sail is
// double-sided: a wing visible from both sides in flight. Its geometry is
// non-indexed, so computeVertexNormals yields flat per-face normals — the
// design's flat-shaded cell ribs come from the geometry itself (three
// 0.186's toon material has no flatShading switch).
const sailMat = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
  side: THREE.DoubleSide,
});
const lineMat = new THREE.MeshToonMaterial({
  color: PALETTE.canopy.lines,
  gradientMap,
});
const knotMat = new THREE.MeshToonMaterial({
  color: PALETTE.canopy.riser,
  gradientMap,
});

export function Canopy() {
  const sail = useMemo(() => sailGeometry(), []);
  const lines = useMemo(() => linesGeometry(), []);

  return (
    <group>
      <mesh geometry={sail} material={sailMat} />
      <mesh geometry={lines} material={lineMat} />
      <mesh position={[KNOT.x, KNOT.y, KNOT.z]} material={knotMat}>
        <sphereGeometry args={[0.025, 8, 6]} />
      </mesh>
      <mesh position={[-KNOT.x, KNOT.y, KNOT.z]} material={knotMat}>
        <sphereGeometry args={[0.025, 8, 6]} />
      </mesh>
    </group>
  );
}
