# Downfall — The Track Ribbon (downhill-tracks Task 3 paint)

**Slug:** `downfall-track-ribbon`
**Status:** design, ready for review
**Date:** 2026-12-27
**Companion mockup:** `mockup.html` in this directory (open in a browser — five worlds' plan views + the cross-section strip + the stops ruler).
**Task:** plan `​.opencode/plans/downfall-downhill-tracks/plan.md` Task 3 — paint the carved track so it reads as the winding trail ribbon of `games/biking.png`.
**Building on:** commits `17b8a07` + `6bd5390` (the authored carve, `games/downfall/src/lib/track.ts`) and the existing paint chain (`faceColor`, `games/downfall/src/lib/terrain.ts` ~851–961; call site `games/downfall/src/lib/chunks.ts:397`).
**Art direction:** PAINTED DAY (`.opencode/design/downfall-webgl-redesign/design.md` §4 — the terrain/strata language; §2 for the five palettes).

---

## 0. The read in one paragraph

The carve is already walkable; this task makes it **read**. From the
third-person cam (8–20 m above and behind), the descending corridor must
read as one continuous painted ribbon: a **solid light path** (the world's
`trail` tone) filling every carved bench, bounded by a **darker cut rim**
(`trailEdge`) where the bench was sliced from the mountain, with the **tier
lips left as rock** — the light path runs right up to a chiseled cliff face
and stops crisply, then continues on the bench below. No new colors, no
textures, no shaders: the ribbon is two palette stops
(`C.trail` → `C.trailEdge`) plus the existing `normalY` cliff gate, exactly
the flat-gouache grammar of PAINTED DAY §4.

---

## 1. What the player sees (goal & flow)

1. **Sky spawn → start butte.** The 3 km freefall lands on the start butte
   (0, −62, y 62–68). Looking down the mountain the player sees the ribbon
   leave the meadow: three light terraces stepping around the butte, each
   ending in a dark rock lip, the outermost edged with the dark cut rim
   against meadow/snow.
2. **Riding the descent.** Gliding/surfing 8–20 m above the bench, the
   ribbon is the primary navigation signal: solid light band underfoot,
   dark rim on the corridor's outside, rock cliffs between tiers. Switching
   lines = riding off a tier edge — the paint makes the three lines legible
   as *paths*, the cliffs as *not paths*.
3. **The braid.** At the authored braids (N3/N6) the tier lines merge: the
   rock lips vanish (authored ramps, painted as path) and the corridor
   reads as one wide shelf; the rim keeps it bounded.
4. **The causeway → finish.** Past N10 the outer bands ended as merges; a
   single wide band with a rim on both sides runs over the river mouth into
   the portal plaza — the light path hands into the plaza floor.

---

## 2. The ribbon language (visual spec)

### 2.1 The solid band — one flat fill, no interior striping

- **Every present tier band paints solid `C.trail`, edge to edge.** All
  three benches are the same tone — one ribbon, split by rock cliffs, not
  three different paths. The flat facets + the drifting cloud-shade shader
  supply the brushstroke variation; **no center line, no per-band tinting**
  (PAINTED DAY pillar 2: flat facets read as brushstrokes).
- `trackProfile().edgeDist` is 0 across the whole corridor (bands tile
  adjacent: centers −2w/0/+2w, half-width w), so the interior is uniform
  *by the data model* — no interior fade is possible or wanted.
- Lip **crest** triangles (flat, `normalY ≥ 0.58`) paint trail: the path
  runs right up to the cliff edge. The steep lip **faces** fall through to
  rock (§2.3). That boundary — light path → dark rock — is the reference's
  cut read.

### 2.2 The cut rim — width-aware fade stops

Outside the outermost present band, `edgeDist` grows across the 9 m
shoulder. The rim is a fade of `C.trail → C.trailEdge` over the shoulder's
inner strip only, then the branch cuts to terrain:

- **Stops: `t = smoothstep(trackD, 0, 0.65·w)`** where `trackD` is the
  track paint distance (§3.2) and `w` the local interpolated band
  half-width (authored 4–5.5).
- Rim width = 0.65·w ≈ **2.6–3.6 m** — ~30% of one band's 8–11 m width,
  the biking.png edge proportion. It is wide enough to read as a stroke at
  8–20 m, narrow enough not to smear into the mountainside.
- **The shoulder beyond the rim is NOT painted.** At rim outer edge the
  carve force is still ≈ 0.65–0.94 (the shoulder eases over 9 m), so the
  rim sits on still-nearly-flat carved ground — a worn trail edge, not a
  painted mountain.
- Direction of the fade: solid trail **at the band edge**, darkening
  outward, **full `trailEdge` at the cut**, then a hard stop against
  meadow/rock. The darkest value lands exactly on the boundary with the
  natural terrain — the "cut edge" line of the reference.
- The rim exists on **both outer sides** of the corridor (edgeDist grows
  past the leftmost present band's outer edge and the rightmost's) and
  **nowhere else** — at internal lips `edgeDist = 0`, so the path meets its
  cliffs directly with no rim. This is a deliberate consequence of the
  data model and it is correct: the cliff *is* the edge there.
- **At 2.5 m chord resolution the rim is 1–2 triangles wide** — the fade
  renders as two flat tones (mid mix, full edge). That quantization *is*
  the gouache stroke; do not fight it. (The mockup shows the rim as flat
  quantized steps for this reason.)

### 2.3 The cliff boundary — lips stay rock (verified)

The existing gate `normalY >= 0.58` (slope ≤ 54.5°) is **kept unchanged**.
Checked against the authored geometry:

| Face | Slope | normalY | Paint |
|---|---|---|---|
| Authored tier lips (4–8 m step over 1.6 m) | 68–79° | 0.20–0.37 | **rock strata** ✓ |
| Authored merge ramps (offsets → 0 before NaN; 1–2 m over 1.6 m) | 32–51° | 0.63–0.85 | **trail** ✓ (merges are authored ramps — the path runs down them) |
| Bench grades (Task 9 target 6–14°, chutes ~30°) | 6–30° | 0.87–0.99 | **trail** ✓ |

So: cliffs read as chiseled rock (the §4 three-stop strata gives them a
shadow side), ramps read as path. Agree with the shipped gate — no change.

### 2.4 The shoulder and the corridor's ends

- Beyond the rim: meadow/rock per the ladder — the shoulder must read as
  *mountain*, not path.
- **Past the route's ends** the paint distance folds in `overshoot`
  (`trackD = hypot(edgeDist, overshoot)` — `trackDistance`'s own formula),
  so the start-butte tongue eases out into meadow instead of ending in a
  painted cliff on natural ground.

### 2.5 The five palettes — verdict: keep all shipped pairs

The ribbon uses each world's own `palette.terrain.trail/trailEdge`.
Measured (WCAG relative-luminance contrast, raw):

| World | trail vs meadow | trailEdge vs meadow | trail vs trailEdge | trail vs cliffDeep |
|---|---|---|---|---|
| Firstlight | 1.36 | 1.94 | 1.43 | — |
| Honeylight | **1.32** (softest interior) | 2.07 | 1.57 | — |
| Terramar | 1.22 | 1.88 | 1.54 | — |
| Vesper | 1.32 | 2.05 | 1.55 | ≈1.8 |
| Moonwake | 1.36 | 2.15 | 1.58 | ≈1.8 |

Reading: on **all five** worlds the trail interior is deliberately a
close-value surface change (1.2–1.4) — the ribbon is carried by the **dark
rim** (1.9–2.2 vs meadow), the **rock cliffs**, and the **flat geometry**
(a cut shelf against a slope), not by interior contrast. That is the
gouache way and it matches the reference. Two notes, no changes:

- **Honeylight** (`#b08a5e` path in an amber `#c2a45c` grass sea) is the
  softest interior read; its rim (2.07) and the roster's sharpest needles
  carry the boundary. Keep the shipped pair — re-hueing the amber world's
  path would break "one family per world" (PAINTED DAY pillar 3).
- **Moonwake/Vesper** trail-vs-`cliffSlate` is ≈ 1.03–1.04 — but lip faces
  never read against slate: steep faces take the §4 shadow strata
  (35% toward `cliffDeep`), and trail vs `cliffDeep` is ≈ 1.8 on both
  worlds. The path→cliff boundary reads through the deep shadow face.

**No new hexes.** All five shipped pairs pass on structure.

### 2.6 The legacy cliff trails — unchanged, one system

`TRAIL`/`EAST_TRAIL` keep their fixed stops exactly: solid `C.trail` to
1.4 m from the spline, fade to full `C.trailEdge` at 3.1 m, cut. Same
colors, same branch position. The two systems differ only in *stops*: the
track's are proportional to the authored `w`, the legacy trails' stay
absolute. (The world-0 legacy trails and the track corridor are ≥ ~70 m
apart everywhere — the union never has to arbitrate a real overlap today;
`min(t)` handles it correctly if future authoring crosses them.)

---

## 3. The paint mechanism (engineering spec)

### 3.1 Where the union happens — **inside `faceColor`** (chosen)

The plan allows either the chunks.ts call site or faceColor. Chosen:
**faceColor**, because:

1. **`chunks.ts:397` stays byte-identical** — zero streaming changes, the
   color pass's budget and structure untouched (the overview's "streaming
   needs zero changes" ethos).
2. **The union needs `w`.** Width-aware stops require the track's local
   half-width; a call-site min() of two distances cannot carry it, so the
   call-site option would force *both* a signature widening *and* a
   chunks.ts edit — strictly more churn for the same paint.
3. **Cohesion:** PAINTED DAY §4 makes `faceColor` the single per-face
   color rule; both stops tables belong beside each other in one branch.
4. The plan's done-check wants the track reference in faceColor's trail
   branch (§3.6).

The "min" is a min of **normalized edge-ness values**, not raw metres: each
source converts its own distance to `t ∈ [0,1]` (0 = solid path interior,
1 = not painting) with its own stops, then `Math.min` picks the nearer
source. A raw-distance min cannot serve two different stop tables.

### 3.2 The branch change (exact pseudocode)

`terrain.ts` module scope, beside the trail splines:

```ts
/** The ribbon's cut-rim width, as a fraction of the authored band
 *  half-width w (downhill-tracks Task 3): solid C.trail inside a band,
 *  easing to full C.trailEdge across this rim past the band edge, then
 *  the branch cuts to terrain — the biking.png cut edge. 0.65·w ≈
 *  2.6–3.6 m at the authored w = 4–5.5 — ~30% of one band's width. */
const TRACK_RIM = 0.65;
```

`faceColor` — **before** (current first branch):

```ts
if (normalY >= 0.58 && trailDist <= 3.1) {
  scratchColor.lerpColors(
    C.trail,
    C.trailEdge,
    smoothstep(trailDist, 1.4, 3.1),
  );
} else if (h < 2.2) {
```

**after**:

```ts
// ── Trail ribbon (downhill-tracks Task 3) ── one paint system, two
// distance sources: the legacy cliff trails (TRAIL/EAST_TRAIL, fixed
// 1.4→3.1 m stops, unchanged) and the downhill track (width-aware
// stops from trackProfile's authored half-width). Each source
// normalizes to an "edge-ness" trailT — 0 = solid path interior,
// 1 = this source is not painting here — and the NEARER source wins
// (min of the two). Flat-ish faces only (normalY >= 0.58): the tier
// lips are steep and fall through to the rock strata — light path,
// chiseled cliff, dark cut rim (the biking.png read).
let trailT = 1;
if (normalY >= 0.58) {
  trailT = smoothstep(trailDist, 1.4, 3.1); // legacy trails: unchanged
  const tp = trackProfile(x, z); // O(1), global-bounds rejected
  if (tp) {
    const edgeDist = tp.edgeDist; // module scratch — copy out before use
    const overshoot = tp.overshoot;
    const halfW = tp.w;
    // trackDistance's own formula (lib/track.ts): the paint distance
    // also grows past the route's ends, so the corridor's tongue eases
    // into meadow instead of ending in a painted cliff.
    const trackD = Math.hypot(edgeDist, overshoot);
    trailT = Math.min(trailT, smoothstep(trackD, 0, TRACK_RIM * halfW));
  }
}

if (trailT < 1) {
  scratchColor.lerpColors(C.trail, C.trailEdge, trailT);
} else if (h < 2.2) {
  // … the rest of the ladder is untouched …
```

Notes for the implementer:

- The `trailT < 1` gate is behavior-identical to the old
  `trailDist <= 3.1` for the legacy trails (`smoothstep` clamps to 1 at
  3.1; the only difference is the boundary value 3.1 itself, half-open —
  invisible at 2.5 m chords).
- `terrain.ts` already imports `trackProfile` (line 34, the Task 2 carve).
- `trackProfile` returns module scratch; faceColor copies `edgeDist`,
  `overshoot`, `w` into locals immediately and makes no further track
  calls — the scratch rule holds. `edgeDist` can be `Infinity` only if no
  band is present, which the data model forbids (the center band is always
  present); `smoothstep(∞,…)` would yield 1 and the min would keep the
  legacy value — safe by construction either way.

### 3.3 The signature — **unchanged**

`faceColor(x, h, z, normalY, trailDist, macroNY = normalY)` keeps its
shape and `trailDist` keeps its meaning (the legacy trail distance, fed by
chunks.ts exactly as today). Justification: the only information missing
for the track is `w`, and it is cheapest fetched inside the branch from
`trackProfile` — the single call per triangle. A `trackW` parameter would
force chunks.ts to run the same query at the call site (moving cost into
the streaming pass with no paint benefit) and would touch every caller for
nothing. `faceColor` has exactly one caller today (chunks.ts:397) — the
unchanged signature keeps it that way.

### 3.4 O(1) / allocation-free compliance

- One `trackProfile` call per **flat-ish** triangle; the global-bounds
  reject (`COMPILED.minX…maxZ`, 4 compares) discards ~all far-field
  triangles — far cheaper than the `fbm2` already running per triangle.
  In-corridor triangles run ≤ 13 segment-AABB tests — bounded O(1).
- Zero allocations: `trackProfile` returns module `SCRATCH`; locals only;
  `Math.hypot`/`smoothstep` allocate nothing.

### 3.5 `chunks.ts` — untouched

Line 397 keeps feeding `trailDistance(x, z)`. No streaming changes of any
kind in this task.

### 3.6 Done-check note (deviation, deliberate)

The plan's done-check reads "faceColor's trail branch references
`trackDistance` (structural check)". This design references
**`trackProfile`** instead — the distance query `trackDistance` is derived
from (`trackDistance = hypot(p.edgeDist, p.overshoot)` over it), chosen
because the paint needs `w` from the same query and a second call would
double the cost. The branch comment names `trackDistance`'s formula, and
`trackDistance` itself remains the guard API for Tasks 5/7 (scatter
clearance, checkpoints). Recommend reading the check as: *"faceColor's
trail branch references the track module's distance query
(`trackProfile`)"*. If literal compliance is preferred, the equivalent
variant is `trackDistance(x, z)` + a `trackHalfWidth()` scratch-getter —
same paint, two calls, not recommended.

---

## 4. The snow call — ribbon over snow, and it is moot anyway

**Keep the branch order: the ribbon paints over the snow strata.** Both
parts of the call:

1. **In principle it is right.** A warm carved path through pale snow is
   the reference's alpine read (biking.png's mountainside) — the ribbon is
   the *authored* surface, snow is the natural one it was cut through.
2. **In practice it is invisible.** Moonwake is the only snow world
   (`snowLine 60`). Its frost weight is
   `smoothstep(h, 60, 340) · smoothstep(normalY, 0.28, 0.56)` — a 280 m
   ramp. The start butte tops at y 62–68 (authored `TRACK[0].y = 62`, tier
   offsets ±6), so frost there is **0.02%–0.24%** — beneath perception.
   The route then descends monotonically from 62 m and never re-enters
   the band. On the four daylight worlds `snowLine` is 4500 — nothing.

No reorder; the world-0 legacy trails' altitude behavior is untouched.

---

## 5. Reading distance & chord quantization

- **Reading distance:** third-person cam 8–20 m above/behind — never a
  top-down map. Sized for it: band 8–11 m (the ribbon's body), rim
  2.6–3.6 m (a stroke, not a band), lips 4–8 m tall (the strongest
  boundary in the whole language — a dark rock face against light path).
- **Quantization:** 2.5 m chord cells → the rim spans 1–2 triangles and
  renders as 1–2 flat tones; the lip is one steep cell. The paint language
  is designed to survive this: flat stops, no sub-cell detail. At range the
  corridor reads as: light ribbon, dark stroke, rock shadow, meadow.

---

## 6. Known artifacts (accepted, verified)

1. **Riverbed under the causeway paints trail.** The corridor's 2D
   footprint crosses the river mouth below `SEA_LEVEL`; those flat,
   low triangles pass the branch and paint `C.trail`. Invisible — the
   water mesh is opaque (no `transparent`/`opacity` in `water.tsx`), the
   bed sits 1.4–2.4 m under the surface. Accepted without an `h` gate
   (a gate would be code for an invisible case).
2. **The causeway's rim inside the portal basin blend.** The last nodes
   sit inside the basin's outer blend; the plaza-adjacent triangles paint
   trail into the hand-off. Desired — "the causeway hands into the plaza
   floor continuously" (the basin's height write still wins; the paint
   merely follows the surface).
3. **Lip-crest triangles may paint a fraction wide.** The chord cell
   containing a lip can contribute flat triangles whose centroids fall
   just inside the corridor; they paint solid trail. Reads as a worn lip
   edge — fine at reading distance.

---

## 7. PAINTED DAY rationale

- **Flat gouache stops only** — two palette tones and a smoothstep, no
  textures, no shaders, no materials (§4's "no texture, no shader" rule;
  the plan's "one paint system, no new material").
- **One family per world** — the ribbon wears the world's own
  `trail/trailEdge`; nothing new is invented (pillar 3).
- **The facet is the brushstroke** — the interior is deliberately
  unstriped; shading comes from flat normals + the cloud-shade pass
  (pillar 2).
- **Value structure is the signal** — the read is carried by the dark rim
  and the rock cliffs (light-against-dark boundaries), not interior
  contrast — the altitude-readability pillar applied at ground level.
- **Cliffs keep the §4 strata** — the lips take the shadow-side/deep
  treatment automatically by falling through the gate; the ribbon never
  paints a vertical face.

---

## 8. Out of scope (deliberate)

- Any change to `chunks.ts` / the streaming color pass (byte-identical).
- New hexes, new palette keys, materials, textures, shaders, decals.
- Interior band striping (center line, per-tier tints, worn-line noise).
- Props/scatter clearance (Task 5), carve/height changes (Task 2, done),
  checkpoints (Task 7), HUD copy (Task 8).
- A rim at internal lips (impossible via `edgeDist` and unwanted — the
  cliff is the edge).
- Re-tuning `normalY >= 0.58` or the strata rules.

---

## 9. Open questions (for the approval conversation)

1. **Rim width — proportional vs fixed.** Design: `0.65·w` (2.6–3.6 m,
   tracks the bench scale, needs the faceColor restructure above).
   Simpler alternative: a fixed 3.1 m rim by passing
   `Math.min(trailDistance(x, z), trackDistance(x, z))` straight into the
   *existing* branch (zero faceColor changes — but the union moves to
   chunks.ts, the stops cannot be width-aware, and the done-check's
   faceColor reference is lost). Recommend proportional.
2. **Done-check wording** — accept "faceColor references `trackProfile`
   (the query `trackDistance` derives from)" as the structural check
   (recommended), or require the literal `trackDistance` call plus a
   `trackHalfWidth()` getter (same paint, +1 call per triangle).
3. **Under-causeway artifact** — accept the submerged trail-painted
   riverbed as invisible (recommended; water is opaque), or gate the
   ribbon on `h > 2.4` (one extra compare; closes the case even if water
   ever becomes translucent).
