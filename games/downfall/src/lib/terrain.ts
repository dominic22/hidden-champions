// Terrain of the test world.
//
// The height function is deliberately invariant under x/z axis flips and the
// (x, z) -> (z, x) swap: every term is a cos(f·x)·cos(f·z) product with one
// frequency per axis, a radial (x² + z²) feature, or an |x|/|z| mirror set.
// The Rapier heightfield collider for this terrain is built from the same
// function; the invariance guarantees collider and visible mesh agree
// regardless of the heights-matrix ordering convention. Keep the invariance
// before adding phases or off-axis features.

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

/** Height band -> vertex colour for the toon-shaded look. */
export function terrainColor(height: number): [number, number, number] {
  if (height < 2.5) return [0.76, 0.68, 0.5]; // shore
  if (height < 12) return [0.35, 0.55, 0.32]; // grass
  if (height < 22) return [0.24, 0.42, 0.27]; // forest
  if (height < 30) return [0.45, 0.42, 0.4]; // rock
  return [0.92, 0.94, 0.97]; // snow
}
