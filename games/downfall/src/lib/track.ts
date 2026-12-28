// The authored downhill track — the biking.png ribbon (downhill-tracks
// plan Task 1). One continuous winding trail descends every world's
// origin island from the start butte under the sky-spawn column
// (SUMMIT.spawnPos = (0, 2998, −62), so the 3 km freefall lands on the
// track's first meadow) down to the Bottom Portal Well's plaza — the
// finish gate to the next world.
//
// The cross-section is up to THREE stacked ground tiers — laterally
// offset benches at authored heights, separated by crisp cliff lips
// (`LIP_W`): riding off a band's edge drops you onto the line below,
// which is how the player switches paths (spatial, never a key). The
// tier bands braid together (offsets → 0) at the route's corners and
// merge to a single bench for the final causeway over the river mouth
// into the portal plaza.
//
// INVARIANTS (load-bearing — verified by hand against lib/terrain.ts and
// lib/tunnels.ts):
//   1. TRACK[].y is MONOTONIC NON-INCREASING start → finish. The lateral
//      tier offsets (t0/t2) may rise toward a wall, but every line's
//      trend is down.
//   2. The route is WORLD-INVARIANT authored geometry, exactly like
//      BOTTOM_PORTAL / SUMMIT / TUNNELS: no per-world jitter. The five
//      worlds differ around it through terrain params and palettes, and
//      the fixed spline keeps the verified clearances exact on every
//      world (the mainland tunnel bores stay ≥ ~30 m clear, the landmark
//      crag pads are never approached, the portal basin's blend takes
//      over where the route ends). Jitter was rejected deliberately: a
//      shifted corridor could clip a tunnel bore on some world, and
//      world-0's boot-time authored scatter (lib/props.ts) guards
//      against the same spline.
//   3. The whole corridor (bands + shoulders, ≤ ~160 m from the origin)
//      stays well inside the origin island on every world — the generic
//      islands' shore falloff starts ≥ ~304 m out (plan overview).
//   4. Tier cliffs are tuned for the 2.5 m collider chords: the
//      authored walls (butte 6 m, traverse 7–8 m) with the 0.4 m LIP_W
//      render as one-cell faces at 67–73° — below the 0.42 walkable-
//      normal gate in lib/contact.ts (blocked) and outside faceColor's
//      0.58 trail-paint gate (rock, not path). Measured: ~83% of lip
//      chord cells blocked, ~11% painted; the residual mid-window
//      alignments soften isolated cells into steep scrambles —
//      accepted (no fail state; the authored merge ramps are the real
//      switches). Steps below ~5.4 m do NOT guarantee blocked chords
//      and appear only where the data wants ramps (the braids and
//      merges — walkable by design).
//   5. The route is always completable on foot: the CENTER band is
//      continuous start → finish (never NaN), and the outer bands
//      end as authored merge ramps (offsets → 0 BEFORE NaN — see
//      TrackNode.t0), so every line can be left, but the descent can
//      always be finished.
//
// This module is deliberately dependency-free (no three.js): lib/terrain
// carves it into terrainHeight (Task 2), the chunks color pass paints
// it (Task 3), and the scatter guards skip it (Task 5) — all in both
// directions of the import graph, like lib/worlds.

/** One authored control point of the downhill spline.
 *  Coordinates are world-space metres, shared by every world. */
export interface TrackNode {
  /** Centerline position (the center tier's mid line). */
  x: number;
  z: number;
  /** Centerline bench height (m). Monotonic non-increasing (see header). */
  y: number;
  /** Half-width of ONE tier band (m) — bands are 2w wide, the full
   *  three-band corridor spans 6w + lips. */
  w: number;
  /** Left-of-travel band height OFFSET from y (m). NaN = band absent
   *  from this node on. Author offsets to 0 BEFORE NaN-izing so a band
   *  ends as a merge (a ramp), never a step. */
  t0: number;
  /** Right-of-travel band height offset (m). NaN = absent. */
  t2: number;
}

// The authored route — fourteen nodes, thirteen segments. Clearances
// verified by hand (see header invariant 2):
//   · the mainland tunnel bores (lib/tunnels 8 & 9, spine z ≈ 50–66)
//     stay ≥ ~30 m from every centerline (corridor reach ≤ 21 m);
//   · the world-0 landmark pads (Bastion −86,128 · Outpost 88,114 ·
//     Tinker Cove 46,205 · ship-house 58.5,195 · bridge pylons ±56,88 ·
//     arch/mill 23,148) are never approached;
//   · the route ends INSIDE the portal basin's outer blend (r ≈ 50 <
//     52) with agreeing heights (~5.5 m vs the 4.6 m plaza), so the
//     causeway hands into the plaza floor continuously and
//     applyBottomPortalBasin (which runs after the carve) owns the pit.
// Tier braids: N3 and N6 flatten (t0/t2 → 0) so the corner fans carry
// no height creases; N7→N8 sweeps the high side from right to left
// mid-segment (the lines braid down the stretch); N10 on merges to the
// single-bench causeway.
export const TRACK: readonly TrackNode[] = [
  // Start butte: a three-terrace mesa standing over the river mouth,
  // directly under the spawn column — the freefall's landing meadow.
  { x: 0, z: -62, y: 62, w: 5, t0: 6, t2: -6 },
  // ENE causeway ridge off the butte, the sea-and-canyon to the right.
  { x: 30, z: -56, y: 56, w: 4.5, t0: 5, t2: -6 },
  // Easing toward the braid as the route turns up the east flank.
  { x: 62, z: -44, y: 50, w: 4, t0: 3, t2: -5 },
  // BRAID 1 — the three lines merge into one wide shelf under the turn.
  { x: 90, z: -30, y: 45, w: 4, t0: 0, t2: 0 },
  // The east-massif traverse: deep-cut benches against the rock wall
  // (the biking.png cut-sidehill read — wall on the right, tiers
  // stepping down toward the canyon on the left).
  { x: 112, z: -12, y: 40, w: 4, t0: -7, t2: 7 },
  { x: 122, z: 10, y: 35, w: 4, t0: -7, t2: 8 },
  // BRAID 2 — merge again through the big corner at the traverse's end.
  { x: 116, z: 30, y: 30, w: 4, t0: 0, t2: 0 },
  // Leaving the massif: the high side sweeps right→left down the next
  // stretch (the mid-segment interpolation braids the lines across).
  { x: 92, z: 26, y: 24, w: 4, t0: -3, t2: 3 },
  { x: 64, z: -14, y: 17, w: 4, t0: 5, t2: -5 },
  // Converging over the low east meadow toward the river.
  { x: 30, z: -26, y: 12, w: 4.5, t0: 1, t2: -2 },
  // The causeway over the river mouth — wide, single-line, soft tiers.
  { x: 4, z: -34, y: 9, w: 5.5, t0: 0, t2: 0 },
  // The bend toward the portal plaza; outer bands ended as merges above.
  { x: -14, z: -30, y: 7.5, w: 5.5, t0: NaN, t2: NaN },
  // Due-north finale: the single bench rides into the basin blend.
  { x: -2, z: -14, y: 6.5, w: 5.5, t0: NaN, t2: NaN },
  // Inside the basin's outer blend (r ≈ 50 < 52): heights agree with
  // the plaza, applyBottomPortalBasin takes over from here.
  { x: -2, z: -2, y: 5.5, w: 5.5, t0: NaN, t2: NaN },
];

// ---------------------------------------------------------------------------
// Compiled segment cache + global bounds (the lib/tunnels compileSegments
// pattern) for O(1) rejects: every segment carries its corridor-inflated
// AABB; a point only projects onto segments whose AABB contains it.
// ---------------------------------------------------------------------------

/** The cliff lip between two tier bands (m): the carve target steps
 *  across this lateral distance. Deliberately NARROWER than the 2.5 m
 *  chord cells (downhill-tracks Task 4): a lip wider than a chord lets
 *  world-grid samples land inside the ramp, splitting the tier step
 *  across two half-height cells — measured at 1.6 m only ~54% of lip
 *  cells fell below the 0.42 walk gate and ~38% of the cliff faces
 *  took trail paint. At 0.4 m the typical chord straddles flat-to-flat
 *  and carries the full step (6–8 m over one cell — 67–73°): measured
 *  ~83% of lip cells blocked, ~11% painted; the residual mid-window
 *  alignments soften isolated cells into steep scrambles, accepted —
 *  no fail state, and the authored merges are the real switches. */
const LIP_W = 0.4;
/** The outer shoulder (m): the carve's force eases to zero this far
 *  beyond the outermost present band — the bench blends into whatever
 *  the mountain is doing (and over open water the bench ends in a
 *  painted cut face). */
export const SHOULDER_W = 9;

interface TrackSeg {
  /** Segment start (node k) and delta to node k+1. */
  ax: number;
  az: number;
  dx: number;
  dz: number;
  lenSq: number;
  /** Interpolated node values (y/w) and band offsets (l/r, NaN kept). */
  y0: number;
  y1: number;
  w0: number;
  w1: number;
  l0: number;
  l1: number;
  r0: number;
  r1: number;
  /** Band presence on THIS segment: present iff non-NaN at both ends
   *  (bands authored to merge before they go NaN — see TrackNode.t0). */
  hasL: boolean;
  hasR: boolean;
  /** Cumulative arc length at the segment start. */
  along0: number;
  /** Corridor-inflated AABB (3·maxW + SHOULDER_W beyond the line). */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

function compileTrack(): {
  segs: readonly TrackSeg[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const segs: TrackSeg[] = [];
  let along = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let k = 0; k < TRACK.length - 1; k++) {
    const a = TRACK[k];
    const b = TRACK[k + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const lenSq = Math.max(1e-6, dx * dx + dz * dz);
    const reach = 3 * Math.max(a.w, b.w) + SHOULDER_W;
    segs.push({
      ax: a.x,
      az: a.z,
      dx,
      dz,
      lenSq,
      y0: a.y,
      y1: b.y,
      w0: a.w,
      w1: b.w,
      l0: a.t0,
      l1: b.t0,
      r0: a.t2,
      r1: b.t2,
      hasL: Number.isFinite(a.t0) && Number.isFinite(b.t0),
      hasR: Number.isFinite(a.t2) && Number.isFinite(b.t2),
      along0: along,
      x0: Math.min(a.x, b.x) - reach,
      x1: Math.max(a.x, b.x) + reach,
      z0: Math.min(a.z, b.z) - reach,
      z1: Math.max(a.z, b.z) + reach,
    });
    along += Math.sqrt(lenSq);
    minX = Math.min(minX, Math.min(a.x, b.x) - reach);
    maxX = Math.max(maxX, Math.max(a.x, b.x) + reach);
    minZ = Math.min(minZ, Math.min(a.z, b.z) - reach);
    maxZ = Math.max(maxZ, Math.max(a.z, b.z) + reach);
  }
  return { segs, minX, maxX, minZ, maxZ };
}

const COMPILED = compileTrack();
const SEGS = COMPILED.segs;

// ---------------------------------------------------------------------------
// Queries. Everything returns module-scratch data (the faceColor pattern):
// allocation-free for the terrain hot path and the per-triangle color
// pass. Single-threaded frame loop — a profile is valid until the next
// trackProfile/trackDistance call.
// ---------------------------------------------------------------------------

export interface TrackProfile {
  /** Signed lateral offset from the centerline (+ = right of travel, m).
   *  At corners the closest point is the shared node and the lateral
   *  axis is the two segments' bisector (the corridor fans smoothly). */
  u: number;
  /** Arc length from the route start (m). */
  along: number;
  /** Interpolated centerline height (m). */
  y: number;
  /** Interpolated band half-width (m). */
  w: number;
  /** Band heights [left, center, right] (m); NaN = band absent here. */
  tiers: [number, number, number];
  /** The tier band whose lateral span contains the point; -1 in a lip,
   *  shoulder, or an absent band's slice. */
  band: number;
  /** The carve target height at this point (m) — the containing band's
   *  height, the lip ramp near present-band boundaries, or the nearest
   *  present band's height out in the shoulder. */
  target: number;
  /** The carve force 0..1 — 1 inside the bands and across the lips,
   *  easing to 0 across the outer shoulder and past the route's ends. */
  force: number;
  /** Distance from the nearest present band's region (m; 0 inside). */
  edgeDist: number;
  /** How far past the route's first/last node the closest point sits
   *  (m; 0 anywhere the corridor continues). */
  overshoot: number;
}

const SCRATCH: TrackProfile = {
  u: 0,
  along: 0,
  y: 0,
  w: 0,
  tiers: [NaN, 0, NaN],
  band: -1,
  target: NaN,
  force: 0,
  edgeDist: 0,
  overshoot: 0,
};

// Section-walk scratch (never escapes this module): the band centers
// [left, center, right] and their present flags per query.
const CENTERS: [number, number, number] = [0, 0, 0];
const HEIGHTS: [number, number, number] = [0, 0, 0];
const PRESENT: [boolean, boolean, boolean] = [false, true, false];

function smoothstep(x: number, lo: number, hi: number): number {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

function linearRamp(x: number, lo: number, hi: number): number {
  return Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
}

/** The cross-section at one lateral offset: which band owns u, the carve
 *  target (with the crisp lip ramps between present bands), and the
 *  shoulder-eased force. Deterministic: ties resolve to the lower band
 *  index, so braided sweeps and overlapping corridors pick one line. */
function sectionInto(
  u: number,
  w: number,
  yL: number,
  yC: number,
  yR: number,
): void {
  // Band centers: left -2w, center 0, right +2w (bands 2w wide tile the
  // 6w corridor; absent bands leave natural terrain under the shoulder).
  CENTERS[0] = -2 * w;
  CENTERS[1] = 0;
  CENTERS[2] = 2 * w;
  HEIGHTS[0] = yL;
  HEIGHTS[1] = yC;
  HEIGHTS[2] = yR;
  PRESENT[0] = Number.isFinite(yL);
  PRESENT[1] = true;
  PRESENT[2] = Number.isFinite(yR);

  let best = -1;
  let bestGap = Infinity;
  for (let i = 0; i < 3; i++) {
    if (!PRESENT[i]) continue;
    const gap = Math.max(0, Math.abs(u - CENTERS[i]) - w);
    if (gap < bestGap - 1e-9) {
      best = i;
      bestGap = gap;
    }
  }
  if (best < 0) {
    SCRATCH.band = -1;
    SCRATCH.target = NaN;
    SCRATCH.force = 0;
    SCRATCH.edgeDist = Infinity;
    return;
  }
  SCRATCH.band = bestGap === 0 ? best : -1;
  SCRATCH.edgeDist = bestGap;
  let target = HEIGHTS[best];
  // Crisp lips between ADJACENT present bands: the target ramps across
  // each shared boundary over LIP_W, anchored to the bands' lateral
  // ORDER — never to the nearest band — so the tier step reads as one
  // steep chiseled face, monotonic across the boundary (the cliff).
  for (let i = 0; i < 2; i++) {
    if (!PRESENT[i] || !PRESENT[i + 1]) continue;
    const b = (CENTERS[i] + CENTERS[i + 1]) * 0.5;
    if (Math.abs(u - b) < LIP_W * 0.5) {
      const t = linearRamp(u, b - LIP_W * 0.5, b + LIP_W * 0.5);
      target = HEIGHTS[i] + (HEIGHTS[i + 1] - HEIGHTS[i]) * t;
    }
  }
  SCRATCH.target = target;
  // The shoulder eases the force to zero across the gap to the nearest
  // present band (inside a band the gap is 0 → force 1, lips included).
  SCRATCH.force = 1 - smoothstep(bestGap, 0, SHOULDER_W);
}

/** Does the point project past this segment's far end (t ≥ 1)? */
function projectsPastEnd(s: TrackSeg, x: number, z: number): boolean {
  return ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq >= 1;
}

/** Does the point project before this segment's start (t ≤ 0)? */
function projectsPastStart(s: TrackSeg, x: number, z: number): boolean {
  return ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq <= 0;
}

/** The full cross-section under a world point, or null when it is
 *  outside the corridor (the carve is a no-op there). The returned
 *  object is module scratch — valid until the next track query. */
export function trackProfile(x: number, z: number): TrackProfile | null {
  if (
    x < COMPILED.minX ||
    x > COMPILED.maxX ||
    z < COMPILED.minZ ||
    z > COMPILED.maxZ
  ) {
    return null;
  }

  // Find the closest segment among the inflated-AABB candidates. Ties
  // (the fan at a shared node) resolve deterministically to the lower
  // index; the node mode below re-frames the fan on the bisector.
  let bestK = -1;
  let bestDistSq = Infinity;
  let bestT = 0;
  for (let k = 0; k < SEGS.length; k++) {
    const s = SEGS[k];
    if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
    const rx = x - s.ax;
    const rz = z - s.az;
    const raw = (rx * s.dx + rz * s.dz) / s.lenSq;
    const t = Math.min(1, Math.max(0, raw));
    const cx = s.ax + s.dx * t;
    const cz = s.az + s.dz * t;
    const distSq = (x - cx) * (x - cx) + (z - cz) * (z - cz);
    if (distSq < bestDistSq - 1e-9) {
      bestDistSq = distSq;
      bestK = k;
      bestT = t;
    }
  }
  if (bestK < 0) return null;

  const seg = SEGS[bestK];
  const segLen = Math.sqrt(seg.lenSq);
  const rawT =
    ((x - seg.ax) * seg.dx + (z - seg.az) * seg.dz) / seg.lenSq;
  const vecX = x - (seg.ax + seg.dx * bestT);
  const vecZ = z - (seg.az + seg.dz * bestT);

  // Node mode: the closest point is the shared node of two segments and
  // the point's projection clamps onto BOTH — the corner fan. The
  // lateral axis becomes the two right-normals' bisector and the node's
  // own values apply, so the corridor fans around the corner instead of
  // tearing. (The data braids the tiers to equal heights at the big
  // corners, so any frame rotation there carries no height crease.)
  const atNode =
    (rawT <= 0 && bestK > 0 && projectsPastEnd(SEGS[bestK - 1], x, z)) ||
    (rawT >= 1 &&
      bestK < SEGS.length - 1 &&
      projectsPastStart(SEGS[bestK + 1], x, z));
  if (atNode) {
    const nodeIndex = rawT <= 0 ? bestK : bestK + 1;
    const n = TRACK[nodeIndex];
    // The two segments sharing the node: SEGS[nodeIndex - 1] ends here,
    // SEGS[nodeIndex] starts here. Bisector of their right-normals.
    const prev = SEGS[nodeIndex - 1];
    const next = SEGS[nodeIndex];
    let bx = next.dz + prev.dz;
    let bz = -next.dx - prev.dx;
    const bl = Math.hypot(bx, bz);
    if (bl > 1e-6) {
      bx /= bl;
      bz /= bl;
    } else {
      const inv = 1 / Math.max(1e-4, next.lenSq);
      bx = next.dz * inv;
      bz = -next.dx * inv;
    }
    SCRATCH.u = vecX * bx + vecZ * bz;
    SCRATCH.along = seg.along0 + (rawT <= 0 ? 0 : segLen);
    SCRATCH.y = n.y;
    SCRATCH.w = n.w;
    const yL = Number.isFinite(n.t0) ? n.y + n.t0 : NaN;
    const yR = Number.isFinite(n.t2) ? n.y + n.t2 : NaN;
    SCRATCH.tiers[0] = yL;
    SCRATCH.tiers[1] = n.y;
    SCRATCH.tiers[2] = yR;
    SCRATCH.overshoot = 0;
    sectionInto(SCRATCH.u, n.w, yL, n.y, yR);
    return SCRATCH;
  }

  // Segment mode: interpolate the node values along the segment (linear
  // in 2D distance — the authored grades) and measure u in the
  // segment's right-normal frame (right of travel = +(dz, -dx)/len).
  const t = bestT;
  const invLen = 1 / Math.max(1e-4, segLen);
  const rx = seg.dz * invLen;
  const rz = -seg.dx * invLen;
  const y = seg.y0 + (seg.y1 - seg.y0) * t;
  const w = seg.w0 + (seg.w1 - seg.w0) * t;
  const l = seg.hasL ? seg.l0 + (seg.l1 - seg.l0) * t : NaN;
  const r = seg.hasR ? seg.r0 + (seg.r1 - seg.r0) * t : NaN;
  SCRATCH.u = vecX * rx + vecZ * rz;
  SCRATCH.along = seg.along0 + segLen * t;
  SCRATCH.y = y;
  SCRATCH.w = w;
  SCRATCH.tiers[0] = seg.hasL ? y + l : NaN;
  SCRATCH.tiers[1] = y;
  SCRATCH.tiers[2] = seg.hasR ? y + r : NaN;
  // Overshoot past the route's true endpoints fades the corridor out
  // (a rounded tongue); interior clamps keep the corridor continuous —
  // the neighboring segment owns the continuation.
  const isStart = bestK === 0 && rawT <= 0;
  const isEnd = bestK === SEGS.length - 1 && rawT >= 1;
  sectionInto(SCRATCH.u, w, SCRATCH.tiers[0], y, SCRATCH.tiers[2]);
  if (isStart || isEnd) {
    const dist = Math.sqrt(bestDistSq);
    SCRATCH.overshoot = Math.sqrt(
      Math.max(0, dist * dist - SCRATCH.u * SCRATCH.u),
    );
    if (SCRATCH.overshoot > 0) {
      SCRATCH.force *= 1 - smoothstep(SCRATCH.overshoot, 0, SHOULDER_W);
    }
  } else {
    SCRATCH.overshoot = 0;
  }
  return SCRATCH;
}

/** Distance in metres from (x, z) to the nearest present tier band
 *  (0 inside a band) — the trailDistance shape, for painting the ribbon
 *  and guarding scatters. Infinity outside the corridor. */
export function trackDistance(x: number, z: number): number {
  const p = trackProfile(x, z);
  if (!p || p.edgeDist === Infinity) return Infinity;
  return Math.hypot(p.edgeDist, p.overshoot);
}

/** Scatter clearance for the downhill track (downhill-tracks plan
 *  Task 5: skip candidates within the widest band's half-width + 2 m
 *  of any tier band) — keeps trees, boulders and flora off the carved
 *  benches, lips and rim paint while the mountain dresses right up to
 *  the moat's edge. Derived from the authored data so retuning w
 *  keeps the guard honest. */
export const TRACK_CLEARANCE =
  TRACK.reduce((m, n) => Math.max(m, n.w), 0) + 2;

/** Cheap scatter guard: is (x, z) within `clearance` metres of any tier
 *  band? (the chunks PORTAL_LANE pattern — one bounded query). */
export function nearTrack(x: number, z: number, clearance: number): boolean {
  return trackDistance(x, z) <= clearance;
}
