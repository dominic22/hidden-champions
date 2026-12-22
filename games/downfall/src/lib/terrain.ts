// Terrain of Larkfell.
//
// The height function is deliberately invariant under x/z axis flips and the
// (x, z) -> (z, x) swap: every term is a cos(f·x)·cos(f·z) product with one
// frequency per axis, a radial (x² + z²) feature, or an |x|/|z| mirror set.
// The Rapier heightfield collider for this terrain is built from the same
// function; the invariance guarantees collider and visible mesh agree
// regardless of the heights-matrix ordering convention. Keep the invariance
// before adding phases or off-axis features.

import * as THREE from "three";

import { BANDS, PALETTE } from "@/lib/palette";

export const WORLD = {
  /** World extent in metres (x and z). */
  size: 512,
  /** Plane subdivisions per axis — (segments + 1)² height samples. */
  segments: 128,
  /** Paraglider spawn height above sea level. */
  spawnAltitude: 300,
} as const;

/** Deterministic terrain height in metres for a world-space (x, z) point. */
export function terrainHeight(x: number, z: number): number {
  const rolling =
    6 * Math.cos(x * 0.011) * Math.cos(z * 0.011) +
    3.5 * Math.cos(x * 0.026) * Math.cos(z * 0.026) +
    1.8 * Math.cos(x * 0.049) * Math.cos(z * 0.049);

  // Central massif.
  const massif = 26 * Math.exp(-(x * x + z * z) / (95 * 95));

  // Four highland bumps towards the world corners.
  const dx = Math.abs(x) - 150;
  const dz = Math.abs(z) - 150;
  const highlands = 12 * Math.exp(-(dx * dx + dz * dz) / (70 * 70));

  return Math.max(0, rolling + massif + highlands);
}

// Band colors converted once (sRGB hex → linear working space): vertex
// color attributes hold linear values, so raw sRGB floats would render
// washed out (design §0).
const BAND_COLORS = {
  shore: new THREE.Color(PALETTE.terrain.shore),
  grass: new THREE.Color(PALETTE.terrain.grass),
  forest: new THREE.Color(PALETTE.terrain.forest),
  rock: new THREE.Color(PALETTE.terrain.rock),
  snow: new THREE.Color(PALETTE.terrain.snow),
} as const;

/** Height band -> vertex colour for the toon-shaded look. Linear-space
 * floats, ready for the color attribute. */
export function terrainColor(height: number): [number, number, number] {
  const band =
    height < BANDS.shore
      ? BAND_COLORS.shore
      : height < BANDS.grass
        ? BAND_COLORS.grass
        : height < BANDS.forest
          ? BAND_COLORS.forest
          : height < BANDS.rock
            ? BAND_COLORS.rock
            : BAND_COLORS.snow;
  return [band.r, band.g, band.b];
}
