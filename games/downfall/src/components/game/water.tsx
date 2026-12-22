"use client";

import { useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { terrainHeight } from "@/lib/terrain";
import { resolveWorld, type ResolvedWorld } from "@/lib/worlds";

// Enriched two-tier water of Windcrag (§2.1 / §4.1):
// 1) A fine 2.5 m-cell inner faceted mesh (720 × 720 m) across the canyon
//    river, waterfall basins, and Sailor's Tinker Cove — resolving crisp
//    white shoreline foam, luminous turquoise shallows, deep river channels,
//    and animated low-poly wave glints on the GPU (`uTime`).
// 2) A stitched outer horizon skirt (from ±360 m out to ±2800 m) with a
//    cutout hole for the inner square so there is zero overlap/z-fighting
//    and the distant sea melts cleanly into the 2100 m horizon fog.

export const SEA_LEVEL = 2.4;
const INNER_HALF = 360;
const INNER_SIZE = INNER_HALF * 2;
const INNER_SEGMENTS = 288; // 2.5 m cells — ~28 cells across the canyon river!
const OUTER_HALF = 2800;
const OUTER_RINGS = 28;
const OUTER_SPOKES = 96;

/** Universal foam white — the only non-per-world water tone. */
const FOAM = new THREE.Color("#eefbff");

const uTime = { value: 0 };

const innerWaterMaterial = (() => {
  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vFoamHint;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 wp = position;
        float waveA = sin(wp.x * 0.16 + uTime * 1.7) * cos(wp.z * 0.13 - uTime * 1.35) * 0.075;
        float waveB = sin(wp.x * 0.34 - wp.z * 0.28 + uTime * 2.4) * 0.035;
        transformed.y += waveA + waveB;
        vWorldPos = wp;
        vFoamHint = waveA + waveB;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vFoamHint;`,
      )
      .replace(
        "#include <dithering_fragment>",
        `// Animated sunlit water-glint & subtle ripple bands in the canyon/cove
        float ripple = sin(vWorldPos.x * 0.55 + sin(vWorldPos.z * 0.22 + uTime * 1.4) * 2.2 - uTime * 2.1);
        float glint = smoothstep(0.92, 0.99, ripple) * 0.14;
        gl_FragColor.rgb += vec3(glint * 0.85, glint * 0.96, glint);
        #include <dithering_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-inner-water-v2";
  return mat;
})();

const outerWaterMaterial = new THREE.MeshToonMaterial({
  color: PALETTE.waterDeep,
  gradientMap,
});

function buildInnerWater(world: ResolvedWorld): THREE.BufferGeometry {
  // Per-world depth colors (plan Task 5): every world's sea tints
  // with its own palette — jade cenotes, oasis turquoise, crystal
  // lagoons, bioluminescent rivers.
  const DEEP = new THREE.Color(world.palette.water.deep);
  const MID = new THREE.Color(world.palette.water.mid);
  const SHALLOW = new THREE.Color(world.palette.water.shallow);
  const geo = new THREE.PlaneGeometry(
    INNER_SIZE,
    INNER_SIZE,
    INNER_SEGMENTS,
    INNER_SEGMENTS,
  );
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    // Pin outer perimeter to y = 0 so it meets the horizon skirt seamlessly.
    const edgeFade =
      1 -
      Math.max(
        0,
        (Math.max(Math.abs(x), Math.abs(z)) - (INNER_HALF - 20)) / 20,
      );
    const ripple =
      (Math.sin(x * 0.11) * Math.sin(z * 0.095) * 0.11 +
        Math.sin(x * 0.045 + z * 0.038) * 0.06) *
      edgeFade;
    pos.setY(i, ripple);
  }

  // Non-indexed so sunlit wave facets sparkle as crisp low-poly triangles!
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();

  const fPos = flat.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const tint = new THREE.Color();

  for (let v = 0; v < fPos.count; v += 3) {
    const cx = (fPos.getX(v) + fPos.getX(v + 1) + fPos.getX(v + 2)) / 3;
    const cz = (fPos.getZ(v) + fPos.getZ(v + 1) + fPos.getZ(v + 2)) / 3;
    const ground = terrainHeight(cx, cz);
    const depth = SEA_LEVEL - ground; // positive where flooded

    if (depth <= 0.58) {
      // Crisp white shoreline & riverbank foam collar!
      const foamMix = Math.min(1, Math.max(0, (0.58 - depth) / 0.45));
      tint.lerpColors(SHALLOW, FOAM, 0.45 + 0.55 * foamMix);
    } else if (depth <= 1.55) {
      const u = (depth - 0.58) / (1.55 - 0.58);
      tint.lerpColors(SHALLOW, MID, u);
    } else {
      const u = Math.min(1, (depth - 1.55) / 3.2);
      tint.lerpColors(MID, DEEP, u);
    }

    // Slight per-triangle facet shimmer so adjacent water facets separate.
    const shimmer =
      1 + Math.sin(cx * 0.37 + cz * 0.29) * 0.028;
    const r = tint.r * shimmer;
    const g = tint.g * shimmer;
    const b = tint.b * shimmer;
    for (let k = 0; k < 3; k++) {
      colors[(v + k) * 3] = r;
      colors[(v + k) * 3 + 1] = g;
      colors[(v + k) * 3 + 2] = b;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** Square-hole outer sea skirt from ±INNER_HALF to ±OUTER_HALF. */
function buildOuterSkirt(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];

  // Perimeter ray projected onto a square of half-size `half` at angle θ.
  const squarePoint = (theta: number, half: number): [number, number] => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const scale = half / Math.max(Math.abs(c), Math.abs(s));
    return [c * scale, s * scale];
  };

  for (let r = 0; r <= OUTER_RINGS; r++) {
    const u = r / OUTER_RINGS;
    // Quadratic spacing concentrates detail near the island and stretches near fog.
    const half = INNER_HALF + (OUTER_HALF - INNER_HALF) * (u * u);
    for (let s = 0; s <= OUTER_SPOKES; s++) {
      const theta = (s / OUTER_SPOKES) * Math.PI * 2;
      const [x, z] = squarePoint(theta, half);
      const y =
        r === 0
          ? 0
          : Math.sin(x * 0.03) * Math.sin(z * 0.027) * 0.22;
      positions.push(x, y, z);
    }
  }

  const stride = OUTER_SPOKES + 1;
  for (let r = 0; r < OUTER_RINGS; r++) {
    for (let s = 0; s < OUTER_SPOKES; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function Water() {
  // The active world's sea (plan Task 5): the inner mesh bakes its
  // depth banding against the live terrain (commitWorldJump has
  // already switched the terrain math by the time this re-renders),
  // and the outer skirt re-tints with the world's deep water.
  const worldIndex = useGameStore((s) => s.worldIndex);
  const world = resolveWorld(worldIndex);
  const innerGeo = useMemo(() => buildInnerWater(world), [world]);
  const outerGeo = useMemo(() => buildOuterSkirt(), []);

  useLayoutEffect(() => {
    outerWaterMaterial.color.set(world.palette.water.deep);
  }, [world]);

  useFrame((_, delta) => {
    uTime.value += Math.min(delta, 1 / 20);
  });

  return (
    <group position={[0, SEA_LEVEL, 0]}>
      <mesh
        geometry={innerGeo}
        material={innerWaterMaterial}
        receiveShadow
      />
      <mesh
        geometry={outerGeo}
        material={outerWaterMaterial}
        receiveShadow
      />
    </group>
  );
}
