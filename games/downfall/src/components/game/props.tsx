"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { gradientMap, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import {
  BOULDERS,
  CLOUDS,
  CLUMP_TREES,
  GRASS_TUFTS,
  UMBRELLA_TREES,
  WILDFLOWERS,
  type FloraInstance,
  type TreeInstance,
} from "@/lib/props";

// Enriched Instanced World Scatter (`01-world.png`, design §4.4):
// - Clump trees split into dedicated Bark Trunks (flared roots + forked limbs,
//   true warm bark brown) + 7-lobe sculpted faceted Foliage Crowns (tinted per
//   elevation in emerald / olive / golden-ochre)
// - Valley Umbrella trees with buttress roots, 4 angled boughs & 2-tier canopy
// - Multi-shard fractured Crag Boulders
// - Puffy 7-lobe faceted Sky Clouds drifting across the canyon
// - 1,350 GPU-swaying Meadow Grass Tufts + 360 Wildflower clusters across
//   riverbanks, terraces, and sky-island decks!

const UP = new THREE.Vector3(0, 1, 0);
const scratch = {
  m: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  p: new THREE.Vector3(),
  s: new THREE.Vector3(),
};

const scatterMaterial = new THREE.MeshToonMaterial({
  vertexColors: true,
  gradientMap,
});

const trunkMaterial = new THREE.MeshToonMaterial({
  color: PALETTE.landmarks.trunk,
  gradientMap,
});

// GPU wind-swaying toon material for grass tufts & wildflowers (zero CPU loop!)
const uWindTime = { value: 0 };
const floraMaterial = (() => {
  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uWindTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uWindTime;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 instPos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        #else
          vec3 instPos = vec3(0.0);
        #endif
        float hMask = max(0.0, position.y);
        float breeze = sin(uWindTime * 2.1 + instPos.x * 0.23 + instPos.z * 0.19) * 0.14;
        float gust = cos(uWindTime * 3.4 - instPos.x * 0.11 + instPos.z * 0.27) * 0.05;
        transformed.x += (breeze + gust) * hMask;
        transformed.z += breeze * 0.45 * hMask;`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-flora-sway-v1";
  return mat;
})();

function flatPrep(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  flat.deleteAttribute("uv");
  flat.computeVertexNormals();
  return flat;
}

function paint(geo: THREE.BufferGeometry, hex: string, gain = 1) {
  const color = new THREE.Color(hex).multiplyScalar(gain);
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

// 1a) Clump Tree Bark Trunk: flared root base + leaning main trunk + 2 forked limbs
const clumpTrunkGeometry = mergedOrThrow([
  flatPrep(new THREE.CylinderGeometry(0.16, 0.34, 0.55, 7)).translate(0, 0.27, 0),
  flatPrep(new THREE.CylinderGeometry(0.11, 0.2, 1.85, 7))
    .rotateZ(0.08)
    .translate(-0.06, 1.15, 0),
  flatPrep(new THREE.CylinderGeometry(0.06, 0.1, 0.95, 6))
    .rotateZ(-0.55)
    .rotateY(0.4)
    .translate(0.16, 1.85, 0.08),
  flatPrep(new THREE.CylinderGeometry(0.055, 0.09, 0.85, 6))
    .rotateZ(0.52)
    .rotateY(-0.5)
    .translate(-0.26, 2.05, -0.06),
]);

// 1b) Clump Tree Foliage Crown: 7 sculpted multi-faceted lobes with top-to-bottom
//     sunlit-to-shaded luminance gradient (`#ffffff` top → `#c9d4c5` lower shade)
//     so `instanceColor` tints rich depth into every tree!
const clumpCrownGeometry = mergedOrThrow([
  paint(flatPrep(new THREE.IcosahedronGeometry(1.12, 1)), "#ffffff", 0.94)
    .scale(1.18, 0.78, 1.08)
    .translate(0, 2.18, 0),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.92, 1)), "#ffffff", 1.02)
    .scale(1.05, 0.74, 1.02)
    .translate(0.55, 2.58, 0.24),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.88, 1)), "#ffffff", 0.98)
    .scale(1.0, 0.72, 0.96)
    .translate(-0.52, 2.68, -0.18),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.76, 1)), "#ffffff", 0.88)
    .scale(0.95, 0.68, 1.05)
    .translate(0.08, 2.38, -0.58),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.74, 1)), "#ffffff", 0.92)
    .scale(0.92, 0.68, 0.95)
    .translate(-0.18, 2.42, 0.56),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.82, 1)), "#ffffff", 1.08)
    .scale(0.95, 0.76, 0.92)
    .translate(-0.1, 3.22, 0.04),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.56, 1)), "#ffffff", 1.12)
    .scale(0.9, 0.7, 0.9)
    .translate(0.28, 3.52, -0.08),
]);

// 2) Valley Umbrella Tree (`zelda-glider.png` / `01-world.png`):
//    Buttressed trunk + 4 diagonal support boughs + 2-tier wide green umbrella disc
const umbrellaGeometry = mergedOrThrow([
  paint(
    flatPrep(new THREE.CylinderGeometry(0.24, 0.48, 0.8, 7)),
    PALETTE.landmarks.trunk,
    0.92,
  ).translate(0, 0.4, 0),
  paint(
    flatPrep(new THREE.CylinderGeometry(0.18, 0.28, 3.7, 7)),
    PALETTE.landmarks.trunk,
  ).translate(0, 2.4, 0),
  ...Array.from({ length: 4 }, (_, i) => {
    const a = (i * Math.PI) / 2 + 0.35;
    return paint(
      flatPrep(new THREE.CylinderGeometry(0.06, 0.11, 1.55, 5)),
      PALETTE.landmarks.trunk,
    )
      .rotateZ(0.72)
      .rotateY(a)
      .translate(Math.cos(a) * 0.55, 3.85, -Math.sin(a) * 0.55);
  }),
  // Lower wide umbrella disc + brighter sunlit upper crown cap
  paint(
    flatPrep(new THREE.CylinderGeometry(2.65, 1.95, 0.48, 12)),
    PALETTE.landmarks.umbrellaGreen,
    0.94,
  ).translate(0, 4.42, 0),
  paint(
    flatPrep(new THREE.ConeGeometry(2.35, 0.62, 12)),
    "#59a84d",
  ).translate(0, 4.92, 0),
]);

// 3) Multi-Shard Crag Boulder Cluster (3 interlocking angular rock prisms)
const boulderGeometry = mergedOrThrow([
  paint(flatPrep(new THREE.IcosahedronGeometry(1.0, 0)), "#ffffff", 1.0),
  paint(flatPrep(new THREE.DodecahedronGeometry(0.68, 0)), "#ffffff", 0.9)
    .scale(1.15, 0.85, 0.95)
    .rotateY(0.8)
    .translate(0.58, -0.18, 0.32),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.56, 0)), "#ffffff", 1.06)
    .scale(0.85, 1.1, 0.9)
    .rotateZ(-0.4)
    .translate(-0.48, 0.12, -0.28),
]);

// 4) Puffy 7-Lobe Faceted Sky Cloud (`01-world.png`)
const CLOUD_LOBES: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [0, 0.18, 0, 1.25, 0.78, 0.95],
  [-1.05, -0.04, 0.08, 0.98, 0.62, 0.82],
  [1.08, -0.02, -0.1, 1.02, 0.64, 0.84],
  [-0.48, 0.36, -0.18, 0.85, 0.68, 0.78],
  [0.52, 0.32, 0.16, 0.88, 0.66, 0.78],
  [-1.68, -0.16, -0.05, 0.68, 0.48, 0.65],
  [1.72, -0.15, 0.06, 0.66, 0.46, 0.64],
];
const cloudGeometry = mergedOrThrow(
  CLOUD_LOBES.map(([x, y, z, sx, sy, sz], idx) =>
    paint(
      flatPrep(new THREE.IcosahedronGeometry(1, 1)),
      PALETTE.landmarks.cloudWhite,
      idx === 3 || idx === 4 ? 1.03 : 0.98,
    )
      .scale(sx, sy, sz)
      .translate(x, y, z),
  ),
);

// 5) 5-Blade Meadow Grass Tuft (tapered low-poly blades fanning from root)
const grassGeometry = (() => {
  const blades: THREE.BufferGeometry[] = [];
  const specs: Array<[number, number, number, number, number]> = [
    [0, 0, 0.72, 0.08, 0],
    [0.12, 0.06, 0.62, 0.24, 0.9],
    [-0.11, 0.08, 0.58, 0.26, 2.2],
    [0.06, -0.12, 0.65, 0.22, 3.7],
    [-0.09, -0.09, 0.54, 0.28, 5.1],
  ];
  for (const [bx, bz, h, lean, yaw] of specs) {
    const cone = flatPrep(new THREE.ConeGeometry(0.085, h, 3));
    cone.scale(1, 1, 0.32);
    cone.translate(0, h * 0.5, 0);
    cone.rotateX(lean);
    cone.rotateY(yaw);
    cone.translate(bx, 0, bz);
    blades.push(paint(cone, "#ffffff"));
  }
  return mergedOrThrow(blades);
})();

// 6) Wildflower Cluster (3 slender green stems + 3 bright faceted blossoms)
const wildflowerGeometry = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const offsets: Array<[number, number, number]> = [
    [0, 0, 0.52],
    [0.16, 0.1, 0.44],
    [-0.14, 0.08, 0.48],
  ];
  for (const [fx, fz, fh] of offsets) {
    parts.push(
      paint(
        flatPrep(new THREE.CylinderGeometry(0.016, 0.022, fh, 4)),
        "#4d9639",
      ).translate(fx, fh * 0.5, fz),
    );
    parts.push(
      paint(flatPrep(new THREE.OctahedronGeometry(0.095, 0)), "#ffffff")
        .scale(1.15, 0.65, 1.15)
        .translate(fx, fh + 0.03, fz),
    );
  }
  return mergedOrThrow(parts);
})();

function ClumpTrees({ instances }: { instances: TreeInstance[] }) {
  const crowns = useRef<THREE.InstancedMesh>(null);
  const trunks = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const cMesh = crowns.current;
    const tMesh = trunks.current;
    if (!cMesh || !tMesh) return;
    instances.forEach((t, i) => {
      scratch.p.set(t.x, t.y, t.z);
      scratch.q.setFromAxisAngle(UP, t.rotY);
      scratch.s.setScalar(t.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      cMesh.setMatrixAt(i, scratch.m);
      cMesh.setColorAt(i, t.tint);
      tMesh.setMatrixAt(i, scratch.m);
    });
    cMesh.instanceMatrix.needsUpdate = true;
    if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
    tMesh.instanceMatrix.needsUpdate = true;
  }, [instances]);

  return (
    <>
      <instancedMesh
        ref={trunks}
        args={[clumpTrunkGeometry, trunkMaterial, instances.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={crowns}
        args={[clumpCrownGeometry, scatterMaterial, instances.length]}
        castShadow
        receiveShadow
      />
    </>
  );
}

function UmbrellaTrees({ instances }: { instances: TreeInstance[] }) {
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
      args={[umbrellaGeometry, scatterMaterial, instances.length]}
      castShadow
      receiveShadow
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
      castShadow
      receiveShadow
    />
  );
}

function FloraField({
  geometry,
  instances,
}: {
  geometry: THREE.BufferGeometry;
  instances: FloraInstance[];
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    instances.forEach((f, i) => {
      scratch.p.set(f.x, f.y, f.z);
      scratch.q.setFromAxisAngle(UP, f.rotY);
      scratch.s.setScalar(f.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, f.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [instances]);

  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, floraMaterial, instances.length]}
      receiveShadow
    />
  );
}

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
    const dt = Math.min(delta, 1 / 20);
    uWindTime.value += dt;
    const im = mesh.current;
    if (!im) return;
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

const CLUMP_TRUNK_H = 2;
const CLUMP_TRUNK_R = 0.35;
const UMBRELLA_TRUNK_H = 4;
const UMBRELLA_TRUNK_R = 0.4;
const BOULDER_BOX = 0.85;

export function Props() {
  // The authored scatter is Windcrag's — its positions are baked
  // against world 0's terrain. Later worlds dress their islands
  // through the chunk streamer's per-world scatter instead. The
  // clouds stay in every world: they are sky props, not island
  // props (plan Task 5).
  const worldIndex = useGameStore((s) => s.worldIndex);
  if (worldIndex !== 0) {
    return (
      <group>
        <Clouds />
      </group>
    );
  }
  return (
    <group>
      <ClumpTrees instances={CLUMP_TREES} />
      <UmbrellaTrees instances={UMBRELLA_TREES} />
      <Boulders />
      <FloraField geometry={grassGeometry} instances={GRASS_TUFTS} />
      <FloraField geometry={wildflowerGeometry} instances={WILDFLOWERS} />
      <Clouds />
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
