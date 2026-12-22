// Single source of truth for Windcrag's colors + height-band thresholds.
// terrainColor (terrain.ts) and the prop placement rules (props.ts) share
// BANDS; every world hex lives here so the design's palette table diffs
// against this module (design: .opencode/design/downfall-world/design.md §2).
import * as THREE from "three";

export const PALETTE = {
  /** Terrain height bands (§2.2). */
  terrain: {
    shore: "#e8d3a4",
    grass: "#a3b264",
    forest: "#4f7350",
    rock: "#8a7568",
    snow: "#f5eee2",
  },
  /** Sea & sky (§2.3). `haze` is the fog color — the HUD's backdrop. */
  sea: "#418f92",
  haze: "#d8a271",
  domeLow: "#e8ae76",
  domeGlow: "#f7bd88",
  domeMid: "#b39ec8",
  domeHigh: "#6d7fb0",
  domeZenith: "#45608e",
  /** Lights (§2.4). */
  lights: {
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
  /** Points of interest (§2.8). */
  poi: {
    beaconStone: "#d9c3a8",
    terracotta: "#b0562f",
    lantern: "#ffb545",
    cottageWalls: "#e6d5b8",
    cottageDoors: "#3a2e26",
    pier: "#8a6b4a",
    greatTreeCanopy: "#3a6b45",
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
