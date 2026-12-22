"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { playerTracking } from "@/lib/player";

const OFFSET = new THREE.Vector3(0, 4, -7);
const LERP = 0.08;

// Smoothed follow camera for the active controller (character or glider).
// Movement input is camera-relative (ecctrl reads the camera's world
// direction), so the fixed offset defines the implicit control frame.
export function CameraRig() {
  useFrame(({ camera }) => {
    const target = OFFSET.clone().add(playerTracking.pos);
    camera.position.lerp(target, LERP);
    camera.lookAt(playerTracking.pos);
  });

  return null;
}
