"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";
import {
  BOULDERS,
  CLOUDS,
  CLUMP_TREES,
  UMBRELLA_TREES,
  type TreeInstance,
} from "@/lib/props";

// Instanced scatter (design §4.4): one hand-rolled THREE.InstancedMesh
// per type — four meshes, four draw calls against the §7 budget — with
// matrices and tints set once in a layout effect, zero per-frame cost
// (drei's <Instances> re-uploads matrices every frame; statics must
// not pay that). The clouds' slow drift is the one sanctioned animated
// prop — it keeps running while the pause menu is open.
//
// Ground clutter is SOLID: one fixed Rapier body carries a collider
// per tree trunk and boulder (Props mounts inside <Physics>), so the
// grounded character walks around trees instead of through them. The
// airborne states never see these colliders — flight is authored
// transform math and lands analytically on the heightfield; only the
// ecctrl body collides. The drifting clouds stay cosmetic.

const UP = new THREE.Vector3(0, 1, 0);
// Module-scope scratch (no per-frame allocation).
const scratch = {
  m: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  p: new THREE.Vector3(),
  s: new THREE.Vector3(),
};

// Shared toon material: every scatter geometry is vertex-colored, so
// one material serves all four meshes. Module scope like the
// geometries — an inline `new` would change identity per render and
// make R3F reconstruct the InstancedMeshes.
const scatterMaterial = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
});

// Paint a geometry a single hex (sRGB → linear via THREE.Color) for
// merged vertex-colored prop geometry.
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

// Non-indexed + recomputed normals → one normal per face: crisp flat
// facets (three r186's MeshToonMaterial has no flatShading switch —
// the same trick the terrain uses).
function flatFacet(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

function mergedOrThrow(parts: THREE.BufferGeometry[]) {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error("prop geometry failed to merge");
  return merged;
}

// Clump canopy tree (§4.4): angled 5-sided trunk + three asymmetric
// icosahedron clumps, origin at the base. The clumps are painted WHITE
// (#ffffff is a neutral multiplier, not a world color): the per-
// instance emerald/ochre tint rides instanceColor (lib/props.ts), and
// the brown trunk under that tint reads as shadowed bark — the
// accepted cost of one draw call for all 240 trees.
const clumpGeometry = mergedOrThrow([
  paint(
    flatFacet(new THREE.CylinderGeometry(0.13, 0.21, 1.7, 5)),
    PALETTE.landmarks.trunk,
  )
    .translate(0, 0.85, 0)
    .rotateZ(0.1),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 0)), "#ffffff")
    .scale(1.15, 0.85, 1.0)
    .translate(0, 2.05, 0),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 0)), "#ffffff")
    .scale(0.9, 0.7, 1.05)
    .translate(0.38, 2.7, 0.12),
  paint(flatFacet(new THREE.IcosahedronGeometry(1, 0)), "#ffffff")
    .scale(0.75, 0.6, 0.8)
    .translate(-0.3, 3.15, -0.1),
]);

// Umbrella / mushroom valley tree (§4.4): thick tapered trunk + wide
// flat-faceted 8-sided disc canopy — ~4.8 m canonical; the instance
// scale in lib/props.ts spans the design's 4.5–8.5 m. The paint lives
// in the geometry; the instance tint is a near-white gain.
const umbrellaGeometry = mergedOrThrow([
  paint(
    flatFacet(new THREE.CylinderGeometry(0.2, 0.32, 4.2, 5)),
    PALETTE.landmarks.trunk,
  ).translate(0, 2.1, 0),
  paint(
    flatFacet(new THREE.CylinderGeometry(2.5, 1.7, 0.55, 8)),
    PALETTE.landmarks.umbrellaGreen,
  ).translate(0, 4.5, 0),
]);

// Boulder / crag spire (§4.4): the one shared flat-faceted
// icosahedron, painted WHITE — the per-instance slate/sandstone color
// rides instanceColor. Non-uniform stretch happens in the matrix.
const boulderGeometry = paint(
  flatFacet(new THREE.IcosahedronGeometry(1, 0)),
  "#ffffff",
);

// Cloud blob (§4.4): three squashed flat-faceted icosahedra, one lobe.
const CLOUD_BLOBS: ReadonlyArray<readonly [number, number, number]> = [
  [-0.9, 0, 0],
  [0.3, 0.25, 0.1],
  [1.0, -0.05, -0.15],
];
const cloudGeometry = mergedOrThrow(
  CLOUD_BLOBS.map(([x, y, z]) =>
    paint(
      flatFacet(new THREE.IcosahedronGeometry(1, 0)),
      PALETTE.landmarks.cloudWhite,
    )
      .scale(1, 0.62, 0.8)
      .translate(x, y, z),
  ),
);

// Trees (clump + umbrella) share the uniform-scale set-once pass.
function TreeField({
  geometry,
  instances,
}: {
  geometry: THREE.BufferGeometry;
  instances: TreeInstance[];
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    instances.forEach((t, i) => {
      scratch.p.set(t.x, t.y, t.z);
      scratch.q.setFromAxisAngle(UP, t.rotY);
      scratch.s.setScalar(t.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, t.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [instances]);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, scatterMaterial, instances.length]}
    />
  );
}

function Boulders() {
  const mesh = useRef<THREE.InstancedMesh>(null);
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
      args={[boulderGeometry, scatterMaterial, BOULDERS.length]}
    />
  );
}

// The clouds drift slowly west and wrap — cosmetic motion, deliberately
// not gated on the pause menu (the HUD design sanctions it). The wrap
// point (±780, beyond the ±580 scatter field) never re-enters the
// 75 m spawn column around (0, −10).
const CLOUD_DRIFT = 0.45;
const CLOUD_WRAP = -780;

function Clouds() {
  const mesh = useRef<THREE.InstancedMesh>(null);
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
      args={[cloudGeometry, scatterMaterial, CLOUDS.length]}
    />
  );
}

// Trunk collider sizes (local metres): cylinders sized to the trunk
// footprint — wide enough that the ecctrl capsule cannot shoulder
// through, thin enough that the canopies stay walk-under shade. The
// clump trunk is 2 m (a 7 m/s jump ≈ 2.5 m can still hop it — trees
// are obstacles, not walls); the umbrella trunk matches its 4.2 m
// visual so the mushroom canopy above stays a walk-under disc.
const CLUMP_TRUNK_H = 2;
const CLUMP_TRUNK_R = 0.35;
const UMBRELLA_TRUNK_H = 4;
const UMBRELLA_TRUNK_R = 0.4;
// The boulder cuboid shrinks to 85% of the shard's bounding box: the
// faceted icosahedron is round between its vertices, and the full box
// would present proud invisible corners on the diagonals.
const BOULDER_BOX = 0.85;

export function Props() {
  return (
    <group>
      <TreeField geometry={clumpGeometry} instances={CLUMP_TREES} />
      <TreeField geometry={umbrellaGeometry} instances={UMBRELLA_TREES} />
      <Boulders />
      <Clouds />
      {/* One fixed body, one collider per instance (490 statics,
          created once): trunk cylinders sit on the tree bases, boulder
          cuboids on the ~60%-sunk instance centers — both reusing the
          exact scatter placements, so collider and visual always
          agree. Landing a glide inside a trunk is depenetrated by
          Rapier on mount (rare, accepted); flight itself is never
          gated by these. */}
      <RigidBody type="fixed" colliders={false}>
        {CLUMP_TREES.map((t, i) => (
          <CylinderCollider
            key={`t${i}`}
            args={[CLUMP_TRUNK_H / 2, t.scale * CLUMP_TRUNK_R]}
            position={[t.x, t.y + CLUMP_TRUNK_H / 2, t.z]}
          />
        ))}
        {UMBRELLA_TREES.map((t, i) => (
          <CylinderCollider
            key={`u${i}`}
            args={[UMBRELLA_TRUNK_H / 2, t.scale * UMBRELLA_TRUNK_R]}
            position={[t.x, t.y + UMBRELLA_TRUNK_H / 2, t.z]}
          />
        ))}
        {BOULDERS.map((b, i) => (
          <CuboidCollider
            key={`b${i}`}
            args={[b.sx * BOULDER_BOX, b.sy * BOULDER_BOX, b.sz * BOULDER_BOX]}
            position={[b.x, b.y, b.z]}
          />
        ))}
      </RigidBody>
    </group>
  );
}
