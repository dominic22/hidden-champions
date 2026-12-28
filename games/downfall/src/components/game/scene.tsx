"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";

import { keymap } from "./keymap";
import { playerTracking } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { resolveWorld, type ResolvedWorld, type WorldPalette, WORLDS } from "@/lib/worlds";
import { Chunks } from "./chunks";
import { SkyIslands } from "./sky-islands";
import { Character } from "./character";
import { Airborne } from "./airborne";
import { CameraRig } from "./camera-rig";
import { Water } from "./water";
import { Props, uWindTime } from "./props";
import { SkySignature } from "./sky-signature";
import { LightShaftRig } from "./light-shafts";
import { Pois } from "./pois";
import { Tunnels } from "./tunnels";
import { Portal } from "./portal";
import { WorldJump } from "./world-jump";
import { Postprocessing } from "./postprocessing";

const DOME_RADIUS = 36000;
/** The dome's centre height — the horizon band's elevation is
 *  measured from here (SkyDome's position, and AirPaint's fog
 *  sample below). */
const DOME_CENTER_Y = 850;

/** Elevation-banded dome gradient (PAINTED DAY §3 — the poster
 *  sky): the stops are the active world's sky, so every hour hangs
 *  its own sky. */
function domeColor(
  elevation: number,
  stops: ReadonlyArray<readonly [number, THREE.Color]>,
  haze: THREE.Color,
  out: THREE.Color,
): THREE.Color {
  if (elevation <= 0) return out.copy(haze);
  // Bands are [lo edge, hi edge] pairs read top-down; a match needs
  // BOTH bounds — `elevation <= hi` alone matched the top band for
  // every elevation under it and extrapolated the zenith violet
  // across the whole horizon, so the authored low/mid rose-peach
  // stops never painted (the look pass's first find).
  for (let i = 0; i < stops.length - 1; i++) {
    const [hi, hiColor] = stops[i];
    const [lo, loColor] = stops[i + 1];
    if (elevation <= hi && elevation > lo) {
      return out.lerpColors(loColor, hiColor, (elevation - lo) / (hi - lo));
    }
  }
  return out.copy(stops[0][1]);
}

/** The dome's elevation-band stop table — built once per world by the
 *  dome bake and re-built by AirPaint below, so the painted sky and
 *  the sampled air always read the same stops. */
function domeStops(
  sky: WorldPalette["sky"],
): ReadonlyArray<readonly [number, THREE.Color]> {
  return [
    [52, new THREE.Color(sky.zenith)],
    [28, new THREE.Color(sky.high)],
    [12, new THREE.Color(sky.mid)],
    [3, new THREE.Color(sky.low)],
    [0, new THREE.Color(sky.haze)],
  ];
}

/** Each world's dome signature (PAINTED DAY §3, cycle order §2.1):
 *  Firstlight's dawn rays, Honeylight's cirrus streaks, Terramar's
 *  mist ribbons, Vesper's first-star shimmer — all fragment-shader
 *  effects on the dome riding the shared wind clock. Moonwake's
 *  signature is the billboard star field + ringed planet
 *  (sky-signature.tsx), so its dome carries none. */
const DOME_SIGNATURES = [
  "dawnrays",
  "cirrus",
  "mist",
  "firststar",
  "none",
] as const;

function SkyDome({ world }: { world: ResolvedWorld }) {
  const geometry = useMemo(() => {
    const sky = world.palette.sky;
    const stops = domeStops(sky);
    const haze = new THREE.Color(sky.haze);
    // B2 · the sun's own color washes the dome around the sun
    // direction (the disc's atmospheric bloom) — per world, so
    // every hour's key warms its own quarter of the dome: Vesper
    // hangs an ember glow over its indigo dusk, Moonwake a silver
    // moon-wash.
    const sun = new THREE.Color(world.palette.lights.sun);
    const geo = new THREE.SphereGeometry(DOME_RADIUS, 32, 24);
    const position = geo.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const elevation = THREE.MathUtils.radToDeg(
        Math.asin(position.getY(i) / DOME_RADIUS),
      );
      domeColor(elevation, stops, haze, color);
      // A broad pow-falloff halo (~45° across) centered on
      // SUN_DIR — the billboard disc (SunRig) sits inside this glow.
      const dx = position.getX(i);
      const dy = position.getY(i);
      const dz = position.getZ(i);
      const towardSun =
        (dx * SUN_DIR.x + dy * SUN_DIR.y + dz * SUN_DIR.z) /
        Math.hypot(dx, dy, dz);
      color.lerp(sun, Math.pow(Math.max(towardSun, 0), 10) * 0.55);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [world]);

  // PAINTED DAY §3 — the world's dome signature, shader-level only
  // (no geometry, no extra draws): every hour paints its own sky.
  // Firstlight's dawn rays, Honeylight's cirrus streaks, Terramar's
  // mist ribbons and Vesper's first-star shimmer ride the dome's
  // own fragment shader on the shared wind clock — the same weather
  // that sways the grass. Tints come from the world's palette
  // (single color truth): the hour's own sun gold, the morning's
  // foam, the dusk's snow-white stars. Moonwake's signature (star
  // field + ringed planet) is a billboard module instead — see
  // sky-signature.tsx.
  const material = useMemo(() => {
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const slot = ((world.index % WORLDS.length) + WORLDS.length) % WORLDS.length;
    const kind = DOME_SIGNATURES[slot];
    if (kind === "none") return mat;
    const tint = new THREE.Color(
      kind === "mist"
        ? world.palette.water.foam
        : kind === "firststar"
          ? world.palette.terrain.snow
          : world.palette.lights.sun,
    );
    // Vesper's shimmer also hangs one warm ember near the
    // afterglow — the hour's own ember sun (unread by the other
    // kinds).
    const ember = new THREE.Color(world.palette.lights.sun);
    const tintDecl =
      kind === "firststar"
        ? `vec3 sigTint = vec3(${tint.r}, ${tint.g}, ${tint.b});
        vec3 sigEmber = vec3(${ember.r}, ${ember.g}, ${ember.b});`
        : `vec3 sigTint = vec3(${tint.r}, ${tint.g}, ${tint.b});`;
    // The sun's compass angle on the dome — baked into the kinds
    // anchored to the hour's light: the dawn rays radiate from the
    // sun's azimuth, Vesper's stars rise opposite it (the east),
    // and its warm ember hangs beside the afterglow.
    const sunAz = Math.atan2(SUN_DIR.z, SUN_DIR.x);
    // The per-kind fragment effect, appended after the baked vertex
    // colors: `el` is the dome direction's elevation (horizon = 0),
    // `az` its compass angle.
    let effect = "";
    if (kind === "dawnrays") {
      effect = `// Dawn rays: soft light bands radiating from the sun's
          // azimuth across the upper dome, rotating imperceptibly on
          // the shared wind clock — first light through milk fog.
          float rel = mod(az - (${sunAz.toFixed(5)}) + 6.2831853, 6.2831853) - 3.14159265;
          float rays = pow(abs(sin(rel * 5.0 + uWindTime * 0.02)), 7.0);
          float reach = exp(-rel * rel * 2.2);
          float lift = smoothstep(0.04, 0.30, el) * smoothstep(0.92, 0.55, el);
          diffuseColor.rgb += sigTint * rays * reach * lift * 0.18;`;
    } else if (kind === "cirrus") {
      effect = `// Cirrus streaks: three thin warm streaks stretched high on
          // the dome — flat pow-edged bands drifting on the wind
          // clock, the afternoon's own honey gold.
          float drift = uWindTime * 0.012;
          float w1 = 0.55 + 0.45 * sin(az * 1.4 + drift * 2.0);
          float w2 = 0.55 + 0.45 * sin(az * 1.9 - drift * 1.6 + 2.4);
          float w3 = 0.55 + 0.45 * sin(az * 1.1 + drift * 2.6 + 4.2);
          float s1 = min(pow(max(1.0 - abs(el - 0.52 - w1 * 0.02) * 11.0, 0.0), 3.0) * 1.9, w1);
          float s2 = min(pow(max(1.0 - abs(el - 0.68 - w2 * 0.02) * 13.0, 0.0), 3.0) * 1.9, w2);
          float s3 = min(pow(max(1.0 - abs(el - 0.82 - w3 * 0.02) * 9.0, 0.0), 3.0) * 1.9, w3);
          diffuseColor.rgb = mix(diffuseColor.rgb, sigTint, min(s1 + s2 + s3, 1.0) * 0.18);`;
    } else if (kind === "mist") {
      effect = `// Mist ribbons: three thin pale bands hanging just above
          // the horizon fog, drifting horizontally on the wind
          // clock — the morning's fog fingers over the terraces.
          float drift = uWindTime * 0.02;
          float w1 = 0.6 + 0.4 * sin(az * 3.0 + drift);
          float w2 = 0.6 + 0.4 * sin(az * 2.2 - drift * 0.8 + 2.1);
          float w3 = 0.6 + 0.4 * sin(az * 2.7 + drift * 0.6 + 4.4);
          float r1 = min(pow(max(1.0 - abs(el - 0.045 - w1 * 0.008) * 60.0, 0.0), 3.0) * 1.8, w1);
          float r2 = min(pow(max(1.0 - abs(el - 0.068 - w2 * 0.01) * 48.0, 0.0), 3.0) * 1.8, w2);
          float r3 = min(pow(max(1.0 - abs(el - 0.092 - w3 * 0.007) * 40.0, 0.0), 3.0) * 1.8, w3);
          diffuseColor.rgb = mix(diffuseColor.rgb, sigTint, min(r1 + r2 + r3, 1.0) * 0.25);`;
    } else {
      // Vesper's first-star shimmer — dusk's prelude to the night.
      effect = `// First-star shimmer: sparse slow-twinkling hashed grid
          // points in the eastern upper dome (opposite the
          // afterglow) — dusk's prelude to Moonwake's full night.
          float dEast = abs(az - (${(sunAz + Math.PI).toFixed(5)}));
          dEast = min(dEast, 6.2831853 - dEast);
          float east = smoothstep(1.9, 1.5, dEast) * smoothstep(0.20, 0.34, el) * smoothstep(0.92, 0.78, el);
          vec2 cell = vec2(floor((az + 3.14159265) * 2.5464791), floor(el * 5.5555556));
          float h1 = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
          float h2 = fract(sin(dot(cell, vec2(269.5, 183.3))) * 43758.5453);
          float h3 = fract(sin(dot(cell, vec2(419.2, 371.9))) * 43758.5453);
          float starAz = (cell.x + h1) * 0.3926991 - 3.14159265;
          float starEl = (cell.y + h2) * 0.18;
          float dAz = abs(az - starAz);
          dAz = min(dAz, 6.2831853 - dAz);
          float starD = length(vec2(dAz, (el - starEl) * 1.6));
          float star = smoothstep(0.03, 0.01, starD) * step(0.68, h3);
          float period = 6.0 + h2 * 3.0;
          float twinkle = 0.35 + 0.65 * (0.5 + 0.5 * sin(uWindTime * 6.2831853 / period + h1 * 6.2831853));
          diffuseColor.rgb += sigTint * star * east * twinkle * 0.9;
          // One warm ember near the afterglow, breathing on the
          // same slow clock.
          float dEmberAz = abs(az - (${(sunAz + 0.42).toFixed(5)}));
          dEmberAz = min(dEmberAz, 6.2831853 - dEmberAz);
          float emberD = length(vec2(dEmberAz, (el - 0.55) * 1.6));
          float ember = smoothstep(0.028, 0.01, emberD) * (0.55 + 0.45 * sin(uWindTime * 0.88));
          diffuseColor.rgb += sigEmber * ember * 0.85;`;
    }
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = uWindTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
        varying vec3 vDomeDir;`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        vDomeDir = normalize(position);`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
        varying vec3 vDomeDir;
        uniform float uWindTime;
        ${tintDecl}`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        {
          float el = vDomeDir.y;
          float az = atan(vDomeDir.z, vDomeDir.x);
          ${effect}
        }`,
        );
    };
    mat.customProgramCacheKey = () => `dome-signature-${kind}-v2`;
    return mat;
  }, [world]);

  return (
    <mesh
      position={[0, DOME_CENTER_Y, 0]}
      geometry={geometry}
      material={material}
      renderOrder={-1}
    />
  );
}

const SUN_OFFSET = new THREE.Vector3(-210, 118, -135)
  .normalize()
  .multiplyScalar(540);
const SUN_DIR = new THREE.Vector3().copy(SUN_OFFSET).normalize();
// B2 · the sun disc (SunRig below) hangs 12 km out along the sun
// light's own direction — beyond every island and sky deck (the
// tallest is ~3 km), well inside the 36 km dome, and beyond the fog
// band (its material ignores fog, like the dome's). It rides the
// shadow rig's QUANTIZED anchor, so it moves in 4 m steps — 0.02°
// at that distance, invisible.
const SUN_DISC_DIST = 12000;
const SUN_DISC_R = 560;
const SUN_HALO_R = 1250;
// The disc's +z faces back down the ray at the player — its
// orientation is set once and never touched again.
const SUN_BACK = new THREE.Vector3().copy(SUN_DIR).negate();
const FORWARD = new THREE.Vector3(0, 0, 1);
const sunDiscGeometry = new THREE.CircleGeometry(SUN_DISC_R, 40);
const sunHaloGeometry = new THREE.CircleGeometry(SUN_HALO_R, 40);
const SUN_RIGHT = new THREE.Vector3();
const SUN_UP = new THREE.Vector3();
const SUN_FWD = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

// Build stable orthonormal basis for light-space texel snapping so moving
// the shadow camera with the player never causes shadow edges to shimmer.
SUN_FWD.copy(SUN_OFFSET).normalize().negate();
SUN_RIGHT.crossVectors(SUN_FWD, WORLD_UP).normalize();
SUN_UP.crossVectors(SUN_RIGHT, SUN_FWD).normalize();

/** PAINTED DAY §3 — the light rig per world, in cycle order
 *  (Firstlight → Honeylight → Terramar → Vesper → Moonwake): the
 *  key crests at the honey hour (3.6) and settles to the night
 *  close (1.15 — moonlight is ambient light with a silver disc for
 *  its key); the hemisphere fill rises as the key falls, so the
 *  night stays readable, not dark. Bounce climbs with it — dusk
 *  and night lean on their colored fill. */
const SUN_INTENSITY = [2.9, 3.6, 3.3, 2.1, 1.15];
const HEMI_INTENSITY = [0.68, 0.55, 0.6, 0.74, 0.88];
const BOUNCE_INTENSITY = [0.18, 0.18, 0.18, 0.22, 0.26];
/** The sun disc's halo opacity per world: a soft corona on the four
 *  daylight hours, a tight moon halo on Moonwake (§3 — the disc IS
 *  the moon there). */
const SUN_HALO_OPACITY = [0.3, 0.3, 0.3, 0.3, 0.18];
/** The look pass's per-hour shadow CHARACTER (the sun's direction is
 *  fixed, so the hour lives in softness + strength, never in
 *  geometry): the tent-PCF footprint in texels and the
 *  shadowIntensity darkening, roster order. Dawn and dusk lean soft
 *  (light through thick air), the honey afternoon stays crisp
 *  (§2.1's "highest contrast hour"), the moon's shadows are the
 *  softest and faintest of the day. */
const SHADOW_SOFTNESS = [2.4, 1.45, 1.7, 2.1, 2.6];
const SHADOW_STRENGTH = [1.0, 1.0, 1.0, 0.95, 0.66];

function SunRig({
  sunColor,
  hemiSky,
  hemiGround,
  bounceColor,
  sunIntensity,
  hemiIntensity,
  bounceIntensity,
  haloOpacity,
  shadowSoftness,
  shadowStrength,
}: {
  sunColor: string;
  hemiSky: THREE.Color;
  hemiGround: string;
  bounceColor: THREE.Color;
  sunIntensity: number;
  hemiIntensity: number;
  bounceIntensity: number;
  haloOpacity: number;
  shadowSoftness: number;
  shadowStrength: number;
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const discRef = useRef<THREE.Group>(null);
  const targetObj = useMemo(() => new THREE.Object3D(), []);
  // PAINTED DAY §3 — no warmth lerps: rev 4 hard-lerped every
  // world's key toward one golden hour (#ffe0ad) and its shadow
  // ground toward one pastel dusk (#a88fb8); the palette now
  // carries the hour directly, so the key and the ground ARE the
  // palette colors.
  const warmSun = useMemo(() => new THREE.Color(sunColor), [sunColor]);
  const pastelGround = useMemo(() => new THREE.Color(hemiGround), [hemiGround]);
  // B2 · the sun disc's per-world tint: the disc leans whiter than
  // the light (it IS the source), the halo leans toward the world's
  // sun color and reads at low opacity.
  const discTint = useMemo(
    () => new THREE.Color(sunColor).lerp(new THREE.Color("#ffffff"), 0.3),
    [sunColor],
  );
  const haloTint = useMemo(
    () => new THREE.Color(sunColor).lerp(new THREE.Color("#ffffff"), 0.55),
    [sunColor],
  );

  const lastShadowSnap = useRef({ su: NaN, sv: NaN, w: NaN, qHalf: NaN });

  useLayoutEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.camera.near = 20;
    light.shadow.camera.far = 1150;
    light.shadow.bias = -0.00015;
    // The disc's orientation is a constant: it rides the fixed
    // SUN_DIR from (roughly) the player, so its +z faces back down
    // the ray once and for all — no per-frame lookAts.
    const disc = discRef.current;
    if (disc) disc.quaternion.setFromUnitVectors(FORWARD, SUN_BACK);
  }, []);

  // The hour's shadow character (the SHADOW_* tables): softness is
  // the tent footprint, strength the shadowIntensity darkening —
  // re-keyed per world behind the jump veil, like every per-world
  // rig value.
  useLayoutEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.shadow.radius = shadowSoftness;
    light.shadow.intensity = shadowStrength;
  }, [shadowSoftness, shadowStrength]);

  useFrame(() => {
    const light = lightRef.current;
    if (!light) return;

    const p = playerTracking.pos;
    const speedFactor = THREE.MathUtils.clamp((playerTracking.moveSpeed - 9) / 36, 0, 1);
    const half = THREE.MathUtils.lerp(75, 200, speedFactor);
    const qHalf = Math.round(half / 25) * 25;
    const texel = (qHalf * 2) / 2048;

    // Quantize anchorY to 4m steps so falling doesn't thrash shadow matrices every frame!
    const anchorY = Math.round(THREE.MathUtils.clamp(p.y, 0, 3150) / 4) * 4;
    const u = p.x * SUN_RIGHT.x + anchorY * SUN_RIGHT.y + p.z * SUN_RIGHT.z;
    const v = p.x * SUN_UP.x + anchorY * SUN_UP.y + p.z * SUN_UP.z;
    const w = Math.round((p.x * SUN_FWD.x + anchorY * SUN_FWD.y + p.z * SUN_FWD.z) / 4) * 4;
    const su = Math.round(u / texel) * texel;
    const sv = Math.round(v / texel) * texel;

    const prev = lastShadowSnap.current;
    if (prev.su === su && prev.sv === sv && prev.w === w && prev.qHalf === qHalf) {
      return;
    }
    prev.su = su;
    prev.sv = sv;
    prev.w = w;
    prev.qHalf = qHalf;

    const tx = SUN_RIGHT.x * su + SUN_UP.x * sv + SUN_FWD.x * w;
    const ty = SUN_RIGHT.y * su + SUN_UP.y * sv + SUN_FWD.y * w;
    const tz = SUN_RIGHT.z * su + SUN_UP.z * sv + SUN_FWD.z * w;

    targetObj.position.set(tx, ty, tz);
    targetObj.updateMatrixWorld();
    light.position.set(
      tx + SUN_OFFSET.x,
      ty + SUN_OFFSET.y,
      tz + SUN_OFFSET.z,
    );
    // B2 · the sun disc rides the same quantized anchor (see
    // SUN_DISC_DIST above) — the write costs nothing on the frames
    // the snap early-returns.
    const disc = discRef.current;
    if (disc) {
      disc.position.set(
        tx + SUN_DIR.x * SUN_DISC_DIST,
        ty + SUN_DIR.y * SUN_DISC_DIST,
        tz + SUN_DIR.z * SUN_DISC_DIST,
      );
    }

    const cam = light.shadow.camera;
    if (cam.right !== qHalf) {
      cam.left = -qHalf;
      cam.right = qHalf;
      cam.top = qHalf;
      cam.bottom = -qHalf;
      cam.updateProjectionMatrix();
    }
    light.shadow.normalBias = 0.14 * (qHalf / 60);
  });

  return (
    <>
      <primitive object={targetObj} />
      <ambientLight color={hemiSky} intensity={0.08} />
      <hemisphereLight args={[hemiSky, pastelGround, hemiIntensity]} />
      <directionalLight
        ref={lightRef}
        target={targetObj}
        castShadow
        color={warmSun}
        intensity={sunIntensity}
        position={[-210, 106, -135]}
      />
      {/* The colored sky-rim fill opposite the key — dusk and night
          lean on their bounce hardest (§3). */}
      <directionalLight
        color={bounceColor}
        intensity={bounceIntensity}
        position={[155, 56, 110]}
      />
      {/* B2 · the sun itself: a billboard disc 12 km out along the
          light's own direction, with a soft transparent halo for
          its corona. Both ignore fog (like the dome) so the sun
          reads through the haze band; both depth-test against
          islands, so a sky deck crossing the ray eclipses it —
          correct. Tinted per world (discTint/haloTint above). */}
      <group ref={discRef}>
        <mesh geometry={sunDiscGeometry} renderOrder={2}>
          <meshBasicMaterial color={discTint} fog={false} />
        </mesh>
        <mesh geometry={sunHaloGeometry} renderOrder={3}>
          <meshBasicMaterial
            color={haloTint}
            fog={false}
            transparent
            opacity={haloOpacity}
            depthWrite={false}
          />
        </mesh>
      </group>
    </>
  );
}

/** The look pass's air strata — the fog is the dome's own paint,
 *  sampled live: every frame the fog color is re-read at the
 *  camera's eye-line elevation on the dome (the exact band far
 *  terrain fades against), so the 3 km glide falls through the
 *  hour's painted air — sea-level haze at the shore, the rose band
 *  high on the massif — and the horizon can never seam, because
 *  the distant air and the dome behind it are the same sample. One
 *  Color write per frame, no allocations, no shader. */
function AirPaint({ world }: { world: ResolvedWorld }) {
  const stops = useMemo(() => domeStops(world.palette.sky), [world]);
  const haze = useMemo(() => new THREE.Color(world.palette.sky.haze), [world]);
  useFrame(({ camera, scene }) => {
    const fog = scene.fog;
    if (!(fog instanceof THREE.Fog)) return;
    const el = THREE.MathUtils.radToDeg(
      Math.asin(
        THREE.MathUtils.clamp(
          (camera.position.y - DOME_CENTER_Y) / DOME_RADIUS,
          -1,
          1,
        ),
      ),
    );
    domeColor(el, stops, haze, fog.color);
  });
  return null;
}

export default function Scene() {
  // The active world's palette drives everything world-colored
  // here: the dome stops, the fog range, the light colors and the
  // light rig (PAINTED DAY §3) all re-resolve when commitWorldJump
  // flips worldIndex behind the cloud veil.
  const worldIndex = useGameStore((s) => s.worldIndex);
  const world = resolveWorld(worldIndex);
  // The roster slot picks the hour's light rig and sun halo (the
  // §3 tables above SunRig).
  const slot = ((world.index % WORLDS.length) + WORLDS.length) % WORLDS.length;

  // The look pass's IBL, sampled off the authored dome: the
  // hemisphere fill pulls a quarter toward the dome's mid/high band
  // (the sky shadow faces actually see) and the counter-key bounce
  // toward the anti-solar low/mid band — both fills share the
  // hour's sky instead of drifting from it, while the palette's
  // authored values keep their energy.
  const hemiSky = useMemo(() => {
    const P = world.palette;
    return new THREE.Color(P.lights.hemiSky).lerp(
      new THREE.Color(P.sky.mid).lerp(new THREE.Color(P.sky.high), 0.5),
      0.25,
    );
  }, [world]);
  const bounceColor = useMemo(() => {
    const P = world.palette;
    return new THREE.Color(P.lights.bounce).lerp(
      new THREE.Color(P.sky.low).lerp(new THREE.Color(P.sky.mid), 0.6),
      0.22,
    );
  }, [world]);

  return (
    <Canvas
      shadows
      // PAINTED DAY §3: cap device-pixel-ratio at [1.25, 1.75] — −23%
      // pixels at the 2.0 top end (−31% at the 1.5 floor) for a
      // slightly softer image and a real fill-rate win across the
      // whole far field (headroom for the postprocessing pass).
      dpr={[1.25, 1.75]}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        // PAINTED DAY §3 — one nudge up from rev 4's 1.04: the
        // gouache palettes carry more mid-value.
        toneMappingExposure: 1.05,
      }}
      camera={{
        fov: 55,
        near: 0.16,
        far: 42000,
        position: [0, 3005, -99],
      }}
    >
      {/* Pillar 5 — fog paints each hour's depth of field: the
          per-world fogNear/fogFar from the palette (§2); the color
          starts at the world's haze stop and is then re-sampled off
          the dome at the camera's eye line every frame (AirPaint
          above — the look pass's air strata). */}
      <fog
        attach="fog"
        args={[
          world.palette.sky.haze,
          world.palette.sky.fogNear,
          world.palette.sky.fogFar,
        ]}
      />
      <SkyDome world={world} />
      {/* Moonwake's stars + ringed planet (null on the daylight
          hours — their signatures live in the dome shader above). */}
      <SkySignature world={world} />
      {/* The air strata rider — keeps scene.fog sampled off the
          dome at the camera's eye line (see AirPaint above). */}
      <AirPaint world={world} />
      <SunRig
        sunColor={world.palette.lights.sun}
        hemiSky={hemiSky}
        hemiGround={world.palette.lights.hemiGround}
        bounceColor={bounceColor}
        sunIntensity={SUN_INTENSITY[slot]}
        hemiIntensity={HEMI_INTENSITY[slot]}
        bounceIntensity={BOUNCE_INTENSITY[slot]}
        haloOpacity={SUN_HALO_OPACITY[slot]}
        shadowSoftness={SHADOW_SOFTNESS[slot]}
        shadowStrength={SHADOW_STRENGTH[slot]}
      />
      {/* W1 · the painted god rays' per-world uniforms (tint +
          strength) — re-pointed behind the cloud veil on every world
          jump, beside the light rig that owns the hour. */}
      <LightShaftRig world={world} />
      <Physics>
        <KeyboardControls map={keymap}>
          <Chunks />
          <Tunnels />
          <SkyIslands />
          <Props />
          <Pois />
          <Character />
          <Airborne />
          <CameraRig />
        </KeyboardControls>
      </Physics>
      <Water />
      {/* The Cloud-Ring: every world's gate to the next — no
          colliders, flight is authored math (see portal.tsx). */}
      <Portal />
      {/* The world-jump timeline (commit / reveal / end beats). */}
      <WorldJump />
      {/* PAINTED DAY §10 — the varnish: luminance-gated bloom,
          record-sleeve vignette, paper grain (the hand-forceable
          degradation ladder lives in postprocessing.tsx). */}
      <Postprocessing />
    </Canvas>
  );
}
