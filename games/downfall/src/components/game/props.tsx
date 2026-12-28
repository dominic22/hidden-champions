"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { CuboidCollider, CylinderCollider, RigidBody } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { buildChiseledCragGeometry } from "@/lib/chunks";
import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { playerTracking } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { resolveWorld } from "@/lib/worlds";
import { Butterflies } from "./butterflies";
import { Fireflies } from "./fireflies";
import { FishSplashes } from "./fish-splashes";
import {
  BOULDERS,
  BUSHES,
  CLIFF_OUTCROPS,
  CLOUDS,
  CLUMP_TREES,
  GRASS_TUFTS,
  mulberry32,
  PALM_TREES,
  REEDS,
  scatterOriginCarpetForWorld,
  scatterShoreFoamForWorld,
  scatterSkyBirdsForWorld,
  TRAIL_COBBLES,
  UMBRELLA_TREES,
  WILDFLOWERS,
  type BoulderInstance,
  type FloraInstance,
  type FoamInstance,
  type TreeInstance,
} from "@/lib/props";

// Iteration-2 High-Detail Instanced World Scatter (`01-world.png`, design §4.4):
// - Clump trees: gnarly surface roots + leaning bark trunk + 3 forked boughs +
//   11-cluster layered multi-tone foliage crowns (deep interior AO → bright sunlit tips)
// - Valley Umbrella trees with buttress roots, 5 angled boughs & 3-tier canopy
// - Sun-bleached leaning shore palms on the coast ring, Tinker Cove's harbor
//   shore & the interior waterline (`low-poly.png`'s beach silhouettes)
// - 3D Cliff-Wall Rock Buttresses & Overhanging Ledges jutting out of sheer canyon walls
// - Weathered Stepping-Stone Cobble clusters along East & West cliff switchbacks
// - Multi-lobe Bushes/Ferns, Waterside Cattail Reeds, 4,706 Grass Tufts & 1,225 Wildflowers
// - Puffy 9-lobe Sky Clouds + 36 wheeling Canyon Seabirds!

const UP = new THREE.Vector3(0, 1, 0);
const scratch = {
  m: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  e: new THREE.Euler(),
  p: new THREE.Vector3(),
  s: new THREE.Vector3(),
};

// PAINTED DAY §6 · every prop category is matte: no roughness or
// metalness overrides anywhere below — createLowPolyMaterial's
// paper defaults (roughness 1.0, metalness 0) carry.
const scatterMaterial = createLowPolyMaterial({
  vertexColors: true,
});

// Foam's own flat-shaded white: DoubleSide (the dive camera reads the
// rings from below the surface). Matte like every prop (§6) — the
// wet read comes from the per-world foam tint, not a glossier facet.
const foamMaterial = createLowPolyMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
});

const trunkMaterial = createLowPolyMaterial({
  color: PALETTE.landmarks.trunk,
});

// §6 · paper clouds, not glowing ones: the emissive whisper (0.24
// → 0.12) keeps the lobes from going flat against the sky without
// handing them to the bloom pass — at 0.24 every cloud read as a
// lamp.
const cloudMaterial = createLowPolyMaterial({
  vertexColors: true,
  emissive: "#fff4e6",
  emissiveIntensity: 0.12,
});

// GPU wind-swaying low-poly PBR material for grass, wildflowers, bushes & reeds!
// The shared wind clock: ticked once per frame in Clouds below, read
// by every wind-driven shader — the flora sway, the canopy tree
// sway (makeTreeSwayMaterial below) and the terrain's drifting
// cloud shade (components/game/chunks.tsx) — so the whole world
// answers one weather.
export const uWindTime = { value: 0 };

// The one gust field: the whole world's wind LOUDNESS as a single
// slow envelope on the shared wind clock — the same weather that
// sways the grass, only its strength. Every wind-read samples this
// (the glider sail's cloth flutter, the wingtip streamers, the
// flight streak needles, the surf wake's spray), so the air swells
// and eases on one rhythm instead of each effect idling on its own
// noise. A ~20 s swell under a ~7.6 s ripple over a calm floor:
// gentle hands most of the time, a gusty handful of seconds each
// half-minute. Shaders that need it inline the same two sines
// verbatim (the SUN_DIR cross-ref convention — keep the constants
// in step with this function).
export function gustAt(t: number): number {
  return THREE.MathUtils.clamp(
    0.58 + 0.26 * Math.sin(t * 0.31) + 0.16 * Math.sin(t * 0.83 + 2.1),
    0.16,
    1,
  );
}
const floraMaterial = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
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

// B1 · canopy tree sway: the flora material's GPU wind discipline
// above, retuned for tall trees. Crowns lean in a slow, ponderous
// weather rhythm (the grass flutters at 2.15 rad/s; a 4–6 m crown
// mass swings nearer 0.85) with each instance phased off its own
// position, so a grove reads as rolling wind, never a metronome.
// The crown gate is a per-geometry smoothstep so the TRUNKS stay
// rigid: the clump crowns are a crown-only mesh sitting above the
// separate rigid trunk-stub mesh, while the umbrella merges trunk +
// canopy into one mesh and only really flexes at the fork — an oak
// bending where its boughs leave the bole. Amplitude stays gentle
// either way: a big wobble on a 5 m mass reads rubbery, a
// hand-span lean reads alive. Both share the flora's uWindTime
// clock (ticked in Clouds below), so grass and crowns answer the
// same weather.
function makeTreeSwayMaterial(
  gateLo: number,
  gateHi: number,
  amp: number,
  key: string,
): THREE.MeshStandardMaterial {
  const mat = createLowPolyMaterial({
    vertexColors: true,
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
        float crownMask = smoothstep(${gateLo.toFixed(1)}, ${gateHi.toFixed(1)}, position.y);
        float lean = sin(uWindTime * 0.85 + instPos.x * 0.08 + instPos.z * 0.06) * ${amp.toFixed(2)};
        float settle = cos(uWindTime * 1.9 - instPos.x * 0.05 + instPos.z * 0.11) * ${(amp * 0.35).toFixed(2)};
        transformed.x += (lean + settle) * crownMask;
        transformed.z += lean * 0.45 * crownMask;`,
      );
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

// Clump crowns: crown-only geometry whose mass starts ~1.7 m up, so
// the gate barely bites — the whole crown leans together above the
// rigid trunk-stub mesh.
const clumpSwayMaterial = makeTreeSwayMaterial(
  1.7,
  2.5,
  0.16,
  "windcrag-clump-sway-v1",
);
// Umbrella oaks: trunk + canopy merged, so the gate holds the bole
// rigid to ~3.1 m and lets the canopy mass above the fork lean —
// gentler amplitude for the bigger crown.
const umbrellaSwayMaterial = makeTreeSwayMaterial(
  3.1,
  3.9,
  0.12,
  "windcrag-umbrella-sway-v1",
);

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
  // §6 · the umbrella's sunlit tips join the landmark green family
  // (trees.canopy — the old vivid hexes broke the paper read); the
  // brighter jitter gains keep the tip highlight.
  paint(
    flatPrep(new THREE.IcosahedronGeometry(1.38, 1)),
    PALETTE.landmarks.treeEmerald,
    1.04,
  ).translate(0.05, 4.98, 0.04),
  paint(
    flatPrep(new THREE.IcosahedronGeometry(0.95, 1)),
    PALETTE.landmarks.umbrellaGreen,
    1.06,
  ).translate(-0.55, 4.88, -0.35),
]);

// 2b) `low-poly.png` Shore Palm: a leaning weathered-tan segmented
//     trunk (the reference's beaches read tan, not bark brown) with a
//     coconut cluster tucked under an 8-frond arched crown. Split like
//     the clump trees — a rigid trunk mesh + a crown mesh that sways —
//     so the per-instance emerald tint only ever touches the fronds.
const palmTrunkGeometry = mergedOrThrow([
  flatPrep(new THREE.CylinderGeometry(0.26, 0.34, 1.7, 6)).translate(0, 0.82, 0),
  flatPrep(new THREE.CylinderGeometry(0.21, 0.26, 1.7, 6))
    .rotateZ(0.07)
    .translate(0.1, 2.5, 0),
  flatPrep(new THREE.CylinderGeometry(0.17, 0.21, 1.7, 6))
    .rotateZ(0.15)
    .translate(0.31, 4.1, 0),
  flatPrep(new THREE.CylinderGeometry(0.14, 0.17, 1.3, 6))
    .rotateZ(0.24)
    .translate(0.58, 5.5, 0),
  // Coconut cluster under the crown's heart.
  flatPrep(new THREE.IcosahedronGeometry(0.15, 0)).translate(0.52, 5.82, 0.14),
  flatPrep(new THREE.IcosahedronGeometry(0.13, 0)).translate(0.9, 5.78, -0.12),
  flatPrep(new THREE.IcosahedronGeometry(0.12, 0)).translate(0.68, 5.72, -0.26),
]);
// The crown: a small core plus eight two-piece arched fronds — a
// rising inner blade and a drooping outer blade per frond — fanned on
// the cardinal-and-diagonal bearings. Painted white so the per-instance
// color (emerald → sun-bleached ochre, from the scatter) carries.
const palmCrownParts: THREE.BufferGeometry[] = [
  paint(flatPrep(new THREE.IcosahedronGeometry(0.32, 0)), "#ffffff", 0.98).translate(
    0.72,
    6.12,
    0,
  ),
];
for (let k = 0; k < 8; k++) {
  const yaw = (k / 8) * Math.PI * 2;
  palmCrownParts.push(
    // Inner blade: rises gently off the crown's heart. Painted like
    // the core — every crown part must carry the color attribute or
    // the merge below throws.
    paint(flatPrep(new THREE.BoxGeometry(1.5, 0.07, 0.44)), "#ffffff", 1.0)
      .translate(0.78, 0.05, 0)
      .rotateZ(0.15)
      .rotateY(yaw)
      .translate(0.72, 6.12, 0),
    // Outer blade: pivots at the inner blade's tip and droops — the
    // reference's arched palm silhouette — a touch darker so the arch
    // reads in two tones under the instance tint.
    paint(flatPrep(new THREE.BoxGeometry(1.6, 0.06, 0.4)), "#ffffff", 0.92)
      .translate(0.8, 0, 0)
      .rotateZ(-0.52)
      .translate(1.53, 0.28, 0)
      .rotateY(yaw)
      .translate(0.72, 6.12, 0),
  );
}
const palmCrownGeometry = mergedOrThrow(palmCrownParts);
// Palm crowns answer the breeze harder than the oaks (amp 0.3 vs the
// clump's 0.16) — a whipping crown is the palm's read — while the
// trunk mesh below stays rigid like the clump's trunk stub.
const palmCrownSwayMaterial = makeTreeSwayMaterial(
  4.7,
  6.1,
  0.3,
  "windcrag-palm-crown-sway-v1",
);
const palmTrunkMaterial = createLowPolyMaterial({
  color: PALETTE.landmarks.boulderSand,
});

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
      // §6 · stems read the canopy family (paper greens); the white
      // blossom keeps carrying the per-instance accent tint.
      paint(
        flatPrep(new THREE.CylinderGeometry(0.015, 0.022, fh, 4)),
        PALETTE.landmarks.treeEmerald,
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
        // §6 · the seed head reads the bark family — the shared
        // trunk tone (all wood reads one tone).
        paint(
          flatPrep(new THREE.CylinderGeometry(0.045, 0.045, 0.28, 6)),
          PALETTE.landmarks.trunk,
        )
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

// 12) Waterline Foam Scallop Arc (`low-poly.png`): a flat faceted
// band whose convex face points +X (the outward ray that found the
// waterline — FoamScatter yaws it to the walk bearing), riding a few
// centimetres around SEA_LEVEL so the swell laps over some arcs.
const foamGeometry = paint(
  flatPrep(new THREE.RingGeometry(0.72, 1.22, 7, 1, -0.66, 1.32)).rotateX(
    -Math.PI / 2,
  ),
  "#ffffff",
);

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
        args={[clumpCrownGeometry, clumpSwayMaterial, instances.length]}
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
      args={[umbrellaGeometry, umbrellaSwayMaterial, instances.length]}
      castShadow
      receiveShadow
    />
  );
}

function PalmTrees({ instances }: { instances: TreeInstance[] }) {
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
        args={[palmTrunkGeometry, palmTrunkMaterial, instances.length]}
        castShadow
        receiveShadow
      />
      <instancedMesh
        ref={crowns}
        args={[palmCrownGeometry, palmCrownSwayMaterial, instances.length]}
        castShadow
        receiveShadow
      />
    </>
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

/** Beat B · static waterline foam scallops — StaticScatter's shape
 *  plus the ±4° wave-lap pitch (FloraInstance has no pitch, and foam
 *  must never sway). One instanced draw, no colliders. */
function FoamScatter({ instances }: { instances: FoamInstance[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    instances.forEach((f, i) => {
      scratch.p.set(f.x, f.y, f.z);
      scratch.e.set(f.pitch, f.rotY, 0, "YXZ");
      scratch.q.setFromEuler(scratch.e);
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
      args={[foamGeometry, foamMaterial, instances.length]}
      receiveShadow
    />
  );
}

/** Beat B · the per-world waterline foam (`low-poly.png`'s white
 *  ring at every waterline): one seeded walk per world, fixed at
 *  mount — Props keys this by worldIndex in BOTH branches. */
function ShoreFoam({ world }: { world: number }) {
  const foam = useMemo(() => scatterShoreFoamForWorld(world), [world]);
  if (foam.length === 0) return null;
  return <FoamScatter instances={foam} />;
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
      frustumCulled={false}
    />
  );
}

function SkyBirds({ world }: { world: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tRef = useRef(0);
  // B2 · per-world flocks: the authored Windcrag layout for world 0,
  // seeded origin-island flocks for every streamed world. Fixed at
  // mount — the mesh count and every circling parameter — so Props
  // keys this component by worldIndex and a world swap remounts it.
  const birds = useMemo(() => scatterSkyBirdsForWorld(world), [world]);
  // PAINTED DAY §6 · the flock reads the hour's sky: the world's own
  // cliffHigh leaned 30% toward white — Firstlight's pale dawn
  // gulls, Honeylight's honey light, Vesper's mauve wheel — per
  // world (was the baked world-0 hex; the scatter still owns every
  // position and count, only the tint answers the world).
  const tint = useMemo(
    () =>
      new THREE.Color(resolveWorld(world).palette.terrain.cliffHigh).lerp(
        new THREE.Color("#ffffff"),
        0.3,
      ),
    [world],
  );

  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im || !tint) return;
    for (let i = 0; i < birds.length; i++) im.setColorAt(i, tint);
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [birds, tint]);

  useFrame((_, delta) => {
    const im = mesh.current;
    // Pause freezes the wheel mid-turn (the menu-open rule every
    // cosmetic frame follows).
    if (!im || useGameStore.getState().menuOpen) return;
    tRef.current += Math.min(delta, 1 / 20);
    const t = tRef.current;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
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
      args={[birdGeometry, scatterMaterial, birds.length]}
      frustumCulled={false}
    />
  );
}

// B2 · varied cloud drift: the shipped sky marched every cloud
// along −x at one uniform 0.45 m/s — a conveyor, not weather. Each
// cloud now rides the same prevailing wind at its own seeded pace
// and heading (laggards, runners, slight diagonals), so the decks
// read as a living sky. The velocity table is deterministic per
// instance (a fresh mulberry32 stream keyed by the authored CLOUDS
// order — the 2029 placement stream is untouched) and built once
// at module scope, so the per-frame loop stays allocation-free.
const CLOUD_WIND = {
  /** Prevailing wind speed (m/s) — the shipped average. */
  speed: 0.45,
  /** Per-cloud speed spread (m/s, ±). */
  speedJitter: 0.28,
  /** Per-cloud heading jitter (rad, ±) around the prevailing −x
   *  wind — diagonals, never a chaotic free-for-all. */
  headingJitter: 0.45,
  /** Wrap bound (m): the sky's half-width. A cloud leaving any
   *  side re-enters on the opposite one, whatever its heading. */
  wrap: 780,
  /** Strata band bounds (m) — lib/props.ts scatterClouds' authored
   *  deck heights (layerHeights) ± their jitter. The drift pace and
   *  heading calm key to the band, so the ringed decks shear past
   *  each other: a sky of layered strata, not one conveyor. */
  strataLow: 125,
  strataHigh: 2995,
  /** Drift factor at the lowest deck (near, brisk) and the highest
   *  (far, lingering) — the painted-sky read: far planes stay
   *  calm, near ones hurry. */
  paceLow: 1.35,
  paceHigh: 0.65,
  /** Heading-jitter fraction kept at the highest band — the far
   *  strata marches steady while the near one wanders. */
  farHeadingCalm: 0.6,
} as const;

const cloudDrift = (() => {
  const rand = mulberry32(2036);
  return CLOUDS.map((c) => {
    // Look-pass item 14 · strata parallax: the drift keys to the
    // deck's altitude band — low near decks hurry, high far decks
    // linger and hold their heading steadier — so the decks read as
    // layered planes sliding past each other. The velocity stream
    // itself is untouched (the same two draws per cloud, in the
    // same order — only the band scaling rides on top), keeping
    // the shipped placements and paces recognizable.
    const band = THREE.MathUtils.clamp(
      (c.y - CLOUD_WIND.strataLow) /
        (CLOUD_WIND.strataHigh - CLOUD_WIND.strataLow),
      0,
      1,
    );
    const speed =
      (CLOUD_WIND.speed + (rand() * 2 - 1) * CLOUD_WIND.speedJitter) *
      THREE.MathUtils.lerp(CLOUD_WIND.paceLow, CLOUD_WIND.paceHigh, band);
    const heading =
      Math.PI +
      (rand() * 2 - 1) *
        CLOUD_WIND.headingJitter *
        THREE.MathUtils.lerp(1, CLOUD_WIND.farHeadingCalm, band);
    return {
      vx: Math.cos(heading) * speed,
      vz: Math.sin(heading) * speed,
    };
  });
})();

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
    // Pause freezes the sky mid-drift (the menu-open rule every
    // cosmetic frame follows; the wind clock tick above it keeps
    // its existing ungated behavior).
    if (!im || useGameStore.getState().menuOpen) return;
    positions.current.forEach((c, i) => {
      const v = cloudDrift[i];
      c.x += v.vx * dt;
      c.z += v.vz * dt;
      if (c.x < -CLOUD_WIND.wrap) c.x = CLOUD_WIND.wrap;
      if (c.z < -CLOUD_WIND.wrap) c.z = CLOUD_WIND.wrap;
      else if (c.z > CLOUD_WIND.wrap) c.z = -CLOUD_WIND.wrap;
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
      frustumCulled={false}
    />
  );
}

const CLUMP_TRUNK_H = 2;
const CLUMP_TRUNK_R = 0.35;
const UMBRELLA_TRUNK_H = 4;
const UMBRELLA_TRUNK_R = 0.4;
// The palm's collider is its rigid trunk: tall enough that a gliding
// player can't cut through the crown, thin like a real palm's pole.
const PALM_TRUNK_H = 5.5;
const PALM_TRUNK_R = 0.3;
const BOULDER_BOX = 0.85;

/** A3 · the streamed origin island's ground carpet (worlds 1–4): grass
 *  tufts + wildflower clusters over the landing island's shelf band —
 *  the near-field partner of the tier-2 far-field scatter. Keyed per
 *  world by the caller: the seeded scatter is fixed at mount. */
function OriginCarpet({ world }: { world: number }) {
  const carpet = useMemo(() => scatterOriginCarpetForWorld(world), [world]);
  return (
    <>
      {carpet.grass.length > 0 && (
        <FloraField geometry={grassGeometry} instances={carpet.grass} />
      )}
      {carpet.flowers.length > 0 && (
        <FloraField geometry={wildflowerGeometry} instances={carpet.flowers} />
      )}
    </>
  );
}

export function Props() {
  const worldIndex = useGameStore((s) => s.worldIndex);
  const groundFloraRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groundFloraRef.current) return;
    // Sub-meter ground flora (Mainland's y < 180 m carpet AND the
    // streamed islands' shelf band) is sub-pixel above 650 m — toggling
    // visibility on the group skips 3,500+ wind-shader instances!
    groundFloraRef.current.visible = playerTracking.pos.y < 650;
  });

  if (worldIndex !== 0) {
    return (
      <group>
        <Clouds />
        {/* B2 · ambient life: shore fish on every streamed world, and
            fireflies on the two dusk worlds (null elsewhere). Both
            keyed per world — their seeded data is fixed at mount. The
            keys are per-component prefixed: React's duplicate-key
            check compares key strings across ALL siblings (not per
            type), so the four same-keyed siblings here warned and
            could drop children on a world swap. */}
        <FishSplashes key={`fish-${worldIndex}`} world={worldIndex} />
        <Fireflies key={`fire-${worldIndex}`} world={worldIndex} />
        {/* B2 · keyed per world: the flock data is fixed at mount, so
            a world swap remounts this with the new world's seeded
            origin-island birds (world 0's authored layout returns
            below, in the big island group). */}
        <SkyBirds key={`birds-${worldIndex}`} world={worldIndex} />
        {/* A3 · the landing island's carpet rides the same 650 m
            visibility gate as the Mainland's ground flora. */}
        <group ref={groundFloraRef}>
          <OriginCarpet key={`carpet-${worldIndex}`} world={worldIndex} />
        </group>
        {/* Beat B · the landing island's + lattice islands' waterline
            foam rings (`low-poly.png`). */}
        <ShoreFoam key={`foam-${worldIndex}`} world={worldIndex} />
      </group>
    );
  }
  return (
    <group>
      <ClumpTrees instances={CLUMP_TREES} />
      <UmbrellaTrees instances={UMBRELLA_TREES} />
      <PalmTrees instances={PALM_TREES} />
      <RockScatter geometry={boulderGeometry} instances={BOULDERS} />
      <RockScatter geometry={cliffOutcropGeometry} instances={CLIFF_OUTCROPS} />
      <group ref={groundFloraRef}>
        <StaticScatter geometry={trailCobbleGeometry} instances={TRAIL_COBBLES} />
        <FloraField geometry={bushGeometry} instances={BUSHES} cast />
        <FloraField geometry={reedGeometry} instances={REEDS} />
        <FloraField geometry={grassGeometry} instances={GRASS_TUFTS} />
        <FloraField geometry={wildflowerGeometry} instances={WILDFLOWERS} />
      </group>
      {/* Beat B · the Mainland's + visible lattice islands' waterline
          foam rings — coast, cove, canyon riverbanks (`low-poly.png`). */}
      <ShoreFoam key={worldIndex} world={worldIndex} />
      <Clouds />
      <SkyBirds world={0} />
      {/* B2 · the home island's ambient life: butterflies over the
          meadow tufts and fish in the cove shallows (this branch is
          world-0-only, so no per-world key is needed here). */}
      <Butterflies />
      <FishSplashes world={0} />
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
        {PALM_TREES.map((t, i) => (
          <CylinderCollider
            key={`p${i}`}
            args={[PALM_TRUNK_H / 2, t.scale * PALM_TRUNK_R]}
            position={[t.x, t.y + PALM_TRUNK_H / 2, t.z]}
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
