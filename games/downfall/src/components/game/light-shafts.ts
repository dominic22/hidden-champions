"use client";

// W1 · PAINTED GOD RAYS — light that travels. The sun exists as a
// disc, a halo and a rig of lights (scene.tsx SunRig), but painted
// light must also READ as beams crossing the world — hanging through
// the canyon waterfall mist and slanting through the cave-tunnel
// mouths a glide crosses at speed. These are authored additive
// shafts, not volumetrics (the hard art rules): soft crossed quads
// with a baked vertex gradient (bright at the source, feathered to
// nothing toward the far end and both edges), additive-blended with
// depth-write off, so they layer over the matte world like
// brushstrokes of light, never like geometry.
//
// One shared material carries the hour (the uSwell pattern): the
// tint is the world's own `lights.sun` — Moonwake's silver moonbeams
// come free, its lights.sun IS the moon — and the strength follows
// the hour (strong under the low dawn and dusk sun, soft under the
// high honey afternoon, faint at night). The breathing is a gentle
// ±18% alpha sway on the shared wind clock (uWindTime — the same
// weather that sways the grass and drifts the clouds), phased by
// world position so a row of shafts ripples instead of pulsing like
// a metronome. The clock is ungated by the existing convention
// (shader clocks tick through a pause — the waterfall sway's
// uPoiTime does the same); nothing here does per-frame CPU work.
//
// Consumers: pois.tsx hangs the waterfall shafts, tunnels.tsx slants
// the bore-crossing bars. Both merge their shafts into one geometry
// per landmark/tunnel item — one extra additive draw each, tiny
// vertex counts, no colliders, no shadows.

import { useLayoutEffect } from "react";
import * as THREE from "three";

import { uWindTime } from "./props";
import { resolveWorld, type ResolvedWorld, WORLDS } from "@/lib/worlds";

// The shaft tuning block (the FLIGHT pattern — the owner tunes the
// constants here, never the math below).
const SHAFTS = {
  /** Per-hour strength, roster order (Firstlight → Honeylight →
   *  Terramar → Vesper → Moonwake): strongest under the low dawn and
   *  dusk sun, soft under the high honey afternoon, a whisper of
   *  moonlight at night. Scales the shaft alpha only — geometry is
   *  world-stable. */
  strength: [0.9, 0.35, 0.55, 0.8, 0.28] as readonly number[],
  /** Breathing amplitude (± fraction of a shaft's alpha). */
  breathAmp: 0.18,
  /** Breathing rate (rad/s on the shared wind clock). */
  breathHz: 0.7,
  /** Spatial breath phase (per metre of world x+z — neighbouring
   *  shafts sway slightly apart, so a row ripples). */
  breathPhase: 0.045,
  /** Alpha falloff exponent along a shaft's length (source-bright
   *  fade; 1.45 ≈ a soft gouache smudge, not a hard cone). */
  fadePow: 1.45,
  /** Alpha falloff exponent across a shaft's width (feathered edges,
   *  hot centre — the flat quad never reads as a plane). */
  edgePow: 0.6,
  /** Grid rows along a shaft's length: the vertex gradient's
   *  resolution. Five keeps merges tiny and the fade smooth. */
  rows: 5,
  /** The painted lean: horizontal drift per metre of drop, along the
   *  light's travel azimuth. Physical rays at the 25° sun would lean
   *  2.1 m per metre — this is the restrained painted fraction. */
  leanPerM: 0.14,
} as const;

// The one sun (mirrors scene.tsx's SUN_DIR — scene owns the light
// rig; importing it here would pull the whole scene into the
// landmark builders, so the direction travels with a cross-ref
// comment instead).
const SUN_DIR = new THREE.Vector3(-210, 118, -135).normalize();

/** The shafts' shared lean: for every metre a shaft falls, it drifts
 *  this far horizontally along the light's travel azimuth — every
 *  shaft in the world (falls + tunnels) leans the same way, so the
 *  light reads as one weather. */
export const SHAFT_SUN_DRIFT = new THREE.Vector3(
  -SUN_DIR.x,
  0,
  -SUN_DIR.z,
)
  .normalize()
  .multiplyScalar(SHAFTS.leanPerM);

// The per-world uniforms (the uSwell pattern): initialized from the
// boot world, re-set by LightShaftRig's per-world effect on every
// world jump — never a hardcoded Firstlight value in a shader.
const uShaftTint = {
  value: new THREE.Color(resolveWorld(0).palette.lights.sun),
};
const uShaftStrength = { value: SHAFTS.strength[0] };

// The one shaft material: unlit (additive light must not shade),
// vertex-alpha (three's 4-component color attribute), double-sided
// (glide through crosses both faces), fog-free (additive fog would
// ADD haze — the tunnels' glowMat precedent for unlit pass-throughs).
export const shaftMaterial = (() => {
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uWindTime;
    shader.uniforms.uShaftTint = uShaftTint;
    shader.uniforms.uShaftStrength = uShaftStrength;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vShaftWorld;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vShaftWorld = (modelMatrix * vec4(position, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vShaftWorld;
        uniform float uWindTime;
        uniform vec3 uShaftTint;
        uniform float uShaftStrength;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          // The painted breathing: a slow ±amp alpha sway on the
          // shared wind clock, phased by world position.
          float breath = ${(1 - SHAFTS.breathAmp).toFixed(3)} + ${(SHAFTS.breathAmp).toFixed(3)} * (0.5 + 0.5 * sin(uWindTime * ${SHAFTS.breathHz.toFixed(3)} + (vShaftWorld.x + vShaftWorld.z) * ${SHAFTS.breathPhase.toFixed(4)}));
          diffuseColor.rgb *= uShaftTint;
          diffuseColor.a *= uShaftStrength * breath;
        }`,
      );
  };
  mat.customProgramCacheKey = () => "downfall-light-shafts-v1";
  return mat;
})();

/** The per-world shaft rig (mounted once in scene.tsx beside the
 *  SunRig): re-points the shared tint + strength uniforms on every
 *  world jump, behind the cloud veil like every per-world uniform
 *  writer — no previous hour can leak through the swap. */
export function LightShaftRig({ world }: { world: ResolvedWorld }) {
  useLayoutEffect(() => {
    uShaftTint.value.set(world.palette.lights.sun);
    const slot = ((world.index % WORLDS.length) + WORLDS.length) % WORLDS.length;
    uShaftStrength.value = SHAFTS.strength[slot];
  }, [world]);
  return null;
}

// Build-time scratch (the scratch-vector rule — these only ever run
// inside landmark geometry builds, never per frame).
const _axis = new THREE.Vector3();
const _latA = new THREE.Vector3();
const _latB = new THREE.Vector3();

/**
 * One painted light shaft: a crossed pair of soft quads stretching
 * from `top` (the source — bright) to `bottom` (feathered out),
 * `widthTop` metres wide opening to `widthBottom`. The alpha fades
 * along the fall (pow curve, source-bright), across the width
 * (sin curve — hot centre, invisible edges), and is white — the
 * hour's tint and strength ride the material's uniforms, so the
 * same geometry reads peach at dawn and silver at night. Emits one
 * non-indexed geometry (position + 4-component color) into `bucket`
 * for the caller's single merged additive draw.
 */
export function pushShaft(
  bucket: THREE.BufferGeometry[],
  top: THREE.Vector3,
  bottom: THREE.Vector3,
  widthTop: number,
  widthBottom: number,
  alpha: number,
): void {
  const axis = _axis.subVectors(bottom, top);
  const len = axis.length();
  if (len < 0.01) return;
  axis.divideScalar(len);
  // The lateral basis: world-up leaned away from the shaft axis
  // (near-vertical shafts borrow +x so the basis never collapses),
  // then its perpendicular — the crossed pair covers all approach
  // angles a glide can take through the beam.
  const latA = _latA.set(0, 1, 0);
  if (Math.abs(axis.y) > 0.9) latA.set(1, 0, 0);
  latA.addScaledVector(axis, -latA.dot(axis)).normalize();
  const latB = _latB.crossVectors(axis, latA).normalize();

  const positions: number[] = [];
  const colors: number[] = [];
  const rows = SHAFTS.rows;

  const emitCrossed = (lat: THREE.Vector3) => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 2; c++) {
        // The cell's four grid corners, each carrying its baked
        // alpha: a = alpha * lengthFade(t) * widthFade(s).
        const corners: Array<[number, number]> = [
          [r, c],
          [r, c + 1],
          [r + 1, c],
          [r + 1, c + 1],
        ];
        const px: number[] = [];
        const py: number[] = [];
        const pz: number[] = [];
        const pa: number[] = [];
        for (const [gr, gc] of corners) {
          const t = gr / rows;
          const s = gc / 2;
          const w = widthTop + (widthBottom - widthTop) * t;
          const off = (s - 0.5) * w;
          px.push(top.x + axis.x * len * t + lat.x * off);
          py.push(top.y + axis.y * len * t + lat.y * off);
          pz.push(top.z + axis.z * len * t + lat.z * off);
          pa.push(
            alpha *
              Math.pow(1 - t, SHAFTS.fadePow) *
              Math.pow(Math.sin(Math.PI * s), SHAFTS.edgePow),
          );
        }
        // Two triangles (A,C,B / B,C,D), non-indexed like every
        // bucket geometry in the landmark discipline.
        const emit = (i: number, j: number, k: number) => {
          positions.push(px[i], py[i], pz[i], px[j], py[j], pz[j], px[k], py[k], pz[k]);
          const a = (pa[i] + pa[j] + pa[k]) / 3;
          // Vertex colors are white; alpha carries the gradient.
          colors.push(1, 1, 1, a, 1, 1, 1, a, 1, 1, 1, a);
        };
        emit(0, 2, 1);
        emit(1, 2, 3);
      }
    }
  };
  emitCrossed(latA);
  emitCrossed(latB);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  bucket.push(geo);
}
