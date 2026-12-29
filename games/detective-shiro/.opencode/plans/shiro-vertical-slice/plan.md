# Detective Shiro — vertical slice: Shiro walking in Soramachi, Monday, first case

## Goal

Build the approved vertical slice of **Detective Shiro** (`docs/game-concept.md` §14):
Shiro walks a 4-direction, Y-sorted painted Shōtengai + Plaza with a three-step zoom
camera (street → district → island scaffold painting over a parallax cloud-sea), a
Monday-to-Sunday / six-slot clock with wait spots, a time-of-day tint, one time-gated
event (bakery shutter at 7:00 morning), and notebook v1 carrying the tutorial case
*"The Case of the Missing Ground"* through notice → note → talk → deduce → reveal →
Star Fragment. New Godot 4.8 project structured exactly like wonderland: typed
GDScript, autoloads + signals, `@export` gamefeel tunables, deterministic house rule,
headless `SceneTree` suites, `gdformat`.

## Non-goals

- **No audio** — no assets exist; §13 is a later roadmap pass. No `Audio` autoload.
- **No walk-cycle animation** — the sheets are single-frame poses only
  (`sprites/README.md`: "The hero art does not include a walk cycle"). v0 is
  pose-swap + deterministic bob.
- **No new `visuals/` PNGs, ever** — user-gated; `visuals/` and `visuals/rejects/`
  are never imported (`.gdignore`) and never staged.
- **No ground tile art** — none exists; v0 ground is code-drawn (see Decisions).
  Painting real tiles is a later art pass.
- **No deduction drag-and-drop UI** — v1 deduce is a dialogue beat (concept §9:
  deduction dragging is optional support).
- **No notebook People page, no BIG CASE page layout** — v1 notebook = cases +
  clues with timestamps + town map page (+ a star-fragment badge on the case page).
- **No districts beyond Shōtengai + Plaza** — clock tower, shrine, school, treehouse
  live only inside the island scaffold painting at island zoom. No interiors.
- **No save/persistence, no menus, no fail states, no web export build** (a Web
  export *preset* is configured, mirroring wonderland; no template download).
- **No cases beyond the first** — "Bread That Rose Too Early" and "Noon Cat" are
  slice follow-ups, out of scope here.

## Context (verified)

- **Game**: `games/detective-shiro/` — new game, **Godot 4.8 / GL Compatibility**
  (decided in concept §15). Today it contains only docs + art: `README.md`,
  `docs/game-concept.md`, `maps/soramachi-map-scaffold.png` (the 2.4 MB fused
  island painting — the island zoom layer and the tile-tracing master, §10),
  `sprites/` (per-frame PNGs + `atlas.json`), `visuals/` (14 key-art PNGs +
  `drafts/` + a large `rejects/` folder). Glob `**/*.{gd,tscn,godot}` → **no Godot
  files exist**; clean slate. Branch: `add-detective-shiro` (given by launcher).
- **Sprite inventory (all verified on disk)**: `sprites/town/` individual PNGs —
  bakery, tofu-shop, tea-shop, general-store, machiya, school, clock-tower,
  shrine, torii, treehouse, stone-bridge, fountain, lantern-flower, noren-bread,
  notice-board, stone-bench, bread-crate, hydrangea-pot, rope-rail, stone-lantern,
  lantern-festival, barrel, crate, shop-awning (plus the three source sheets).
  `sprites/characters/` — shiro-{idle,front,side,back,inspect,run,think,sit}.png,
  aoi/tokita/hoshi/yumi/judge/shopkeeper.png, prop-{magnifying-glass,notebook}.png.
  **Exact cell sizes from `sprites/town/atlas.json` + `sprites/characters/atlas.json`**:
  shops 600×433, landmarks 609×443, props 481×361, Shiro 423×889, cast 407×838 —
  each individual PNG is its atlas cell, so texture sizes are known exactly.
  The game loads the **individual PNGs directly** (`res://sprites/town/bakery.png`);
  `atlas.json` stays documentation (no sheet slicing needed — per-frame cutting is
  done, per `sprites/README.md`).
- **Scale reality**: the PNGs are key-art-scale isolated redraws — Shiro's cell
  (423×889) is *taller* than a bakery (600×433). They cannot be placed at 1:1.
  `sprites/characters/shiro-*.png` also carry unknown transparent padding, so
  content bounds come from `Texture2D.get_image().get_used_rect()` (Godot 4 API;
  headless pixel reads of `res://` PNGs are proven in this repo — wonderland's
  `scripts/palette.gd` constants document probe-sampled pixel values). Fallback
  if a texture is not CPU-readable: full cell size × an exported content fraction.
- **Conventions reference — `games/wonderland/`** (all verified):
  `project.godot` (config_version 5, features `("4.8", "GL Compatibility")`,
  `gl_compatibility` renderer, 1280×720 stretch `canvas_items`, autoloads
  `GameState` + `Audio`); `scenes/main.tscn` shell; typed GDScript with `:=`,
  tabs, `##` docstrings; `@export` tunables; input **polled** (`Input.get_axis` /
  `is_action_just_pressed`) so tests drive with `Input.action_press`;
  `class_name Palette` of source-documented color constants feeding `_draw()`
  visuals; `scripts/painted_prop.gd` (`ResourceLoader.exists` gate, painted-first
  with code-drawn fallback); `scripts/camera.gd` (rigid follow, exponential easing
  in `_physics_process` — its docstring records why `position_smoothing` wobbles);
  test harness `tests/test_*.gd`: `extends SceneTree`, `_initialize()` →
  `await _run()`, `await physics_frame` stepping, `_check(ok, msg)` printing
  `ok - …`, final `"<NAME> PASS"` + `quit(0/1)`. **`-s` gotcha**: bare autoload
  identifiers in test scripts are compile errors — tests use
  `root.get_node("GameState")`. **Headless lies**: exit 0 despite runtime errors —
  every smoke greps for `SCRIPT ERROR`/`ERROR:`. `.uid` files are committed with
  scripts; `.godot/` is ignored.
- **Import gating precedent**: wonderland's `visuals/.gdignore` keeps its key-art
  PNGs out of the editor. Root `.gitignore` already has `.godot/`, `builds/`,
  `*.tmp` — a new Godot project needs **zero** gitignore changes.
- **Key art grounding** (from `visuals/01-gameplay.png`, `13-zoom-levels.png`,
  `05-notebook.png`, `09-night.png`, and the scaffold painting): street camera is
  a ¾ cobble lane, one shopfront ≈ 4.5–5.5 Shiro-heights; zoom reads roughly
  1 : 10 : 40 across street → district → island; night is deep indigo with warm
  lantern glows (a tint layer over the same painted map, §10); notebook is a
  two-page kid spread — parchment `#F5F0E6`, ink `#1A1A1A`, red solved-checks
  `#C94C4C`, washi tape `#5F9EA0`, gold stars `#FFD700`, sticky notes, a doodled
  "Our Town" map page with labeled landmarks. Sampled palette (starting values,
  each constant to cite its source image like wonderland's palette.gd): paving
  `#A89B8D` / light `#C4B5A5` / shade `#7A6E63`, plaza stone `#BDB29E`, matcha
  grass `#6DA35B` / deep `#4A7A3E`, cliff `#6E6357`/`#5A5147`, wood `#7A5233`,
  plaster `#D4C5B2`, roof indigo `#2B2F34`, water `#4CA8C2`, cloud cream
  `#F1E8DD`/`#D6CFC3`, lantern glow `#E8C84A`, night-tint indigo ≈ `#1E2440`.
- **Time system** (concept §7 + approved scope): Mon–Sun, six slots; slot table
  chosen so the 7:00 bakery opening lands on the morning boundary (see Decisions);
  gentle ambient tick + "wait for it…" spots; first time gate = bakery shutter.

## Decisions (settled; challenge points marked)

1. **Project root: `project.godot` at `games/detective-shiro/`** — à la wonderland.
   Rationale: (a) exact wonderland symmetry — same repo layout, same command shape
   (`--path games/detective-shiro`), plans convention inside the game dir;
   (b) `sprites/` and `maps/` are **game assets** here, not references — they load
   straight from `res://sprites/…`, `res://maps/…` with zero duplication (a subdir
   root would force copying ~35 PNGs + the 2.4 MB scaffold into the project);
   (c) the only import hazard — key-art PNGs — is solved by wonderland's proven
   pattern: **`visuals/.gdignore`** (covers `rejects/` and `drafts/` automatically)
   plus **`sprites/source/.gdignore`** (magenta masters + slicing scripts).
   `.opencode/` holds only `.md` (not imported by Godot). `.godot/` and `builds/`
   are already root-ignored. Commit **all** `.import` files that `--import`
   generates under `sprites/` and `maps/` (wonderland commits `.import` for what
   the game loads; the sheet PNGs' `.import` files come along and are harmless).
2. **Ground approach: code-drawn painted-look ground** (`_draw()` + `Palette`,
   wonderland style). Justification: no ground tile art exists; the concept (§10)
   explicitly says the walkable town is *assembled, not the fused picture* — the
   scaffold painting is the island zoom layer and the tile-tracing master, wrong
   scale for street-level play; code-drawn ground is deterministic, headless-
   testable, and is precisely the slot that painted tiles drop into later
   (wonderland's painted-first/code-fallback contract model). Challenge point:
   task 4's design cycle is where the ground look gets approved.
3. **Slot table (v1)**: Dawn 5:00–7:00, Morning 7:00–11:00, Noon 11:00–14:00,
   Afternoon 14:00–17:00, Evening 17:00–20:00, Night 20:00–5:00 (wraps midnight).
   Monday starts at **6:30 Dawn** (the story's wake-up; §3). 7:00 = morning
   boundary, so the bakery gate opens exactly on a slot change. Day 0 = Monday;
   after Sunday night the week wraps to Monday dawn (free-play loop; no fail
   state). Default pace: `game_minutes_per_real_second := 2.4` (`@export` —
   ≈ a 10-minute Monday; the concept's ~10-min-per-slot proposal is the post-slice
   target). Open question 1 asks the user to confirm the slice pace.
4. **Case flow is a small state machine** with dialogue beats (no drag-deduction):
   `UNNOTICED → NOTICED → TALKED → GATE_SEEN → DEDUCED → REVEALED(solved)`,
   each transition emitting a signal the notebook consumes. The wait/bakery beat
   realizes §8's "Investigate — wait, revisit at the right time".
5. **Design cycles** (house rule for visual-substantial): the orchestrator spawns
   the game-designer subagent, which writes `design/map/design.md` +
   `design/map/mockup.html` (task 4) and `design/ui/design.md` +
   `design/ui/mockup.html` (task 8) **inside this plan dir**; the user approves the
   mockups before the game-implementer builds. Known design constraints to honor:
   no walk-cycle frames (pose language only), no handwriting font asset (v0 uses
   Godot's default font dressed by hand-drawn panel art; a handwriting font is a
   later user-gated asset), props are single painted variants likely carrying
   baked contact shadows, and the scaffold alignment to the assembled world is
   approximate at island zoom (tune an offset/scale export).
6. **Autoloads** (order matters for tests' `get_node`): `GameClock`, `GameState`,
   `DialogueRunner`. No `Audio` (nothing to play).

## Task breakdown (one commit each, dependency order)

### Task 1 — Godot project scaffold + headless harness
**Classification: `gameplay`** — direct implementation.

Creates `project.godot` (config_version 5; `config/name="Detective Shiro"`;
features `PackedStringArray("4.8", "GL Compatibility")`;
`run/main_scene="res://scenes/main.tscn"`; 1280×720, stretch `canvas_items`;
`renderer/rendering_method="gl_compatibility"`), `export_presets.cfg` (Web preset,
config only), `scenes/main.tscn` (Node2D + Label "Soramachi scaffold OK"), the
**full input map** in `[input]` with physical keycodes: `move_left` (A/←),
`move_right` (D/→), `move_up` (W/↑), `move_down` (S/↓), `interact` (E/Space),
`notebook` (N), `zoom_out` (Z + wheel-down), `zoom_in` (X + wheel-up);
`visuals/.gdignore`, `sprites/source/.gdignore`; `tests/test_scaffold.gd`
(SceneTree harness per wonderland: loads main scene, asserts autoloads land in
later tasks are absent-yet-clean — for now: main scene instantiates, all eight
input actions exist via `InputMap.has_action`, no missing resources; prints
`SCAFFOLD PASS`). Runs `--import` once and commits the generated `.import` files
under `sprites/` + `maps/` and `.uid` files with scripts. README gains a short
"Tech stack & verification" section (mirroring wonderland's README wording).

- Files: `games/detective-shiro/{project.godot,export_presets.cfg,
  scenes/main.tscn,visuals/.gdignore,sprites/source/.gdignore,
  tests/test_scaffold.gd,README.md}` + generated `*.import`/`*.uid`.
- Commit: `feat(shiro): scaffold godot project and headless test harness`
- Done-check: `godot --headless --path games/detective-shiro --import` exits 0;
  `godot --headless --path games/detective-shiro --fixed-fps 60 --quit-after 900
  -s res://tests/test_scaffold.gd` exits 0 printing `SCAFFOLD PASS`; smoke
  `--quit-after 120 --fixed-fps 60` exits 0 with no `SCRIPT ERROR`/`ERROR:` in
  output; `git status --porcelain` shows **no** `.import` files under
  `visuals/` or `sprites/source/` and shows `.import` files present
  (staged or untracked) for `sprites/town/bakery.png` and
  `maps/soramachi-map-scaffold.png`; `gdformat
  games/detective-shiro` leaves no unstaged `.gd` churn; grep confirms
  `gl_compatibility`, `"4.8"`, `run/main_scene`, and all eight `[input]` actions.

### Task 2 — Shiro 4-direction walking with pose sprites
**Classification: `gameplay`** — direct implementation.

`scenes/player/shiro.tscn` (CharacterBody2D + RectangleShape2D footprint +
visual child, group `player`) and `scripts/player.gd`: polled
`Input.get_vector("move_left", "move_right", "move_up", "move_down")` in
`_physics_process` only; `@export var walk_speed := 200.0`, accel/decel exports;
`move_and_slide`; facing = last non-zero input axis. `scripts/shiro_visual.gd`
(Node2D): loads `res://sprites/characters/shiro-{front,side,back,idle}.png`,
swaps texture per facing (`side` flips for left via `flip_h`), content-anchored
via `get_used_rect()` so feet sit at the body origin, and applies a deterministic
bob (`sin` of accumulated physics frames) only while moving — no leg animation
(known blocker: poses only). Tests live on a bare StaticBody2D stage.

- Files: `games/detective-shiro/{scenes/player/shiro.tscn,scripts/player.gd,
  scripts/shiro_visual.gd,tests/test_player_walk.gd}`.
- Commit: `feat(shiro): add four-direction shiro walking with pose sprites`
- Done-check: `godot --headless --path games/detective-shiro --fixed-fps 60
  --quit-after 900 -s res://tests/test_player_walk.gd` exits 0 printing
  `PLAYER WALK PASS` with checks: (a) holding `move_right` advances
  `position.x` ≈ `walk_speed × frames/60` (±10%, measured from steady state
  after the acceleration ramp settles); (b) facing right swaps the
  visual to the side texture with `flip_h == false`, left flips it, up/down swap
  to back/front; (c) diagonal input keeps speed ≤ `walk_speed + 1`; (d) walking
  into a StaticBody2D stops the body with overlap < 1 px (no tunneling: max step
  `walk_speed/60` ≈ 3.3 px); (e) bob offset is 0 while idle and non-0 while
  walking; import + gdformat clean; scaffold suite still green.

### Task 3 — Town engine: Y-sorted painted props + graybox slice
**Classification: `gameplay`** — direct implementation (the *look* is task 4's
design cycle; this task is the mechanics: loading, sorting, collision, structure).

`scripts/town/prop.gd` + `scenes/town/prop.tscn`: generic painted prop — loads an
exported texture path (`res://sprites/town/<name>.png`), computes content bounds
(`get_image().get_used_rect()`, fallback: cell size × exported content fraction),
scales so visible height matches exported `target_world_height`, anchors feet,
and adds a StaticBody2D + RectangleShape2D **footprint smaller than the art**
(exported `footprint` world units) so Shiro can walk *behind* buildings and be
Y-sorted there. `scenes/town/soramachi_slice.tscn`: root Node2D with
`y_sort_enabled = true`, graybox placement of the slice (~28 instances, exact
positions refined in task 4): lane — bakery, tofu-shop, tea-shop, general-store
(north side), machiya ×2 (south side), noren-bread on the bakery front, shop-awning
×3, lantern-flower ×4, stone-lantern ×2, barrel + crate, bread-crate +
hydrangea-pot; plaza — fountain (center), notice-board, stone-bench ×2,
stone-lantern ×2, hydrangea-pot ×2, stone-bridge (south rim overlook), rope-rail
runs along the south rim; static StaticBody2D world borders (no walking into the
sky); Aoi (`sprites/characters/aoi.png`) standing by the fountain; a plain
Camera2D child of Shiro (rigid, zoom 1 — task 5 replaces it); initial
`scripts/town/cloud_sea.gd` (ParallaxBackground → ParallaxLayer → code-drawn
cloud blobs under the island, slow motion scale). `scenes/main.tscn` now
instances the slice. Target world heights (tunables, design cycle refines):
Shiro ≈ 110 px, shopfront ≈ 5 × Shiro, fountain ≈ 2.5 × Shiro, bench ≈ 0.8 ×
Shiro, lantern ≈ 1.6 × Shiro.

- Files: `games/detective-shiro/{scripts/town/{prop.gd,cloud_sea.gd},
  scenes/town/{prop.tscn,soramachi_slice.tscn},scenes/main.tscn,
  tests/test_town_scene.gd}`.
- Commit: `feat(shiro): assemble y-sorted street and plaza from painted props`
- Done-check: `… -s res://tests/test_town_scene.gd` exits 0 printing `TOWN PASS`
  with checks: the slice scene instantiates headless; every `Prop` instance has a
  `StaticBody2D` footprint child; the root has `y_sort_enabled == true` (the
  Godot 4 property — `YSort` the node and any `is_y_sorting_enabled()` method
  do not exist); Shiro driven into the bakery footprint stops with no overlap,
  and walking north of the bakery keeps him behind it, asserted by the
  headless-feasible proxy: Shiro's foot origin Y < the bakery's foot origin Y
  while Shiro is north of it (Y-sort renders lower Y behind); a prop whose
  texture is not CPU-readable falls back to cell size × exported content
  fraction without crashing (one fallback-pinning check); every prop's world
  height lands within ±10% of its
  `target_world_height`; scene smoke `godot --headless --path
  games/detective-shiro res://scenes/town/soramachi_slice.tscn --quit-after 180
  --fixed-fps 60` clean (no `SCRIPT ERROR`/`ERROR:`); prior suites green.

### Task 4 — Map assembly v0: painted ground + composition (DESIGN CYCLE)
**Classification: `visual-substantial`** — requires the design cycle:
game-designer subagent → `design/map/design.md` + `design/map/mockup.html`
(inside this plan dir) → **user approval** → game-implementer.

Design scope: the code-drawn painterly ground (cobble lane, plaza paving, grass
shoulders, a soft distance-haze band beyond the rim so district zoom doesn't read
as a floating diorama), final prop composition (positions, target heights,
lanterns/accents, rope-rail rim, contact shadows vs baked prop shadows), cloud-sea
polish, and the slot-tint starting colors. Implementation: `scripts/palette.gd`
(`class_name Palette`, key-art constants, each with a source comment à la
wonderland's palette.gd), `scripts/town/town_ground.gd` (static `_draw()` painter
— lanes/plaza/grass/haze with deterministic jitter seeded by cell hash, **no
per-frame redraw, no `randf`**), retuned `scenes/town/soramachi_slice.tscn`
composition, `scripts/town/cloud_sea.gd` polish. The ground painter consumes
placement constants (lane polyline, plaza rect, rim rect) exported from the scene.

- Files: `games/detective-shiro/{scripts/palette.gd,scripts/town/town_ground.gd,
  scripts/town/cloud_sea.gd,scenes/town/soramachi_slice.tscn,
  tests/test_map_design.gd}` + `.opencode/plans/shiro-vertical-slice/design/map/{design.md,mockup.html}`.
- Commit: `feat(shiro): paint shōtengai and plaza map v0`
- Done-check: `… -s res://tests/test_map_design.gd` exits 0 printing
  `MAP DESIGN PASS`, pinning design.md's table mechanically: lane/plaza/rim
  constants and palette values (grep-able in both files) match `palette.gd` and
  the scene's exports exactly; a determinism check draws the ground twice and
  asserts identical command counts; **all prior suites stay green** (no gameplay
  change); import + gdformat clean; the design cycle gate holds: `design.md` +
  `mockup.html` exist and the session records the user's approval before
  implementation began.

### Task 5 — Zoom camera: street → district → island
**Classification: `gameplay`** — direct implementation.

`scripts/town/town_camera.gd` (Camera2D in the slice scene, replaces the
player-child camera): `@export` presets `street_zoom := 1.0`, `district_zoom :=
0.5`, `island_zoom := 0.22` (tunables); `zoom_out`/`zoom_in` actions step
preset index; zoom eases with the frame-rate-independent exponential lerp from
wonderland's `scripts/camera.gd` in `_physics_process`; the camera rigidly
follows Shiro at street/district presets and retargets to the island center at
the island preset (the postcard shot). `scripts/town/island_layer.gd`: loads
`res://maps/soramachi-map-scaffold.png`, fits it to the exported world bounds
(reads `texture.get_size()` — its pixel size is not hardcoded), sits **below**
the assembled map and above the cloud-sea, and cross-fades its alpha 0 → 1 as
the camera zoom passes a threshold so the island preset shows the scaffold
painting over the parallax clouds. The scaffold-vs-slice alignment offset is an
`@export` (design cycle may tune).

- Files: `games/detective-shiro/{scripts/town/{town_camera.gd,island_layer.gd},
  scenes/town/soramachi_slice.tscn,tests/test_camera_zoom.gd}`.
- Commit: `feat(shiro): add street district island zoom camera`
- Done-check: `… -s res://tests/test_camera_zoom.gd` exits 0 printing
  `CAMERA PASS`: pressing `zoom_out` twice converges `camera.zoom` to the island
  preset within 120 physics frames; `zoom_in` returns to street; island layer
  alpha is 0 at street, > 0.9 at island preset; camera `global_position` equals
  the island center at island preset and Shiro's position at street; all prior
  suites green; import + gdformat clean.

### Task 6 — Time system v1: clock, wait spots, tint, bakery gate
**Classification: `gameplay`** — direct implementation (tint uses palette
constants; the design cycle may retune them later — noted challenge point).

`scripts/game_clock.gd` (autoload `GameClock`): `day: int` (0=Mon…6=Sun),
`minutes: float` (0–1440), slot table per Decisions (slot 0 Dawn starts 5:00 …
slot 5 Night 20:00–5:00 wrapping midnight), read-only `slot`, `hhmm: String`
(`Mon 06:47`), signals `slot_changed(slot, day)` / `day_changed(day)`,
`advance_to_next_slot()` (handles the night wrap and day rollover; Sunday night
wraps to Monday dawn), `set_time(day, minutes)` (test/start seam), ambient tick in
`_process` (`game_minutes_per_real_second` export). `scripts/interactable.gd`
(`class_name Interactable`, Area2D + circle shape, group `interactable`:
in-range tracking, `interact()` emitting `interacted`; player polls `interact`
against the nearest in-range Interactable — polled input, test-friendly).
`scripts/town/wait_spot.gd` (Interactable on the stone benches: "wait for it…" →
`GameClock.advance_to_next_slot()`; guarded off while dialogue is active).
`scripts/town/bakery_shutter.gd` (on the bakery prop): a code-drawn slat-shutter
panel over the storefront, hidden→tweened up when the 7:00 gate opens
(`GameClock` slot signal; opens daily at 7:00 — shop schedule, no day check),
plus the `noren-bread` prop appearing when open; emits `gate_opened` once per
opening. `scripts/town/time_tint.gd` (CanvasLayer + full-rect ColorRect above
everything): per-slot target colors (dawn peach, morning/noon clear, evening
amber, night indigo ≈ `#1E2440` @ ~0.45 alpha, per `visuals/09-night.png`),
exponential lerp in `_process`. Register `GameClock` in `[autoload]`.

- Files: `games/detective-shiro/{scripts/game_clock.gd,scripts/interactable.gd,
  scripts/town/{wait_spot.gd,bakery_shutter.gd,time_tint.gd},project.godot,
  scenes/town/soramachi_slice.tscn,tests/test_clock.gd}`.
- Commit: `feat(shiro): add week clock with day slots, tint and bakery gate`
- Done-check: `… -s res://tests/test_clock.gd` exits 0 printing `CLOCK PASS`:
  slot derivation (`set_time(0, 6*60+59)` → Dawn; `7*60` → Morning; `22*60` →
  Night; minutes 90 → Night of the same day); tick at `--fixed-fps 60` advances
  minutes deterministically (two identical 60-frame runs agree to the float);
  `advance_to_next_slot()` from 6:30 → 7:00 same day, from 21:00 → 5:00 next day,
  from Sunday 21:00 → Monday 5:00; bench `interact()` advances the clock; bakery
  shutter closed before 7:00 and open after (signal fired exactly once per
  opening, re-opens next morning); tint ColorRect color converges within ±2%
  of the slot target; all prior suites green; import + gdformat clean.

### Task 7 — Notebook data model + The Case of the Missing Ground
**Classification: `gameplay`** — direct implementation (the notebook **UI** is
task 8; this task is data + flow, fully headless-verifiable).

`scripts/game_state.gd` (autoload `GameState`): cases as typed records (id, title,
state enum `ACTIVE`/`SOLVED`, clues array of `{text, timestamp}`),
`star_fragments: int`, `notebook_open: bool`, signals `case_opened`,
`clue_noted`, `case_solved`, `fragment_gained`; clue timestamps from
`GameClock.hhmm`. `scripts/dialogue/dialogue_runner.gd` (autoload
`DialogueRunner`): `start(lines)` (array of `{speaker, text}` records),
`advance()`, signals `line_changed` / `finished`, `is_active` — the player zeroes
input while active (world stays alive behind the box). Draft kid-voice lines live
in the case script (final wording polishable by task 8's design cycle).
`scripts/cases/missing_ground.gd` (Node in the slice scene): the state machine
per Decisions — notice point at the south-rim overlook (Interactable; inspect
pose beat) opens the case + clue 1 "No ground under Soramachi"; Aoi talk 1
(by the fountain) → "come back when the bakery opens"; shutter `gate_opened` →
clue 2 "Bakery opened on time"; Aoi talk 2 → deduce → reveal →
`case_solved` + `star_fragments += 1`. Idempotency: re-triggering any consumed
beat repeats a flavor line and adds no duplicate clue or fragment.
`scripts/town/npc.gd` (Aoi: static pose sprite + Interactable + inspect focus).
Register `GameState` + `DialogueRunner` in `[autoload]` (order: `GameClock`,
`GameState`, `DialogueRunner`).

- Files: `games/detective-shiro/{scripts/game_state.gd,
  scripts/dialogue/dialogue_runner.gd,scripts/cases/missing_ground.gd,
  scripts/town/npc.gd,project.godot,scenes/town/soramachi_slice.tscn,
  tests/test_case_missing_ground.gd}`.
- Commit: `feat(shiro): add notebook data model and missing ground case`
- Done-check: `… -s res://tests/test_case_missing_ground.gd` exits 0 printing
  `CASE PASS` (resolving autoloads via `root.get_node("GameClock")` etc. — the
  `-s` compile gotcha): the flow driven through the public seams lands every
  state in order; clue 1's timestamp starts `Mon 06:`; waiting to morning then
  observing the shutter adds clue 2 timestamped `Mon 07:00`; the reveal solves
  the case and `star_fragments == 1` exactly once (double-interact adds nothing);
  day remains Monday; all prior suites green; import + gdformat clean.

### Task 8 — Notebook UI + diegetic dialogue box (DESIGN CYCLE)
**Classification: `visual-substantial`** — design cycle: game-designer subagent →
`design/ui/design.md` + `design/ui/mockup.html` → **user approval** →
game-implementer. One language covers notebook + dialogue box + interact prompt
per `visuals/05-notebook.png`.

Design scope: the two-page spread (cases + clues with handwritten-style entries,
checked cases with gold stars, star-fragment badge on the case page header; the
"Our Town" map page with doodled landmarks + a live player pin + case-location
pins), the dialogue box (parchment strip, washi tape, speaker doodle), and the
in-world interact prompt bubble (street preset only). Constraint: Godot's default
font dressed by hand-drawn panels — no handwriting font asset in v0.
Implementation: `scenes/ui/notebook.tscn` + `scripts/ui/notebook.gd` (CanvasLayer,
`PROCESS_MODE_ALWAYS`; `notebook` action opens, N/Esc closes; opening sets
`get_tree().paused = true` — the world and the clock pause; page switching input;
renders from `GameState` only), `scripts/ui/notebook_map.gd` (code-drawn map page),
`scenes/ui/dialogue_box.tscn` + `scripts/ui/dialogue_box.gd` (subscribes to
`DialogueRunner` line/finish signals; `interact` advances; hidden when inactive),
`scripts/ui/interact_prompt.gd` + `scenes/ui/interact_prompt.tscn` (world-space
bubble above in-range Interactables, visible at street preset only).

- Files: `games/detective-shiro/{scenes/ui/{notebook.tscn,dialogue_box.tscn,
  interact_prompt.tscn},scripts/ui/{notebook.gd,notebook_map.gd,dialogue_box.gd,
  interact_prompt.gd},tests/test_notebook_ui.gd}` +
  `.opencode/plans/shiro-vertical-slice/design/ui/{design.md,mockup.html}`.
- Commit: `feat(shiro): add notebook ui and diegetic dialogue`
- Done-check: `… -s res://tests/test_notebook_ui.gd` exits 0 printing
  `NOTEBOOK PASS`: `Input.action_press("notebook")` opens it, the tree is paused
  while open, `GameClock.minutes` freeze while open, closing unpauses; driving
  the task-7 case flow then opening the notebook shows the case as SOLVED with
  a check style, both clues with `Mon 06:`/`Mon 07:00` timestamps, and the
  fragment badge; `DialogueRunner.start()` shows the box and locks player
  movement (`Input.action_press("move_right")` for 30 frames moves Shiro < 1 px
  while active), `interact` advances lines, `finished` hides it and unlocks;
  all prior suites green; import + gdformat clean; design cycle gate recorded.

### Task 9 — Slice run-through + edge-case hardening
**Classification: `edge case`** — integration suite + fixes for whatever it
catches.

`tests/test_slice_integration.gd`: one scripted headless run — spawn Monday
6:30 Dawn at the overlook → notice (case opens, clue 1) → walk to Aoi (held-input
movement across the plaza) → talk 1 → bench `interact()` to morning → shutter
`gate_opened` (clue 2, `Mon 07:00`) → Aoi talk 2 → deduce → reveal → assert:
case SOLVED, `star_fragments == 1`, notebook renders both clues, tint matches
Morning, camera still on Shiro at street preset. Plus hardening fixes (expected
seams to verify, fix if broken): waiting blocked during dialogue; notebook open
blocked during dialogue; zoom allowed but prompts hidden outside street preset;
double `interact` in one frame advances one dialogue line only; shutter gate
re-opens next day; clock pause under notebook; notebook pause during the
shutter tween resumes cleanly (open the notebook mid-tween, close it, the
tween continues and completes); Y-sort correctness when Shiro
stands behind the fountain vs in front (draw order asserted).

- Files: `games/detective-shiro/tests/test_slice_integration.gd` + targeted
  fixes in the touched scripts (no test-file edits to prior suites — a broken
  pin is a bug in the change).
- Commit: `test(shiro): pin full slice run-through and harden edge cases`
- Done-check: `… -s res://tests/test_slice_integration.gd` exits 0 printing
  `SLICE PASS`; **the full sweep — all nine suites — exits 0** with their PASS
  lines; `godot --headless --path games/detective-shiro --import` clean;
  `gdformat games/detective-shiro` leaves no churn; smoke of
  `scenes/town/soramachi_slice.tscn` clean.

## Edge cases already baked in

- **Headless false-greens** (exit 0 despite runtime errors) → every smoke check
  greps `SCRIPT ERROR`/`ERROR:`; suites print PASS lines and `quit(1)` on failure.
- **`-s` autoload gotcha** → test scripts resolve autoloads via
  `root.get_node("GameClock")` (bare identifiers are compile errors under `-s`).
- **Determinism house rule** → input polled everywhere (tests use
  `Input.action_press`); physics only in `_physics_process`; the clock ticks in
  `_process` with `delta` under `--fixed-fps 60`; ground jitter is hash-seeded
  and static (no per-frame randomness, no `randf`, no per-frame `queue_redraw`);
  cloud drift and bob are time-based, not random.
- **No walk-cycle art** → pose-swap + deterministic bob; no leg animation (task 2).
- **Transparent padding in pose/prop PNGs** → content bounds via
  `get_used_rect()` with an exported-fraction fallback; feet anchored to the
  content bottom (tasks 2–3).
- **Y-sort + footprints** → footprints smaller than art so Shiro walks behind
  buildings; world borders (StaticBody2D) stop him walking into the sky; no
  tunneling (`walk_speed/60` ≈ 3 px ≪ min footprint ~40 px) (task 3).
- **Time edges** → night wraps midnight; Sunday night wraps to Monday (loop, no
  fail state); 7:00 gate lands on a slot boundary; shutter re-opens daily;
  clock freezes while the notebook pauses the tree (tasks 6, 8).
- **Case idempotency** → consumed beats repeat a flavor line, never a duplicate
  clue/fragment; solving twice is impossible (task 7).
- **Input-lock interplay** → dialogue locks movement; wait spots and the
  notebook are blocked during dialogue; prompts only at street preset (tasks 8–9).
- **Import gating** → `visuals/.gdignore` + `sprites/source/.gdignore` keep
  key art and magenta masters out of `.godot/`; no new `visuals/` PNGs ever;
  `review/` never staged; `.uid`/`.import` committed, `.godot/` never (already
  root-ignored) (task 1).
- **Scaffold painting** → pixel size read at runtime, never hardcoded;
  alignment is an exported offset (task 5).
- **No save/persistence** → an editor restart resets to Monday 6:30 Dawn;
  acceptable for the slice, noted for Chapter 1.

## Open questions — RESOLVED by the user at the plan gate

1. **Time pace for the slice — ≈2.4 game-minutes/real-second, a ~10-minute
   Monday.** Confirmed (option a).
2. **Monday-night handling — night is playable, days advance Mon→Tue
   (ambient only), Sunday night wraps to a Monday loop.** Confirmed (option a).
3. **Dialogue box styling scope — one design cycle covering notebook +
   dialogue box + interact prompts together.** Confirmed (option a).
4. **Wait-spot granularity — "wait" advances to the next slot boundary.**
   Confirmed (option a).

The original option lists:

1. **Time pace for the slice** — the concept's §15 open question. Options:
   (a) **≈2.4 game-minutes/real-second — a ~10-minute Monday** (recommended:
   the slice's "20 minutes and a smile" target needs wait spots to feel
   optional, not mandatory); (b) the concept's ≈10 real minutes/slot (~1 hour
   per day); (c) hybrid: slow ambient tick + very generous bench waits.
2. **Monday-night handling** — Options: (a) **night is playable, days advance
   Mon→Tue (ambient only), Sunday wraps to a Monday loop** (recommended —
   exercises the full calendar; no fail state); (b) §7's curfew: a
   sleep-at-the-bench skip ends Monday, night never playable in the slice;
   (c) a "to be continued" card ends the slice after Monday evening.
3. **Dialogue box styling scope in the v1 design cycle** — Options:
   (a) **one design cycle covering notebook + dialogue box + interact prompts
   together** (recommended — one hand-drawn language, one approval);
   (b) notebook only; dialogue ships as a plain minimal box now, styled in a
   later cycle. (Either way: Godot's default font in v0 — a handwriting font is
   a later, user-gated asset.)
4. **Wait-spot granularity** — Options: (a) **"wait" advances to the next slot
   boundary** (recommended — minimal and predictable); (b) a small hand-drawn
   choice ring ("wait until morning…"); (c) hold-to-fast-forward.

## Verification plan (exact commands; run from the repo root)

- Format gate (every task touching `.gd`): `gdformat games/detective-shiro`
  (write mode; non-zero exit means a parse failure) — done when `git status`
  shows no unstaged `.gd` churn.
- Import gate (every task adding/renaming scripts, scenes, or assets):
  `godot --headless --path games/detective-shiro --import` — exit 0; `git
  status --porcelain games/detective-shiro` shows no `.godot/` paths (ignored),
  no `.import` under `visuals/` or `sprites/source/`, and new `.uid`/`.import`
  staged with their files.
- Behavior gate (per task): `godot --headless --path games/detective-shiro
  --fixed-fps 60 --quit-after 900 -s res://tests/<suite>.gd` — exit 0 **and**
  the suite's `… PASS` line in output (`--quit-after 900` is the hang watchdog).
- Full sweep (final task + any shared-mechanic change):
  `for s in test_scaffold test_player_walk test_town_scene test_map_design
  test_camera_zoom test_clock test_case_missing_ground test_notebook_ui
  test_slice_integration; do godot --headless --path games/detective-shiro
  --fixed-fps 60 --quit-after 900 -s res://tests/$s.gd || exit 1; done`
- Scene smoke: `set -o pipefail; godot --headless --path games/detective-shiro
  res://scenes/town/soramachi_slice.tscn --quit-after 180 --fixed-fps 60 2>&1 |
  tee $TMPDIR/shiro-smoke.log` — exit 0 and
  `! grep -qE '^(SCRIPT ERROR|ERROR):' $TMPDIR/shiro-smoke.log`.
- Manual QA (not a done-check): open the editor once
  (`godot --path games/detective-shiro -e`), walk the street, zoom to the
  island, wait on a bench to 7:00, play the case.

## Risks

- **Fresh baseline** — there are no existing shiro suites to break, but from
  task 2 on, every task must keep the growing sweep green; the final task runs
  all nine.
- **Design-cycle blocking** — tasks 4 and 8 pause for user approval of the
  mockups; a slow approval stalls the chain (they are ordered so gameplay
  tasks 5–7 can be resequenced ahead of task 4 if that helps).
- **Prop art assumptions** — single painted variants likely carry baked contact
  shadows that may double up with the code-drawn ground; the design cycle
  reviews contact zones (Decisions 5).
- **Scaffold alignment** — the assembled slice will not perfectly match the
  fused painting at island zoom; v0 accepts an exported offset/scale tune.
- **Readable-texture dependence** — `get_used_rect()` needs CPU-readable
  imports; the exported-fraction fallback covers a non-readable texture, and
  the town suite pins the resulting scales within tolerance either way.
- **Scope creep** — full town, cases 2–3, audio, save systems, handwriting
  fonts, new PNGs are all explicitly out (Non-goals); the slice is Monday +
  one case by design.
- **Repo-wide effects** — none: the game is a new isolated project; the root
  `.gitignore` already covers `.godot/`/`builds/`; wonderland is untouched.
