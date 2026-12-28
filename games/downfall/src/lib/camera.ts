import type { GamePhase } from "./store";

// Elevation in radians. Positive looks down. Keep pitch input relative to
// the phase so that opening a canopy doesn't overwrite a manual orbit.
export const PHASE_HOME = {
  grounded: { distance: 5.3, pitch: 0.28, fov: 54, lift: 0.82 },
  gliding: { distance: 8.2, pitch: 0.36, fov: 60, lift: 0.28 },
  falling: { distance: 8.4, pitch: 0.7, fov: 64, lift: -0.18 },
  jumpsuit: { distance: 7.0, pitch: 0.48, fov: 68, lift: -0.12 },
} satisfies Record<GamePhase, { distance: number; pitch: number; fov: number; lift: number }>;

export const cameraOrbit = { yaw: 0, pitch: 0, freeLook: 0 };

export function orbitBy(dx: number, dy: number) {
  cameraOrbit.yaw += dx * 0.0025;
  cameraOrbit.pitch = Math.max(-1.25, Math.min(1.25, cameraOrbit.pitch + dy * 0.0025));
  cameraOrbit.freeLook = 2.8;
}

export function followHeading(heading: number, dt: number, strength: number) {
  cameraOrbit.freeLook = Math.max(0, cameraOrbit.freeLook - dt);
  if (cameraOrbit.freeLook > 0 || !strength) return;
  const diff = -heading - cameraOrbit.yaw;
  cameraOrbit.yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) *
    (1 - Math.exp(-6 * dt * strength));
}
