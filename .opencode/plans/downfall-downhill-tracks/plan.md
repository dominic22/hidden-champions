# Downfall — Downhill Tracks (biking.png rework)

## Overview

Downfall becomes a downhill game: every world's origin island carries an
authored, continuous winding track — a painted trail ribbon like
`games/biking.png` — descending the mountainside from the island's high
meadow to the Bottom Portal Well, which becomes the track's finish gate to
the next world. The track is carved into `terrainHeight` as up to three
stacked ground tiers separated by crisp cliffs, so the player can switch
lines by riding off a tier edge; all existing verbs (glide, wingsuit, walk,
surf) keep working because meshes, Rapier colliders, and analytic landing
all derive from the same height function. The wingsuit gains a ground
effect: flying fast near the surface produces an upswing, rewarding low
flight along the track. Falling into deep water is a soft reset to the
last checkpoint on the trail — no fail state. The five-world cycle, the
veil jump beat, and the PAINTED DAY art direction are preserved; the sky
spawn (3 km freefall) stays as the way you arrive above the track start.

Non-goals: no new input scheme (tier switching is spatial, not a key); no
removal of the sky worlds, tunnels, POIs, archipelago, or the existing
world-jump machinery; no coins/stamina; no track editor.

Key verified ground truth (all read in source):
- `terrainHeight` (`src/lib/terrain.ts`) is the single ground truth — chunk
  meshes, `HeightfieldCollider`s, and the `terrainSurface` chord registry all
  sample it, so a carve there needs zero streaming changes.
- The trail paint system already exists: `faceColor` paints
  `normalY >= 0.58 && trailDist <= 3.1` with the world's `palette.terrain.trail`
  / `trailEdge`; `trailDistance(x, z)` is a polyline-distance query
  (`TRAIL`, `EAST_TRAIL`, `ALL_TRAILS`).
- `linearRamp` (`terrain.ts`) is the established crisp cliff-edge tool.
- Ordering in `windcragHeight`/`terrainHeight`: landmark pads → crags →
  `applyMainlandTunnelAprons` → `applyBottomPortalBasin` run last, so the
  portal plaza (r < 52, floor 4.6 m) and tunnel mouths must keep winning
  over the track carve.
- The Bottom Portal Well is `RING = {x: 0, y: 3.4, z: 48, aperture: 22}`
  (`src/lib/worlds.ts`), triggered in `airborne.tsx` (dive) and
  `character.tsx` (`atWell`) → `beginWorldJump`. It exists on every world
  (`applyBottomPortalBasin` in both branches) — the track can terminate
  there on all five worlds.
- Origin islands: world 0 Windcrag (shore falloff starts r ≈ 418) vs
  worlds 1–4 generic (radius 390–430 m, centred within ±24 m of the
  origin; `genericIslandHeight`'s shore falloff begins at q = 0.84, so
  the worst case is 0.84 × 390 − 24 ≈ 304 m from the origin) — the
  authored track must stay inside r ≈ 300 of the origin so it works on
  every world unchanged (world 0 alone could host r ≈ 360; the shared
  spline is bound by the generic islands).
- Wingsuit: `FLIGHT.jumpsuit` in `airborne.tsx` (forward 42, sink −21); the
  glider already has a ground-effect skim (`FLOAT`, 11 m band) — the
  pattern to follow.
- Water: `SEA_LEVEL = 2.4`, seabed −2.5; `contact.ts` pins the walk floor
  at `SEA_LEVEL − 0.55` outside the portal aperture (wading, not a fail
  state); `ground.ts` adds wading drag. Deep-water reset changes the
  outside-the-aperture behavior only.
- `airborne.tsx` already imports and calls `surfaceHeight` per frame
  ("pure math, free") — the ground-effect lift needs no new plumbing.

Verification for every task (run from `games/downfall`):
`npm run lint && npm run typecheck && npm run build`
(`typecheck` needs `next-env.d.ts` from a prior `dev`/`build` boot).

---

## Tasks (one commit each)

### Task 1 — Downhill track data model
**Classification:** backend
**Commit:** `feat(downfall): add authored downhill track data model`
**Files:** new `src/lib/track.ts`

A dependency-free module (the `worlds.ts` pattern): an authored downhill
spline for the origin island, shared by all five worlds. Data: ordered
`TrackNode`s `{ x, z, y, halfWidth, tiers: [number, number, number] }`
winding from a start meadow near the island's high ground down to the
portal basin edge (~52 m from `(0, 48)`), with switchbacks across the
island; per-node `tiers` gives up to 3 bench elevations (NaN = tier
absent), converging to one bench near the finish. Seeded jitter per world
via `resolveWorld(getActiveIndex()).seed` so revisits don't repeat (the
`genericIslandHeight` pattern). Compiled once into segment caches (the
`tunnels.ts compileSegments` pattern) with AABB bounds for O(1) rejects.
Exports: `trackProfile(x, z)` → `{ dist, along, targetY, tiers, cliffT }`
or `null` outside bounds, and `trackDistance(x, z)` (the `trailDistance`
shape, for painting). All track coordinates stay inside r ≈ 300 of the
origin (see the overview bullet: the worlds 1–4 islands' shore falloff
starts as close as ~304 m) and clear the world-0 landmark pads
(`landmarkCragMask` centers: Bastion (−86, 128), Outpost (88, 114),
Tinker Cove (46, 205), the Cove ship-house wall shelf (58.5, 195),
bridge pylons (±56, 88), arch/mill at (cx(148), 148)) — route the
authored polyline around them by hand in the data, with margin beyond
the mask radii: `pois.tsx` places the landmark structures by sampling
`terrainHeight` directly, so a carve under a structure footprint would
shift or sink it. Author the start meadow under the sky-spawn column —
`SUMMIT.spawnPos` is (0, 2998, −62), so the 3 km freefall lands near
(0, −62) — and put the island's high ground on the route's first
switchbacks, so the shipped sky spawn arrives on the track top with no
new spawn machinery (Open Question 1's recommended option).
**Done-check:** `npm run lint && npm run typecheck && npm run build` pass;
`src/lib/track.ts` exports `trackProfile`/`trackDistance`, declares no
`three` import, and the authored node list is monotonic non-increasing in
`y` from start to finish (state the invariant in the file comment).
**Edge cases:** wrap-around/overshoot on the nearest-segment query (clamp
to the arc-length domain, `trailDistance` pattern); world swaps — the
seeded jitter must read the active index lazily (never cached across
`setActiveWorld`, which is already called before chunks rebuild).

### Task 2 — Carve the track bench into the terrain
**Classification:** backend
**Commit:** `feat(downfall): carve downhill track bench into terrain`
**Files:** `src/lib/terrain.ts`, `src/lib/track.ts`

Compose the carve into `terrainHeight`: in both the world-0 branch and
the worlds > 0 branch, after the island height, apply
`applyTrackBench(x, z, h)`: within the bench half-
width, blend `h` toward the authored centerline `targetY` (smooth shoulder
into the cut, `linearRamp` for the crisp bench lip), so the terrain
everywhere along the spline becomes the authored descent. Verified
insertion points: inside `windcragHeight`, immediately **before**
`applyMainlandTunnelAprons` (i.e. after the island falloff, the trail
shelf, and the rim rock — note the apron result is blended back by
`(1 - mask)` on the next line, so the bench survives near landmark pads
while the aprons still revert there), and inside `terrainHeight`'s
worlds > 0 branch, after the origin-island `max`, before the same two
calls. In both branches `applyMainlandTunnelAprons` and
`applyBottomPortalBasin` must keep winning over the track carve (verify
the call order stays: island → track → aprons → basin). The later
lattice-island `max` in `terrainHeight` cannot fight the carve: the
nearest lattice land sits ≥ ~540 m out (1720 m cells, radius ≤ 270) and
the track stays inside r ≈ 300. The carve fades out
where the island height falls toward `SEA_FLOOR` (island falloff region)
so the bench never bridges over open sea. Because `lib/chunks.ts` samples
`terrainHeight` for mesh, collider, and registry, streaming needs zero
changes; the `SurfaceGrid` chord/landing agreement carries automatically.
**Done-check:** the three commands pass, and `applyBottomPortalBasin` is
still the last height write in `windcragHeight` and in the worlds > 0
branch of `terrainHeight` (order preserved, verifiable by reading the
final lines of each function).
**Edge cases:** bench lip vs 2.5 m collider cells — authored elevation
steps must be ≥ ~3 m to read cleanly at chord resolution; the trail shelf
recess inside `windcragHeight` (the `trailDistance` 0.36 m cut) is
superseded on the new bench (leave it — it only affects the two legacy
trails); `landmarkCragMask` pads must not be tilted — the Task 1 route
avoids them, and the carve's shoulder blend must not reach their radii.

### Task 3 — Paint the track ribbon
**Classification:** UI-substantial (new user-facing visual language — the
readable trail ribbon from biking.png; check against the PAINTED DAY rules
in `.opencode/design/downfall-webgl-redesign/design.md` §4)
**Commit:** `feat(downfall): paint the track ribbon through face color`
**Files:** `src/lib/terrain.ts` (faceColor), `src/lib/track.ts`

Make the carve read as the biking.png ribbon: `faceColor` receives the
trail distance as its `trailDist` **parameter** (the per-triangle call
site is `lib/chunks.ts`'s color pass: `faceColor(x, y, z, nor.getY(v),
trailDistance(x, z), macroNY)`), and its trail branch
(`normalY >= 0.58 && trailDist <= 3.1`) paints
`C.trail`/`C.trailEdge`. Fold the new track in by taking
`Math.min(trailDistance(x, z), trackDistance(x, z))` — either at the
chunks.ts call site (one extra O(1) query per triangle, AABB-rejected)
or inside `faceColor` (then chunks.ts stays untouched) — so the new
track paints in the world's own `palette.terrain.trail`/`trailEdge` with
the same soft edge — one paint system, no new material. Widen the band
to the authored half-width (the inner/outer two-stop lerp bounds come
from `trackProfile`'s `halfWidth` — return it from the distance query or
a small helper; the bike reference reads as a light-tan carved path with
a darker cut edge). Vertical tier faces automatically stay rock: the
`normalY >= 0.58` gate already excludes steep faces, which fall through
to the cliff strata.
**Done-check:** the three commands pass, and `faceColor`'s trail branch
references `trackDistance` (structural check) while the world-0 trails
still paint unchanged (`TRAIL`/`EAST_TRAIL` behavior preserved).
**Edge cases:** the chunks color pass calls `faceColor` per triangle with
`trailDistance(x, z)` (`lib/chunks.ts` build) — keep the added query O(1)
(AABB reject first, `trackProfile` bounds) so the per-triangle pass stays
cheap; snowline worlds (Moonwake snowLine 60) — the trail branch runs
before the elevation bands, verify the ribbon still reads at altitude.

### Task 4 — Three ground tiers with cliff drops
**Classification:** backend
**Commit:** `feat(downfall): stack three ground tiers with cliff drops`
**Files:** `src/lib/track.ts`, `src/lib/terrain.ts`

Extend the carve to the full cross-section: at each profile hit, compose
up to 3 benches at the authored `tiers` elevations, each with its own
lip/shoulder (`linearRamp` for crisp rims). Between adjacent benches the
terrain steps vertically — the cliffs the user asked for; walking into a
cliff is blocked by the probe's wall test (`contact.ts traverse`, rejects
`normal.y <= 0.42`), surfing off an edge is a clean drop (falling is
travel), and landing/flight are handled by the existing analytic surface.
Tier convergences are authored in the data (adjacent tier elevations
merge along a segment → a natural ramp where the designer wants a
switch). The top tier carries the primary ribbon paint; lower tiers paint
the same way (the paint band follows the lowest-cost query — use the
nearest tier's distance in `trackDistance`).
**Done-check:** the three commands pass; `trackProfile` returns all three
tier elevations at a sample cross-section and `applyTrackBench` picks the
bench whose lateral band contains `(x, z)` with cliff faces steeper than
the walkable gate (state the invariants in comments; no runtime UI check
available).
**Edge cases:** overlapping tier bands must resolve deterministically
(innermost band wins); cliffs taller than the 8 m floor probe ray —
`stepGround` releases to airborne on > 0.52 m ledges, so drops hand off
to the jump/fall states (existing rule); ensure at least one tier is
reachable from the start meadow so the finish is always completable on
foot (authoring invariant, noted in track.ts).

### Task 5 — Keep the scatter off the track
**Classification:** edge case
**Commit:** `fix(downfall): keep stream scatter off the track`
**Files:** `src/lib/chunks.ts`, `src/lib/props.ts`

Props would sprout on the flat bench. Add a track-clearance guard to the
tier-0 candidate loops in `lib/chunks.ts` (`scatterChunkPropsSteps`,
`scatterChunkShoreSteps`, and the crag/tier-1 scatters if they sample
candidate cells): skip candidates within `trackDistance(x, z) <
halfWidth + 2`, the `PORTAL_LANE` pattern (guard + clearance constant).
Note the split of responsibility (verified): on world 0 the chunk
tree/boulder loops already skip every candidate inside r < 340
(`originIsland && x*x + z*z < 340*340` — the authored scatter owns the
island), so the chunks.ts guard chiefly matters on **worlds 1–4**, where
`scatterChunkPropsSteps` does sample the origin island. Mirror the guard
in `lib/props.ts`: the world-0 authored flora (module-load scatters,
`BOUND = WORLD.size/2 − 20` region — rendered only on `worldIndex === 0`
per props.tsx) so trees don't grow on the Windcrag track, **and**
`scatterOriginCarpetForWorld` — it scatters the origin island on
**every** world (grass/flowers, h 6–40 band covers the bench's low
finish stretches) and already carries the `RING < 38` guard to mirror;
it re-runs per world (keyed by `world`), so a lazy active-index read is
naturally correct there.
**Done-check:** the three commands pass; every candidate loop in
`lib/chunks.ts` that skips on `PORTAL_LANE` also skips on the track
constant (grep: the track guard appears in each scatter generator).
**Edge cases:** world swaps — guards read the active world's track
lazily (same rule as Task 1); the props.ts module-load scatters compute
once at boot under world 0, which is the only world that renders them —
if Task 1 keeps per-world lateral jitter, those guards may only clear
the world-0 spline (acceptable, or drop the jitter); tier-2 far-field
flora may keep dressing the mountain off-track only (guard there too if
it samples track cells).

### Task 6 — Wingsuit ground-effect upswing
**Classification:** backend
**Commit:** `feat(downfall): wingsuit ground-effect upswing near terrain`
**Files:** `src/components/game/airborne.tsx`

A new `GROUND_EFFECT` constant block beside `FLOAT` (the established
ground-effect composition): while airborne with the jumpsuit (and
optionally the fast freefall line), sample `surfaceHeight(s.pos.x,
s.pos.z, s.pos.y)` (already imported; the comment notes one extra sample
is "pure math, free"), and when the craft is inside an altitude band
(e.g. ≤ 14 m above the surface) with forward speed above a threshold
(e.g. > 20 m/s), lift the sink target toward an upswing (eased by
proximity, capped at a modest climb rate, e.g. +3.5 m/s) — flying low
along the descending track sustains and builds speed instead of lawn-
darting. Compose it before the `DIVE` block so a held Space-dive overrides
the upswing (the player asking for the bottom wins), gate it off while
`store.jump.active` (the veil owns the frame) and inside the portal
aperture (the well must still be diveable), and never apply it to the
glider (the glider's `FLOAT` skim already exists and stays the glider's
own).
**Done-check:** the three commands pass; `FLIGHT`, `FLOAT`, and
`GROUND_EFFECT` all remain pure constants in `airborne.tsx` and the
composition order in the frame is float → hover → ground effect → dive
(readable in the frame body, structural check).
**Edge cases:** the upswing over the portal basin (skip inside
`RING.aperture`, the `overPortalWell` guard already exists); over water —
`surfaceHeight` returns the seabed, so skimming the sea is allowed (the
reset is Task 7's job, not the flight model's); pause-safety (the blend
eases inside the frame like `s.dive`, so Esc freezes it).

### Task 7 — Water reset to the last trail checkpoint
**Classification:** backend
**Commit:** `feat(downfall): water reset to last trail checkpoint`
**Files:** new `src/lib/checkpoint.ts`, `src/lib/terrain.ts` or
`src/lib/contact.ts`, `src/components/game/airborne.tsx`,
`src/components/game/character.tsx`, `src/lib/ground.ts`, `src/lib/store.ts`

Checkpoint capture + soft reset, as module state outside React (the
`player.ts` pattern): `checkpoint.ts` holds `lastGround: {pos, heading}`
plus `resetPending`. Capture: the grounded controller records its standing
position whenever it is on terrain (not wading — floor above
`SEA_LEVEL − 0.55`, i.e. the real ground, not the sea clamp) and
`trackDistance` is small OR simply on any dry land (keep it simple: any
dry standing position; the reset returns you to the trail you were on).
Airborne reset trigger: in `airborne.tsx`, before the analytic landing,
when the best available ground under the player is deeper than a wading
threshold (ground < `SEA_LEVEL − 0.9`) and `s.pos.y` is at/below the sea
surface, call the store's new `respawnToCheckpoint()` instead of
`store.land(...)`. Grounded reset trigger: in the grounded frame, when
the probe floor would be the sea clamp and the terrain under the player
is deeper than the same threshold, trigger the same reset. The store
action re-arms the airborne mount at the checkpoint (reuse the
`enterAir("falling", pos, heading, 0)` payload — the craft drops a meter
onto the trail and lands, no teleport-pop, no world jump: a separate
`respawning` flag, never touching `jump.*`). `commitWorldJump` clears the
checkpoint to the new spawn column so a new world starts fresh.
**Done-check:** the three commands pass; `store.ts` exports
`respawnToCheckpoint`, `commitWorldJump` resets the checkpoint, and the
airborne landing branch contains a water check that precedes
`store.land(...)` (structural checks).
**Edge cases:** keep shallow shoreline wading exactly as today (the
`SEA_LEVEL − 0.55` clamp stays; only deeper water resets — pending Open
Question 2); menu-open (the reset must not fire while paused — same
`menuOpen` early-return the controllers already have); respawn mid-veil
(`jump.active` gates the water check like the landing check today);
double-trigger (the reset flag is consumed once, the `consumeRespawn`
pattern); checkpoint on a bench that later falls behind the player is
still valid terrain (deterministic height — safe); **no checkpoint at
boot** — the player may ditch into the sea before ever standing on dry
land (spawn freefall overshoots the island): if no checkpoint exists,
do NOT reset; fall through to the shipped wading/landing behavior; the
grounded insertion point is `stepGround`'s standing branch (it reads
the real terrain height via the probe floor, distinct from the
`SEA_LEVEL − 0.55` clamp in `contact.ts`); inside the portal pit the
aperture skip is already concrete — `atWell` fires the world jump first
(`RING` aperture region), so the water check must run after that gate,
not before.

### Task 8 — Respawn fade and copy
**Classification:** UI-trivial
**Commit:** `feat(downfall): respawn fade overlay and menu copy`
**Files:** `src/components/game/hud.tsx`, `src/lib/store.ts` (flag only)

The reset beat needs a soft fade so it doesn't read as a snap: HUD renders
a short full-screen water-tint fade (a few hundred ms in and out, the
world's `water.mid` tone) driven by the store's `respawning` flag —
styled in `globals.css` beside the veil classes; the existing world-jump
curtain stays untouched. Also update the pause menu's `CONTROLS` list copy
in `hud.tsx` if any wording changes (e.g. one line about water returning
you to the trail is acceptable as menu copy, matching the one-place-for-
controls rule).
**Done-check:** `npm run lint && npm run typecheck && npm run build` pass;
the HUD overlay is gated on the same store flag Task 7 sets and clears.
**Edge cases:** the fade must not trap the world-jump veil (independent
flag/element); pointer-events stay `none` on the overlay (the HUD root's
rule).

### Task 9 — README and tuning pass
**Classification:** UI-trivial (docs + constants)
**Commit:** `docs(downfall): downhill track rework in README`
**Files:** `games/downfall/README.md`, final constant touches in
`src/lib/track.ts` / `src/components/game/airborne.tsx`

Update the README to describe the reworked playable loop (downhill track,
three tiers and cliffs, wingsuit ground effect, track finish at the
Bottom Portal Well, water checkpoint reset) and correct the stale "ecctrl"
description to the actual probe controller (`character.tsx` +
`lib/ground.ts`). The ecctrl cleanup extends beyond the README: two stale
code comments reference it (`src/lib/tunnels.ts` line ~6,
`src/components/game/airborne.tsx` line ~710) and the unused `ecctrl`
dependency in `package.json` — remove all three in this task (grep
`ecctrl` across `src/` + `package.json` to catch any others). Fold in any
constant tuning that emerged during
implementation (bench grades should let the surf hit `slide.ts`'s
`TOP_SPEED 26` on sustained pitches while staying controllable — target
roughly 6–14° sustained with steeper authored chutes; ground-effect band
vs the wingsuit's 42 m/s cruise).
**Done-check:** the three commands pass; the README's "What's playable
today" and "Project layout" sections mention `src/lib/track.ts` and the
water reset, and no stale ecctrl claim remains (grep: `ecctrl` gone or
corrected).

---

## Edge cases (cross-task)

- **Composition order is load-bearing**: track carve must run after island
  height but before `applyMainlandTunnelAprons`/`applyBottomPortalBasin`
  so the portal plaza (r < 52) and tunnel mouths stay flat.
- **Chord/collider agreement is automatic** only as long as everything
  samples `terrainHeight` — never add a second ground source for the track
  (the SurfaceGrid/Rapier/landing triangle is the repo's core
  invariant).
- **2.5 m chord resolution**: sub-3 m elevation steps alias; authored
  cliffs must be ≥ ~3 m and bench grades should avoid sub-cell wobble.
- **World swaps**: `setActiveWorld` clears island caches; track data must
  re-resolve per world (lazy active-index reads, no cross-swap caching) —
  the same rule the scatters follow.
- **World-0 authored content**: the track route must clear the six POIs
  and the two legacy trails (`TRAIL`/`EAST_TRAIL` still paint; they may
  coexist or be absorbed by the new ribbon — decide during Task 3).
- **The portal well must stay diveable**: the wingsuit upswing and the
  water reset both skip inside `RING.aperture` / while `jump.active`.
- **Water semantics boundary**: the shoreline wade clamp
  (`SEA_LEVEL − 0.55`) and the deep-water reset threshold must not
  overlap (a gap band where neither triggers: wading ends, reset hasn't
  started).
- **Pause-safety**: every new frame blend (ground effect, respawn) eases
  inside existing `menuOpen`-gated frames.
- **Strict-mode double effects**: store actions stay idempotent
  (checkpoint reset, respawn flag).
- **No checkpoint at boot**: the water reset must never fire before the
  first dry-land checkpoint exists (spawn freefall can overshoot into the
  sea) — fall through to the shipped wading behavior instead.

## Open questions

**APPROVED (user, this session) — all recommended options taken:**
1. Keep the 3 km sky spawn, landing on the track's start meadow.
2. Deep water resets; shallow shoreline wading stays as today.
3. Three stacked benches sharing one descent with cliff drops, converging
   near the finish.
4. Reuse the existing Bottom Portal Well as the track's finish portal.

Original questions kept for reference:

1. **Entry into the world** — keep the 3 km sky spawn, landing on the
   track's start meadow (recommended: preserves "falling is travel";
   the spawn column is (0, −62) — `SUMMIT.spawnPos` — so the start
   meadow sits there), or spawn directly standing on the track start?
2. **Water semantics** — deep water resets, shallow shoreline wading
   stays as today (recommended), or ANY water contact resets?
3. **Tier shape** — three stacked benches sharing one descent with cliff
   drops and converging near the finish (recommended, matches "switch
   paths"), or three fully separate routes down the mountain?
4. **Finish gate** — reuse the existing Bottom Portal Well basin as the
   track's finish portal (recommended, zero new machinery), or author a
   new standing ring gate at the shoreline?

## Risks

- Terrain carve regressions on Windcrag's authored features (landmarks,
  trails, basin) — mitigated by route authoring + composition order.
- Performance: `trackProfile` adds per-calls to `terrainHeight` (hot
  path for chunk builds) — AABB bounds + segment caches keep it O(1)
  for the ~99% of samples outside the track.
- The water-reset changes a shipped "no fail state" behavior — the reset
  is itself soft, but the shoreline/deep boundary needs playtesting.
