"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";
import { BOULDERS, CLOUDS, CONIFERS } from "@/lib/props";

// Instanced static scatter (design §6): one hand-rolled THREE.InstancedMesh
// per type, matrices and tints set once in a layout effect — zero per-frame
// cost. (drei's <Instances> re-uploads matrices every frame by default;
// statics must not pay that.) The clouds' slow drift is the one sanctioned
// animated prop — it keeps running while the pause menu is open.

const UP = new THREE.Vector3(0, 1, 0);
// Module-scope scratch (no per-frame allocation).
const scratch = {
  m: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  p: new THREE.Vector3(),
  s: new THREE.Vector3(),
};

// Paint a geometry a single hex (sRGB → linear via THREE.Color) for merged
// vertex-colored prop geometry.
function paint(geo: THREE.BufferGeometry, hex: string) {
  const color = new THREE.Color(hex);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geo;
}

function mergedOrThrow(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("prop geometry failed to merge");
  return merged;
}

// Conifer (§6.2): trunk + two foliage cones, ~3 m tall, origin at the base.
const coniferGeometry = mergedOrThrow([
  paint(
    new THREE.CylinderGeometry(0.1, 0.16, 0.9, 5),
    PALETTE.props.trunk,
  ).translate(0, 0.45, 0),
  paint(
    new THREE.ConeGeometry(0.85, 1.5, 6),
    PALETTE.props.coniferFoliage,
  ).translate(0, 1.55, 0),
  paint(
    new THREE.ConeGeometry(0.55, 1.1, 6),
    PALETTE.props.coniferFoliage,
  ).translate(0, 2.45, 0),
]);

// Cloud blob (§6.4): three squashed icosahedra, one lobe shape.
const CLOUD_BLOBS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.9, 0, 0],
  [0.3, 0.25, 0.1],
  [1.0, -0.05, -0.15],
];
const cloudGeometry = mergedOrThrow(
  CLOUD_BLOBS.map(([x, y, z]) =>
    paint(new THREE.IcosahedronGeometry(1, 0), PALETTE.props.cloud)
      .scale(1, 0.62, 0.8)
      .translate(x, y, z),
  ),
);

// Boulder (§6.3): the one shared icosahedron, at module scope like the
// other prop geometries — an inline `new` in args would change the
// geometry's identity on re-render, making R3F reconstruct the
// InstancedMesh without re-running the set-once matrix pass.
const boulderGeometry = new THREE.IcosahedronGeometry(1, 0);

function Conifers() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(
    () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap }),
    [],
  );
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    CONIFERS.forEach((t, i) => {
      scratch.p.set(t.x, t.y, t.z);
      scratch.q.setFromAxisAngle(UP, t.rotY);
      scratch.s.setScalar(t.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, t.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh
      ref={mesh}
      args={[coniferGeometry, material, CONIFERS.length]}
    />
  );
}

function Boulders() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(
    () =>
      new THREE.MeshToonMaterial({
        color: PALETTE.props.boulder,
        gradientMap,
      }),
    [],
  );
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    BOULDERS.forEach((b, i) => {
      scratch.p.set(b.x, b.y, b.z);
      scratch.q.setFromAxisAngle(UP, b.rotY);
      scratch.s.set(b.sx, b.sy, b.sz);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, b.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, []);
  return (
    <instancedMesh
      ref={mesh}
      args={[boulderGeometry, material, BOULDERS.length]}
    />
  );
}

// The clouds drift slowly west and wrap — cosmetic motion, deliberately
// not gated on the pause menu (the HUD design sanctions it).
const CLOUD_DRIFT = 0.4;
const CLOUD_WRAP = -650;

function Clouds() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(
    () => new THREE.MeshToonMaterial({ vertexColors: true, gradientMap }),
    [],
  );
  const positions = useRef(CLOUDS.map((c) => ({ x: c.x, y: c.y, z: c.z })));
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    CLOUDS.forEach((c, i) => {
      scratch.p.set(c.x, c.y, c.z);
      scratch.q.setFromAxisAngle(UP, c.rotY);
      scratch.s.setScalar(c.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, c.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, []);
  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im) return;
    const dt = Math.min(delta, 1 / 20);
    positions.current.forEach((c, i) => {
      c.x -= CLOUD_DRIFT * dt;
      if (c.x < CLOUD_WRAP) c.x = -CLOUD_WRAP;
      scratch.p.set(c.x, c.y, c.z);
      const src = CLOUDS[i];
      scratch.q.setFromAxisAngle(UP, src.rotY);
      scratch.s.setScalar(src.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
    });
    im.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={mesh}
      args={[cloudGeometry, material, CLOUDS.length]}
    />
  );
}

export function Props() {
  return (
    <group>
      <Conifers />
      <Boulders />
      <Clouds />
    </group>
  );
}
