"use client";

import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

import { playerTracking } from "@/lib/player";

const OFFSET = new THREE.Vector3(0, 4, -7);
// Base follow smoothing as a time constant (≈ 0.08 per frame at 60 Hz),
// so the feel is frame-rate independent; a large tab-resume delta snaps
// the camera back instead of sweeping. Scaled up with speed (up to
// 1.6× at jumpsuit's 36 m/s) so faster flight doesn't leave the pilot
// drifting toward the frame edge — gliding and grounded are identical
// to a fixed k of 5.
const SMOOTHING = 5;
const SMOOTHING_MAX = 1.6;
// Module-scope scratch — no per-frame allocation.
const target = new THREE.Vector3();

// Smoothed follow camera for the active controller (character or flight).
// Movement input is camera-relative (ecctrl reads the camera's world
// direction), so the fixed offset defines the implicit control frame.
export function CameraRig() {
  useFrame(({ camera }, delta) => {
    const k =
      SMOOTHING *
      THREE.MathUtils.clamp(playerTracking.moveSpeed / 24, 1, SMOOTHING_MAX);
    target.copy(OFFSET).add(playerTracking.pos);
    camera.position.lerp(target, 1 - Math.exp(-k * delta));
    camera.lookAt(playerTracking.pos);
  });

  return null;
}
