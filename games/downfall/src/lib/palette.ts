// Single source of truth for world-0 (Firstlight) constants + the
// shared gear/landmark tones (PAINTED DAY redesign,
// .opencode/design/downfall-webgl-redesign/design.md §7 gear,
// §8 landmark/portal rules; world-0 band values = §2 Firstlight).
// Per-world values live in lib/worlds.ts; this module carries the
// world-0/character/landmark constants that predate the per-world
// schema and the day-neutral gear wardrobe (one wardrobe for the
// whole day — readable against all five light hours).
import * as THREE from "three";

export const PALETTE = {
  /** Terrain (§2 Firstlight — the rose dawn's authored island bands;
   *  faceColor itself reads the per-world palette via lib/terrain's
   *  `C` map — these constants feed the world-0 scatter lib/props). */
  terrain: {
    cliffSlate: "#9c93a8",
    cliffHigh: "#cfc4cf",
    trail: "#a5766a",
    sand: "#e3cfaf",
    meadow: "#8aa06a",
    terrace: "#9aa273",
    ochreShelf: "#c4a878",
    snow: "#f7f2ec",
  },
  /** Sky & water (§2 Firstlight). `haze` is the fog color — the HUD's
   *  backdrop. Per-world fog RANGE now lives in worlds.ts
   *  (`sky.fogNear/fogFar`). */
  skyZenith: "#5c5478",
  skyHigh: "#836f96",
  skyMid: "#d99a92",
  skyLow: "#f2c2a0",
  /** Warm dawn milk (§2.1): fog + the dome's below-horizon band. */
  haze: "#f3ddc8",
  waterDeep: "#5c8a90",
  waterShallow: "#b8ccc0",
  // Sea foam is PER-WORLD now (design §5): world.palette.water.foam.
  // Consumers: components/game/water.tsx's foam triangles +
  // lib/props.ts's shore-foam scatter. No static world-0 constant.
  /** Lights (§2 Firstlight): hemisphere fill, low peach sun, cove rim
   *  bounce. Intensities live in scene.tsx (design §3 light rig). */
  lights: {
    hemiSky: "#e8c8c0",
    hemiGround: "#8a7f80",
    sun: "#ffd9b0",
    bounce: "#d9a8a0",
  },
  /** The downhill rider & aerial gear — one wardrobe for the whole
   *  day. The skater kit is the street silhouette; canopy and wingsuit
   *  keep the slate/paper gear tones. */
  character: {
    hood: "#cf8c45", // marigold — canopy accent, kept for gear
    tunic: "#46506a", // slate — canopy outer cells
    canvas: "#efe3cc", // paper-canvas, shoe soles
    featherTeal: "#7fa8a8",
    featherRust: "#cf8c45",
    sparWood: "#7a5236",
    rope: "#ded2b8",
    brass: "#c8a45c",
    goggleLens: "#9ad4d8",
    sweat: "#8d847c", // oversized warm-grey sweatshirt
    sweatDark: "#6f6862", // collar, cuffs, hem rib
    cap: "#6a635c", // grey baseball cap
    pants: "#2a2c31", // baggy charcoal
    boots: "#1a1c20", // dark skate shoes
    leather: "#232630", // canopy straps — kept off the shoe hex
    hair: "#2c3040",
    skin: "#e8b08e",
    wind: "#f2ecdf",
    boardDeck: "#a67c4e",
    grip: "#3a3f4e",
    rail: "#2c3040",
    sailSeam: "#74869e",
    suitSlate: "#4a5470",
  },
  /** Landmarks & world props (§8 re-dress rule, mapped to Firstlight:
   *  stone = cliffSlate, roofs & trim = trees.accent, pennants &
   *  cloth = lights.bounce, timber & trunk = trailEdge, plaster =
   *  sand, ember/lantern glow = trees.accent, outcrops = cliffDeep /
   *  cliffWarm, clouds = paper). */
  landmarks: {
    bastionStone: "#9c93a8", // = cliffSlate
    bastionStoneLight: "#cfc4cf", // = cliffHigh (§8 stone pair — sunlit quoins & copings)
    bastionStoneDark: "#6e6580", // = cliffDeep (shadow courses, plinths & outcrops)
    terracottaRoof: "#c9a06a", // = trees.accent (dry gold trim)
    pennantBlue: "#d9a8a0", // = lights.bounce (dawn rose cloth)
    timber: "#855f56", // = trailEdge
    latticeOrange: "#c9a06a", // = trees.accent
    plaster: "#e3cfaf", // = sand
    ember: "#c9a06a", // = trees.accent (dawn lantern gold)
    treeEmerald: "#7c9464", // = trees.canopy (sage)
    treeOchre: "#c9a06a", // = trees.accent (dry gold brush)
    umbrellaGreen: "#7c9464", // = trees.canopy
    trunk: "#855f56", // = trailEdge (all wood reads one tone)
    cloudWhite: "#f2ecdf", // paper clouds (§6 — not glowing ones)
    boulderSlate: "#6e6580", // = cliffDeep (outcrops)
    boulderSand: "#b3a099", // = cliffWarm (outcrops)
  },
  /** The Cloud-Ring portal (§8): the ring is the marigold accent in
   *  every world — the one thing besides sun/moon/night-foam that
   *  clears the bloom threshold (portal.tsx wires emissive 1.2). */
  portal: {
    ribbon: "#f0bc66", // runes + light-ribbon — the "cassette label"
    brass: "#c8a45c", // studs (character.brass, restated for the ring)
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
  // PAINTED DAY §4 "gouache, not candy": matte paper everywhere —
  // full roughness, zero metalness. `flatShading: true` stays: the
  // facet is the brushstroke.
  return new THREE.MeshStandardMaterial({
    flatShading: true,
    roughness: 1.0,
    metalness: 0,
    ...params,
  });
}
