// The slope slide's per-world tuning table. The slide itself is an
// authored sub-state of the grounded character (character.tsx): no
// button triggers it — crossing a steep-enough slope with downhill
// momentum eases the stride into a carving slide (the plan's settled
// design: the Journey sand-surf feel, never a BotW shield trick;
// plan .opencode/plans/downfall-slope-slide/). This module owns only
// the numbers, keyed by world NAME — names are stable across the
// cycle's seed re-rolls ("Windcrag" is Windcrag every cycle), so the
// table needs no cycle handling — and resolved live per frame, so a
// world swap mid-loop (the grounded portal-well dive can begin one
// mid-slide) needs no invalidation path. Pure module: no three.js,
// and worlds.ts stays untouched (read-only imports, the lib/terrain
// precedent).

import { getActiveIndex, resolveWorld } from "@/lib/worlds";

/** One world's slide feel. Every constant is a feel knob with one
 *  owner: the entry/exit pair is the terrain's invitation, the
 *  blend pair is the invisibility of the transition, and the rest
 *  shape the momentum. */
export interface SlideTuning {
  /** Slope steepness (radians — the contact normal's angle from
   *  up) that arms the slide: steeper than this with downhill
   *  momentum and the blend eases in. ≈17°: above Windcrag's
   *  rolling meadows (≤ ~8°, which stay walkable), below the
   *  canyon flanks (~20–25°, which flow the moment you cross
   *  them). */
  enterAngle: number;
  /** Steepness that releases the slide (radians): ≈12°, the 5°
   *  hysteresis band below `enterAngle` that absorbs the terrain
   *  chords' facet flips (2.5 m triangles) so the blend never
   *  flickers at a crest. */
  exitAngle: number;
  /** Horizontal speed (m/s) that counts as momentum — the gate
   *  that keeps a STANDING character on a steep slope from sliding
   *  off it, and a backward-uphill walk from ever triggering. A
   *  downhill walk (~2.7 m/s) always flows; a standstill never
   *  does. */
  minSpeed: number;
  /** Horizontal speed (m/s) the fade-out completes under: once
   *  momentum fades past this, the stride owns the motion again. */
  exitSpeed: number;
  /** The slide's terminal horizontal speed (m/s): past the run's 8,
   *  well under the dive's cruise — a downhill rush that never
   *  out-runs the camera's walking-smooth follow (its speed-scaled
   *  smoothing only lifts above 24 m/s) and bounds every aerial
   *  landing's carried momentum. */
  topSpeed: number;
  /** Steepness (radians, ≈35°) whose smoothstep reaches the full
   *  top speed — the grade that means business; gentler armed
   *  slopes slide proportionally slower. */
  fullAngle: number;
  /** How hard the A/D carve steers the slide heading (radians/s at
   *  full deflection): a banked veer, never a turn on a dime —
   *  momentum is the flow, direction only bends it. */
  carveRate: number;
  /** How hard the fall line pulls the heading back downhill (the
   *  fraction of the wrapped delta per second): the terrain's own
   *  hand on the tiller; carving away is rented, gravity is owed. */
  alignRate: number;
  /** Speed approach rate toward the target (1/s): 90% of top in
   *  ~0.9 s, so the acceleration reads as gathered momentum, never
   *  a shove. */
  accelK: number;
  /** Blend-in rate (1/s): 90% engaged in ~0.58 s — the invisible
   *  ease (if you can see the moment it starts, it's wrong). */
  blendIn: number;
  /** Blend-out rate (1/s), a touch faster than the way in: the
   *  stride is the resting state, returning to it owes no ceremony. */
  blendOut: number;
  /** How much S (backward) checks the speed: the target scales to
   *  ~65% — a mild sit-back into the slope, never a reversal or a
   *  stop (the glide's hover-brake would read as the hard stop the
   *  design forbids). */
  checkFactor: number;
}

// Windcrag — the tuned row: the reference feel, calibrated against
// the home island's authored meadow-to-canyon banding (not the
// in-flight portal chasm).
const WINDCRAG: SlideTuning = {
  enterAngle: 0.3, // ≈17°
  exitAngle: 0.21, // ≈12°
  minSpeed: 1.5,
  exitSpeed: 2.5,
  topSpeed: 13,
  fullAngle: 0.61, // ≈35°
  carveRate: 1.0,
  alignRate: 1.6,
  accelK: 2.5,
  blendIn: 4,
  blendOut: 5,
  checkFactor: 0.35,
};

/** The per-world rows, keyed by `resolveWorld(...).name`. The four
 *  non-Windcrag entries are deliberate placeholders AT Windcrag's
 *  values — independent objects, so each world tunes its own row
 *  when its slopes are authored (Frostfjord's snowfields and
 *  Sunspire's dunes are the natural low-friction reads). */
export const SLIDE_TUNING: Record<string, SlideTuning> = {
  Windcrag: WINDCRAG,
  Canopyreach: { ...WINDCRAG },
  Sunspire: { ...WINDCRAG },
  Frostfjord: { ...WINDCRAG },
  Starfall: { ...WINDCRAG },
};

const DEFAULT: SlideTuning = WINDCRAG;

/** The active world's slide tuning, resolved live per frame — the
 *  per-frame read is cheap (an object lookup) and it is what keeps
 *  a mid-slide world swap correct with no reset path. */
export function activeSlideTuning(): SlideTuning {
  return SLIDE_TUNING[resolveWorld(getActiveIndex()).name] ?? DEFAULT;
}
