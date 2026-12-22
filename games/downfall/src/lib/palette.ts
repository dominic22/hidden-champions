// Single source of truth for Windcrag's colors. Rev 2 (design
// .opencode/design/downfall-world/design.md §2): sky/water §2.1, faceted
// terrain §2.2, lights §2.3, character & gear §2.4, landmarks & props §2.5
// (+ §4.4 boulders). Rev-1 keys still feeding shipped consumers are pruned
// in the cleanup task.
import * as THREE from "three";

export const PALETTE = {
  /** Terrain (§2.2 — slope + elevation rules, per flat face). */
  terrain: {
    cliffSlate: "#8e8ca6",
    cliffHigh: "#b6b4c7",
    trail: "#b86443",
    sand: "#ead5a7",
    meadow: "#72b650",
    terrace: "#a4b856",
    ochreShelf: "#cab06a",
    snow: "#f4f6fb",
    /** Rev-1 keys — dead since the terrain task; pruned in the cleanup. */
    shore: "#e8d3a4",
    grass: "#a3b264",
    forest: "#4f7350",
    rock: "#8a7568",
  },
  /** Sky & water (§2.1). `haze` is the fog color — the HUD's backdrop. */
  skyZenith: "#1b5ca8",
  skyHigh: "#3582d0",
  skyMid: "#66b3ea",
  skyLow: "#9cd7f5",
  waterDeep: "#199ab0",
  waterShallow: "#56cfd6",
  /** Rev-1 keys, flipped to §2.1 with the sky task. */
  sea: "#418f92",
  haze: "#d8a271",
  domeLow: "#e8ae76",
  domeGlow: "#f7bd88",
  domeMid: "#b39ec8",
  domeHigh: "#6d7fb0",
  domeZenith: "#45608e",
  /** Lights (§2.3). */
  lights: {
    hemiSky: "#a4c8f8",
    hemiGround: "#7d769b",
    /** Rev-1 keys, flipped to §2.3 with the sky task. */
    ambient: "#dfe6f0",
    sun: "#ffdcae",
    bounce: "#9db8d8",
  },
  /** Pilot colorway (§2.5). */
  pilot: {
    jacket: "#2e4a62",
    pants: "#7a5c40",
    boots: "#3a2e26",
    backpack: "#b0562f",
    bedroll: "#7a5c40",
    cap: "#e89b4f",
    skin: "#edb98a",
  },
  /** Canopy (§2.6). */
  canopy: {
    sail: "#c9552e",
    cream: "#f2e2c4",
    tip: "#1d5f5c",
    lines: "#cbbfa8",
    riser: "#3a2e26",
  },
  /** Wingsuit membranes (aerial design §4.7) — the suit is sewn from
   *  the same sailcloth as the glider: one flight kit. */
  wingsuit: {
    membrane: "#f2e2c4", // = canopy.cream
    spar: "#d19b3e", // NEW: brass-amber — deeper than the HUD glow #ffd98a
    chevron: "#1d5f5c", // = canopy.tip
    scallop: "#c9552e", // = canopy.sail
    web: "#1d5f5c", // = canopy.tip
    webNotch: "#c9552e", // = canopy.sail
  },
  /** Props (§2.7). */
  props: {
    coniferFoliage: "#3d6b4a",
    trunk: "#5a4634",
    boulder: "#9c8a76",
    cloud: "#f6e7d2",
  },
  /** Points of interest (§2.8) — rev-1 keys, replaced by the landmark
   *  tasks. */
  poi: {
    beaconStone: "#d9c3a8",
    terracotta: "#b0562f",
    lantern: "#ffb545",
    cottageWalls: "#e6d5b8",
    cottageDoors: "#3a2e26",
    pier: "#8a6b4a",
    greatTreeCanopy: "#3a6b45",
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

/** Height-band thresholds in metres (§2.2) — terrainColor and prop
 * placement share these. */
export const BANDS = { shore: 2.5, grass: 12, forest: 22, rock: 30 } as const;

// One shared 4-step toon ramp for all NEW materials (water, pilot, canopy,
// props, POIs). The terrain deliberately keeps three's default ramp —
// crisper band separation from altitude (§2.9). Gradient maps must not be
// color-converted.
const ramp = new THREE.DataTexture(
  new Uint8Array([110, 170, 218, 255]),
  4,
  1,
  THREE.RedFormat,
);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.colorSpace = THREE.NoColorSpace;
ramp.needsUpdate = true;
export const gradientMap = ramp;
