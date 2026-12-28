// Shared by the airborne height query, rendered meshes and grounded physics.

import { POI_RECTS } from "@/lib/poi-surfaces";
import { terrainSurface } from "@/lib/terrain";
import {
  findTunnelAt,
  isInsideTunnelCutout,
  SUMMIT,
  TUNNELS,
} from "@/lib/tunnels";
import { getActiveIndex } from "@/lib/worlds";

export type SkyWorldTheme =
  | "sanctum"
  | "olympus"
  | "alpine"
  | "mushroom"
  | "canals"
  | "citadel";

export interface SkyPeakSpec {
  /** Local offset `(dx, dz)` from `(cx, cz)` */
  dx: number;
  dz: number;
  radius: number;
  height: number;
  /** Optional flat acropolis/summit cap radius (0 = pointed low-poly peak) */
  flatTopRadius?: number;
}

export interface SkyPoolSpec {
  dx: number;
  dz: number;
  rx: number;
  rz: number;
  depth: number;
}

export interface SkyWaterfallSpec {
  /** Rim angle (radians) where the stream pours off the Sky World */
  angle: number;
  /** Width of the waterfall ribbon (m) */
  width: number;
  /** How far down the waterfall drops (m) — lands in a lower terrace pool or mists into clouds! */
  drop: number;
}

export interface SkyWorldDef {
  id: string;
  name: string;
  theme: SkyWorldTheme;
  cx: number;
  baseY: number;
  cz: number;
  radius: number;
  /** Depth of the faceted inverted rock hull below `baseY` */
  depth: number;
  seed: number;
  peaks: readonly SkyPeakSpec[];
  pool?: SkyPoolSpec;
  waterfalls: readonly SkyWaterfallSpec[];
  /** Direction of travel measured from +X toward +Z; baseY is the launch end. */
  run?: { heading: number; drop: number };
}

export const SKY_RING_COUNT = 34;
export const SKY_RADIAL_COUNT = 68;

function meadow(
  id: string, name: string, theme: SkyWorldTheme,
  cx: number, baseY: number, cz: number,
  radius: number, heading: number, drop: number,
): SkyWorldDef {
  return {
    id, name, theme, cx, baseY, cz, radius,
    depth: radius * 0.78, seed: baseY * 0.013,
    run: { heading, drop }, peaks: [], waterfalls: [],
  };
}

export const SKY_WORLDS: readonly SkyWorldDef[] = [
  // 0) 3,000 m Launch Sanctuary Arch-Isle overlooking Tier 5
  {
    id: "launch-sanctum",
    name: "Sky-Arch Sanctum",
    theme: "sanctum",
    cx: SUMMIT.deckCenter[0],
    baseY: SUMMIT.deckCenter[1],
    cz: SUMMIT.deckCenter[2],
    radius: 21,
    depth: 34,
    seed: 1.1,
    peaks: [],
    waterfalls: [],
  },

  // ---------------- LAYER 5 (~2,924 m): Olympus Temple & Cascade Village ----------------
  {
    id: "olympus-main",
    name: "Sanctuary of the Clouds",
    theme: "olympus",
    cx: 0,
    baseY: 2924,
    cz: 10,
    radius: 74,
    depth: 94,
    seed: 2.4,
    peaks: [
      // NW lush green Classical Temple Acropolis Knoll (Image 3!)
      { dx: -26, dz: -20, radius: 34, height: 13, flatTopRadius: 14 },
      // East terracotta-brown mountain crag housing `Olympus Mountain Pass`
      { dx: 20, dz: 2, radius: 42, height: 52 },
    ],
    pool: { dx: -2, dz: 32, rx: 22, rz: 18, depth: 1.6 },
    waterfalls: [
      { angle: 2.28, width: 6.5, drop: 44 }, // Pours onto olympus-terrace-west!
      { angle: 0.96, width: 7.2, drop: 74 }, // Pours onto olympus-terrace-east!
      { angle: 2.75, width: 4.2, drop: 135 }, // Free-hanging cloud cascade
    ],
  },
  {
    id: "olympus-terrace-west",
    name: "West Cascade Terrace",
    theme: "olympus",
    cx: -54,
    baseY: 2882,
    cz: 64,
    radius: 30,
    depth: 44,
    seed: 3.7,
    peaks: [],
    pool: { dx: 4, dz: -2, rx: 13, rz: 11, depth: 1.4 },
    waterfalls: [{ angle: 1.85, width: 4.8, drop: 140 }],
  },
  {
    id: "olympus-terrace-east",
    name: "Angler's Cloud Pond",
    theme: "olympus",
    cx: 48,
    baseY: 2852,
    cz: 76,
    radius: 32,
    depth: 48,
    seed: 4.9,
    peaks: [],
    pool: { dx: -4, dz: -2, rx: 15, rz: 13, depth: 1.5 },
    waterfalls: [{ angle: 1.22, width: 5.5, drop: 165 }],
  },
  // Panoramic horizon isles flanking the opening descent (`Image 2` & `Image 4` floating constellation!)
  {
    id: "olympus-horizon-west",
    name: "West Spore-Pine Spire",
    theme: "mushroom",
    cx: -145,
    baseY: 2770,
    cz: 381,
    radius: 62,
    depth: 64,
    seed: 5.3,
    peaks: [{ dx: -6, dz: -6, radius: 22, height: 28 }],
    waterfalls: [{ angle: 0.45, width: 4.5, drop: 135 }],
  },
  {
    id: "olympus-horizon-east",
    name: "East Chapel Sky-Crag",
    theme: "alpine",
    cx: 380,
    baseY: 2770,
    cz: 30,
    radius: 68,
    depth: 72,
    seed: 5.7,
    peaks: [{ dx: 4, dz: -4, radius: 24, height: 32, flatTopRadius: 8 }],
    waterfalls: [
      { angle: 2.65, width: 4.8, drop: 150 },
      { angle: 1.95, width: 3.6, drop: 110 },
    ],
  },
  {
    id: "olympus-horizon-far",
    name: "Distant Cloud-Peak Isle",
    theme: "mushroom",
    cx: -308,
    baseY: 2800,
    cz: 428,
    radius: 58,
    depth: 58,
    seed: 6.0,
    peaks: [{ dx: 0, dz: 0, radius: 20, height: 26 }],
    waterfalls: [{ angle: 1.5, width: 4.0, drop: 140 }],
  },

  // ---------------- LAYER 4 (~2,340 m): Highspire Alpine Citadel ----------------
  {
    id: "highspire-main",
    name: "Highspire Mountain Village",
    theme: "alpine",
    cx: 62,
    baseY: 2340,
    cz: 38,
    radius: 86,
    depth: 126,
    seed: 6.2,
    peaks: [
      // Grand central warm-brown mountain spire crowned with summit abbey (Image 4!)
      { dx: 0, dz: -2, radius: 52, height: 84, flatTopRadius: 9 },
      { dx: -22, dz: 10, radius: 28, height: 42 },
    ],
    waterfalls: [
      { angle: 0.45, width: 4.2, drop: 155 },
      { angle: 1.35, width: 4.6, drop: 175 },
      { angle: 2.42, width: 5.0, drop: 110 },
      { angle: 3.65, width: 3.8, drop: 160 },
      { angle: 5.15, width: 4.4, drop: 145 },
    ],
  },
  {
    id: "highspire-chapel-west",
    name: "West Bell-Tower Isle",
    theme: "alpine",
    cx: -48,
    baseY: 2232,
    cz: -337,
    radius: 56,
    depth: 54,
    seed: 7.5,
    peaks: [{ dx: -4, dz: -4, radius: 20, height: 12, flatTopRadius: 8 }],
    waterfalls: [{ angle: 1.9, width: 3.6, drop: 130 }],
  },
  {
    id: "highspire-chapel-east",
    name: "Sunpine Hamlet Isle",
    theme: "alpine",
    cx: 277,
    baseY: 2208,
    cz: 190,
    radius: 54,
    depth: 50,
    seed: 8.8,
    peaks: [{ dx: 3, dz: -3, radius: 18, height: 10, flatTopRadius: 7 }],
    waterfalls: [{ angle: 0.3, width: 3.5, drop: 125 }],
  },

  // ---------------- LAYER 3 (~1,732 m): Sporewood Mushroom Lagoon ----------------
  {
    id: "sporewood-main",
    name: "Sporewood Lagoon",
    theme: "mushroom",
    cx: -66,
    baseY: 1732,
    cz: -14,
    radius: 82,
    depth: 114,
    seed: 10.1,
    peaks: [
      // Twin dramatic slate-brown peaks feeding the lagoon waterfall (Image 2!)
      { dx: -12, dz: -28, radius: 40, height: 64 },
      { dx: 22, dz: -22, radius: 34, height: 50 },
    ],
    pool: { dx: 2, dz: 18, rx: 34, rz: 24, depth: 1.8 },
    waterfalls: [
      { angle: 1.52, width: 7.5, drop: 150 },
      { angle: 2.15, width: 4.8, drop: 112 },
    ],
  },

  // ---------------- LAYER 2 (~1,132 m): Windmill & Cascading Canals ----------------
  {
    id: "canals-upper",
    name: "Windmill Canal Haven",
    theme: "canals",
    cx: 50,
    baseY: 1132,
    cz: -34,
    radius: 72,
    depth: 96,
    seed: 15.2,
    peaks: [
      { dx: 22, dz: -18, radius: 28, height: 16, flatTopRadius: 9 },
      { dx: -12, dz: 6, radius: 24, height: 15 },
    ],
    pool: { dx: -14, dz: 16, rx: 22, rz: 16, depth: 1.5 },
    waterfalls: [
      { angle: 2.38, width: 6.8, drop: 54 }, // Cascades into canals-middle!
      { angle: 0.62, width: 4.5, drop: 135 },
    ],
  },
  {
    id: "canals-middle",
    name: "Mid-Stream Bridge Isle",
    theme: "canals",
    cx: -16,
    baseY: 1080,
    cz: 22,
    radius: 44,
    depth: 62,
    seed: 16.5,
    peaks: [],
    pool: { dx: 0, dz: 2, rx: 20, rz: 14, depth: 1.5 },
    waterfalls: [{ angle: 2.42, width: 6.0, drop: 52 }], // Cascades into canals-lower!
  },
  {
    id: "canals-lower",
    name: "Lower Lock Basin",
    theme: "canals",
    cx: -76,
    baseY: 1030,
    cz: 66,
    radius: 36,
    depth: 50,
    seed: 17.8,
    peaks: [],
    pool: { dx: 4, dz: -2, rx: 16, rz: 13, depth: 1.4 },
    waterfalls: [{ angle: 1.75, width: 6.2, drop: 175 }],
  },

  // ---------------- BAND 4 (~720–955 m): Mushroom Steps to Cloud-Watch ----------------
  {
    id: "sporewood-north",
    name: "High Pine & Cap Isle",
    theme: "mushroom",
    cx: 78,
    baseY: 955,
    cz: 151,
    radius: 54,
    depth: 48,
    seed: 11.4,
    peaks: [{ dx: -4, dz: -6, radius: 18, height: 22 }],
    waterfalls: [{ angle: 0.78, width: 3.6, drop: 95 }],
  },
  {
    id: "sporewood-east",
    name: "East Spore Crag",
    theme: "mushroom",
    cx: 229,
    baseY: 850,
    cz: 89,
    radius: 58,
    depth: 54,
    seed: 12.7,
    peaks: [{ dx: 4, dz: -8, radius: 22, height: 28 }],
    waterfalls: [],
  },
  {
    id: "sporewood-south",
    name: "Toadstool Terrace",
    theme: "mushroom",
    cx: 72,
    baseY: 720,
    cz: 89,
    radius: 52,
    depth: 44,
    seed: 13.9,
    peaks: [],
    waterfalls: [{ angle: 1.65, width: 3.8, drop: 115 }],
  },

  // ---------------- LAYER 1 (~532 m): Cloud-Watch Haven & Outposts ----------------
  {
    id: "cloudwatch-main",
    name: "Cloud-Watch Haven",
    theme: "citadel",
    cx: -44,
    baseY: 532,
    cz: 20,
    radius: 70,
    depth: 92,
    seed: 19.1,
    peaks: [{ dx: -14, dz: -12, radius: 34, height: 36, flatTopRadius: 9 }],
    pool: { dx: 14, dz: 14, rx: 20, rz: 15, depth: 1.4 },
    waterfalls: [
      { angle: 0.72, width: 5.8, drop: 140 },
      { angle: 5.75, width: 4.6, drop: 96 },
    ],
  },
  {
    id: "cloudwatch-east",
    name: "East Gate Outpost",
    theme: "citadel",
    cx: 122,
    baseY: 438,
    cz: -266,
    radius: 62,
    depth: 56,
    seed: 20.4,
    peaks: [{ dx: 6, dz: -6, radius: 20, height: 14, flatTopRadius: 7 }],
    waterfalls: [{ angle: 1.4, width: 4.0, drop: 120 }],
  },
  {
    id: "cloudwatch-south",
    name: "Chasm Overlook Crag",
    theme: "citadel",
    cx: 97,
    baseY: 415,
    cz: -41,
    radius: 34,
    depth: 48,
    seed: 21.7,
    peaks: [],
    waterfalls: [{ angle: 2.1, width: 4.2, drop: 145 }],
  },

  // West-flank bell isle of the opening vista. Keep the central line of
  // sight from the plank to Olympus open between the two horizon spires.
  {
    id: "olympus-dawn",
    name: "Dawn Bell",
    theme: "alpine",
    cx: -492, baseY: 2770, cz: 180,
    radius: 78, depth: 96, seed: 24.7,
    peaks: [
      { dx: 6, dz: 5, radius: 39, height: 61, flatTopRadius: 8 },
      { dx: -21, dz: -4, radius: 19, height: 31 },
    ],
    waterfalls: [{ angle: 4.25, width: 5.4, drop: 164 }],
  },

  // Each crossing offers a long traverse through the middle and a shorter
  // flank route. Alternate banks so each lip looks out towards lower ground.
  meadow("olive-steps", "Terraces of the Sun", "olympus", 192, 2750, 206, 168, -1.571, 90),
  meadow("bell-ridge", "The Shepherd's Bells", "alpine", -130, 2520, -180, 128, 1.962, 64),
  meadow("pearl-race", "Pearl Orchard", "canals", 192, 2655, -138, 154, -3.012, 84),

  meadow("firn", "Firn Abbey", "alpine", -255, 2430, 123, 176, -0.262, 75),
  meadow("rosewood", "Rosewood Copse", "mushroom", 100, 2230, -198, 124, 2.881, 62),
  meadow("sugar-loaf", "Sugarloaf Bluffs", "citadel", -162, 2160, -128, 148, 1.439, 86),

  meadow("foxglove", "Foxglove Hollow", "mushroom", -121, 2010, 181, 162, -0.392, 90),
  meadow("shearwater", "Shearwater Light", "citadel", 186, 1850, 54, 126, -2.878, 90),
  meadow("amber", "Amber Crofts", "canals", -154, 1615, -245, 164, 0.261, 84),

  meadow("saffron", "Saffron Fields", "canals", 175, 1480, -157, 168, 1.962, 90),
  meadow("marble", "The Lost Portico", "olympus", 57, 1365, 129, 122, -2.619, 64),
  meadow("kestrel", "Kestrel Roost", "citadel", -226, 1295, -34, 158, 0, 94),

  // Outer constellation: places worth a detour off the main drop.
  meadow("larkspur", "Larkspur Downs", "olympus", 460, 2788, 256, 142, 2.2, 76),
  meadow("heron", "Heron Reach", "canals", -474, 2210, 388, 138, -0.9, 72),
  meadow("cinder", "Cinder Terrace", "citadel", 383, 1612, -347, 134, 1.1, 70),
  meadow("willow", "Willow Stair", "mushroom", -248, 980, -164, 146, 0.2, 78),
  // Sky Trail course stops of the lower bands (the course tables follow).
  meadow("gull", "Gull Stair", "alpine", 97, 340, 172, 140, -1.964, 74),
  // The Band 4 bridge landing — a tarn pool below Toadstool Terrace.
  meadow("tarn-step", "Tarn Step", "mushroom", 203, 710, -82, 140, 2.75, 80),
];

// ===========================================================================
// The Sky Trail — the ordered top-to-bottom course (sky-trail plan Task 1)
// ===========================================================================
// The descent from the 3 km launch plank to the Mainland track's start
// butte is ONE authored line, not scattered bands: 27 landable stops
// zigzag down the fall line through the five fixed hub anchors, four
// adjacent pairs joined by rideable bridge decks into trail segments,
// everything else staying as landable scenery. The course pass in the
// compile below asserts the authoring invariants at module load (the
// track.ts pattern — they fire at dev boot, never mid-flight):
// - Monotonic descent, exit-to-entry: every beat satisfies
//   prevExitY − next.baseY ∈ [−5, 150], where prevExitY is the previous
//   stop's baseY minus its meadow run drop; bridged seams sit within
//   ±10 m of flat so a deck can span them at a walkable grade.
// - Flight beats are glide-interceptable: rim-to-rim gaps stay
//   ≤ 3.2 × the beat's drop (the glider's 3.2:1 slope) — an authoring
//   rule (Task 2's band table), with the hard descent/chaining asserts
//   mechanical.
// - World-invariant authored geometry: the course is structure, dressed
//   per world by palette — never read the active world here.
// - No stop below baseY 340 (surfaceHeight's sky branch gates analytic
//   landable decks at maxAccept > 320).
// - Tunnel clearance: no moved stop grows a phantom walk-in plaza at a
//   tunnel mouth (the |mouthY − baseY| ≤ 42 carve window) — the fixed
//   hubs own their real plazas.
//
// Authoring rules for the placements above (sky-trail plan Task 2, whose
// band table these realize; entry altitudes within ±20 m of it):
// 1. Each course meadow's run.heading = the bearing to the next stop's
//    center (atan2(dz, dx) — the def-level "from +X toward +Z" convention,
//    direction of travel (cos h, sin h)) — surf pitch, tree-free channel
//    and painted path all align with the course line.
// 2. Chaining: next.baseY ≤ previous exit + 5 (the assert above).
// 3. Moved or new placements keep ≥ 40 m from every TUNNELS bore.
// 4. Course stops keep baseY ≥ 340.
// 5. Bridged pairs: 25–70 m rim gap along the bridge axis, seam within
//    ±10 m — the deck spans the previous exit rim onto the next entry
//    rim at a walkable grade.
// 6. Nothing enters the spawn freefall column (±60 m of (0, −62) below
//    y 2900) but olympus-main; the plank's vista to Olympus stays open.
// 7. Disjoint disks: ≥ 5 m XZ between course disks, and ≥ 40 m wherever
//    two stops' altitude windows come within ~80 m — no hull brushes a
//    neighbor's deck.

/** One stop on the Sky Trail. */
export interface CourseStop {
  id: string;
  /** Optional explicit path waypoint (world XZ) — biases the painted
   *  corridor where the default rim-to-rim line crosses something ugly
   *  (a pool reads as a ford; bias around it). */
  via?: readonly [number, number];
}

/** The ordered descent — COURSE[0] is the first stop below the plank
 *  (olympus-main's north rim, the shipped spawn freefall's landing);
 *  the last stop's exit points at the downhill track's start butte
 *  (0, −62), where the Mainland stage of the line takes over. */
export const COURSE: readonly CourseStop[] = [
  // Cluster A (fixed) — the launch cluster: the spawn freefall's landing
  // and the two cascade terraces under the aqueduct mouth.
  { id: "olympus-main" },
  { id: "olympus-terrace-west" },
  { id: "olympus-terrace-east" },
  // Band 1 → highspire-main (olive-steps ⟷ pearl-race bridged).
  { id: "olive-steps" },
  { id: "pearl-race" },
  { id: "bell-ridge" },
  { id: "firn" },
  { id: "highspire-main" },
  // Band 2 → sporewood-main (rosewood ⟷ sugar-loaf bridged).
  { id: "rosewood" },
  { id: "sugar-loaf" },
  { id: "foxglove" },
  { id: "shearwater" },
  { id: "sporewood-main" },
  // Band 3 → canals-upper (marble ⟷ kestrel bridged).
  { id: "amber" },
  { id: "saffron" },
  { id: "marble" },
  { id: "kestrel" },
  // Cluster C (fixed) — the windmill cascade chain.
  { id: "canals-upper" },
  { id: "canals-middle" },
  { id: "canals-lower" },
  // Band 4 → cloudwatch-main: the re-placed sporewood isles
  // (sporewood-south ⟷ tarn-step bridged — the one new meadow).
  { id: "sporewood-north" },
  { id: "sporewood-east" },
  { id: "sporewood-south" },
  { id: "tarn-step" },
  { id: "cloudwatch-main" },
  // Band 5 → the butte: the last open glide hands off to the downhill
  // track's start meadow.
  { id: "cloudwatch-south" },
  { id: "gull" },
];

/** Bridged pairs — `a` is the deck's owner (the upper stop); the bridge
 *  spans a's exit rim onto b's entry rim (Task 3). */
export const COURSE_LINKS: readonly { a: string; b: string }[] = [
  { a: "olive-steps", b: "pearl-race" },
  { a: "rosewood", b: "sugar-loaf" },
  { a: "marble", b: "kestrel" },
  { a: "sporewood-south", b: "tarn-step" },
];

/** The tunnel-coupled and waterfall-pour-locked hubs the course threads
 *  through but must never move (sky-trail Task 2's zero-diff set): the
 *  aqueduct/pass/grotto tunnel mouths, the windmill, and the cascade
 *  pours all key on these islands' absolute world-space positions. */
const SKY_COURSE_FIXED = new Set([
  "olympus-main",
  "olympus-terrace-west",
  "olympus-terrace-east",
  "highspire-main",
  "sporewood-main",
  "canals-upper",
  "canals-middle",
  "canals-lower",
  "cloudwatch-main",
]);

// Backward-compatible summary list used by `props.ts` for flora & cloud spacing
export interface SkyIsland {
  name: string;
  center: readonly [number, number, number];
  size: number;
  depth: number;
}

export const SKY_ISLANDS: readonly SkyIsland[] = SKY_WORLDS.map((sw) => ({
  name: sw.name,
  center: [sw.cx, sw.baseY, sw.cz] as const,
  size: sw.radius * 1.5,
  depth: sw.depth,
}));

export interface DeckRect {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  top: number;
}

/** Cantilevered wooden launch piers + Sailor's Tinker Cove harbor docks. */
export const WALKABLE_RECTS: readonly DeckRect[] = [
  // 3,000 m Launch Sanctum wooden diving pier
  {
    x0: -1.7,
    x1: 1.7,
    z0: SUMMIT.plankZ0,
    z1: SUMMIT.plankZ1,
    top: SUMMIT.deckCenter[1] + 0.04,
  },
  // Sailor's Tinker Cove harbor piers on Mainland
  { x0: 24, x1: 42, z0: 204, z1: 207.4, top: 3.15 },
  { x0: 43, x1: 46.4, z0: 210, z1: 228, top: 3.15 },
];

// ---------------------------------------------------------------------------
// Organic Perimeter, Top Relief, Underside Hull & Cached Polar Grid
// ---------------------------------------------------------------------------

function smooth01(t: number): number {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function hash2(a: number, b: number, salt: number): number {
  let h =
    (Math.imul(a | 0, 374761393) +
      Math.imul(b | 0, 668265263) +
      Math.imul(salt | 0, 1274126177)) >>>
    0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Organic multi-lobed low-poly perimeter radius at angle `ang` ∈ [0, 2π). */
export function skyWorldRadiusAt(sw: SkyWorldDef, ang: number): number {
  if (sw.theme === "sanctum") {
    return sw.radius * (1 + 0.05 * Math.cos(4 * ang));
  }
  if (sw.run) {
    const a = ang - sw.run.heading;
    // Elongated, scalloped headlands, with a slightly longer launch spur.
    return sw.radius * (1 + 0.065 * Math.cos(3 * a) + 0.046 * Math.sin(5 * a + sw.seed)) /
      Math.hypot(Math.cos(a), Math.sin(a) * 1.44);
  }
  return (
    sw.radius *
    (1 +
      0.11 * Math.cos(3 * ang + sw.seed * 1.7) +
      0.07 * Math.sin(5 * ang - sw.seed * 2.3) +
      0.045 * Math.cos(7 * ang + sw.seed * 0.9))
  );
}

/** Distance across the curving meadow, in units of the long radius. */
export function meadowBank(sw: SkyWorldDef, x: number, z: number): number {
  if (!sw.run) return 0;
  const ca = Math.cos(sw.run.heading);
  const sa = Math.sin(sw.run.heading);
  const along = ((x - sw.cx) * ca + (z - sw.cz) * sa) / sw.radius;
  const across = ((z - sw.cz) * ca - (x - sw.cx) * sa) / sw.radius;
  return across - 0.105 * Math.sin(along * 4 + sw.seed) * (1 - along * along);
}

/** Smooth continuous top surface elevation at `(x, z)` inside `sw`. */
export function skyWorldAnalyticTop(
  sw: SkyWorldDef,
  x: number,
  z: number,
  uRadial: number,
): number {
  const lx = x - sw.cx;
  const lz = z - sw.cz;
  const rimFlatten = 1 - smooth01((uRadial - 0.82) / 0.18);

  if (sw.theme === "sanctum") {
    return sw.baseY;
  }

  if (sw.run) {
    const { heading, drop } = sw.run;
    const along = (lx * Math.cos(heading) + lz * Math.sin(heading)) / sw.radius;
    const bank = Math.abs(meadowBank(sw, x, z));
    // Ease from the high catchment into a sustained pitch, then flatten
    // through takeoff. Keep the shoulders banked all the way to the edge.
    const grade = 1 - smooth01((along + 0.98) / 2.02);
    const shoulder = smooth01((bank - 0.18) / 0.5);
    const ridge = 0.18 + 0.09 * Math.sin(along * 6 + sw.seed);
    return sw.baseY + drop * (grade + shoulder * ridge + bank * bank * 0.19);
  }

  // Gentle rolling green meadow undulation
  let y =
    sw.baseY +
    (1.6 * Math.cos(lx * 0.055 + sw.seed) * Math.cos(lz * 0.055 - sw.seed) +
      0.8 * Math.sin(lx * 0.11 - lz * 0.09 + sw.seed * 2.1)) *
      rimFlatten;

  // Add sculpted hilltops / low-poly central peaks
  for (let i = 0; i < sw.peaks.length; i++) {
    const pk = sw.peaks[i];
    const dx = lx - pk.dx;
    const dz = lz - pk.dz;
    const d = Math.hypot(dx, dz);
    if (d < pk.radius) {
      const flatR = pk.flatTopRadius ?? 0;
      let t = 1;
      if (d > flatR) {
        const q = 1 - (d - flatR) / Math.max(1, pk.radius - flatR);
        // Faceted angular ridge ribs when peak is tall (> 25 m)
        const ang = Math.atan2(dz, dx);
        const rib =
          pk.height > 25
            ? 1 + 0.12 * Math.cos(5 * ang + sw.seed * 1.9) * (1 - q)
            : 1;
        t = Math.min(1, q * (pk.flatTopRadius ? smooth01(q) : Math.sqrt(q)) * rib);
      }
      const py = sw.baseY + pk.height * t * rimFlatten;
      if (py > y) y = py;
    }
  }

  // Carve recessed turquoise lagoon / stream bed
  if (sw.pool) {
    const p = sw.pool;
    const q = Math.hypot((lx - p.dx) / p.rx, (lz - p.dz) / p.rz);
    if (q < 1.15) {
      const cut = 1 - smooth01((q - 0.68) / 0.47);
      const bedY = sw.baseY - p.depth;
      y = y + (bedY - y) * cut;
    }
  }

  // Carve waterfall outlet notch right at each waterfall's rim angle
  const ang = Math.atan2(lz, lx);
  for (let i = 0; i < sw.waterfalls.length; i++) {
    const wf = sw.waterfalls[i];
    let da = ang - wf.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    const arcDist = Math.abs(da) * sw.radius;
    if (arcDist < wf.width * 1.3 && uRadial > 0.45) {
      const notch =
        (1 - smooth01((arcDist - wf.width * 0.45) / (wf.width * 0.85))) *
        smooth01((uRadial - 0.45) / 0.25);
      const target = sw.baseY - 0.75;
      if (y > target) y = y + (target - y) * notch;
    }
  }

  // Carve wide, level walk-in approach plazas at any Sky-World tunnel mouth
  for (let ti = 0; ti < TUNNELS.length; ti++) {
    const tDef = TUNNELS[ti];
    const pts = tDef.points;
    for (let end = 0; end < 2; end++) {
      const pMouth = end === 0 ? pts[0] : pts[pts.length - 1];
      if (Math.abs(pMouth[1] - sw.baseY) > 42) continue;
      const pInner = end === 0 ? pts[1] : pts[pts.length - 2];
      let ox = pMouth[0] - pInner[0];
      let oz = pMouth[2] - pInner[2];
      const oLen = Math.hypot(ox, oz) || 1;
      ox /= oLen;
      oz /= oLen;

      const rx = x - pMouth[0];
      const rz = z - pMouth[2];
      const along = rx * ox + rz * oz;
      if (along < -5 || along > 26) continue;
      const lat = Math.abs(-rx * oz + rz * ox);
      if (lat > tDef.radius + 11) continue;

      const mouthFloor = pMouth[1] - tDef.floorDrop;
      const latBlend = smooth01((lat - (tDef.radius + 0.5)) / 10.5);
      const alongBlend =
        along < 0 ? smooth01((-along - 2) / 3) : smooth01((along - 13) / 13);
      const blend = Math.max(latBlend, alongBlend);
      y = mouthFloor + (y - mouthFloor) * blend;
    }
  }

  return y;
}

/** Transverse rows of a deck, from local -Z to +Z. Heights are world Y. */
export interface SkyDeck {
  kind: "bridge" | "temple" | "ramp";
  x: number;
  z: number;
  yaw: number;
  width: number;
  length: number;
  heights: readonly number[];
}

export interface CompiledSkyWorld {
  def: SkyWorldDef;
  maxRadius: number;
  minY: number;
  maxY: number;
  /** `(SKY_RING_COUNT + 1) * SKY_RADIAL_COUNT` cached top vertex heights */
  topGrid: Float32Array;
  /** `(SKY_RING_COUNT + 1) * SKY_RADIAL_COUNT` cached vertex X */
  xGrid: Float32Array;
  /** `(SKY_RING_COUNT + 1) * SKY_RADIAL_COUNT` cached vertex Z */
  zGrid: Float32Array;
  /** `SKY_RADIAL_COUNT` perimeter radii */
  rimRadii: Float32Array;
  decks: readonly SkyDeck[];
  /** Sky-trail course metadata (set by the course pass in `compileAll`
   *  for stops on `COURSE` — undefined on scenery isles): `seq` is the
   *  stop's index down the descent, `path` the painted corridor's
   *  polyline from the entry rim through any `via` waypoint to the exit
   *  rim (world XZ). Consumed by the deck paint (Task 4) and the scatter
   *  guard (Task 5); never read per-frame. */
  course?: { seq: number; path: readonly (readonly [number, number])[] };
}

function buildDecks(csw: CompiledSkyWorld): SkyDeck[] {
  const { id, cx, cz, baseY } = csw.def;
  const decks: SkyDeck[] = [];
  function bridge(dx: number, dz: number, yaw: number, length: number) {
    const x = cx + dx;
    const z = cz + dz;
    const abutment = (d: number) =>
      Math.max(baseY - 0.3, sampleSkyWorldSurface(csw, x + d * Math.sin(yaw), z + d * Math.cos(yaw)) ?? baseY) + 0.1;
    const start = abutment(-length / 2);
    const end = abutment(length / 2);
    const heights = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      return start + (end - start) * t + length * 0.24 * t * (1 - t);
    });
    decks.push({ kind: "bridge", x, z, yaw, width: 4.2, length, heights });
  }
  if (id === "olympus-main") {
    // Span the two outlets rather than burying the decks in the knoll.
    bridge(-6, 42, Math.PI / 2, 43);
    bridge(-27, 31, 0.3, 17);
    const x = cx - 26;
    const z = cz - 20;
    const yaw = 0.42;
    const y = (sampleSkyWorldSurface(csw, x, z) ?? baseY + 12.5) - 0.25;
    for (const [width, length, rise] of [[16.5, 21, 1.2], [14.8, 19.2, 1.85]]) {
      decks.push({ kind: "temple", x, z, yaw, width, length, heights: [y + rise, y + rise] });
    }
    const floor = y + 1.85;
    decks.push({
      kind: "ramp", x: x + 19.6 * Math.sin(yaw), z: z + 19.6 * Math.cos(yaw),
      yaw, width: 5.6, length: 20,
      heights: [floor, floor - 0.4, floor - 3, floor - 6, floor - 9, (sampleSkyWorldSurface(csw, x + 29.6 * Math.sin(yaw), z + 29.6 * Math.cos(yaw)) ?? baseY + 3.4) + 0.12],
    });
  } else if (id === "canals-upper") {
    bridge(-10, 28, 1.6, 42);
  } else if (id === "canals-middle") {
    bridge(-14, 1, 0.06, 32);
  } else if (id === "canals-lower") {
    bridge(2, 0, 0.7, 35);
  } else if (id === "cloudwatch-main") {
    bridge(18, 17, 0.6, 38);
  }
  return decks;
}

/** Nearest distance (world XZ) from `(x, z)` to this stop's painted
 *  course corridor — `Infinity` on scenery isles and anywhere without
 *  course data. The deck paint and the scatter guard share it so the
 *  painted path and its clearance always agree (sky-trail Tasks 4–5);
 *  one bounded query per call (the path is at most three segments). */
export function skyCoursePathDist(
  csw: CompiledSkyWorld,
  x: number,
  z: number,
): number {
  const path = csw.course?.path;
  if (!path || path.length < 2) return Infinity;
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    const ax = path[i][0];
    const az = path[i][1];
    const dx = path[i + 1][0] - ax;
    const dz = path[i + 1][1] - az;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lenSq));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

export function sampleSkyDeck(deck: SkyDeck, x: number, z: number): number | null {
  const dx = x - deck.x;
  const dz = z - deck.z;
  const ca = Math.cos(deck.yaw);
  const sa = Math.sin(deck.yaw);
  if (Math.abs(dx * ca - dz * sa) > deck.width / 2) return null;
  const t = (dx * sa + dz * ca) / deck.length + 0.5;
  if (t < -0.002 || t > 1.002) return null;
  const u = t < 0 ? 0 : t > 1 ? 1 : t;
  const f = u * (deck.heights.length - 1);
  const i = Math.min(Math.floor(f), deck.heights.length - 2);
  return deck.heights[i] + (deck.heights[i + 1] - deck.heights[i]) * (f - i);
}

/** Compiles every authored sky world (cached grid, rim radii, decks) and
 *  then runs the sky-course passes over the finished list — the course
 *  metadata, its module-load authoring asserts, and the bridged-pair
 *  decks all need every grid already built (sky-trail plan Tasks 1+3). */
function compileAll(): CompiledSkyWorld[] {
  const list = SKY_WORLDS.map(
    (sw, swIdx) => {
      const nVerts = (SKY_RING_COUNT + 1) * SKY_RADIAL_COUNT;
      const topGrid = new Float32Array(nVerts);
      const xGrid = new Float32Array(nVerts);
      const zGrid = new Float32Array(nVerts);
      const rimRadii = new Float32Array(SKY_RADIAL_COUNT);

      let maxRadius = 0;
      let maxY = sw.baseY;

      for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
        const ang = (s / SKY_RADIAL_COUNT) * Math.PI * 2;
        const rRim = skyWorldRadiusAt(sw, ang);
        rimRadii[s] = rRim;
        if (rRim > maxRadius) maxRadius = rRim;
      }

      for (let r = 0; r <= SKY_RING_COUNT; r++) {
        const u = r / SKY_RING_COUNT;
        for (let s = 0; s < SKY_RADIAL_COUNT; s++) {
          const idx = r * SKY_RADIAL_COUNT + s;
          if (r === 0) {
            xGrid[idx] = sw.cx;
            zGrid[idx] = sw.cz;
            const y0 = skyWorldAnalyticTop(sw, sw.cx, sw.cz, 0);
            topGrid[idx] = y0;
            if (y0 > maxY) maxY = y0;
            continue;
          }
          const ang = (s / SKY_RADIAL_COUNT) * Math.PI * 2;
          const rad = rimRadii[s] * u;
          const vx = sw.cx + Math.cos(ang) * rad;
          const vz = sw.cz + Math.sin(ang) * rad;
          xGrid[idx] = vx;
          zGrid[idx] = vz;
          let vy = skyWorldAnalyticTop(sw, vx, vz, u);
          // Subtle crisp low-poly facet jitter on non-rim interior vertices
          if (r < SKY_RING_COUNT && sw.theme !== "sanctum" && !sw.run) {
            vy += (hash2(r, s, swIdx * 31 + 7) - 0.5) * 0.12;
          }
          topGrid[idx] = vy;
          if (vy > maxY) maxY = vy;
        }
      }

      const csw: CompiledSkyWorld = {
        def: sw,
        maxRadius: maxRadius + 2.5,
        minY: sw.baseY - sw.depth - 4,
        maxY: maxY + 6,
        topGrid,
        xGrid,
        zGrid,
        rimRadii,
        decks: [],
      };
      csw.decks = buildDecks(csw);
      return csw;
    },
  );
  buildSkyCourse(list);
  appendLinkDecks(list);
  return list;
}

/** The sky-course pass (sky-trail plan Task 1): certify the authored
 *  course against the compiled worlds — the module-load assert pattern
 *  (it fires at dev boot, never mid-flight; pure throws, so a
 *  strict-mode double import runs it idempotently) — then write each
 *  stop's `course` metadata: the paint corridor's polyline from the
 *  entry rim (facing the previous stop — the launch deck for stop 0)
 *  through any `via` waypoint to the exit rim (facing the next stop —
 *  the Mainland track's start butte for the last). Rim points sit at
 *  0.92 × the local rim radius along each bearing (`skyWorldRadiusAt`),
 *  just inside the organic perimeter. */
function buildSkyCourse(list: CompiledSkyWorld[]): void {
  const byId = new Map<string, CompiledSkyWorld>();
  for (const csw of list) byId.set(csw.def.id, csw);

  // Every stop exists; none appears twice.
  const stops = COURSE.map((stop) => {
    const csw = byId.get(stop.id);
    if (!csw) throw new Error(`sky-course: unknown stop ${stop.id}`);
    return csw;
  });
  const seen = new Set<string>();
  for (const { def } of stops) {
    if (seen.has(def.id))
      throw new Error(`sky-course: stop ${def.id} appears twice`);
    seen.add(def.id);
  }

  // Links join distinct course stops, at most one link per stop, and the
  // pair is consecutive in the descent (a bridge spans exactly one beat).
  const seqOf = new Map<string, number>();
  stops.forEach((csw, i) => seqOf.set(csw.def.id, i));
  const linkOf = new Map<string, string>();
  for (const { a, b } of COURSE_LINKS) {
    if (!seen.has(a) || !seen.has(b))
      throw new Error(`sky-course: link ${a}—${b} is not between course stops`);
    if (a === b)
      throw new Error(`sky-course: link ${a}—${b} joins a stop to itself`);
    if (linkOf.has(a) || linkOf.has(b))
      throw new Error(`sky-course: stop ${a} or ${b} is linked twice`);
    if (Math.abs(seqOf.get(a)! - seqOf.get(b)!) !== 1)
      throw new Error(
        `sky-course: link ${a}—${b} is not between consecutive stops`,
      );
    linkOf.set(a, b);
    linkOf.set(b, a);
  }

  // The 340 m analytic-landing floor (surfaceHeight's sky branch gates at
  // maxAccept > 320 — decks lower than this cannot be landed on).
  for (const { def } of stops) {
    if (def.baseY < 340)
      throw new Error(`sky-course: stop ${def.id} sits below the 340 landing floor`);
  }

  // Consecutive beats: exit-to-entry chaining, disjoint disks (exact rims
  // at the pair bearing), and a real span for bridged pairs (Task 3's
  // endpoints stay overlap-free). Both-fixed pairs are shipped geometry
  // (cluster A's under-rim terraces, the overlapping canals pair) and
  // are exempt from the disk rule only.
  for (let i = 1; i < stops.length; i++) {
    const prev = stops[i - 1].def;
    const next = stops[i].def;
    const prevExitY = prev.baseY - (prev.run?.drop ?? 0);
    const beat = prevExitY - next.baseY;
    if (beat < -5 || beat > 150)
      throw new Error(
        `sky-course: beat ${prev.id}→${next.id} drops ${beat.toFixed(1)} m (outside [−5, 150])`,
      );
    const bearing = Math.atan2(next.cz - prev.cz, next.cx - prev.cx);
    const d = Math.hypot(next.cx - prev.cx, next.cz - prev.cz);
    const rimPrev = skyWorldRadiusAt(prev, bearing);
    const rimNext = skyWorldRadiusAt(next, bearing + Math.PI);
    const bothFixed =
      SKY_COURSE_FIXED.has(prev.id) && SKY_COURSE_FIXED.has(next.id);
    if (!bothFixed && d - rimPrev - rimNext < 5)
      throw new Error(
        `sky-course: stops ${prev.id} and ${next.id} overlap (rim gap < 5 m)`,
      );
    if (linkOf.get(prev.id) === next.id && d < 0.86 * (rimPrev + rimNext) + 5)
      throw new Error(
        `sky-course: bridged pair ${prev.id}—${next.id} leaves no span for a deck`,
      );
  }

  // Phantom tunnel plazas: a moved stop that drifts under a tunnel mouth
  // would grow an unauthored walk-in plaza (skyWorldAnalyticTop carves at
  // |mouthY − baseY| ≤ 42). The fixed hubs own their real plazas.
  for (const { def: sw } of stops) {
    if (SKY_COURSE_FIXED.has(sw.id)) continue;
    for (const tunnel of TUNNELS) {
      for (const mouth of [tunnel.points[0], tunnel.points[tunnel.points.length - 1]]) {
        if (Math.abs(mouth[1] - sw.baseY) > 42) continue;
        const dx = mouth[0] - sw.cx;
        const dz = mouth[2] - sw.cz;
        if (Math.hypot(dx, dz) < skyWorldRadiusAt(sw, Math.atan2(dz, dx)))
          throw new Error(
            `sky-course: stop ${sw.id} grows a phantom plaza at tunnel mouth (${mouth[0]}, ${mouth[2]})`,
          );
      }
    }
  }

  // Course metadata: the paint corridor per stop.
  stops.forEach((csw, seq) => {
    const sw = csw.def;
    const from: readonly [number, number] =
      seq === 0
        ? [SUMMIT.deckCenter[0], SUMMIT.deckCenter[2]]
        : [stops[seq - 1].def.cx, stops[seq - 1].def.cz];
    const to: readonly [number, number] =
      seq === stops.length - 1
        ? [0, -62] // the downhill track's start butte
        : [stops[seq + 1].def.cx, stops[seq + 1].def.cz];
    const entryAng = Math.atan2(from[1] - sw.cz, from[0] - sw.cx);
    const exitAng = Math.atan2(to[1] - sw.cz, to[0] - sw.cx);
    const entryR = 0.92 * skyWorldRadiusAt(sw, entryAng);
    const exitR = 0.92 * skyWorldRadiusAt(sw, exitAng);
    const entry: readonly [number, number] = [
      sw.cx + Math.cos(entryAng) * entryR,
      sw.cz + Math.sin(entryAng) * entryR,
    ];
    const exit: readonly [number, number] = [
      sw.cx + Math.cos(exitAng) * exitR,
      sw.cz + Math.sin(exitAng) * exitR,
    ];
    const path: readonly (readonly [number, number])[] = COURSE[seq].via
      ? [entry, COURSE[seq].via, exit]
      : [entry, exit];
    csw.course = { seq, path };
  });
}

/** The link-deck pass (sky-trail plan Task 3): span each bridged pair
 *  with exactly one rideable deck on the owner (`a`) — the trail
 *  segment that joins the pair into one crossing. Unlike the
 *  island-local `bridge()` (whose single-owner clamp would hoist the
 *  far end to A's altitude), each abutment samples its OWN stop's
 *  compiled surface and clamps against its OWN baseY, so the deck
 *  meets real turf on both meadow pitches. Ends bury 3 m inside each
 *  disk at 0.86 × the pair-bearing rim; the heights ride `bridge()`'s
 *  13-sample lerp with the same arch term. Both abutment samples must
 *  be non-null (asserted at dev boot). Everything downstream —
 *  `addCrossing` rails, the collider fold, `sampleSkyDeck` — is the
 *  existing deck pipeline, untouched. */
function appendLinkDecks(list: CompiledSkyWorld[]): void {
  const byId = new Map<string, CompiledSkyWorld>();
  for (const csw of list) byId.set(csw.def.id, csw);
  const owners = new Set<string>();
  for (const { a, b } of COURSE_LINKS) {
    const owner = byId.get(a);
    const other = byId.get(b);
    if (!owner || !other)
      throw new Error(`sky-course: link ${a}—${b} names a non-existent stop`);
    if (owners.has(a)) throw new Error(`sky-course: stop ${a} owns two link decks`);
    owners.add(a);
    const A = owner.def;
    const B = other.def;
    const dx = B.cx - A.cx;
    const dz = B.cz - A.cz;
    const d = Math.hypot(dx, dz) || 1;
    const ax = dx / d;
    const az = dz / d;
    const bearing = Math.atan2(dz, dx);
    // Abutments sit inside each disk so they sample real turf.
    const eAx = A.cx + ax * (skyWorldRadiusAt(A, bearing) * 0.86 - 3);
    const eAz = A.cz + az * (skyWorldRadiusAt(A, bearing) * 0.86 - 3);
    const eBx = B.cx - ax * (skyWorldRadiusAt(B, bearing + Math.PI) * 0.86 - 3);
    const eBz = B.cz - az * (skyWorldRadiusAt(B, bearing + Math.PI) * 0.86 - 3);
    const surfA = sampleSkyWorldSurface(owner, eAx, eAz);
    const surfB = sampleSkyWorldSurface(other, eBx, eBz);
    if (surfA == null)
      throw new Error(`sky-course: link ${a}—${b} abutment leaves ${a}'s turf`);
    if (surfB == null)
      throw new Error(`sky-course: link ${a}—${b} abutment leaves ${b}'s turf`);
    // Per-side abutment clamps: each end hugs its own stop's altitude.
    const start = Math.max(A.baseY - 0.3, surfA) + 0.1;
    const end = Math.max(B.baseY - 0.3, surfB) + 0.1;
    const length = Math.hypot(eBx - eAx, eBz - eAz);
    const heights = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12;
      return start + (end - start) * t + length * 0.24 * t * (1 - t);
    });
    owner.decks = [
      ...owner.decks,
      {
        kind: "bridge",
        x: (eAx + eBx) / 2,
        z: (eAz + eBz) / 2,
        yaw: Math.atan2(ax, az),
        width: 4.2,
        length,
        heights,
      },
    ];
  }
}

export const COMPILED_SKY_WORLDS: readonly CompiledSkyWorld[] = compileAll();

/** Samples the exact polar-ring triangle height on `csw` at `(x, z)`, or returns
 *  `null` if `(x, z)` is outside the island's polygon or inside a tunnel cutout. */
export function sampleSkyWorldSurface(
  csw: CompiledSkyWorld,
  x: number,
  z: number,
): number | null {
  const lx = x - csw.def.cx;
  const lz = z - csw.def.cz;
  if (Math.abs(lx) > csw.maxRadius || Math.abs(lz) > csw.maxRadius) return null;

  let ang = Math.atan2(lz, lx);
  if (ang < 0) ang += Math.PI * 2;
  const segFloat = (ang / (Math.PI * 2)) * SKY_RADIAL_COUNT;
  const s0 = Math.floor(segFloat) % SKY_RADIAL_COUNT;
  const s1 = (s0 + 1) % SKY_RADIAL_COUNT;
  const rim = SKY_RING_COUNT * SKY_RADIAL_COUNT;
  const ex0 = csw.xGrid[rim + s0] - csw.def.cx;
  const ez0 = csw.zGrid[rim + s0] - csw.def.cz;
  const ex1 = csw.xGrid[rim + s1] - csw.def.cx;
  const ez1 = csw.zGrid[rim + s1] - csw.def.cz;

  // Cross-product radial fraction `u` against the outer segment (ex0,ez0)->(ex1,ez1)
  const denom = ex0 * ez1 - ez0 * ex1;
  if (Math.abs(denom) < 1e-5) return null;
  const w0 = (lx * ez1 - lz * ex1) / denom;
  const w1 = (ex0 * lz - ez0 * lx) / denom;
  const u = w0 + w1;
  if (u > 1.000001) return null;

  const clampedU = Math.min(1, Math.max(0, u));
  const ringFloat = clampedU * SKY_RING_COUNT;
  const rIdx = Math.min(SKY_RING_COUNT - 1, Math.floor(ringFloat));
  const ru = ringFloat - rIdx;
  // The outer edge is longer than the inner one. Use the actual triangle
  // weights in radial coordinates, not a unit-square UV interpolation.
  const side = w1 * SKY_RING_COUNT;

  let y: number;
  if (rIdx === 0) {
    // Inner fan triangle: center (0, s0) -> (1, s0) -> (1, s1)
    const yC = csw.topGrid[0];
    const yA = csw.topGrid[SKY_RADIAL_COUNT + s0];
    const yB = csw.topGrid[SKY_RADIAL_COUNT + s1];
    y = yC + (ru - side) * (yA - yC) + side * (yB - yC);
  } else {
    // Polar quad (rIdx, s0), (rIdx, s1), (rIdx+1, s0), (rIdx+1, s1)
    // Split along diagonal (rIdx, s0) -> (rIdx+1, s1) (matches sky-islands.tsx!)
    const y00 = csw.topGrid[rIdx * SKY_RADIAL_COUNT + s0];
    const y01 = csw.topGrid[rIdx * SKY_RADIAL_COUNT + s1];
    const y10 = csw.topGrid[(rIdx + 1) * SKY_RADIAL_COUNT + s0];
    const y11 = csw.topGrid[(rIdx + 1) * SKY_RADIAL_COUNT + s1];
    if (side <= ru * (rIdx + 1)) {
      y = y00 + ru * (y10 - y00) + side / (rIdx + 1) * (y11 - y10);
    } else {
      const innerWeight = (side - ru * (rIdx + 1)) / rIdx;
      y = y00 + innerWeight * (y01 - y00) + ru * (y11 - y00);
    }
  }

  if (isInsideTunnelCutout(x, y, z)) return null;
  return y;
}

const SORTED_SKY_WORLDS: readonly CompiledSkyWorld[] = [
  ...COMPILED_SKY_WORLDS,
].sort((a, b) => b.maxY - a.maxY);

/** Approximate the hull taper below each rim, leaving tunnel approaches open. */
export function constrainFlightAgainstSkyWorlds(
  pos: { x: number; y: number; z: number },
  prevPos: { x: number; y: number; z: number },
  state: { velY: number },
): void {
  if (pos.y < 320) return;
  for (let i = 0; i < COMPILED_SKY_WORLDS.length; i++) {
    const csw = COMPILED_SKY_WORLDS[i];
    const sw = csw.def;
    if (pos.y < csw.minY || pos.y >= (sw.run ? csw.maxY : sw.baseY - 2.2)) continue;
    const dx = pos.x - sw.cx;
    const dz = pos.z - sw.cz;
    if (Math.abs(dx) > csw.maxRadius || Math.abs(dz) > csw.maxRadius) continue;

    let ang = Math.atan2(dz, dx);
    if (ang < 0) ang += Math.PI * 2;
    const segment = (ang / (Math.PI * 2)) * SKY_RADIAL_COUNT;
    const s0 = Math.floor(segment) % SKY_RADIAL_COUNT;
    const s1 = (s0 + 1) % SKY_RADIAL_COUNT;
    const t = segment - Math.floor(segment);
    const rimR = csw.rimRadii[s0] * (1 - t) + csw.rimRadii[s1] * t;
    const rim = SKY_RING_COUNT * SKY_RADIAL_COUNT;
    const rimY = sw.run
      ? csw.topGrid[rim + s0] * (1 - t) + csw.topGrid[rim + s1] * t
      : sw.baseY;
    if (pos.y >= rimY - 2.2) continue;
    const depthFrac = (rimY - pos.y) / (sw.depth + rimY - sw.baseY);
    if (depthFrac <= 0 || depthFrac > 1.0) continue;

    const hullR = rimR * Math.pow(Math.max(0, 1 - depthFrac), 0.72);
    const dist = Math.hypot(dx, dz);
    if (dist < hullR + 1.6) {
      if (sw.run) {
        const ground = sampleSkyWorldSurface(csw, pos.x, pos.z);
        if (ground !== null && pos.y >= ground - 3.2) continue;
      }
      if (findTunnelAt(pos.x, pos.y, pos.z, 4.8) !== null) continue;
      if (dist > 1e-3) {
        const pushR = hullR + 1.8;
        pos.x = sw.cx + (dx / dist) * pushR;
        pos.z = sw.cz + (dz / dist) * pushR;
      } else {
        pos.x = prevPos.x;
        pos.z = prevPos.z;
      }
      if (state.velY > 0) state.velY = -2;
    }
  }
}

function consider(
  r: DeckRect,
  x: number,
  z: number,
  playerY: number,
  h: number,
): number {
  return x >= r.x0 &&
    x <= r.x1 &&
    z >= r.z0 &&
    z <= r.z1 &&
    r.top <= playerY + 2.6 &&
    r.top > h
    ? r.top
    : h;
}

/** Unified analytic landing surface across:
 *  1) Active 3D Sky/Mainland Tunnels (`tunnel.floorY`),
 *  2) Contoured Sky Worlds and decks (`SORTED_SKY_WORLDS`, top-down with
 *     early exit so we skip lower layers AND skip `terrainSurface` noise when
 *     already over a high Sky World!),
 *  3) Cantilevered wooden piers & World-0 POI landmark roofs,
 *  4) Mainland ground terrain (`terrainSurface`). */
export function surfaceHeight(x: number, z: number, playerY: number): number {
  const tunnel = findTunnelAt(x, playerY, z, 1.5);
  if (tunnel) return tunnel.floorY;

  let h = -Infinity;
  const maxAccept = playerY + 3.2;

  if (maxAccept > 320) {
    for (let i = 0; i < SORTED_SKY_WORLDS.length; i++) {
      const csw = SORTED_SKY_WORLDS[i];
      if (csw.maxY <= h) break; // All remaining Sky Worlds are lower than `h`!
      if (maxAccept < csw.def.baseY - 3) continue;
      if (Math.abs(x - csw.def.cx) > csw.maxRadius || Math.abs(z - csw.def.cz) > csw.maxRadius) continue;
      for (const deck of csw.decks) {
        const y = sampleSkyDeck(deck, x, z);
        if (y !== null && y <= maxAccept && y > h) h = y;
      }
      const swTop = sampleSkyWorldSurface(csw, x, z);
      if (swTop !== null && swTop <= maxAccept && swTop > h) {
        h = swTop;
      }
    }
  }
  for (const rect of WALKABLE_RECTS) h = consider(rect, x, z, playerY, h);

  // Only evaluate Mainland multi-octave terrain noise if no Sky World > 260m
  // already owns `(x, z)` beneath the player!
  if (h < 260) {
    const th = terrainSurface(x, z);
    if (th > h) h = th;
    if (getActiveIndex() === 0 && maxAccept < 320) {
      for (let i = 0; i < POI_RECTS.length; i++) {
        h = consider(POI_RECTS[i], x, z, playerY, h);
      }
    }
  }

  return h;
}
