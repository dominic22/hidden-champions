"use client";

import { useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { SEA_LEVEL, terrainHeight } from "@/lib/terrain";
import { resolveWorld, RING, type ResolvedWorld } from "@/lib/worlds";

// True Low-Poly Crystalline Faceted Water (`low-poly-2.png`):
// - Zero noisy fragment-shader caustics; every water polygon is a crisp,
//   irregular flat-shaded triangle (`flatShading: true`) catching warm
//   sunlight & sky sheen cleanly.
// - Crisp geometric white foam facets hug shallow shorelines & riverbanks,
//   with scattered white low-poly wave-crest triangles (`low-poly-2.png`).
// - Outer 110 m of the inner grid blends 100% identically in color, y=0,
//   and roughness/metalness into the outer horizon skirt -> zero seam!

const INNER_HALF = 620;
const INNER_SIZE = INNER_HALF * 2;
const INNER_SEGMENTS = 168;
const OUTER_HALF = 6800;
const OUTER_RINGS = 28;
const OUTER_SPOKES = 96;

const FOAM_COLOR = new THREE.Color("#f4fcff");
const CREST_COLOR = new THREE.Color("#dff8fb");
const uWaterTime = { value: 0 };

function waterHash(a: number, b: number, salt: number): number {
  let h =
    (Math.imul(a | 0, 374761393) ^
      Math.imul(b | 0, 668265263) ^
      Math.imul(salt | 0, 1274126177)) >>>
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const innerWaterMaterial = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.04,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uWaterTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float edgeMask = 1.0 - smoothstep(${(INNER_HALF - 115).toFixed(1)}, ${(INNER_HALF - 4).toFixed(1)}, max(abs(position.x), abs(position.z)));
        float swell = sin(position.x * 0.09 + uTime * 1.35) * cos(position.z * 0.08 - uTime * 1.1) * 0.11;
        transformed.y += swell * edgeMask;`,
      );
  };
  mat.customProgramCacheKey = () => "downfall-lowpoly-inner-water-v5";
  return mat;
})();

const outerWaterMaterial = createLowPolyMaterial({
  color: PALETTE.waterDeep,
  roughness: 0.64,
  metalness: 0.04,
});

function buildInnerWater(world: ResolvedWorld): THREE.BufferGeometry {
  const DEEP = new THREE.Color(world.palette.water.deep);
  const MID = new THREE.Color(world.palette.water.mid);
  const SHALLOW = new THREE.Color(world.palette.water.shallow);

  const seg = INNER_SEGMENTS;
  const n = seg + 1;
  const cell = INNER_SIZE / seg;

  // Irregular jittered low-poly triangle grid (border locked so outer skirt
  // stitches with 0.000 mm crack).
  const vPos = new Float32Array(n * n * 3);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const border = j === 0 || j === seg || i === 0 || i === seg;
      const jx = border ? 0 : (waterHash(j, i, 5) - 0.5) * 0.74;
      const jz = border ? 0 : (waterHash(j, i, 19) - 0.5) * 0.74;
      const x = -INNER_HALF + (j + jx) * cell;
      const z = -INNER_HALF + (i + jz) * cell;

      const radDist = Math.hypot(x, z);
      const edgeDist = Math.max(Math.abs(x), Math.abs(z));
      const edgeFade =
        (1 - Math.max(0, Math.min(1, (radDist - 290) / 155))) *
        (1 - Math.max(0, Math.min(1, (edgeDist - (INNER_HALF - 70)) / 68)));
      const facetTilt =
        ((waterHash(j, i, 41) - 0.5) * 0.16 +
          Math.sin(x * 0.08) * Math.cos(z * 0.075) * 0.08) *
        edgeFade;

      const idx = (j * n + i) * 3;
      vPos[idx] = x;
      vPos[idx + 1] = border ? 0 : facetTilt;
      vPos[idx + 2] = z;
    }
  }

  const indices = new Uint32Array(seg * seg * 6);
  let ptr = 0;
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const v00 = j * n + i;
      const v01 = j * n + (i + 1);
      const v10 = (j + 1) * n + i;
      const v11 = (j + 1) * n + (i + 1);

      // Keep the sunken Bottom Horizontal Portal Well & sanctuary curb dry!
      const qx = -INNER_HALF + (j + 0.5) * cell;
      const qz = -INNER_HALF + (i + 0.5) * cell;
      if (Math.hypot(qx - RING.x, qz - RING.z) < RING.aperture + 6.5) continue;

      if (waterHash(j, i, 67) > 0.5) {
        indices[ptr++] = v00;
        indices[ptr++] = v01;
        indices[ptr++] = v11;
        indices[ptr++] = v00;
        indices[ptr++] = v11;
        indices[ptr++] = v10;
      } else {
        indices[ptr++] = v00;
        indices[ptr++] = v01;
        indices[ptr++] = v10;
        indices[ptr++] = v10;
        indices[ptr++] = v01;
        indices[ptr++] = v11;
      }
    }
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.BufferAttribute(vPos, 3));
  indexed.setIndex(
    new THREE.BufferAttribute(
      ptr === indices.length ? indices : indices.slice(0, ptr),
      1,
    ),
  );
  const flat = indexed.toNonIndexed();
  indexed.dispose();
  flat.computeVertexNormals();

  const fPos = flat.attributes.position;
  const colors = new Float32Array(fPos.count * 3);
  const tint = new THREE.Color();

  for (let v = 0; v < fPos.count; v += 3) {
    const cx = (fPos.getX(v) + fPos.getX(v + 1) + fPos.getX(v + 2)) / 3;
    const cz = (fPos.getZ(v) + fPos.getZ(v + 1) + fPos.getZ(v + 2)) / 3;
    const radDist = Math.hypot(cx, cz);
    const edgeDist = Math.max(Math.abs(cx), Math.abs(cz));
    const outerBlend = Math.max(
      Math.max(0, Math.min(1, (radDist - 295) / 155)),
      Math.max(0, Math.min(1, (edgeDist - (INNER_HALF - 75)) / 72)),
    );

    const d0 = SEA_LEVEL - terrainHeight(fPos.getX(v), fPos.getZ(v));
    const d1 = SEA_LEVEL - terrainHeight(fPos.getX(v + 1), fPos.getZ(v + 1));
    const d2 = SEA_LEVEL - terrainHeight(fPos.getX(v + 2), fPos.getZ(v + 2));
    const minD = Math.min(d0, d1, d2);
    const avgD = (d0 + d1 + d2) / 3;
    const triRand = waterHash(Math.round(cx * 2), Math.round(cz * 2), 97);

    // Crisp low-poly white shoreline foam triangles (`low-poly-2.png`)
    if (outerBlend < 0.7 && minD <= 0.42 && Math.max(d0, d1, d2) >= -0.35) {
      tint.copy(FOAM_COLOR);
    } else if (avgD <= 1.5) {
      const u = Math.max(0, Math.min(1, avgD / 1.5));
      tint.lerpColors(SHALLOW, MID, u * 0.75);
      if (triRand > 0.94 && outerBlend < 0.4) {
        tint.lerp(CREST_COLOR, 0.7);
      }
    } else if (avgD <= 3.5) {
      const u = (avgD - 1.5) / 2.0;
      tint.lerpColors(MID, DEEP, u);
      if (triRand > 0.968 && outerBlend < 0.35) {
        tint.lerp(CREST_COLOR, 0.5);
      }
    } else {
      tint.copy(DEEP);
    }

    // Subtle per-triangle facet contrast that fades smoothly radially
    const facetGain = 1 + (triRand - 0.5) * 0.04 * (1 - outerBlend);
    tint.multiplyScalar(facetGain);
    tint.lerp(DEEP, outerBlend);

    for (let k = 0; k < 3; k++) {
      colors[(v + k) * 3] = tint.r;
      colors[(v + k) * 3 + 1] = tint.g;
      colors[(v + k) * 3 + 2] = tint.b;
    }
  }
  flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return flat;
}

/** Square-hole outer sea skirt from ±INNER_HALF to ±OUTER_HALF (flat y=0
 *  with upward normal so it joins innerGeo seamlessly). */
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
      positions.push(x, 0, z);
    }
  }

  const stride = OUTER_SPOKES + 1;
  for (let r = 0; r < OUTER_RINGS; r++) {
    for (let s = 0; s < OUTER_SPOKES; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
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
    uWaterTime.value += Math.min(delta, 1 / 20);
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
