"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { keymap } from "./keymap";
import { Terrain } from "./terrain";
import { Character } from "./character";
import { Airborne } from "./airborne";
import { CameraRig } from "./camera-rig";
import { Water } from "./water";
import { Props } from "./props";
import { Pois } from "./pois";

// The authored sky (design §3.1): a vertex-colored gradient dome replaces
// the Preetham sky — the camera always looks ~30° down (offset (0, 4, -7)),
// so the visible "sky" is the dome's below-horizon band, held exactly at the
// fog color so fogged world, sea, and dome melt with no seam. A shader sky
// can't guarantee that hex; this one is exact.
const DOME_RADIUS = 2800;

// Elevation stops in degrees (design §3.1): dusk-blue zenith down to the
// golden glow, then held at the haze from the horizon down — the horizon of
// the world and the HUD's backdrop.
const DOME_STOPS: ReadonlyArray<[number, THREE.Color]> = [
  [50, new THREE.Color(PALETTE.domeZenith)],
  [30, new THREE.Color(PALETTE.domeHigh)],
  [14, new THREE.Color(PALETTE.domeMid)],
  [7, new THREE.Color(PALETTE.domeGlow)],
  [3, new THREE.Color(PALETTE.domeLow)],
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
      dpr={[1, 2]}
      camera={{
        fov: 55,
        near: 0.5,
        far: 4000,
        position: [0, 140, 220],
      }}
    >
      <fog attach="fog" args={[PALETTE.haze, 300, 1800]} />
      <SkyDome />
      <ambientLight color={PALETTE.lights.ambient} intensity={1.15} />
      {/* Low warm sun, front-right of the spawn glide; the cool counter-light
          models the dusk sky's fill so shaded sides read blue, not dead. */}
      <directionalLight
        color={PALETTE.lights.sun}
        intensity={1.55}
        position={[150, 40, 60]}
      />
      <directionalLight
        color={PALETTE.lights.bounce}
        intensity={0.4}
        position={[-160, 35, -70]}
      />
      <Physics>
        <KeyboardControls map={keymap}>
          <Terrain />
          {/* Both self-gate on the game phase from the store. */}
          <Character />
          <Airborne />
        </KeyboardControls>
      </Physics>
      {/* The sea mounts outside <Physics>: no collider, and it sits below
          the 2 m landing clearance. */}
      <Water />
      {/* Props and POIs are visual-only (no colliders): the glider lands
          analytically on the heightfield and the character walks it. */}
      <Props />
      <Pois />
      <CameraRig />
    </Canvas>
  );
}
