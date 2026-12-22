"use client";

import { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { KeyboardControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";
import * as THREE from "three";

import { PALETTE } from "@/lib/palette";
import { keymap } from "./keymap";
import { Terrain } from "./terrain";
import { SkyIslands } from "./sky-islands";
import { Character } from "./character";
import { Airborne } from "./airborne";
import { CameraRig } from "./camera-rig";
import { Water } from "./water";
import { Props } from "./props";

// The authored sky (design §2.1): a vertex-colored gradient dome replaces
// the Preetham sky — the camera looks down through the flight phases, so
// the visible "sky" is the dome's mid band; the below-horizon band is
// held exactly at the fog color so fogged world, sea, and dome melt with
// no seam. A shader sky can't guarantee that hex; this one is exact.
const DOME_RADIUS = 2800;

// Elevation stops in degrees (§2.1): deep azure zenith down through crisp
// mid-morning cerulean to the bright cyan horizon band, then held at the
// cool haze from the horizon down — the horizon of the world and the
// HUD's backdrop.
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
      {/* §2.3 two-tone sunlight: the hemisphere fill tints shaded facets
          cool blue-lavender instead of dead grey; the golden sun rakes
          across the N–S canyon so east-facing walls glow warm cream-gold
          and west-facing facets sit in crisp lavender shadow. */}
      <hemisphereLight
        args={[PALETTE.lights.hemiSky, PALETTE.lights.hemiGround, 0.95]}
      />
      <directionalLight
        color={PALETTE.lights.sun}
        intensity={1.65}
        position={[-160, 125, 70]}
      />
      {/* Cove rim bounce (§2.3): subtle turquoise water bounce on the
          underside of the glider, jumpsuit, and bridge planks. */}
      <directionalLight
        color={PALETTE.lights.bounce}
        intensity={0.28}
        position={[80, 30, 180]}
      />
      <Physics>
        <KeyboardControls map={keymap}>
          <Terrain />
          {/* Sky islands mount inside <Physics>: their deck cuboids are
              the only island colliders — the grounded character walks
              the decks, and airborne landings on them are analytic via
              lib surfaceHeight. */}
          <SkyIslands />
          {/* Props carry their own fixed colliders (trunk cylinders +
              boulder cuboids, see props.tsx) — inside <Physics> so the
              grounded character walks around trees and boulders; the
              airborne glide is authored math and never sees them. */}
          <Props />
          {/* Both self-gate on the game phase from the store. */}
          <Character />
          <Airborne />
        </KeyboardControls>
      </Physics>
      {/* The sea mounts outside <Physics>: no collider. It sits at 2.4 m —
          above the 2 m landing clearance over the flooded riverbed, so
          analytic landings there mount at terrainHeight + 1 and the
          character wades (by design, no fail state). */}
      <Water />
      {/* The rev-1 landmark set (beacon/hamlet/great tree) is gone —
          it never belonged to the rev-2 world and the sheer-terrace
          retune left its footprints visibly floating. The six rev-2
          landmarks (plan windcrag-rev2, Tasks 8–9) replace them. */}
      <CameraRig />
    </Canvas>
  );
}
