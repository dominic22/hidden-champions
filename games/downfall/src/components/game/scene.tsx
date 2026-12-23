"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";

import { keymap } from "./keymap";
import { playerTracking } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { resolveWorld, type ResolvedWorld } from "@/lib/worlds";
import { Chunks } from "./chunks";
import { SkyIslands } from "./sky-islands";
import { Character } from "./character";
import { Airborne } from "./airborne";
import { CameraRig } from "./camera-rig";
import { Water } from "./water";
import { Props } from "./props";
import { Pois } from "./pois";
import { Portal } from "./portal";
import { WorldJump } from "./world-jump";

const DOME_RADIUS = 2800;

/** Elevation-banded dome gradient (§2.1) — the stops are the active
 *  world's sky, so every world hangs its own sky. */
function domeColor(
  elevation: number,
  stops: ReadonlyArray<readonly [number, THREE.Color]>,
  haze: THREE.Color,
  out: THREE.Color,
): THREE.Color {
  if (elevation <= 0) return out.copy(haze);
  for (let i = 0; i < stops.length - 1; i++) {
    const [hi, hiColor] = stops[i];
    const [lo, loColor] = stops[i + 1];
    if (elevation <= hi) {
      return out.lerpColors(loColor, hiColor, (elevation - lo) / (hi - lo));
    }
  }
  return out.copy(stops[0][1]);
}

function SkyDome({ world }: { world: ResolvedWorld }) {
  const geometry = useMemo(() => {
    const sky = world.palette.sky;
    const stops: ReadonlyArray<readonly [number, THREE.Color]> = [
      [52, new THREE.Color(sky.zenith)],
      [28, new THREE.Color(sky.high)],
      [12, new THREE.Color(sky.mid)],
      [3, new THREE.Color(sky.low)],
      [0, new THREE.Color(sky.haze)],
    ];
    const haze = new THREE.Color(sky.haze);
    const geo = new THREE.SphereGeometry(DOME_RADIUS, 32, 24);
    const position = geo.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const elevation = THREE.MathUtils.radToDeg(
        Math.asin(position.getY(i) / DOME_RADIUS),
      );
      domeColor(elevation, stops, haze, color);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [world]);

  return (
    <mesh geometry={geometry} renderOrder={-1}>
      <meshBasicMaterial
        vertexColors
        side={THREE.BackSide}
        fog={false}
        depthWrite={false}
      />
    </mesh>
  );
}

const SUN_OFFSET = new THREE.Vector3(-210, 106, -135).normalize().multiplyScalar(320);
const SUN_RIGHT = new THREE.Vector3();
const SUN_UP = new THREE.Vector3();
const SUN_FWD = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);

// Build stable orthonormal basis for light-space texel snapping so moving
// the shadow camera with the player never causes shadow edges to shimmer.
SUN_FWD.copy(SUN_OFFSET).normalize().negate();
SUN_RIGHT.crossVectors(SUN_FWD, WORLD_UP).normalize();
SUN_UP.crossVectors(SUN_RIGHT, SUN_FWD).normalize();

function SunRig({
  sunColor,
  hemiSky,
  hemiGround,
  bounceColor,
}: {
  sunColor: string;
  hemiSky: string;
  hemiGround: string;
  bounceColor: string;
}) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const targetObj = useMemo(() => new THREE.Object3D(), []);
  // Warm golden-hour key + soft pastel rose-lavender shadow ground (`low-poly-2.png`)
  const warmSun = useMemo(
    () => new THREE.Color(sunColor).lerp(new THREE.Color("#ffe0ad"), 0.42),
    [sunColor],
  );
  const pastelGround = useMemo(
    () => new THREE.Color(hemiGround).lerp(new THREE.Color("#a88fb8"), 0.45),
    [hemiGround],
  );

  useLayoutEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.shadow.mapSize.set(4096, 4096);
    light.shadow.camera.near = 15;
    light.shadow.camera.far = 620;
    light.shadow.radius = 2.35;
    light.shadow.bias = -0.00008;
  }, []);

  useFrame(() => {
    const light = lightRef.current;
    if (!light) return;

    const p = playerTracking.pos;
    // Tight 60 m frustum (~2.9 cm texels!) up close on the ground so buildings,
    // bridges, and character cast razor-clean shadows; expands smoothly aloft.
    const altFactor = THREE.MathUtils.clamp((p.y - 40) / 260, 0, 1);
    const half = THREE.MathUtils.lerp(60, 215, altFactor);
    const qHalf = Math.round(half / 20) * 20;
    const texel = (qHalf * 2) / 4096;

    // Track player altitude up to y=220 m so high Sky Islands stay centered in frustum!
    const anchorY = THREE.MathUtils.clamp(p.y * 0.72, 0, 220);
    const u = p.x * SUN_RIGHT.x + anchorY * SUN_RIGHT.y + p.z * SUN_RIGHT.z;
    const v = p.x * SUN_UP.x + anchorY * SUN_UP.y + p.z * SUN_UP.z;
    const w = p.x * SUN_FWD.x + anchorY * SUN_FWD.y + p.z * SUN_FWD.z;
    const su = Math.round(u / texel) * texel;
    const sv = Math.round(v / texel) * texel;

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

    const cam = light.shadow.camera;
    if (cam.right !== qHalf) {
      cam.left = -qHalf;
      cam.right = qHalf;
      cam.top = qHalf;
      cam.bottom = -qHalf;
      cam.updateProjectionMatrix();
    }
    // Generous normalBias eliminates grazing-angle rock & wall self-shadow acne at all altitudes!
    light.shadow.normalBias = 0.14 * (qHalf / 60);
  });

  return (
    <>
      <primitive object={targetObj} />
      <ambientLight color={hemiSky} intensity={0.08} />
      <hemisphereLight args={[hemiSky, pastelGround, 0.62]} />
      <directionalLight
        ref={lightRef}
        target={targetObj}
        castShadow
        color={warmSun}
        intensity={3.45}
        position={[-210, 106, -135]}
      />
      {/* Subtle cool sky shadow rim fill opposite the golden-hour sun (`low-poly-3.png`) */}
      <directionalLight
        color={bounceColor}
        intensity={0.18}
        position={[155, 56, 110]}
      />
    </>
  );
}

export default function Scene() {
  // The active world's palette drives everything world-colored here
  // (plan Task 5): the dome stops, the fog, and the light colors all
  // re-resolve when commitWorldJump flips worldIndex behind the
  // cloud veil.
  const worldIndex = useGameStore((s) => s.worldIndex);
  const world = resolveWorld(worldIndex);
  const L = world.palette.lights;

  return (
    <Canvas
      shadows
      dpr={[1.5, 2]}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.04,
      }}
      camera={{
        fov: 55,
        near: 0.5,
        far: 4000,
        position: [0, 140, 220],
      }}
    >
      <fog attach="fog" args={[world.palette.sky.haze, 780, 2550]} />
      <SkyDome world={world} />
      <SunRig
        sunColor={L.sun}
        hemiSky={L.hemiSky}
        hemiGround={L.hemiGround}
        bounceColor={L.bounce}
      />
      <Physics>
        <KeyboardControls map={keymap}>
          {/* The endless archipelago: chunk-streamed terrain builds
              around the player (tiered LOD + colliders on the
              near ring, see chunks.tsx). */}
          <Chunks />
          <SkyIslands />
          <Props />
          <Pois />
          <Character />
          <Airborne />
        </KeyboardControls>
      </Physics>
      <Water />
      {/* The Cloud-Ring: every world's gate to the next — no
          colliders, flight is authored math (see portal.tsx). */}
      <Portal />
      {/* The world-jump timeline (commit / reveal / end beats). */}
      <WorldJump />
      <CameraRig />
    </Canvas>
  );
}
