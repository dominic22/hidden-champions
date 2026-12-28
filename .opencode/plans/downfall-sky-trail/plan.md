# Downfall — The Sky Trail (ordered course rework)

## Overview — Goal

The descent becomes **the Sky Trail**: the floating platforms between the
launch plank and the Mainland are re-authored from scattered bands into one
ordered top-to-bottom course — 27 landable stops zigzagging down the fall
line in short forgiving beats, four adjacent pairs joined by rideable
bridge decks into trail segments (the biking.png spine), everything else
kept as landable scenery flanking the course. The course hands off at the downhill
track's start butte, so the authored Mainland descent (downhill-tracks plan)
becomes the final stage of one continuous top-to-bottom line.

**Non-goals:** no new input scheme, no HUD markers or trail guides (the world
is the UI — the order reads from placement + paint), no changes to flight
physics, the world-jump veil, the portal well, the mainland track, or the
checkpoint machinery, no removal of scenery islands, no per-world course
variation (the course is world-invariant structure, re-dressed per world).

**Settled requirements (user, this session):**
1. Hybrid spine + tiers, dense: ~20–30 course platforms, some directly
   connected and rideable across; NOT one continuous landform.
2. Off-route islands stay as visible, landable scenery around the course.

## Context — verified ground truth (all read in source)

- **The platform count is 38, not 23.** `SKY_WORLDS`
  (`src/lib/sky-islands.ts`) holds 21 named islands plus 17 `meadow()`
  entries — long downhill surf meadows (`run: {heading, drop}`, radius
  122–176, elongated 1.44× along heading, no pools, no waterfalls). The
  meadows already sit in five rough altitude groups
  (2704–2486, 2064–1846, 1480–1252, 880–654, 430) with ~420–570 m of
  empty sky between groups and ±250 m lateral scatter inside each —
  "ordered randomly" is exactly right. The rework moves ~17 meadows and
  6 small isles onto the fall line and adds 1 new meadow; total goes
  38 → 39.
- **Landing on sky decks already works end-to-end.** `sampleSkyWorldSurface`
  samples the exact polar-grid triangle; `surfaceHeight` composes sky
  tops + `decks` (`sampleSkyDeck`) + `WALKABLE_RECTS` + `POI_RECTS` +
  terrain; `buildSkyWorldBody` welds the same grid into the island's
  `TrimeshCollider`. Moving an island's `cx/baseY/cz` moves mesh,
  collider, and analytic landing together — placement is the only edit.
- **`surfaceHeight`'s sky branch is gated at `maxAccept > 320`**
  (`playerY + 3.2`): decks below ~317 are not analytically landable. The
  lowest existing island is `cloudwatch-south` at 352. **Course rule: no
  course stop below `baseY` 340.** (The final beat to the Mainland butte
  at y 62 is open air, like the shipped spawn freefall.)
- **Seven islands are tunnel-coupled and must not move:**
  `olympus-main`, `olympus-terrace-west` (the Olympus Aqueduct mouth at
  (−82, 2893, 40) carves plazas on both), `highspire-main`,
  `sporewood-main`, `canals-upper`, `canals-middle`, `cloudwatch-main` —
  `TUNNELS` (`src/lib/tunnels.ts`) are absolute world-space spines and
  `skyWorldAnalyticTop` carves walk-in plazas at any mouth within 42 m of
  a `baseY`. `buildWindmillSails` (sky-islands.tsx) is also hardcoded to
  `canals-upper`'s position. Everything else in
  `populateSkyWorldProps` is placed relative to `cx/cz` and follows moves.
  Two more islands are waterfall-pour-locked — olympus-terrace-east and
  canals-lower (olympus-main's angle-0.96 pour lands on the former,
  canals-middle's angle-2.42 cascade on the latter; terrace-west is
  pour-locked too and already in the tunnel set) — the full no-move set
  is nine islands plus `launch-sanctum`, exactly the clusters and hubs
  the band table keeps fixed.
- **The spawn freefall already intercepts the first stop.** `SUMMIT.spawnPos`
  is (0, 2998, −62); `olympus-main` (center (0, 2924, 10), rim ≈ 74–82 m)
  contains the spawn column — stepping off the plank lands you on its
  north rim ~74 m below in ~3 s. The course's stop 1 is the shipped
  spawn landing; the complaint is what happens *after* it (the ~500 m
  empty bands).
- **Bridges are an existing, complete pipeline** — the connection
  mechanism to reuse. `buildDecks`'s `bridge()` builds a `SkyDeck
  {kind:"bridge"}` with abutments sampled from the island surface and an
  arch; `addCrossing` (sky-islands.tsx) renders it with timber rails and
  pushes it into the same collider trimesh; `sampleSkyDeck` serves
  `surfaceHeight` (landing + glide float + ground effect), and
  `populateSkyWorldProps`'s `surfAt` returns null over decks (props never
  sprout on them). A bridge deck is walkable, landable, and surfable with
  zero new machinery. Its abutment sampling is island-local, so a bridge
  *between* two islands needs a second-pass builder (Task 3).
- **`canals-upper`/`canals-middle` disks already overlap** (centers 78 m
  apart, radii 72 + 44) — the seam is a 52 m rim cliff (upper's surface
  wins inside its disk), a natural "tier hop", not a walkable joint.
- **The fall line is nearly a plumb line.** The fixed hub chords run
  (0, 10) → (62, 38) → (−66, −14) → (50, −34) → (−16, 22) → (−76, 66)
  → (−44, 20) → the butte (0, −62) — 68–138 m of XZ against 500–600 m
  of altitude per band. A course of 122–176 m-radius meadows cannot sit
  *on* that line: each band zigzags, consecutive stops alternating
  sides of the axis with disjoint disks (meadow rims run 134–195 m, so
  consecutive centers land ~330–450 m apart), the fixed hubs forming
  the spine the tiers swing around — the settled "hybrid spine +
  tiers" read.
- **Hull taper is what keeps stacking legal.** `constrainFlightAgainstSkyWorlds`
  pushes flight out of a cone below each rim — `hullR = rimR · (1 − depthFrac)^0.72`,
  nothing below the tip (`baseY − depth`; `meadow()` sets
  `depth = radius × 0.78`) — and `surfaceHeight` accepts the highest
  surface ≤ `playerY + 3.2`, so vertically separated stops compose
  cleanly. The one genuine hazard is hull-vs-deck mush between stops at
  similar altitude, hence the disjoint-disk rule. The single stacked
  pair — olympus-main over its two terraces (76 m center offset, 42 m
  down, tucked under the tapered rim beside the aqueduct mouth's
  tunnel carve) — is shipped geometry and stays untouched.
- **Flight math** (`src/components/game/airborne.tsx` `FLIGHT`): falling
  15 fwd / −28 sink, gliding 13.5 / −4.2 (≈3.2:1 glide — ~380 m reach
  per 117 m drop), jumpsuit 42 / −21. `LANDING_CLEARANCE` 2.15, the
  glide's `FLOAT` 11 m skim, and the jumpsuit's `GROUND_EFFECT` (14 m
  band, over decks too — `surfaceHeight` samples them) make deck catches
  forgiving. No fall damage exists: any landing is safe.
- **Checkpoint/reset needs no changes.** `ground.ts` captures any dry
  stand (`floorY > SEA_LEVEL − 0.5` — trivially true on decks at 340+),
  the airborne deep-water check re-arms at the checkpoint, and
  `commitWorldJump` re-points it at the new spawn column. Missing a stop
  means landing on a lower stop (the course is the net) or ditching into
  the sea → soft return to the last stop stood on.
- **The sky layer is world-invariant and compiled once.**
  `COMPILED_SKY_WORLDS` builds at module load (39 polar grids, 35×68
  verts each); `SkyIslands`'s `useMemo([worldIndex])` re-dresses colors
  only (`skyColors`). Every world renders the same course structures —
  the world-agnostic constraint holds by construction. Render cost today:
  38 islands × (1 merged toon mesh + optional water/glow + 1 trimesh),
  all always resident (no culling); +1 island ≈ +2.6%. The mount build
  runs once per world swap behind the veil — no loading screens.
- **`SKY_ISLANDS`** (props.ts flora/cloud spacing) is derived from
  `SKY_WORLDS` — re-placement updates it automatically.
- Meadow `run.heading` convention: direction of travel from +X toward +Z
  (`atan2(dx, dz)`); `baseY` is the launch (high) end, the surface
  pitches down `run.drop` toward the far rim.

Verification for every task (run from `games/downfall`):
`npm run lint && npm run typecheck && npm run build`
(`typecheck` needs `next-env.d.ts` from a prior `dev`/`build` boot; all
three pass at HEAD — one pre-existing lint warning in tunnels.ts is not
ours, leave it). Tasks that change placement or decks also boot
`npm run dev` once — the module-load course assertions (Task 1) fire
there, not in `next build` (the scene is client-only).

## Task-loop stages

Each task below is executed through the loop as: **plan** (re-read the
cited files, confirm insertion points) → **design** (for UI-substantial
tasks, check the change against PAINTED DAY §4 in
`.opencode/design/downfall-webgl-redesign/design.md` and the biking.png
reference) → **implement** (one task = one commit) → **review** (read the
diff against the spec + done-check) → **fix** (amend within the task) →
**re-review** (done-check must pass mechanically before the commit lands).

---

## Tasks (one commit each)

### Task 1 — Course tables + compiled course metadata
**Classification:** backend
**Commit:** `feat(downfall): add ordered sky-course tables`
**Files:** `src/lib/sky-islands.ts`

Add the course's source of truth beside its placement data (no new module
— the compiler that consumes the course lives in this file, so a separate
module would only create an import cycle):

- `export interface CourseStop { id: string; /** optional explicit path waypoint (world XZ) */ via?: readonly [number, number] }`
- `export const COURSE: readonly CourseStop[]` — the ordered descent,
  `COURSE[0]` the first stop below the plank (see the Task 2 band table).
- `export const COURSE_LINKS: readonly { a: string; b: string }[]` — the
  four bridged pairs (the ⟷ rows in the Task 2 band table). `a` is the
  deck's owner (upper stop).
- Extend `CompiledSkyWorld` with
  `course?: { seq: number; path: readonly (readonly [number, number])[] }`
  — `path` is the painted corridor's polyline (entry rim point → `via` →
  exit rim point; see Task 4).
- Restructure the compile: `export const COMPILED_SKY_WORLDS = compileAll()`
  where `compileAll()` runs today's `SKY_WORLDS.map(...)` then a course
  pass: for each `COURSE[i]`, find its `CompiledSkyWorld` (throw
  `` `sky-course: unknown stop ${id}` `` — the module-load assert pattern),
  compute `seq`, and derive `path` — entry point on the stop's rim toward
  the previous stop (toward `SUMMIT.deckCenter` for seq 0), exit point
  toward the next stop (toward the Mainland butte (0, −62) for the last),
  each at 0.92 × the local rim radius along that bearing
  (`skyWorldRadiusAt(sw, angle)`), with `via` spliced between.
- Module-load authoring asserts (throw with the stop id in the message):
  every `COURSE` id exists; each id appears at most once; each
  `COURSE_LINKS` id is a course stop, appears in at most one link, and
  `a !== b`; every course `baseY >= 340`; consecutive stops satisfy
  `prevExitY - next.baseY` in `[−5, 150]` where `prevExitY` is
  `prev.baseY - (run?.drop ?? 0)` (the exit-to-entry chaining rule);
  consecutive stops' disks are disjoint — XZ center distance ≥
  `skyWorldRadiusAt(prev, bearing) + skyWorldRadiusAt(next, bearing+π) + 5`,
  exact rims at the pair bearing (skip pairs where both stops are
  fixed: cluster A's under-rim terraces are shipped geometry); linked
  pairs leave a real span — center distance ≥ `0.86 · (rimA(bearing) +
  rimB(bearing+π)) + 5` (the Task 3 endpoints stay overlap-free); and
  no non-fixed stop grows a phantom tunnel plaza — no `TUNNELS` mouth
  with `|mouthY - baseY| ≤ 42` sits inside a non-fixed stop's rim
  footprint (the `skyWorldAnalyticTop` carve condition). Non-consecutive
  disk disjointness and the 40 m bore rule stay review checks
  (Task 2), not asserts.

Header comment states the invariants verbatim (the `track.ts` pattern):
monotonic descent, exit-to-entry drops in `[−5, 150]` with bridged seams
within ±10 m, flight-beat rim gaps ≤ 3.2 × the beat's drop,
world-invariant authored geometry, the 340 m analytic-landing floor, and
tunnel clearance (Task 2's rule).
**Done-check:** the three commands pass; `sky-islands.ts` exports
`COURSE`/`COURSE_LINKS`, `compileAll` throws on an unknown stop id
(structural), and a `npm run dev` boot reaches the scene with no thrown
course error.
**Edge cases:** `run.drop` can push a meadow's exit below its neighbor's
entry — the chaining assert catches it at boot; the course must not read
`getActiveIndex()` anywhere (world-invariant — no lazy re-resolve needed
on world swaps); strict-mode double imports run the asserts twice
idempotently (pure throws, no state).

### Task 2 — Re-author the descent onto the fall line
**Classification:** backend (authored data; review the band table against
`games/biking.png` during the design stage)
**Commit:** `feat(downfall): author the ordered sky-course descent`
**Files:** `src/lib/sky-islands.ts`

One authoring commit: re-place the movable islands so the course descends
the fall line through the five fixed hub anchors. The fall line (hub
chords, all fixed): plank (0, 2998, −92) → olympus-main (0, 2924, 10) →
highspire-main (62, 2340, 38) → sporewood-main (−66, 1732, −14) →
canals-upper (50, 1132, −34) → canals-middle (−16, 1080, 22) →
canals-lower (−76, 1030, 66) → cloudwatch-main (−44, 532, 20) → the
track's start butte (0, −62, y 62). The chords are nearly plumb —
68–138 m of XZ per 500–600 m of drop — so each band zigzags down its
chord: consecutive stops alternate sides of the axis with centers
~130–260 m off it, far enough that consecutive disks stay disjoint
(meadow rims run 134–195 m; the Task 1 assert enforces the +5 m gap).
Beat geometry: the rim-to-rim gap along the bearing must be ≤ 3.2 × the
beat's drop — glide is a fixed 3.2:1 slope, ~380 m of reach per 117 m
of drop — so author gaps of 40–160 m (mostly ≤ 90, where freefall's
0.54:1, ~63 m per 117 m drop, plus the `FLOAT` skim and the target
deck's own radius make the catch).

The band table (entry altitudes = `baseY`; meadows pitch down `run.drop`
internally; ±20 m tunable — tune a bridged pair together so its seam
holds; ⟷ = a bridged pair, both headings along the course bearing,
25–70 m rim gap along the axis). The arrow targets are the fixed hub
stops — course stops themselves; `COURSE` order is exactly the table
order, hub targets included. 27 stops: 3 + 4 + 1 + 4 + 1 + 4 + 3 +
4 + 1 + 2.

| Band | Stops (entry altitude, internal drop) |
| --- | --- |
| Cluster A (fixed) | olympus-main 2924 → olympus-terrace-west 2882 → olympus-terrace-east 2852 |
| Band 1 → highspire-main 2340 | **olive-steps** 2750/90 ⟷ **pearl-race** 2655/84 · **bell-ridge** 2510/64 · **firn** 2430/75 |
| Band 2 → sporewood-main 1732 | **rosewood** 2230/62 ⟷ **sugar-loaf** 2160/86 · **foxglove** 2010/90 · **shearwater** 1850/90 |
| Band 3 → canals-upper 1132 | **amber** 1615/84 · **saffron** 1480/90 · **marble** 1365/64 ⟷ **kestrel** 1295/94 |
| Cluster C (fixed) | canals-upper 1132 → canals-middle 1080 → canals-lower 1030 |
| Band 4 → cloudwatch-main 532 | **sporewood-north** 945 · **sporewood-east** 830 · **sporewood-south** 720 ⟷ **NEW "Tarn Step"** 710/80 (a `meadow()` entry, radius ~140, theme to fit the band) |
| Band 5 → butte | **cloudwatch-south** re-placed ~415 · **gull** re-placed ~340/74 → final open glide to the start butte |

Chaining check (exit → entry drops, in table order): 42, 30, 102 ·
seam 5, 61, 16, 15 · 110, seam 8, 64, 70, 28 · 117, 51, 25, seam 6,
69 · 52, 50 · 85, 115, 110, seam 10, 98 · 117, 75 — every transition
inside `[−5, 150]`, the four seams within ±10, every flight beat's gap
budget (3.2 × drop) ≥ 48 m, then a last ~204 m open glide from gull's
exit (266) to the butte (y 62), the shipped spawn-freefall analog.

Authoring rules (state them in the file header next to the table):
1. Each course meadow's `run.heading` = bearing to the next stop's center
   (`atan2(dx, dz)`) — the surf pitch, the tree-free channel
   (`meadowBank` guard), and the painted path (Task 4) all align with the
   course line.
2. Exit-to-entry chaining: next stop's `baseY` ≤ previous exit + 5 (the
   Task 1 assert).
3. **Every moved or new placement keeps ≥ 40 m from every `TUNNELS`
   bore** (check the 9 spine point lists; the bores hug the fixed hubs —
   verify especially tunnel-4's mouth (−22, 2302.5, 66) near Band 2's
   first stop and tunnel-7's mouth (4, 494.5, −10) near Band 5).
4. Course stops keep `baseY ≥ 340` (the 320 analytic gate).
5. Bridged pairs (⟷): rim gap 25–70 m along the bridge axis; the seam is
   nearly flat — `next.baseY` within ±10 m of `prev.baseY − prev.run.drop`,
   so the deck spans the previous stop's exit rim onto the next stop's
   entry rim at a walkable grade (Task 3 samples exactly those two
   surfaces).
6. Nothing enters the spawn freefall column (±60 m of (0, −62) below
   y 2900) except `olympus-main`, which already owns it; keep the plank's
   central vista toward Olympus open (the `olympus-dawn` comment).
7. Disjoint disks everywhere: every moved or new stop's disk stays ≥ 5 m
   clear of every other course stop's disk (the Task 1 assert covers
   consecutive pairs — check the rest against the table by hand), and
   wherever two stops' altitude windows come within ~80 m of each
   other, keep their disks' XZ gap ≥ 40 m so neither hull can brush
   the other's deck.

Scenery re-placement (same commit): move `olympus-horizon-west/east/far`
and `olympus-dawn` out of the spawn band (currently 2938–2972, they
clutter the first beat) to flanking positions clear of every course disk
(≥ ~350 m off the axis or ≥ 150 m below Band 1's stops), 80–300 m below
cluster A; move `highspire-chapel-west/east` and `cloudwatch-east` to
flank bands 2–5, likewise clear of every course disk (none of the three
is tunnel-coupled — tunnel-4's mouth sits 70 m from chapel-west's
`baseY` and tunnel-7's 56 m from cloudwatch-east's, both outside the
42 m plaza window); keep the outer constellation
(`larkspur`, `heron`, `cinder`, `willow`) as scenery, nudging any that
land within ~250 m of the new course line. All scenery stays landable.
**Done-check:** the three commands pass and a dev boot hits no course
assert; `git diff` shows zero coordinate changes on the fixed set —
nine islands (olympus-main, both olympus terraces, highspire-main,
sporewood-main, the three canals, cloudwatch-main) plus
`launch-sanctum`; every course `baseY ≥ 340` and the band table's
altitudes are met within ±20 m (reviewable against the table); every
stop-to-stop exit→entry drop sits in `[−5, 150]` with the four seams
within ±10 m.
**Edge cases:** meadow hulls — `meadow()` sets `depth = radius × 0.78`,
so a stop at 340 with radius 140 hangs its tip to ~231, above the
Windcrag peaks (~188); verify no hull tip reaches within ~40 m of
terrain. Disjoint disks keep `constrainFlightAgainstSkyWorlds`
cross-stop deflections rare (the push-out cone never extends past a
stop's own rim + 1.6 m); the remaining events are glides skimming a rim
edge — if playtesting feels deflection fights the descent, widen the
zigzag offsets, never remove the constraint. If a beat's gap must shrink
below ~25 m to fit, spend chaining slack on more drop instead of
overlapping disks — hull mush is the one defect review cannot fix later.
Waterfall angles and pools: course meadows have none by construction
(`meadow()` sets `waterfalls: []`), hubs keep theirs (the path may cross
olympus-main's pool — acceptable, reads as a ford; bias with `via` if
ugly). `meadow()` derives `seed` from `baseY` (× 0.013), so re-placement
re-seeds the perimeter scallop automatically.

### Task 3 — Rideable bridge decks between linked stops
**Classification:** backend
**Commit:** `feat(downfall): connect sky-course stops with bridge decks`
**Files:** `src/lib/sky-islands.ts`

Add the link pass to `compileAll()` (after every grid exists, so the
neighbor's exact compiled surface is sampleable — the one thing the
existing island-local `bridge()` cannot do):

- `appendLinkDecks(list)`: for each `COURSE_LINKS` entry, owner = the csw
  with `def.id === a` (assert it exists; assert `b` gains no deck — one
  owner per link, no duplicates). Axis = normalize(B.center − A.center).
  Endpoints sit *inside* each disk so abutments sample real turf:
  `eA = centerA + axis · (rimA(bearing) · 0.86 − 3)`, `eB = centerB −
  axis · (rimB(bearing+π) · 0.86 − 3)` (rims via `skyWorldRadiusAt` at
  each end; the −3 buries each deck end 3 m into its own turf — the
  shipped plank-meets-turf seam). Deck:
  `{kind:"bridge", x/z at the midpoint, yaw: atan2(axisX, axisZ)
  (the bridge() convention — length runs along (sin yaw, cos yaw)),
  width 4.2, length |eB − eA|, heights: bridge()'s 13-sample lerp
  start → end plus the arch term `length·0.24·t(1−t)` verbatim}` — but
  with **per-side abutment clamps**: `start = max(baseYA − 0.3,
  sampleSkyWorldSurface(A, eA) ?? baseYA) + 0.1`, and the same on B's
  side using *B's* `baseY` — `bridge()`'s single-owner clamp would hoist
  the far end to A's altitude (the one deliberate deviation from the
  island-local formula). Assert both abutment samples are non-null
  (throw at dev boot).
- Push the deck onto the owner's `decks` (the property is mutable —
  `csw.decks = buildDecks(csw)` already reassigns it).
- Everything downstream is automatic and must stay untouched:
  `addCrossing` renders it with timber rails/posts and folds it into the
  island's `TrimeshCollider` during `populateSkyWorldProps`'s existing
  deck loop; `sampleSkyDeck` serves `surfaceHeight` (landing, glide
  float, wingsuit ground effect over the span); `surfAt` returns null on
  it (no props); `constrainFlightAgainstSkyWorlds` ignores decks
  (flight over a bridge is unconstrained, same as the shipped spans).
- Keep the five existing `buildDecks` bridges byte-identical.
**Done-check:** the three commands pass and a dev boot throws no link
assert; each `COURSE_LINKS` entry yields exactly one `kind:"bridge"` deck
on its owner (structural: the pass appends once per link); the existing
five authored bridges are unchanged in the diff.
**Edge cases:** bridge grades — the seam rule (Task 2 rule 5) bounds the
abutment difference to ≤ ~10 m over a 25–70 m gap: ≤ ~22° worst case at
a 25 m gap, ≤ 8° at the typical 50 m+, walkable both ways and surfable
down. The abutments sample the *pitched* meadow surfaces (A's exit rim
at `baseY − run.drop`, B's entry rim at `baseY`) — which is exactly why
the seam rule exists. Each deck end buries 3 m into its turf at +0.1
over the sampled surface — the plank-meets-turf seam of the shipped
olympus-bridge look. Links must clear `TUNNELS` bores by the same 40 m
rule (authoring rule 3 covers them); a link deck never crosses another
course stop's disk (the disjointness rule, Task 1).

### Task 4 — Paint the course path across the decks
**Classification:** UI-substantial — a new readable visual language on 27
user-facing platforms; check against PAINTED DAY §4 (the trail tones are
per-world palette entries, compliant by construction) and the biking.png
green-meadow-ribbon read
**Commit:** `feat(downfall): paint the sky-course path through deck faces`
**Files:** `src/components/game/sky-islands.tsx`

Make the course legible on the platforms themselves — a worn path across
each stop from its entry lip to its takeoff lip:

- `SkyColors` gains two keys, mapped in both `C` (world-0 fallbacks
  `W0.terrain.trail` / `trailEdge`) and `skyColors()` for non-Windcrag
  worlds (`terrain.trail` / `terrain.trailEdge` — every world palette
  carries them; the mainland ribbon uses the same tones, so sky and
  ground trails re-dress together per world): `deckPath`, `deckPathEdge`.
- In `buildSkyWorldBody`, wrap `pickTopColor`: rename the existing body
  to `baseTopColor(...)` (same signature, unchanged branches — pool, run,
  snow, slope all keep their early returns), and make `pickTopColor`
  compute the base color, then, **if `csw.course` is set and the theme
  isn't sanctum**: compute the face's normalY (the same cross product
  `baseTopColor` already uses) and the triangle centroid's distance `d`
  to `csw.course.path` (nearest-segment, 2D). Gate on `normalY ≥ 0.55`
  (mirrors `faceColor`'s 0.58 trail gate — steep faces stay rock). If
  `d ≤ PATH_W` return `deckPath` jittered (the existing
  `0.94 + 0.12·hash2(salt, swIdx, 19)` multiply); else if
  `d ≤ PATH_W + 2.2` lerp the base color toward `deckPathEdge` by
  `1 − (d − PATH_W)/2.2`. `PATH_W = max(4, 0.032 · sw.radius)`
  (≈ 4–5.6 m — a hiking-path scale on 30–176 m decks). Export a tiny
  helper from the lib for the polyline distance
  (`skyCoursePathDist(csw, x, z)` beside `sampleSkyDeck`, returning
  `Infinity` without course data) so Task 5 reuses it instead of
  duplicating math.
- Bridges stay timber (`addCrossing` already paints them) — no deck
  paint on spans.
**Done-check:** the three commands pass; `pickTopColor` references
  `csw.course` and `deckPath` (structural); `skyColors` maps
  `terrain.trail` for the four non-Windcrag worlds (grep); a dev boot
  shows the painted path crossing a meadow and a hub (visual check
  during the design stage against biking.png).
**Edge cases:** pools win under the wrapper only where the path crosses
  them (olympus-main) — accepted as a ford or bias the stop's `via`;
  snow biomes (Windcrag/Frostfjord at relY > 56) — the wrapper lerps
  *toward* the path color over snow, reading as a packed trail (the
  desired read); the sanctum is excluded (its marble deck is the launch);
  the polar grid's triangle size near rims (~2–5 m) vs a 4 m path — the
  path band will shimmer at 1–2 triangles' width near rims; acceptable
  at PAINTED DAY's brushstroke fidelity (the mainland ribbon paints at
  the same scale).

### Task 5 — Keep sky-world scatter off the path
**Classification:** edge case
**Commit:** `fix(downfall): keep sky-world scatter off the course path`
**Files:** `src/components/game/sky-islands.tsx`

Trees would sprout on the painted corridor of hub stops (meadow stops
are already guarded — the `meadowBank` channel skip). In
`populateSkyWorldProps`'s tree scatter loop, after the existing
`meadowBank` guard, add:
`if (csw.course && skyCoursePathDist(csw, wx, wz) < PATH_W + 4) continue;`
(the `PORTAL_LANE` guard pattern — one bounded query, O(1) reject via
the path's local AABB, computed once per candidate).
Verify unchanged (no edits expected): `surfAt` already returns null over
bridge decks (props never sprout on spans); the run-meadow
cottage/landmark/rock placements sit 0.28–0.52 × radius off-axis — clear
of a ≤ 5.6 m path by construction (state the check in a comment).
**Done-check:** the three commands pass; the tree scatter loop contains
the path guard (grep `skyCoursePathDist`); bridges and landmark
placements are untouched in the diff.
**Edge cases:** hub tree budgets key off radius (`treeCount` 86/34/18) —
the guard reduces hub tree counts slightly; acceptable (the course reads
cleaner); `addGiantMushroom` clusters on mushroom-theme hubs use
`surfAt` placements that can land on the path — the guard covers only
the tree loop, add the same skip to the mushroom cluster loop (it is the
one other radius-sampled scatter that can hit the corridor).

### Task 6 — README and copy pass
**Classification:** UI-trivial (docs)
**Commit:** `docs(downfall): the ordered sky course in the README`
**Files:** `games/downfall/README.md`

Update the playable-loop copy to the Sky Trail: the intro paragraph and
the "What's playable today" Firstlight bullet describe the ordered
descent — 27 stops zigzagging down the fall line in short forgiving
beats, bridged pairs forming short rideable trail segments, the painted
course path
across the decks, scenery isles flanking the line, and the handoff: the
course's last stop glides onto the downhill track's start butte, so one
authored line runs from the 3 km plank to the Bottom Portal Well.
Correct the stale bits: "five vertical layers of landable Floating Sky
Worlds" (the layers are now the course bands), the project-layout blurb
"sky-islands.tsx four floating sanctuaries" (there are 39 islands), and
note the course tables live in `src/lib/sky-islands.ts`
(`COURSE`/`COURSE_LINKS`). Controls are unchanged — no copy there.
**Done-check:** the three commands pass; the README's "What's playable
today" mentions the sky course and the downhill track as one line, and
grep shows no "four floating sanctuaries" / stale layer claim remains.
**Edge cases:** fold in any ±20 m altitude tuning that came out of
implementation/playtest into the band table's comment (Task 2's header)
so the docs and the data agree.

---

## Edge cases (cross-task)

- **Composition is placement-only**: nothing in this plan adds a second
  ground source — moving `SKY_WORLDS` entries moves mesh, trimesh, and
  analytic surface together. Never special-case the course in
  `surfaceHeight`/`terrainHeight`.
- **The 320 gate is load-bearing**: no course stop below `baseY` 340; the
  Task 1 assert enforces it at boot.
- **Tunnel coupling**: the no-move set is nine islands + `launch-sanctum`
  (the seven tunnel-coupled — the windmill's `canals-upper` included —
  plus the two waterfall-pour-locked); all placements keep ≥ 40 m from
  tunnel bores; `skyWorldAnalyticTop`'s
  plaza carve keys on `|mouthY − baseY| ≤ 42` — a re-placed isle within
  42 m of a mouth's altitude and near its XZ would grow a phantom plaza,
  which the 40 m rule prevents and the Task 1 assert throws on at dev
  boot — a violation cannot ship silently.
- **World swaps**: the course is world-invariant module state — no lazy
  active-index reads anywhere (the one `getActiveIndex()` in
  sky-islands.ts belongs to `surfaceHeight`'s world-0 POI gate and stays).
- **Spawn column stays sacred**: nothing new inside ±60 m of
  (0, −62) below y 2900; the freefall's first landing remains
  olympus-main's north rim — course stop 1 by design.
- **Checkpoint semantics on the course** (verified, no changes): any dry
  deck stand captures; a sea ditch re-arms a metre above the last stop
  stood on; `commitWorldJump` re-points it at the new spawn column.
  Landing on a lower stop after a miss is not a reset — falling is
  travel; the course's density is the safety net.
- **Strict-mode double effects**: the compile and asserts are pure
  module-load code; React strict mode changes nothing.
- **Perf**: 39 islands ≈ +2.6% sky-layer triangles, one mount-time build
  per world swap behind the veil; trimesh count +1. No new streaming,
  no per-frame cost added (the path query in the color pass is
  build-time; `skyCoursePathDist` is only called from prop scatter at
  build time).

## Open questions (each with a recommendation)

1. **Course data model** — recommended: `COURSE`/`COURSE_LINKS` tables +
   compile-time metadata inside `src/lib/sky-islands.ts` (the consumer is
   that file's compiler; a separate module would only create an import
   cycle), reusing the whole compile/deck/render pipeline unchanged.
   Alternative: a new `sky-course.ts` mirroring `track.ts` — rejected
   unless the table grows large enough to want its own file.
2. **Connection mechanism** — recommended: authored bridge decks (the
   existing `SkyDeck {kind:"bridge"}` pipeline — rendered, collided,
   landable, prop-free today). Alternatives rejected: merged/overlapping
   hulls (seam cliffs and hull z-fighting, no walkable joint — and both
   islands' flight push-out cones would crisscross the blend, deflecting
   flight away from the seam) and carved
   saddles (would require rim-bulging the polar grid — a new
   construction with landing-agreement risk).
3. **Band structure** — recommended: keep the five tunnel-coupled hub
   anchors fixed and chain the 17 meadows (+1 new, +3 re-placed sporewood
   isles, +gull, +cloudwatch-south) into bands between them (the Task 2
   table). Alternative: full re-space including moving hubs — rejected:
   it drags 9 tunnel spines, the aqueduct mouths, and the windmill with
   it.
4. **Course paint** — recommended: a painted path corridor across each
   deck (per-world `terrain.trail` tones, one wrapper over
   `pickTopColor`). Alternative: no paint (placement alone) — rejected:
   the user's reference read is a visible trail line.
5. **Miss-a-platform rescue** — recommended: keep the shipped sea-reset
   only, no altitude-gap guard (a "fell 300 m past your checkpoint"
   auto-reset would punish legitimate long glides — the 3 km freefall
   *is* the game; with 27 stops plus 11 landable scenery isles filling
   the column, an empty fall now requires deliberate off-line flight).
   Revisit only if playtests show long off-line falls.
6. **Scenery constellation** — recommended: keep `larkspur`, `heron`,
   `cinder`, `willow` as the detour constellation (nudged clear of the
   corridor), spending only 1 new meadow on the course. Alternative:
   convert more constellation isles into course stops (~28 stops) — only
   if the bands feel thin in playtest.

## Risks

- **Placement regressions on tunnel-coupled features** — mitigated by the
  fixed-anchor list + the 40 m bore-clearance rule + the Task 1 asserts.
- **Interceptability is an authoring property, not a runtime one** — the
  band table's rules (rim gaps ≤ 3.2 × each beat's drop, exit-to-entry chaining, aligned
  meadow headings) are the whole guarantee; the Task 1 asserts make the
  two hard invariants (descent, 340 floor) mechanical, the rest is
  review-verified against the table.
- **Perf**: sky-layer geometry grows ~2.6%; mount-time compile grows the
  same — hidden behind the veil. If the veil beat lengthens, trim the new
  meadow's radius before anything else.
- **Visual density**: 27 ordered stops + scenery could read busy from the
  plank; the spawn-band scenery declutter (Task 2) and the preserved
  plank vista are the mitigations — verify in the Task 4 design pass.
- **No breaking changes**: no store, no terrain, no flight, no world-jump
  machinery is touched; every system constraint (five-world cycle, veil,
  PAINTED DAY, all movement verbs, deep-water reset, mainland track,
  portal well, no loading screens) is preserved by construction.
