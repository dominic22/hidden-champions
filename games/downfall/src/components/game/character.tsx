"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Ecctrl, type EcctrlHandle } from "ecctrl";

import { playerTracking } from "@/lib/player";
import { terrainHeight } from "@/lib/terrain";

export function Character() {
  const ecctrl = useRef<EcctrlHandle>(null);

  useFrame(() => {
    // Mirror the live position into the shared tracking object for the
    // camera rig — reading the handle avoids re-rendering per frame.
    if (ecctrl.current) {
      playerTracking.pos.copy(ecctrl.current.currPos);
      playerTracking.speed = ecctrl.current.moveSpeed;
    }
  });

  return (
    <Ecctrl
      ref={ecctrl}
      position={[0, terrainHeight(0, 0) + 2, 0]}
      maxWalkVel={4.5}
      maxRunVel={8}
      jumpVel={7}
      enableToggleRun={false}
    >
      {/* Placeholder body — replaced by a real model later. */}
      <mesh position={[0, 0.15, 0]} castShadow>
        <capsuleGeometry args={[0.3, 0.6, 8, 16]} />
        <meshToonMaterial color="#e05656" />
      </mesh>
      <mesh position={[0, 0.75, 0]}>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshToonMaterial color="#f2d6b8" />
      </mesh>
    </Ecctrl>
  );
}
