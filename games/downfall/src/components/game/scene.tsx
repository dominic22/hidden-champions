"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { keymap } from "./keymap";
import { Chunks } from "./chunks";
import { SkyIslands } from "./sky-islands";
import { Character } from "./character";
import { Airborne } from "./airborne";
import { CameraRig } from "./camera-rig";
import { Water } from "./water";
import { Props } from "./props";
import { Pois } from "./pois";

const DOME_RADIUS = 2800;

const DOME_STOPS: ReadonlyArray<[number, THREE.Color]> = [
  [52, new THREE.Color(PALETTE.skyZenith)],
  [28, new THREE.Color(PALETTE.skyHigh)],
  [12, new THREE.Color(PALETTE.skyMid)],
  [3, new THREE.Color(PALETTE.skyLow)],
  [0, new THREE.Color(PALETTE.haze)],
];
const DOME_HAZE = new THREE.Color(PALETTE.haze);

function domeColor(elevation: number, out: THREE.Color): THREE.Color {
  if (elevation <= 0) return out.copy(DOME_HAZE);
  for (let i = 0; i < DOME_STOPS.length - 1; i++) {
    const [hi, hiColor] = DOME_STOPS[i];
    const [lo, loColor] = DOME_STOPS[i + 1];
    if (elevation <= hi) {
      return out.lerpColors(loColor, hiColor, (elevation - lo) / (hi - lo));
    }
  }
  return out.copy(DOME_STOPS[0][1]);
}

function SkyDome() {
  const geometry = useMemo(() => {
    const geo = new THREE.SphereGeometry(DOME_RADIUS, 32, 24);
    const position = geo.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const elevation = THREE.MathUtils.radToDeg(
        Math.asin(position.getY(i) / DOME_RADIUS),
      );
      domeColor(elevation, color);
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geo;
  }, []);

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
      <fog attach="fog" args={[PALETTE.haze, 380, 2100]} />
      <SkyDome />
      {/* §2.3 two-tone sunlight + crisp PCF-soft shadow map across Windcrag */}
      <hemisphereLight
        args={[PALETTE.lights.hemiSky, PALETTE.lights.hemiGround, 0.98]}
      />
      <directionalLight
        castShadow
        color={PALETTE.lights.sun}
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
        color={PALETTE.lights.bounce}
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
      <CameraRig />
    </Canvas>
  );
}
