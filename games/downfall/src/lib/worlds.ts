// The five-world roster for the endless Cloud-Ring cycle (design
// `.opencode/design/downfall-webgl-redesign/design.md` — PAINTED DAY
// rev B). Each world owns one hour of one long day: Firstlight (rose
// dawn) → Honeylight (amber afternoon) → Terramar (fresh morning) →
// Vesper (mirror dusk) → Moonwake (silver night), and the cycle
// resets to dawn — every further cycle re-rolls the terrain seed so
// no revisit repeats. Each world carries its own terrain-shape
// parameters (the seeded island generator reads them, Task "endless
// archipelago"), its own full palette (terrain faces, sky dome
// stops, fog range, water + foam, lights, tree tints), and its own
// cloud-veil tint for the world-jump curtain. World 0 is the
// authored Firstlight island (the shipped Windcrag geometry,
// re-dressed); the day-cycle order is rev B (§2.1): dawn and night
// bookend, the gold/morning/dusk hours alternate warm and cool.
//
// This module is deliberately dependency-free (plain hex strings,
// no three.js): lib/terrain, the chunk streamer, the scene, the
// water and the HUD veil all read it, in both directions of the
// import graph.

/** Seeded terrain-shape parameters — the generic island generator's
 *  dials (see lib/terrain.ts `genericIslandHeight`). All worlds share
 *  the generator; these make it read as dawn whalebacks, honey
 *  needles, morning terraces, dusk marshes, or moonlit spires.
 *  `snowLine` also drives faceColor's snowline band — 4500 = the
 *  snowless daylight hours; Moonwake's 60 paints pale moon caps on
 *  its tallest needles (design §4 "hour-appropriate caps"). */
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
  /** Elevation where rock turns to snow (4500 = never). */
  snowLine: number;
}

/** One world's full palette — every color the world renders with.
 *  PAINTED DAY schema (design §2): foam and the fog range are
 *  per-world keys (rev 4 hardcoded both — foam lived in
 *  PALETTE.waterFoam, fog in scene.tsx's fixed 1600/14000), and the
 *  swell amplitude rides here so water.tsx's vertex shader reads it
 *  as a uniform instead of a hardcoded 0.11 (design §5). */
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
    /** Pillar 5 — fog is the painting tool: where the world's
     *  depth of field begins and ends (scene.tsx's `<fog>` args). */
    fogNear: number;
    fogFar: number;
  };
  water: {
    deep: string;
    mid: string;
    shallow: string;
    /** Waterline scallop foam (per-world — water.tsx's foam triangles
     *  and lib/props.ts's shore-foam scatter share it; Moonwake's
     *  #d2f2ea reads bioluminescent under the bloom pass). */
    foam: string;
    /** Swell amplitude for the inner sea's vertex shader (design §5:
     *  0.10 glassy dawn → 0.13 lively morning chop → 0.07 the dusk
     *  mirror). */
    swell: number;
    /** The painted glint path (the look pass — the water's ONE
     *  optical response, everything else stays matte gouache): an
     *  authored glitter streak the hour's key drags across the
     *  sea toward the camera. `glintStrength` scales the whole
     *  path's energy; `glintWidth` is the azimuth gate exponent
     *  (small = wide path, Vesper's mirror owns the day's widest;
     *  large = the tight moon column); `glintSparkle` scales the
     *  real facet-reflection breakup (lively morning chop sparkles,
     *  the dusk mirror stays smooth). */
    glintStrength: number;
    glintWidth: number;
    glintSparkle: number;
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

/** The Horizontal Abyss Portal Well at the very bottom of the 3 km
 *  mountain's central chasm basin (shared with lib/tunnels.ts
 *  BOTTOM_PORTAL). Diving or dropping down across `y = RING.y` within
 *  `aperture` metres of `(RING.x, RING.z)` triggers the world jump! */
export const RING = {
  /** Well centre in world space — lowest central canyon floor, NOT in the air. */
  x: 0,
  y: 3.4,
  z: 48,
  /** Horizontal circular well aperture radius in metres. */
  aperture: 22,
} as const;

export const WORLDS: readonly WorldDef[] = [
  {
    // World 0 · FIRSTLIGHT — the rose dawn (design §2, slot 0 · seed
    // 2026). The authored island (lib/terrain.ts windcragHeight)
    // re-dressed as "the world before it's awake": pale mauve crags,
    // sage moss meadows, a mother-of-pearl sea. The terrain params
    // now shape the LATTICE islands (low, wide, rounded whalebacks);
    // snowLine 4500 = the dawn island wears no snowcaps.
    name: "Firstlight",
    seed: 2026,
    terrain: {
      peak: 84,
      plateau: 0.62,
      ridge: 0.55,
      canyon: 0.7,
      summit: 0.5,
      snowLine: 4500,
    },
    palette: {
      terrain: {
        cliffSlate: "#9c93a8",
        cliffHigh: "#cfc4cf",
        cliffDeep: "#6e6580",
        cliffWarm: "#b3a099",
        trail: "#a5766a",
        trailEdge: "#855f56",
        riverBed: "#7e918a",
        wetSand: "#cdb59a",
        sand: "#e3cfaf",
        meadow: "#8aa06a",
        meadowLush: "#6d8656",
        meadowSun: "#a8b478",
        terrace: "#9aa273",
        ochreShelf: "#c4a878",
        scree: "#b7aeb4",
        snow: "#f7f2ec", // unused — snowLine 4500 (§4 hour-appropriate caps)
      },
      sky: {
        zenith: "#5c5478",
        high: "#836f96",
        mid: "#d99a92",
        low: "#f2c2a0",
        haze: "#f3ddc8",
        fogNear: 950, // the milk sea presses close (§2.1)
        fogFar: 11000,
      },
      water: {
        deep: "#5c8a90",
        mid: "#7aa6a4",
        shallow: "#b8ccc0",
        foam: "#f6efe2", // milk foam
        swell: 0.1, // glassy dawn
        glintStrength: 0.55, // a soft peach path through the milk sea
        glintWidth: 4.5,
        glintSparkle: 0.4, // glassy — gentle facet glitter
      },
      lights: {
        hemiSky: "#e8c8c0",
        hemiGround: "#8a7f80",
        sun: "#ffd9b0", // peach, low
        bounce: "#d9a8a0",
      },
      trees: {
        canopy: "#7c9464", // sage
        accent: "#c9a06a", // dry gold brush
      },
      veil: ["#f9e9dc", "#f0d5cb", "#c9a8b8"], // milky rose curtain
    },
  },
  {
    // World 1 · HONEYLIGHT — the amber afternoon (design §2, slot 1 ·
    // seed 5039 — rev B: the seed keeps Sunspire's terrain family).
    // An amber grass sea broken by wind-carved honey limestone
    // needles — "the long warm exhale". The roster's sharpest
    // silhouettes give the glide its biggest readable shapes.
    name: "Honeylight",
    seed: 5039,
    terrain: {
      peak: 118,
      plateau: 0.28,
      ridge: 1.7,
      canyon: 1.2,
      summit: 1.3,
      snowLine: 4500,
    },
    palette: {
      terrain: {
        cliffSlate: "#b8a884",
        cliffHigh: "#e2d6b4",
        cliffDeep: "#8a7458",
        cliffWarm: "#cbb083",
        trail: "#b08a5e",
        trailEdge: "#8a6a46",
        riverBed: "#a8b090",
        wetSand: "#d8c294",
        sand: "#ecd9a8",
        meadow: "#c2a45c", // the amber grass sea
        meadowLush: "#a3884c",
        meadowSun: "#dcc272",
        terrace: "#c8ac66",
        ochreShelf: "#d4a860",
        scree: "#d2c4a0",
        snow: "#f6efe0", // unused — snowLine 4500
      },
      sky: {
        zenith: "#526683", // deep slate blue
        high: "#74869e",
        mid: "#cfc190", // wheat
        low: "#e8d29e",
        haze: "#e8d8a4", // warm cream haze
        fogNear: 1500, // warm, wide, golden
        fogFar: 13500,
      },
      water: {
        deep: "#6aa0a0",
        mid: "#8abfae",
        shallow: "#c4dcc0", // sun-warmed pale shallows
        foam: "#f6f2dc",
        swell: 0.12,
        glintStrength: 0.7, // honey glitter on the lively chop
        glintWidth: 6.5,
        glintSparkle: 0.65,
      },
      lights: {
        hemiSky: "#e0d8b8",
        hemiGround: "#a8885e",
        sun: "#ffedbe", // honey
        bounce: "#d4b880",
      },
      trees: {
        canopy: "#7c8a4e", // olive groves
        accent: "#d4a850", // dry gold
      },
      veil: ["#fdf4d8", "#f0dcac", "#c8a870"],
    },
  },
  {
    // World 2 · TERRAMAR — the fresh morning (design §2, slot 2 ·
    // seed 8112 — rev B: the seed keeps Canopyreach's terrain
    // family). Stepped green shelves: terraced tea-hills and
    // water-mirror paddies descending in long benches into jade
    // shallows — "a slow inhale". Plateau is the star; the broadest
    // terraces in the roster.
    name: "Terramar",
    seed: 8112,
    terrain: {
      peak: 96,
      plateau: 0.72,
      ridge: 0.7,
      canyon: 1.15,
      summit: 0.65,
      snowLine: 4500,
    },
    palette: {
      terrain: {
        cliffSlate: "#8a9188",
        cliffHigh: "#c2c8ba",
        cliffDeep: "#5f6c5e",
        cliffWarm: "#a8a284",
        trail: "#96825e",
        trailEdge: "#74644a",
        riverBed: "#7fa392",
        wetSand: "#cdbf9c",
        sand: "#e4dab0",
        meadow: "#6fa066",
        meadowLush: "#4f8452",
        meadowSun: "#9cc472",
        terrace: "#82a862",
        ochreShelf: "#b0a86e",
        scree: "#a8b0a0",
        snow: "#f0f4ee", // unused — snowLine 4500
      },
      sky: {
        zenith: "#3e6d94", // deep fresh blue
        high: "#5f8db6",
        mid: "#b8d8dc", // pale aqua
        low: "#e2e8d2",
        haze: "#dde8d5", // cream-celadon haze
        fogNear: 1400, // a clear morning — the day's longest sight lines
        fogFar: 13000,
      },
      water: {
        deep: "#3f9e96",
        mid: "#5cb8a8",
        shallow: "#a8dcc2",
        foam: "#eef6e8", // spring foam
        swell: 0.13, // the brightest, liveliest chop
        glintStrength: 0.6, // the day's brightest sparkle field
        glintWidth: 5,
        glintSparkle: 0.75, // liveliest facet glitter of the day
      },
      lights: {
        hemiSky: "#b8d4dc",
        hemiGround: "#5a7a5e",
        sun: "#fff2ce", // clean warm white
        bounce: "#8fd0b0",
      },
      trees: {
        canopy: "#4f8452", // layered tea-hedge green
        accent: "#a8c47c", // pale new leaf
      },
      veil: ["#f4f6e8", "#d5ecd8", "#8cc4a8"],
    },
  },
  {
    // World 3 · VESPER — the mirror dusk (design §2, slot 3 · seed
    // 7221). A mirror marsh at dusk: still ink-violet ponds between
    // heather ridges and reed shoals, the horizon still ember-warm —
    // "the day doubles in still water". The quietest daylight world;
    // the flattest water in the game is the mirror surface.
    name: "Vesper",
    seed: 7221,
    terrain: {
      peak: 108,
      plateau: 0.5,
      ridge: 1,
      canyon: 1.05,
      summit: 0.9,
      snowLine: 4500,
    },
    palette: {
      terrain: {
        cliffSlate: "#6e6480",
        cliffHigh: "#a898ac",
        cliffDeep: "#4a4258",
        cliffWarm: "#8a7484",
        trail: "#846456",
        trailEdge: "#64483e",
        riverBed: "#6a7a78",
        wetSand: "#9a887e",
        sand: "#b0a090",
        meadow: "#a4707e", // heather
        meadowLush: "#84566c",
        meadowSun: "#d0987e", // gilded heath
        terrace: "#8e6a76",
        ochreShelf: "#b08a6a",
        scree: "#7a7080",
        snow: "#e8e4e8", // unused — snowLine 4500
      },
      sky: {
        zenith: "#3d3a5e", // indigo
        high: "#6e5a80", // violet
        mid: "#b07892", // mauve
        low: "#e8a084", // rose-gold afterglow
        haze: "#b8928e", // dusty rose haze
        fogNear: 1100, // dusk closes in
        fogFar: 11500,
      },
      water: {
        deep: "#4a4460", // ink violet
        mid: "#6e6484",
        shallow: "#a892a0", // pale mauve shallows
        foam: "#e4dce4",
        swell: 0.07, // the mirror — the flattest water in the game
        glintStrength: 1, // the signature: the ember's rose-gold path on ink
        glintWidth: 2.2, // the day's widest, longest mirror path
        glintSparkle: 0.15, // smooth — the mirror barely breaks the glint
      },
      lights: {
        hemiSky: "#8a7898",
        hemiGround: "#4a4054",
        sun: "#ff9c74", // ember, very low intensity
        bounce: "#b088a8",
      },
      trees: {
        canopy: "#5e6650", // dark reed-green
        accent: "#c48858", // dry amber reed heads
      },
      veil: ["#f2d8c4", "#c8a4b4", "#5e4a70"],
    },
  },
  {
    // World 4 · MOONWAKE — the silver night (design §2, slot 4 ·
    // seed 9417 — slot locked by the owner, design §13). A silver
    // night sea with sleeping islands: the sun disc becomes the moon,
    // pale moonlit caps glow on the highest needles, foam reads
    // bioluminescent (luminance 0.83 — above the bloom threshold),
    // lantern gold is the only warmth — "the world asleep, glowing
    // softly". The game's "lofi 2 a.m."
    name: "Moonwake",
    seed: 9417,
    terrain: {
      peak: 126,
      plateau: 0.34,
      ridge: 1.35,
      canyon: 1.1,
      summit: 1.15,
      snowLine: 60, // the moon caps — pale snowline band on the tall needles (§4)
    },
    palette: {
      terrain: {
        cliffSlate: "#5c6478",
        cliffHigh: "#98a4b4", // pale moon stone
        cliffDeep: "#3a4054",
        cliffWarm: "#6a7488",
        trail: "#6e6272",
        trailEdge: "#504458",
        riverBed: "#5a7480",
        wetSand: "#8e94a0",
        sand: "#b4b8c0", // silver sand
        meadow: "#6a8074", // moonlit sea-green
        meadowLush: "#4c6458",
        meadowSun: "#9cb0a4", // moonlit clearing
        terrace: "#5e7268",
        ochreShelf: "#8a8a78",
        scree: "#707c8c",
        snow: "#eef2f6", // the moon caps — luminance 0.88, blooms (§10)
      },
      sky: {
        zenith: "#1a2038", // deep indigo
        high: "#2c3a58", // slate
        mid: "#54688a",
        low: "#9aa8bd", // silver horizon glow
        haze: "#8e9cb2", // moonlit fog is silver, never black
        fogNear: 1300, // night air holds the stars and the moon glow readable
        fogFar: 12500,
      },
      water: {
        deep: "#26324e", // ink indigo
        mid: "#3a4c6a",
        shallow: "#7e94ac", // moon-silver shallows
        foam: "#d2f2ea", // bio-foam — luminance 0.83, blooms at night (§10)
        swell: 0.09,
        glintStrength: 0.85, // the moon column
        glintWidth: 9, // the day's tightest path — a silver thread
        glintSparkle: 0.3,
      },
      lights: {
        hemiSky: "#5a6884",
        hemiGround: "#2c3244",
        sun: "#dcecf2", // the sun disc is the moon — pale silver disc
        bounce: "#7ec8c0", // bio-cyan
      },
      trees: {
        canopy: "#3e5448", // ink pine-teal
        accent: "#d8b878", // lantern gold
      },
      veil: ["#dce8ea", "#8ea4c4", "#2c3454"],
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
