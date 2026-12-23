# Downfall — character falls through POI structures (castle, bridge)

## Goal

Make the analytic landing surface (`surfaceHeight`) know the fixed POI colliders'
tops — the Chasm Suspension Bridge deck/abutments, the Cliffside Bastion
courtyard and tower tops, and the other landmark colliders — so glide/freefall
landings touch down ON those structures and grounded jumps over them no longer
auto-transition into a fall through them.

## Non-goals

- No new Rapier colliders (POI physics is already correct; the bug is purely the
  analytic surface). In particular **no edits to `pois.tsx`** — it carries the
  user's uncommitted graphics pass.
- No changes to the auto-fall / jumpsuit gate semantics, the FLOAT band, the
  hover, or the landing clearance — the fix feeds them a corrected surface.
- No UI paths, no test infra (the repo has no test framework — `package.json`
  scripts are `dev/build/start/lint/typecheck` only).

## Context (all verified against the working tree)

**Two movement regimes, one surface function.**

- Grounded (`src/components/game/character.tsx`): Ecctrl + Rapier. POI
  structures ARE solid — `buildAllLandmarks()` in
  `src/components/game/pois.tsx` pushes cuboid `ColliderSpec`s rendered at the
  bottom of `Pois` inside `<RigidBody type="fixed" colliders={false}>`.
- Airborne (`src/components/game/airborne.tsx`): deliberately not a physics
  body. Landing is the analytic `surfaceHeight(x, z, playerY)` from
  `src/lib/sky-islands.ts` (lines 77–92): `terrainSurface` max-composed with
  `WALKABLE_RECTS` (4 sky-island decks + 5 `PLANKS` incl. the two cove piers).
  **POI structures are invisible to it.**

**The bug, both regimes:**

- `airborne.tsx:430–437`: `ground = surfaceHeight(...)` under the bridge deck
  (y≈89–94 over a chasm floor far below) or the castle is the terrain far
  beneath → `store.land(new THREE.Vector3(x, ground + 1, z))` mounts the
  character inside/under the structure.
- `character.tsx:252–269` (grounded→air transitions, only while `!standing`):
  `above = currPos.y - surfaceHeight(...)` is ~15–80 m over any POI top →
  `above > 3.5 && keys.run` fires the jumpsuit dive the instant a jump leaves
  the plank collider, and `above > 6 && verticalSpeed < -6` auto-falls
  mid-descent of a plain jump (a 7 m/s takeoff passes −6 m/s while still ~1.8 m
  above the deck) → Ecctrl unmounts → the authored fall ignores the deck
  colliders → through the bridge into the chasm. Same on the bastion towers.

**The collider inventory (`pois.tsx` `buildAllLandmarks()` — the only POI
colliders; every one is an axis-aligned cuboid, so plain `DeckRect`s can express
all of them).** Tops are the COLLIDER tops (what a body rests on), not the mesh:

- Bridge (z=88, base y 94, halfSpan 56, deck sag 4.6, 38 planks):
  - Plank `i`: `um = −1 + (2i+1)/38`, `xm = 56·um`,
    `top = 94 − 4.6·(1 − um²) + 0.22`, rect `[xm−1.55, xm+1.55] × [86.18, 89.82]`
    (collider `half: [1.55, 0.22, 1.82]` — constant, the width jitter is
    mesh-only). Plank collider tops form a flat staircase of ≤ ~0.5 m steps
    (adjacent colliders overlap ~0.15 m) — the analytic surface must be this
    staircase, not the smooth curve (precedent: commit 697d314 "land on the
    heightfield's chords, not the smooth curve").
  - Abutments (2): `top = 94`, west `x ∈ [−60.3, −54.5]`, east
    `x ∈ [54.5, 60.3]`, both `z ∈ [84.8, 91.2]` (pos `px ± 1.4`, half `[2.9, ·, 3.2]`).
- Bastion (`bGround = terrainHeight(−86, 128)`): courtyard foundation
  `x ∈ [−97.2, −74.8] × [114.8, 141.2]`, top `bGround + 0.9`; three tower tops —
  `(−91.2, 122.2)` half 4.1 top `bGround + 20`; `(−83.5, 118.2)` half 3.3 top
  `bGround + 16`; `(−84.0, 137.4)` half 3.1 top `bGround + 15`. The tower cone
  roofs rise above those tops (visual only) — the collider top is the parapet
  level the body rests on.
- East Cliff Trader Outpost cottage (`oy = terrainHeight(88, 114)`):
  `x ∈ [84.8, 93.6] × [110.2, 117.8]`, top `oy + 5.85` (≈ eave level; the
  gable roof above is visual only — grounded jumps already rest here).
- Sailor's Tinker Cove: tavern `(46, 205)` `x ∈ [40.5, 51.5] × [200.5, 209.5]`,
  top `ty + 8.6` where `ty = max(SEA_LEVEL + 0.85, terrainHeight(46, 205))`;
  boathouse `(34, 200)` `x ∈ [30.7, 37.3] × [197.1, 202.9]`, top `fhy + 4.1`
  (`fhy = max(SEA_LEVEL + 0.9, terrainHeight(34, 200))`); beacon tower `(62, 212)`
  `x ∈ [59.7, 64.3] × [209.7, 214.3]`, top `ly + 16.6`
  (`ly = max(SEA_LEVEL + 0.5, terrainHeight(62, 212))`). The two piers are
  already `PLANKS` entries (top 3.15 = pier collider top) — skip them.
- Waterwheel Mill: `millX = cx(148) − 18.9` (`cx` from `lib/terrain`),
  `millY = max(SEA_LEVEL + 1.2, terrainHeight(millX, 152))`,
  rect `[millX ± 3.5] × [148.1, 155.9]`, top `millY + 5.2`.

Total: **49 new rects** (38 + 2 + 4 + 1 + 3 + 1). `SEA_LEVEL = 2.4` is
exported from `src/lib/terrain.ts:60` — the same lib module the new one
already imports `terrainHeight`/`cx` from, and the one `pois.tsx:11` and
`water.tsx:9` import it from — so `poi-surfaces.ts` imports it directly
(no re-declaration, no component dependency, one less drift risk).

**Structures with NO walkable cuboid collider (nothing can rest on them in
physics, therefore NOT registered — an analytic top without a collider would
be a phantom surface):**
the Great Hall keep, the east curtain-wall block, the 3-arch viaduct deck and
its piers, the gate tower, the cargo crane, the stone arch segments, the
waterwheel (it has only a spinning `CylinderCollider` axle — `pois.tsx:2213`,
halfHeight 2.5 / radius 0.8 — not a walkable top), the skiffs, all
railings/pennants. → Open question 1.

**World gating — absolute index 0, not mod roster.** `Pois` renders only when
the store's `worldIndex === 0` (`pois.tsx:2171`; selector at 2140), and
`terrainHeight` serves the authored `windcragHeight` only when
`getActiveIndex() === 0` (`lib/terrain.ts:394`, inside `terrainHeight` at 389).
The roster cycles (`resolveWorld(5)` is "Windcrag" again), but world 5 has
neither POIs nor the authored terrain — so the gate must be exactly
`getActiveIndex() === 0`. `commitWorldJump` (`lib/store.ts:118–129`) is the
only `worldIndex` writer and calls `setActiveWorld(to)` in the same action, so
module state and store are always in sync.

**Fourth consumer — the camera boom.** `lib/camera.ts:202`
(`cameraFloorAt`/`boomBlocked`, `refY` = the player's height) samples the same
`surfaceHeight` for boom collision. POI tops entering the surface improve it
for free — standing on the bridge, the boom now pulls in against the deck
instead of swinging through it (the documented sky-island deck behavior,
`lib/camera.ts:188–195`) — no logic change; only its surface-enumeration
comment (lines 142–146) needs the refresh, folded into task 3 (`camera.ts` is
not in the user-modified set).

**Load-bearing discovery — `WALKABLE_RECTS` is also a collider source.**
`components/game/sky-islands.tsx:863` renders a `CuboidCollider` per
`WALKABLE_RECTS` entry. POI rects must therefore live in a **separate list**
consumed only by `surfaceHeight`, never be appended to `WALKABLE_RECTS`.

**Piers precedent for the duplication:** POI geometry/colliders live in
`pois.tsx` while the cove piers are ALSO declared as `PLANKS` `DeckRect`s (top
3.15) in the lib — accepted duplication so the airborne landing, the glide
float, and the grounded character agree. The new module follows it (the
constraint: this loop must not edit `pois.tsx`, which has ~690 uncommitted
insertions from the user's graphics pass).

**Untouched-but-relevant:** `terrainSurface` falls back to the smooth
`terrainHeight` outside registered chunk grids (`lib/terrain.ts:473–497`,
fallback return at 496) — the
POIs sit well inside the streamed ring in practice; max-composition is
unaffected by which terrain estimate is underneath. `land()` mounts at
`ground + 1` and settles onto the collider — identical to deck/pier landings
today (the sky-island colliders top out exactly at `r.top`,
`sky-islands.tsx:862–874`, and the POI rect tops equal the POI collider tops
by construction, so the 1 m mount clearance is identical too).

## Chosen design

A new lib module `src/lib/poi-surfaces.ts` declares `POI_RECTS:
readonly DeckRect[]` (type-only import from `@/lib/sky-islands` — erased at
runtime, no cycle), built once at module load using the exact `pois.tsx`
formulas (`terrainHeight`, `cx`, `SEA_LEVEL` from `@/lib/terrain` —
`SEA_LEVEL` is declared at `lib/terrain.ts:60`; every remaining constant
cross-referenced to its `pois.tsx` source). `surfaceHeight` in
`lib/sky-islands.ts` then composes them with **identical semantics** — same
bounds test, same `top <= playerY + 2` deck-above discount, same `top > h`
max-composition — via a shared allocation-free helper, gated on
`getActiveIndex() === 0` read live per call (world swaps happen mid-flight):

```ts
function consider(r: DeckRect, x: number, z: number, playerY: number, h: number): number {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
      && r.top <= playerY + 2 && r.top > h ? r.top : h;
}
// surfaceHeight: terrainSurface, then WALKABLE_RECTS, then
// if (getActiveIndex() === 0) POI_RECTS — all through `consider`.
```

Why this over the alternatives: (a) appending to `WALKABLE_RECTS` is
disqualified — it would fabricate 4 m-thick colliders via the sky-islands
component; (b) a typed provider list supporting step functions is unneeded —
every POI collider is an axis-aligned cuboid, and the bridge "curve" is
physically a 38-step staircase the rect max-composition reproduces exactly
(overlapping planks: the higher neighboring plank wins, which is what the
capsule rests on); (c) keeping the data in a dedicated module keeps
`sky-islands.ts` about sky islands and makes the world gate explicit.

**No changes needed in `character.tsx` logic.** The `above`-transition gates
(3.5 m jumpsuit / 6 m + −6 m/s auto-fall) are tuned against
`currPos.y − surfaceHeight` on terrain; POI tops enter the same measurement
frame (the surface the capsule rests on), so standing/jumping on the bridge now
reads the same `above` as on terrain: single jump apex ≈ 2.5 m < 3.5 (no
jumpsuit), double-jump apex ≈ 4.3 m > 3.5 (engages, spec-conformant), plain
jump descent never crosses 6 m → no auto-fall — while the character stays
over the footprint (the deck is only ~3.6 m wide in z, so a drifting jump
that exits it mid-air re-engages the gates by design: a deck edge is a cliff
edge, and the authored fall then lands on the composed surface, deck or
chasm). A genuine edge step-off
(abutment end, deck side) leaves the rect footprint → `above` is the true drop
→ auto-fall still fires after ~0.6 s. `airborne.tsx` needs no logic change
either — the FLOAT band (pre-move sample) and the hover ride the same
`surfaceHeight`, so a deck entering the band floats/lands correctly by
construction. Only their comments enumerate the surface sources — task 3.

## Task breakdown

Work happens on the active branch `initial-game`. Every commit stages explicit
paths only (never `git add -A`), and must not stage any file from the
user-modified set: `src/components/game/{canopy,chunks,pilot,pois,portal,props,scene,sky-islands,water,wingsuit}.tsx`
and `src/lib/{chunks,palette,props,terrain}.ts`.

Before task 1, the orchestrator confirms with `git status --porcelain` that the
working tree matches exactly that user-modified set (plus untracked plan files),
and that `pnpm lint` + `pnpm typecheck` pass on the untouched tree.

### Task 1 — declare the POI walkable tops in the lib

- Classification: `backend`
- What: new `games/downfall/src/lib/poi-surfaces.ts` exporting `POI_RECTS`
  (49 `DeckRect`s: 38 bridge planks + 2 abutments + bastion courtyard + 3 tower
  tops + outpost + tavern + boathouse + beacon + mill), built at module load
  from the `pois.tsx` formulas, with the header documenting: the piers-precedent
  duplication, the match-the-collider-tops rule (plank top `ym + 0.22`, above
  the visible mesh top `ym + 0.12`), the chords-not-curve staircase precedent,
  and the world-0-only gate. No consumer yet (wired in task 2).
- Files: `games/downfall/src/lib/poi-surfaces.ts` (new; only file in the commit).
- Commit: `feat(downfall): declare the Windcrag landmark walkable tops in the lib`
- Done-check (all must hold):
  - `pnpm lint` and `pnpm typecheck` pass in `games/downfall/`.
  - An ad-hoc script (TypeScript, written to the OS temp dir — NOT the repo —
    run with `npx --yes tsx <script>` from `games/downfall/` cwd so tsx picks
    up the project tsconfig paths, then deleted) imports `POI_RECTS` and
    asserts against values it re-derives independently from the `pois.tsx`
    formulas: `POI_RECTS.length === 49`; plank `i` for `i ∈ {0, 19, 37}` has
    `x0 === 56·um − 1.55`, `top === 94 − 4.6(1 − um²) + 0.22`, `z0/z1 ===
    86.18/89.82`; abutment tops `=== 94` with the exact extents above;
    courtyard top `=== terrainHeight(−86, 128) + 0.9`; tower tops `===
    bGround + 20 / +16 / +15`; tavern/boathouse/beacon/mill/outpost tops match
    their `max(SEA_LEVEL + c, terrainHeight(...)) + k` formulas (the script
    imports `terrainHeight`/`cx` from `@/lib/terrain`).
  - `git status --porcelain` shows only the new file added to the tree.

### Task 2 — compose POI tops into `surfaceHeight`, world-gated

- Classification: `backend`
- What: in `games/downfall/src/lib/sky-islands.ts` — import `getActiveIndex`
  from `@/lib/worlds` and `POI_RECTS` from `@/lib/poi-surfaces`; extract the
  rect test into the allocation-free `consider` helper; run it over
  `WALKABLE_RECTS` then, `if (getActiveIndex() === 0)`, over `POI_RECTS`;
  update `surfaceHeight`'s doc comment (surface = terrain chords, sky decks,
  or world-0 POI collider tops; deck-above discount and max semantics
  unchanged). Update the module header's "the lib owns the gameplay truth"
  comment to name the POI table.
- Files: `games/downfall/src/lib/sky-islands.ts` (only file in the commit).
- Commit: `fix(downfall): land on POI collider tops, not the terrain beneath`
- Done-check (all must hold):
  - `pnpm lint` and `pnpm typecheck` pass.
  - A temp tsx script (same run-and-delete pattern) imports `surfaceHeight`
    (`@/lib/sky-islands`), `terrainSurface`/`terrainHeight` (`@/lib/terrain`),
    and `setActiveIndex` (`@/lib/worlds`; calling it raw headlessly is safe —
    the island caches key or re-derive on the active index,
    `lib/terrain.ts:279,375`) and asserts
    (exact or within 1e-6):
    - Mid-bridge: `surfaceHeight(0, 88, 95)` equals the max overlapping plank
      top ≈ 89.6232 (re-derived in-script); `surfaceHeight(0, 88, 50)`
      (gliding under the deck) `=== terrainSurface(0, 88)` — the deck above is
      discounted.
    - Stand-and-jump frame: `surfaceHeight(0, 88, <plank top> + 1) === <plank
      top>` — so `above` at landing-mount height is 1 m, identical to terrain
      and deck landings.
    - Abutment overlap: `surfaceHeight(−55, 88, 95) === 94` (abutment wins
      over the end plank); beside the bridge: `surfaceHeight(0, 100, 95) ===
      terrainSurface(0, 100)`.
    - Bastion: `surfaceHeight(−86, 128, bGround + 1) === bGround + 0.9`
      (courtyard); `surfaceHeight(−91.2, 122.2, bGround + 21) === bGround +
      20` (tower top); `surfaceHeight(−91.2, 122.2, bGround + 10) === bGround
      + 0.9` (tower top above a courtyard player is discounted).
    - Cove: `surfaceHeight(46, 205, ty + 9.6) === ty + 8.6` (tavern);
      `surfaceHeight(62, 212, ly + 17.6) === ly + 16.6` (beacon);
      `surfaceHeight(24, 204, 4.15) === 3.15` (pier, via the existing PLANKS —
      unchanged).
    - Sky decks unchanged: `surfaceHeight(0, −26, 345) === 344`.
    - World gate: after `setActiveIndex(3)`, `surfaceHeight(0, 88, 95) ===
      terrainSurface(0, 88)` and `surfaceHeight(−91.2, 122.2, bGround + 21) ===
      terrainSurface(−91.2, 122.2)`; `setActiveIndex(0)` restores the POI
      values. (bGround re-derived per active world inside the script.)
  - `git status --porcelain` shows only `src/lib/sky-islands.ts` modified
    (plus task 1's committed file in history).

### Task 3 — refresh the call-site comments that enumerate the surface

- Classification: `backend` (comment-only; no behavior change)
- What: `airborne.tsx` (float-band comment ~line 324 "the surface is terrain
  or a sky-island deck" and landing-check comment ~line 422 "exact surface
  query (terrain or sky-island deck)"), `character.tsx` (grounded→air
  comment ~lines 236–243 "— terrain or a sky-island deck — so a deck edge
  behaves exactly like a cliff edge"), and `lib/camera.ts` (boom-collision
  comment ~lines 142–146 "the terrainSurface chords + sky-island decks, the
  load-bearing collider/visual/landing agreement") now name world-0 POI
  collider tops as a third surface source, and note that a POI edge behaves
  like a cliff edge the same way. Keep the shipped gate commentary (2.5 m /
  4.3 m apexes vs the 3.5 m jumpsuit gate) intact — it now applies verbatim
  on POI tops.
- Files: `games/downfall/src/components/game/airborne.tsx`,
  `games/downfall/src/components/game/character.tsx`,
  `games/downfall/src/lib/camera.ts` (comments only).
- Commit: `docs(downfall): name POI tops at the surfaceHeight call sites`
- Done-check:
  - `pnpm lint` and `pnpm typecheck` pass.
  - `git diff` for the three files shows comment lines only (no statement
    changes): e.g. `grep -n "sky-island deck" src/components/game/{airborne,character}.tsx src/lib/camera.ts`
    returns only the updated phrasing that also names POI tops.

## Edge cases (baked into the design / done-checks)

- **Flying under the bridge deck**: ≥ 2 m below the top, the
  `top <= playerY + 2` discount keeps the deck out of the surface → terrain
  (asserted in task 2 at playerY 50).
- **Skimming within 2 m BELOW a POI top**: the deck enters the surface (top
  ≤ playerY + 2) and the landing check (`s.pos.y - ground < 2`) mounts the
  character ON the deck — a ≤ ~3 m pop-up. Identical shipped semantics for
  sky-island decks today; unchanged by this plan, just extended to POIs.
- **Gliding INTO the bridge superstructure from the side**: the analytic
  regime never blocks horizontal motion — the airborne craft is not a
  physics body, so it passes through the deck's flank, the abutment walls
  and the tower walls exactly as it passes through a sky island's flank
  today; only descending onto a registered top lands. Accepted shipped
  limitation (sky-island precedent), unchanged by this plan; blocking it
  would need lateral collision in the airborne regime — out of scope.
- **Landing in the chasm beside the bridge**: outside the plank/abutment
  footprints → pure terrain (asserted).
- **Glide FLOAT band + hover (S-brake)**: both sample the same
  `surfaceHeight`; a deck entering the 9 m band composes the float and lands
  within the 2 m clearance at `deck top + 1` — by construction, no extra code.
- **Overlapping bridge colliders (planks ±0.15 m, abutment/plank)**:
  max-composition returns the highest surface under the player, which is what
  the capsule rests on (asserted for the abutment case).
- **Stacked bastion surfaces**: courtyard vs tower tops — the `playerY + 2`
  discount picks the level the player is actually on (asserted both ways).
- **World jump away while airborne over a POI**: the gate reads
  `getActiveIndex()` live per call; in world ≠ 0 the POIs, their colliders AND
  the authored terrain are all absent (`pois.tsx:2171`,
  `lib/terrain.ts:394`), so the analytic surface correctly degrades to that
  world's terrain (asserted via `setActiveIndex`). There is no "back" —
  `beginWorldJump` always targets `worldIndex + 1`, so index 0 (and the POI
  gate with it) never recurs after leaving; the done-check's
  `setActiveIndex(0)` restore just proves the gate re-arms.
- **Standing on a POI when `Pois` unmounts**: impossible while grounded —
  world swaps only begin via the airborne ring-crossing beat
  (`beginWorldJump` has exactly one call site, in `airborne.tsx`), and during
  the beat the character respawns at the spawn column. No phantom surface.
- **Chunk registry fallback**: outside streamed grids `terrainSurface` uses
  the smooth curve — pre-existing; POI max-composition sits on top unchanged.
- **Bridge ends**: the abutment top (94) is flush with the end planks
  (`deckYAt(±1) = 94`), so the walk-on transition is continuous; stepping off
  the far side or the deck's z-edges leaves the rects → the genuine auto-fall
  (≈0.6 s) is preserved.

## Open questions for the user

1. **The viaduct and the rest of the castle have no colliders.** The 3-arch
   viaduct deck, gate tower, Great Hall keep, and curtain-wall block are visual
   only — nothing can stand on them in ANY regime, so this plan cannot make
   them landable without adding colliders in `pois.tsx` (a user-modified file —
   its ~690 uncommitted graphics-pass lines would be entangled; this loop must
   not stage it). If "bridges" (plural) included the viaduct: (a) accept this
   plan's scope — suspension bridge + every existing collider top only
   [recommended; revisit after your graphics pass lands]; (b) you land/commit
   your `pois.tsx` pass first, then a follow-up task adds colliders +
   matching rect entries.
2. **Gabled-building tops land at eave level.** The outpost cottage, boathouse
   and mill colliders top out ≈ at the roof eaves, so a glide landing there
   rests at the collider top with the gable roof mesh rising around the
   character (grounded jumps already behave this way on them). (a) Include
   them — physics truth, and they are large, aimable surfaces [recommended];
   (b) exclude the three gabled tops, keeping only flat/parapet tops (bridge,
   bastion, tavern, beacon).
3. **Confirm "castle" scope**: this plan covers the courtyard, all three tower
   tops, and (via the outpost/tavern/beacon/mill tops) every other existing
   collider top. Keep the tower cone roofs non-landable (their colliders end at
   the parapet), as shipped for grounded play? (a) Yes [recommended — matches
   physics]; (b) also extend the tower colliders upward in a follow-up that
   touches `pois.tsx` (see question 1).

## Verification plan

- Per task, in `games/downfall/`: `pnpm lint` and `pnpm typecheck` (both pass
  on the current tree — re-verify before task 1). No test framework exists;
  behavioral checks are the ad-hoc tsx scripts specified in each done-check,
  written to the OS temp dir, run via `npx --yes tsx` with `games/downfall/`
  as cwd, and deleted afterwards — nothing test-related is added to the repo.
- Before each commit: `git status --porcelain` must show no staged file from
  the user-modified set; stage explicit paths only.
- No Next.js-specific APIs are touched (plain client components + lib modules),
  so the Next 16 guides are not required reading for this change.

## Risks

- **Drift vs `pois.tsx`**: the rect constants duplicate the user's still-evolving
  `pois.tsx` (by design — piers precedent, forced by the no-edit constraint).
  Mitigation: cross-referencing comments on every constant, and done-check
  scripts that re-derive expected values from the same formulas. If the user's
  pass later moves a landmark, the POI table must be re-derived in the same
  change.
- **Staging discipline**: the user's uncommitted graphics pass spans 20 files;
  any accidental staging (`git add -A`, or a broad path glob) would entangle
  their work. Every task stages exactly one or two named files.
- **Behavior change (intended)**: glide/freefall landings onto POIs now stop on
  the structure instead of dropping through to the terrain/chasm beneath;
  jumps over POIs no longer auto-dive/auto-fall. Landings that previously
  "fell through" visibly change — that is the fix.
- **Perf**: 49 extra rect tests per `surfaceHeight` call. Direct gameplay
  calls are ~3/frame (character gate, float band, landing check), but the
  camera boom marches the same function (12 taps + 5 refinements +
  the post-smoothing floor, `lib/camera.ts:173–177,196–204`) — ~20 calls
 /frame worst case, ~1k cheap comparisons total; negligible, and the loop
  stays allocation-free.
- **No migrations, no API changes, no security surface**: `WALKABLE_RECTS`
  keeps its meaning (collider source) untouched; `surfaceHeight`'s signature
  is unchanged, so `character.tsx`/`airborne.tsx` logic needs no edits.
