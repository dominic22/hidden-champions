import * as THREE from "three";

// Per-frame player tracking, shared between the active controller (ecctrl or
// glider) and the camera/HUD. Kept outside React state: values change every
// frame and must not trigger re-renders.
export const playerTracking = {
  /** Player position in world space, updated by the active controller. */
  pos: new THREE.Vector3(0, 0, 0),
  /** Player speed in m/s, updated by the active controller. */
  speed: 0,
};
