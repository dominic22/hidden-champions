# Wonderland — round 5: a living, varied world (rolling hills, chute roads, bounce flowers & grab-vines, east zones 10–12)

## Goal

The user playtested level 01 again and reports it is **"still a bit short and empty and
doesn't have a lot of different elements."** Round 5 is a world-variety pass over
`scenes/levels/level_01.tscn`: four new element families — **rolling hills terrain**,
**slide-down chute roads**, **springy bounce flowers + swaying grab-vines** (the README's
platforming promise, delivered), and the **ambient forest density** extension — woven
into the existing zones **plus three new zones east of the gauntlet** (6000…7620), so the
world reads hand-made and alive instead of flat and sparse. The round also **moves the
Wonder Gate east** (5900 → 7540) to make room, growing the record total 9 → 12.

## Non-goals

- **No pit anywhere.** Ground stays continuous −100…7620 — the round is additive terrain
  (mounds, plateaus, ridges sit ON the flat base; the east extension continues it). The
  only fall edges stay the two level ends (x < −100, x > 7620 past the gate).
- **No clocks, no per-frame randomness.** Hill profiles are const control tables; chute
  gain, vine sway and bounce impulses are pure physics/velocity math; all `_draw` detail
  stays position-locked (the `terrain_visual.gd` `_hash` pattern). Zero `Time.get_ticks`
  in the simulation.
- **No new wonder kinds, no new input actions.** Chutes, flowers and vines are
  environmental — they work with the existing polled actions; the round never gates
  traversal behind Strength/Embers. Frost/Breeze stay post-MVP.
- **No new enemies or hazards.** The round's variety is terrain and
  traversal; the Brambling/bramble census stays as landed (plan-gate resolution 6:
  none this round). The pinned-test corridors (Hollow torch lanes, the completion
  corridor) gain nothing interactive.
- **No PNGs land.** Everything code-drawn (`palette.gd` tones, `_draw`); `visuals/`
  untouched; the painted path stays user-gated — only `docs/art-asset-contract.md` grows
  rows.
- **Round-4 crouch & slide is not this round's work — it lands FIRST, as its own
  round** (planned in `.opencode/plans/wonderland-crouch-slide/plan.md`; the
  2026-12-28 plan gate sequenced round 4 before round 5, which executes after it —
  task 0 states the entry state). The chute physics itself stays input-independent:
  zero-input boarding still works, and the round-4 slide verb only compounds entry
  speed — task 5 pins the compound.
- No edits to the five gates, the four puzzle grounds, the torch flight line, the zone-9
  gauntlet chain, or any west-of-6000 pin **except the one additive MeadowMound** (the
  clearance table below is the audit). No Level 02, pause, save, web build; `review/`
  never staged; `.opencode/handoff.md` untouched.

## Context (verified at HEAD `edf601d`, branch `add-wonderland`, working tree clean)

**The base this round builds on is `edf601d` "fix(wonderland): harden the death flow and
review nits"** — committed this session by the user, tree clean. That commit lands
everything the round-5 brief called "in-flight baseline repair", and none of it may be
reverted or re-proposed:

- `tests/test_torch_chain.gd` check (c) rewritten to the forced snuff-and-relit form
  asserting `_lit_signals == 6` (the relight emits a sixth signal — the old form's count
  was wrong for the rewrite).
- `scripts/level.gd` `_on_player_died()` — the cinematic reorder: `_regrow_flowers()` +
  `_reset_critters()` now run **after** `await fade_in.finished`, immediately before
  `_player.revive()`. This fixes both `test_checkpoints` failures pinned by the probe
  (`.opencode/plans/wonderland-round-5/probe_death_flow.gd`, kept as the grounding
  record): **(d)** the ghost-contact bug (a flower regrown in the teleport frame read the
  player's stale pre-teleport physics-server transform, picked itself up and silently
  re-granted the wonder death just ended) and **(f)** the reset-drift bug (critters
  revived ~21 frames before the old revive, patrolling ~21 px off spawn). The probe is a
  pre-fix artifact — do not run it against the fixed tree; it stays in the plan directory
  and never moves into `tests/`.
- `scripts/crumbling_platform.gd` — collision re-enables only at full regen alpha
  (state read agrees with visual read).
- `scripts/ambient_butterflies.gd` — the firefly band params became `@export`ed (the
  parametrization seam this round's zone work uses).

**Runtime-verified this session at `edf601d`**: `godot --headless --path . --import` clean;
the full 24-suite sweep green at `--fixed-fps 60`, all exit 0 — the plan's numbers ride
this verified base:

| suite | ok | suite | ok |
| --- | --- | --- | --- |
| test_player_movement | 5 | test_lantern_door | 7 |
| test_wonder | 3 | test_traversal | 5 |
| test_strength_puzzle | 3 | test_twin_gates | 6 |
| test_fireball | 4 | test_completion | 13 |
| test_shoot | 5 | test_gates | 20 |
| test_embers_puzzle | 8 | test_hearts | 8 |
| test_level_flow | 42 | test_checkpoints | 8 |
| test_completion_trigger | 6 | test_moving_platform | 3 |
| test_lumi_anim | 7 | test_crumbling | 3 |
| test_brambling | 6 | test_torch_chain | 3 |
| test_brambles | 4 | test_gauntlet | 4 |
| test_level | bare PASS | test_collectibles | bare PASS |

(ObjectDB "instances were leaked at exit" warnings appear on every suite — pre-existing,
not a gate. `test_level_flow` prints 34 placement pins + 2 mover-origin pins + 5 critter
spawn pins + 1 record-count pin = 42 ok, re-verified against the run this session.)

**Load-bearing geometry (re-read from the live scene this session):** ground is three
overlapping flat StaticBody2Ds, all top y=500 — `Ground` 3200×120 @ (1500,560) spans
−100…3100, the puzzle grounds 2100…2800 / 2700…3600 (children of the Gatekeeper and
Bloomstone assemblies), `EastGround` 2500×120 @ (4750,560) spans 3500…6000. Every ground
pair overlaps; no abutment seam. **The flat top y=500 is baked into**: the five gates
(`tests/test_gates.gd` GROUND_TOP 500, MARGIN 25, 20 ok — vine 2550, thorn 3150, twin
thorn 4500 / vine 4940, lantern vine 5570); the torch flight line y≈476 (muzzle
(16,−8) from origin 484 — Bloomstone torches 3270/3350, Hollow torches 5180/5290/5380/
5510); every critter spawn/patrol (1225/2660/3450/4350/5705 at y 488); every
checkpoint lantern (post draws to +30 ground contact, respawn marker 34 px west outside
the r-18 trigger); every bramble patch (20-tall band on the ground, y 490); the
completion corridor (teleports (5770, 484), band 5880–5920, east-edge bound < 5990);
KILL_Y 1200; the boulder spawns (2150/4650). **This round's hills are therefore additive**
— mounds, plateaus and ridges sit on top of the flat base, and the only flat pins that
move are the completion-corridor pins, itemized in task 11.

**The west clearance audit (why only ONE west mound):** every west stretch was checked
against every pin — spawn shelf (150 ± lantern-free zone 1000–1100), critter patrols
(all five), patch bands (1370–1430, 2960–3020, 5660–5750), walk-under platforms
(MeadowHop1/2, BloomstoneHop body bottom 460 — a 40 px gap to the 500 ground holding
just 8 px of spare over the 32 px capsule, so a mound under one closes the walk), the
fireball corridors (2900–3150, the Hollow 5060–5570), `test_checkpoints` /
`test_hearts` teleports (990/1050/1090/1900/2850 — all in flat stretches). The only
genuinely free run is mid-zone-3 between Brambles1's east edge (1430) and MeadowHop2's
west edge (1630), passing under floating Record5 (1560, 460) whose pickup circle
tolerates the rise (verified: capsule 449–481 vs record circle 450–470 at the mound's
east face). That is the **MeadowMound**: span 1445–1615, crest 476 (+24) at 1530, both
slopes ≤ 16°. Everything else west stays flat, and the plan says so honestly in the
design doc.

**Jump math (reused from the design doc, re-verified against `scripts/player.gd`
tunables):** run 230, gravity 1500, jump −450 → apex 67.5; rising hops fair-and-tense at
rises 57–62 / gaps 74–78; rises > ~65 unreachable; flat gaps ≤ ~99. **Bounce-flower
band (new, this round's sanctioned exception):** launch −650 → apex ≈ 141 → rises
75–120 are flower-reachable with ≥ 20 px margin; nothing above ~135. A bounce flower
clears every 100-tall gate band (capsule bottom reaches 500 − 141 = 359 vs gate top
400) — so **no flower within 300 px of any gate band**, pinned in its suite.
`floor_max_angle` is Godot's default 45° — every walkable slope here is ≤ ~33° (the
ChuteRidge west face, the steepest); the flower-required plateau flanks are
deliberately 50–60° (not floors — the capsule slides, the flower is the way up).

**Systems seams round 5 reuses (all read this session):** the deterministic sine
carrier (`scripts/moving_platform.gd` — origin + amplitude·sin(TAU·t/period), public
`origin`, the pattern the vine sway copies); the touch-prop Area2D
(`scripts/squash_mushroom.gd` — body_entered player + squash tween, cosmetic; the
bounce flower is the DELIBERATE launcher counterpart); the geometric contact read
(`scripts/brambling.gd`'s stomp classification — falling AND capsule-bottom-vs-centerline
— the bounce pad's guard); the fireball routing (`scripts/fireball.gd` — flowers/vines
are not `torch`/`thorns`/`critter`, so shots pass; no changes needed); the painterly
terrain draw (`scripts/terrain_visual.gd` — position-locked `_hash`, lip/tufts/bands);
the ambient dressing (`scripts/ambient_grass.gd` / `ambient_trees.gd` /
`ambient_flora.gd` / `ambient_butterflies.gd` — all phase-locked, all need the
ground-profile seam); the audio builder pattern (`scripts/audio.gd` — `play_boing`
exists and is reused for the bounce; one new chute-hiss stream via the existing
`_build_whoosh` builder); `scripts/level.gd`'s `records_total` scene count (records
growing 9 → 12 is structurally safe — the overlay reads the total from the scene);
`scripts/game_state.gd` untouched. `test_gates.gd`'s dynamic checks compute gate faces
from live node positions — the gates don't move, so its 20 ok never change.

**Test patterns:** `extends SceneTree`, `_initialize → await _run()`, 2 settle frames
after scene add, `_check` + PASS line + quit(0/1); teleports settle free of puzzle
state; every run fits `--quit-after 900`; synthetic scenes prove systems before the
level consumes them (the moving-platform/crumbling/brambling precedent); moving nodes
pin their `origin`, critters their first-tick spawn band, records their count.

## Settled design decisions (grounded; approved by the 2026-12-28 plan gate — resolution 2 amended the chute sequencing; see the gate section)

1. **Hills are additive terrain from const profiles.** New `scripts/terrain_profile.gd`
   (`class_name TerrainProfile` — a Node2D placed in the level holding the full-level
   ground-top control table as an exported `PackedVector2Array`, plus
   `ground_top_at(x)` with smoothstep interpolation between control points — C1
   continuity, no kink snags) and `scripts/hill_terrain.gd` (a StaticBody2D that builds
   one continuous `ConcavePolygonShape2D` from its own exported profile span, sampled
   every ~8 px; the polygon body descends 60+ px into the flat base so every hill/ground
   pair overlaps like the existing grounds; exports `chute_spans: Array[Vector2]` and
   answers `is_chute(world_x)`). All walkable slopes ≤ ~33° (the ChuteRidge west
   face, the steepest), cliff flanks 50–60°, valley dips ≤ 8 px below 500 (gentle,
   never pit-feel). The dressing scripts query
   `TerrainProfile.ground_top_at(x)` (flat-500 fallback when no profile node exists, so
   synthetic scenes keep working). Zero randomness, zero clocks.
2. **Chutes are friction physics, not timers.** The player gains one seam (the
   `stomp_bounce` minimal-seam precedent): tunables `chute_acceleration := 650.0`,
   `chute_max_speed := 430.0`, `chute_steer := 400.0`; a `_aboard_chute` flag set after
   `move_and_slide()` when the floor collider is a `hill_terrain` answering
   `is_chute(x)` true. Aboard: the axis block's clamp is replaced by steering
   (`velocity.x += axis * chute_steer * delta` — brake or boost, always reversible),
   along-slope gain `chute_acceleration` derived from `get_floor_normal()` (a pure
   rotation — downslope direction), speed magnitude capped at `chute_max_speed`; jump,
   coyote and jump-cut untouched (jumping off always works — chill ethos). Walking up a
   chute face fights the down-slope gain and loses (ice-slide feel, honest). Works with
   zero input. Round 4 precedes this round (plan-gate resolution 2, an amendment of
   this plan's recommendation): a momentum slide onto a chute face compounds the
   entry speed (slide speed + the along-slope gain, capped at `chute_max_speed`)
   — task 5 pins the compound; zero-input boarding remains true.
3. **Bounce flower — the sanctioned launcher.** New `scripts/bounce_flower.gd` (Area2D,
   r-12 pad circle at the bloom, NO solid collision — the player sweeps through, nothing
   else's trajectory changes) + `scenes/props/bounce_flower.tscn`; export
   `launch_impulse := -650.0`. Trigger guard (the brambling stomp geometric precedent):
   player body entered AND `velocity.y > 0.0` AND the capsule bottom above the bloom
   center — a flat-ground walk-past reads floor jitter `velocity.y ≈ 5` but its capsule
   bottom sits below the bloom center, so it never fires; a landing from above crosses
   the centerline mid-fall and bounces at that frame. The player seam:
   `bounce(impulse)` sets `velocity.y = impulse` + `_punch_squash(0.3)` (stretch) +
   `Audio.play_boing()` (reuse — the round-2 cue-reuse precedent). The flower's own cap
   squashes on the beat (the squash-mushroom tween pattern) and regrows. **Distinct from
   squash mushrooms** (which stay cosmetic, no bounce — pinned): big round pad-bloom,
   golden with a flame-gold heart, the `wonder_flower.gd` petal-crown language.
4. **Grab vine — the phase-locked swaying handhold (plan-gate resolution 3, approved).**
   New `scripts/grab_vine.gd` + `scenes/props/grab_vine.tscn`: a drawn strand from the
   anchor bowing on an absolute-phase sine (the `moving_platform` pattern — never
   `Time.get_ticks`), with an `AnimatableBody2D` `GrabHandle` child whose physics-frame
   position is the analytic bowed tip (`Vector2(sin(TAU·t/period)·sway, length)`), an
   r-16 grab Area2D on it, and a public `handle_velocity()` (the analytic derivative —
   deterministic release momentum). Player seams (polled, input-gated): public
   `is_grabbing`; the handle's grab Area2D → `player.grab(handle)` (guards: dead,
   completed — the stomp rule); while grabbing, `velocity = Vector2.ZERO` and
   `global_position = handle.global_position + Vector2(0, 18)` (hangs under the
   handle); a buffered jump press releases: `velocity = handle_velocity() +
   Vector2(0, jump_velocity)` — sway momentum preserved, jump impulse added;
   `take_damage` / `_start_death` / completion clear the grab (a hit or the lock never
   leaves a dangling ghost). Fireballs pass (not torch/thorns/critter — verified
   routing). Lumi's visual gains a `grab` state at the head of the priority chain
   (grab > airborne > push > run > idle — while grabbed she hangs off the floor,
   so an airborne-first chain would swallow the pose), painted remap
   `grab → jump.png` (the honest-remap precedent — pointing at not-yet-painted
   files would trip the all-or-nothing loader); code-drawn pose: hands-up hang
   with a gentle swing.
5. **Zone layout (recommended placement; plan-gate resolution 1 approved it).** The three new zones go
   **east of the gauntlet**; the Wonder Gate moves 5900 → 7540; the completion baselines
   move with it (itemized in task 11). The gauntlet keeps every number — it becomes a
   mid-late challenge zone, and the new finale is the chute run. Ground plan (all
   hill_terrain unless noted; profile = control points x:top_y):
   - **`EastGround2`** — 5900…7620, overlapping `EastGround`'s last 100 px flat-on-flat
     (the every-pair-overlaps rule). Profile: 5900:500 → 6040:500 → 6180:472 →
     6320:506 → 6400:506 → 6640:500 → 7080:500 → 7470:500 → 7620:500;
     `chute_spans = [(6180, 6320)]` (the zone-10 teaching chute — the same 34 px
     drop stretched over 140 px, ~14°, a gentle teaching read against the
     finale's 24°).
   - **`MeadowPlateau`** — 6450…6590, flat top 425, cliff flanks ~56° (not floors —
     the capsule slides). **`Record10` (6520, 385)** floats 40 above it. Reached ONLY by
     **`BounceFlower1` (6395, 492)** on the valley floor (rise 81 > 67.5 jump-unreachable;
     launch apex 141 → 60 px margin).
   - **`Checkpoint7` (6000, 470)** on the flat gauntlet-exit shelf.
   - **Zone 11 — The Canopy Climb, 6640…7080** (optional record route; the ground lane
     continues under — falls land on ground, no pits): **`CanopyPlateau1`** 6760…6880
     top 420, **`CanopyPlateau2`** 6970…7080 top 430 (both cliff-flanked, flower/vine
     reached); **`BounceFlower2` (6720, 492)** (rise 80 → plateau 1 — the flattened
      zone-11 base at 500 minus the plateau top 420; the original 82 predates the
      profile flattening); **`Vine1`**
     anchor (6935, 280), strand ~60, sway ±36, period 4.5 — grab handle at ~(6935, 340):
     jump east from CanopyPlateau1's edge (apex capsule top 336.5 overlaps the handle's
     324–356 circle), ride the sway, release east onto CanopyPlateau2;
     **`Record11` (7020, 392)** on plateau 2; **`Checkpoint8` (6650, 470)** on the flat
     zone-11 entry shelf.
   - **Zone 12 — The Long Chute, 7080…7620**: **`ChuteRidge`** 7180…7470 (additive over
     the flat base): west face 7180→7290 up to crest 430 (~33° walkable), boarding
     shelf 7290…7310 flat 430, **chute east face 7310→7470** (drop 70 over 160 px ≈
     24°, `chute_spans = [(7310, 7470)]` — the big slide, capped exit ~430);
     **`Checkpoint9` (7110, 470)** on the flat before the west face; **`Record12`
     (7445, 460)** floating over the chute's lower face — swept mid-ride, deliberately
     WEST of the completion-corridor teleport (7480) so the pinned corridor run never
     sweeps it; run-out flat 7470…7620; **`WonderGate` moves to (7540, 400)** — band
     7520–7560, corridor teleports (7480, 484), east-edge bound < 7610, KILL_Y east
     edge x > 7620.
   - **`MeadowMound`** (the one west mound): span 1445–1615, crest 476 at 1530, additive
     over the flat `Ground` rect — the flat y=500 run visibly breaks mid-meadow.
6. **Records 9 → 12 (plan-gate resolution 4, approved).** `level.gd` counts `records_total` from the
   scene; `test_completion`'s two hardcoded totals ("Records: 2/9", `records_total ==
   9`) update per zone task as each record lands (genuine churn, itemized per task);
   the overlay's `%d/%d` formatting needs nothing. "All records findable in one run"
   stays true — the canopy record is an optional-route flourish exactly like the
   Perch's was.
7. **Audio:** bounce reuses `play_boing`; the chute hiss is ONE new stream
   (`play_slide` via the existing `_build_whoosh(0.4, 0.35)` builder — no new builder),
   fired once on boarding; vine grab reuses `play_creak`, release plays the existing
   jump cue. Soft, never shrill; headless = Dummy driver, silent — free for tests.
8. **The finale's honest re-frame:** round-3's "completion fires ON Crumble9" pin is
   superseded — the gate band no longer overlaps the ledge. `test_gauntlet`'s (d)
   genuinely rewrites (the sprint now EXITS the gauntlet east onto the flat shelf, no
   completion), and the new on-the-flat finale (chute run → band at x≈7530) is pinned
   in the new `test_hill_country.gd`. The design doc records the supersession the way
   round 3 recorded the Perch's.

## Task breakdown (one commit each; systems proven in synthetic scenes before the level
consumes them; every task's commit stages new `.uid` files and flips its EPICS item)

### Task 0 — the assumed base (no commit of its own)
- **What:** the baseline repair the brief asked for is **already landed**: the user's
  four fixes + the cinematic reorder are commit `edf601d` (verified green this session —
  see Context). Nothing to build; nothing may revert it. **Sequencing (plan-gate
  resolution 2):** round 4 (crouch & slide,
  `.opencode/plans/wonderland-crouch-slide/plan.md`) executes as its own round BEFORE
  this one — round 5's entry state is round 4's EXIT state. Round 4's plan is the
  source for its baselines: its merge-prep note records the branch complete (6 commits,
  full 25-suite sweep green at its branch HEAD `9c1f5dc`) with `test_crouch_slide`
  20 ok ("CROUCH SLIDE PASS", run 3×), `test_lumi_anim` 9 ok (its task 4; its merge
  note expects the count to grow past 9 once the user's fall/push checks also land —
  informational, never "fixed" by us) and `test_player_movement` 5, merged into
  `add-wonderland` per its merge-prep reconciliation. The orchestrator's round-entry
  gate is therefore: round 4's suites green at exactly those baselines PLUS this
  plan's Context sweep read at the merged tree — the 24-suite table with
  `test_lumi_anim` at round 4's exit count and `test_crouch_slide` joining (25 files,
  all green, incl. `test_checkpoints` 8 ok and `test_torch_chain` 3 ok — the
  `edf601d` repair). **GATE PASSED (2026-12-28, run by the orchestrator):** at tree
  `70e1552` (past the plan's written base — round 4 merged `bef59ac` + the user's
  painted-graphics `97bfbb5`/`b0d77ee` and painterly-push palette/treeline commits),
  import + smoke clean and the full sweep **25/25 green, zero errors**. Two honest
  entry deltas vs the plan's written counts, both from the user's parallel commits
  (never "fixed" by this round): `test_level_flow` runs **44** (the painterly-push
  pins) and `test_lumi_anim` runs **12** (`b0d77ee`'s painted fall/push/run-strip
  checks on top of round 4's 9). The downstream arithmetic in tasks 7–11 and the
  final baselines is amended to ride the observed entry counts (+2 level_flow, +3
  lumi_anim); `test_crouch_slide` 20 as recorded.
- **Commit:** none (a verification gate; task 1 is the round's first commit).

### Task 1 — record round-5 findings in EPICS.md
- **What:** tracker bookkeeping for the round.
- **Steps:** **E1** — add `todo` items: "Round-5 rolling hills terrain" (task 3),
  "Round-5 chute roads" (task 5 — builds on round 4's slide verb; the compound
  check pins the pairing), "Round-5 springy bounce flowers" (task 6),
  "Round-5 swaying grab-vines" (task 7), "Round-5 west meadow mound" (task 8),
  "Round-5 east extension — zones 10–12 + Wonder Gate relocation" (tasks 9–11; scope
  notes the completion-baseline move and the gauntlet-finale supersession). **E2** —
  add `todo`: "Round-5 ambient density extension" (task 12), "Round-5 art contract
  addendum" (task 13). **E3** — append scope lines: the vine sway + chute feel join the
  ambient-motion item; Lumi's grab state joins the animation-state item (acceptance
  grows to `test_lumi_anim` 13 ok with task 7 — the round-entry tree already runs
  12: round 4's task 4 plus the user's painted fall/push/run-strip checks). **E4** — add `todo`: "Round-5 traversal
  cues" (flips at task 5 when `play_slide` exists; scope notes the boing/creak reuse).
  **MVP definition of done:** "all 9 records findable" → "all 12 records findable";
  "~12–18 min" → "~14–20 min". Note the `edf601d` baseline repair as landed in E1's
  round-5 preamble, and record the plan gate's sequencing there: round 4 executes
  first, and the chute-slide compound is in-round (task 5's compound check) — no
  backlog line.
- **Files:** `EPICS.md`
- **Commit:** `chore(wonderland): record round-5 findings in epics`
- **Classification:** `gameplay` (tracker; no code).
- **Done-check:** `grep -c "Round-5" EPICS.md` ≥ 10; the DoD reads "12 records" and
  "~14–20 min"; no code gates (the suite still runs green from HEAD).

### Task 2 — round-5 rewrite of docs/level-01-design.md
- **What:** the spec the build tasks implement — the round's design contract.
- **Steps:** rewrite the load-bearing sections:
  - **Round-5 intent paragraph** (the playtest finding; the four families; the
    east-of-gauntlet decision and its Wonder Gate move; the honest supersession note
    for the on-the-ledge finale).
  - **Zone map:** rows 10 (The Rolling Meadow, 6000–6640), 11 (The Canopy Climb,
    6640–7080), 12 (The Long Chute, 7080–7620); zone 9's purpose re-worded (the
    gauntlet is now the late-run challenge, not the finale).
  - **Ground geometry section:** additive hills (MeadowMound + the east terrain); the
    west clearance audit in one line (why only one west mound — every other stretch is
    pinned); still no pits; KILL_Y edges x < −100 and x > 7620; every ground pair
    overlaps.
  - **Jump-feasibility band:** keep the 57–62 / ≤ 99 band verbatim; add the
    bounce-flower band (launch −650, apex ≈ 141, sanctioned rises 75–120, no flower
    within 300 px of a gate band) and the vine reach note.
  - **New-family specs:** the chute physics (accelerate-along-slope, steer, cap 430,
    jump-off always; zero clocks), the bounce pad (geometric landing guard), the vine
    (sway, grab, momentum release).
  - **Placements table:** every new node with exact numbers (the tables in decision 5
    + the profile control points); `WonderGate` (7540, 400); Record10/11/12;
    Checkpoint7/8/9; the flowers and vine.
  - **Completion criteria:** the new corridor (teleport (7480, 484), band 7520–7560,
    east-edge < 7610, hazard-free 7470–7620), records x/12, the chute finale; the
    four-structural-gates argument unchanged (nothing west of 6000 moves).
  - **"How it's tested":** the five new suites + the genuine rewrites
    (`test_gauntlet` (d), `test_completion`, `test_completion_trigger`,
    `test_level_flow`, `test_lumi_anim` +1). **Playtime:** ~14–20 / ~8–10.
- **Files:** `docs/level-01-design.md`
- **Commit:** `docs(wonderland): rewrite level 01 design for round 5`
- **Classification:** `gameplay` (doc-only).
- **Done-check:** the zone map has rows 10–12; `grep -c "MeadowMound\|BounceFlower\|
  GrabVine\|ChuteRidge" docs/level-01-design.md` ≥ 6; Wonder Gate reads 7540;
  `grep "x/12" docs/level-01-design.md` hits; the jump band "57" still hits; no code
  gates.

### Task 3 — terrain profile + hill terrain (the system, proven synthetically)
- **What:** the shared ground-top seam and the sloped-collision builder.
- **Steps:** new `scripts/terrain_profile.gd` (`class_name TerrainProfile`, Node2D;
  `@export var points: PackedVector2Array` (x:top_y control table, the level's whole
  profile); `func ground_top_at(x: float) -> float` — smoothstep between bracketing
  control points, flat extrapolation past the ends) + new `scripts/hill_terrain.gd`
  (StaticBody2D; `@export var profile: PackedVector2Array` local control points,
  `@export var chute_spans: Array[Vector2]`, `@export var base_depth := 60.0`;
  `_ready` samples the profile every ~8 px into a continuous
  `ConcavePolygonShape2D` closed down to `base_depth` (overlapping whatever lies
  below); `func is_chute(world_x: float) -> bool`; joins group `terrain`; the painterly
  body draw is terrain_visual's — task 4). New `tests/test_hills.gd` (synthetic: a
  hill_terrain with a small profile — berm crest +40, cliff flank 55°, valley −6 —
  over a flat ground strip): (a) walking east over the profile keeps `is_on_floor()`
  every sampled frame and the player's y tracks `profile` (±3 px at crest, valley and
  both feet); (b) the cliff flank is NOT a floor from below — a walking player slides
  back west of the crest line; (c) the seam: with no `TerrainProfile` node in the
  tree, `ground_top_at` is not consulted — the dressing fallback is flat (asserted via
  a second hill node queried directly); (d) determinism — the same walk twice is
  frame-exact (positions equal to 0.01 px).
  **Build-reality notes (landed 5d7efb9, the honest-behavior protocol):** Godot 4's
  wall slide is POSITIONAL — a body on a too-steep flank tracks strictly west frame
  over frame while `velocity.x` reads 0.0 throughout, so (b) asserts the trajectory
  (never east of the crest line; a dropped body's westmost x recedes ≥ 10 px), not a
  velocity sign. (b) is a two-part read: a walker wedges at the flank toe (~4 px of
  gain, rebuffed), a dropped body slides. And the walkable-slope bound is
  direction-sensitive: up-faces ride the plan's ≤ ~33° vs `floor_max_angle` 45°, but
  a WALKING player re-ascending a down-face loses to gravity above ~8° — every
  profile's valley walls stay gentle on both sides (the zone profiles already are).
- **Files:** `scripts/terrain_profile.gd` (new), `scripts/hill_terrain.gd` (new),
  `tests/test_hills.gd` (new)
- **Commit:** `feat(wonderland): add rolling hill terrain from const profiles`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hills` NEW — 4 ok-lines. No other suite
  moves (nothing in the level consumes it yet).
- **Done-check:** `test_hills` exits 0 printing `HILLS PASS` with 4 ok (run 3×);
  `gdformat`/`gdlint` clean; import clean; full suite green at the Context baselines;
  EPICS flip.

### Task 4 — painterly slope rendering (the design cycle task)
- **What:** the world's look materially changes — `scripts/terrain_visual.gd` gains
  slope rendering: the grass lip, hanging tufts, earth body and depth bands follow the
  slope angle; hill flanks get the moss-cascade + stone-speck treatment; chute faces
  read slicker (tighter tuft rhythm, `TUFT_YELLOW` streaks along the fall line). The
  flat users (every existing platform/ground) must keep their established look — the
  slope mode activates only for `terrain`-group parents with a profile.
- **Steps (design cycle first):** the orchestrator runs the game-designer on
  `.opencode/design/round-5-hills/` (mockup.html + design.md, the `.opencode/design/
  hud/` precedent) against `visuals/01-gameplay.png`'s ground band and
  `visuals/pass-1-storybook/05-world.png`; the game-implementer builds it 1:1 in
  `terrain_visual.gd` (position-locked detail only — no per-frame randomness), then
  wires `hill_terrain.gd` to host the visual child. User QA (not a machine gate): a
  headless screenshot probe of a synthetic hill + the level smoke — the checker looks
  for the lip reading along the slope and no flat-rect regression west.
- **Files:** `scripts/terrain_visual.gd`, `scripts/hill_terrain.gd`
- **Commit:** `feat(wonderland): paint terrain slopes in the grass lip language`
- **Classification:** `visual-substantial` (the design cycle is mandatory for this
  task; the plan-gate user may downgrade it).
- **test_baseline_change:** none — visual-only (the round-3 ambience precedent); the
  flat users' draw path is untouched and the full suite re-runs.
- **Done-check:** full suite green (visual-only change); import + smoke clean; the
  design dir holds the approved mockup + design.md; `grep -c "profile\|slope"
  scripts/terrain_visual.gd` ≥ 3; EPICS flip (E2 scope note).

### Task 5 — chute roads (the player seam, proven synthetically)
- **What:** the ice-slide feel — deterministic friction physics, zero clocks.
  **Precondition (plan-gate resolution 2):** this task runs after round 4 has
  landed — the slide verb exists in `scripts/player.gd`.
- **Steps:** `scripts/player.gd`: tunables `chute_acceleration` / `chute_max_speed` /
  `chute_steer` (consts-before-vars, gdlint); `_aboard_chute` private, set after
  `move_and_slide()` (floor collider is `terrain`-group AND `is_chute(x)`); aboard
  branch (decision 2 — steering replaces the axis clamp, along-slope gain from
  `get_floor_normal()`, speed cap; jump/coyote/jump-cut untouched; the dead/completed
  early-return runs before any of it). `scripts/audio.gd`: `play_slide` +
  `_slide_player` (`_build_whoosh(0.4, 0.35)` — the existing builder), fired once on
  boarding. New `tests/test_chute.gd` (synthetic: a flat strip + a hill_terrain chute
  face ~24° with `chute_spans` covering it): (a) boarding from rest with no input:
  speed grows monotonically along the face and reaches ≥ 300 before the foot;
  (b) holding west (brake steer) against the down-slope keeps the player on the upper
  face (net negative progress, the ice read); (c) a jump mid-chute leaves it with
  upward velocity and the flight lands past the foot; (d) the cap: from a full run-up
  the speed never exceeds `chute_max_speed`; (e) determinism — the same ride twice is
  frame-exact; (f) off-chute floors behave exactly as before (walk onto the flat
  strip: `_aboard_chute` false, the pinned movement numbers hold); (g) the round-4
  compound — a momentum slide onto the chute face (crouched entry at slide speed)
  compounds: boarding speed ≈ the slide entry speed + the along-slope gain, never
  exceeding `chute_max_speed` (the aboard branch supersedes the slide's friction
  decay — the chute owns velocity while aboard); deterministic, run 3×.
- **Files:** `scripts/player.gd`, `scripts/audio.gd`, `tests/test_chute.gd` (new)
- **Commit:** `feat(wonderland): add slide-down chute roads`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_chute` NEW — 7 ok-lines.
  `test_player_movement` stays 5 (the seam is dormant off chute floors — the
  input-gate argument, re-run in the done-check).
- **Done-check:** `test_chute` exits 0 printing `CHUTE PASS` with 7 ok (run 3×);
  `test_player_movement` still 5 ok; suite green; gates clean; EPICS flip (E1 + E4
  items — `play_slide` exists).

### Task 6 — springy bounce flowers (the launcher, proven synthetically)
- **What:** the README's "springy flowers that bounce you across gaps" — the
  sanctioned way past rises the jump band forbids.
- **Steps:** new `scripts/bounce_flower.gd` (Area2D, group `prop`; `@export var
  launch_impulse := -650.0`; the geometric landing guard — decision 3; the cap squash
  tween + `play_boing` + regrow; `_draw` in the `wonder_flower.gd` petal-crown
  language, golden with a flame-gold heart, a plump pad read distinct from the small
  squash mushroom) + `scenes/props/bounce_flower.tscn` (CircleShape2D r 12, duplicated
  per instance — the bramble_patch shared-resource rule). `scripts/player.gd`:
  `func bounce(impulse: float) -> void` (guards dead/completed; sets `velocity.y`,
  `_punch_squash(0.3)` — the stomp_seam precedent, no tuning change). New
  `tests/test_bounce_flower.gd` (synthetic: flat strip + flower + a plateau wall too
  high to jump): (a) a falling landing on the pad bounces — `velocity.y ≈ −650` within
  a frame and the apex rises ≥ 130 above the pad; (b) a flat walk-past never fires
  (the geometric guard — walk through the pad's circle, `velocity.y` stays floor-level,
  no bounce); (c) the bounce carries onto the plateau (rise 80, the jump can't);
  (d) re-landing bounces again (idempotent pad); (e) determinism 3×; (f) a fireball
  passes the flower unimpeded (not a torch); (g) the gate-clearance rule: in the
  LEVEL scene, every bounce flower sits ≥ 300 px from every gate band x (the five
  gates, live node positions) — the placement rule pinned headless.
- **Files:** `scripts/bounce_flower.gd` (new), `scenes/props/bounce_flower.tscn` (new),
  `scripts/player.gd`, `tests/test_bounce_flower.gd` (new)
- **Commit:** `feat(wonderland): add springy bounce flowers`
- **Classification:** `gameplay` (the visual follows the established flower language —
  reviewer may flag visual-trivial).
- **test_baseline_change (genuine):** `test_bounce_flower` NEW — 7 ok-lines.
  `test_player_movement` stays 5.
- **Done-check:** `test_bounce_flower` exits 0 printing `BOUNCE FLOWER PASS` with 7 ok
  (3×); `test_player_movement` 5; suite green; gates clean; EPICS flip.

### Task 7 — swaying grab-vines (the handhold, proven synthetically)
- **What:** the README's "swaying vines" — hang, ride the sway, release with momentum.
- **Steps:** new `scripts/grab_vine.gd` (decision 4: the bowed-strand draw on
  absolute-phase sine; `GrabHandle` AnimatableBody2D at the analytic tip; r-16 grab
  Area2D; public `handle_velocity()`; sway exports `sway := 36.0`, `period := 4.5`,
  `strand_length := 60.0`) + `scenes/props/grab_vine.tscn`.
  `scripts/player.gd`: `is_grabbing` public; `grab(handle)` / `_release_grab()`; the
  grab-follow block (position + zero velocity) sits inside the normal input path after
  the dead/completed early-return; buffered jump releases with
  `handle_velocity() + jump_velocity`; `take_damage`/`_start_death`/`revive` clear the
  grab. `scripts/lumi_visual.gd`: the `grab` state joins the priority chain at its
  head (grab > airborne > push > run > idle — the grab check precedes the airborne
  branch: a grabbed Lumi is not on the floor), `FRAME_PATHS` remap `grab → jump.png`
  with the honest comment; code-drawn pose: hands-up hang with a phase-locked swing.
  `tests/test_lumi_anim.gd`: +1 check — the grab state while hanging (after the merged
  suite's twelve) → 13 ok
  (round 4's (e)/(f) and the user's painted fall/push/run-strip checks precede it in
  the merged suite). New
  `tests/test_grab_vine.gd` (synthetic: ground + a vine over a gap between two
  platforms): (a) an airborne touch grabs (`is_grabbing`, velocity zeroed, hung at
  handle + 18); (b) the rider is carried with the sway (position tracks the analytic
  handle within 2 px over 120 frames); (c) a jump press releases with upward velocity
  and the carried horizontal sway momentum (sign matches the swing direction);
  (d) the release lands east on the far platform; (e) a hit while grabbed releases
  (knockback wins, no dangling ghost); (f) determinism — the same grab-and-release
  twice is frame-exact; (g) the dead/completed player never grabs (kill mid-flight
  past the handle — no attach).
- **Files:** `scripts/grab_vine.gd` (new), `scenes/props/grab_vine.tscn` (new),
  `scripts/player.gd`, `scripts/lumi_visual.gd`, `tests/test_grab_vine.gd` (new),
  `tests/test_lumi_anim.gd`
- **Commit:** `feat(wonderland): add swaying grab vines`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_grab_vine` NEW — 7 ok-lines;
  `test_lumi_anim` 12 → 13 ok (the round-entry tree runs 12 — round 4's (e)/(f)
  plus the user's painted fall/push/run-strip checks; the grab state check
  adds one — behavior genuinely changed).
  `test_player_movement` stays 5.
- **Done-check:** `test_grab_vine` exits 0 printing `GRAB VINE PASS` with 7 ok (3×);
  `test_lumi_anim` 13 ok (the round-entry 12 + the grab check); `test_player_movement` 5; suite green; gates clean; EPICS
  flips (E1 vine + E3 animation scope).

### Task 8 — the west MeadowMound (the flat run breaks at home)
- **What:** the one verified-clear west undulation, placed and pinned.
- **Steps:** in `level_01.tscn`: `MeadowMound` (hill_terrain, profile span 1445–1615,
  crest 476 at 1530, base_depth 60 — additive over the flat `Ground` rect) +
  `TerrainProfile` node carrying the level control table (the west rows + flat rows;
  the east rows land with task 9 — the export grows per zone task, and the table is
  pinned by spot-checks). `tests/test_hills.gd` gains a level-scene section:
  (e) walk 1400 → 1620 east over the mound — `is_on_floor()` throughout, y ≈ 460 ± 3
  at the crest, back to 484 by 1615, no snag (x monotonic under held input); (f)
  Record5 is collected by the walk (the pickup circle clears the raised ground — the
  Context audit); (g) `TerrainProfile.ground_top_at(1530.0) == 476.0` and
  `ground_top_at(1650.0) == 500.0` (the table pinned). `test_level_flow.gd`:
  +`MeadowMound` position pin → 45 ok (the round-entry tree runs 44).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hills.gd`,
  `tests/test_level_flow.gd`
- **Commit:** `feat(wonderland): raise the west meadow mound`
- **Classification:** `gameplay` (the slope paint rides task 4's language).
- **test_baseline_change (genuine):** `test_hills` 4 → 7 ok; `test_level_flow`
  44 → 45 ok — the round-entry tree's painterly-push pins already sit at 44.
  **No other baseline moves — that is the point of the clearance audit**
  (`test_gates`, `test_checkpoints`, `test_hearts`, `test_traversal` re-run green
  in the done-check).
- **Done-check:** `test_hills` 7 ok; `test_level_flow` 45 ok; `test_gates` 20, 
  `test_checkpoints` 8, `test_hearts` 8, `test_traversal` 5 all unchanged and green;
  suite green; EPICS flip.

### Task 9 — zone 10 build: the Rolling Meadow
- **What:** the first new zone — berms, the teaching chute, the flower-required
  plateau, Record10.
- **Steps:** in `level_01.tscn`: `EastGround2` (hill_terrain, 5900–7620 profile per
  decision 5 — placed whole now, chute_spans [(6180, 6320)]); `MeadowPlateau`
  (6450–6590 top 425, cliff flanks); `BounceFlower1` (6395, 492); `Record10`
  (6520, 385); `Checkpoint7` (6000, 470). `TerrainProfile`'s table gains the
  zone-10 rows. New `tests/test_hill_country.gd`: (a) the gauntlet exit — walk east
  from (5920, 484) over the first berm: on-floor throughout, crest y ≈ 456 ± 3;
  (b) the teaching chute — board the 6180 face from rest, no input: speed ≥ 300 by
  the valley, exiting onto the 506 flat; (c) BounceFlower1 — fall onto the pad from
  the cliff's west: bounce, apex ≥ 130 above the pad, drift east and LAND on
  MeadowPlateau (top 425 — rise 81, the jump cannot); (d) walk the plateau and
  collect Record10. `test_level_flow.gd`: +5 placements (EastGround2 origin-band
  pin, MeadowPlateau, BounceFlower1, Record10, Checkpoint7) + the record count
  9 → 10 → 50 ok. `test_completion.gd`: "Records: 2/9" → "Records: 2/10";
  `records_total == 9` → 10 (genuine — the scene's total grew).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hill_country.gd` (new),
  `tests/test_level_flow.gd`, `tests/test_completion.gd`
- **Commit:** `feat(wonderland): build the rolling meadow zone`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hill_country` NEW — 4 ok-lines;
  `test_level_flow` 45 → 50 ok; `test_completion` stays 13 ok with its two totals
  updated in place (the scene's records_total is 10 — the count is the behavior).
- **Done-check:** `test_hill_country` 4 ok (3×); `test_level_flow` 50 ok;
  `test_completion` 13 ok reading "Records: 2/10"; `test_gauntlet` still 4 ok (the
  gauntlet chain untouched — the gate has not moved yet); suite green; EPICS flip.

### Task 10 — zone 11 build: the Canopy Climb
- **What:** the optional record route — bounce up, ride the vine, land the canopy.
- **Steps:** in `level_01.tscn`: `CanopyPlateau1` (6760–6880 top 420),
  `CanopyPlateau2` (6970–7080 top 430), `BounceFlower2` (6720, 492), `Vine1`
  (anchor (6935, 280)), `Record11` (7020, 392), `Checkpoint8` (6650, 470). The
  ground lane continues under (falls land on the flat 500 base — no pits; the zone is the
  optional route, the ground walker simply misses Record11). `TerrainProfile` gains
  the zone-11 rows. `test_hill_country.gd` appends: (e) BounceFlower2 → land on
  CanopyPlateau1 (rise 80, jump-impossible, flower-sanctioned); (f) jump east from
  CanopyPlateau1's edge → grabbed by Vine1, carried 120 frames with the analytic sway
  (± 2 px), release with jump → land on CanopyPlateau2; (g) walk plateau 2 and
  collect Record11. `test_level_flow.gd`: +6 placements → 56 ok; record count → 11.
  `test_completion.gd`: totals → 2/11 and 11.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hill_country.gd`,
  `tests/test_level_flow.gd`, `tests/test_completion.gd`
- **Commit:** `feat(wonderland): build the canopy climb zone`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hill_country` 4 → 7 ok;
  `test_level_flow` 50 → 56 ok; `test_completion` totals in place (13 ok).
- **Done-check:** `test_hill_country` 7 ok (3× — the vine catch is poll-windowed);
  `test_level_flow` 56 ok; `test_completion` 13 ok reading "Records: 2/11"; suite
  green; EPICS flip.

### Task 11 — zone 12 build: the Long Chute, the Wonder Gate move, the completion rewrites
- **What:** the new finale — the big slide, the run-out, the relocated gate — and the
  honest completion-suite churn.
- **Steps:** in `level_01.tscn`: `ChuteRidge` (7180–7470: west face to crest 430,
  boarding shelf, chute east face 7310–7470, `chute_spans [(7310, 7470)]`);
  `Checkpoint9` (7110, 470); `Record12` (7445, 460); `WonderGate` position
  (5900, 400) → **(7540, 400)**. `TerrainProfile` gains the zone-12 rows.
  `tests/test_hill_country.gd` appends: (h) walk up the ridge's west face (on-floor
  to the crest 414 ± 3), board the chute from rest, no input: speed ≥ 400 on the
  lower face, Record12 swept mid-ride (records == 3), and the run-out sprint east
  crosses the gate band — `GameState.is_completed` at x ≈ 7530 (the new on-the-flat
  finale). **The genuine rewrites:** `tests/test_gauntlet.gd` (d) — the sprint along
  Crumble9 no longer completes: it EXITS the gauntlet east (lands on the flat shelf,
  x > 5900, `not gs.is_completed`) — round-3's on-the-ledge pin is superseded and the
  design doc (task 2, already landed) records why; `tests/test_completion.gd` —
  corridor teleports (5770, 484) → (7480, 484), totals → 2/12 and 12, the restart
  re-count stays; `tests/test_completion_trigger.gd` — (b) teleport → (7480, 484),
  (d) east-edge bound 5990 → 7610; `test_level_flow.gd`: +3 new placements
  (ChuteRidge, Checkpoint9, Record12) with the existing WonderGate pin updated in
  place → (7540, 400) → 59 ok, record count 12.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hill_country.gd`,
  `tests/test_gauntlet.gd`, `tests/test_completion.gd`,
  `tests/test_completion_trigger.gd`, `tests/test_level_flow.gd`
- **Commit:** `feat(wonderland): build the long chute and move the wonder gate east`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hill_country` 7 → 8 ok;
  `test_gauntlet` 4 ok unchanged in count, (d) genuinely rewritten (the finale
  moved — behavior changed, no assertion weakened: the old (d) asserted completion
  that can no longer happen); `test_completion` 13 ok / `test_completion_trigger`
  6 ok with corridor numbers updated in place; `test_level_flow` 56 → 59 ok.
- **Done-check:** `test_hill_country` 8 ok (3×); `test_gauntlet` 4 ok with the new
  (d); `test_completion` 13 ok reading "Records: 2/12"; `test_completion_trigger`
  6 ok; `test_level_flow` 59 ok; suite green; EPICS flip.

### Task 12 — ambient density extension (the landed pass grows east and onto the hills)
- **What:** the brief's family 4 — the round-3 pass (landed `4da9d53`/`ddddddd`)
  EXTENDS: the dressing follows the terrain profile, the new zones fill in, the
  ambient counts grow. Not a rebuild.
- **Steps:** the profile seam: `ambient_grass.gd`, `ambient_trees.gd`,
  `ambient_flora.gd` query `TerrainProfile.ground_top_at(x)` per element (flat-500
  fallback when no profile node exists — synthetic scenes keep working); the level
  nodes' bands extend `end_x` 6000 → 7620; `ambient_butterflies.gd`:
  `band_center` 2950 → 3760 and `band_half_width` 3050 → 3860 (the sine-scattered
  band then spans −100…7620, the whole level), `butterfly_count` 6 → 8, and a second
  firefly band over the Canopy Climb — the script gains a second exported band pair
  (`firefly_band2_center := 6860.0`, `firefly_band2_half_width := 220.0`, spanning
  6640–7080) with `firefly_count` 10 → 14 and the Hollow's ten untouched (the
  user's `edf601d` export seam extended, still phase-locked); `drifting_clouds.gd`
  `cloud_count` 8 → 10; `floating_petals.gd` `petal_count` 30 → 36 with the scene's
  `FloatingPetals` band grown to match (`band_center` 2950 → 3760,
  `band_half_width` 3050 → 3860 — the drift then spans −100…7620); place
  `SquashMushroom5/6` and
  `PushablePebble5/6` in the new zones (flat shelves only — (6020, 484), (7120, 484)
  area, off every pinned trajectory and the completion corridor). All deterministic
  `_draw`, phase-locked, position-locked hashes — zero per-frame randomness.
- **Files:** `scripts/ambient_grass.gd`, `scripts/ambient_trees.gd`,
  `scripts/ambient_flora.gd`, `scripts/ambient_butterflies.gd`,
  `scripts/drifting_clouds.gd`, `scripts/floating_petals.gd`,
  `scenes/levels/level_01.tscn`
- **Commit:** `feat(wonderland): extend the ambient forest onto the hills`
- **Classification:** `visual-trivial` (density and placement within the established
  painterly language; the slope-following is a seam, not a new look).
- **test_baseline_change:** none — visual-only (dressing is never pinned; the
  profile seam is covered by `test_hills` (c)/(g)).
- **Done-check:** full suite green; import + smoke clean; `grep cloud_count
  scenes/levels/level_01.tscn` shows 10; the three dressing scripts each reference
  `TerrainProfile` (`grep -l "TerrainProfile" scripts/ambient_*.gd` → 3+ files);
  EPICS flip. User QA (not a machine gate): screenshots of zones 10–12 side-by-side
  with `visuals/01-gameplay.png` — trees breaking the horizon on the berms, grass
  following the mound, fireflies over the canopy.

### Task 13 — the art contract's round-5 addendum
- **What:** the paintable-later rows for every new visual — the user's PNG path
  catches up.
- **Steps:** append a "Round-5 addendum" to `docs/art-asset-contract.md` (same table
  shape; the delivery checklist grows):
  - `props/bounce_flower.png` 96×96 — the pad bloom centered on the origin; the squash
    beat, regrow and launch stretch stay code-drawn.
  - `props/grab_vine.png` 48×256 — the strand anchored at the canvas top-center, tip
    at the bottom edge; the sway, the handle indicator and the grab glow stay
    code-drawn.
  - Terrain note: hills and chutes reuse `assets/terrain/grass_strip.png` +
    `earth_tile.png` through `scripts/terrain_visual.gd`'s slope mode (rotated strip
    placement along the profile — one consumer note, no new files).
  - Lumi: the `grab` state remaps to `jump.png` until a `grab.png` row lands (the
    honest-remap precedent, noted under the Lumi section).
  - State the wiring path: like the round-3 set, each consumer grows its
    `ResourceLoader.exists` branch when its PNG arrives (the contract's
    `painted_prop.gd` phrase is its shorthand for that branch — the helper itself
    is not in the tree yet) — nothing lands this round.
- **Files:** `docs/art-asset-contract.md`
- **Commit:** `docs(wonderland): extend the art contract for round-5 props`
- **Classification:** `gameplay` (doc-only).
- **test_baseline_change:** none.
- **Done-check:** `grep -c "bounce_flower.png\|grab_vine.png"
  docs/art-asset-contract.md` ≥ 2; every referenced script path in the addendum
  exists (`grep -o "scripts/[a-z_]*\.gd" docs/art-asset-contract.md | sort -u` → all
  real); each new row has a canvas + an anchor rule; the delivery checklist gained
  its rows; no code gates. EPICS flip.

## Edge cases already known (baked in or flagged)

- **Slope-capsule snags:** hill collision is ONE continuous concave polygon per node
  (no segment abutment), smoothstep-interpolated (C1, no kinks), polygons descend into
  the flat base so every pair overlaps (the existing no-seam rule). All walkable
  slopes ≤ ~33° (the ChuteRidge west face — the steepest walkable up-face) vs
  `floor_max_angle` 45°; cliff flanks 50–60° are deliberately NOT floors (the capsule
  slides — that is what makes the flower required; Godot 4's wall slide is positional,
  `velocity.x` reads 0 — `test_hills` (b) asserts the trajectory). Direction-sensitivity
  (build reality, `5d7efb9`): a WALKING player re-ascending a down-face loses to
  gravity above ~8° — valley walls stay gentle on both sides. Pinned by `test_hills`
  (a)/(b).
- **The ghost-contact class (the `edf601d` lesson):** any Area2D spawned or teleported
  near the player can read a stale physics-server transform. Round 5 adds no
  teleport-adjacent spawns; the bounce pad's geometric guard makes a stale flat
  walk-past harmless; the vine handle never spawns mid-frame (it is placed at
  `_ready`, swaying analytically). The two latent cousins stay kind-by-design and are
  recorded in the design doc's fall policy: dying on a record (ghost contact
  collects it — records are gifts) and dying on an untouched lantern (ghost touch
  lights it — the player was standing there). No code change.
- **Bounce flower vs the gates:** a −650 launch clears every 100-tall band — hence
  the ≥ 300 px placement rule, pinned headless in `test_bounce_flower` (g). No flower
  in the completion corridor or within 300 px of a gate band: the placements hold by
  construction (nearest gate 5570; nearest flower 6395 — 825 px).
- **Chute discipline:** the cap (430) bounds tunneling risk (the existing worst case
  is run 230 + falls; 430 on a 24° slope steps ≤ 7.2 px/frame vertically — inside
  the 120-deep ground bodies); jumping off always works (chill); steering is
  reversible (brake/boost, never a trap); a westward walk up a chute face honestly
  loses to the down-slope gain (ice). The dead/completed early-return precedes all
  chute code (a locked Lumi settles, never slides).
- **Vine edge set:** grab guards (dead/completed — pinned (g)); damage/death/completion
  clear the grab (no dangling ghost — pinned (e)); the sway is absolute-phase sine
  (frame-exact, `--fixed-fps 60` stable — the moving-platform precedent); release
  momentum is the analytic derivative (deterministic, no state); walking under a vine
  cannot grab (the handle hangs ≥ 130 px above the walking capsule — geometrically
  impossible, no guard needed); fireballs pass the vine (not torch/thorns/critter —
  the routing is read and unchanged).
- **Records-total churn is itemized:** `test_completion`'s two hardcoded totals
  update at tasks 9/10/11 as each record lands (the scene is the single source —
  the plan never weakens the count, it follows the scene). Record12 sits WEST of the
  corridor teleport so the pinned completion run never sweeps it (its own ride
  sweeps it — `test_hill_country` (h)).
- **The completion corridor is still sacred:** the new corridor (7470–7620 flat,
  teleports (7480, 484), band 7520–7560) is structurally hazard-, critter- and
  flower-free; the chute's foot (7470) is its west wall; the east-edge bound < 7610
  leaves the KILL_Y fall at x > 7620 exactly one heart + lantern respawn (the
  unchanged policy).
- **Walk-under geometry is never mounded:** the MeadowMound (1445–1615) is clear of
  MeadowHop1 (1155–1295) and MeadowHop2 (1630–1770) by ≥ 15 px on both sides — the
  40 px walk-under gaps (8 px of spare over the 32 px capsule) and the stomp-perch
  geometry keep their exact numbers.
- **Checkpoint lanterns sit on flat shelves only** (6000 / 6650 / 7110 — all on
  flat profile rows; the post's ground contact reads true); respawn markers sit west
  of the posts outside the r-18 triggers (the round-3 rule).
- **Critters never touch slopes:** the census is unchanged and all five patrol flat
  ground; no new critter lands on a hill (the stomp classification and patrol flip
  assume flat floors). Plan-gate resolution 6: none this round — flat-shelf
  critters stay a future option.
- **Frame budgets (all ≤ 900):** hills ~250; chute ~350 (the compound check adds a
  slide run-up + ride); bounce_flower ~200;
  grab_vine ~350 (the 120-frame sway ride); hill_country ~700 (teleports + two poll
  windows); gauntlet ~760 unchanged; completion unchanged. Release valve: split the
  suite or trim a poll window — never weaken an assertion.
- **Perf:** one concave polygon per hill node (4–5 nodes), the dressing lookups are
  one `ground_top_at` per element per redraw (the existing redraw-per-frame ambient
  pattern), +2 clouds/+6 petals/+4 butterflies/+4 fireflies — inside the
  gl_compatibility headroom the smoke run and the 60 fps playtest check.
- **Web export:** no shaders, no new node types beyond StaticBody2D/AnimatableBody2D/
  Area2D and a Node2D profile helper — the gl_compatibility path is unaffected.
- **`gdformat`/`gdlint`:** consts before vars in every new script; re-read each file
  after formatting; `.uid` companions staged; `--import` before committing.
- **Determinism:** const profiles, absolute-phase sines, pure velocity math, and
  position-locked draw hashes — the house rule holds everywhere; every new suite
  runs 3× in its done-check.

## Plan gate (2026-12-28) — resolutions

The plan gate resolved this plan's six open questions: five approved the
recommendations as written; resolution 2 amends the plan (round-4 sequencing), and
every amendment it drives is applied in this file — the non-goals line, decision 2,
task 0's entry state, task 1's backlog note (removed — the pairing is in-round),
task 5's compound check + precondition, and the verification baselines.

1. **New-zone placement — the Wonder Gate moves east?** Zones 10–12 east of the
   gauntlet (6000…7620), Wonder Gate 5900 → 7540, the completion baselines moving
   with it (task 11 itemizes the churn). **Resolved: (a) approved as recommended**
   — east of the gauntlet; the gauntlet keeps every number and becomes the
   mid-late challenge zone; the chute run is the finale.
2. **Chute × crouch/slide sequencing.** **Resolved: (b) — an amendment replacing
   this plan's recommendation.** The user chose "land round 4 first": round 4
   (crouch & slide, `.opencode/plans/wonderland-crouch-slide/plan.md`) executes as
   its own round BEFORE round 5, and round 5's chutes build on the slide verb.
   The chute physics stays input-independent — zero-input boarding remains true;
   the slide only compounds entry speed, capped at `chute_max_speed` — and task 5
   pins the compound.
3. **Vine scope.** **Resolved: (a) approved** — the phase-locked swaying grab-vine:
   hang, ride the sway, release preserves momentum (decision 4, task 7).
4. **Records 9 → 12.** **Resolved: approved** — the growth lands one record per new
   zone (tasks 9–11); `level.gd` counts the total from the scene, the overlay reads
   it, and `test_completion`'s two hardcoded totals follow per task.
5. **Any flat pin that should actually move?** **Resolved: approved** — the
   additive stance stands: no existing pin moves (the five gates, the four puzzle
   grounds, the torch flight lines, every critter patrol, every walk-under and
   every checkpoint keep their exact numbers); the one MeadowMound is the only
   west-of-6000 addition.
6. **New critters/hazards in the new zones?** **Resolved: (a) approved** — none
   this round; the Brambling/bramble census stays as landed and the new finale
   stays chill.

## Verification plan (all commands from `games/wonderland/`; gates run after every
task that touches the listed area)

- **Round-entry gate (task 0):** `godot --headless --path . --import` clean; round 4
  landed first (plan-gate resolution 2) — its suites green at its plan's baselines
  (`test_crouch_slide` 20, `test_lumi_anim` 9, `test_player_movement` 5, per its
  merge-prep note) — then the full sweep at the merged tree: the Context table's
  24 suites plus `test_crouch_slide` (25 files), all green — PASSED at `70e1552`
  with `test_level_flow` read at its entry 44 and `test_lumi_anim` at its entry 12
  (the observed counts, amended into the task arithmetic), incl.
  `test_checkpoints` 8 ok and `test_torch_chain`
  3 ok (the `edf601d` repair).
- **Format/lint (every task touching `.gd`):** `PATH="$HOME/.local/bin:$PATH"
  gdformat <touched .gd files>` then `gdlint <touched .gd files>` → exit 0; re-read
  each file after formatting.
- **Import (every task adding scripts/scenes):** `godot --headless --path . --import`
  → exit 0; commit `.uid` files with their sources; `.godot/` stays ignored.
- **Tests (per task):** `godot --headless --path . --fixed-fps 60 --quit-after 900
  -s res://tests/<name>.gd > /tmp/out.txt 2>&1; echo $?` → exit 0 AND its PASS line
  AND zero `^(SCRIPT ERROR|ERROR):` (ObjectDB leak warnings are pre-existing noise).
  Per-task suites and expected ok counts are in each task's done-check. New suites
  run 3× (determinism). Final baselines at round end (30 files): player_movement 5,
  wonder 3, strength_puzzle 3, fireball 4, shoot 5, embers_puzzle 8, level_flow 59,
  completion_trigger 6, completion 13, crouch_slide 20 (round 4's, untouched this
  round), lumi_anim 13 (the round-entry 12 + the grab check), gates 20, traversal 5,
  twin_gates 6, lantern_door 7, hearts 8, checkpoints 8, brambling 6, brambles 4,
  moving_platform 3, crumbling 3, torch_chain 3, gauntlet 4 (with the rewritten (d)),
  hills 7, chute 7, bounce_flower 7, grab_vine 7, hill_country 8; level +
  collectibles bare PASS.
- **Smoke (every task):** `godot --headless --path . --fixed-fps 60 --quit-after 120
  > /tmp/smoke.txt 2>&1; echo $?` → 0 and zero `^(SCRIPT ERROR|ERROR):` (never pipe
  through grep — it inverts exit semantics).
- **Repo hygiene:** one commit per task, Conventional Commits scope `wonderland`;
  never push; never stage `review/`; the plan file is committed by the orchestrator
  before task 1 and amended in-task when build reality disproves a spec (the ±4 px
  tuning protocol: amend plan + design doc in the same commit, the round-2/3
  precedent); EPICS statuses flip in the completing commits.
- **Manual QA (user only, not a done-check):** a full start→Wonder Gate run for the
  hill/chute/flower/vine feel; the visual reads named in tasks 4 and 12.

## Risks

- **Plan-math vs build reality:** every slope, launch and sway window here is
  arithmetic, not a build. The release valve is the ±4 px protocol + 3× determinism
  runs; the vine catch (test_hill_country (f)) is the one poll-windowed hop most
  likely to need it.
- **The Wonder Gate move is the round's sharpest churn:** the completion corridor,
  the east-edge bounds and the gauntlet's on-the-ledge pin all move. The churn is
  itemized per task, every change is genuine behavior change (the finale moved), and
  no assertion is weakened — the old (d) asserted a completion that can no longer
  happen; its replacement asserts the exit the new geometry actually produces.
- **Slope physics surprises (snag/slide):** mitigated by the continuous
  smoothstep profile, the single-polygon build, the overlap rule, and `test_hills`
  (a)/(b) pinning the walk and the deliberate non-floor cliff. If a kink snags
  mid-round, the fix is the profile (never a collision exception).
- **Pinned-suite regression:** the MeadowMound and the east terrain touch nothing
  west of 6000 except the mound's verified-clear span; `test_gates` 20,
  `test_checkpoints` 8, `test_hearts` 8, `test_traversal` 5, `test_twin_gates` 6,
  `test_lantern_door` 7 re-run green after every placement task — a flake means the
  placement moves, never the test.
- **Player-seam discipline:** the chute branch and the grab block are input/floor
  gated and sit behind the dead/completed early-return; `test_player_movement`'s five
  pins re-run after tasks 5–7 — any drift means the seam leaked into the default
  path.
- **Determinism:** const profiles, absolute-phase sines, analytic derivatives, pure
  velocity math. The one hazard is `Time.get_ticks`-style drift — banned; every new
  suite runs 3×.
- **Perf:** concave polygons + the profile lookups + the density bumps stay inside
  the established `_draw` headroom; the smoke run and the 60 fps playtest are the
  checks.
- **Backward compatibility:** every existing scene, script and suite keeps its
  behavior unless a task names it; the painted-PNG path is untouched (contract rows
  only); the `edf601d` base is never reverted; the probe stays a plan-directory
  artifact.
