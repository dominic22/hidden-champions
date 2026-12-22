"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { Ecctrl, type EcctrlHandle } from "ecctrl";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";

export function Character() {
  const ecctrl = useRef<EcctrlHandle>(null);
  const phase = useGameStore((s) => s.phase);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const landingPoint = useGameStore((s) => s.landingPoint);
  const [, getKeys] = useKeyboardControls();
  const glidePressed = useRef(false);
  const lastHud = useRef({ alt: -1, spd: -1 });

  useFrame(() => {
    const handle = ecctrl.current;
    if (menuOpen || phase !== "grounded" || !handle) return;

    // Mirror the live position into the shared tracking object for the
    // camera rig — reading the handle avoids re-rendering per frame.
    playerTracking.pos.copy(handle.currPos);
    playerTracking.speed = handle.moveSpeed;

    // HUD values, integer-throttled (no per-frame renders).
    const alt = Math.round(handle.currPos.y);
    const spd = Math.round(handle.moveSpeed);
    if (alt !== lastHud.current.alt || spd !== lastHud.current.spd) {
      lastHud.current.alt = alt;
      lastHud.current.spd = spd;
      useGameStore.getState().setHud(alt, spd);
    }

    // F while airborne re-opens the canopy (edge-detected).
    const pressed = !!getKeys().glide;
    if (pressed && !glidePressed.current && !handle.isOnGround) {
      const euler = new THREE.Euler().setFromQuaternion(handle.currQuat);
      useGameStore
        .getState()
        .deployGlide(
          handle.currPos.clone().add(new THREE.Vector3(0, 2, 0)),
          euler.y,
        );
    }
    glidePressed.current = pressed;
  });

  if (phase !== "grounded") return null;

  return (
    <Ecctrl
      ref={ecctrl}
      position={[landingPoint.x, landingPoint.y, landingPoint.z]}
      maxWalkVel={4.5}
      maxRunVel={8}
      jumpVel={7}
      enableToggleRun={false}
      enable={!menuOpen}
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
