// Single source of truth for Windcrag's colors (design rev 2,
// .opencode/design/downfall-world/design.md §2): sky/water §2.1, faceted
// terrain §2.2, lights §2.3, character & gear §2.4, landmarks & props §2.5.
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

// Shared 4-step cel/toon ramp across world, water, character, gear, and POIs.
const ramp = new THREE.DataTexture(
  new Uint8Array([112, 168, 218, 255]),
  4,
  1,
  THREE.RedFormat,
);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.colorSpace = THREE.NoColorSpace;
ramp.needsUpdate = true;
export const gradientMap = ramp;
