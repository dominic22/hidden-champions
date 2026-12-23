// Single source of truth for Windcrag's colors (design rev 2,
// .opencode/design/downfall-world/design.md §2): sky/water §2.1, faceted
// terrain §2.2, lights §2.3, character & gear §2.4, landmarks & props §2.5.
import * as THREE from "three";

export const PALETTE = {
  /** Terrain (§2.2 — slope + elevation rules, per flat face). */
  terrain: {
    cliffSlate: "#d2cfe0",
    cliffHigh: "#efedf6",
    trail: "#b86443",
    sand: "#ead5a7",
    meadow: "#72b650",
    terrace: "#a4b856",
    ochreShelf: "#cab06a",
    snow: "#fafbff",
  },
  /** Sky & water (§2.1). `haze` is the fog color — the HUD's backdrop. */
  skyZenith: "#1b5ca8",
  skyHigh: "#3582d0",
  skyMid: "#66b3ea",
  skyLow: "#9cd7f5",
  /** Cool atmospheric haze (§2.1): fog + the dome's below-horizon band. */
  haze: "#c4e7f8",
  waterDeep: "#199ab0",
  waterShallow: "#56cfd6",
  /** Lights (§2.3): hemisphere fill, golden sun, cove rim bounce. */
  lights: {
    hemiSky: "#a4c8f8",
    hemiGround: "#7d769b",
    sun: "#fff1cf",
    bounce: "#6fd4dc",
  },
  /** The Skyfarer & aerial gear (§2.4). */
  character: {
    hood: "#c84b39",
    tunic: "#267388",
    canvas: "#f2e5cb",
    featherTeal: "#1f6670",
    featherRust: "#c84b39",
    sparWood: "#7d4e2d",
    rope: "#e4d7be",
    brass: "#d19b3e",
    goggleLens: "#6ce5ee",
    pants: "#5d412f",
    boots: "#39251b",
    skin: "#efb98c",
    wind: "#eef9ff",
  },
  /** Landmarks & world props (§2.5 + §4.4 boulders). */
  landmarks: {
    bastionStone: "#aba7c2",
    terracottaRoof: "#df7953",
    pennantBlue: "#2b6cb8",
    timber: "#9a5f39",
    latticeOrange: "#cf7136",
    plaster: "#ecdec6",
    ember: "#ff8e3c",
    treeEmerald: "#56a344",
    treeOchre: "#d5a74c",
    umbrellaGreen: "#468e45",
    trunk: "#694933",
    cloudWhite: "#f7fbff",
    boulderSlate: "#9e9bb4",
    boulderSand: "#d2be99",
  },
} as const;

// Shared smooth ramp fallback (legacy compatibility) + primary low-poly
// diorama PBR material factory (`low-poly-2.png`, `low-poly-3.png`):
// velvety matte flat-shaded polygons (`flatShading: true`, high roughness,
// zero 4-band NearestFilter cel-stepping).
const ramp = new THREE.DataTexture(
  new Uint8Array([112, 168, 218, 255]),
  4,
  1,
  THREE.RedFormat,
);
ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
ramp.colorSpace = THREE.NoColorSpace;
ramp.needsUpdate = true;
export const gradientMap = ramp;

// Three.js 0.186+ `PCFShadowMap` (`three.module.js` strips comments & blank
// lines) rotates 5 Vogel taps per pixel via `interleavedGradientNoise(gl_FragCoord.xy)`,
// causing screen-space pixelated stipple on walls & low-poly facets. Patch
// `ShaderChunk.shadowmap_pars_fragment` once via whitespace-agnostic regex to a
// deterministic, zero-noise 3x3 Tent B-spline hardware-PCF kernel (36 bilinear
// comparisons, zero `gl_FragCoord` noise -> smooth studio shadows).
const PCF_SMOOTH_BSPLINE = `float dx = radius;
float dy = radius;
vec2 uv = shadowCoord.xy;
float zRef = shadowCoord.z;
shadow = (
	texture( shadowMap, vec3( uv + vec2( -dx, -dy ), zRef ) ) +
	texture( shadowMap, vec3( uv + vec2( 0.0, -dy ), zRef ) ) * 2.0 +
	texture( shadowMap, vec3( uv + vec2(  dx, -dy ), zRef ) ) +
	texture( shadowMap, vec3( uv + vec2( -dx, 0.0 ), zRef ) ) * 2.0 +
	texture( shadowMap, vec3( uv,                    zRef ) ) * 4.0 +
	texture( shadowMap, vec3( uv + vec2(  dx, 0.0 ), zRef ) ) * 2.0 +
	texture( shadowMap, vec3( uv + vec2( -dx,  dy ), zRef ) ) +
	texture( shadowMap, vec3( uv + vec2( 0.0,  dy ), zRef ) ) * 2.0 +
	texture( shadowMap, vec3( uv + vec2(  dx,  dy ), zRef ) )
) * 0.0625;`;

THREE.ShaderChunk.shadowmap_pars_fragment =
  THREE.ShaderChunk.shadowmap_pars_fragment.replace(
    /float\s+phi\s*=\s*interleavedGradientNoise\s*\([\s\S]*?\)\s*\*\s*0\.2\s*;/,
    PCF_SMOOTH_BSPLINE,
  );

export function createLowPolyMaterial(
  params: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    flatShading: true,
    roughness: 0.88,
    metalness: 0.02,
    ...params,
  });
}
