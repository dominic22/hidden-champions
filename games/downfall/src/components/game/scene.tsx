"use client";

import { Canvas } from "@react-three/fiber";
import { Sky, KeyboardControls } from "@react-three/drei";
import { Physics } from "@react-three/rapier";

import { keymap } from "./keymap";
import { Terrain } from "./terrain";
import { Character } from "./character";
import { Glider } from "./glider";
import { CameraRig } from "./camera-rig";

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
      <fog attach="fog" args={["#bfd6ec", 300, 1600]} />
      <Sky />
      <ambientLight intensity={1.1} />
      <directionalLight position={[120, 200, 80]} intensity={1.6} />
      <Physics>
        <KeyboardControls map={keymap}>
          <Terrain />
          {/* Both self-gate on the game phase from the store. */}
          <Character />
          <Glider />
        </KeyboardControls>
      </Physics>
      <CameraRig />
    </Canvas>
  );
}
