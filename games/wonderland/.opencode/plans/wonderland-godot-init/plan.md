# Wonderland — initial Godot game (gamefeel, level, Strength wonder)

## Goal

Scaffold a Godot 4.8 GDScript project at `games/wonderland/` and build the initial
playable slice: gamefeel-first player movement, one code-drawn test level with
camera/parallax/vinyl collectibles, the wonder system with the Strength pickup,
and the "Garden Gatekeeper" boulder puzzle from `visuals/05-puzzle-strength.png`.
All visuals are drawn in code (no binary assets); every task verifies headless.

## Non-goals

- No real sprites or textures (no binary assets committed — painterly art is a
  later roadmap pass per `games/wonderland/README.md`). One code-generated
  pickup chime IS in scope (user-approved at plan gate — see Decisions).
- No Embers/Frost/Breeze wonders (user-approved at plan gate: Strength only)
- No web export *build* — Web export preset is configured only; export templates
  are NOT downloaded during verification
- No menus/title screen/save system/multiple levels (boots straight into level 01)
- No modification of `visuals/*.png`

## Context (verified)

- `games/wonderland/` contains only `README.md` and `visuals/` — 9 top-level concept
  PNGs plus `pass-1-storybook/` and `rejects/` subfolders (26 PNGs total). No Godot
  files exist anywhere in the repo (glob `**/project.godot`, `**/*.gd` → none).
- README roadmap: gamefeel first → Strength wonder → Embers → art pass → audio →
  vertical slice. Its Tech Stack section is still "TBD — Godot 4 / Phaser / Bevy";
  Task 2 records the Godot 4.8 decision there.
- Lumi concept (`visuals/02-hero.png`): mustard-yellow beret `#E6B800` with a small
  leaf sprout, olive-green cloak `#5C7A41` with a wooden clover button, cream tunic
  `#F5F0E3`, brown boots `#8B5E3C`, sage green `#7A9E74`, blush pink `#F2CFC0`.
  Chibi proportions (head ≈ 1/3 of height), carried wooden staff with a tulip bud.
- Strength puzzle (`visuals/05-puzzle-strength.png`, "Garden Gatekeeper"): player
  pushes a mossy round boulder from the left onto a low glowing rune plinth; the
  settled boulder makes the plinth glow and a vine-covered gate opens rightward.
  The boulder shows a golden aura while Strength is active.
- Root `.gitignore` currently: `node_modules/`, `web/node_modules/`, `web/.next/`,
  `web/out/`, `billionairs-data`. No `builds/` directory exists anywhere in the repo
  today, so a repo-global `builds/` entry is safe.
- `games/downfall/AGENTS.md` is a Next.js-generated editor block — nothing to mirror.
  No games-level AGENTS.md convention exists yet.
- Godot 4.8-stable (2026-12-10) is the latest stable; 4.9 is dev-only. Homebrew ships
  it as a **cask only** (no formula): `brew install --cask godot` → `/Applications/Godot.app`
  plus a `godot` symlink into `$HOMEBREW_PREFIX/bin` (cask `binary` stanza, macOS ≥ 13).
  So headless commands are simply `godot …` on PATH.
- Headless CLI (verified against 4.x docs + godot PR #90431):
  `--headless --path <dir> --import` (implies editor+quit; builds `.godot/`; writes
  missing `.uid` files), `--quit-after N` (quits after N main-loop iterations; counts
  process frames — pair with `--fixed-fps 60` for determinism), `-s res://x.gd` runs
  a `SceneTree` script (our test harness), positional scene path runs a specific scene.
  Under `-s`, autoload NODES are still instanced into the tree root, but the `-s`
  script is compiled *before* autoload globals register — a bare `GameState`
  identifier inside a test script is a compile error (`Identifier not found`).
  Tests resolve it at runtime via `root.get_node("GameState")` (relative name —
  absolute `/root/…` paths fail from outside the active scene); runtime-loaded game
  scripts (player, vinyl, hud, boulder) compile after registration and use the bare
  name normally.
- **Critical gotcha**: headless runs exit 0 even when scripts error at runtime, so
  every smoke check must grep the output for `SCRIPT ERROR`/`ERROR:` in addition to
  the exit code. (`--check-only` has an unreliable exit code — not used as a gate.)
- `--import` writes `.uid` files next to scripts (Godot 4.4+): these are source —
  commit them. `.godot/` is cache — ignore it, never commit it.

## Decisions (settled by launcher + planner)

- Godot 4.8 stable, GDScript (not C# — no web export), `gl_compatibility` renderer
  (`renderer/rendering_method="gl_compatibility"`) set up front so the web path
  stays open; 1280×720, stretch `canvas_items`/`keep`; default texture filtering.
- Placeholder visuals drawn in code via `_draw()` primitives using a
  `class_name Palette` of concept-art color constants. No `.png`/`.svg` committed.
- Player: `CharacterBody2D`. Boulder: `RigidBody2D` pushed explicitly (Godot 4's
  `move_and_slide` does NOT push rigid bodies — the player applies a
  velocity/impulse to the boulder on slide contact, scaled by Strength).
- One autoload: `GameState` (records count, active wonder + remaining seconds,
  signals `record_collected` / `wonder_started` / `wonder_ended`). HUD listens.
- Test harness: zero-dependency `SceneTree` scripts in `res://tests/`, stepping
  physics via `await physics_frame` (deterministic, no wall clock). No GUT addon.
- Folder layout: `scenes/{player,levels,collectibles,wonders,puzzle}/`, `scripts/`,
  `tests/`, `assets/` (empty for now), `builds/` (export output, ignored).
- Root `.gitignore` gains the generic entries `.godot/`, `*.tmp`, `builds/`.
- A `.gdignore` file goes in `games/wonderland/visuals/` so the editor never imports
  the concept PNGs (they are references, not game assets). `.gdignore` excludes the
  whole subtree, so the single file covers `pass-1-storybook/` and `rejects/` too.
- Gamefeel constants (tunable, exported on the player script): run speed 230 px/s,
  accel 1800, decel 2200, gravity 1500, jump velocity −450, coyote time 0.12 s,
  jump buffer 0.15 s, jump-cut multiplier 0.5 on early release.
- Audio (user-approved at plan gate): one code-generated pickup chime, no binary
  assets. An `Audio` autoload builds small `AudioStreamWAV` clips in `_ready`
  (16-bit PCM sine blips with a decay envelope — two pitches: record / wonder)
  and plays them via `AudioStreamPlayer`s. `AudioStreamGenerator` was the plan-gate
  phrasing; AudioStreamWAV suits one-shot blips better (a generator stream needs
  per-frame buffer pushes — it's for live/continuous audio). Headless runs use the
  Dummy audio driver: players play silently, no errors — audio never breaks the
  smoke gates.

## Task breakdown (one commit each; all `backend` — game code, no `ui/` design cycle)

### Task 1 — Godot tooling + ignore entries
- Steps: `brew install --cask godot`; confirm `godot --version` prints `4.8.stable…`
  (if macOS blocks the binary: `xattr -dr com.apple.quarantine /Applications/Godot.app`).
  `pipx install "gdtoolkit==4.*"` for `gdformat`/`gdlint`/`gdparse` (GDScript
  formatter/linter/parser — the black/isort analogue; pin `==4.*` per gdtoolkit docs,
  since 3.x targets Godot 3 syntax; no Python/JS in this game, so nothing else applies).
  Add to root `.gitignore`: `.godot/`, `*.tmp`, `builds/`.
- Files: `.gitignore`
- Done-check: `godot --version` exits 0 printing `4.8.stable`; `command -v gdformat`
  exits 0; `git check-ignore games/wonderland/.godot/x games/wonderland/builds/web/x
  games/wonderland/foo.tmp` lists all three paths (exit 0).
- Commit: `chore(wonderland): install Godot tooling and ignore engine artifacts`

### Task 2 — project scaffold
- Steps: create `games/wonderland/project.godot` (config_version 5,
  `config/name="Wonderland"`, `config/features=PackedStringArray("4.8",
  "GL Compatibility")`, main scene `res://scenes/main.tscn`, viewport 1280×720,
  stretch mode `canvas_items` aspect `keep`,
  `renderer/rendering_method="gl_compatibility"`). Create
  `games/wonderland/export_presets.cfg` with a `Web` preset
  (`platform="Web"`, gl_compatibility variant) — config only, no template download.
  Create folder skeleton: `scenes/{player,levels,collectibles,wonders,puzzle}`,
  `scripts/`, `tests/`, `assets/`, `builds/` (builds/ stays empty+ignored; others get
  real files in later tasks — no `.gitkeep` clutter; note git does not track empty
  directories, so `assets/`/`builds/` exist on disk only until real files land).
  `scenes/main.tscn`: a Node2D
  root with a CanvasLayer + Label "Wonderland scaffold OK". Add
  `visuals/.gdignore`. Update `README.md` Tech Stack section: Godot 4.8 + GDScript,
  desktop dev + web export path, placeholder-art approach, headless verification
  commands.
- Files: `games/wonderland/{project.godot,export_presets.cfg,scenes/main.tscn,
  visuals/.gdignore,README.md}`
- Done-check: `godot --headless --path games/wonderland --import` exits 0 and
  creates `games/wonderland/.godot/`; `godot --headless --path games/wonderland
  --quit-after 30` exits 0 with no `SCRIPT ERROR`/`ERROR:` in output; grep confirms
  `viewport_width=1280`, `viewport_height=720`, `"GL Compatibility"`,
  `run/main_scene` in project.godot, `platform="Web"` in export_presets.cfg, and
  `Godot 4.8` in README.md.
- Commit: `feat(wonderland): scaffold Godot 4.8 project`

### Task 3 — player movement with gamefeel
- Steps: define input actions in `project.godot` `[input]` (Godot-4 serialization:
  `move_left={ "deadzone": 0.5, "events": [Object(InputEventKey,…,"physical_keycode":…)] }`
  — use physical keycodes): `move_left` (A, ←, joypad
  axis 0 −), `move_right` (D, →, axis 0 +), `jump` (Space, joypad button 0).
  `scenes/player/player.tscn`: `CharacterBody2D` + `CollisionShape2D` (capsule) +
  a plain `ColorRect` debug body (replaced in Task 4); add the root node to the
  `player` group (Tasks 6–8 gate `body_entered` on it). `scripts/player.gd` — input
  is **polled** (`Input.get_axis` / `Input.is_action_just_pressed`), never via
  `_input`/`_unhandled_input`, because the tests drive input with
  `Input.action_press`, which flips action state without dispatching InputEvents:
  accel/decel run, gravity, jump with coyote time, jump buffering, variable jump
  height (cut on release), facing flip. Exported tunables per Decisions.
  `tests/test_player_movement.gd` (extends SceneTree): load player.tscn onto ground
  StaticBody2D; (a) hold `move_right` → `velocity.x > 100` within 30 physics frames;
  (b) press `jump` on ground → `velocity.y < 0`; (c) step off a ledge, wait 0.08 s,
  press jump → still jumps (coyote); (d) press jump 0.1 s before landing → jumps on
  landing (buffer). Print `PLAYER MOVEMENT PASS`, `quit(0)`, `quit(1)` on failure.
- Files: `games/wonderland/{project.godot,scenes/player/player.tscn,
  scripts/player.gd,tests/test_player_movement.gd}`
- Done-check: `godot --headless --path games/wonderland --import` exits 0;
  `godot --headless --path games/wonderland --fixed-fps 60 -s
  res://tests/test_player_movement.gd` exits 0 and its output contains
  `PLAYER MOVEMENT PASS`; grep shows `move_left`/`move_right`/`jump` in
  project.godot's `[input]` section.
- Commit: `feat(wonderland): add player movement with gamefeel`

### Task 4 — placeholder Lumi + squash & stretch
- Steps: `scripts/palette.gd` (`class_name Palette`, const colors from Context).
  `scripts/lumi_visual.gd` (Node2D, `_draw()`): stacked shapes — beret circle
  `#E6B800` + leaf sprout, cream face `#F5F0E3` with eye dots + blush `#F2CFC0`,
  olive cloak trapezoid `#5C7A41` + wooden button `#8B5E3C`, brown boots; chibi
  proportions per concept. Replace the player's ColorRect with this node; add
  squash (scale y<1, x>1) on land and stretch on jump via a short tween, facing
  flip handled on the visual node. Add a visual assertion to
  `tests/test_player_movement.gd`: after a simulated jump the visual node's
  scale differs from `Vector2.ONE` within a few frames.
- Files: `games/wonderland/{scripts/palette.gd,scripts/lumi_visual.gd,
  scenes/player/player.tscn,scripts/player.gd,tests/test_player_movement.gd}`
- Done-check: import exits 0; the Task-3 test command still exits 0 with
  `PLAYER MOVEMENT PASS`; smoke `godot --headless --path games/wonderland
  --quit-after 60` has no `SCRIPT ERROR`/`ERROR:`; grep finds `class_name Palette`
  and `E6B800` in scripts/.
- Commit: `feat(wonderland): draw placeholder Lumi with squash and stretch`

### Task 5 — test level: terrain, camera, parallax, respawn
- Steps: `scenes/levels/level_01.tscn`: code-drawn terrain — ground strip + 3
  floating platforms, each `StaticBody2D` + `CollisionShape2D` + a
  `scripts/terrain_visual.gd` (Node2D, `_draw()` grass-top `#7A9E74` over earth
  `#8B5E3C`); spawn point with the player instance; `Camera2D` child of the player
  with `position_smoothing_enabled`; `ParallaxBackground` with gradient sky
  (GradientTexture2D rect) + two far hill layers (Polygon2D, parallax scale 0.2/0.4).
  `scripts/level.gd`: `KILL_Y` respawn — when player's `global_position.y > KILL_Y`
  reposition to spawn, zero the player's velocity, and call the camera's
  `reset_smoothing()` so the respawn teleport doesn't swoosh the smoothed camera
  across the level. `scenes/main.tscn` now instances `level_01.tscn`.
  `tests/test_level.gd`: load level_01, set player below `KILL_Y`, await 5 physics
  frames, assert player back at spawn; print `LEVEL PASS`.
- Files: `games/wonderland/{scenes/levels/level_01.tscn,scenes/main.tscn,
  scripts/terrain_visual.gd,scripts/level.gd,tests/test_level.gd}`
- Done-check: `godot --headless --path games/wonderland --fixed-fps 60 -s
  res://tests/test_level.gd` exits 0 printing `LEVEL PASS`; scene smoke
  `godot --headless --path games/wonderland res://scenes/levels/level_01.tscn
  --quit-after 120` exits 0 with no `SCRIPT ERROR`/`ERROR:`; grep finds
  `position_smoothing` in the level scene and `KILL_Y` in level.gd.
- Commit: `feat(wonderland): add test level with camera, parallax and respawn`

### Task 6 — vinyl collectibles + HUD counter + pickup chime
- Steps: `scripts/game_state.gd` autoload (`GameState`): `records: int`,
  `collect_record()`, signal `record_collected`; register in project.godot
  `[autoload]`. `scripts/audio.gd` autoload (`Audio`): build the two
  `AudioStreamWAV` chimes in `_ready` (see Decisions), expose
  `play_pickup()` / `play_wonder()`; register in `[autoload]` (order:
  GameState, then Audio). `scenes/collectibles/vinyl_record.tscn` +
  `scripts/vinyl_record.gd`:
  `Area2D` + circle collision + `_draw()` black disc with palette center label,
  gentle bob via `_process`; on `body_entered` with player group →
  `GameState.collect_record()` + `Audio.play_pickup()` + `queue_free()`.
  `scripts/hud.gd` + CanvasLayer in main.tscn: Label `Records: N` bound to the
  signal; place 3 records in level_01. `tests/test_collectibles.gd`: resolve the
  autoload as `var gs := root.get_node("GameState")` (never a bare `GameState`
  identifier in `-s` scripts — see Context), spawn a record overlapping the
  player, await 5 physics frames, assert `gs.records == 1`, the record node freed,
  and HUD label text contains `1`; print `COLLECTIBLES PASS`.
- Files: `games/wonderland/{project.godot,scripts/game_state.gd,scripts/audio.gd,
  scenes/collectibles/vinyl_record.tscn,scripts/vinyl_record.gd,scripts/hud.gd,
  scenes/main.tscn,scenes/levels/level_01.tscn,tests/test_collectibles.gd}`
- Done-check: `godot --headless --path games/wonderland --fixed-fps 60 -s
  res://tests/test_collectibles.gd` exits 0 printing `COLLECTIBLES PASS`; grep
  shows `GameState="*res://scripts/game_state.gd"` AND
  `Audio="*res://scripts/audio.gd"` in project.godot's `[autoload]` section;
  grep finds `AudioStreamWAV` in scripts/audio.gd; level smoke (Task-5 command)
  still clean.
- Commit: `feat(wonderland): add vinyl collectibles with HUD counter`

### Task 7 — wonder system + Strength pickup
- Steps: extend `game_state.gd`: `active_wonder: StringName`, `wonder_remaining:
  float`, `start_wonder(name, duration)`, signals `wonder_started`/`wonder_ended`,
  countdown in `_process`. `scenes/wonders/wonder_flower.tscn` +
  `scripts/wonder_flower.gd`: `Area2D`, `_draw()` golden flower (petal circles
  `#E6B800`, stem `#7A9E74`) with a soft glow circle; exported `wonder_name`
  (default `&"strength"`) + `duration` (default 8 s); on player `body_entered` →
  `GameState.start_wonder(...)`, `Audio.play_wonder()`, sparkle flash,
  `queue_free()`. HUD: while a wonder
  is active show `Strength — 7.3s` label, hide on `wonder_ended`. Place one flower
  in level_01 before the puzzle area (Task 8 adds the puzzle).
  `tests/test_wonder.gd` (autoload via `root.get_node("GameState")`, as in Task 6):
  call `gs.start_wonder(&"strength", 0.5)`, assert active + signal fired; step past
  0.5 s of physics frames, assert inactive and `wonder_ended` fired exactly once;
  print `WONDER PASS`.
- Files: `games/wonderland/{scripts/game_state.gd,scenes/wonders/wonder_flower.tscn,
  scripts/wonder_flower.gd,scripts/hud.gd,scenes/main.tscn,
  scenes/levels/level_01.tscn,tests/test_wonder.gd}`
- Done-check: `godot --headless --path games/wonderland --fixed-fps 60 -s
  res://tests/test_wonder.gd` exits 0 printing `WONDER PASS`; level smoke
  (Task-5 command) still exits 0 clean; grep finds `wonder_started` in game_state.gd.
- Commit: `feat(wonderland): add wonder system with Strength pickup`

### Task 8 — Garden Gatekeeper boulder puzzle
- Steps: `scenes/puzzle/boulder.tscn` + `scripts/boulder.gd`: `RigidBody2D`,
  circle collision, `_draw()` gray-brown circle with moss blobs `#7A9E74`,
  high mass, angular damping; golden aura circle drawn while
  `GameState.active_wonder == &"strength"` (per concept 05). Player push
  (in player.gd): on `get_slide_collision` with the boulder, without Strength
  apply a negligible nudge; with Strength blend `boulder.linear_velocity.x`
  toward `facing * 140`. Tune the boulder's mass/friction against the push
  magnitudes: the Strength push must beat static friction (test (a) moves it)
  while the no-Strength nudge must stay below it (test (b) ≈ 0) — the friction
  impulse per step is ≈ `friction × mass × gravity / 60`. `scenes/puzzle/plinth.tscn` + `scripts/plinth.gd`:
  `Area2D` detecting the boulder; emits `solved` when the boulder is overlapping
  and near-rest; `_draw()` low stone disc whose rune circle glows `#E6B800` when
  solved. `scenes/puzzle/gate.tscn` + `scripts/gate.gd`: `StaticBody2D` +
  collision + `_draw()` vine-covered panel `#5C7A41`; on `solved` → tween up +
  disable collision. Assemble the puzzle at level_01's right end per visual 05:
  boulder → plinth → gate. `tests/test_strength_puzzle.gd`: spawn the puzzle
  scene; (a) simulate push with `active_wonder = &"strength"` → boulder
  `global_position.x` advances > 40 px after 60 physics frames; (b) without
  Strength the same push moves it < 8 px; (c) place the boulder over the plinth
  and await 5 physics frames → `gate.is_open == true` and its collision shape
  disabled. Print `PUZZLE PASS`.
- Files: `games/wonderland/{scenes/puzzle/{boulder,plinth,gate}.tscn,
  scripts/{boulder,plinth,gate}.gd,scripts/player.gd,
  scenes/levels/level_01.tscn,tests/test_strength_puzzle.gd}`
- Done-check: `godot --headless --path games/wonderland --fixed-fps 60 -s
  res://tests/test_strength_puzzle.gd` exits 0 printing `PUZZLE PASS`;
  all five test scripts from Tasks 3–8 still exit 0 with their PASS lines
  (the full loop gate); level smoke (Task-5 command) still clean.
- Commit: `feat(wonderland): add Garden Gatekeeper boulder puzzle`

## Edge cases already baked in

- Headless lies: exit code 0 despite runtime script errors → every smoke check
  greps output for `SCRIPT ERROR`/`ERROR:`.
- `.uid` files written by `--import` are committed (source); `.godot/` never is.
- Tests step physics with `await physics_frame` + `--fixed-fps 60` — deterministic,
  independent of machine speed.
- Autoloads under `-s`: autoload NODES are instanced, but the test script compiles
  before autoload globals register — tests use `root.get_node("GameState")`; game
  scripts (runtime-loaded) use the bare name. A bare identifier in a test would be
  a compile error, not a flake.
- Tests drive input with `Input.action_press` (state-only, no InputEvents dispatched)
  — player.gd therefore polls the Input singleton; any future event-driven mechanic
  needs a different test seam.
- Tweens are main-loop driven and run headless — the Task-4 squash/stretch assertion
  and the Task-8 gate tween are valid headless checks.
- Camera smoothing + respawn teleport → `reset_smoothing()` called on respawn
  (Task 5), else the camera lerps across the level after every death.
- Godot 4 `move_and_slide` does not push `RigidBody2D` → explicit push in player.gd.
- Concept PNGs excluded from import via `visuals/.gdignore` (files untouched).
- Missing main scene makes `--quit` runs exit 1 → scaffold ships `main.tscn` in the
  first project commit.
- macOS quarantine on a cask-installed unsigned binary → `xattr -dr` fallback in Task 1.
- If brew's `godot` symlink is missing, the binary is
  `/Applications/Godot.app/Contents/MacOS/Godot` — same commands via that path.

## Open questions for the user

1. **Wonder scope** — ANSWERED at plan gate: **Strength only** (the recommended
   option, matching the README roadmap order).
2. **Audio** — ANSWERED at plan gate: **include one code-generated placeholder
   chime** on record/wonder pickup (no binary assets; mechanism is AudioStreamWAV
   built in code — see Decisions).

## Verification plan (per touched area — GDScript only; no Python/JS gates apply)

- Formatter/lint gate (after every task touching `.gd`): `gdformat games/wonderland`
  (write mode; a non-zero exit means a file failed to parse, so this doubles as the
  parse gate — `gdlint`/`gdparse` are available but not gates). gdformat enforces
  Godot's tab indentation — don't hand-indent with spaces.
- Import gate (after every task adding/renaming scripts or scenes):
  `godot --headless --path games/wonderland --import` — exit 0, then
  `git status --porcelain games/wonderland` shows no `.godot/` paths (ignored) and
  new `.uid` files staged with their scripts.
- Smoke gate: `set -o pipefail; godot --headless --path games/wonderland
  --quit-after 120 --fixed-fps 60 2>&1 | tee /tmp/wl-smoke.log` — exit 0 (pipefail
  keeps godot's exit code instead of tee's) AND
  `! grep -qE '^(SCRIPT ERROR|ERROR):' /tmp/wl-smoke.log`; per-scene variant runs
  `res://scenes/levels/level_01.tscn` as the positional scene argument.
- Behavior gate (per task's test): `godot --headless --path games/wonderland
  --fixed-fps 60 --quit-after 600 -s res://tests/test_<name>.gd` — exit 0 + its
  `… PASS` line. `--quit-after 600` is a watchdog so a failed `await` (signal that
  never fires) fails the missing-PASS grep instead of hanging the run.
- Manual QA (not a done-check, for the user only): open the editor once
  (`godot --path games/wonderland -e`), run the level, feel the jump.

## Risks

- **UID churn**: forgetting to commit `.uid` files breaks scene references on
  other machines — mitigated by committing them alongside scripts.
- **Headless false-greens**: trusting exit codes alone would let broken scenes
  pass — mitigated by log grepping in every smoke check.
- **Renderer choice is load-bearing**: switching to Forward+ later would break the
  web export path — gl_compatibility is set in Task 2 and grep-verified.
- **Physics push tuning**: RigidBody2D + CharacterBody2D contact can jitter or let
  the boulder roll away; angular damping + x-only velocity blending keeps it
  puzzle-friendly. Test (a)/(b) in Task 8 pins the Strength gate.
- **Repo-global `builds/` ignore**: verified no existing `builds/` dirs today; a
  future non-Godot game wanting a `builds/` folder would be silently ignored —
  flip to `games/wonderland/builds/` if that ever bites.
- **Scope creep**: this plan is the "Prototype + Strength" roadmap checkbox, not a
  vertical slice — art/audio/wonder breadth are later passes by design.
