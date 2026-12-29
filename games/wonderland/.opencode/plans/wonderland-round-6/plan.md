# Wonderland — round 6: the dynamism pass (pits & gaps, leaf ledges, three critters, cracked walls, dew drops, the reactive world — ONE combined round with round 5's remainder)

## Goal

The user playtested and said: **"we need more elements — areas where the character can fall
down, flowers, other block elements; look at what most jump and run games support; it must
be much more dynamic."** Round 6 is the dynamism pass, executed as ONE combined round (user
decision) that absorbs round 5's not-yet-executed tasks (chute roads, bounce flowers,
grab-vines, the west mound, east zones 10–12 + the Wonder Gate relocation, ambient density,
the art addendum) and adds the eight new element families recorded in `EPICS.md` (commit
`289a9c3`): **pits & gaps** (the round-3 "no pits" decision reversed — a fall costs 1 heart
and respawns at the last lantern), **one-way leaf ledges**, the **hopper / flyer / spitter**
critter trio (both kill verbs everywhere), **Strength-cracked walls**, **dew-drop**
collectibles (the coin-analog), and the **reactive world** (grass parts, flowers nod, bushes
burst, butterflies flee, fireflies gather). Everything lands in a new east zone — **zone 13,
The Sunken Hollow (7620…8400)** — plus audited west placements, with the **Wonder Gate's
final move to (8340, 400)** carrying all the completion churn once.

## Non-goals

- **No clocks anywhere, no per-frame randomness** (the house rules). The hopper's cycle and
  the spitter's wind-up are touch/phase-triggered state cycles (the crumbling-platform
  pattern); the flyer rides absolute-phase sines (the moving-platform idiom); the chute is
  friction; every new `_draw` detail is position-locked (the `_hash` doctrine). Variation
  comes from position-locked hashes, never `randf()` in the simulation.
- **A mistake costs a moment, never the run.** Every new hazard (pit falls, critter contact,
  spore shots) costs 1 heart; 0 hearts is the existing death/respawn flow at the last
  lantern. The pits never kill instantly.
- **No west-of-6000 geometry changes except the audited set**: the round-5 `MeadowMound`
  (task 5), one `Hopper2` at (1830, 488), dew trails (Area2D pickups — collision-free), and
  the reactive/ambient script seams (presentation-only). Every pinned west number (the five
  gates, four puzzle grounds, torch flight lines, critter patrols, patch bands,
  walk-unders, checkpoint/hearts teleports, the gauntlet chain) keeps its exact value; the
  placement tasks' done-checks re-run every pinned corridor.
- **No pits west of 7620.** The gaps live only in zone 13's fresh ground — carving the west
  would gamble every pinned corridor; the design doc records the audit.
- **Round-5's zones 10–12 land AS SETTLED** (the round-5 plan's decision-5 numbers,
  verbatim) — round 6 does not re-work them for pits; the pits get their own zone.
- **No new input actions.** Drop-through is the existing `crouch` + `jump` chord; dew,
  ledges, critters and walls need no input. `project.godot` is untouched.
- **The user's in-flight work landed before round entry** (commit `61558ab` "further
  changes" — the plan-gate resolution "commit yours first"): `README.md`,
  `docs/art-asset-contract.md`, `project.godot`,
  `scenes/ui/completion_overlay.tscn`, `scripts/completion_overlay.gd`,
  `scripts/hud.gd`, `scripts/record_icon.gd`, `scripts/vinyl_record.gd`,
  `tests/test_collectibles.gd`, `tests/test_completion.gd`,
  `tests/test_level_flow.gd`, the deleted `assets/props/vinyl.png` + `.import`, the
  committed `probe_draw_headless.gd` and `.opencode/design/round-5-hills/` (and this
  plan file itself). The working tree is clean at round entry and every task commit
  stays pure. **`scripts/hud.gd` still gets no round-6 edit at all** — the dew pill is
  a new self-syncing sibling Control under the HUD node in `scenes/main.tscn`,
  auto-faded by hud.gd's existing fade-all-children-on-completion loop. The README's
  bullets stay user-owned this round. The suites this round GROWS
  (`test_level_flow`, `test_completion`, `test_collectibles`) are read live at each
  task start and their ok-counts stated as deltas against the Context table.
- **No PNGs land** (`visuals/` untouched, `assets/` unchanged by us); every new visual is
  code-drawn per `scripts/palette.gd`; the contract rows are doc-only (task 21). `review/`
  never staged; `.opencode/handoff.md` untouched.
- No new wonders (Frost/Breeze stay post-MVP); no Level 02, pause, save, or web work.

## Context (verified at HEAD `61558ab`, branch `add-wonderland`, working tree clean — the user's in-flight work landed as `61558ab` before round entry)

**The authoritative scope is `EPICS.md` at `289a9c3`** ("chore(wonderland): record round-6
findings in epics"): the Round-6 preamble in E1, the eight new `Round-6` E1 items (pits &
gaps, one-way leaf ledges, hopper, flyer, spitter plant, cracked walls, dew drops, reactive
world — each with its Scope/Acceptance wording, which this plan implements verbatim), the
amended E2 art-contract-addendum item (round 6 extends the same addendum), the amended E4
traversal-cues item (round 6's cues join it), and the Round-6 findings note in E7. The
still-todo Round-5 items (chutes, bounce flowers, grab-vines, west mound, zones 10–12 +
gate relocation, ambient density, art addendum, traversal cues) execute inside this plan —
**this plan supersedes the round-5 plan's remaining task list** (its tasks 5–13); the
round-5 plan's settled decisions and edge-case research are carried forward here.

**Verified baseline this session (re-run at HEAD `61558ab`, tree clean)**: full headless
sweep green — **26 test files, 204 ok-lines, zero `SCRIPT ERROR`/`ERROR:`**, run as
`cd /Users/dominic/repositories/hidden-champions && godot --headless --path games/wonderland
--fixed-fps 60 -s res://tests/test_<name>.gd`; PASS detection is the run printing
`"<NAME> PASS"` (NOT a line starting with `PASS`). Per-suite counts, re-derived from the
test sources (the arithmetic sums to exactly 204):

| suite | ok | suite | ok |
| --- | --- | --- | --- |
| test_player_movement | 5 | test_checkpoints | 8 |
| test_wonder | 3 | test_brambling | 6 |
| test_strength_puzzle | 3 | test_brambles | 4 |
| test_fireball | 4 | test_moving_platform | 3 |
| test_shoot | 5 | test_crumbling | 3 |
| test_embers_puzzle | 8 | test_torch_chain | 3 |
| test_level_flow | 44 | test_gauntlet | 4 |
| test_completion_trigger | 6 | test_traversal | 5 |
| test_completion | 13 | test_twin_gates | 6 |
| test_lumi_anim | 12 | test_lantern_door | 7 |
| test_gates | 20 | test_crouch_slide | 20 |
| test_hearts | 8 | test_hills | 4 |
| test_level | bare PASS | test_collectibles | bare PASS |

(`test_level_flow`'s 44 = 34 placement pins + 2 mover-origin pins + 5 critter spawn pins + 1
record-count pin + the 2 hills-band conditional checks, which run because the painted
`assets/backdrop/hills_far/near.png` exist; `test_lumi_anim`'s 12 = round 4's set + the
user's painted fall/push checks. The implementer re-runs the full sweep at HEAD when each
task starts — the counts are pinned at `61558ab` and re-verified after every task.)

**Landed since the round-5 plan was written** (its Context rode `edf601d`/`70e1552`):
round-5 tasks 1–4 executed — the EPICS round-5 items recorded, the design doc rewritten
for round 5, `scripts/terrain_profile.gd` + `scripts/hill_terrain.gd` landed
(`test_hills` 4 ok), and the painterly slope rendering landed (`de1546e`, the
`.opencode/design/round-5-hills/` cycle) — `scripts/terrain_visual.gd` and
`scripts/hill_terrain.gd` are therefore in their post-slope state and the pit work builds
on it. `project.godot` carries the round-4 `crouch` action; `player.tscn` carries the
`CrouchShape`. The user's painted Lumi set (per-file loader) is active — `test_lumi_anim`
runs 12 with sprite-mode assertions. **`61558ab` then landed the user's in-flight visual
work** (HUD pills, record icon, vinyl paint, the painted-slope design dir, this plan file)
— the tree is clean at round entry and the suite re-verified green at exactly the
Context-table counts.

**Load-bearing geometry (re-read from the live scene + design doc)**: flat ground top y=500
(`Ground` −100…3100, puzzle grounds 2100…2800 / 2700…3600, `EastGround` 3500…6000); KILL_Y
1200 (700 px below the top — a pit fall takes ~58 frames, the existing edge-fall behavior);
the player capsule spans origin ±16 (top 468 / feet 500 at rest; the crouch capsule top
480); the jump band: run 230, gravity 1500, jump −450 → apex 67.5, rising hops
fair-and-tense at rises 57–62 / gaps 74–78, flat gaps ≤ ~99; the bounce-flower band: launch
−650 → apex ≈ 141, sanctioned rises 75–120, **no flower within 300 px of a gate band**;
walk-under platforms hold 40 px gaps (8 px spare over the 32 px capsule — the 140×20 hop
platforms at y 450); the completion corridor today is the round-3 one (teleport (5770, 484),
gate at (5900, 400), band 5880–5920 overlapping Crumble9 — the gauntlet sprint completes ON
the ledge, pinned by `test_gauntlet` (d)); records_total 9, counted from the scene by
`scripts/level.gd`; `test_level_flow` pins `WonderGate` at (5900, 400).

**Pinned west corridors every placement is audited against** (all read this session):
`test_gates` settle starts at each gate face − 60 / − 12 (gates at 2550, 3150, 4500, 4940,
5570 — 20 ok, dynamic arcs from live node positions); `test_checkpoints` teleports/walks
at 990, 1050 (CP1, marker 1016), 1090, 1120 (fireball at Brambling1), 1900 (the Strength
flower pickup), 2790→2850 (CP2), the marker falls at (marker.x, 1300); `test_hearts`
operates at the spawn; `test_traversal` hops the Steps 3765+ / ferry 3928–4038 / Crumble1
4129–4269; `test_gauntlet` shoots from ~5000–5440 and rides 5615→5900; `test_hearts`
settle zones; the fireball corridors 2900–3150 and the Hollow's 5060–5570; the critter
patrols (1225 / 2660 / 3450 / 4350 / 5705 at y 488); the patch bands (1370–1430,
2960–3020, 5660–5750). **The free west stretches**: mid-zone-3 1445–1615 (the mound's span,
task 5) and 1770–1900 (between MeadowHop2's east edge and the StrengthFlower — Hopper2's
home, task 18: bounds 1800–1860 keep its hurt reach 26 px west of the checkpoints-test
teleport at 1900 and 30 px east of the hop platform).

**Systems seams round 6 reuses (all read this session)**: the absolute-phase sine
(`scripts/moving_platform.gd` — `origin + amplitude * sin(TAU * _time / period)`, public
`origin`; the flyer copies it); the touch-triggered state cycle
(`scripts/crumbling_platform.gd` — idle→shake→gone→regen on physics ticks from the touch
frame, the "platforming physics, not clocks" ruling; the spitter's wind-up→lob→settle and
the hopper's pause→wind-up→hop copy it); the geometric stomp classification
(`scripts/brambling.gd` — falling AND the capsule bottom above the centerline, the r-16
Hurt Area2D poll, `die()`'s squash/fade tween, `reset()` at spawn — the hopper, flyer and
spitter share the shape and join group `critter` so the fireball routing in
`scripts/fireball.gd` (`body.is_in_group("critter") → body.die()`, ball spent) works
UNCHANGED, and `level.gd`'s `_reset_critters()` revives them for free); the fireball
routing (a spore shot is an Area2D, not a torch — fireballs pass it; the cracked wall is a
plain StaticBody2D, not a critter — the ball is spent but the wall stands); the
KILL_Y fall flow (`scripts/level.gd` — `fall_out()` → `lose_heart()` → `_move_to_respawn()`
at the last lantern; pits need NO new flow); the wonder gate
(`GameState.active_wonder == &"strength"` — the cracked wall's only key; the
`_push_rigid_bodies` boulder seam for the "boulder-push momentum welcome" verb); the
deterministic dressing (`scripts/ambient_grass.gd` / `ambient_trees.gd` / `ambient_flora.gd`
/ `ambient_butterflies.gd` — position-locked `_hash`, phase-locked sway, `@export` bands);
the audio builder pattern (`scripts/audio.gd` — `_build_whoosh` / `_build_chime` /
`_build_thud`; **three new streams total this round**: `play_slide` via
`_build_whoosh(0.4, 0.35)`, `play_dew` via `_build_chime(880.0, 0.1, 0.35)`, `play_fall_wind`
via `_build_whoosh(0.35, 0.3)` — everything else reuses: hop landings `play_footstep`,
critter pops `play_critter_pop`, the spitter wind-up `play_creak`, the lob `play_fireball`,
the wall crumble `play_rumble`); `scripts/game_state.gd`'s signal/counter pattern (the dew
counter joins it); the HUD's fade-all-children-on-completion loop (`scripts/hud.gd`
`_on_level_completed` — a new sibling child fades for free, no hud.gd edit); the level's
records_total count and `_flower_snapshots` regrow (dew deliberately NOT snapshotted —
drops stay gone until restart); `scripts/painted_prop.gd` for every new prop's PNG branch
(the contract's `ResourceLoader.exists` idiom).

**Test patterns**: `extends SceneTree`, `_initialize → await _run()`, 2 settle frames,
`_check` + the suite's PASS line + `quit(0/1)`; teleports settle free of puzzle state;
synthetic scenes prove systems BEFORE the level consumes them (the moving-platform /
crumbling / brambling / hills precedent); moving nodes pin their `origin`, critters their
first-tick spawn band; every new suite runs 3× (determinism) and fits `--quit-after 900`.

## Settled design decisions (grounded; the plan gate's resolutions below are folded in where they apply)

1. **Pits are span-split terrain, not new bodies.** `scripts/hill_terrain.gd` gains
   `@export var gaps: Array[Vector2]` (local x pairs, node-anchored like `chute_spans`);
   `_build_body()` splits the profile span at the gaps and emits **one closed
   `ConcavePolygonShape2D` per sub-span** (each descending `base_depth` below its top) —
   the gap between sub-spans is open to KILL_Y, so a fall is the existing flow, 1 heart +
   lantern respawn. `scripts/terrain_profile.gd` gains `@export var gaps` (world-x pairs),
   `is_gap(x)` / static `is_gap_at(x)`, and clamps `ground_top_at` inside a gap to the
   west edge's top; the three dressing scripts skip elements whose base x falls inside a
   gap (one guard each). `scripts/terrain_visual.gd`'s slope mode builds **one ribbon per
   sub-span** — `top_samples()` becomes sub-span-aware (per-sub-span sample sets, e.g. a
   `top_spans()` seam returning each sub-span's sample run) and the `_draw_slope*`
   family loops one ribbon per sub-span, so paint ≡ collision (no ribbon painted across
   a gap mouth); the FOOT_EXTEND drape hangs over the gap lips deliberately (the
   grass-overhang idiom). The 90° end faces get the existing flank treatment saturated
   plus `EARTH_SHADOW` depth strata below the lips (the pit-wall depth shading; within
   the established terrain language — plan-gate Q7, resolved in-language). Every gap is
   audited against the pinned corridors; bridges (ledges/flowers) keep the level
   completable. **No gap west of 7760.**
2. **One-way leaf ledges**: `scripts/leaf_ledge.gd` + `scenes/platforms/leaf_ledge.tscn`
   (StaticBody2D, `one_way_collision` on the top-face shape, the grove platforms'
   painterly look with a drawn leaf-lip row — position-locked hashes).
   **Drop-through is Down+Jump while standing on one**: the player gains a `_on_leaf_ledge`
   flag (set after `move_and_slide()` when the floor collider is a leaf ledge — the chute
   seam's pattern) and a branch in the buffered-jump block: crouch held + jump pressed +
   on a leaf ledge → the ledge's `drop_through()` (shape disabled deferred, re-armed after
   a `drop_time := 0.25` physics-tick state cycle — the crumbling pattern, not a clock),
   the jump consumed (no delayed surprise, the round-4 precedent). On ordinary ground the
   round-4 behavior stands unchanged (Down+Jump = stand-and-jump); Down alone always
   ducks. Fireballs pass (nothing about the ledge is torch/critter).
3. **The critter trio shares the Brambling's contract, not its file**: each new critter
   joins group `critter`, implements `die()` (the squash/fade pop, `play_critter_pop`,
   shapes off) and `reset()` (revive at spawn for the death flow), and carries a Hurt
   Area2D poll with the geometric stomp read (falling + capsule bottom above the
   centerline → `die()` + `stomp_bounce()`, no heart lost) — contact damage otherwise
   (i-frames apply).
   - **Hopper** (`scripts/hopper.gd` + `scenes/critters/hopper.tscn`, CharacterBody2D):
     a pause→wind-up(squash)→hop state cycle on physics ticks from the spawn/reset frame
     (hop impulse toward the patrol direction, gravity lands it, `hop_half` bounds flip the
     direction — it can never hop into a pit); the landing thud reuses `play_footstep`.
   - **Flyer** (`scripts/flyer.gd` + `scenes/critters/flyer.tscn`, AnimatableBody2D): the
     absolute-phase sine path verbatim from `moving_platform.gd` (public `origin`,
     `amplitude`, `period`), positioned analytically every physics frame — stompable at
     its dips, fireball-killable anytime (an AnimatableBody2D is a physics body, so the
     fireball's `body_entered` sees it — an Area2D critter would be invisible to
     fireballs; this is why the flyer is not an Area2D).
   - **Spitter** (`scripts/spitter_plant.gd` + `scenes/hazards/spitter_plant.tscn`,
     StaticBody2D): stationary, proximity-gated — the wind-up(0.5 s squash)→lob→settle
     (0.8 s) cycle runs only while the player is inside its `trigger_band` (re-arming on
     the next tick if the player stays; the crumbling pattern — no countdown). The
     **spore shot** (`scripts/spore_shot.gd` + `scenes/hazards/spore_shot.tscn`, Area2D):
     a deterministic parabola (a fixed recipe read at the lob tick — velocity toward the
     player's x, vy −300, gravity 1500), 1-heart contact damage, despawns on solid
     contact; NOT torch-group, so fireballs pass shots (kill the source). The wind-up
     reuses `play_creak`, the lob `play_fireball`.
4. **Cracked walls are Strength's punch** (`scripts/cracked_wall.gd` +
   `scenes/props/cracked_wall.tscn`, StaticBody2D + a Touch Area2D, the crumbling
   pattern): blocks like a wall (no damage — it is not a hazard); shatters — shapes off,
   a deterministic dust-puff/petal-style shatter (position-locked hashes; the
   `dust_puff.gd` pattern's cosmetic rotation randomness is presentation-only, as
   shipped), `play_rumble` — on **player contact while Strength is active**, or on
   **boulder contact while Strength is active** (the pushed-boulder momentum welcome).
   The break costs no heart; a broken wall stays broken (death never restores it —
   "costs a moment, never progress"); the scene reload on restart restores it. Fireballs
   are spent against it but never crack it (Strength is the only key — the README's
   "punch through cracked walls").
5. **Dew drops are pure flourish** (`scripts/dew_drop.gd` +
   `scenes/collectibles/dew_drop.tscn`, Area2D r-8, group `dew`; +
   `scripts/dew_trail.gd`, a Node2D that lays out drops along a straight/arc run from
   exported params at `_ready` — one scene node per trail instead of dozens of pins):
   pickup → `GameState.collect_dew()` + `play_dew` (the world-sings flourish family) + a
   sparkle + `queue_free`. **Hearts are NOT restored; records stay the completion
   collectible; drops are gone until restart** (the death flow never regrows them — no
   snapshot; the counter survives death like records do). `game_state.gd` gains
   `dew_drops`, `signal dew_collected`, `collect_dew()`, cleared in `reset_run()`. The
   **HUD dew pill** is a new `scripts/dew_pill.gd` Control under the HUD node in
   `scenes/main.tscn` — self-syncing to `GameState.dew_collected`, in the status cluster
   under the hearts row, auto-faded by hud.gd's existing completion loop (hud.gd itself
   is never edited — the pill is self-syncing by design, and the user's `61558ab` HUD
   work stays untouched).
6. **Zone 13 — The Sunken Hollow (7620…8400), the round-6 dynamism zone.** All numbers
   audited against the pinned corridors (the only pins east of 6000 are this round's own):
   - `EastGround3` (hill_terrain) at **(7620, 500)**: local profile rows (0,0), (140,0),
     (210,0), (330,0), (460,0), (780,0); `gaps = [(140, 210), (330, 460)]` → world: flat
     7620–7760, **Gap A 7760–7830** (70 — flat-jumpable, the teaching pit), flat
     7830–7950, **Gap B 7950–8080** (130 — bridge-only), flat 8080–8400.
   - **Checkpoint10 (7645, 470)** (marker 7611, on zone 12's run-out — solid ground);
     **Hopper1 (7712, 488)**, `hop_half 22` → bounds 7690–7734, r-16 hurt reach
     7674–7750 (the shared shape's Hurt radius, matching `brambling.gd`) → **11 px
     east of Checkpoint10's trigger edge 7663, 10 px west of the Gap A lip 7760**;
     **Spitter1 (7890, 488)**, `trigger_band 110` → 7780–8000 (270 px west of
     the corridor).
   - **LeafLedge1 (8025, 461)**, 70×12 → top 455, span 7990–8060 — the Gap B bridge:
     west lip 7950 → ledge west edge 7990 (40 px gap, 45 rise — comfortable); ledge east
     edge 8060 → east lip 8080 (20 px, descending). **Flyer1**: origin (8015, 405),
     amplitude (55, 30), period 4.2 → lane x 7960–8070, y 375–435 — its dip grazes 12 px
     over a ledge-walker's head (the timing threat), stompable from the ledge at the
     dip. **Record13 (8035, 415)** — swept by the crossing hop (records 12 → 13).
   - **Checkpoint11 (8125, 470)** (marker 8091, 11 px east of the Gap B lip);
     **StoneShelf** (StaticBody2D 110×20) at **(8190, 450)** → x 8135–8245, top 440,
     bottom 460 (the 8 px walk-under precedent; a rise-60 jump-up — fair-and-tense);
     **CrackedWall1** (20×80) at **(8190, 400)** → x 8180–8200, y 360–440, mid-shelf —
     both approaches hit it, so the east pocket (8200–8245) is Strength-sealed; **dew
     hoard** in the pocket (3 drops at y 428, 3 at y 410); **StrengthFlower13 (8255,
     464)** — the nook's key, east of the shelf, its pickup circle's east edge 8267 stays
     3 px west of the corridor.
   - **The completion corridor** (task 17): `WonderGate` (5900, 400) → **(8340, 400)**,
     band 8320–8360, teleport (8280, 484), east-edge bound < 8390, KILL_Y edge x > 8400;
     the corridor flat 8270–8400 is hazard-, critter- and flower-free by construction
     (audited headless).
7. **The Wonder Gate moves ONCE, in task 17.** Round-5's task-11 churn (the corridor
   teleports, the gauntlet (d) rewrite, the completion/trigger/level_flow re-pins) rides
   this single move to (8340, 400), with the arithmetic updated from round 5's 7540
   numbers. Between tasks 6–16 the gate stays at (5900, 400) and every intermediate
   commit is green (zones 10–13 sit beyond the live gate — a build state tested by
   teleport, the synthetic-teleport precedent; noted honestly in each zone task).
   Round-5's "completion fires on the flat at x≈7530" pin is superseded in the design doc
   the way round 3 recorded the Perch's removal — the finale is now the Hollow's
   gap-and-ledge run-out at x≈8330.
8. **The reactive world is presentation-only and stateless-per-frame where possible**
   (`scripts/ambient_grass.gd` blades gain a bend-by-distance term — a pure function of
   the player's x; `scripts/ambient_flora.gd` bushes burst a petal puff on crossing — a
   touch-triggered re-arm, the petals on position-locked hash directions (NOT `randf`, so
   the suite pins them 3×); `scripts/ambient_butterflies.gd` butterflies gain a
   repulsion term and the Hollow's fireflies an attraction term toward lit checkpoint
   lanterns (both pure per-frame functions; the lit set is observable); the landing **nod**
   is a listener in `scripts/level.gd` on the player's `landed` signal that tweens the
   scale of every group-`flower` node within radius — group `flower` is added by
   `wonder_flower.gd` + `bounce_flower.gd` in their `_ready` (one line each).
   No gameplay state changes anywhere; the full suite staying green is part
   of the proof.
9. **Records 12 → 13 and the completion totals churn once per zone task** (9 → 10 → 11 →
   12 → 13), following the scene as the single source, exactly the round-5 plan's
   itemization; "all records findable in one run" stays true (Record13 is on the critical
   bridge; the cracked-wall pocket holds dew, not a record — plan-gate Q3, resolved
   (a)).
10. **The chute/bounce/vine/mound/zones-10–12/ambient/addendum tasks execute per the
    round-5 plan's settled decisions** (decision 2's chute physics and tunables,
    decision 3's bounce guard, decision 4's vine seams and Lumi `grab` state, decision
    5's exact zone profiles and placements, decision 7's audio, decision 8's finale
    re-frame — moved to 8340 here). Their edge-case research (the ghost-contact class,
    the bounce-vs-gates rule, chute discipline, the vine edge set, the frame budgets)
    carries forward verbatim and is not repeated below except where round 6 adds to it.

## Task breakdown (one commit each; systems proven synthetically before the level consumes them; every task stages new `.uid` files and flips its EPICS item per the schedule below)

### Task 0 — the assumed base (no commit of its own)
- **What:** the entry gate. HEAD `61558ab` on `add-wonderland`, working tree clean (the
  user's in-flight work landed as `61558ab` before round entry — the plan-gate
  resolution; nothing is ever reverted, and the suites this round grows are read live at
  each task start with their counts stated as deltas against the Context table). The
  round-5 plan's tasks 1–4 are already landed (EPICS round-5 items, the design-doc
  rewrite, terrain_profile + hill_terrain + `test_hills` 4 ok, the painterly slope
  rendering at `de1546e`); the round-5 plan's tasks 5–13 are superseded by this plan.
- **Gate:** `godot --headless --path games/wonderland --import` clean; the full sweep
  green at the Context table (26 files, 204 ok-lines, zero errors); the plan file is
  committed by the orchestrator before task 1 (the round's precedent).
- **Commit:** none.

### Task 1 — round-6 rewrite of docs/level-01-design.md (the design contract)
- **What:** the spec every build task implements.
- **Steps:** the round-6 intent paragraph (the playtest quote; the eight families; the
  ONE-combined-round decision); the **pits supersession** (round 3's "no pits" reversed
  by the user's 2026-12-29 decision — a fall costs 1 heart, respawns at the last
  lantern; no gap west of 7760, the audit recorded); the **finale supersession**
  (round-5's on-the-flat-7530 pin superseded — the gate moves to (8340, 400), the
  finale is the Hollow's run-out, recorded the way round 3 recorded the Perch's
  removal); the zone map gains row **13 — The Sunken Hollow (7620…8400)**; zone 12's
  purpose re-words (the big slide is the penultimate beat); the new-family specs (the
  span-split gaps + pit-wall paint, the leaf ledge + the Down+Jump chord, the
  hopper/flyer/spitter contracts, the cracked wall's Strength key + boulder verb, the
  dew drop + pill + "gone until restart", the reactive world's five behaviors); the
  placements table gains every zone-13 node with the exact numbers (decision 6),
  Hopper2 (1830, 488, bounds 1800–1860) and the dew-trail table (~10 trails with
  params); the jump band stays verbatim (57–62 / ≤ 99 + the flower band + the vine
  reach note); the completion criteria (corridor 8270–8400, teleport (8280, 484), band
  8320–8360, east bound < 8390, records x/13, the four-structural-gates argument
  unchanged); "How it's tested" grows the twelve new suites + the genuine rewrites;
  playtime ~16–22 / ~9–12.
- **Files:** `docs/level-01-design.md`
- **Commit:** `docs(wonderland): rewrite level 01 design for round 6`
- **Classification:** `gameplay` (doc-only).
- **Done-check:** the zone map has row 13; `grep -c "Sunken Hollow" docs/level-01-design.md`
  ≥ 2; `grep "8340" docs/level-01-design.md` hits; `grep -ci "pit" docs/level-01-design.md`
  ≥ 5; `grep "x/13" docs/level-01-design.md` hits; the jump band "57" still hits;
  `grep -c "test_pits\|test_one_way\|test_hopper\|test_flyer\|test_spitter\|
  test_cracked_wall\|test_dew_drops\|test_reactive_world" docs/level-01-design.md` ≥ 8;
  no code gates (the suite still runs green from HEAD).

### Task 2 — chute roads (round 5's remainder; the player seam)
- **What:** the ice-slide feel — pure friction physics, zero clocks; builds on round 4's
  slide verb (landed).
- **Steps:** per the round-5 plan's task 5 verbatim: `scripts/player.gd` tunables
  `chute_acceleration := 650.0` / `chute_max_speed := 430.0` / `chute_steer := 400.0`,
  the `_aboard_chute` flag set after `move_and_slide()` (floor collider is `terrain`-group
  AND `is_chute(x)`), the aboard branch (steering replaces the axis clamp, along-slope
  gain from `get_floor_normal()`, speed cap; jump/coyote/jump-cut untouched;
  dead/completed early-return first); `scripts/audio.gd`: `play_slide` +
  `_slide_player` via `_build_whoosh(0.4, 0.35)`, fired once on boarding. New
  `tests/test_chute.gd` (synthetic: flat strip + a hill_terrain chute face ~24°): (a)
  zero-input boarding accelerates monotonically (≥ 300 by the foot); (b) westward brake
  steer holds the upper face; (c) a mid-chute jump exits upward and lands past the foot;
  (d) the cap from a full run-up; (e) determinism 3×; (f) off-chute floors keep the
  pinned numbers (`_aboard_chute` false); (g) the round-4 compound — a momentum slide
  onto the face compounds, capped at `chute_max_speed`.
- **Files:** `scripts/player.gd`, `scripts/audio.gd`, `tests/test_chute.gd` (new)
- **Commit:** `feat(wonderland): add slide-down chute roads`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_chute` NEW — 7 ok (`CHUTE PASS`);
  `test_player_movement` stays 5.
- **Done-check:** `test_chute` exits 0 printing `CHUTE PASS` with 7 ok (3×); the sweep
  green (27 files); `test_player_movement` 5; EPICS flips: E1 chute → done, E4
  traversal cues → review (`play_slide` exists).

### Task 3 — springy bounce flowers (round 5's remainder)
- **What:** the sanctioned launcher — per the round-5 plan's task 6 verbatim:
  `scripts/bounce_flower.gd` (Area2D r-12 pad, no solid collision, the geometric landing
  guard — `velocity.y > 0` AND capsule bottom above the bloom center; `launch_impulse
  := -650.0`; the cap squash + `play_boing` + regrow; the golden pad-bloom draw; group
  `flower` added here per decision 8) + `scenes/props/bounce_flower.tscn` (duplicated
  CircleShape2D per instance — the bramble_patch rule); `scripts/player.gd`:
  `bounce(impulse)` (guards dead/completed; `velocity.y` + `_punch_squash(0.3)`). New
  `tests/test_bounce_flower.gd` (synthetic: flat strip + flower + a too-high plateau):
  (a) the falling landing bounces (≈ −650 within a frame, apex ≥ 130); (b) a flat
  walk-past never fires; (c) the bounce carries onto the plateau (rise 80); (d) re-landing
  bounces again; (e) determinism 3×; (f) a fireball passes the flower; (g) in the LEVEL
  scene every bounce flower sits ≥ 300 px from every gate band (live node positions —
  vacuous until the zone tasks place flowers, real thereafter).
- **Files:** `scripts/bounce_flower.gd` (new), `scenes/props/bounce_flower.tscn` (new),
  `scripts/player.gd`, `tests/test_bounce_flower.gd` (new)
- **Commit:** `feat(wonderland): add springy bounce flowers`
- **Classification:** `gameplay` (the visual rides the established flower language —
  visual-trivial note).
- **test_baseline_change (genuine):** `test_bounce_flower` NEW — 7 ok (`BOUNCE FLOWER
  PASS`); `test_player_movement` stays 5.
- **Done-check:** 7 ok (3×); sweep green; EPICS: E1 bounce flowers → done.

### Task 4 — swaying grab-vines (round 5's remainder)
- **What:** per the round-5 plan's task 7 verbatim: `scripts/grab_vine.gd` +
  `scenes/props/grab_vine.tscn` (the bowed strand on an absolute-phase sine, the
  `GrabHandle` AnimatableBody2D at the analytic tip, an r-16 grab Area2D, public
  `handle_velocity()`; `sway := 36.0`, `period := 4.5`, `strand_length := 60.0`);
  `scripts/player.gd`: `is_grabbing`, `grab(handle)` / `_release_grab()`, the grab-follow
  block behind the dead/completed early-return, the buffered-jump momentum release,
  damage/death/completion clearing the grab; `scripts/lumi_visual.gd`: the `grab` state
  at the head of the priority chain, `FRAME_PATHS`/`FRAME_REMAP` remap `grab → jump.png`
  (the honest-remap precedent; the per-file loader keeps the sprite path active);
  `tests/test_lumi_anim.gd`: +1 check (the grab state while hanging). New
  `tests/test_grab_vine.gd` (synthetic): (a) the airborne touch grabs; (b) the sway ride
  (± 2 px over 120 frames); (c) the release preserves sway momentum + the jump; (d) the
  release lands east; (e) a hit while grabbed releases (no dangling ghost); (f)
  determinism 3×; (g) the dead/completed player never grabs.
- **Files:** `scripts/grab_vine.gd` (new), `scenes/props/grab_vine.tscn` (new),
  `scripts/player.gd`, `scripts/lumi_visual.gd`, `tests/test_grab_vine.gd` (new),
  `tests/test_lumi_anim.gd`
- **Commit:** `feat(wonderland): add swaying grab vines`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_grab_vine` NEW — 7 ok (`GRAB VINE PASS`);
  `test_lumi_anim` 12 → 13.
- **Done-check:** `test_grab_vine` 7 ok (3×); `test_lumi_anim` 13; sweep green; EPICS:
  E1 vines → done, E3's lumi-anim acceptance line amended to 13 (status stays review).

### Task 5 — the west MeadowMound (round 5's remainder)
- **What:** per the round-5 plan's task 8 verbatim: `MeadowMound` (hill_terrain, profile
  1445:500 → 1530:476 → 1615:500, additive over the flat `Ground` rect) + the
  `TerrainProfile` node with the level's west control rows (the east rows grow per zone
  task). `tests/test_hills.gd` gains the level-scene section: (e) the 1400→1620 walk
  (on-floor throughout, crest 460 ± 3, back to 484, x monotonic); (f) Record5 collected
  over the rise; (g) the table pinned (`ground_top_at(1530) == 476`, `at(1650) ==
  500`). `tests/test_level_flow.gd`: +1 placement pin (MeadowMound) — **append in
  place, riding the live state; the count is its live-at-task-start value +1**
  (the Context table's 44 + 1 = 45 if unchanged).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hills.gd`,
  `tests/test_level_flow.gd`
- **Commit:** `feat(wonderland): raise the west meadow mound`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hills` 4 → 7; `test_level_flow` +1 pin.
  No other baseline moves — that is the clearance audit's point (`test_gates` 20,
  `test_checkpoints` 8, `test_hearts` 8, `test_traversal` 5 re-run green in the
  done-check).
- **Done-check:** `test_hills` 7 ok; `test_level_flow` at its live count + 1; the four
  corridor suites unchanged and green; sweep green; EPICS: E1 mound → done.

### Task 6 — zone 10 build: the Rolling Meadow (round 5's remainder)
- **What:** per the round-5 plan's task 9 verbatim: `EastGround2` (hill_terrain,
  5900–7620, the decision-5 profile, `chute_spans [(6180, 6320)]`), `MeadowPlateau`
  (6450–6590, top 425, cliff flanks), `BounceFlower1` (6395, 492), `Record10` (6520,
  385), `Checkpoint7` (6000, 470); `TerrainProfile` gains the zone-10 rows. New
  `tests/test_hill_country.gd`: (a) the gauntlet-exit walk over the first berm (crest
  456 ± 3); (b) the teaching chute (zero-input, ≥ 300 by the valley); (c)
  BounceFlower1 → MeadowPlateau (rise 81, jump-impossible, flower-sanctioned); (d)
  Record10 collected. `tests/test_level_flow.gd`: +5 pins (live count + 5);
  the record count 9 → 10. `tests/test_completion.gd`: the two totals → 2/10 and 10
  (update in place, live count otherwise).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hill_country.gd` (new),
  `tests/test_level_flow.gd`, `tests/test_completion.gd`
- **Commit:** `feat(wonderland): build the rolling meadow zone`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hill_country` NEW — 4 ok (`HILL COUNTRY
  PASS`); `test_level_flow` +5; `test_completion` totals in place.
- **Done-check:** `test_hill_country` 4 ok (3×); `test_level_flow` live+5;
  `test_completion` green reading "Records: 2/10"; `test_gauntlet` still 4 (the gate has
  not moved); sweep green; EPICS: the zones item flips todo → in-progress.

### Task 7 — zone 11 build: the Canopy Climb (round 5's remainder)
- **What:** per the round-5 plan's task 10 verbatim: `CanopyPlateau1` (6760–6880, top
  420), `CanopyPlateau2` (6970–7080, top 430), `BounceFlower2` (6720, 492), `Vine1`
  (anchor (6935, 280)), `Record11` (7020, 392), `Checkpoint8` (6650, 470); the
  ground lane continues under (no pits — the zone-10/11/12 profiles stay as settled).
  `test_hill_country.gd` appends: (e) BounceFlower2 → plateau 1; (f) the Vine1 catch +
  120-frame sway ride (± 2 px) + the momentum release onto plateau 2; (g) Record11.
  `test_level_flow.gd`: +6 (live+6); the record count → 11. `test_completion.gd`:
  totals → 2/11 and 11.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hill_country.gd`,
  `tests/test_level_flow.gd`, `tests/test_completion.gd`
- **Commit:** `feat(wonderland): build the canopy climb zone`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hill_country` 4 → 7; `test_level_flow` +6;
  totals in place.
- **Done-check:** `test_hill_country` 7 ok (3× — the vine catch is poll-windowed; the
  ±4 px protocol is the release valve, never a weakened assertion); sweep green.

### Task 8 — zone 12 build: the Long Chute (round 5's remainder, the gate move deferred)
- **What:** the round-5 plan's task 11 **minus the Wonder Gate move and every completion
  rewrite** (deferred to task 17 — the single-move decision 7): `ChuteRidge`
  (7180–7470: west face to crest 430, boarding shelf, chute east face 7310–7470,
  `chute_spans [(7310, 7470)]`), `Checkpoint9` (7110, 470), `Record12` (7445, 460);
  the `TerrainProfile` zone-12 rows. `test_hill_country.gd` appends (h): the west-face
  walk (crest 414 ± 3), the zero-input ride (≥ 400 on the lower face), Record12 swept
  mid-ride, the run-out sprint east on the flat (no completion check — the gate still
  sits at 5900; the intermediate state is a build state, green by teleport) — the four
  behaviors form ONE combined `_check` (+1 ok, the suite's convention — the count
  arithmetic stays honest).
  `test_level_flow.gd`: +3 (live+3); the record count → 12. `test_completion.gd`:
  totals → 2/12 and 12.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_hill_country.gd`,
  `tests/test_level_flow.gd`, `tests/test_completion.gd`
- **Commit:** `feat(wonderland): build the long chute zone`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_hill_country` 7 → 8; `test_level_flow` +3;
  totals in place. `test_gauntlet` 4 UNCHANGED here (the (d) rewrite lands with the
  gate move, task 17).
- **Done-check:** `test_hill_country` 8 ok (3×); `test_level_flow` live+3;
  `test_completion` reading "Records: 2/12"; `test_gauntlet` 4 as-is; sweep green.

### Task 9 — pits & gaps (the system, proven synthetically)
- **What:** the span-split terrain — decision 1.
- **Steps:** `scripts/hill_terrain.gd`: `@export var gaps: Array[Vector2]`; `_build_body()`
  splits at the gaps into one closed polygon per sub-span; `func is_gap(world_x)`.
  `scripts/terrain_profile.gd`: `@export var gaps`, `is_gap(x)`, static `is_gap_at(x)`,
  `ground_top_at` clamps inside gaps to the west edge top. The dressing scripts
  (`ambient_grass.gd`, `ambient_trees.gd`, `ambient_flora.gd`) each gain the one-line
  skip guard. `scripts/terrain_visual.gd`: `top_samples()` becomes sub-span-aware
  (e.g. a `top_spans()` seam returning each sub-span's sample run), the `_draw_slope*`
  family builds one ribbon per sub-span — paint ≡ collision, no ribbon across a gap
  mouth — and the FOOT_EXTEND drape hangs over the gap lips deliberately (the
  grass-overhang idiom); the 90° end faces get the saturated flank treatment +
  `EARTH_SHADOW` depth strata below the lips (within the established language —
  plan-gate Q7, resolved in-language).
  `scripts/player.gd` + `scripts/audio.gd`: `play_fall_wind` (via `_build_whoosh(0.35,
  0.3)`) fired in `fall_out()` — the fall is now a designed event (silent headless; no
  audio pins anywhere). New `tests/test_pits.gd` (synthetic: two flat strips with a
  hill_terrain gap between them): (a) the walk-off — walking east off the west span's
  end falls (`is_on_floor` false within a few frames, y grows past the lip); (b) the
  span-split geometry — standing on both lips and walking west→east across each lip x
  in BOTH directions (no seam snag — one combined `_check`), `is_gap` true inside /
  false outside, the profile's rows answer across the gap; (c) the dressing seam —
  `TerrainProfile.is_gap_at` true inside, the fallback flat outside; (d) the failed
  jump — a too-short eastward jump that clips the west lip falls clean into the gap
  (nothing in the gap mouth can catch the player — the sub-span polygons' only
  horizontal segment is the buried base); (e) determinism
  3× (the same walk-off twice, frame-exact).
- **Files:** `scripts/hill_terrain.gd`, `scripts/terrain_profile.gd`,
  `scripts/terrain_visual.gd`, `scripts/ambient_grass.gd`, `scripts/ambient_trees.gd`,
  `scripts/ambient_flora.gd`, `scripts/player.gd`, `scripts/audio.gd`,
  `tests/test_pits.gd` (new)
- **Commit:** `feat(wonderland): carve pits into the rolling terrain`
- **Classification:** `gameplay` (the pit-wall paint is visual-trivial within the
  established terrain language — plan-gate Q7 resolved in-language).
- **test_baseline_change (genuine):** `test_pits` NEW — 5 ok (`PITS PASS`);
  `test_hills` stays 7 (its synthetic hills carry no gaps); `test_player_movement`
  stays 5 (the fall cue is audio-only).
- **Done-check:** `test_pits` 5 ok (3×); `test_hills` 7; sweep green; EPICS: E1 pits →
  in-progress.

### Task 10 — one-way leaf ledges (the system, proven synthetically)
- **What:** decision 2 — the jump-through/drop-through chord.
- **Steps:** `scripts/leaf_ledge.gd` + `scenes/platforms/leaf_ledge.tscn` (StaticBody2D,
  the one-way top shape, `size` export, the leaf-lip draw — position-locked hashes,
  `drop_time := 0.25`); `scripts/player.gd`: the `_on_leaf_ledge` floor-collider flag +
  the Down+Jump drop branch in the buffered-jump block (the jump consumed; on ordinary
  ground the round-4 stand-and-jump stands). New `tests/test_one_way.gd` (synthetic:
  flat strip + a ledge + a low ceiling variant): (a) a jump from below passes through
  and lands on top; (b) standing on top holds; (c) Down+Jump drops through (the player
  passes the ledge's y within the window, the jump consumed — no delayed surprise); (d)
  a horizontal walk-in passes through the ledge's side; (e) Down alone on the ledge
  ducks (no drop); (f) Down+Jump on ordinary ground still stands-and-jumps (the
  round-4 pin); (g) the drop-through re-arm — a jump pressed immediately after dropping
  must NOT re-solidify the shape while the capsule still overlaps it (the 0.25 s cycle
  vs a 12-px ledge clears in ~2 frames; the pin catches a re-arm regression);
  (h) determinism 3×.
- **Files:** `scripts/leaf_ledge.gd` (new), `scenes/platforms/leaf_ledge.tscn` (new),
  `scripts/player.gd`, `tests/test_one_way.gd` (new)
- **Commit:** `feat(wonderland): add jump-through leaf ledges`
- **Classification:** `gameplay` (the leaf-lip visual rides the platform language).
- **test_baseline_change (genuine):** `test_one_way` NEW — 8 ok (`ONE WAY PASS`);
  `test_player_movement` stays 5; `test_crouch_slide` stays 20 (its checks run on
  ordinary ground — the (f) pin).
- **Done-check:** `test_one_way` 8 ok (3×); `test_crouch_slide` 20; sweep green; EPICS:
  E1 ledges → in-progress.

### Task 11 — the hopper critter (the system, proven synthetically)
- **What:** decision 3's ground critter.
- **Steps:** `scripts/hopper.gd` + `scenes/critters/hopper.tscn` (CharacterBody2D, group
  `critter`; the pause→wind-up→hop state cycle on physics ticks from the spawn/reset
  frame — hop impulse toward the patrol direction, gravity landing, `hop_half` bounds
  flip it; the readable wind-up squash; `die()`/`reset()` in the Brambling's shape; the
  Hurt Area2D poll with the geometric stomp read; the landing thud reuses
  `play_footstep`). New `tests/test_hopper.gd` (synthetic: flat strip + a pit edge to
  one side): (a) the hop cycle's determinism (the same 3-hop window twice, frame-exact);
  (b) the wind-up squash precedes each hop; (c) the stomp kill + bounce (no heart
  lost); (d) the fireball kill (the ball spent); (e) contact damage (1 heart, knockback,
  i-frames); (f) `reset()` revives at spawn; (g) the bounds hold — it never hops past
  `hop_half` (no pit suicide).
- **Files:** `scripts/hopper.gd` (new), `scenes/critters/hopper.tscn` (new),
  `tests/test_hopper.gd` (new)
- **Commit:** `feat(wonderland): add the hopper critter`
- **Classification:** `gameplay` (the code-drawn hopper rides the Brambling's painterly
  critter language).
- **test_baseline_change (genuine):** `test_hopper` NEW — 7 ok (`HOPPER PASS`);
  `test_brambling` stays 6 (no shared code touched — the contract is shared, not the
  file).
- **Done-check:** `test_hopper` 7 ok (3×); `test_brambling` 6; sweep green; EPICS: E1
  hopper → in-progress (its "no pinned corridor broken" acceptance closes at the
  placement audits, tasks 16/18).

### Task 12 — the flyer critter (the system, proven synthetically)
- **What:** decision 3's lane threat.
- **Steps:** `scripts/flyer.gd` + `scenes/critters/flyer.tscn` (AnimatableBody2D, group
  `critter`; the absolute-phase sine path — public `origin`/`amplitude`/`period`,
  positioned analytically every physics frame, the moving-platform idiom; the Hurt
  poll + the geometric stomp read; `die()`/`reset()`). New `tests/test_flyer.gd`
  (synthetic: a platform + a flyer lane whose dip crosses the stomp reach): (a) the
  path's determinism (position = the closed form at t, frame-exact 3×); (b) the stomp
  kill at the dip + bounce; (c) the fireball kill (the ball spent — the
  physics-body routing is the point); (d) contact damage mid-flight; (e) `reset()` at
  spawn; (f) determinism.
- **Files:** `scripts/flyer.gd` (new), `scenes/critters/flyer.tscn` (new),
  `tests/test_flyer.gd` (new)
- **Commit:** `feat(wonderland): add the flyer critter`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_flyer` NEW — 6 ok (`FLYER PASS`).
- **Done-check:** `test_flyer` 6 ok (3×); sweep green; EPICS: E1 flyer → in-progress.

### Task 13 — the spitter plant (the system, proven synthetically)
- **What:** decision 3's stationary threat.
- **Steps:** `scripts/spitter_plant.gd` + `scenes/hazards/spitter_plant.tscn`
  (StaticBody2D, group `critter`; `trigger_band := 110.0`; the proximity-gated
  wind-up(0.5)→lob→settle(0.8) state cycle on physics ticks from the trigger frame —
  the crumbling pattern, no countdown; `die()`/`reset()`; the Hurt poll + the geometric
  stomp read; the wind-up reuses `play_creak`, the lob `play_fireball`) +
  `scripts/spore_shot.gd` + `scenes/hazards/spore_shot.tscn` (Area2D; the deterministic
  parabola read at the lob tick; 1-heart contact; despawn on solid contact or the
  player hit; NOT torch-group — fireballs pass shots). New `tests/test_spitter.gd`
  (synthetic: flat strip + the plant): (a) the trigger-band gate (no cycle with the
  player outside the band); (b) the wind-up telegraph (the squash before the lob);
  (c) the lob arc (the shot's position matches the closed form, 3×); (d) shot contact
  damage (1 heart); (e) the shot despawns on ground contact; (f) the stomp kill; (g)
  the fireball kill; (h) a dead plant never fires.
- **Files:** `scripts/spitter_plant.gd` (new), `scenes/hazards/spitter_plant.tscn`
  (new), `scripts/spore_shot.gd` (new), `scenes/hazards/spore_shot.tscn` (new),
  `tests/test_spitter.gd` (new)
- **Commit:** `feat(wonderland): add the spitter plant`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_spitter` NEW — 8 ok (`SPITTER PASS`).
- **Done-check:** `test_spitter` 8 ok (3×) inside `--quit-after 900` (share the cycle
  windows — the release valve: trim a poll window or split the suite, never weaken an
  assertion); sweep green; EPICS: E1 spitter → in-progress.

### Task 14 — Strength-cracked walls (the system, proven synthetically)
- **What:** decision 4 — the README's unbuilt Strength promise.
- **Steps:** `scripts/cracked_wall.gd` + `scenes/props/cracked_wall.tscn` (StaticBody2D
  + a Touch Area2D — the crumbling pattern; the painterly crack pattern on
  position-locked hashes; shatters on player OR boulder contact while
  `GameState.active_wonder == &"strength"`: shapes off, the deterministic shatter
  particles, `play_rumble`, stays gone; no `reset()` — death never restores it, the
  restart's scene reload does). New `tests/test_cracked_wall.gd` (synthetic: flat
  strip + the wall + a boulder): (a) blocks without Strength (no passage, no damage);
  (b) breaks with Strength on player contact (passage open); (c) the break costs no
  heart; (d) a Strength-pushed boulder shatters it; (e) a fireball is spent but never
  cracks it; (f) the break is idempotent; (g) determinism 3×.
- **Files:** `scripts/cracked_wall.gd` (new), `scenes/props/cracked_wall.tscn` (new),
  `tests/test_cracked_wall.gd` (new)
- **Commit:** `feat(wonderland): add strength-cracked walls`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_cracked_wall` NEW — 7 ok (`CRACKED WALL
  PASS`); `test_strength_puzzle` stays 3 (no shared code).
- **Done-check:** `test_cracked_wall` 7 ok (3×); `test_strength_puzzle` 3; sweep green;
  EPICS: E1 cracked walls → in-progress.

### Task 15 — dew drops + the dew pill (the system, proven synthetically)
- **What:** decision 5 — the coin-analog.
- **Steps:** `scripts/dew_drop.gd` + `scenes/collectibles/dew_drop.tscn` (Area2D r-8,
  group `dew`; the phase-locked bob; pickup → `GameState.collect_dew()` + `play_dew`
  (`_build_chime(880.0, 0.1, 0.35)`, the world-sings flourish family) + a sparkle +
  `queue_free`); `scripts/dew_trail.gd` (the deterministic trail/arc layout helper);
  `scripts/game_state.gd`: `dew_drops`, `signal dew_collected`, `collect_drew()`-free —
  `collect_dew()` (typo-guard: name it exactly `collect_dew`), cleared in
  `reset_run()`; `scripts/dew_pill.gd` (the self-syncing HUD pill — a small rounded
  capsule in the status cluster under the hearts row; **hud.gd untouched**) + the
  `HUD/DewPill` node in `scenes/main.tscn`. New `tests/test_dew_drops.gd` (synthetic:
  a trail + the main scene's HUD): (a) the pickup (walk-through: `dew_drops == 1`,
  the drop freed); (b) the trail sweep (5 drops → 5); (c) the pill follows (its count
  var / label text); (d) hearts NOT restored (the EPICS pin — hearts unchanged across
  pickups); (e) `reset_run()` → 0; (f) death keeps the tally and never regrows picked
  drops (kill + revive: the counter stands, the drops stay gone); (g) determinism 3×.
- **Files:** `scripts/dew_drop.gd` (new), `scenes/collectibles/dew_drop.tscn` (new),
  `scripts/dew_trail.gd` (new), `scripts/game_state.gd`, `scripts/dew_pill.gd` (new),
  `scenes/main.tscn`, `scripts/audio.gd`, `tests/test_dew_drops.gd` (new)
- **Commit:** `feat(wonderland): add dew drops and the dew pill`
- **Classification:** `gameplay` (the pill rides the HUD's established capsule family).
- **test_baseline_change (genuine):** `test_dew_drops` NEW — 7 ok (`DEW DROPS PASS`);
  `test_hearts` stays 8; `test_collectibles` untouched by this task (its `61558ab`
  state rides along; the record checks never see dew).
- **Done-check:** `test_dew_drops` 7 ok (3×); `test_hearts` 8; sweep green; EPICS: E1
  dew → in-progress; **E4 traversal cues → done** (the last new stream, `play_dew`,
  exists — the hopper/flyer/spitter/wall/pit cues are all reuses per decision 7's
  inventory).

### Task 16 — zone 13 build: the Sunken Hollow (the placements)
- **What:** decision 6's layout, placed — every round-6 system's level debut, audited
  against every pinned corridor.
- **Steps:** in `scenes/levels/level_01.tscn`: `EastGround3` (position (7620, 500), the
  decision-6 profile rows + `gaps = [(140, 210), (330, 460)]`); the `TerrainProfile`
  table gains the zone-13 world rows + `gaps = [(7760, 7830), (7950, 8080)]`;
  `Checkpoint10` (7645, 470); `Hopper1` (7712, 488, hop_half 22); `Spitter1` (7890,
  488, trigger_band 110); `LeafLedge1` (8025, 461, 70×12); `Flyer1` (origin (8015,
  405), amplitude (55, 30), period 4.2); `Record13` (8035, 415); `Checkpoint11`
  (8125, 470); `StoneShelf` (110×20 at (8190, 450)); `CrackedWall1` (20×80 at (8190,
  400)); the pocket's dew hoard (a DewTrail node, 6 drops); `StrengthFlower13` (8255,
  464); the zone-13 dew trails (Gap A's parabola arc + the ledge run). **The Wonder
  Gate stays at (5900, 400) this commit.** `tests/test_pits.gd` gains its level
  section: (f) the Gap A fall = 1 heart + the Checkpoint10 marker respawn (touch
  Checkpoint10, fall into the gap: hearts 2, position ≈ (7611, 484)); (g) the 0-hearts
  pit death — touch the checkpoint, spend down to 1 heart (bramble teleports), fall
  into Gap A: the existing death cinematic fires (fade → hearts restored → respawn at
  the lantern) — the same code path as the edge-fall death, never yet pinned east of
  the gauntlet; (h) the Gap B
  bridge crossing (jump west-lip → ledge (on floor, 455 ± 3) → east lip, no fall);
  (i) the gap audit — every `TerrainProfile` gap's west edge ≥ 7760 (no gap in any
  pinned corridor, none in the completion corridor 8270–8400). `test_hill_country.gd`
  appends: (i) the Gap A walk-off falls; (j) the spitter's band in-level (the cycle
  runs at 7820, never at 8150); (k) the flyer lane's determinism in-level (the origin
  pin + a 120-frame path trace); (l) the corridor audit — every hazard/critter/flower
  east edge < 8270 (StrengthFlower13's 8267 passes by 3 px), the shelf/wall pocket
  sealed without Strength (a Strength-less jump onto the shelf's east half cannot
  pass the wall). `test_level_flow.gd`: +11 pins (EastGround3, LeafLedge1, Flyer1's
  origin, Record13, Checkpoint10/11, Hopper1's first-tick spawn band, Spitter1,
  StoneShelf, CrackedWall1, StrengthFlower13) — live count + 11; the
  record count → 13. `test_completion.gd`: totals → 2/13 and 13
  (update in place).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_pits.gd`,
  `tests/test_hill_country.gd`, `tests/test_level_flow.gd`, `tests/test_completion.gd`
- **Commit:** `feat(wonderland): build the sunken hollow zone`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_pits` 5 → 9; `test_hill_country` 8 → 12;
  `test_level_flow` +11; totals in place.
- **Done-check:** `test_pits` 9 ok (3×); `test_hill_country` 12 ok (3×);
  `test_level_flow` live+11; `test_completion` reading "Records: 2/13"; **every pinned
  corridor suite re-runs green** (`test_gates` 20, `test_checkpoints` 8, `test_hearts`
  8, `test_traversal` 5, `test_gauntlet` 4, `test_torch_chain` 3, `test_lantern_door`
  7 — the gaps are all east of 7760, nothing west moved); sweep green; EPICS flips:
  E1 pits/ledges/hopper/flyer/spitter/cracked walls → done (systems + placements +
  audits complete); the zones item's acceptance line amends to the final
  `test_hill_country` count (it flips done at task 17).

### Task 17 — the Wonder Gate move + the completion rewires
- **What:** decision 7 — the single move, carrying all the churn once.
- **Steps:** `WonderGate` (5900, 400) → **(8340, 400)**. `tests/test_gauntlet.gd` (d)
  genuinely rewrites: the sprint EXITS the gauntlet east onto the flat shelf (x >
  5900, lands on EastGround2's flat, `not gs.is_completed`) — round-3's on-the-ledge
  pin is superseded (the design doc, task 1, records it). `tests/test_completion.gd`:
  the corridor teleports (5770, 484) → (8280, 484) ×2 (update in place).
  `tests/test_completion_trigger.gd`: (b) teleport → (8280, 484); (d) east-edge bound
  5990 → 8390. `tests/test_level_flow.gd`: the `WonderGate` pin updates in place →
  (8340, 400) (no count change). `test_hill_country.gd` appends (m): from (8280, 484)
  the run-out sprint crosses the band — `GameState.is_completed` at x ≈ 8330 (the
  round-6 finale).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_gauntlet.gd`,
  `tests/test_completion.gd`, `tests/test_completion_trigger.gd`,
  `tests/test_level_flow.gd`, `tests/test_hill_country.gd`
- **Commit:** `feat(wonderland): move the wonder gate to the sunken hollow`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_gauntlet` 4 ok unchanged in count, (d)
  genuinely rewritten (the old (d) asserted a completion that can no longer happen —
  no assertion weakened); `test_completion` 13 ok / `test_completion_trigger` 6 ok
  with the corridor numbers in place; `test_hill_country` 12 → 13.
- **Done-check:** `test_gauntlet` 4 with the new (d); `test_completion` /
  `test_completion_trigger` green at the new bounds; `test_hill_country` 13 ok (3×);
  `test_level_flow`'s WonderGate pin reads (8340, 400); sweep green; EPICS: E1's
  zones-10–13 item → done (its acceptance line reads the final counts).

### Task 18 — the west dynamism placements (dew trails + Hopper2)
- **What:** the west run comes alive — the audited set.
- **Steps:** in `scenes/levels/level_01.tscn`: `Hopper2` (1830, 488, hop_half 30 →
  bounds 1800–1860 — 26 px clear of the checkpoints-test teleport at 1900 at its hurt
  reach, 30 px clear of MeadowHop2's east edge); the west dew trails per the design
  doc's table (~10 `DewTrail` nodes: zone 1's spawn run, zone 2's three platform-hop
  arcs, zone 3's mound-crest trail, zone 4's Brambles2 jump-over arc, zone 6's
  StepsP1 catch arc, zone 8's platform-hop arc, zone 9's BrambleField arc, the
  zones 10–12 chute-ride and plateau trails — walk-swept drops at y ≈ 478, hop-swept
  arcs above; no trail inside a gate band or the Hollow's torch lanes).
  `tests/test_dew_drops.gd` gains its level section: (h) a west trail sweep
  (teleport, walk, 5 collected, hearts unchanged); `tests/test_level_flow.gd`: +2
  (Hopper2's first-tick spawn band + one trail origin pin; the remaining trails are
  dressing-adjacent and unpinned — live count + 2).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_dew_drops.gd`,
  `tests/test_level_flow.gd`
- **Commit:** `feat(wonderland): trail dew through the west run`
- **Classification:** `gameplay` (the dew dressing is visual-trivial).
- **test_baseline_change (genuine):** `test_dew_drops` 7 → 8; `test_level_flow` +2.
- **Done-check:** `test_dew_drops` 8 ok (3×); `test_level_flow` live+2; **the west
  corridor suites re-run green** (`test_checkpoints` (d)'s 1900 teleport included,
  `test_gates` 20, `test_hearts` 8, `test_traversal` 5, `test_brambling` 6); sweep
  green; EPICS: E1 dew drops → done (trails + sweep + restart reset all landed).

### Task 19 — the ambient density extension (round 5's remainder)
- **What:** per the round-5 plan's task 12, grown to 8400: the dressing follows
  `TerrainProfile.ground_top_at(x)` (landed with the profile seam; the gap skip landed
  in task 9), the bands extend east — **scene-override moves** (the level nodes
  override the script defaults, so the edits land in `scenes/levels/level_01.tscn`,
  with the script defaults updated to match where they are the live source):
  `AmbientGrass` `end_x` 6000 → 8400 (override; script default 3600 → 8400 for
  consistency), `AmbientFlora` `end_x` 6000 → 8400 (script default — no override
  exists), `ambient_trees.gd`'s band export likewise
  (read its live export names at task time), `AmbientButterflies`
  `band_center` 2950 → 4150 / `band_half_width` 3050 → 4250 (overrides; covers
  −100…8400),
  `butterfly_count` 6 → 8, the second firefly band over the Canopy (center 6860 ± 220)
  — **new exports** in `ambient_butterflies.gd` (the existing
  `firefly_band_center`/`firefly_band_half_width` cover only the Hollow's band) —
  with `firefly_count` 10 → 14 (the Hollow's ten untouched), `drifting_clouds.gd`
  `cloud_count` 8 → 10, `FloatingPetals` `petal_count` 30 → 36 with its band grown to
  match (scene override: `band_center` 2950 → 4150, `band_half_width` 3050 → 4250);
  `SquashMushroom5` (7850, 484), `SquashMushroom6` (6020, 484),
  `PushablePebble5` (8225, 484 — under StoneShelf, clear below its 460 bottom),
  `PushablePebble6` (7120, 484) — all off every pinned trajectory and the completion
  corridor. All deterministic `_draw`, phase-locked, position-locked.
- **Files:** `scripts/ambient_grass.gd`, `scripts/ambient_trees.gd`,
  `scripts/ambient_flora.gd`, `scripts/ambient_butterflies.gd`,
  `scripts/drifting_clouds.gd`, `scripts/floating_petals.gd`,
  `scenes/levels/level_01.tscn`
- **Commit:** `feat(wonderland): extend the ambient forest across the hollow`
- **Classification:** `visual-trivial` (density and placement within the established
  painterly language; the profile/gap seams are already landed).
- **test_baseline_change:** none — dressing is never pinned; the seam is covered by
  `test_hills` (c)/(g) and `test_pits` (c).
- **Done-check:** full sweep green; import + smoke clean; `grep cloud_count
  scenes/levels/level_01.tscn` shows 10; EPICS: E2 ambient density → done. User QA
  (not a machine gate): screenshots of zones 10–13 side-by-side with
  `visuals/01-gameplay.png`.

### Task 20 — the reactive world (round 6's signature feel)
- **What:** decision 8 — the world answers Lumi; presentation-only.
- **Steps (design cycle first, per the classification):** the orchestrator runs the
  game-designer on `.opencode/design/round-6-reactive/` (mockup.html + design.md, the
  round-5-hills precedent) for the five motions' feel (the part's bend depth, the nod's
  amplitude, the burst's petal count/spread, the flee radius, the gather bias); the
  implementer builds: `scripts/ambient_grass.gd` — the bend-by-distance term (a pure
  function of the player's x, cached group lookup per redraw); `scripts/ambient_flora.gd`
  — the bush petal burst on crossing (touch-triggered re-arm; the new
  `scripts/petal_burst.gd` — position-locked hash directions, never `randf`, so the
  suite pins it); `scripts/ambient_butterflies.gd` — the flee repulsion term + the
  fireflies' attraction toward lit checkpoint lanterns (both pure per-frame functions;
  the lit set read from the lantern nodes); `scripts/level.gd` — the `landed` listener
  that nods (a scale tween) every group-`flower` node within radius (the group is added
  by `wonder_flower.gd` + `bounce_flower.gd` in their `_ready` — one line each).
  New `tests/test_reactive_world.gd` (synthetic: grass + a bush + a
  butterfly band + a flower node + a lantern + the player): (a) the grass part field
  (the bend function's known values at 0/20/60 px — a pure-function pin); (b) the
  landing nod (the flower's scale dips within a few frames of `landed` and settles
  back); (c) the petal burst (the crossing spawns exactly one burst with the
  deterministic petal positions, 3×); (d) the butterfly flee (the offset term pushes
  the butterfly away from a near player — a pure-function pin); (e) the firefly gather
  (with a lit lantern the firefly's position biases toward it vs the unlit baseline);
  (f) determinism 3× (the same 120-frame window twice, frame-exact).
- **Files:** `scripts/ambient_grass.gd`, `scripts/ambient_flora.gd`,
  `scripts/ambient_butterflies.gd`, `scripts/level.gd`, `scripts/wonder_flower.gd`,
  `scripts/bounce_flower.gd`, `scripts/petal_burst.gd` (new),
  `tests/test_reactive_world.gd` (new), `.opencode/design/round-6-reactive/` (the
  design dir)
- **Commit:** `feat(wonderland): make the meadow answer lumi`
- **Classification:** `visual-substantial` — the world's answer is a new motion
  language (nothing responds to the player today); the plan gate resolved Q5 to the
  design cycle — the classification stands as written.
- **test_baseline_change:** none for the existing suites (presentation-only — the
  full sweep re-runs green as part of the proof); `test_reactive_world` NEW — 6 ok
  (`REACTIVE WORLD PASS`).
- **Done-check:** `test_reactive_world` 6 ok (3×); full sweep green; import + smoke
  clean; the design dir holds the approved mockup + design.md; EPICS: E1 reactive
  world → done (its acceptance: the suite + full green + smoke).

### Task 21 — the art contract's round-5 + round-6 addendum
- **What:** the paintable-later rows for every new visual, doc-only (the E2 item's
  amended scope — one addendum, both rounds).
- **Steps:** append to `docs/art-asset-contract.md` (**user-maintained file — append
  only, riding the live state**): the round-5 rows (`props/bounce_flower.png` 96×96;
  `props/grab_vine.png` 48×256, anchored top-center; the terrain slope-reuse note;
  Lumi's `grab` remap note) and the round-6 rows (`props/hopper.png` 96×96;
  `props/flyer.png` 96×96; `props/spitter_plant.png` 96×128; `props/spore_shot.png`
  32×32; `props/cracked_wall.png` 64×96; `props/dew_drop.png` 32×32;
  `props/leaf_ledge.png` 160×48; the pit-wall terrain note — the slope mode's 90°
  faces, one consumer note; the reactive-flora note — the nod/burst/part stay
  code-drawn). The delivery checklist grows by the new rows (the live count + 11);
  state the wiring path (each consumer's `painted_prop.gd` `ResourceLoader.exists`
  branch grows when its PNG arrives — nothing lands this round).
- **Files:** `docs/art-asset-contract.md`
- **Commit:** `docs(wonderland): extend the art contract for round 5 and 6 props`
- **Classification:** `gameplay` (doc-only).
- **test_baseline_change:** none.
- **Done-check:** every new row has a canvas + an anchor rule; every referenced
  script path real (`grep -o "scripts/[a-z_]*\.gd" docs/art-asset-contract.md | sort -u`
  → all exist); the checklist grew; no code gates; EPICS: E2 addendum → done.

### Task 22 — the final verification sweep + the EPICS closeout
- **What:** the round's finish line.
- **Steps:** run the FULL sweep (38 files) at the final baselines; import + smoke; 3×
  on every new suite; `EPICS.md`: verify every round-5/round-6 item's status is done
  (the flip schedule above), the MVP definition of done reads "all 13 records
  findable" and "~16–22 min", and E7's round-6 findings note gains its "executed"
  line (the four-role sign-off lands after round 6 per the note). The final baseline
  table this task verifies: player_movement 5, wonder 3, strength_puzzle 3, fireball
  4, shoot 5, embers_puzzle 8, gates 20, hearts 8, checkpoints 8, brambling 6,
  brambles 4, moving_platform 3, crumbling 3, torch_chain 3, gauntlet 4 (the new (d)),
  traversal 5, twin_gates 6, lantern_door 7, crouch_slide 20, lumi_anim 13, hills 7,
  chute 7, bounce_flower 7, grab_vine 7, hill_country 13, pits 9, one_way 8, hopper 7,
  flyer 6, spitter 8, cracked_wall 7, dew_drops 8, reactive_world 6, level +
  collectibles bare PASS — with `level_flow` and `completion` read at their
  live-at-task-start counts plus this round's itemized deltas (level_flow + 28 pins
  net of the gate-pin update — tasks 5 (+1), 6 (+5), 7 (+6), 8 (+3), 16 (+11), 18
  (+2); completion's totals 2/13 and 13, the corridor
  teleports moved).
- **Files:** `EPICS.md`
- **Commit:** `chore(wonderland): close out round 6 in epics`
- **Classification:** `gameplay` (tracker + verification).
- **Done-check:** the full 38-file sweep green, zero `SCRIPT ERROR`/`ERROR:`, every
  suite printing its PASS line; the EPICS greps: no `Round-5`/`Round-6` E1 item left
  `todo` or `in-progress`, the DoD reads "13 records" and "~16–22".

## Edge cases already known (baked in or flagged)

- **Baked in:** the drop-through's consumed jump (no delayed surprise — the round-4
  precedent, pinned by `test_one_way` (c)); Down alone always ducks (pinned (e)); the
  leaf-ledge seam is floor-gated (the round-4 chord stands on ordinary ground, pinned
  (f)). The hopper's bounds gate its hops (never into a pit, pinned (g)); the flyer is
  an AnimatableBody2D precisely so the fireball sees it; the spitter never fires while
  dead or with the player outside the band (pinned (a)/(h)); spore shots despawn on
  ground contact (never persist, pinned (e)). The cracked wall is sealed from both
  approaches (mid-shelf), costs no heart, stays broken through death, and is
  Strength-only (fireballs bounce off, pinned (e)); the boulder verb is welcome
  (pinned (d)). Dew: hearts never restored (pinned), gone until restart (death never
  regrows — no snapshot, pinned (f)), the counter survives death like records, the
  pill self-fades via hud.gd's existing loop (no hud.gd edit — the pill is
  self-syncing by design). Pits: the
  fall is the existing KILL_Y flow (1 heart + lantern, no instant death), no gap west
  of 7760 (audited), the dressing skips gap x's, `ground_top_at` clamps inside gaps,
  the too-short jump falls clean — nothing in a gap mouth can catch the player (the
  sub-span polygons' only horizontal segment is the buried base, pinned by
  `test_pits` (d)), the lips walk over clean in both directions (pinned (b)), and
  the 0-hearts pit death rides the existing death cinematic (pinned in-level (g)).
  The one-way drop-through re-arms only after the capsule is clear (the 0.25 s cycle
  vs a 12-px ledge — pinned by `test_one_way` (g), the re-arm regression guard).
  Zone-13 margins are tight by design (the flower's 3 px corridor clearance, the
  marker's 11 px, the hopper's 10–11 px) — the ±4 px protocol + the corridor re-runs
  are the release valve: a placement moves, never a pin. Checkpoint markers sit on
  solid ground (10 at 7611 on the zone-12 run-out, 11 at 8091 east of the lip — both
  respawn walks re-touch their lanterns). The gauntlet (d) rewrite is a genuine
  supersession (the old pin asserted a completion that can no longer happen). Frame
  budgets: every new suite ≤ 900 (the spitter's cycles share windows; the pits' falls
  ~58 frames each); the release valve is trimming poll windows or splitting a suite —
  never weakening an assertion. Determinism: absolute phases, physics-tick state
  cycles, position-locked hashes, pure functions; every new suite runs 3×.
- **Flagged, not tasked:** a bounce flower over a pit (none placed — pads sit on solid
  ground only; a future placement would need the guard audited against KILL_Y); the
  leaf ledge × moving/crumbling platform interplay (none co-located; add a ride check
  when a placement pairs them); the flyer's dip grazing the ledge-walker's head is
  deliberate (the timing threat — its 12 px margin is the design, re-check at QA);
  the reactive world's per-redraw player lookups (O(count) per frame — the established
  ambient cost; the smoke run and 60 fps playtest are the checks); a Strength-pushed
  boulder reaching zone 13's wall (no boulder is placed east of 4650 — the verb is
  pinned synthetically); dew trails inside the Hollow's torch lanes (excluded by
  placement).

## Plan gate (2026-12-29) — resolutions (all seven answered by the user; all (a))

1. **The Wonder Gate's round-6 position and the new zone — RESOLVED (a)**: zone 13 The
   Sunken Hollow (7620…8400) with the pits, the ledge
   bridge, the critter trio, the cracked-wall nook and dew hoard, and the gate's single
   move to (8340, 400) — records 12 → 13 (Record13 on the bridge, swept on the critical
   path). Decision 6 and tasks 16–17 carry it.
2. **West critter placement — RESOLVED (a)**: one hopper at (1830, 488) in
   zone 3's audited free stretch (26 px clear of the pinned checkpoints teleport; the
   corridor re-runs are the gate) plus dew trails level-wide. Task 18 carries it.
3. **The cracked-wall nook's reward — RESOLVED (a)**: the dew hoard (6 drops,
   Strength-sealed, the dew item's showcase). Decision 6 and task 16 carry it.
4. **The pit-fall cue — RESOLVED (a)**: one new stream `play_fall_wind` (via the
   existing whoosh builder), fired in `fall_out()` — the round's third and last new
   stream. Task 9 carries it. (The hopper/flyer/spitter/wall cues are reuses only:
   footstep, critter pop, creak, fireball, rumble.)
5. **The reactive world's design cycle — RESOLVED (a)**: yes — the light
   game-designer pass (`.opencode/design/round-6-reactive/`, the round-5-hills
   precedent) before the build; task 20 stays `visual-substantial`.
6. **The dew pill — RESOLVED (a)**: a new self-syncing pill under the hearts
   row (hud.gd untouched — the pill auto-fades via the existing loop). Decision 5 and
   task 15 carry it.
7. **The pit-wall paint — RESOLVED (a)**: within the established terrain
   language (the slope ribbon's flank treatment saturated at 90° + depth strata —
   task 9 as classified, no design cycle).
8. **The reviewer's in-flight-file question — RESOLVED by circumstance**: the user's
   answer was "commit yours first", and the work landed as `61558ab` before round
   entry — the tree is clean, every task commit stays pure, and the suites this round
   grows are read live with delta arithmetic (the Non-goals note).

## Verification plan (all commands from the repo root; gates run after every task that touches the listed area)

- **Round-entry gate (task 0):** `godot --headless --path games/wonderland --import`
  clean; the full sweep green at the Context table (26 files, 204 ok-lines, zero
  `^(SCRIPT ERROR|ERROR):` — the ObjectDB leak warnings are pre-existing noise).
- **Format/lint (every task touching `.gd`):** `PATH="$HOME/.local/bin:$PATH"
  gdformat <touched .gd files>` then `gdlint <touched .gd files>` → exit 0; re-read
  each file after formatting.
- **Import (every task adding scripts/scenes):** `godot --headless --path
  games/wonderland --import` → exit 0; commit `.uid` files with their sources;
  `.godot/` stays ignored.
- **Tests (per task):** `cd /Users/dominic/repositories/hidden-champions && godot
  --headless --path games/wonderland --fixed-fps 60 --quit-after 900 -s
  res://tests/<name>.gd > /tmp/out.txt 2>&1; echo $?` → exit 0 AND its
  `"<NAME> PASS"` line AND zero `^(SCRIPT ERROR|ERROR):`. Per-task suites and expected
  counts are in each done-check; new suites run 3× (determinism). The three grown
  test files (`test_level_flow`, `test_completion`, `test_collectibles`) are read
  live at each task start — their counts ride as deltas against the Context table
  (pinned at `61558ab`, re-verified after every task).
- **Corridor re-runs (after every placement task — 5, 6, 8, 16, 17, 18):** the pinned
  suites at their Context counts — `test_gates` 20, `test_checkpoints` 8,
  `test_hearts` 8, `test_traversal` 5, `test_brambling` 6, `test_gauntlet` 4,
  `test_torch_chain` 3, `test_lantern_door` 7, `test_strength_puzzle` 3,
  `test_twin_gates` 6, `test_embers_puzzle` 8. A flake means the placement moves,
  never the test.
- **Player-seam re-runs (after tasks 2, 4, 10):** `test_player_movement` stays 5;
  `test_crouch_slide` stays 20 (task 10); `test_lumi_anim` 13 (task 4 onward).
- **Smoke (every task):** `godot --headless --path games/wonderland --fixed-fps 60
  --quit-after 120 > /tmp/smoke.txt 2>&1; echo $?` → 0 and zero
  `^(SCRIPT ERROR|ERROR):` (never pipe through grep — it inverts exit semantics).
- **Final sweep (task 22):** all 38 files at the final baseline table; 3× on the
  twelve new suites; the EPICS greps in task 22's done-check.
- **Repo hygiene:** one commit per task, Conventional Commits scope `wonderland`;
  never push; never stage `review/` (the user's `probe_draw_headless.gd` and
  `.opencode/design/round-5-hills/` are committed in `61558ab` — nothing to stage
  there); the plan file is
  committed by the orchestrator before task 1 and amended in-task when build reality
  disproves a spec (the ±4 px protocol: amend plan + design doc in the same commit,
  the round-2/3 precedent); EPICS statuses flip in the completing commits.
- **Manual QA (user only, not a done-check):** a full start→Wonder Gate run for the
  pit/ledge/critter/dew feel and the reactive world's answer; the visual reads named
  in tasks 19 and 20.

## Risks

- **Plan-math vs build reality:** every gap, ledge, lane, shelf and pocket here is
  arithmetic, not a build. The zone-13 margins are deliberately tight (the 3 px
  flower-to-corridor clearance, the 11 px marker, the 10–11 px hopper margins, the
  flyer's
  12 px dip graze). The release valve is the ±4 px protocol + 3× determinism runs +
  the corridor re-runs; the most likely candidates are the ledge-hop sweep (Record13)
  and the flyer's dip catch.
- **The Wonder Gate move is the round's sharpest churn** — but it happens ONCE (task
  17), itemized: the gauntlet (d) supersession, the corridor teleports, the east bound,
  the level_flow pin. Every change is genuine behavior change (the finale moved); no
  assertion is weakened. Between tasks 6–16 the gate sits at 5900 with the east built
  beyond it — a green build state (teleport-tested), noted honestly per task.
- **Parallel user work:** the tree is clean at round entry (`61558ab` landed the
  user's in-flight visual work — the plan-gate "commit yours first" resolution), but
  the user may keep working in parallel. Mitigated by: re-reading the grown suites
  live at every task start, delta arithmetic against the Context table, and no
  hud.gd/completion-overlay/README edits at all (the dew pill is a sibling node; the
  overlay shows records only). If the user's tree moves again, the tasks re-read and
  ride the live state — never reverting.
- **Pinned-suite regression:** the west placements are the audited set only (the
  mound, Hopper2 at 1830, dew trails — Area2D pickups that cannot alter a trajectory);
  the gaps sit east of 7760; the corridor re-runs after every placement task catch any
  drift — a flake moves the placement, never the pin.
- **Determinism:** absolute phases, physics-tick state cycles, position-locked hashes,
  pure reactive functions. The hazards are `Time.get_ticks`-style drift (banned) and
  `randf()` in new simulation code (banned — the petal burst is hash-based for exactly
  this reason; `dust_puff.gd`'s cosmetic rotation is pre-existing presentation-only,
  the shipped pattern). Every new suite runs 3×.
- **The no-clocks line:** the spitter's wind-up→lob→settle and the hopper's
  pause→wind-up→hop are state cycles on physics ticks from a trigger frame — the same
  ruling as the crumbling platform's shake/regen (platforming physics, not countdown
  clocks); the design doc records the ruling with round 5's note.
- **Perf:** the new critters are 3–4 physics nodes; the dew drops ~60 static Area2D
  pickups; the spore shots are transient; the reactive world adds O(count) pure-math
  terms to three existing per-redraw scripts — inside the established `_draw`
  headroom; the smoke run and the 60 fps playtest are the checks.
- **Backward compatibility:** every existing scene, script and suite keeps its
  behavior unless a task names it; the painted-PNG path is untouched (contract rows
  only); the `edf601d`/round-5-task-1–4 base is never reverted; the round-5 plan's
  settled zone numbers land verbatim.
- **Web export:** no shaders, no new node types beyond StaticBody2D/AnimatableBody2D/
  Area2D/Control — the gl_compatibility path is unaffected.
