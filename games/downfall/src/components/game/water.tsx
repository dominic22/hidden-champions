"use client";

import { useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { terrainHeight } from "@/lib/terrain";
import { resolveWorld, type ResolvedWorld } from "@/lib/worlds";

// Two-tier stylized cel-shaded water (§2.1 / §4.1):
// 1) A 900 × 900 m inner faceted mesh (300 × 300 cells) storing smooth
//    per-vertex `aDepth = SEA_LEVEL - terrainHeight(x, z)` so the fragment
//    shader resolves razor-sharp, organic, animated double-band shoreline
//    surf (zero blocky triangle stair-steps!), cellular turquoise lagoon
//    caustics, and sunlit wave-crest sparkles.
// 2) A stitched outer horizon skirt (±450 m → ±2800 m) with subtle ocean
//    swell glints that melts cleanly into the horizon fog.

export const SEA_LEVEL = 2.4;
const INNER_HALF = 450;
const INNER_SIZE = INNER_HALF * 2;
const INNER_SEGMENTS = 300;
const OUTER_HALF = 2800;
const OUTER_RINGS = 30;
const OUTER_SPOKES = 96;

const FOAM_HEX = "#f2fcff";
const uTime = { value: 0 };
const uFoamColor = { value: new THREE.Color(FOAM_HEX) };

const innerWaterMaterial = (() => {
  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uFoam = uFoamColor;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute float aDepth;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying float vDepth;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vec3 wp = position;
        float edgeMask = 1.0 - smoothstep(${(INNER_HALF - 28).toFixed(1)}, ${INNER_HALF.toFixed(1)}, max(abs(wp.x), abs(wp.z)));
        float waveA = sin(wp.x * 0.14 + uTime * 1.65) * cos(wp.z * 0.12 - uTime * 1.3) * 0.085;
        float waveB = sin(wp.x * 0.31 - wp.z * 0.27 + uTime * 2.35) * 0.038;
        transformed.y += (waveA + waveB) * edgeMask;
        vWorldPos = wp;
        vDepth = aDepth;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        uniform vec3 uFoam;
        varying vec3 vWorldPos;
        varying float vDepth;

        // 2D rotated 3-axis cellular wave interference (Wind Waker / BotW style
        // organic water foam network — zero parallel 1D stripe artifacts!).
        float causticNet(vec2 p, float t) {
          vec2 p1 = p * 0.24 + vec2(t * 0.18, -t * 0.14);
          vec2 p2 = vec2(p.x * 0.866 - p.y * 0.5, p.x * 0.5 + p.y * 0.866) * 0.27 + vec2(-t * 0.15, t * 0.19);
          vec2 p3 = vec2(p.x * 0.5 + p.y * 0.866, -p.x * 0.866 + p.y * 0.5) * 0.23 + vec2(t * 0.12, t * 0.16);
          float v = (sin(p1.x) * cos(p1.y) + sin(p2.x) * cos(p2.y) + sin(p3.x) * cos(p3.y)) / 3.0;
          return v;
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `float distFade = 1.0 - smoothstep(220.0, 445.0, length(vWorldPos.xz));
        float cellA = causticNet(vWorldPos.xz, uTime);
        float cellB = causticNet(vWorldPos.xz * 1.9 + 7.3, -uTime * 1.25);

        // Sub-pixel cel-shaded double shoreline surf rings where water meets land!
        float shoreWarp = cellA * 0.16 + cellB * 0.08;
        float d = vDepth + shoreWarp;
        float lipFoam = (1.0 - smoothstep(0.06, 0.34, d)) * step(-0.35, vDepth);
        float wavePhase = fract(uTime * 0.26 + cellA * 0.22);
        float ringCenter = 0.42 + wavePhase * 0.88;
        float ringFoam = (1.0 - smoothstep(0.0, 0.11, abs(d - ringCenter))) * (1.0 - wavePhase) * step(0.05, d) * (1.0 - smoothstep(0.9, 1.55, d));

        // Stylized cellular lagoon caustics & sunlit wave sparkles
        float shallowMask = (1.0 - smoothstep(0.4, 5.2, vDepth)) * step(0.0, vDepth);
        float causticWeb = smoothstep(0.42, 0.58, abs(cellA + cellB * 0.55)) * shallowMask * distFade * 0.22;
        float sparkle = smoothstep(0.68, 0.78, cellA * 0.65 + cellB * 0.5) * distFade * 0.16;

        float totalFoam = clamp(lipFoam * 0.95 + ringFoam * 0.78, 0.0, 1.0) * distFade;
        outgoingLight += vec3(causticWeb * 0.75, causticWeb * 0.96, causticWeb) + vec3(sparkle);
        outgoingLight = mix(outgoingLight, uFoam, totalFoam);
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-inner-water-v4";
  return mat;
})();

const outerWaterMaterial = (() => {
  const mat = new THREE.MeshToonMaterial({
    color: PALETTE.waterDeep,
    gradientMap,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vOuterPos;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vOuterPos = position;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec3 vOuterPos;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `float farFade = 1.0 - smoothstep(480.0, 1650.0, length(vOuterPos.xz));
        float swell = sin(vOuterPos.x * 0.055 + uTime * 0.9) * cos(vOuterPos.z * 0.048 - uTime * 0.75);
        float crest = smoothstep(0.76, 0.94, swell) * farFade * 0.09;
        outgoingLight += vec3(crest * 0.8, crest * 0.95, crest);
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => "windcrag-outer-water-v4";
  return mat;
})();

function buildInnerWater(world: ResolvedWorld): THREE.BufferGeometry {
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

  // Sample exact depth per grid vertex BEFORE toNonIndexed() so `aDepth`
  // interpolates smoothly across every triangle for razor-sharp surf lines!
  const pos = geo.attributes.position;
  const vertDepth = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const edgeFade =
      1 -
      Math.max(
        0,
        (Math.max(Math.abs(x), Math.abs(z)) - (INNER_HALF - 24)) / 24,
      );
    const ripple =
      (Math.sin(x * 0.11) * Math.sin(z * 0.095) * 0.11 +
        Math.sin(x * 0.045 + z * 0.038) * 0.06) *
      edgeFade;
    pos.setY(i, ripple);
    vertDepth[i] = SEA_LEVEL - terrainHeight(x, z);
  }
  geo.setAttribute("aDepth", new THREE.BufferAttribute(vertDepth, 1));

  // Non-indexed so sunlit wave facets still catch crisp low-poly normals,
  // while `aDepth` preserves smooth continuous shoreline interpolation!
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();

  const fPos = flat.attributes.position;
  const fDepth = flat.attributes.aDepth;
  const colors = new Float32Array(fPos.count * 3);
  const tint = new THREE.Color();

  for (let v = 0; v < fPos.count; v += 3) {
    const cx = (fPos.getX(v) + fPos.getX(v + 1) + fPos.getX(v + 2)) / 3;
    const cz = (fPos.getZ(v) + fPos.getZ(v + 1) + fPos.getZ(v + 2)) / 3;
    const depth =
      (fDepth.getX(v) + fDepth.getX(v + 1) + fDepth.getX(v + 2)) / 3;

    if (depth <= 1.35) {
      const u = Math.max(0, Math.min(1, depth / 1.35));
      tint.lerpColors(SHALLOW, MID, u * 0.65);
    } else if (depth <= 3.2) {
      const u = (depth - 1.35) / (3.2 - 1.35);
      tint.lerpColors(SHALLOW, MID, 0.65 + u * 0.35);
    } else {
      const u = Math.min(1, (depth - 3.2) / 3.4);
      tint.lerpColors(MID, DEEP, u);
    }

    const shimmer = 1 + Math.sin(cx * 0.37 + cz * 0.29) * 0.026;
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

  const squarePoint = (theta: number, half: number): [number, number] => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const scale = half / Math.max(Math.abs(c), Math.abs(s));
    return [c * scale, s * scale];
  };

  for (let r = 0; r <= OUTER_RINGS; r++) {
    const u = r / OUTER_RINGS;
    const half = INNER_HALF + (OUTER_HALF - INNER_HALF) * (u * u);
    for (let s = 0; s <= OUTER_SPOKES; s++) {
      const theta = (s / OUTER_SPOKES) * Math.PI * 2;
      const [x, z] = squarePoint(theta, half);
      const y =
        r === 0 ? 0 : Math.sin(x * 0.03) * Math.sin(z * 0.027) * 0.22;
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
