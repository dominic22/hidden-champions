# Wonderland — Wonder of Embers + fireball/torch puzzles

## Goal

Add the second wonder: grab the Embers flower, shoot straight-flying fireballs, burn
open the thorn-vine gate of the new "Bloomstone Path" puzzle and light torch stands
beyond it — integrated into level_01 past the Garden Gatekeeper, fully headless-tested.
Ticks the third README roadmap box (and two stale earlier ones).

## Non-goals

- No Frost/Breeze wonders; no fireball gravity, arc, or bounce (straight flight keeps
  torch aiming readable and headless assertions frame-exact — "puzzle keys first, powers second").
- No damage/enemy system — fireballs interact only with thorns, torches, and world geometry.
- No art pass or binary assets (code-drawn `_draw()` visuals, procedural `AudioStreamWAV` — repo convention).
- No changes to Strength/Gatekeeper behavior, HUD logic, or the test harness shape.

## Context (verified at HEAD ebf4b39, branch add-wonderland)

- `scripts/game_state.gd` — `active_wonder: StringName`, `start_wonder(wonder, duration)`,
  `end_wonder()`, countdown in `_process`, `wonder_started`/`wonder_ended` signals. Reused as-is.
- `scripts/audio.gd` — private `_build_chime(base_freq, duration, volume)` (16-bit PCM
  `AudioStreamWAV` + envelope loop), `play_pickup()`/`play_wonder()`, two players built in `_ready`.
- `scripts/player.gd` — polled input, exported tunables, `facing` (int ±1), `_punch_squash(target)`
  (kills the prior tween — safe to reuse for a recoil punch), wonder gate precedent in
  `_push_body` (`GameState.active_wonder == &"strength"`).
- `scripts/wonder_flower.gd` — exports `wonder_name: StringName = &"strength"`, `duration := 8.0`;
  `_draw()` hardcodes the golden look (glow line 22, `Palette.BERET_YELLOW` petals line 31,
  `TUNIC_CREAM` heart line 33); pickup via `body_entered` → `start_wonder` + `Audio.play_wonder()` + `queue_free()`.
- `scripts/level.gd` — `KILL_Y = 1200`; respawns player + group `boulder`.
- `scripts/gate.gd` — the collision-disable precedent: `set_deferred(&"disabled", true)` + tween, `is_open` idempotent flag.
- `scripts/palette.gd` — 7 consts (BERET_YELLOW…INK_DARK). Concept art (visuals/06 + 04, verified)
  gives the fire palette: crimson petals `#DC143C`, dark orange `#FF8C00`, flame gold `#FFD700`
  (fireball = gold core, orange-red halo; Embers flower = red→orange→gold gradient, hot center).
- `scenes/levels/level_01.tscn` — ground `Rect 3200×120` at (1500,560) → **top y=500, x −100..3100**;
  platforms (400,460)/(620,405)/(850,350); records (400,415)/(620,360)/(850,305);
  StrengthFlower (1900,464); Gatekeeper at (2150,0) → its ground spans 2100..2800, Gate at
  global x≈2550. Player capsule r=10 h=32 → standing origin y=484, so a muzzle at
  `(facing*16, −8)` puts the flight line at **y≈476** — the number all puzzle hitboxes below are sized to.
- `scenes/puzzle/garden_gatekeeper.tscn` + `scripts/garden_gatekeeper.gd` — the assembly pattern:
  Node2D script wires children in `_ready`, owns a `PuzzleGround` (700×120 at local (300,560), top y=500).
- Groups are declared in `.tscn` (`groups=["player"]`, `groups=["boulder"]`) — fireball/torch/thorns follow.
- Tests (`tests/*.gd`) — `extends SceneTree`, `_initialize() → await _run()`, autoloads via
  `root.get_node("GameState")`, input via `Input.action_press/release`, physics via
  `await physics_frame` under `--fixed-fps 60`; `_check(ok, msg)` + `_failures` helper
  (test_player_movement, test_strength_puzzle); PASS line + `quit(0)`/`quit(1)`.
  **Area2D detects a spawn-frame overlap on the next physics step** (proven: test_collectibles
  spawns a record overlapping the player → collected within 5 frames) — point-blank fireballs work.
- `project.godot` `[input]` — move_left/move_right/jump in the **editor's multi-line serialization**
  (uncommitted user re-serialization + default header on disk, plus the editor's removal of
  `window/stretch/aspect="keep"`). The new `shoot` block must be
  hand-written in that exact style, and its commit carries the user's re-serialization — see Task 3.
- README roadmap lines 60–62: the Prototype and Strength boxes are **also still unticked** — Task 6 ticks all three.
- `scripts/hud.gd` wonder label uses `String(active_wonder).capitalize()` → "Embers" renders automatically; no HUD change.
- **Decisions (settled by planner):**
  - Fireball = **Area2D with manual `_physics_process` translation** (constant velocity, no gravity,
    exported lifetime). RigidBody2D was rejected: bounces/settling are non-deterministic headless and
    can't be asserted frame-exactly. Spawn-frame wall overlap → despawn (per the Area2D fact above).
  - Routing by groups: fireball `body_entered` → pass through group `player`, group `thorns` →
    `body.burn()` + despawn, any other body → despawn; `area_entered` → group `torch` →
    `area.light()` + despawn, other areas (plinth, flower) → fly through. Collision stays on
    the repo-wide default layer 1/mask 1 — no `.tscn` overrides anywhere, and the player is
    excluded by the group check, never by the mask.
  - Fireball flies **straight, never falls**, lifetime 1.2 s × 420 px/s ≈ 504 px max → it can never
    reach `KILL_Y` (1200) → **no KILL_Y cleanup in level.gd** (avoids dead code; documented here).
  - Shooting without Embers is a **silent no-op** (leanest; no false affordance). Wonder is checked
    only at launch — fireballs already in flight survive `wonder_ended`.
  - Torches sit **beyond** the thorn gate: on the shared flight line (y≈476) a torch before the gate
    would intercept every shot aimed at the gate. Flow: burn gate → walk through → light 2 torches →
    vinyl record between them (existing collectible = the payoff, no new reward mechanic).
  - Flower parametrization keeps `wonder_name` as the single source of truth: a const
    `KIND_COLORS := {&"strength": …, &"embers": …}` table (petal/heart/glow), golden fallback.
    Strength visuals stay byte-identical (same draw calls, `Palette.BERET_YELLOW` still in the table).

## Task breakdown (one commit each; all `backend` — game code, no ui/ design cycle)

### Task 1 — parametrize the wonder flower by kind + fire palette
- Steps: add three consts to `scripts/palette.gd`: `EMBER_RED` `#DC143C`, `EMBER_ORANGE`
  `#FF8C00`, `FLAME_GOLD` `#FFD700` (format matches existing lines, hex comment).
  Refactor `scripts/wonder_flower.gd::_draw()` to take colors from a const table keyed by
  `wonder_name` (`&"strength"` → BERET_YELLOW petals, TUNIC_CREAM heart, the existing glow
  `(0.95, 0.85, 0.35, 0.25)` — identical output; `&"embers"` → EMBER_RED petals, FLAME_GOLD
  heart, fiery glow `(1.0, 0.45, 0.1, 0.3)`; fallback = strength). No scene changes.
  test_wonder.gd currently prints one combined PASS/FAILED (no `ok -` lines, no `_check`
  helper — only test_player_movement/test_strength_puzzle have one): first copy the
  `_check`/`_failures` helper into test_wonder.gd and convert the two existing checks,
  then add the third.
  Extend `tests/test_wonder.gd` with a third check after the existing two: spawn a player
  (player.tscn) and a flower instance with `wonder_name = &"embers"` overlapping it, await 5
  physics frames → `gs.active_wonder == &"embers"` (flower grants the wonder; queue_frees itself).
- Files: `games/wonderland/{scripts/palette.gd,scripts/wonder_flower.gd,tests/test_wonder.gd}`
- Commit: `feat(wonderland): parametrize wonder flower kinds`
- Done-check: test_wonder run (Verification plan command) exits 0 printing `WONDER PASS`
  including `ok - embers flower grants the embers wonder`; `grep EMBER_RED scripts/palette.gd`
  and `grep BERET_YELLOW scripts/wonder_flower.gd` both hit (strength look unchanged);
  format/lint + import gates clean.

### Task 2 — fireball projectile
- Steps: `scripts/fireball.gd` (extends Area2D) + `scenes/wonders/fireball.tscn`
  (Area2D `groups=["fireball"]`, CircleShape2D radius 6, script attached). Script:
  `@export var speed := 420.0`, `@export var lifetime := 1.2`, `var direction := Vector2.RIGHT`;
  collision layer/mask stay at the default 1/1 — every body/area in the repo (player, ground,
  boulder, gate, plinth, flower, record — verified in each `.tscn`) uses the same defaults, so
  the fireball's mask already sees walls/player/boulder via `body_entered` and
  torch/flower/record/plinth via `area_entered`; the player is excluded by the group check,
  NOT by the mask (player and walls share layer 1 — masking it out would blind the fireball
  to walls);
  `_physics_process`: `position += direction * speed * delta`, lifetime countdown → `queue_free()`;
  `_ready` connects `body_entered`/`area_entered`; routing per Decisions (pass through `player`
  bodies, `thorns` → `burn()`, `torch` areas → `light()`, other bodies → despawn, other areas → ignore).
  `_draw()`: FLAME_GOLD core (r 3), EMBER_ORANGE mid (r 5), EMBER_RED translucent halo (r 7),
  small flicker via `_process` + `queue_redraw` (pattern: flower bob). No audio here.
  New `tests/test_fireball.gd` (own ground strip StaticBody2D, pattern from test_player_movement):
  (a) spawn at (100,200) flying right → after 5 physics frames moved ≈35 px (check 20–60);
  (b) wall StaticBody2D at x=300 → fireball freed within a 120-frame guard;
  (c) no obstacles → freed between 70 and 90 physics frames (lifetime 1.2 s = 72 frames at fixed 60 fps + spawn step);
  (d) player at (200,234) in the path, fireball at (100,226) → passes through the player
  (still valid after passing) — no despawn on the shooter's own group.
- Files: `games/wonderland/{scripts/fireball.gd,scenes/wonders/fireball.tscn,tests/test_fireball.gd}`
- Commit: `feat(wonderland): add fireball projectile`
- Done-check: test_fireball run exits 0 printing `FIREBALL PASS` with 4 `ok -` lines;
  `grep '"fireball"' scenes/wonders/fireball.tscn` hits; import gate clean; smoke gate clean.

### Task 3 — shoot action + player firing (touches project.godot — read the caution)
- Steps: player gets `@export var shoot_cooldown := 0.35`, `@export var muzzle_offset :=
  Vector2(16.0, -8.0)`, `const FIREBALL_SCENE := preload("res://scenes/wonders/fireball.tscn")`,
  `_shoot_timer` decremented in `_physics_process`; when `Input.is_action_just_pressed(&"shoot")`
  and `GameState.active_wonder == &"embers"` and timer ≤ 0: reset timer, instantiate, add to
  `get_parent()`, set `global_position = global_position + Vector2(muzzle_offset.x * facing, muzzle_offset.y)`
  and `direction = Vector2(facing, 0)`, `Audio.play_fireball()`, `_punch_squash(0.12)` recoil
  (reuses the tween-killing helper). Extend `scripts/audio.gd` with `_build_whoosh()` (noise
  burst, rise-fall envelope, ~0.18 s — same encode_s16 loop shape as `_build_chime`) +
  `play_fireball()` on a third player built in `_ready`. Add the `shoot` action to
  `project.godot` `[input]` **hand-written in the existing multi-line serialization**: key X
  (`InputEventKey`, `physical_keycode": 88`, `unicode": 120`, same property order as the
  move_left block) + `InputEventJoypadButton` `button_index": 1` (gamepad B), appended after `jump`.
  New `tests/test_shoot.gd`: player on a ground strip, `gs = root.get_node("GameState")`;
  (a) press `shoot` without a wonder → `get_nodes_in_group("fireball")` stays empty;
  (b) `gs.start_wonder(&"embers", 30.0)` → press `shoot` → exactly 1 fireball, at
  `player.x + ~16` moving right; (c) immediate second press → still 1 (cooldown), wait
  24 frames + press → 2 alive at once; (d) `move_left` held 2 frames → release → shoot →
  fireball spawns left of the player moving left (facing flip respected).
- **Caution (project.godot)**: the file on disk carries the user's uncommitted editor
  re-serialization (multi-line input format + default header + the editor's removal of
  `window/stretch/aspect="keep"` — a behavior change that rides along). Before committing, show the
  user `git diff games/wonderland/project.godot` and confirm the re-serialization rides along
  in this commit; the hand-written `shoot` block must match the on-disk style so the diff is
  re-serialization (pre-existing) + one new action block only.
- Files: `games/wonderland/{project.godot,scripts/player.gd,scripts/audio.gd,tests/test_shoot.gd}`
- Commit: `feat(wonderland): shoot fireballs while Embers is active`
- Done-check: test_shoot run exits 0 printing `SHOOT PASS` with 4 `ok -` lines;
  `grep -A2 '^shoot={' project.godot` shows the action and `grep 'physical_keycode": 88' project.godot`
  hits (key X); `grep play_fireball scripts/audio.gd`
  and `grep active_wonder.*embers scripts/player.gd` hit; format/lint + import + smoke gates clean.

### Task 4 — burnable thorn-vine gate + flame audio
- Steps: `scripts/thorn_gate.gd` (extends StaticBody2D, mirrors gate.gd): `signal burned`,
  `var is_burned := false`; `burn()` idempotent → `is_burned = true`,
  `_collision.set_deferred(&"disabled", true)` (overlap-safe, gate.gd precedent),
  `Audio.play_flame()`, tween `modulate:a → 0.0` over 0.4 s then `visible = false`.
  `_draw()`: 3 twisted vine strands (sinuous `draw_line` chains / circles, BOOT_BROWN base),
  INK_DARK thorn spikes, sparse EMBER_ORANGE translucent dots hinting flammability.
  `scenes/puzzle/thorn_gate.tscn`: StaticBody2D `groups=["thorns"]`, RectangleShape2D 36×100,
  script attached. Extend `scripts/audio.gd` with `_build_crackle()` (sparse random impulses
  × decay envelope, ~0.3 s) + `play_flame()` on a fourth player. New
  `tests/test_embers_puzzle.gd` (ground strip, thorn gate at (400,200) standing on ground top 250):
  (a) player from (300,234) holds `move_right` 60 frames → stops left of the gate (x < 380);
  (b) fireball spawned at (250,226) flying right → gate `is_burned`, collision shape disabled,
  and after ~40 frames `modulate.a < 0.1` (fade tween runs headless); then a second fireball
  into the burned gate → `is_burned` stays true (idempotent burn, mirrors torch check (e));
  (c) player holds `move_right` 90 frames from (300,234) → passes through (x > 430).
- Files: `games/wonderland/{scripts/thorn_gate.gd,scenes/puzzle/thorn_gate.tscn,scripts/audio.gd,tests/test_embers_puzzle.gd}`
- Commit: `feat(wonderland): add burnable thorn-vine gate`
- Done-check: test_embers_puzzle run exits 0 printing `EMBERS PUZZLE PASS` with 3 `ok -` lines;
  `grep '"thorns"' scenes/puzzle/thorn_gate.tscn` and `grep play_flame scripts/audio.gd` hit;
  gates clean.

### Task 5 — lightable torch stands
- Steps: `scripts/torch.gd` (extends Area2D): `signal lit`, `var is_lit := false`; `light()`
  idempotent → `is_lit = true`, `Audio.play_flame()` (reuse — same clip as thorn burn),
  `queue_redraw()`; `_process` flicker wobble while lit (sin on `_time`, flower-bob pattern).
  `_draw()`: mossy stone pedestal (BOOT_BROWN + SAGE_GREEN moss per concept 06), lantern cup;
  unlit → INK_DARK embers; lit → FLAME_GOLD flame + EMBER_ORANGE glow circle.
  `scenes/puzzle/torch.tscn`: Area2D `groups=["torch"]`, CircleShape2D **radius 14** centered
  at the flame (~30 px above ground contact → flight line y≈476 lands inside), script attached.
  Extend `tests/test_embers_puzzle.gd`: (d) torch at (550,220) on the ground, fireball spawned
  at (450,226) → torch `is_lit`, `lit` fired exactly once, fireball freed;
  (e) second fireball at the lit torch → `is_lit` stays true, `lit` count still 1 (idempotent).
- Files: `games/wonderland/{scripts/torch.gd,scenes/puzzle/torch.tscn,tests/test_embers_puzzle.gd}`
- Commit: `feat(wonderland): add lightable torch stands`
- Done-check: test_embers_puzzle run exits 0 printing `EMBERS PUZZLE PASS` with 5 `ok -` lines;
  `grep '"torch"' scenes/puzzle/torch.tscn` hits; gates clean.

### Task 6 — Bloomstone Path assembly + level integration + README
- Steps: `scripts/bloomstone_path.gd` (extends Node2D, doc-comment header referencing
  visuals/06-puzzle-embers.png — no wiring needed, children self-react to fireballs) +
  `scenes/puzzle/bloomstone_path.tscn` (mirror garden_gatekeeper.tscn structure):
  PuzzleGround StaticBody2D local (400,560) rect 900×120 (top y=500); ThornGate local
  (400,450); TorchLeft local (520,470); TorchRight local (600,470). Integrate into
  `scenes/levels/level_01.tscn`: instance `BloomstonePath` at (2750,0) (ground spans
  2700..3600, thorn gate at global x≈3150, torches at 3270/3350); `EmbersFlower` instance of
  wonder_flower.tscn at (2900,464) with `wonder_name = &"embers"`; `Record4` at (3310,460)
  between the torches (existing vinyl = puzzle payoff). Extend `tests/test_embers_puzzle.gd`:
  (f) instantiate bloomstone_path.tscn + player with `gs.start_wonder(&"embers", 30.0)` left of
  the gate → press shoot → gate `is_burned`; reposition player past the gate facing a torch →
  shoot → torch `is_lit` (assembly geometry end-to-end). Update `README.md`: tick all three
  roadmap boxes (Prototype, Strength, Embers — the first two are stale-unticked).
- Files: `games/wonderland/{scripts/bloomstone_path.gd,scenes/puzzle/bloomstone_path.tscn,scenes/levels/level_01.tscn,tests/test_embers_puzzle.gd,README.md}`
- Commit: `feat(wonderland): add Bloomstone Path embers puzzle`
- Done-check: test_embers_puzzle run exits 0 printing `EMBERS PUZZLE PASS` with 6 `ok -` lines;
  the full suite (all 8 test files) each exit 0 printing their PASS line; level smoke
  (`--quit-after 240`, positional level_01 scene) clean; `grep BloomstonePath scenes/levels/level_01.tscn`,
  `grep 'wonder_name = &"embers"' scenes/levels/level_01.tscn`, `grep -c '\[x\]' README.md` → 3.

## Edge cases already known

- **Fireball vs boulder/plinth**: boulder (RigidBody2D) → `body_entered` → plain despawn,
  Area2D exerts no force; plinth (Area2D) → `area_entered` → not group `torch` → flies through. Baked into Task 2 routing.
- **Point-blank wall shot**: muzzle offset (facing×16, −8) spawns outside the player capsule;
  if that spot is inside a wall — including pressed against the thorn gate — Area2D reports the
  spawn-frame overlap on the next physics step → the gate burns (or the fireball despawns on a
  plain wall) frame 1 (same mechanism test_collectibles already proves). No crash path.
- **Self-hit / other players**: bodies in group `player` are ignored by the fireball — a
  fireball can never despawn on its shooter (Task 2 check (d)).
- **Wonder expiry mid-flight**: launched fireballs keep flying to hit or expire; the wonder
  is only checked at launch (deliberate — no per-frame GameState coupling).
- **Thorn burn while the player overlaps the gate collision**: `set_deferred(&"disabled", true)`
  (gate.gd precedent) — disabling inside an overlap is safe, never traps or teleports anyone.
- **Multiple fireballs alive**: no shared state; cooldown 0.35 s vs lifetime 1.2 s bounds ~4
  alive; Task 3 check (c) pins two alive at once.
- **KILL_Y for fireballs**: unreachable — fireballs fly straight (no gravity) and are lifetime-
  bounded (≈504 px), so no level.gd cleanup is added (documented decision, no dead code).
- **Wonder timer ending before the puzzle is solved**: thorns burn all-or-nothing in one hit and
  stay burned (like gate.is_open); the flower is single-use exactly like the existing strength
  flower — the embers flower sits ~250 px from its gate (≈1.1 s walk, 8 s duration), keeping
  the existing soft-lock risk profile unchanged. Flagged in Risks, not redesigned here.
- **Torch intercepts the flight line**: torches sit beyond the thorn gate so a standing shot
  always reaches the gate first; lighting order after burning is free. Pinned by Task 6 check (f).
- **Input action serialization**: `shoot` hand-written in the editor's current multi-line format
  (Task 3) so `--import`/editor runs cause no churn; commit carries the user's pre-existing
  re-serialization (header + input format + the `window/stretch/aspect="keep"` removal) —
  flagged for user sign-off before committing.
- **Missing action**: `is_action_just_pressed(&"shoot")` on an action that doesn't exist pushes
  an engine error — Task 3 adds the action in the same commit that first polls it, and no
  earlier task references it (ordering guarantees no test hits the error).
- **Headless determinism**: no RigidBody2D anywhere in the embers path; all movement is
  `position +=` under `--fixed-fps 60`; tweens (squash, thorn fade) are main-loop driven and
  run headless (proven by the existing gate/squash assertions).

## Open questions for the user

1. **Shoot keybinding** — plan default: keyboard **X** (physical keycode 88) + gamepad **B**
   (button 1, the classic "A jumps, B fires" layout; A is already jump). Alternatives: J or F
   on keyboard, gamepad X or right-shoulder. Say the word and Task 3 uses it instead.
2. **Torch payoff** — plan default: the two torches are ambience/lighting moments (README's
   "puzzle keys first"), with the existing vinyl record past the gate as the puzzle's reward.
   Alternative: lighting both torches unlocks something extra (e.g., a hidden record or a
   glowing bloomstone door) — that would add a small gating mechanic to the assembly. Keep
   default or name the bonus?

## Verification plan (all commands from repo root; gates run after every task that touches the listed area)

- Format/lint (every task touching `.gd`): `PATH="$HOME/.local/bin:$PATH" gdformat
  games/wonderland/scripts games/wonderland/tests` (write mode; non-zero exit = parse failure,
  doubling as the parse gate) then `PATH="$HOME/.local/bin:$PATH" gdlint games/wonderland/scripts
  games/wonderland/tests` → exit 0; `git diff --stat` shows only intended files reformatted.
- Import (every task adding scripts/scenes): `godot --headless --path games/wonderland --import`
  → exit 0; commit new `.uid` files next to their scripts; `.godot/` stays ignored.
- Smoke (every task): `set -o pipefail; godot --headless --path games/wonderland --fixed-fps 60
  --quit-after 120 2>&1 | tee "$TMPDIR/wl-smoke.log"` → exit 0 AND
  `! grep -qE '^(SCRIPT ERROR|ERROR):' "$TMPDIR/wl-smoke.log"` (headless exit codes lie —
  the grep is the real gate); after Task 6 also the level variant with positional
  `res://scenes/levels/level_01.tscn --quit-after 240`.
- Behavior (per task): `godot --headless --path games/wonderland --fixed-fps 60 --quit-after 600
  -s res://tests/<name>.gd` → exit 0 AND its `… PASS` line in output (`--quit-after 600` is the
  watchdog so a never-fired signal fails the PASS grep instead of hanging). Full suite = all of:
  test_player_movement, test_level, test_collectibles, test_wonder, test_strength_puzzle,
  test_fireball, test_shoot, test_embers_puzzle.
- Manual QA (user only, not a done-check): run the level, feel the shoot cooldown and the
  burn-away moment.

## Risks

- **project.godot carries an uncommitted user edit** — Task 3's commit includes the editor
  re-serialization AND the pre-existing removal of `window/stretch/aspect="keep"` (a real
  display-behavior change the user must knowingly ship); mitigated by the explicit user
  sign-off step and by hand-matching the
  serialization style so the diff is exactly: re-serialization + `shoot` block.
- **Flight-line geometry is load-bearing**: all hitboxes (thorn gate y-span, torch circle
  radius/height) are sized against the fixed muzzle line (y≈476); moving the muzzle offset or
  torch height later breaks hits silently — pinned by test_embers_puzzle checks (b)/(d)/(f).
- **Physics rethink temptation**: switching fireballs to RigidBody2D later would break every
  frame-exact test in this plan — the Area2D/manual-translation choice is deliberate and pinned
  by test_fireball.
- **Backward compatibility**: flower refactor must leave strength visuals byte-identical
  (grep-checked) and default `wonder_name = &"strength"` untouched — level_01's StrengthFlower
  sets neither property, so it must keep working with zero scene edits (covered by the full
  suite in Task 6 and test_wonder's strength checks in Task 1).
- **Soft-lock parity**: single-use wonder flowers (pre-existing design) can strand a player
  who wastes the embers duration; unchanged by this milestone, noted for a future
  flower-respawn decision.
- **Scope creep**: fireball-vs-everything interactions (melt ice, punch walls) are Frost/later
  roadmap work — the routing table deliberately handles only thorns/torches/world.
