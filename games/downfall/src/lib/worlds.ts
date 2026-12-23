// The five-world roster for the endless Cloud-Ring cycle (design
// `.opencode/design/downfall-worlds/` — mockup.html `worlds[]` + the
// per-world swatch chips). Each world is a distinct place to fall
// into: its own terrain-shape parameters (the seeded island
// generator reads them, Task "endless archipelago"), its own full
// palette (terrain faces, sky dome stops, fog haze, water, lights,
// tree tints), and its own cloud-veil tint for the world-jump
// curtain. World 0 is the authored Windcrag island; the roster then
// cycles Canopyreach → Sunspire → Frostfjord → Starfall, and every
// further cycle re-rolls the terrain seed so no revisit repeats.
//
// This module is deliberately dependency-free (plain hex strings,
// no three.js): lib/terrain, the chunk streamer, the scene, the
// water and the HUD veil all read it, in both directions of the
// import graph.

/** Seeded terrain-shape parameters — the generic island generator's
 *  dials (see lib/terrain.ts `genericIslandHeight`). All worlds share
 *  the generator; these make it read as jungle shelves, desert
 *  spires, alpine fjords, or a twilight caldera. `snowLine` also
 *  drives faceColor's snowline band (Windcrag's 127 keeps the shipped
 *  rule byte-identical). */
export interface WorldTerrainParams {
  /** Central massif height in metres (capped ≤ 150 — under the
   *  166 m+ floating sky-island decks). */
  peak: number;
  /** 0..1 — how much of the massif flattens into plateaus/terraces. */
  plateau: number;
  /** Crag/ridge noise amplitude multiplier. */
  ridge: number;
  /** Canyon carve depth multiplier. */
  canyon: number;
  /** Central summit spike multiplier. */
  summit: number;
  /** Elevation where rock turns to snow (200 = never). */
  snowLine: number;
}

/** One world's full palette — every color the world renders with.
 *  Keys mirror the shipped Windcrag values (lib/palette.ts +
 *  terrain.ts's derived tones) so world 0 is byte-identical to the
 *  shipped island. */
export interface WorldPalette {
  terrain: {
    cliffSlate: string;
    cliffHigh: string;
    cliffDeep: string;
    cliffWarm: string;
    trail: string;
    trailEdge: string;
    riverBed: string;
    wetSand: string;
    sand: string;
    meadow: string;
    meadowLush: string;
    meadowSun: string;
    terrace: string;
    ochreShelf: string;
    scree: string;
    snow: string;
  };
  sky: {
    zenith: string;
    high: string;
    mid: string;
    low: string;
    /** Fog color — also the dome's below-horizon band. */
    haze: string;
  };
  water: {
    deep: string;
    mid: string;
    shallow: string;
  };
  lights: {
    hemiSky: string;
    hemiGround: string;
    sun: string;
    bounce: string;
  };
  /** Streamed tree/boulder instance tints (clump canopies + accents). */
  trees: {
    canopy: string;
    accent: string;
  };
  /** The cloud-veil curtain's radial-gradient stops (inner → outer),
   *  from the approved mockup's per-world `veilBg`. */
  veil: readonly [string, string, string];
}

export interface WorldDef {
  name: string;
  /** Base seed; each resolve adds the cycle index. */
  seed: number;
  terrain: WorldTerrainParams;
  palette: WorldPalette;
}

/** The Cloud-Ring portal (design `.opencode/design/downfall-worlds/`):
 *  the colossal stone-and-gold ring standing in every world's low sea
 *  basin, aperture facing the island — dive through it to fall into
 *  the next world. Terrain keeps a disk of open sea around it in
 *  every world (lib/terrain.ts's PORTAL_LANE); the visual
 *  (components/game/portal.tsx) and the jump trigger
 *  (airborne.tsx's plane-crossing check) both read this — one
 *  constant, no drift. */
export const RING = {
  /** Ring centre, world space (z faces the island: the dive crosses
   *  the z plane heading south). */
  x: 46,
  y: 34,
  z: 306,
  /** The flyable aperture radius in metres — crossing the z plane
   *  within this disk of the ring centre begins the world jump. */
  aperture: 24,
} as const;

export const WORLDS: readonly WorldDef[] = [
  {
    // World 0 — the authored island (lib/terrain.ts windcragHeight);
    // the palette and snowline reproduce the shipped values exactly.
    name: "Windcrag",
    seed: 2026,
    terrain: {
      peak: 130,
      plateau: 0.32,
      ridge: 1,
      canyon: 1,
      summit: 1,
      snowLine: 127,
    },
    palette: {
      terrain: {
        cliffSlate: "#d2cfe0",
        cliffHigh: "#efedf6",
        cliffDeep: "#a4a0ba",
        cliffWarm: "#e8dfd6",
        trail: "#b86443",
        trailEdge: "#9c5336",
        riverBed: "#7ea398",
        wetSand: "#cbb689",
        sand: "#ead5a7",
        meadow: "#72b650",
        meadowLush: "#5ea342",
        meadowSun: "#86c657",
        terrace: "#a4b856",
        ochreShelf: "#cab06a",
        scree: "#d6d3e0",
        snow: "#fafbff",
      },
      sky: {
        zenith: "#1b5ca8",
        high: "#3582d0",
        mid: "#66b3ea",
        low: "#9cd7f5",
        haze: "#c4e7f8",
      },
      water: {
        deep: "#199ab0",
        mid: "#26b3c2",
        shallow: "#56cfd6",
      },
      lights: {
        hemiSky: "#a4c8f8",
        hemiGround: "#7d769b",
        sun: "#fff1cf",
        bounce: "#6fd4dc",
      },
      trees: {
        canopy: "#56a344",
        accent: "#d5a74c",
      },
      veil: ["#fff6df", "#e7f3fc", "#b8daf2"],
    },
  },
  {
    // World 02 · Jungle — banyan canopy shelves, temple stone, jade
    // cenotes, golden mist (mockup swatches: #53a8df sky, #2f8c3c
    // canopy, #7bc447 moss, #8d8374 temple stone, #f5b449 torch,
    // #1fb5a8 jade).
    name: "Canopyreach",
    seed: 8112,
    terrain: {
      peak: 96,
      plateau: 0.55,
      ridge: 0.8,
      canyon: 1.25,
      summit: 0.7,
      snowLine: 200,
    },
    palette: {
      terrain: {
        cliffSlate: "#8d8374",
        cliffHigh: "#b0a690",
        cliffDeep: "#6e675c",
        cliffWarm: "#a59a80",
        trail: "#9c7a4e",
        trailEdge: "#7a5c38",
        riverBed: "#5f9e8f",
        wetSand: "#d8c890",
        sand: "#e8d9a8",
        meadow: "#2f8c3c",
        meadowLush: "#24732f",
        meadowSun: "#7bc447",
        terrace: "#4f9c46",
        ochreShelf: "#7ba33f",
        scree: "#9aa88a",
        snow: "#f4f6fb",
      },
      sky: {
        zenith: "#2470c2",
        high: "#53a8df",
        mid: "#82c4ea",
        low: "#b2e0f4",
        haze: "#d4eede",
      },
      water: {
        deep: "#1fb5a8",
        mid: "#2fc9b4",
        shallow: "#7fe0c8",
      },
      lights: {
        hemiSky: "#a8d8f0",
        hemiGround: "#3f7a4a",
        sun: "#ffe9b8",
        bounce: "#7fe0b0",
      },
      trees: {
        canopy: "#2f8c3c",
        accent: "#7bc447",
      },
      veil: ["#fff3cc", "#dff5e8", "#9adbc8"],
    },
  },
  {
    // World 03 · Desert — jagged red-sandstone spires, golden dunes,
    // turquoise oasis lagoons (mockup swatches: #3e7ec4 zenith,
    // #f2a65a apricot horizon, #c4553a sandstone, #e6be7a dunes,
    // #26b5b0 domes & oasis, #f5ead4 wind sails).
    name: "Sunspire",
    seed: 5039,
    terrain: {
      peak: 112,
      plateau: 0.25,
      ridge: 1.6,
      canyon: 1.3,
      summit: 1.2,
      snowLine: 200,
    },
    palette: {
      terrain: {
        cliffSlate: "#c4553a",
        cliffHigh: "#e07a56",
        cliffDeep: "#96402e",
        cliffWarm: "#d9714b",
        trail: "#a86840",
        trailEdge: "#8a4c30",
        riverBed: "#a8b89a",
        wetSand: "#d8b276",
        sand: "#e6be7a",
        meadow: "#c8b070",
        meadowLush: "#b89e58",
        meadowSun: "#e6be7a",
        terrace: "#d0a860",
        ochreShelf: "#e0a050",
        scree: "#d8b088",
        snow: "#f5ead4",
      },
      sky: {
        zenith: "#3e7ec4",
        high: "#68a0d8",
        mid: "#e2a86e",
        low: "#f2c088",
        haze: "#f0c896",
      },
      water: {
        deep: "#26b5b0",
        mid: "#3cc8bc",
        shallow: "#8ce4d8",
      },
      lights: {
        hemiSky: "#f0d0a0",
        hemiGround: "#b07048",
        sun: "#fff0d0",
        bounce: "#6fd4dc",
      },
      trees: {
        canopy: "#6b8f3f",
        accent: "#e6be7a",
      },
      veil: ["#fff1d6", "#fce0bd", "#f2b47e"],
    },
  },
  {
    // World 04 · Snow above → water below — fjord basalt under a low
    // snowline, thawing via waterfalls into a crystal lagoon
    // archipelago (mockup swatches: #f3f8fd snow, #7ec8e8 glacier
    // ice, #56657a fjord basalt, #17b5c4 lagoon, #8c5a38 timber,
    // #ff9442 hearth glow).
    name: "Frostfjord",
    seed: 7221,
    terrain: {
      peak: 135,
      plateau: 0.3,
      ridge: 1.3,
      canyon: 1.1,
      summit: 1.1,
      snowLine: 24,
    },
    palette: {
      terrain: {
        cliffSlate: "#56657a",
        cliffHigh: "#7e8ea0",
        cliffDeep: "#42506a",
        cliffWarm: "#6a7a8e",
        trail: "#8a7060",
        trailEdge: "#6e5a4a",
        riverBed: "#8fbcc8",
        wetSand: "#c0d0da",
        sand: "#d8e4ea",
        meadow: "#dfe8ec",
        meadowLush: "#c8d8e0",
        meadowSun: "#f3f8fd",
        terrace: "#a8b8c4",
        ochreShelf: "#b0c0cc",
        scree: "#c8d4de",
        snow: "#f3f8fd",
      },
      sky: {
        zenith: "#2a6ab8",
        high: "#5c9fd8",
        mid: "#a8d4f0",
        low: "#e1f4fc",
        haze: "#e6f2fa",
      },
      water: {
        deep: "#17b5c4",
        mid: "#2ec8d4",
        shallow: "#9ce8ec",
      },
      lights: {
        hemiSky: "#d8ecf8",
        hemiGround: "#8a94a8",
        sun: "#fff4e0",
        bounce: "#9ad9f0",
      },
      trees: {
        canopy: "#3d6b4a",
        accent: "#e8b04a",
      },
      veil: ["#ffffff", "#e1f4fc", "#9ad9f0"],
    },
  },
  {
    // World 05 · Twilight sky-shrine & crystal caldera — starry
    // indigo dusk, autumn maple/ginkgo shelves, bioluminescent cyan
    // rivers and magenta crystal bounce (mockup swatches: #261c4a
    // dusk zenith, #f08c65 sunset, #d94136 maple, #f2b63d ginkgo &
    // lanterns, #33e0e6 cyan crystal, #d44be0 magenta crystal).
    name: "Starfall",
    seed: 9417,
    terrain: {
      peak: 120,
      plateau: 0.4,
      ridge: 1.1,
      canyon: 1.0,
      summit: 0.9,
      snowLine: 200,
    },
    palette: {
      terrain: {
        cliffSlate: "#4a4258",
        cliffHigh: "#6e6484",
        cliffDeep: "#322c40",
        cliffWarm: "#5e5470",
        trail: "#7a5a48",
        trailEdge: "#5e4438",
        riverBed: "#3a7a8a",
        wetSand: "#74687e",
        sand: "#8a7a90",
        meadow: "#d94136",
        meadowLush: "#b03028",
        meadowSun: "#f2b63d",
        terrace: "#c05838",
        ochreShelf: "#d4a04c",
        scree: "#585068",
        snow: "#f4f6fb",
      },
      sky: {
        zenith: "#261c4a",
        high: "#4a3478",
        mid: "#8a5a8a",
        low: "#f08c65",
        haze: "#b08a9a",
      },
      water: {
        deep: "#33e0e6",
        mid: "#4ad0d8",
        shallow: "#9af0ec",
      },
      lights: {
        hemiSky: "#7a6a9a",
        hemiGround: "#3a2e4a",
        sun: "#ffb890",
        bounce: "#d44be0",
      },
      trees: {
        canopy: "#d94136",
        accent: "#f2b63d",
      },
      veil: ["#ffe6cc", "#d8c2f0", "#5e4b8b"],
    },
  },
];

export interface ResolvedWorld {
  /** Absolute world index (cycle position — keeps growing). */
  index: number;
  name: string;
  /** def.seed + index — fresh terrain every cycle. */
  seed: number;
  terrain: WorldTerrainParams;
  palette: WorldPalette;
}

const resolvedCache = new Map<number, ResolvedWorld>();

/** Resolve an absolute world index into its roster entry + fresh
 *  cycle seed (index 7 = the roster's third cycle, second entry). */
export function resolveWorld(index: number): ResolvedWorld {
  const cached = resolvedCache.get(index);
  if (cached) return cached;
  const def = WORLDS[((index % WORLDS.length) + WORLDS.length) % WORLDS.length];
  const resolved: ResolvedWorld = {
    index,
    name: def.name,
    seed: def.seed + index,
    terrain: def.terrain,
    palette: def.palette,
  };
  resolvedCache.set(index, resolved);
  return resolved;
}

// The active world index — module state like cameraOrbit: set once
// per world swap by lib/terrain's setActiveWorld (the single
// writer), read by non-React terrain math (lib/props' module-load
// scatter, chunk prop streams) where the store isn't reachable.
let activeIndex = 0;

export function getActiveIndex(): number {
  return activeIndex;
}

/** Idempotent module-state write — safe under strict-mode double
 *  effects. lib/terrain.setActiveWorld wraps this (palette refresh). */
export function setActiveIndex(index: number): void {
  if (index === activeIndex) return;
  activeIndex = index;
}
