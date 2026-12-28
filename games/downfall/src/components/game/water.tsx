"use client";

import { useLayoutEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { createLowPolyMaterial, PALETTE } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import { SEA_LEVEL, terrainHeight } from "@/lib/terrain";
import { resolveWorld, RING, type ResolvedWorld } from "@/lib/worlds";

// PAINTED DAY §5 — the sea is the hour's mirror: a faceted low-poly
// surface whose depth bands (foam → shallow → mid → deep) read each
// world's own water — Terramar's jade chop, Vesper's ink mirror,
// Moonwake's bio-foam glow. Zero fragment-shader caustics: every
// polygon is a crisp irregular flat-shaded triangle; the swell is a
// gentle per-world vertex-shader wave (uSwell — glassy dawn 0.10 →
// lively morning 0.13 → the dusk mirror's 0.07).
// - Crisp geometric foam facets hug shallow shorelines & riverbanks
//   (per-world foam), with scattered wave-crest triangles derived
//   from it: mix(foam, white, 0.35).
// - Outer 110 m of the inner grid blends 100% identically in color, y=0,
//   and roughness/metalness into the outer horizon skirt -> zero seam!
// - The look pass's painted glint path (items 5–6): the sea's ONE
//   optical response — an authored glitter streak gated to the
//   fixed sun's azimuth (the path the hour's key drags toward the
//   camera: peach at dawn, the rose-gold mirror path on Vesper's
//   ink, the tight silver moon column at night), broken up by the
//   REAL facet reflection so it reads as water, never a decal. It
//   adds into the key's specular channel, so the fog melts the far
//   end into the hour's air (scene.tsx AirPaint) — distance-faded
//   paint, not a shader mirror.

const INNER_HALF = 620;
const INNER_SIZE = INNER_HALF * 2;
const INNER_SEGMENTS = 168;
const OUTER_HALF = 34000;
const OUTER_RINGS = 28;
const OUTER_SPOKES = 96;

const uWaterTime = { value: 0 };
// The swell amplitude, per world (design §5: 0.10 glassy dawn →
// 0.12 honey → 0.13 the day's liveliest chop → 0.07 the dusk mirror
// → 0.09 night). A uniform object like uWaterTime so the shader
// holds a stable reference; it starts at the boot world's value
// (the SNOWLINE pattern in lib/terrain.ts) and Water's per-world
// effect below re-sets it on every world jump.
const uSwell = { value: resolveWorld(0).palette.water.swell };
// The one sun (mirrors scene.tsx's SUN_DIR — scene owns the light
// rig; the direction travels with a cross-ref comment, the
// light-shafts.ts precedent).
const SUN_DIR = new THREE.Vector3(-210, 118, -135).normalize();
const SUN_AZ = Math.atan2(SUN_DIR.x, SUN_DIR.z);
const WHITE = new THREE.Color("#ffffff");
// The glint path's per-world uniforms (the uSwell pattern): the
// tint is the hour's own sun leaned one step toward white (the
// path IS the source light); the shape keys
// (glintStrength/glintWidth/glintSparkle) come from the palette.
const uGlintTint = {
  value: new THREE.Color(resolveWorld(0).palette.lights.sun).lerp(WHITE, 0.2),
};
const uGlintStrength = { value: resolveWorld(0).palette.water.glintStrength };
const uGlintWidth = { value: resolveWorld(0).palette.water.glintWidth };
const uGlintSparkle = { value: resolveWorld(0).palette.water.glintSparkle };

/** The painted glint path's fragment hook — shared verbatim by the
 *  inner faceted sea and the outer horizon skirt so the path runs
 *  unbroken from the shore to the fog wall. Injected after the
 *  light accumulation, adding into the key's specular channel
 *  (fog then melts the far end into the hour's air). */
const GLINT_HOOK = `
{
  // The authored streak: fragments whose azimuth off the camera-sun
  // line falls inside the hour's gate (uGlintWidth — Vesper's mirror
  // owns the widest path, Moonwake's moon the tightest thread).
  vec2 toFrag = vWPos.xz - cameraPosition.xz;
  float dAz = abs(atan(toFrag.x, toFrag.y) - (${SUN_AZ.toFixed(6)}));
  dAz = min(dAz, 6.2831853 - dAz);
  float streak = exp(-dAz * dAz * uGlintWidth);
  // The path holds from the fog wall down to the shore, then fades
  // under the camera's feet (no hot blob at the glide line).
  float nearFade = smoothstep(6.0, 42.0, length(toFrag));
  // The real facet reflection (the swell + the jittered grid's
  // per-triangle tilts): near the mirror geometry it flares, so
  // the path reads as catching water, not painted-on light.
  vec3 fn = normalize(cross(dFdx(vWPos), dFdy(vWPos)));
  vec3 vDir = normalize(cameraPosition - vWPos);
  float lam = max(dot(reflect(-vDir, fn), vec3(${SUN_DIR.x.toFixed(6)}, ${SUN_DIR.y.toFixed(6)}, ${SUN_DIR.z.toFixed(6)})), 0.0);
  float facet = 0.55 + 1.45 * pow(lam, 10.0);
  float sparkle = mix(1.0, facet, uGlintSparkle);
  reflectedLight.directSpecular += uGlintTint * (uGlintStrength * streak * nearFade * sparkle);
}`;

const GLINT_VARYING_PARS = `
varying vec3 vWPos;
uniform vec3 uGlintTint;
uniform float uGlintStrength;
uniform float uGlintWidth;
uniform float uGlintSparkle;`;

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
  // §5: roughness 0.58 (was 0.64) — still matte, one touch more
  // light-responsive so Vesper's mirror and Moonwake's moon path
  // read.
  const mat = createLowPolyMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.04,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uWaterTime;
    // §5: the swell amplitude is a per-world uniform (was a
    // hardcoded * 0.11) — glassy dawn, lively morning chop, the dusk
    // mirror, all from world.palette.water.swell.
    shader.uniforms.uSwell = uSwell;
    shader.uniforms.uGlintTint = uGlintTint;
    shader.uniforms.uGlintStrength = uGlintStrength;
    shader.uniforms.uGlintWidth = uGlintWidth;
    shader.uniforms.uGlintSparkle = uGlintSparkle;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        uniform float uSwell;${GLINT_VARYING_PARS}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        float edgeMask = 1.0 - smoothstep(${(INNER_HALF - 115).toFixed(1)}, ${(INNER_HALF - 4).toFixed(1)}, max(abs(position.x), abs(position.z)));
        float swell = sin(position.x * 0.09 + uTime * 1.35) * cos(position.z * 0.08 - uTime * 1.1) * uSwell;
        transformed.y += swell * edgeMask;
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>${GLINT_VARYING_PARS}`,
      )
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>${GLINT_HOOK}`);
  };
  mat.customProgramCacheKey = () => "downfall-lowpoly-inner-water-v7";
  return mat;
})();

const outerWaterMaterial = (() => {
  // The boot world's deep — Water's per-world effect re-sets the
  // color on every world jump (§5: flat water.deep, matte).
  const mat = createLowPolyMaterial({
    color: PALETTE.waterDeep,
    roughness: 0.58,
    metalness: 0.04,
  });
  // The glint path's horizon half: the skirt is flat, so its hook is
  // the same streak + the flat mirror's own flare where the view
  // depression meets the sun — the path runs to the fog wall.
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGlintTint = uGlintTint;
    shader.uniforms.uGlintStrength = uGlintStrength;
    shader.uniforms.uGlintWidth = uGlintWidth;
    shader.uniforms.uGlintSparkle = uGlintSparkle;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>${GLINT_VARYING_PARS}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>${GLINT_VARYING_PARS}`,
      )
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>${GLINT_HOOK}`);
  };
  mat.customProgramCacheKey = () => "downfall-lowpoly-outer-water-v2";
  return mat;
})();

function buildInnerWater(world: ResolvedWorld): THREE.BufferGeometry {
  const DEEP = new THREE.Color(world.palette.water.deep);
  const MID = new THREE.Color(world.palette.water.mid);
  const SHALLOW = new THREE.Color(world.palette.water.shallow);
  // Per-world foam (design §5 — Moonwake's #d2f2ea reads
  // bioluminescent under the bloom pass); was PALETTE.waterFoam.
  const FOAM = new THREE.Color(world.palette.water.foam);
  // Wave-crest triangles derive from the foam (§5): mix(foam,
  // white, 0.35) — replaces the old module-level #dff8fb const, so
  // the crests read as the hour's own foam leaned one step toward
  // white (Moonwake's bio-foam crests stay above the bloom
  // threshold with their foam).
  const CREST = FOAM.clone().lerp(new THREE.Color("#ffffff"), 0.35);

  const seg = INNER_SEGMENTS;
  const n = seg + 1;
  const cell = INNER_SIZE / seg;

  // Irregular jittered low-poly triangle grid (border locked so outer skirt
  // stitches with 0.000 mm crack).
  const vPos = new Float32Array(n * n * 3);
  // Water depth below sea level per grid vertex (plan Task 6): sampled
  // ONCE here — the flat triangles' corners are exactly these vertices,
  // so the color pass reads ~28.5k pre-sampled depths instead of making
  // ~169k terrainHeight calls. Float64, not Float32: the old per-corner
  // depths were plain doubles, and this buffer is never uploaded (it
  // rides through toNonIndexed and is deleted before return), so
  // keeping doubles makes the sampled values bit-identical too.
  const vDepth = new Float64Array(n * n);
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
      // Read the STORED float32 back — exactly the values the flat
      // triangle corners see — so every depth input is bit-identical
      // to sampling the corner position directly.
      vDepth[j * n + i] = SEA_LEVEL - terrainHeight(vPos[idx], vPos[idx + 2]);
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
  indexed.setAttribute("vDepth", new THREE.BufferAttribute(vDepth, 1));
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
  // Grid vertex depths expanded per flat corner by toNonIndexed.
  const fDepth = flat.getAttribute("vDepth");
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

    const d0 = fDepth.getX(v);
    const d1 = fDepth.getX(v + 1);
    const d2 = fDepth.getX(v + 2);
    const minD = Math.min(d0, d1, d2);
    const avgD = (d0 + d1 + d2) / 3;
    const triRand = waterHash(Math.round(cx * 2), Math.round(cz * 2), 97);

    // Crisp low-poly white shoreline foam triangles (`low-poly-2.png`)
    if (outerBlend < 0.7 && minD <= 0.42 && Math.max(d0, d1, d2) >= -0.35) {
      tint.copy(FOAM);
    } else if (avgD <= 1.5) {
      const u = Math.max(0, Math.min(1, avgD / 1.5));
      tint.lerpColors(SHALLOW, MID, u * 0.75);
      if (triRand > 0.94 && outerBlend < 0.4) {
        tint.lerp(CREST, 0.7);
      }
    } else if (avgD <= 3.5) {
      const u = (avgD - 1.5) / 2.0;
      tint.lerpColors(MID, DEEP, u);
      if (triRand > 0.968 && outerBlend < 0.35) {
        tint.lerp(CREST, 0.5);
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
  // vDepth was build scratch only — never hand it to the renderer.
  flat.deleteAttribute("vDepth");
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
    const roundness = Math.min(1, u * 1.6);
    for (let s = 0; s <= OUTER_SPOKES; s++) {
      const theta = (s / OUTER_SPOKES) * Math.PI * 2;
      const [sx, sz] = squarePoint(theta, half);
      const cx = Math.cos(theta) * half;
      const cz = Math.sin(theta) * half;
      const x = sx + (cx - sx) * roundness;
      const z = sz + (cz - sz) * roundness;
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

  // Dispose the previous swap's inner geometry (plan Task 6): useMemo
  // offers no cleanup, so without this the ~56k-triangle buffer leaks
  // on every world jump. The cleanup closes over the geometry THIS run
  // mounted with — the PREVIOUS one after a swap — and by cleanup time
  // the commit has already swapped the mesh to the new geometry, so
  // nothing rendered still references it. Strict mode's remount cycle
  // may dispose a still-referenced geometry; three re-uploads a
  // disposed-but-referenced buffer on next render — dev-only,
  // self-healing. The outer skirt is world-stable and never rebuilds.
  useLayoutEffect(() => {
    return () => {
      innerGeo.dispose();
    };
  }, [innerGeo]);

  useLayoutEffect(() => {
    outerWaterMaterial.color.set(world.palette.water.deep);
    // The per-world swell uniform (§5) rides the same per-world
    // update path — a plain number write, allocation-free.
    uSwell.value = world.palette.water.swell;
    // The glint path's per-world set (the uSwell pattern): the tint
    // is the hour's own sun leaned one step toward white, the shape
    // keys ride the palette (see worlds.ts `water.glint*`).
    uGlintTint.value.set(world.palette.lights.sun).lerp(WHITE, 0.2);
    uGlintStrength.value = world.palette.water.glintStrength;
    uGlintWidth.value = world.palette.water.glintWidth;
    uGlintSparkle.value = world.palette.water.glintSparkle;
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
