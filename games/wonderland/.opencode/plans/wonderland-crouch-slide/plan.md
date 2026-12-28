# Wonderland — round 4: crouch & slide (duck under, momentum slide, zero timers)

## Goal

The user playtested the build and asked that the character "should be possible to
duck down and slide." This round adds the verb pair exactly as settled at the plan
gate: **hold Down/S while standing → duck in place** (lower profile, slower walk);
**hold Down/S while moving → momentum slide** (keeps speed, decays by friction,
lower profile); release → return to normal. The collision capsule **really
shrinks** while ducked/sliding — Lumi can fit under gaps the standing capsule
cannot — a real mechanic, not visual-only. Per the round-3 house decisions: **no
timers anywhere** (the slide is friction/velocity-based, never a fixed duration;
the duck is hold-based) and **no per-frame randomness**.

## Non-goals

- **No level-01 geometry this round.** Verified at HEAD: the Perch and both
  MeadowHops are 40 px walk-unders (standing capsule 32 px clears with 8 px
  spare), and every gate band (vine 30×100, thorn 36×100, nodes at y 450)
  reaches the ground at y 500, so no capsule size can slip under a gate. **One
  accidental crouch-only pass exists:** StepsP1's underside (body under-hangs to
  y 473 — design doc Zone 6 "gates ground-level travel BY DESIGN") leaves a
  27 px gap (y 473–500) that the standing capsule (top 468) cannot enter but the
  crouch capsule (top 480) threads with 7 px spare. Verified harmless: no
  pinned trajectory crosses the underside (`test_traversal` hops *onto* the
  steps), and nothing gated is bypassed (Record6 still needs the climb;
  zone-7 gates still block). Crouch/slide lands as movement feel plus a
  synthetic-scene proof; deliberate crouch-gated geometry is the open question
  below (default: deferred — the pending round-3 Zone-6 rework can revisit the
  lane).
- **No airborne crouch** (default decision, open question below): pressing Down
  mid-air does nothing until landing, where the hold is re-evaluated.
- **No new audio cue** — the slide start reuses the existing dust puff
  (`_spawn_dust_puff`). The existing footstep tick keeps playing above 50 px/s
  through a slide's fast opening phase (existing behavior, untouched — not a
  surprise to suppress) and falls silent below 50 px/s as the slide settles.
  Silence is honest; a slide-hiss cue can ride a later E4 pass.
- **No PNGs land** (`visuals/` untouched, `assets/lumi/` unchanged); the painted
  path keeps working via honest remaps (task 4); contract rows are doc-only (task 5).
- No fast-fall, no slide steering, no crouch-jump-under-ceilings (a blocked jump is
  consumed), no pause/save/web work; `review/` never staged; no per-frame
  randomness; `tests/test_player_movement.gd`'s five pinned checks do not change
  behavior.

## Context (verified at HEAD on branch `add-wonderland`)

**Runtime-verified this session at `c1fd09c` "feat(wonderland): add crumbling
platforms"** — one commit past the briefed `7e21b6b` (the round-3 task-9 commit
landed after the brief was written). The user's zone-ramp commits then landed
in parallel (`00f2e19` zone 3, `1dc01a9` zone 4), growing `test_checkpoints`
to 8 ok and `test_level_flow` to 31 ok — the table below is verified against
the test sources at `1dc01a9`; **the implementer re-runs the full sweep at
current HEAD before task 1** and re-verifies the geometry claims (walk-unders,
gate bands, the StepsP1 underside) against the live `level_01.tscn`, which the
in-flight round-3 work keeps moving. Game files (`scenes/ scripts/ tests/
project.godot EPICS.md docs/ README.md assets/`) are otherwise clean in the
working tree; `--import` runs clean. The full 22-file headless suite runs
green at `--fixed-fps 60`, all exit 0 — the plan's numbers ride this verified
base:

| suite | ok | suite | ok |
| --- | --- | --- | --- |
| test_player_movement | 5 | test_completion_trigger | 6 |
| test_hearts | 8 | test_checkpoints | 8 |
| test_moving_platform | 3 | test_lantern_door | 6 |
| test_embers_puzzle | 8 | test_traversal | 7 |
| test_strength_puzzle | 3 | test_twin_gates | 6 |
| test_wonder | 3 | test_completion | 13 |
| test_crumbling | 3 | test_gates | 20 |
| test_brambles | 4 | test_fireball | 4 |
| test_shoot | 5 | test_lumi_anim | 7 |
| test_brambling | 6 | test_level_flow | 31 |
| test_level | bare PASS | test_collectibles | bare PASS |

(ObjectDB "instances were leaked at exit" warnings appear on every suite at HEAD —
pre-existing, not a gate. Counting notes: `test_checkpoints` runs checks (a)–(h)
= 8 ok; `test_level_flow` prints 27 placement pins + 3 critter spawn pins + 1
record count = 31 ok — both re-verified against the test sources this round.)

**The level is mid-round-3 and actively moving:** hearts, lanterns, the
Brambling, bramble patches and the moving/crumbling platform *systems* are
landed and tested, and the zone-3/4 ramps landed during this plan's review
(`00f2e19`, `1dc01a9`) — later zones may land while this round builds. This
plan must not assume any round-3 geometry that isn't in the file at the moment
a task starts; every geometry claim here is re-verified against the live
`level_01.tscn` before it is relied on.

**The player today** (`scripts/player.gd`, 250 lines, read in full): tunables
`run_speed 230, acceleration 1800, deceleration 2200, gravity 1500, jump_velocity
−450, coyote_time 0.12, jump_buffer_time 0.15, jump_cut_multiplier 0.5, push_speed
140, shoot_cooldown 0.35, muzzle_offset (16,−8)`; consts `INVULN_TIME 1.0,
KNOCKBACK_X 180, KNOCKBACK_Y −220, STOMP_BOUNCE −300, STEP_INTERVAL 0.26`;
`take_damage/fall_out/_start_death/revive/stomp_bounce`; the death/completion lock
settles `velocity.x` via `move_toward` and returns before all input logic — a
slide respects it by construction. Input is polled; `facing` flips only inside the
axis block. `_compose_visual_scale()` writes facing × squash onto `LumiVisual.scale`.

**The capsule today** (`scenes/player/player.tscn`): one `CollisionShape2D` at the
default (0,0) with `CapsuleShape2D radius 10, height 32` → the capsule spans the
player origin ±16; the origin rests 16 px above the surface (every suite places the
player at `GROUND_TOP − 16`). No test reads the player's collision shape (grep
verified — only gates'/platforms' shapes are read), so a second shape node is safe.

**The visual today** (`scripts/lumi_visual.gd`): states idle/run/jump/fall/land/push
in priority `land-timer > airborne > push > run > idle`, polled off
`_player.is_on_floor()/is_pushing/velocity` — the pattern `is_crouched` joins. The
painted PNG path is **active right now** (`assets/lumi/` holds idle/run/jump/land;
fall→jump.png and push→run.png are the honest remaps) behind an **all-or-nothing
loader** (`FRAME_PATHS` — one missing file reverts *all* of Lumi to code-drawn).
New states therefore must remap to files that exist until painted ones arrive.

**Approach verified headless before this plan** — the grounding probe
`​.opencode/plans/wonderland-crouch-slide/probe_crouch_capsule.gd` (committed with
this plan; a grounding record, **not** a test, and superseded by the new suite once
player.tscn carries the real node — do not run it after task 2) passes 11/11 at
HEAD: (1) `CapsuleShape2D(10, 20)` is legal at the degenerate `2*radius` height;
(2) a second `CrouchShape` node toggled via `set_deferred("disabled", …)` swaps the
profile mid-run — a 24 px gap is crouch-only (standing stalls at x=90.1, crouched
walks under), the feet anchor holds (no pop, y=233.93), and the standing restore
pops nothing; (3) the stand-up check — `DirectSpaceState2D.intersect_shape` with
the standing capsule at `player.global_transform`, the player's RID excluded —
returns **zero hits at rest in the open (no floor false-positive)**, blocked under
the low ceiling, clear after walking out. The whole mechanic rides these three
probed primitives.

## Settled design decisions (grounded; the two gate decisions plus the resolved defaults)

1. **Crouch capsule: radius 10, height 20, feet-anchored.** `player.tscn` gains a
   second `CrouchShape` (`CollisionShape2D`) with the capsule at node position
   `(0, 6)` and `disabled = true`. Duck = standing shape off, crouch shape on
   (both via `set_deferred` — probed); the capsule bottom stays at the player's
   feet (origin +16), so floors, platform carries, the stomp classification (which
   reads the capsule bottom) and the bramble/critter contact geometry are all
   structurally unchanged. Headroom gain: the capsule top rises from origin −16 to
   origin −4 — 12 px. Crouch-only gaps are 21–31 px tall.
2. **State machine (all in `scripts/player.gd`, all polled, zero clocks).** Public
   `is_crouched` (the low profile) and `is_sliding` (the slide sub-state) — the
   visual polls them like `is_pushing`. New tunables:
   `crouch_speed := 90.0`, `slide_entry_speed := 140.0`,
   `slide_friction := 300.0`, `slide_stop_speed := 40.0`,
   `crouch_muzzle_offset := Vector2(16.0, 0.0)`.
   - **Entry** (each physics frame, before the axis block):
     `is_on_floor() and Input.is_action_pressed(&"crouch") and not is_crouched` →
     duck; additionally `absf(velocity.x) >= slide_entry_speed` → slide (plus
     `_spawn_dust_puff()`). Entry is continuously re-evaluated, so a landing with
     Down held at ≥ 140 px/s slides on touchdown; a duck-walk (capped at 90) can
     never re-arm a slide — no loop.
   - **Hold:** duck-walk moves `velocity.x` toward `axis * crouch_speed` (accel/
     decel as today); a slide owns `velocity.x = move_toward(velocity.x, 0.0,
     slide_friction * delta)` — no axis influence, no facing change mid-slide —
     and drops to duck when `absf(velocity.x) < slide_stop_speed` (Down held).
     From run 230 at friction 300: a full slide runs ~0.77 s and ~88 px
     (230²/600), pure `move_toward` — deterministic, frame-rate independent, and
     by construction not a timer.
   - **Exit:** every physics frame while crouched, if Down is released *or* she is
     airborne, attempt to stand: `_can_stand_up()` → swap shapes back; blocked →
     stay low (forced-duck under a ceiling, probed). Walk-offs, knockbacks
     (`take_damage` pops airborne) and stomp bounces therefore end a slide in a
     normal standing fall with momentum intact.
3. **The stand-up check (`_can_stand_up()`)**: one `PhysicsShapeQueryParameters2D`
   built **once** in `_ready` (`shape = $CollisionShape2D.shape`,
   `exclude = [get_rid()]`; only `transform = global_transform` is refreshed per
   call — zero per-frame allocations), queried via
   `get_world_2d().direct_space_state.intersect_shape(query, 8)`; blocked ⇔ any
   hit. Probed: no floor false-positive at rest, correct under a ceiling, clear
   after walking out. Areas don't collide by default, so bramble patches, hurt
   circles and records never block standing.
   **Implementation note (found during task 2):** the probe's "no floor
   false-positive at rest" holds only for bodies that *moved* into place —
   move_and_slide's recovery leaves a body a safe-margin above the floor. A
   body *placed* at exact contact (tests' `_settle` teleports) sits at depth 0,
   and Godot 4.8's `intersect_shape` reports a depth-0 touch as a hit — the
   floor then blocks every stand-up forever (task-2 checks (h)/(k) caught it).
   Fix: the query rides `STAND_CLEARANCE = 0.01` px above the resting pose
   (the honest "fits with a hundredth of a pixel to spare" reading, far under
   every real obstacle margin — the 24 px ceiling's 8 px overlap and the
   StepsP1 gap's 7 px spare are untouched).
4. **Jump while ducked/sliding:** on a buffered jump while crouched, stand first —
   `_can_stand_up()` true → the shapes swap and the existing jump block fires
   normally (`velocity.y = jump_velocity` never touches `velocity.x`, so a
   slide-jump **keeps its momentum**; coyote is full while sliding); blocked →
   `_jump_buffer_timer = 0.0` (the input is consumed — no crouch-jump with the
   small capsule, no delayed surprise jump).
5. **Locks, death, revive:** the `is_dead`/`is_completed` early-return already
     settles velocity before any crouch code runs — slides obey it for free. The
     lock branch additionally attempts one stand per frame (a locked ducked Lumi
     settles standing in the open; under a ceiling she correctly stays low).
     `revive()` clears `is_sliding` (the clear lands with the slide in task 3;
     task 2's duck needs no `revive()` change — the lock-branch stand settles it,
     and hold semantics re-duck if Down is still held); a still-held Down re-ducks
     at the respawn marker (hold semantics — the markers sit in open ground, verified:
     Checkpoint1's respawn at global (1016, 484)).
6. **Push interplay: no interlock** (fewer code paths). Ducking against a boulder
   is a duck-walk shove; a slide into a boulder is a momentum shove (Strength caps
   it at `push_speed`; without Strength the pinned sub-8 px nudge stands). The
   visual priority puts crouch/slide above push (a braced lean reads wrong at
   half height).
7. **Ducked fireball:** `crouch_muzzle_offset (16, 0)` replaces `muzzle_offset`
   while crouched. This is load-bearing, not cosmetic: `fireball.gd` spends the
    ball on any non-thorn/torch/critter body its **r6 collision circle** touches,
    and with the standing (16, −8) that circle's top sits at −14 — inside the
    band a 24 px ceiling occupies (bottom at −8) — so a ducked shot would
    despawn on the ceiling. At (16, 0) the collision-circle top is −6, 2 px clear
    in the minimal gap. (The *drawn* halo, r 7±0.8 with flicker, may cosmetically
    graze the ceiling at the crouch muzzle — harmless; the despawn math rides
    the collision circle.)
8. **Visual states:** `lumi_visual.gd` gains `&"crouch"` and `&"slide"` in the
   priority `land-timer > airborne > crouch/slide > push > run > idle`, polled off
   `is_crouched`/`is_sliding`. `FRAME_PATHS` remaps **to files that exist today** —
   crouch → `land.png` (knees-bent squash, the closest honest map), slide →
   `run.png` (leaning in) — with comments matching the fall/push precedent; the
   all-or-nothing loader keeps the painted path active (pointing at not-yet-painted
   files would silently revert *all* of Lumi to code-drawn — forbidden). Code-drawn
   poses: crouch compresses the chibi (~head at −4, cloak bunched, feet planted);
   slide stretches it (lean ~6, legs kicked back); both drawn under the composed
   facing × squash scale, which is untouched.
9. **Input action `crouch`** (`project.godot` [input], matching the existing
   pattern — `physical_keycode` entries + one joypad event):
   Down = 4194322, S = 83, joypad button 1. Headless tests drive it with
   `Input.action_press/action_release` like every other action.

## Task breakdown (one commit each; the plan + probe directory is committed by
the orchestrator before task 1, the round-3 precedent. **EPICS flip schedule:**
task 1 adds the items — E1 todo, E2/E3 scope lines, backlog line; task 2 flips
E1 to in-progress; task 3 flips E1 to done (its acceptance — `test_crouch_slide`
20 ok, `test_player_movement` 5, suite green — is met there); task 4 updates
E3's acceptance to 9 ok, status stays `review`; task 5 flips nothing)

### Task 1 — record the crouch & slide round in the docs
- **What:** the round's bookkeeping and spec, before any code.
- **Steps:** `EPICS.md` — **E1** new item (todo): "Round-4 crouch & slide — duck
  under, momentum slide" (scope: hold Down/S to duck in place or slide on
  momentum; the capsule really shrinks 32→20 feet-anchored so Lumi fits 21–31 px
  gaps; friction-based — no timers anywhere; jump cancels a slide and keeps
  momentum; stand-up gated by an overlap check; no level-01 geometry this round —
  the StepsP1 underside (27 px gap, Zone 6) is the one accidental crouch-only
  pass, verified harmless. Acceptance: new `test_crouch_slide.gd`
  PASS 20 ok; `test_player_movement` stays 5; suite green at the Context
  baselines). **E2**
  "Painted Lumi set" scope: six states → eight (crouch.png/slide.png rows land in
  the contract, task 5; until painted, crouch remaps to land.png and slide to
  run.png; the loader stays all-or-nothing over 8 files). **E3** "Lumi animation
  state machine" scope line: append crouch/slide to the state list with a Landed
  note; E3's acceptance grows to `test_lumi_anim` 9 ok (the crouch/slide state
  checks land with task 4). **Post-MVP backlog:** add "Crouch-gated level geometry — duck tunnels
  (the crouch capsule fits 21–31 px gaps; today only the accidental StepsP1
  underside passes crouch-only — deliberate duck tunnels are future work)".
  `docs/level-01-design.md` — new "## Crouch & slide (round 4)" section after the
  round-3 hearts section: the two gate decisions, the verb spec and numbers from
  this plan (capsule 32→20 feet-anchored, crouch_speed 90, slide 140-entry/
  300-friction/40-stop, jump-out keeps momentum, airborne no-op, the forced-duck
  rule), the no-timers note, the honest "movement-feel only — no deliberate
  crouch-gated geometry this round" line **plus the StepsP1 consequence** (its
  27 px underside becomes the level's first crouch-only pass — the Zone-6 ground
  lane was closed BY DESIGN for standing travel, so the pending Zone-6 rework
  should decide whether to embrace the duck lane or wall it);
  "How it's tested" gains `test_crouch_slide.gd`.
  `README.md` — the movement bullet ("Classic run-and-jump movement…") gains duck
  and slide. No checkbox changes.
- **Files:** `EPICS.md`, `docs/level-01-design.md`, `README.md`
- **Commit:** `docs(wonderland): record the crouch and slide round`
- **Classification:** `gameplay` (spec + tracker; no visual change).
- **Done-check:** `grep -c "crouch" EPICS.md` ≥ 3 (E1 item + E2 scope + backlog
  line); `grep -c "Crouch & slide" docs/level-01-design.md` ≥ 1;
  `grep -c "test_crouch_slide" docs/level-01-design.md` ≥ 1;
  `grep -ci "duck" README.md` ≥ 1; `git diff --stat` touches only those three
  files; no code gates (the suite still runs green from HEAD).

### Task 2 — the `crouch` action + ducking (real capsule shrink, duck-walk, forced-duck)
- **What:** the duck half of the verb, end-to-end: input, capsule, movement,
  stand-up safety, locks.
- **Steps:** `project.godot` — the `crouch` action (physical 4194322 + 83 + joypad
  button 1, decision 9). `scenes/player/player.tscn` — bump `load_steps` 4→5
  and add the `CrouchShape` node
  (CapsuleShape2D r10 h20 at position (0,6), `disabled = true`, decision 1).
  `scripts/player.gd` — `is_crouched` public; tunables `crouch_speed`,
  `crouch_muzzle_offset`; `_stand_query` built once in `_ready`;
  `_can_stand_up() / _enter_crouch() / _exit_crouch()` (deferred shape toggles);
  the entry/hold/exit rules (decisions 2–3): entry before the axis block, the
  duck-walk target in the axis block, exit attempt on release/airborne; the
  buffered-jump stand-first path (decision 4); `_shoot_fireball` uses
  `crouch_muzzle_offset` while crouched (decision 7); the lock branch's stand
  attempt (decision 5 — **no `revive()` change in this task**; `is_sliding` and
  its `revive()` clear land with task 3's slide). No existing tunable
  changes; the pinned (a)–(e) path is untouched when crouch isn't pressed.
  New `tests/test_crouch_slide.gd` (the probe's synthetic geometry as the
  skeleton — ground + a 200-wide ceiling with a 24 px gap over x 100…300):
  (a) pressing crouch at rest ducks in place (`is_crouched`, on floor, no y pop);
  (b) the standing capsule stalls at the gap's west edge; (c) the crouch capsule
  walks under the 24 px gap; (d) duck-walk caps at `crouch_speed` (±0.5);
  (e) releasing in the open stands (no pop); (f) releasing under the ceiling
  stays ducked; (g) walking out auto-stands; (h) jumping while ducked in the
  open stands and jumps (`velocity.y < 0`, `not is_crouched`); (i) jumping while
  ducked under the ceiling does nothing (no rise, stays ducked, buffer consumed);
  (j) with Embers, a ducked fireball spawns at the crouch muzzle and threads the
  low gap (alive past the ceiling span, 30+ frames); (k) the completion lock
  stands a ducked Lumi (`GameState.complete_level()` → `not is_crouched` within
  a few frames; after `reset_run()` crouch still ducks). **Frame budget** (the
  house `--quit-after 900` line): teleport between setups (the `_settle`
  precedent from `test_player_movement.gd`) and run the under-ceiling sequence
  (b)→(c)→(f)→(g) as one continuous pass under the single ceiling — the 11
  checks must complete well inside 900 physics frames.
- **Files:** `project.godot`, `scenes/player/player.tscn`, `scripts/player.gd`,
  `tests/test_crouch_slide.gd` (new)
- **Commit:** `feat(wonderland): add crouching with a shrinking capsule`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_crouch_slide` NEW — 11 ok-lines.
  All 22 existing suites unchanged (test_player_movement stays 5).
- **Done-check:** `gdformat` + `gdlint` on the two changed .gd files pass;
  `godot --headless --path games/wonderland --import` clean;
  `godot --headless --path games/wonderland --fixed-fps 60
  -s res://tests/test_crouch_slide.gd` exits 0 printing `CROUCH SLIDE PASS`
  with 11 ok and completes inside `--quit-after 900`;
  `… -s res://tests/test_player_movement.gd` still 5 ok;
  `… -s res://tests/test_lumi_anim.gd` still 7 ok (states unchanged until
  task 4); full 22-suite sweep at the Context baselines; EPICS flip.

### Task 3 — the momentum slide
- **What:** the slide half: entry threshold, friction decay, slide→duck, and the
  interplays (jump-out, ledge, landing re-entry, shove).
- **Steps:** `scripts/player.gd` — tunables `slide_entry_speed`,
  `slide_friction`, `slide_stop_speed`; public `is_sliding`; the slide branch in
  the movement block (owns `velocity.x`, no facing change, decision 2); the entry
  dust puff; the slide→duck transition; `revive()` gains the `is_sliding`
  clear (decision 5 — this task introduces the flag). No new interlocks
  (decision 6). `tests/test_crouch_slide.gd`
  appends: (l) running into a crouch press slides (`is_sliding`, entry keeps
  momentum); (m) the slide decays by friction into a duck (Down held:
  `is_sliding` false → `is_crouched` true, stop inside the math window);
  (n) slide distance honors v²/2f (70–110 px from 230 @ 300);
  (o) releasing mid-slide stands and stops at the normal deceleration;
  (p) jumping out of a slide keeps horizontal momentum (`velocity.x > 100` at
  the apex); (q) sliding off a ledge ends in a normal standing fall (coyote
  intact); (r) landing at ≥ 140 px/s with Down held re-enters a slide;
  (s) determinism — the same slide twice from the same state stops frame-exact
  identically (positions equal to 0.01 px); (t) with Strength, a slide into a
  boulder shoves it ≥ 20 px without sticking (and the slide ends cleanly).
  **Frame budget:** same discipline as task 2 — teleport between setups via
  `_settle` and share geometry where a check can; 20 checks must stay inside
  `--quit-after 900`.
- **Files:** `scripts/player.gd`, `tests/test_crouch_slide.gd`
- **Commit:** `feat(wonderland): add the momentum slide`
- **Classification:** `gameplay`.
- **test_baseline_change (genuine):** `test_crouch_slide` 11 → 20 ok-lines.
- **Done-check:** `gdformat`/`gdlint` clean; import clean; `test_crouch_slide`
  exits 0 printing `CROUCH SLIDE PASS` with 20 ok (run 3× — determinism),
  completes inside `--quit-after 900`; `test_player_movement` still 5 ok;
  `test_brambling` still 6 ok (the stomp classification reads the capsule
  bottom — unchanged); full sweep at the Context baselines; EPICS flip.

### Task 4 — Lumi's crouch & slide poses
- **What:** the two new animation states, code-drawn now, painted later.
- **Steps:** `scripts/lumi_visual.gd` — the priority chain gains crouch/slide
  between airborne and push (decision 6/8), polled off `_player.is_crouched` /
  `_player.is_sliding`; `FRAME_PATHS` remaps `crouch → land.png`,
  `slide → run.png` with honest comments (the fall/push precedent — pointing at
  not-yet-painted files would trip the all-or-nothing loader and revert all of
  Lumi to code-drawn); code-drawn poses in the `_draw` match: crouch (compressed
  ~40%: head drawn near −4, cloak bunched, boots planted, gentle bob) and slide
  (lean ~6, legs kicked back, cloak trailing). `tests/test_lumi_anim.gd`
  appends: (e) the crouch state while ducked at rest **and the painted path
  active** (`get_node_or_null("LumiSprite") != null` — the state checks alone
  pass in either visual mode, so the sprite-node assertion is what actually
  pins the all-or-nothing loader against a revert); (f) the slide state
  mid-slide — 7 → 9 ok (the existing (a)–(d) untouched).
- **Files:** `scripts/lumi_visual.gd`, `tests/test_lumi_anim.gd`
- **Commit:** `feat(wonderland): add lumi's crouch and slide poses`
- **Classification:** `visual-substantial` — two new character poses; they stay
  within the established `palette.gd` chibi language (no new colors, no new
  nodes), so the reviewer may downgrade to visual-trivial; the squash & stretch
  composition is untouched (poses live under the composed scale).
- **test_baseline_change (genuine):** `test_lumi_anim` 7 → 9 ok-lines.
- **Done-check:** `gdformat`/`gdlint` clean; import clean; `test_lumi_anim`
  exits 0 printing `LUMI ANIM PASS` with 9 ok — including the (e)
  `LumiSprite != null` assertion that proves sprite mode (the state checks
  alone pass in either mode); `test_crouch_slide` still 20 ok; full sweep at the
  Context baselines; EPICS acceptance update (the E3 item).

### Task 5 — art contract rows for crouch.png & slide.png
- **What:** the user-gated painted delivery spec for the two new states, doc-only.
- **Steps:** `docs/art-asset-contract.md` — the Lumi section header "(6 files)"
  → "(8 files)"; the Lumi table grows two `**new**`
  rows: `crouch.png` (tucked duck-walk pose, knees bent, head low) and
  `slide.png` (low stretched lean, cloak trailing), 384×384 recommended, same
  binding rules (feet on the bottom edge, facing right, consistent feet/eye
  lines); the delivery checklist grows to 23 numbered rows (renumber 7–21 → 9–23);
  "How delivery is verified" notes the honest remaps (crouch→land, slide→run
  until painted), that the loader is **currently** all-or-nothing over **8**
  Lumi files (until the E2 per-file loader lands — a delivery omitting
  crouch.png/slide.png keeps the whole set code-drawn), and extends the
  differ-from-remap conditional check to crouch/slide (once painted they must
  differ from their land/run remaps).
- **Files:** `docs/art-asset-contract.md`
- **Commit:** `docs(wonderland): add crouch and slide to the art asset contract`
- **Classification:** `gameplay` (doc-only; no visuals change).
- **Done-check:** `grep -c "crouch.png" docs/art-asset-contract.md` ≥ 2 (table +
  checklist); `grep -cE "^\| [0-9]+ \|" docs/art-asset-contract.md` = 23;
  `grep -c "land.png\|run.png" docs/art-asset-contract.md` ≥ 2 (the remap note);
  no code gates.
  **Implementation note (found during task 5):** the checklist at the worktree
  base holds **28** numbered rows, not 21 — this plan's count was stale (the
  round-3 prop rows 22–28 predate the worktree base). Applied as intent: the
  two Lumi rows inserted as 7–8, the old rows 7–28 renumbered **9–30**; the
  done-check count is therefore **30**, not 23.

### Merge prep (recorded after task 5, post-sweep)

The branch is complete — 6 commits, full 25-suite sweep green at HEAD
(`9c1f5dc`). The merge into `add-wonderland` is **blocked by the user's
uncommitted round-5 WIP** (a painted-assets delivery wiring the E2
per-file loader) on two files this branch also changes:
`scripts/lumi_visual.gd` and `tests/test_lumi_anim.gd`. The user chose
to commit their WIP first — merge after they say go. Facts for that
moment:

- `edf601d` (their newer commit at the time of writing) is disjoint from
  this branch's files — the merge itself is conflict-free against
  committed history; only the WIP blocks it.
- Their WIP (as seen pre-commit; re-read its committed shape at merge
  time) replaces the all-or-nothing loader with a per-file loader +
  `FRAME_REMAP` fallbacks (fall→jump, push→run) and paints
  `fall.png`/`push.png`. Reconciliation in `lumi_visual.gd`: both sides
  edit the header comment and `FRAME_PATHS` — extend their pattern to
  the two new states (`crouch`→`crouch.png`, `slide`→`slide.png`, with
  `FRAME_REMAP` entries crouch→land and slide→run as the honest
  fallback), and refresh the task-4 comment citing the all-or-nothing
  loader (their loader supersedes it). Their painted fall/push plus the
  remaps keep the sprite path fully active.
- `test_lumi_anim.gd`: this branch's (e)/(f) checks meet their added
  fall/push checks — different regions of the file; expect the suite's
  ok-count to grow past 9 once both land (their checks are
  informational, never "fixed" by us).
- After the merge: full sweep in the main checkout at the merged state,
  then remove the worktree (`worktree_remove`, force only if untracked
  import files remain).

## Edge cases already known

**Baked into the tasks:** releasing crouch under a low ceiling (the probed
forced-duck + auto-stand); slide→jump keeping momentum with the buffer/coyote
untouched (a blocked jump consumes the buffer — no delayed surprise); airborne
crouch as a no-op with landing re-evaluation; facing never flips mid-slide and
reversing input does nothing until the slide ends (deterministic); duck/slide
into a boulder as a momentum shove with no interlock; the ducked fireball's
muzzle clearance under a 24 px ceiling (the standing offset would despawn the
ball — decision 7); knockback/stomp-bounce during a slide (airborne exit →
standing arc, momentum kept); death/completion locks settling before any
crouch logic plus one lock-frame stand attempt; `revive()` clearing the slide
with a held Down re-ducking at the marker; determinism (pure `move_toward` —
pinned frame-exact by suite check (s)); delta-scaled integration throughout
(fixed 1/60 headless, frame-rate independent); the capsule only ever shrinks
on entry and grows only after the probed overlap check — no tunneling surface
introduced (slide speed ≤ run speed 230, the existing worst case).

**Flagged, not tasked:** ducking on a moving platform — the capsule bottom is
feet-anchored and unchanged, so the `AnimatableBody2D` carry is structurally
unaffected, and no carrier is placed in level 01 yet; add a ride check when a
round-3 placement puts a carrier over a crouch-relevant gap. Squash & stretch
punches through the crouch pose by composition (untouched — verified
`_compose_visual_scale` is pose-agnostic). Coyote from a ducked walk-off is the
normal standing fall (the exit rule stands her in the open). Fall-out while
ducked — the airborne exit rule stands her at the first free frame and the open
respawn markers settle the rest (sane by construction, no test). Stand-up
blocked adjacent to a boulder — the overlap check sees the boulder and keeps
Lumi low until she walks clear (sane by construction, no test).

## Open questions for the user

1. **Crouch-gated level geometry this round?** Verified: the StepsP1 underside
   (27 px gap, Zone 6) is the one crouch-only lane today — accidental, not
   deliberate, and harmless (no pinned trajectory crosses it; nothing gated is
   bypassed; gate bands reach the ground). Options: **(a) (Recommended, taken)
   movement-feel only this round** — the mechanic ships real and tested against
   a synthetic low ceiling; the accidental StepsP1 pass stays as-is; the
   backlog line records deliberate duck tunnels for a later round. (b) Add one
   tutorial duck-tunnel in the Intro Meadow (a ~24–28 px gap under a new
   platform, clear of every pinned trajectory — grows `test_level_flow`
   placements). (c) Fold a crouch gap into the pending round-3 Zone-6 rework
   (which already owns the StepsP1 lane) when those tasks land.
2. **Crouch while airborne?** **(a) (Recommended) No-op** — Down does nothing
   mid-air; landing re-evaluates. Cheapest, safest, matches the settled default.
   (b) Fast-fall — extra gravity while Down is held airborne (one new tunable +
   one suite check; a physics change to review).
3. **Slide steering?** **(a) (Recommended) None** — the slide is pure momentum +
   friction (honest to "no timers", trivially deterministic). (b) Holding the
   opposite direction brakes the slide faster (one tunable + one check).

## Verification plan

Run from the repo root (`/Users/dominic/repositories/hidden-champions`):

- **Formatting:** `gdformat <changed .gd files>` and `gdlint <changed .gd files>`
  in `games/wonderland/` — no diffs, no lints (the house per-task gate).
- **Import:** `godot --headless --path games/wonderland --import` — clean exit,
  no `ERROR:` lines (verified clean at HEAD this session).
- **Affected suites** (`--fixed-fps 60`, each exits 0 printing its PASS line,
  zero `SCRIPT ERROR`/`ERROR:`):
  - `godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_crouch_slide.gd`
    — NEW: `CROUCH SLIDE PASS`, 11 ok after task 2, 20 ok after task 3, run 3×
    (determinism), completes inside `--quit-after 900`.
  - `-s res://tests/test_player_movement.gd` — **stays 5 ok** (the pinned
    gamefeel checks; run after every task).
  - `-s res://tests/test_lumi_anim.gd` — 7 ok until task 4, then 9 ok.
- **Full sweep when a shared mechanic changes** (after tasks 2 and 3): all 22
  suites at the Context table's baselines — the crouch branch is input-gated, so
  no other suite's numbers move.
- **Smoke:** `godot --headless --path games/wonderland --quit-after 120 > /tmp/smoke.log 2>&1; echo $?`
  → 0 (the round-2 precedent; no `[ERROR]` lines in the log).

## Risks

- **Pinned movement checks:** the five `test_player_movement` checks must not
  change behavior — the crouch branch is dormant unless `crouch` is pressed
  (verified by the branch's input gate; re-run after every task).
- **Painted-path regression (the sharpest one):** adding `crouch`/`slide` to
  `FRAME_PATHS` with missing files would trip the all-or-nothing loader and
  silently revert all of Lumi to code-drawn. Mitigated in task 4 by remapping to
  existing PNGs (land/run) and pinned by the task-4 sprite-mode check asserting
  `LumiSprite` exists (the state checks alone pass in either visual mode).
- **Determinism:** no randomness enters the slide (pure `move_toward`); the
  stand-up query is stateless; suite check (s) pins frame-exact repeats.
- **Physics:** the capsule only shrinks without a check and only grows after the
  probed overlap check — no tunneling or push-out introduced; the feet anchor
  keeps floors, carries and the stomp classification byte-identical.
- **Sequence-break audit (verified, corrected):** every gate band reaches the
  ground (vine/thorn shapes 100 tall at node y 450, ground top 500) — no capsule
  size slips under a gate; `test_gates` 20 ok is untouched. No level geometry
  changes, so no placement test moves. **One crouch-only lane opens:** StepsP1's
  27 px underside (design doc Zone 6 gates it BY DESIGN) becomes passable
  crouched with 7 px spare — verified harmless: `test_traversal` (7 ok) hops
  *onto* the steps, no pinned trajectory crosses the underside, nothing gated
  is bypassed (Record6 still needs the climb; zone-7 gates still block). The
  task-1 design-doc note records the consequence for the Zone-6 rework.
- **Baseline honesty:** the two genuine changes are the new suite (11 → 20 ok)
  and `test_lumi_anim` (7 → 9); every other number stays exactly as the Context
  table, re-verified this session.
- **Web export:** no new assets, shaders or nodes beyond one disabled shape —
  the gl_compatibility path is unaffected.
- **The probe** (`probe_crouch_capsule.gd`) is a pre-implementation grounding
  artifact: after task 2 adds the real `CrouchShape` node it duplicates the node
  name and no longer reflects the shipped wiring — it stays in the plan directory
  as the verification record and must not be run against the post-task-2 player
  or moved into `tests/`.
