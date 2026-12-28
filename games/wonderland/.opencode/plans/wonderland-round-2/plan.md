# Wonderland — round 2: the harder level 01 east extension + the painted-PNG art path

## Goal

Two E7 findings, both plan-track: (1) level 01 is too easy and too short — extend it east
with four new zones, harder puzzles and more records (fully implementable now, comes first);
(2) the art still doesn't match `visuals/` — the user will paint PNG assets against a precise
contract we write (`docs/art-asset-contract.md`), and we wire each area's PNGs in as they
arrive, keeping the code-drawn art as the automatic fallback. Art integration is user-gated.

## Non-goals

- No further code-drawn art refinement passes — the user chose the PNG path over iterating
  the code-drawn art (user decision; do not plan polish passes).
- No Level 02, no title screen/pause (E5 `mvp: out`), no post-MVP backlog: Frost/Breeze
  wonders, save system, web export build, night audio mood, gate sequence-break hardening.
- No new wonder types — new zones recombine Strength + Embers (picking a flower overwrites
  the active wonder in `game_state.gd`, so puzzles must need the wonders sequentially,
  never simultaneously).
- No pits, hazards, or death — ground stays continuous everywhere, `KILL_Y` single-spawn
  respawn unchanged, soft checkpoints stay post-MVP (falls only cost walking back).
- `visuals/`, `review/`, `.opencode/handoff.md` are never touched; paint sources stay
  outside the repo; PNGs land only under `assets/` (the one approved binary type).

## Context (verified at HEAD on branch `add-wonderland`)

**Level geometry (load-bearing, from `scenes/levels/level_01.tscn`):**
main ground `Rect 3200×120` at (1500,560) → x −100…3100, top y=500; Gatekeeper assembly at
(2150,0) with puzzle ground 2100…2800 (boulder global (2150,484), plinth (2400,490), vine gate
(2550,450)); Bloomstone assembly at (2750,0) with puzzle ground 2700…3600 (thorn gate
(3150,450), torches (3270,470)/(3350,470)); `EmbersFlower` (2900,464), `Record4` (3310,460);
**`WonderGate` at (3525,400)**, trigger `Rect 40×200`. Five records, two puzzles, two wonders.
Player capsule 20×32 (origin y = top−16 on ground, e.g. 484 on top-500).

**Player physics (from `scripts/player.gd`) and the jump-feasibility math the new zones are
designed against:** run 230 px/s, gravity 1500, jump −450 → **apex 67.5 px**; coyote 0.12 s,
jump buffer 0.15 s. A rising hop (rise R, gap G, full-speed jump from the platform edge,
capsule half-width 10) is feasible when the arc still clears R while crossing the target's
west edge and lands inside: crossing t = (G−10)/230 must sit inside the h(t) ≥ R window, and
the landing point 230·t_land(R) must reach past G−10. Numbers that follow: R=55 → G ≲ 86
(the grove's 55/80 has ~7 px margin); R=58 → G ≲ 84; R=60 → G ≲ 82 (h=60 window t 0.2–0.4 s);
**R=62 → G ≲ 78; rises above ~65 are unreachable** (apex 67.5 leaves no clearance). So the
suggested "60–70 px rises" band tops out at ~62 in practice, and rising-hop gaps sit at
74–78 px (the 75–85 flat-gap band only applies to flat/descending hops; flat range ~99 px).
The proposed tension ramp: rises 58 → 60 → 62, gaps 78 → 76 (vs the grove's 55/80).

**Consumption paths for the art contract:**
- `scripts/lumi_visual.gd` — the PNG pattern to follow: `FRAME_PATHS` maps states to
  `res://assets/lumi/{idle,run,jump,land}.png` (fall→jump, push→run remaps — the sheet has
  no fall/push), sprite mode when files exist, code-drawn chibi `_draw` fallback otherwise;
  `SPRITE_SCALE 0.105`, `FEET_Y 16.0`, offset math in pre-scale texture pixels
  (`offset = (−w/2, FEET_Y/SCALE − h)`, `centered = false`) — the anchor is size-agnostic:
  any canvas works if the character is horizontally centered with feet on the bottom edge.
  **Limitation to fix:** the loader is all-or-nothing (`if not ResourceLoader.exists(path):
  return` on the first miss) — incremental delivery needs a per-file loader.
- `scripts/terrain_visual.gd` — `_draw`-based painterly, `@export var size`, phase-locked to
  world position; five users (main ground, three grove platforms, Bloomstone ground) + the
  new zone platforms get it from the one script. Local space: platform top at −size.y/2.
- `scripts/painted_hills.gd` — sine-sum ridges whose wavelengths all divide `band_width`
  (far 2000, near 2200) so they wrap under `motion_mirroring` (Vector2(2000,0)/(2200,0));
  horizon_y far 140 / near 260. Sky = `GradientTexture2D` 1280×900 Sprite at (0,−90) in a
  `motion_scale (0,0)` layer; `scripts/drifting_clouds.gd` draws clouds in a 2000 px band
  (stays code-drawn — live motion).
- Props are `_draw` code with known logical rects (behavior + collision stay untouched by
  any PNG): boulder r16 (aura code-drawn); plinth r13 (solved gold glow code-drawn); vine
  gate `FRAME Rect2(-15,-50,30,100)` + rails −52…52, slides up 90 px on solve; thorn gate
  36×100, burn = modulate fade; torch — flame at the origin, stand down to local +24–30,
  flame flicker code-drawn; wonder flowers ~24×40 at (x,464) (glow/sparkle code-drawn, node
  sways via rotation); vinyl r9 (spin = node rotation; world-fixed shine compensated in
  `_draw`); fireball halo r7 flickering (code); Wonder Gate arch — PILLAR_X 46, PILLAR_W 22,
  PILLAR_H 160, GROUND_Y 100 → envelope x −60…60, y −125…100 (glow code-drawn).
- Fireball routing (`scripts/fireball.gd`): passes group `player`, burns group `thorns`,
  lights group `torch` areas, despawns on any other body (vine gates eat stray shots);
  420 px/s, 1.2 s lifetime ≈ 504 px range. Torch flame circle r14 must sit on the flight
  line (ground torches at y 470; a torch on a platform at top T goes at (x, T−30)).

**Ambience is band-limited:** `scripts/ambient_grass.gd` exports `end_x := 3600.0`;
`scripts/floating_petals.gd` hardcodes x = sin(i·17.9)·1600 + 1700 (≈100…3300; with sway
±30 → ~70…3330). Both must widen for the extended level (task 3), deterministically.

**Tests (all 13 read; baselines pinned):** `tests/` pattern — `extends SceneTree`,
`_initialize() → await _run()`, `await physics_frame` first (autoload `_ready` hasn't run
during `_initialize`), autoloads via `root.get_node("GameState")`, input via
`Input.action_press/release`, `_check(ok, msg)` + PASS line + quit(0/1). Baselines:
player_movement 5, wonder 3, strength_puzzle 3, fireball 4, shoot 5, embers_puzzle 8,
level_flow 11 (10 placements + record count), completion_trigger 6, completion 11,
lumi_anim 7, gates 8 (4 ok per gate: no-route-over, no-gap-under, two dynamic jump
attempts — `_check_gate` teleports relative to each gate, no hardcoded x); level and
collectibles bare PASS. `tests/test_gates.gd` MARGIN 25 and `test_completion_trigger.gd`
band-top margin 50 are the fairness pins — never weakened.
`scripts/completion_overlay.gd` hardcodes `RECORDS_FORMAT := "Records: %d/5"` — must be
parametrized when the record total grows.

**Tracker:** `EPICS.md` — statuses flip in the same commits that complete items; E7's rule:
style-review findings become new items in E1–E4 (art → E2 remit, level design → E1 remit).
The E7 "Style consistency review" item is `todo`; E1's "Playtest tuning pass" is `review`.
MVP definition of done currently says ~3–5 min / 5 records — both change this round.

**Repos rules encoded below:** one commit per task, Conventional Commits scope
`wonderland`, never push, never stage `review/` or `.opencode/`. Deterministic visuals
(phase-locked, no per-frame randomness) — required for headless stability. 60 fps on
gl_compatibility, web export path preserved. gdlint class-definitions-order (consts before
vars/exports — it bit twice); gdformat reflows long signatures — always re-read the file
after formatting.

## Task breakdown (one commit each; all `backend` — game code and docs, no ui/ design
cycle; art tasks are user-gated and marked)

### Task 1 — record both E7 findings in EPICS.md
- What: tracker bookkeeping for the whole round.
- Steps: **E1** — add four `todo` items: "East extension — Tinderwood Steps ascent",
  "East extension — Twin Gates puzzle", "East extension — Lantern Hollow torch door",
  "East extension — Long Meadow + Wonder Gate relocation", each with Scope/Acceptance
  lines pointing at `docs/level-01-design.md` zones 6–9 and the new tests
  (`test_traversal`, `test_twin_gates`, `test_lantern_door`, updated baselines).
  **E2** — add five `todo` items: "Art asset contract (docs/art-asset-contract.md)" plus
  four user-gated wirings: "Painted Lumi set", "Painted terrain strips", "Painted backdrop
  layers", "Painted prop sprites" (Scope: wire PNGs per the contract, code-drawn fallback
  preserved; Acceptance: full suite green in sprite mode). **E7** — flip "Style
  consistency review" `todo → review` with a findings note (art doesn't match `visuals/`
  → user paints PNGs against the E2 contract; level too easy/short → E1 extension items).
  Append the same finding note to E1's "Playtest tuning pass" item (superseded by the
  extension items). Amend E7's scope line "findings become in-review items in E2–E4" →
  "E1–E4" (the extension items are E1's remit) — and note the new items intentionally
  start `todo` (they were never in review before the findings landed). **MVP definition
  of done**: ~3–5 min → ~8–12 min, "all 5 records" → "all 9 records".
- Files: `EPICS.md`
- Commit: `chore(wonderland): record round-2 findings in epics`
- Done-check (machine-verifiable): `grep -c "East extension" EPICS.md` → 4; the E7 item
  line reads `status: review`; `grep "all 9 records" EPICS.md` hits. No code gates.

### Task 2 — extend docs/level-01-design.md with zones 6–9
- What: the design spec the build tasks implement (user approves/adjusts numbers at the
  plan gate — see Open questions).
- Steps: rewrite the doc's load-bearing sections for the extended level:
  - Zone map + sections: **Zone 6 — Tinderwood Steps (3600…4300)** precision ascent;
    **Zone 7 — The Twin Gates (4300…5000)** sequential Embers→Strength puzzle;
    **Zone 8 — Lantern Hollow (5000…5600)** four-torch door; **Zone 9 — The Long Meadow
    (5600…6000)** finale run. Zones 1–5 stay as the intro, unchanged.
  - Ground geometry: playable ground becomes −100…6000 (a new `EastGround` rect 2500×120
    at (4750,560) overlapping the Bloomstone ground's last 100 px at the same top — every
    existing ground pair overlaps; an exact abutment seam risks capsule catch); still
    continuous, no pits; east fall edge moves to x > 6000, unreachable past the
    relocated trigger. Note in the zone 6 section: StepsP1 gates ground-level travel
    by design (ascent zone); falls land between P1's east edge 3835 and the zone 7
    thorn gate, and re-climbing P1's east face (rise 57) costs at most one re-climb.
  - Puzzle specs: Twin Gates (burn the thorn gate, then push the boulder onto the plinth
    to raise the vine gate — two wonders, strictly sequential) and Lantern Hollow (light
    all four torches to raise the vine gate; two Embers flowers by construction so a
    wasted window can never hard-lock the path — torches stay lit permanently).
  - Placements table: `Record6` (4199,291) Z6, `Record7` (5005,460) Z7, `Record8`
    (5340,412) Z8 (on the Lantern Hollow platform, top 442), `Record9` (5700,410) Z9
    (on the Perch, top 440); `EmbersFlower7` (4380,464), `StrengthFlower7` (4600,464),
    `EmbersFlower8a` (5060,464), `EmbersFlower8b` (5250,464) — nine records total.
  - Wonder Gate moves to (5900,400); target playtime ~8–12 min first run (~5–6 repeat);
    completion criteria: records x/9, three structural gates east (thorn 4500, vine 4940,
    lantern vine 5570) — reaching the gate still implies all puzzles solved.
  - "How it's tested" gains the three new tests; add the jump-feasibility note (tension
    band: rising hops rises 58–62 / gaps 74–78; apex 67.5 caps rises at ~62; flat gaps
    ≤ ~99) so future zone designs inherit the math.
- Files: `docs/level-01-design.md`
- Commit: `docs(wonderland): extend level 01 design with zones 6-9`
- Done-check: `grep -c "Tinderwood\|Twin Gates\|Lantern Hollow\|Long Meadow"
  docs/level-01-design.md` ≥ 8 (zone map rows + section headers); the placements table
  lists nine records (`grep -c "^| Record" docs/level-01-design.md` ≥ 9 rows/entries);
  Wonder Gate position reads 5900. No code gates.

### Task 3 — east ground + Zone 6 Tinderwood Steps + test_traversal
- What: extend the ground to x=6000 and build the precision ascent on it.
- Steps: in `scenes/levels/level_01.tscn` add `EastGround` (StaticBody2D, `Rect 2500×120`
  at (4750,560), `TerrainVisual` child size 2500×120) → ground 3500…6000, top 500,
  overlapping the Bloomstone ground's last 100 px at the same top (no abutment seam for
  the capsule to catch — every existing ground pair overlaps). Platforms (each 140×30
  StaticBody2D + `TerrainVisual` child; StepsP1's body bottom 473 sits 5 px below the
  standing capsule top 468, so P1 gates ground-level travel BY DESIGN — falls from the
  Steps land between P1's east edge 3835 and the zone 7 thorn gate, and re-climbing
  P1's east face (rise 57) costs at most one re-climb; P2/P3 bottoms 413/351 keep the
  ground path clear under them):
  `StepsP1` (3765,458) top 443 (rise 58); `StepsP2` (3983,398) top 383 (rise 60, gap 78
  from P1's east edge 3835); `StepsP3` (4199,336) top 321 (rise 62, gap 76 from 4053).
  `Record6` at (4199,291) — on P3, ~62 px east of the deterministic landing arc (not
  collected by the landing itself; check (d) walks to it). Widen ambience east:
  set `AmbientGrass.end_x = 6000.0` (exported); add exported `band_center`/`band_half_width`
  to `scripts/floating_petals.gd` (defaults 1700.0/1600.0 keep today's behavior byte-for-
  byte) and set 2950.0/3050.0 on the scene node — deterministic, phase-locked as today.
  New `tests/test_traversal.gd`: a `_hop(settle_x, settle_y, target)` helper —
  teleport and settle at (settle_x, settle_y), hold `move_right` 9 frames to reach full
  speed at the edge, press `jump`, hold both up to 50 frames until `is_on_floor`; assert
  the landing (origin y within 3 px of target top − 16, x inside the target span).
  Gap-0 wall-hops (check (a)) use the same helper — the settle point
  sits just west of the obstacle's face, clear of any under-hang. Checks: (a) ground →
  StepsP1 — wall-hop, settle at (3660,484), ~35 px west of P1's west face 3695; (b)
  P1 → P2; (c) P2 → P3; (d) from the P3 touchdown (deterministic landing ≈ (4137,305))
  hold `move_right` ~20 frames (≈77 px), release, then `gs.records == 1`; (e) walk east
  off P3, release input when airborne → lands safe on ground (`is_on_floor`, y ≈ 484,
  x in (4270, 4482) — west of the zone 7 thorn gate; the fall costs at most one
  re-climb of P1's east face). Run the whole test 3× in the done-check to prove frame stability; if a
  hop flakes, tune its gap ±4 px inside the 74–78 band and record the final number in
  `docs/level-01-design.md` in this same commit.
- Files: `scenes/levels/level_01.tscn`, `scripts/floating_petals.gd`,
  `tests/test_traversal.gd` (new), `tests/test_level_flow.gd`,
  `docs/level-01-design.md` (final tuned numbers only)
- test_baseline_change (genuine): `test_level_flow.gd` gains the Record6 placement entry
  and the count check becomes "six vinyl records are placed" — 11 → 12 ok-lines (one
  placement added; the count check is modified, not added).
- Commit: `feat(wonderland): add the tinderwood steps ascent`
- Done-check: `test_traversal` exits 0 printing `TRAVERSAL PASS` with 5 ok-lines, three
  consecutive runs; `test_level_flow` exits 0 with 12 ok-lines including the six-record
  check; full suite green; import + smoke gates clean; the zone 6 EPICS item flips to
  `done` in this commit.

### Task 4 — Zone 7 Twin Gates puzzle + test_twin_gates
- What: the harder combined puzzle — two gates, two wonders, strictly sequential.
- Steps: new `scripts/twin_gates.gd` (mirror of `scripts/garden_gatekeeper.gd`: wires
  `Plinth.solved → VineGate.open`; the thorn gate self-reacts to fireballs) +
  `scenes/puzzle/twin_gates.tscn` (Node2D + script; children: `ThornGate` local (50,450)
  [thorn_gate.tscn], `Boulder` (200,484) [boulder.tscn], `Plinth` (400,490) [plinth.tscn],
  `VineGate` (490,450) [gate.tscn]). Instance `TwinGates` at (4450,0) in `level_01.tscn` →
  global: thorn gate 4500, boulder 4650, plinth 4850 (a 200 px push ≈ 1.6 s inside the 8 s
  window), vine gate 4940. Level children: `EmbersFlower7` (4380,464,
  `wonder_name = &"embers"`), `StrengthFlower7` (4600,464), `Record7` (5005,460) — the
  payoff east of the opened vine gate. New `tests/test_twin_gates.gd` (level-scene
  pattern from `test_gates.gd`): (a) the unburned thorn gate blocks east movement;
  (b) one fireball (spawned on the flight line y≈476) burns it; (c) without Strength the
  boulder creeps < 8 px (60 frames of contact); (d) with Strength it advances > 40 px;
  (e) boulder rested on the plinth (teleport, `test_strength_puzzle` (c) precedent) →
  vine gate `is_open` + collision disabled; (f) the player passes east through both open
  gates (x > 5010).
- Files: `scenes/puzzle/twin_gates.tscn` (new), `scripts/twin_gates.gd` (new),
  `scenes/levels/level_01.tscn`, `tests/test_twin_gates.gd` (new), `tests/test_gates.gd`,
  `tests/test_level_flow.gd`
- test_baseline_change (genuine): `test_gates.gd` adds `_check_gate` for
  `TwinGates/ThornGate` and `TwinGates/VineGate` — 8 → 16 ok-lines (both new gates pinned
  unjumpable, MARGIN 25 unchanged). `test_level_flow.gd` adds 4 placement entries
  (EmbersFlower7, StrengthFlower7, TwinGates, Record7), count → seven — 12 → 16 ok-lines.
- Commit: `feat(wonderland): add the twin gates puzzle`
- Done-check: `test_twin_gates` exits 0 printing `TWIN GATES PASS` with 6 ok-lines;
  `test_gates` 16 ok; `test_level_flow` 16 ok; suite green; gates clean; EPICS flip.

### Task 5 — Zone 8 Lantern Hollow torch door + test_lantern_door
- What: the torch-count gate — the round's one small new mechanic.
- Steps: new `scripts/lantern_hollow.gd` (connects the four torches' `lit` signals to a
  counter; when all four have fired → `VineGate.open()`; ~15 lines, consts before vars
  for gdlint) + `scenes/puzzle/lantern_hollow.tscn` (Node2D + script; children:
  `Torch1` local (180,470), `Torch2` (290,470), `Platform` (380,452) 140×20 +
  `TerrainVisual` child (body 442–462: 6 px walk-under clearance keeps the ground path
  open — a 140×30 at (380,455) would under-hang to 470 and block eastward travel;
  top 442 = a rise-58 hop), `Torch3` (380,412) — on the platform, flame circle
  398–426 straddling the platform flight line, `Torch4` (510,470), `VineGate`
  (570,450)). Instance `LanternHollow` at (5000,0) → global torches 5180/5290/5380/5510
  (all west of the gate band 5555–5585), gate 5570. Level children:
  `EmbersFlower8a` (5060,464), `EmbersFlower8b` (5250,464) — both `wonder_name =
  &"embers"`, both on open ground west of the platform (8b is ~260 px from Torch4
  node-to-node, ~250 px muzzle-to-target — inside the 504 px fireball range);
  **the deliberate two-flower redundancy keeps the hollow soft-lock-free** (torches
  stay lit permanently; a wasted first window gets a second). `Record8` (5340,412) on
  the platform beside Torch3. New `tests/test_lantern_door.gd`:
  (a) three of four torches lit (fireballs spawned on each flight line) → gate stays
  closed; (b) the fourth → `is_open` + collision disabled; (c) a fifth fireball at a lit
  torch changes nothing (idempotent); (d) the player passes east (x > 5590); (e) a
  ground-level stray fireball fired west of the platform cannot light Torch3 (the
  ground flight line ~476 passes under both the platform body 442–462 and Torch3's
  circle 398–426 — assert Torch3 stays unlit); (f) a platform-level shot at Torch3
  cannot reach Torch4 (Δy 54 > flame r14 — assert Torch4 stays unlit until shot at
  from ground level).
- Files: `scenes/puzzle/lantern_hollow.tscn` (new), `scripts/lantern_hollow.gd` (new),
  `scenes/levels/level_01.tscn`, `tests/test_lantern_door.gd` (new), `tests/test_gates.gd`,
  `tests/test_level_flow.gd`
- test_baseline_change (genuine): `test_gates.gd` adds `_check_gate` for
  `LanternHollow/VineGate` — 16 → 20 ok-lines. `test_level_flow.gd` adds 4 placement
  entries (EmbersFlower8a, EmbersFlower8b, LanternHollow, Record8), count → eight —
  16 → 20 ok-lines.
- Commit: `feat(wonderland): add the lantern hollow torch door`
- Done-check: `test_lantern_door` exits 0 printing `LANTERN DOOR PASS` with 6 ok-lines;
  `test_gates` 20 ok; `test_level_flow` 20 ok; suite green; gates clean; EPICS flip.

### Task 6 — Zone 9 Long Meadow + Record9
- What: the finale run + the ninth record on a tense optional perch.
- Steps: in `scenes/levels/level_01.tscn`: `Perch` platform (140×20 at (5700,450) +
  `TerrainVisual` child → body 440–460, top 440 — a rise-60 hop from the ground within
  the pinned feasibility band, AND 8 px walk-under clearance so the ground run to the
  Wonder Gate stays open: a 140×30 at (5700,455) would under-hang to 470 and block the
  finale, the same trap the plan review caught in Lantern Hollow) and `Record9`
  (5700,410) on the Perch. Layout-only zone — open meadow to the Wonder Gate. Extend
  `tests/test_traversal.gd` with two checks: (f) ground → Perch, from the
  EAST (a westward `_hop` with a settle at (5850,484), run-up ≈20 px west of
  the Perch's east face 5770 — build correction: the planned west-side
  wall-hop is impossible, the perch is walk-under so it is no wall, and the
  lantern gate's east face 5585 leaves only 45 px west of the perch, too
  tight for the ~46 px of rise-band travel a full-speed takeoff needs; the
  east-side hop is the intended route — run under the perch toward the
  Wonder Gate, then hop back up; the perch is optional content but
  "all 9 records findable" is an MVP criterion, so its reachability is
  pinned headless); (g) walk west from the landing to Record9, then
  `gs.records == 2` after the full run (Record6 + Record9).
- Files: `scenes/levels/level_01.tscn`, `tests/test_traversal.gd`,
  `tests/test_level_flow.gd`
- test_baseline_change (genuine): `test_level_flow.gd` adds the Record9 placement, count
  → nine — 20 → 21 ok-lines; `test_traversal` 5 → 7 ok-lines.
- Commit: `feat(wonderland): add the long meadow finale zone`
- Done-check: `test_traversal` exits 0 with 7 ok-lines (3× consecutive runs);
  `test_level_flow` 21 ok including "nine vinyl records are placed"; suite green; gates
  clean; EPICS flip.

### Task 7 — move the Wonder Gate east + dynamic records total
- What: the level's new ending — gate relocation plus the overlay/total parametrization.
- Steps: in `scenes/levels/level_01.tscn` move `WonderGate` (3525,400) → **(5900,400)**
  (trigger spans 5880–5920; ground ends 6000 — the same ~80 px overrun margin as today).
  `scripts/game_state.gd`: add `var records_total := 0`. `scripts/level.gd`: in `_ready`,
  count level children named `Record*` (the `test_level_flow` prefix convention) and set
  `GameState.records_total` — the scene is the single source of the total.
  `scripts/completion_overlay.gd`: `RECORDS_FORMAT := "Records: %d/%d"` with
  `maxi(GameState.records_total, GameState.records)` as the denominator (robust in
  synthetic test scenes). HUD counter label unchanged (shows the count only).
- Files: `scenes/levels/level_01.tscn`, `scripts/game_state.gd`, `scripts/level.gd`,
  `scripts/completion_overlay.gd`, `tests/test_level_flow.gd`,
  `tests/test_completion_trigger.gd`, `tests/test_completion.gd`
- test_baseline_change (genuine — the level's end moved and the total grew; no assertion
  weakened): `test_level_flow.gd` — `WonderGate` entry becomes (5900,400), still 21
  ok-lines. `test_completion_trigger.gd` — teleport 3400 → 5770 and check (d) bounds
  `< 3590 and > 3400` → `< 5990 and > 5770`; still 6 ok-lines (band-top margin 50
  unchanged). `test_completion.gd` — both teleport sites 3400 → 5770 and the label
  assertion `"Records: 2/5"` → `"Records: 2/9"`; plus one new check — after `R`, the
  fresh scene's `_ready` re-counts `records_total` back to 9 (the scene is the single
  source of the total) — 11 → 12 ok-lines.
- Commit: `feat(wonderland): move the wonder gate east and total records dynamically`
- Done-check: `test_completion` exits 0 printing `COMPLETION PASS` with 12 ok-lines
  including `Records: 2/9` and the restart re-count; `test_completion_trigger` 6 ok
  with the new bounds; `test_level_flow` 21 ok with `WonderGate` at (5900,400); full
  suite (16 files) green; smoke clean; `grep records_total scripts/game_state.gd
  scripts/level.gd` hits; EPICS flip.

### Task 8 — the art asset contract: docs/art-asset-contract.md
- What: the checked-in spec the user paints against — per-area file layout, naming,
  dimensions, anchors, static-vs-strip, and the style language of the four shared refs.
- Steps: write `docs/art-asset-contract.md` with:
  - **Global rules:** PNG only, 32-bit RGBA transparent, straight alpha, under `assets/`
    subdirectories (`assets/lumi/`, `assets/terrain/`, `assets/backdrop/`,
    `assets/props/`); paint sources stay outside the repo; `visuals/` is the source of
    truth and never modified — the engine consumes PNGs exactly as painted (no
    re-coloring); `scripts/palette.gd` is only the code-drawn fallback palette; every
    area wires independently with the code-drawn art as the automatic fallback
    (ResourceLoader.exists pattern), so partial delivery is fine; no per-frame
    randomness anywhere.
  - **Style language (qualitative, from the shared refs):** terrain — plush moss-cushion
    grass edges draping over cliff edges, layered soft-edged brush strokes, tufts and
    individual blades up close, warm terracotta-brown earth, moss cascading down sides,
    smooth rounded pebbles, saturated foreground → pastel distance; hero — chibi
    1:2.5–3 head-to-body, oversized feet, NO hard outlines (edges by color separation
    and soft shading), mustard beret with leaf sprout, olive cloak with light-sage
    lining and wooden toggle, cream turtleneck, dark-green ribbed socks, saddle-brown
    buckle boots, tan satchel, top-left key light; key art — warm late-morning gouache
    washes, cooler + desaturated distance; night lofi — indigo-to-navy sky, warm amber
    lantern glows, diffuse additive halos (this ref informs the vinyl/torch glows).
  - **Lumi (`assets/lumi/`):** six files — `idle.png run.png jump.png fall.png land.png
    push.png` (the current four + the two remapped states). One static pose per state
    (contract v1; in-state strips are a later iteration that would extend the
    consumer). Consistent square canvas, recommend 384×384; character horizontally
    centered, **feet touching the bottom edge** on every frame, consistent feet/eye
    lines across frames (state swaps must not pop); painted facing right (the player
    flips for left); the consumer is size-agnostic (`lumi_visual.gd` `_apply_frame`
    centers x and anchors the canvas bottom at FEET_Y 16.0 parent px, SPRITE_SCALE
    0.105). Until a file lands its remap stays (fall→jump, push→run).
  - **Terrain (`assets/terrain/`):** `grass_strip.png` 512×64 — horizontally seamless/
    tileable, plush grass lip with tufts painted ABOVE the strip's top edge (they
    overhang the platform edge upward); `earth_tile.png` 512×512 — seamless both axes,
    warm terracotta earth, depth bands, moss cascades, rounded pebbles. Anchors in
    `terrain_visual.gd` local space (platform top = −size.y/2): the grass strip's
    BOTTOM sits at platform_top + 12 px, the earth tile fills from platform_top + 12
    down to the platform bottom; both consumed via `draw_texture_rect(tile = true)` so
    any platform size works. Static. All terrain users pick both up from the one
    script.
  - **Backdrop (`assets/backdrop/`):** `hills_far.png` **exactly 2000 px wide**,
    `hills_near.png` **exactly 2200 px wide** (hard requirement — the widths equal the
    `motion_mirroring` values, so left and right edges must match pixel-exactly for a
    seamless wrap; recommend heights 560/520); ridge baseline painted at the horizon
    (far 140, near 260) with ~100 px of sky above the ridge tops and the hill body
    filled to the canvas bottom. `sky.png` 1280×900 — a cloud-free or faint-wisp
    late-morning wash (the drifting clouds stay code-drawn live motion on top);
    consumed by a new `scripts/sky_sprite.gd` on `Sky/SkyLayer/SkySprite` that swaps the
    texture only when the PNG exists (the GradientTexture2D stays as fallback). Static.
  - **Props (`assets/props/`)** — one PNG per prop, static, behavior + collision
    untouched (collision is LARGER than the drawn art — plinth r14 vs drawn r13,
    vinyl r10 vs drawn r9, torch flame r14, flower r12, fireball r6 — the canvas
    covers the paint envelope, not the collision), centered on the node origin unless
    noted; live effects stay code-drawn:
    `boulder.png` 64×64 (aura code-drawn) · `plinth.png` 64×64 (solved gold glow
    code-drawn) · `vine_gate.png` 96×128 (logical band 30×100 centered; slides up with
    the node on solve) · `thorn_gate.png` 96×128 (burn = modulate fade, rides the
    sprite) · `flower_strength.png` + `flower_embers.png` 96×160 each (bloom centered
    at the point mapping to local (0,−14); canvas bottom maps to local y ≈ +36 so the
    stem roots at ground level — a deliberate improvement over the code's floating
    stem; node sway/rotation rides the sprite; glow stays code-drawn) · `vinyl.png`
    32×32 (spin = node rotation; the world-fixed shine stays code-drawn) · `torch.png`
    48×96 (stand + cup only; the lantern cup's mouth must map to local (0,0) — the
    flame origin — and the canvas bottom to local y ≈ +30; the flame itself stays
    code-drawn with its flicker) · `fireball.png` 32×32 (solid core + mid tones; the
    translucent crimson halo stays code-drawn with the flicker) · `wonder_gate.png`
    256×480 (the code-drawn arch's exact envelope is x −61…61 / y −123…100 — pillars
    at ±46, caps to ±61, arch-arc top −123; arch horizontally centered, **ground
    line = bottom edge**; the consumer anchors bottom-center at the gate node's local
    (0, 100); the vista glow stays code-drawn). Missing props simply keep their
    code-drawn look.
- Files: `docs/art-asset-contract.md` (new)
- Commit: `docs(wonderland): add the art asset contract`
- Done-check: `grep -c "assets/" docs/art-asset-contract.md` ≥ 10 (every introduced file
  path named); every script path the doc references exists
  (`grep -o "scripts/[a-z_]*\.gd" docs/art-asset-contract.md | sort -u` → all real);
  the six Lumi files, two terrain files, three backdrop files, and ten prop files are
  each named with a dimension and an anchor rule. No code gates. EPICS flip (contract
  item → done).

### Task 9 — USER-GATED: painted Lumi set
- **Blocked until the user delivers `assets/lumi/` repaints plus the two new states**
  (six files: idle, run, jump, fall, land, push — the contract's Lumi section).
- Steps: commit the PNGs (+ their `.import` files after the import gate); rework
  `scripts/lumi_visual.gd`'s loader from all-or-nothing to per-file: `FRAME_PATHS` holds
  the six canonical paths plus the remap table (fall→jump, push→run); a state loads its
  own file when present, else its remap target's file; sprite mode activates with ≥1
  texture; the code-drawn chibi stays only when zero textures exist (today's behavior
  when nothing is delivered). Partial delivery is a first-class case — e.g. only
  `fall.png` landing keeps the other three original PNGs in sprite mode with fall
  un-remapped for the first time; make that an explicit conditional test check.
  Update the doc comment.
- Files: `assets/lumi/*.png`, `scripts/lumi_visual.gd`, `tests/test_lumi_anim.gd`
- test_baseline_change (genuine): `test_lumi_anim.gd` gains two conditional checks —
  when `fall.png` exists, fall's texture differs from jump's; when `push.png` exists,
  push's differs from run's — 7 → 9 ok-lines once the files land (the test stays green
  at 7 before delivery).
- Commit: `feat(wonderland): wire painted lumi frames`
- Done-check: `test_lumi_anim` exits 0 printing `LUMI ANIM PASS` with 9 ok-lines; full
  suite green **in sprite mode** (PNGs present); import gate clean; gdformat/gdlint on
  the touched script. EPICS flip.

### Task 10 — USER-GATED: painted terrain
- **Blocked until the user delivers `assets/terrain/grass_strip.png` + `earth_tile.png`.**
- Steps: commit the PNGs; add a PNG mode to `scripts/terrain_visual.gd`: when both files
  exist, `_draw` renders the earth tile (`draw_texture_rect` tile=true) from platform
  top + 12 px down to the bottom and the grass strip tiled along the top (strip bottom
  at top + 12, tufts overhanging above the edge), anchored per the contract; otherwise
  the existing painterly paint runs unchanged (byte-identical path when absent). All
  terrain users — main ground, grove platforms, `EastGround`, zone platforms, Bloomstone
  ground — pick it up via the one script automatically.
- Files: `assets/terrain/*.png`, `scripts/terrain_visual.gd`
- Commit: `feat(wonderland): wire painted terrain strips`
- Done-check: full suite green (visual-only — no behavior test changes); import + smoke
  gates clean; `grep ResourceLoader.exists scripts/terrain_visual.gd` hits (the
  fallback branch is preserved). User paint review vs `visuals/01-gameplay.png` noted as
  user QA, not a machine gate. EPICS flip.

### Task 11 — USER-GATED: painted hills + sky
- **Blocked until the user delivers `assets/backdrop/hills_far.png` (exactly 2000 px
  wide), `hills_near.png` (exactly 2200 px wide), `sky.png` (1280×900).**
- Steps: commit the PNGs; add a PNG mode to `scripts/painted_hills.gd`: when the file
  exists, `_draw` renders it across local x 0…band_width (ridge baseline at horizon_y)
  instead of the sine paint — mirroring stays seamless because the file width equals
  `band_width`; otherwise the code paint runs unchanged. New `scripts/sky_sprite.gd`
  (Sprite2D script: if `res://assets/backdrop/sky.png` exists → `texture = load(...)`,
  else the scene's GradientTexture2D stays) attached to `Sky/SkyLayer/SkySprite` in
  `scenes/levels/level_01.tscn`. Drifting clouds stay code-drawn on top.
- Files: `assets/backdrop/*.png`, `scripts/painted_hills.gd`, `scripts/sky_sprite.gd`
  (new), `scenes/levels/level_01.tscn`, `tests/test_level_flow.gd`
- test_baseline_change (genuine): `test_level_flow.gd` gains two conditional checks —
  when the PNGs exist, far width == 2000 and near width == 2200 (the mirroring contract
  pinned headless) — 21 → 23 ok-lines post-delivery.
- Commit: `feat(wonderland): wire painted backdrop layers`
- Done-check: `test_level_flow` exits 0 with 23 ok-lines (both width checks); full suite
  green; smoke clean; `grep sky_sprite scenes/levels/level_01.tscn` hits. EPICS flip.

### Task 12 — USER-GATED: painted props
- **Blocked until the user delivers any subset of `assets/props/` per the contract**
  (missing props keep their code-drawn look — each file is independent).
- Steps: commit the PNGs; add `scripts/painted_prop.gd` — a tiny shared helper (static:
  attach a centered Sprite2D child to a node when its PNG exists, else nothing) — one
  helper over nine copies; wire it into `boulder.gd`, `plinth.gd`, `gate.gd`,
  `thorn_gate.gd`, `torch.gd`, `wonder_flower.gd`, `vinyl_record.gd`, `fireball.gd`,
  `wonder_gate.gd`: each `_draw` returns early for the painted body when the sprite is
  active (lumi_visual's dual-mode pattern) while the live effects stay code-drawn.
  Effect layering: under-body effects (boulder aura, flower glow, fireball halo) stay in
  the parent's `_draw` (children render on top of the parent's self-draw, so the sprite
  covers them correctly and the glow rims read around it); over-body effects (vinyl
  world-fixed shine, torch flame, plinth solved glow) draw on a helper-created overlay
  child added after the sprite; the vinyl overlay must counter-rotate every frame
  (`overlay.rotation = -rotation`) — it inherits the node's spin and the shine is
  world-fixed by design. Anchors per the contract (centered on the origin except
  torch bottom→local +30, wonder_gate bottom-center→local (0,100), flowers bottom→local
  +36).
- Files: `assets/props/*.png`, `scripts/painted_prop.gd` (new), the nine prop scripts
- Commit: `feat(wonderland): wire painted prop sprites`
- Done-check: full suite green in sprite mode (strength_puzzle, embers_puzzle, gates,
  twin_gates, lantern_door, completion all pass with sprites attached — behavior and
  collision untouched); import + smoke gates clean; `grep -c painted_prop` hits in all
  nine scripts. User paint review noted. EPICS flip.

## Edge cases already known

- **Rising-hop feasibility caps the difficulty band:** apex 67.5 px means rises above
  ~65 are unreachable and rising-hop gaps must shrink as rises grow (62 → gaps ≲ 78).
  Baked into tasks 3/6 via `test_traversal`; the tuning protocol (±4 px inside the band,
  doc updated in the same commit) is the release valve.
- **Traversal determinism:** `_hop` is frame-exact at `--fixed-fps 60` (run-up 9 frames →
  full speed at the edge); margins (~5–6 px clearance, ~15 px landing depth) absorb ±2
  frames of tuning drift; the 3× consecutive-run done-check proves stability.
- **Teleports in tests never cross puzzle state:** zone tests teleport past closed gates
  freely (existing `test_gates` precedent) and settle points are chosen clear of wonder
  flowers so no test accidentally consumes one.
- **No new pits:** continuous ground everywhere — falls from platforms land on ground
  (pinned by traversal check (e)); a pit would turn the single-spawn `KILL_Y` respawn
  into a multi-minute walk-back (soft checkpoints are post-MVP, so pits stay out).
- **Platform under-hangs:** every elevated platform whose ground path must stay open
  keeps its body bottom above the standing capsule top 468 — Lantern Hollow's platform
  (140×20 at local (380,452) → bottom 462, 6 px clearance) and the Perch (140×20 at
  (5700,450) → bottom 460, 8 px clearance); StepsP1 is the deliberate exception (ascent
  gate, bottom 473 — falls land between 3835 and the thorn gate, re-climb rise 57);
  StepsP2/P3 sit far above the path (bottoms 413/351). A fall into the P2/P3 gap
  lands on ground (pinned by traversal check (e)).
- **Stray-shot geometry (Lantern Hollow):** a ground-level fireball (flight line ~476)
  cannot false-light Torch3 (circle 398–426) and passes under the platform (442–462)
  without despawning on it; a platform-level shot at Torch3 cannot reach Torch4
  (Δy 54 > flame r14) — pinned as `test_lantern_door` checks (e)/(f).
- **Restart re-counts the record total:** after `R`, the fresh scene's `_ready` resets
  `GameState.records_total` to the scene's count — pinned in `test_completion`.
- **Sequential wonders only:** `start_wonder` overwrites the active wonder — Twin Gates
  and Lantern Hollow never require two wonders at once; picking the second zone-8
  flower while the first window runs simply refreshes it.
- **Soft-lock policy:** zone 7 replicates the accepted single-use-flower risk profile
  (200 px push ≈ 1.6 s inside 8 s — the same "kept small by spacing" reasoning as the
  Gatekeeper); zone 8's four-torch door is more waste-prone, hence the second Embers
  flower by construction; torches/gates stay permanently lit/open once triggered, so
  partial progress is never lost.
- **Sequence-break calculus:** three vine gates total make the known
  boulder-parked-as-a-step trick marginally more attractive; completion deliberately
  checks no puzzle state, so the calculus is unchanged — flagged, not fixed (post-MVP
  backlog item).
- **Overlay staleness intra-round:** from task 3 the placed record count exceeds the
  overlay's hardcoded `/5` until task 7 parametrizes it — transient, tests unaffected
  (`test_completion` collects via the API, not placement).
- **Ambience coverage:** `ambient_grass.end_x` and the petals band must widen east
  (task 3) or zones 6–9 sit in dead air; both stay deterministic/phase-locked.
- **Fireball geometry:** all zone 7/8 targets sit on standing flight lines within the
  504 px range (largest: flower 5060 → Torch4 5510 = 450 px); the vine gate eats stray
  shots (StaticBody2D → despawn) — readable, not blocking.
- **gdlint/gdformat gotchas:** new scripts (`twin_gates.gd`, `lantern_hollow.gd`,
  `sky_sprite.gd`, `painted_prop.gd`) order consts before vars/exports; re-read every
  file after formatting (gdformat reflows long signatures).
- **Probe gotchas:** `await physics_frame` before touching autoloads in `_initialize`;
  `-s` needs in-project scripts (probe_tmp.gd pattern, delete after including stray
  `.uid`/`.import`).
- **PNG-gated tests:** conditional checks (Lumi distinct frames, hill band widths) pass
  identically before and after delivery — baselines shift only when the files exist.

## Open questions for the user (plan gate — approve/adjust each)

1. **Difficulty numbers:** four new zones (nine total), records 5 → 9, target ~8–12 min
   first run (~5–6 repeat); tension ramp rises 58→62 / gaps 78→74 (your 60–70 px rise
   band tops out at ~62 — apex is 67.5 px — and rising-hop gaps must sit at 74–78,
   below the 75–85 flat-gap band; flat gaps stay ≤ ~99). Approve or adjust?
2. **New-puzzle mix:** Twin Gates (sequential Embers→Strength, pure scene reuse) +
   Lantern Hollow (a four-torch door — the round's one small new mechanic, ~15-line
   assembly script). Keep the torch door, or make zone 8 pure-reuse (torches as
   ambience, no gate)?
3. **Zone names:** Tinderwood Steps / The Twin Gates / Lantern Hollow / The Long Meadow —
   placeholders; rename freely.
4. **Soft-lock policy:** a second Embers flower in zone 8 (redundancy by construction)
   vs flower respawn (a post-MVP decision). Propose redundancy now.
5. **Wonder Gate final position:** (5900,400) with ground ending at 6000 (same ~80 px
   overrun margin as today). Approve?
6. **Asset contract doc:** `docs/art-asset-contract.md`. Approve the location?
7. **Lumi paint set:** six states (current four + fall + push), one static pose per
   state in contract v1 — in-state animation strips would extend the consumer and are a
   later iteration. Approve?
8. **Hills band widths:** painted bands at exactly 2000/2200 px (locked to today's
   `motion_mirroring`), or re-parametrize mirroring to the paint? Propose exact widths.

## Verification plan (all commands from the game root; gates run after every task
that touches the listed area)

- Format/lint (every task touching `.gd`):
  `PATH="$HOME/.local/bin:$PATH" gdformat <touched .gd files>` then
  `PATH="$HOME/.local/bin:$PATH" gdlint <touched .gd files>` → exit 0 (max line 100);
  re-read each file after formatting.
- Import (every task adding scripts/scenes/assets):
  `godot --headless --path . --import` → exit 0; commit new `.uid` and `.import` files
  next to their sources; `.godot/` stays ignored.
- Tests (per task): `godot --headless --path . --fixed-fps 60 --quit-after 900
  -s res://tests/<name>.gd` → exit 0 AND its PASS line AND zero
  `^(SCRIPT ERROR|ERROR):` in the log (`ObjectDB instances leaked` is pre-existing
  noise, ignored). Full suite = 16 files: player_movement 5, wonder 3, strength_puzzle 3,
  fireball 4, shoot 5, embers_puzzle 8, level_flow 21 (23 post task 11), gates 20,
  completion_trigger 6, completion 12, lumi_anim 7 (9 post task 9), traversal 7,
  twin_gates 6, lantern_door 6; level + collectibles bare PASS.
- Smoke (every task): `godot --headless --path . --fixed-fps 60 --quit-after 120` →
  exit 0 and zero `^(SCRIPT ERROR|ERROR):` in the log.
- Repo hygiene: one commit per task, scope `wonderland`; never push; never stage
  `review/` or `.opencode/`; EPICS statuses flip in the completing commits.
- Manual QA (user only, not a done-check): run the extended level start→end for feel;
  paint review of each wired area against `visuals/`.

## Risks

- **Precision-hop fairness:** the tightest required hop has ~5 px clearance at full
  speed — mitigated by the deterministic `test_traversal` (3× stability runs) and the
  in-band tuning protocol; the design doc records the settled numbers.
- **Test-baseline churn across tasks 3–7:** planned and itemized per task; every change
  is a genuine behavior change (more placements, more gates, the moved ending, the
  record total) — no assertion is weakened (MARGIN 25, band-top 50, all dynamic
  gate-attempt patterns unchanged).
- **Soft-lock on the required path:** zone 7 matches the accepted single-use-flower
  profile; zone 8's door is the most waste-prone element in the level, hence the second
  flower — if the user prefers respawning flowers instead, that's a small later change
  (flagged in open questions).
- **User-gated tasks may block indefinitely:** all non-gated work (tasks 1–8) lands
  first; the contract doc lets the user paint in parallel; each art area wires
  independently so partial delivery still ships.
- **PNG technical requirements:** seamless terrain tiles and exact-width hill bands are
  hard requirements — a non-conforming hill band fails its conditional width test; a
  non-seamless terrain tile shows visible seams (caught in user paint review, not
  headless).
- **Renderer/perf:** PNG modes use only `Sprite2D` and `draw_texture_rect` — inside
  gl_compatibility, web path preserved; a handful of large textures keeps 60 fps
  headroom.
- **Backward compatibility:** every fallback path must stay byte-identical when PNGs
  are absent (that's how the suite runs pre-delivery) — the `ResourceLoader.exists`
  branches are load-bearing and grep-checked.
