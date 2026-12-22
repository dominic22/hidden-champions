import * as THREE from "three";

// Per-frame player tracking, shared between the active controller (ecctrl or
// glider) and the camera rig. Kept outside React state: the position changes
// every frame and must not trigger re-renders.
export const playerTracking = {
  /** Player position in world space, updated by the active controller. */
  pos: new THREE.Vector3(0, 0, 0),
  /** Horizontal speed in m/s, written by the grounded controller and read
   * by the pilot's stride each frame — still outside React state. */
  moveSpeed: 0,
};
