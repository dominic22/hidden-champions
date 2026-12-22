"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";

import { keymap } from "./keymap";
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
      shadows="soft"
      dpr={[1, 2]}
      camera={{
        fov: 55,
        near: 0.5,
        far: 4000,
        position: [0, 140, 220],
      }}
    >
      <fog attach="fog" args={[world.palette.sky.haze, 380, 2100]} />
      <SkyDome world={world} />
      {/* §2.3 two-tone sunlight + crisp PCF-soft shadow map across Windcrag */}
      <hemisphereLight args={[L.hemiSky, L.hemiGround, 0.98]} />
      <directionalLight
        castShadow
        color={L.sun}
        intensity={1.68}
        position={[-160, 145, 75]}
        shadow-mapSize={[4096, 4096]}
        shadow-radius={3}
        shadow-camera-left={-265}
        shadow-camera-right={265}
        shadow-camera-top={265}
        shadow-camera-bottom={-265}
        shadow-camera-near={10}
        shadow-camera-far={720}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      />
      {/* Cove rim bounce (§2.3): turquoise water lift on undersides */}
      <directionalLight
        color={L.bounce}
        intensity={0.32}
        position={[80, 30, 180]}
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
