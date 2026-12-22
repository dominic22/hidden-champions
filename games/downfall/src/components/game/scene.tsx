"use client";

import { Canvas } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import { Physics } from "@react-three/rapier";

import { Terrain } from "./terrain";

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
      onCreated={({ camera }) => camera.lookAt(0, 20, 0)}
    >
      <fog attach="fog" args={["#bfd6ec", 300, 1600]} />
      <Sky />
      <ambientLight intensity={1.1} />
      <directionalLight position={[120, 200, 80]} intensity={1.6} />
      <Physics>
        <Terrain />
      </Physics>
    </Canvas>
  );
}
