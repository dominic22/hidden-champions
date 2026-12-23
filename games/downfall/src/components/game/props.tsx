"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { buildChiseledCragGeometry } from "@/lib/chunks";
import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import {
  BOULDERS,
  BUSHES,
  CLIFF_OUTCROPS,
  CLOUDS,
  CLUMP_TREES,
  GRASS_TUFTS,
  REEDS,
  SKY_BIRDS,
  TRAIL_COBBLES,
  UMBRELLA_TREES,
  WILDFLOWERS,
  type BoulderInstance,
  type FloraInstance,
  type TreeInstance,
} from "@/lib/props";

// Iteration-2 High-Detail Instanced World Scatter (`01-world.png`, design §4.4):
// - Clump trees: gnarly surface roots + leaning bark trunk + 3 forked boughs +
//   11-cluster layered multi-tone foliage crowns (deep interior AO → bright sunlit tips)
// - Valley Umbrella trees with buttress roots, 5 angled boughs & 3-tier canopy
// - 3D Cliff-Wall Rock Buttresses & Overhanging Ledges jutting out of sheer canyon walls
// - Weathered Stepping-Stone Cobble clusters along East & West cliff switchbacks
// - Multi-lobe Bushes/Ferns, Waterside Cattail Reeds, 2,200 Grass Tufts & 640 Wildflowers
// - Puffy 9-lobe Sky Clouds + 36 wheeling Canyon Seabirds!

const UP = new THREE.Vector3(0, 1, 0);
const scratch = {
  m: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  e: new THREE.Euler(),
  p: new THREE.Vector3(),
  s: new THREE.Vector3(),
};

const scatterMaterial = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.88,
  metalness: 0.01,
});

const trunkMaterial = createLowPolyMaterial({
  color: PALETTE.landmarks.trunk,
  roughness: 0.92,
  metalness: 0.01,
});

const cloudMaterial = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.95,
  metalness: 0,
  emissive: "#fff4e6",
  emissiveIntensity: 0.24,
});

// GPU wind-swaying low-poly PBR material for grass, wildflowers, bushes & reeds!
const uWindTime = { value: 0 };
const floraMaterial = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.01,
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
        float hMask = clamp(position.y, 0.0, 1.8);
        float breeze = sin(uWindTime * 2.15 + instPos.x * 0.23 + instPos.z * 0.19) * 0.13;
        float gust = cos(uWindTime * 3.5 - instPos.x * 0.11 + instPos.z * 0.27) * 0.05;
        transformed.x += (breeze + gust) * hMask;
        transformed.z += breeze * 0.45 * hMask;`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-flora-sway-v3";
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

// 1a) `low-poly-2.png` Sculpted Tree Trunk: leaning 6-sided tapered trunk +
//     2 clean angled branch stubs (`low-poly-2.png` signature silhouette!)
const clumpTrunkGeometry = mergedOrThrow([
  flatPrep(new THREE.CylinderGeometry(0.18, 0.34, 0.65, 6)).translate(0, 0.3, 0),
  flatPrep(new THREE.CylinderGeometry(0.12, 0.22, 2.05, 6))
    .rotateZ(0.11)
    .translate(-0.08, 1.32, 0),
  flatPrep(new THREE.CylinderGeometry(0.055, 0.11, 0.85, 5))
    .rotateZ(-0.68)
    .translate(0.24, 1.48, 0.04),
  flatPrep(new THREE.CylinderGeometry(0.05, 0.1, 0.95, 5))
    .rotateZ(0.58)
    .rotateY(-0.5)
    .translate(-0.32, 1.98, -0.06),
]);

// 1b) `low-poly-2.png` Geodesic Icosphere Tree Crown: 5 bold, round, cleanly
//     separated `IcosahedronGeometry(r, 1)` clusters so every single polygon
//     facet reads cleanly in warm sunlight & cool lavender shadow!
const clumpCrownGeometry = mergedOrThrow([
  paint(flatPrep(new THREE.IcosahedronGeometry(1.14, 1)), "#ffffff", 0.96)
    .scale(1.06, 0.98, 1.04)
    .translate(-0.42, 2.68, 0.14),
  paint(flatPrep(new THREE.IcosahedronGeometry(1.04, 1)), "#ffffff", 1.0)
    .scale(1.04, 0.96, 1.02)
    .translate(0.58, 2.62, -0.18),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.92, 1)), "#ffffff", 0.92)
    .scale(1.0, 0.94, 1.02)
    .translate(0.12, 2.48, 0.58),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.88, 1)), "#ffffff", 0.94)
    .scale(0.98, 0.92, 0.98)
    .translate(-0.14, 2.52, -0.58),
  paint(flatPrep(new THREE.IcosahedronGeometry(1.12, 1)), "#ffffff", 1.06)
    .scale(1.05, 1.0, 1.05)
    .translate(0.04, 3.48, -0.04),
]);

// 2) Tall Valley Oak Tree (`low-poly-2.png`): sculpted leaning 6-sided trunk,
//    forked boughs, and 6 bold round geodesic `IcosahedronGeometry(r, 1)`
//    foliage spheres (replaces flat horizontal disc layers!).
const umbrellaGeometry = mergedOrThrow([
  paint(
    flatPrep(new THREE.CylinderGeometry(0.26, 0.48, 0.85, 6)),
    PALETTE.landmarks.trunk,
    0.9,
  ).translate(0, 0.4, 0),
  paint(
    flatPrep(new THREE.CylinderGeometry(0.16, 0.28, 3.3, 6)),
    PALETTE.landmarks.trunk,
  )
    .rotateZ(0.08)
    .translate(-0.1, 2.15, 0),
  paint(
    flatPrep(new THREE.CylinderGeometry(0.08, 0.14, 1.45, 5)),
    PALETTE.landmarks.trunk,
  )
    .rotateZ(-0.62)
    .translate(0.38, 3.25, 0.1),
  paint(
    flatPrep(new THREE.CylinderGeometry(0.075, 0.13, 1.35, 5)),
    PALETTE.landmarks.trunk,
  )
    .rotateZ(0.58)
    .rotateY(0.7)
    .translate(-0.48, 3.35, -0.18),
  paint(
    flatPrep(new THREE.IcosahedronGeometry(1.42, 1)),
    PALETTE.landmarks.treeEmerald,
    0.95,
  ).translate(-0.62, 4.15, 0.18),
  paint(
    flatPrep(new THREE.IcosahedronGeometry(1.32, 1)),
    PALETTE.landmarks.treeEmerald,
    1.02,
  ).translate(0.78, 4.05, -0.22),
  paint(
    flatPrep(new THREE.IcosahedronGeometry(1.18, 1)),
    PALETTE.landmarks.umbrellaGreen,
    0.92,
  ).translate(0.18, 3.85, 0.88),
  paint(
    flatPrep(new THREE.IcosahedronGeometry(1.14, 1)),
    PALETTE.landmarks.umbrellaGreen,
    0.94,
  ).translate(-0.22, 3.92, -0.82),
  paint(
    flatPrep(new THREE.IcosahedronGeometry(1.38, 1)),
    "#6cc055",
    1.04,
  ).translate(0.05, 4.98, 0.04),
  paint(
    flatPrep(new THREE.IcosahedronGeometry(0.95, 1)),
    "#7cd05e",
    1.06,
  ).translate(-0.55, 4.88, -0.35),
]);

// 3) Multi-Shard Crag Boulder Cluster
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

// 4) Sculpted 3D Angular Mountain Crag Massif (`low-poly-3.png` interlocking
//    chiseled rock prisms with sheared flat-top ledges & crisp vertical faces):
const cliffOutcropGeometry = buildChiseledCragGeometry(1);

// 5) Trail Stepping-Stone Cobble Cluster (4 flat weathered flagstones)
const trailCobbleGeometry = mergedOrThrow([
  paint(flatPrep(new THREE.CylinderGeometry(0.46, 0.52, 0.12, 6)), "#ffffff", 1.0)
    .scale(1.15, 1, 0.88)
    .translate(-0.22, 0.04, 0),
  paint(flatPrep(new THREE.CylinderGeometry(0.36, 0.42, 0.11, 6)), "#ffffff", 0.92)
    .scale(0.95, 1, 1.1)
    .translate(0.34, 0.035, 0.18),
  paint(flatPrep(new THREE.CylinderGeometry(0.3, 0.35, 0.1, 5)), "#ffffff", 1.06)
    .translate(0.18, 0.03, -0.32),
  paint(flatPrep(new THREE.CylinderGeometry(0.22, 0.26, 0.09, 5)), "#ffffff", 0.88)
    .translate(-0.46, 0.025, 0.34),
]);

// 6) Puffy 9-Lobe Faceted Sky Cloud
const CLOUD_LOBES: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
  [0, 0.2, 0, 1.28, 0.8, 0.98],
  [-1.08, -0.03, 0.08, 1.0, 0.64, 0.84],
  [1.1, -0.02, -0.1, 1.04, 0.66, 0.86],
  [-0.5, 0.4, -0.18, 0.88, 0.7, 0.8],
  [0.54, 0.36, 0.16, 0.9, 0.68, 0.8],
  [0.04, 0.52, 0.06, 0.72, 0.62, 0.72],
  [-1.72, -0.16, -0.05, 0.7, 0.48, 0.66],
  [1.76, -0.15, 0.06, 0.68, 0.46, 0.65],
  [0.18, -0.12, 0.58, 0.76, 0.5, 0.68],
];
const cloudGeometry = mergedOrThrow(
  CLOUD_LOBES.map(([x, y, z, sx, sy, sz], idx) =>
    paint(
      flatPrep(new THREE.IcosahedronGeometry(1, 1)),
      PALETTE.landmarks.cloudWhite,
      idx >= 3 && idx <= 5 ? 1.04 : 0.98,
    )
      .scale(sx, sy, sz)
      .translate(x, y, z),
  ),
);

// 7) Clean 3-Blade Sculpted Low-Poly Grass Tuft (`low-poly-2.png` edge accent)
const grassGeometry = (() => {
  const blades: THREE.BufferGeometry[] = [];
  const specs: Array<[number, number, number, number, number]> = [
    [0, 0, 0.82, 0.05, 0],
    [0.16, 0.05, 0.66, 0.24, 1.9],
    [-0.15, 0.06, 0.62, 0.26, 4.1],
  ];
  for (const [bx, bz, h, lean, yaw] of specs) {
    const cone = flatPrep(new THREE.ConeGeometry(0.115, h, 3));
    cone.scale(1, 1, 0.42);
    cone.translate(0, h * 0.5, 0);
    cone.rotateX(lean);
    cone.rotateY(yaw);
    cone.translate(bx, 0, bz);
    blades.push(paint(cone, "#ffffff"));
  }
  return mergedOrThrow(blades);
})();

// 8) Multi-Blossom Wildflower Cluster (4 stems + leaves + 4 faceted blossoms)
const wildflowerGeometry = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const offsets: Array<[number, number, number]> = [
    [0, 0, 0.55],
    [0.16, 0.1, 0.45],
    [-0.15, 0.08, 0.49],
    [0.04, -0.15, 0.42],
  ];
  for (const [fx, fz, fh] of offsets) {
    parts.push(
      paint(
        flatPrep(new THREE.CylinderGeometry(0.015, 0.022, fh, 4)),
        "#4d9639",
      ).translate(fx, fh * 0.5, fz),
    );
    parts.push(
      paint(flatPrep(new THREE.OctahedronGeometry(0.095, 0)), "#ffffff")
        .scale(1.18, 0.62, 1.18)
        .translate(fx, fh + 0.03, fz),
    );
  }
  return mergedOrThrow(parts);
})();

// 9) Multi-Lobe Bush & Bracken Shrub (4 leafy polyhedral clusters + fern fronds)
const bushGeometry = mergedOrThrow([
  paint(flatPrep(new THREE.IcosahedronGeometry(0.68, 1)), "#ffffff", 0.92)
    .scale(1.18, 0.76, 1.12)
    .translate(0, 0.44, 0),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.52, 1)), "#ffffff", 1.03)
    .scale(1.05, 0.78, 1.0)
    .translate(0.42, 0.52, 0.18),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.48, 1)), "#ffffff", 0.97)
    .scale(1.0, 0.74, 1.04)
    .translate(-0.38, 0.46, -0.2),
  paint(flatPrep(new THREE.IcosahedronGeometry(0.44, 1)), "#ffffff", 1.08)
    .scale(0.95, 0.78, 0.95)
    .translate(-0.06, 0.78, 0.08),
]);

// 10) Waterside Cattail Reeds (5 tall swaying stalks + 2 velvety brown seed heads)
const reedGeometry = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const stalks: Array<[number, number, number, number, boolean]> = [
    [0, 0, 1.55, 0.04, true],
    [0.15, 0.08, 1.42, 0.12, true],
    [-0.14, 0.09, 1.28, -0.1, false],
    [0.08, -0.14, 1.35, 0.09, false],
    [-0.11, -0.11, 1.18, -0.14, false],
  ];
  for (const [rx, rz, rh, lean, hasHead] of stalks) {
    parts.push(
      paint(flatPrep(new THREE.CylinderGeometry(0.016, 0.028, rh, 4)), "#ffffff")
        .rotateZ(lean)
        .translate(rx, rh * 0.5, rz),
    );
    if (hasHead) {
      parts.push(
        paint(flatPrep(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 6)), "#5c3822")
          .rotateZ(lean)
          .translate(rx - Math.sin(lean) * rh * 0.38, rh * 0.82, rz),
      );
    }
  }
  return mergedOrThrow(parts);
})();

// 11) Stylized Canyon Gull / Seabird (sleek white fuselage + swept gull wings + dark wingtips)
const birdGeometry = mergedOrThrow([
  paint(flatPrep(new THREE.ConeGeometry(0.12, 0.85, 5)), "#f8fcff")
    .rotateX(Math.PI / 2)
    .scale(0.85, 0.7, 1.0),
  // Left & right gull-cambered wings
  paint(flatPrep(new THREE.BoxGeometry(0.92, 0.045, 0.28)), "#ffffff")
    .rotateZ(0.18)
    .rotateY(-0.14)
    .translate(-0.46, 0.08, -0.04),
  paint(flatPrep(new THREE.BoxGeometry(0.92, 0.045, 0.28)), "#ffffff")
    .rotateZ(-0.18)
    .rotateY(0.14)
    .translate(0.46, 0.08, -0.04),
  // Slate outer wingtips + fanned tail
  paint(flatPrep(new THREE.ConeGeometry(0.14, 0.46, 3)), "#455268")
    .rotateZ(Math.PI / 2 + 0.12)
    .scale(1, 0.25, 1)
    .translate(-1.05, 0.14, -0.12),
  paint(flatPrep(new THREE.ConeGeometry(0.14, 0.46, 3)), "#455268")
    .rotateZ(-Math.PI / 2 - 0.12)
    .scale(1, 0.25, 1)
    .translate(1.05, 0.14, -0.12),
  paint(flatPrep(new THREE.ConeGeometry(0.16, 0.34, 3)), "#eef6fc")
    .rotateX(-Math.PI / 2)
    .scale(1.1, 0.22, 1)
    .translate(0, 0.02, -0.52),
]);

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

function RockScatter({
  geometry,
  instances,
}: {
  geometry: THREE.BufferGeometry;
  instances: BoulderInstance[];
}) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    instances.forEach((b, i) => {
      scratch.p.set(b.x, b.y, b.z);
      scratch.q.setFromAxisAngle(UP, b.rotY);
      scratch.s.set(b.sx, b.sy, b.sz);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, b.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [instances]);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, scatterMaterial, instances.length]}
      castShadow
      receiveShadow
    />
  );
}

function StaticScatter({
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
      args={[geometry, scatterMaterial, instances.length]}
      receiveShadow
    />
  );
}

function FloraField({
  geometry,
  instances,
  cast = false,
}: {
  geometry: THREE.BufferGeometry;
  instances: FloraInstance[];
  cast?: boolean;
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
      castShadow={cast}
      receiveShadow
    />
  );
}

function SkyBirds() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tRef = useRef(0);

  useFrame((_, delta) => {
    const im = mesh.current;
    if (!im) return;
    tRef.current += Math.min(delta, 1 / 20);
    const t = tRef.current;

    for (let i = 0; i < SKY_BIRDS.length; i++) {
      const b = SKY_BIRDS[i];
      const ang = b.phase + t * b.speed;
      const x = b.cx + Math.cos(ang) * b.radius;
      const z = b.cz + Math.sin(ang) * b.radius;
      const y = b.cy + Math.sin(t * 1.4 + b.phase * 2.1) * b.bobAmp;

      // Tangent heading along the circle + inward bank roll + subtle wingbeat scale
      const dirSign = b.speed >= 0 ? 1 : -1;
      const yaw = Math.atan2(-Math.sin(ang) * dirSign, Math.cos(ang) * dirSign);
      const bank = -0.32 * dirSign;
      const flap = 1 + Math.sin(t * 6.5 + b.phase * 3.7) * 0.16;

      scratch.p.set(x, y, z);
      scratch.e.set(0, yaw, bank, "YXZ");
      scratch.q.setFromEuler(scratch.e);
      scratch.s.set(b.scale, b.scale * flap, b.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
    }
    im.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={mesh}
      args={[birdGeometry, scatterMaterial, SKY_BIRDS.length]}
      frustumCulled={false}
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
      args={[cloudGeometry, cloudMaterial, CLOUDS.length]}
    />
  );
}

const CLUMP_TRUNK_H = 2;
const CLUMP_TRUNK_R = 0.35;
const UMBRELLA_TRUNK_H = 4;
const UMBRELLA_TRUNK_R = 0.4;
const BOULDER_BOX = 0.85;

export function Props() {
  const worldIndex = useGameStore((s) => s.worldIndex);
  if (worldIndex !== 0) {
    return (
      <group>
        <Clouds />
        <SkyBirds />
      </group>
    );
  }
  return (
    <group>
      <ClumpTrees instances={CLUMP_TREES} />
      <UmbrellaTrees instances={UMBRELLA_TREES} />
      <RockScatter geometry={boulderGeometry} instances={BOULDERS} />
      <RockScatter geometry={cliffOutcropGeometry} instances={CLIFF_OUTCROPS} />
      <StaticScatter geometry={trailCobbleGeometry} instances={TRAIL_COBBLES} />
      <FloraField geometry={bushGeometry} instances={BUSHES} cast />
      <FloraField geometry={reedGeometry} instances={REEDS} />
      <FloraField geometry={grassGeometry} instances={GRASS_TUFTS} />
      <FloraField geometry={wildflowerGeometry} instances={WILDFLOWERS} />
      <Clouds />
      <SkyBirds />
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
