"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { playerTracking } from "@/lib/player";

const OFFSET = new THREE.Vector3(0, 4, -7);
// Follow smoothing as a time constant (≈ 0.08 per frame at 60 Hz), so
// the feel is frame-rate independent; a large tab-resume delta snaps
// the camera back instead of sweeping.
const SMOOTHING = 5;
// Module-scope scratch — no per-frame allocation.
const target = new THREE.Vector3();

// Smoothed follow camera for the active controller (character or glider).
// Movement input is camera-relative (ecctrl reads the camera's world
// direction), so the fixed offset defines the implicit control frame.
export function CameraRig() {
  useFrame(({ camera }, delta) => {
    target.copy(OFFSET).add(playerTracking.pos);
    camera.position.lerp(target, 1 - Math.exp(-SMOOTHING * delta));
    camera.lookAt(playerTracking.pos);
  });

  return null;
}
