# Wonderland — painterly push: closing the code-drawn gap to the painted reference (round label: Painterly-push)

## Goal

The user compared a live screenshot against `visuals/01-gameplay.png` and judged
**"still the graphics don't fit."** They chose BOTH tracks: (1) this code painterly
push — closing what code can reach now — and (2) they keep painting PNGs per
`docs/art-asset-contract.md`, wired on arrival. This round is track 1 only: grow the
committed sky consumer into painted-first + a painterly code-wash fallback (the
flat gradient's warm stop never rendered — the fallback is what read flat
grey-blue), probe-retune the fallback palette toward the reference's greens, kill
the dark outline strokes that read "vector vs painted" (the always-rendering ones
first), rework the fallback treeline organic, and push the hills' fallback washes
toward the reference's warm-cool depth — with zero gameplay changes
and zero painted-asset changes.

## Non-goals

- **No gameplay/physics/collision changes** — no shapes, masks, layers, tunables,
  trajectories. Visual scripts and scene VISUAL properties only. All 25 suites stay
  green at their live baselines; a broken pin is a bug in the change, never a test
  edit. **This round adds zero test-file changes.**
- **No painted asset is modified** — `assets/` untouched (the user's PNGs and their
  wiring are committed shared code now; their uncommitted strays, when any, are
  never touched, never staged, never reverted). `visuals/` is
  never modified. The only painted wiring this round touches is growing the
  committed sky consumer (`scripts/sky_sprite.gd`) into the contract-promised
  painted-first + code-fallback shape, for a PNG that already sits on disk.
- **No new code-drawn mid-hills layer** (user decision — it would clash with the
  painted far/near bands). The hills work shrinks to fallback-only polish.
- **No round-5 (hills, chutes, zones 10–12) work** — planned, not landed; this
  round does not assume its geometry or tests. **Round 4 (crouch & slide) has
  landed** (`bef59ac`) — its `tests/test_crouch_slide.gd` joins the entry sweep at
  its live count, its code is untouched, and only its painted crouch/slide frames
  are missing (the remap keeps them on existing frames) — that painting is track
  2, not this round.
- **No clocks, no per-frame randomness** anywhere in the round; the sky is static
  (no per-frame `queue_redraw`); `review/` never staged; `.opencode/handoff.md`
  untouched; no PNG delivery beyond wiring `sky.png`.

## Context (verified at HEAD `dd7d705`, branch `add-wonderland` — the user's track-2 painted set is COMMITTED)

**The base:** HEAD is `dd7d705`, past the round-4 crouch/slide merge (`bef59ac`) and
`b23989d "update graphics"` — which committed the user's entire painted track: all
six Lumi frames, all 17 prop PNGs + their wiring, the terrain strips, the backdrop
hill bands, and a first-pass sky consumer (`scripts/sky_sprite.gd`). The working
tree is clean apart from the user's `.opencode/plans/wonderland-round-5/` (theirs,
untouched) and this plan dir. The suite is **25 files** now (`test_crouch_slide.gd`
landed with round 4). Expected live numbers at the round-entry sweep (recorded at
entry, ridden as-is): the `edf601d`-era table PLUS the two conditional painted
checks in `tests/test_level_flow.gd` L114–118 now ACTIVE and passing (band widths
exactly 2000/2200 — hills_far/near are exactly those sizes) → `level_flow` reads
**44**; `test_lumi_anim` reads **11** (9 base with crouch/slide + fall/push
conditionals active — `crouch.png`/`slide.png` do not exist, so their conditionals
stay dormant); `test_crouch_slide` at its live count (recorded at entry).

**The track-2 delivery (COMMITTED at `b23989d`):** all six Lumi
frames under `assets/lumi/` (incl. `fall.png`/`push.png`, wired per-file via
`FRAME_REMAP` in `scripts/lumi_visual.gd`), all 17 prop PNGs under `assets/props/`
(each consumer grown a `painted_prop.gd` branch), the terrain strips
(`assets/terrain/grass_strip.png` + `earth_tile.png`, wired in
`scripts/terrain_visual.gd` via `_painted_terrain()`), the backdrop hill bands
(`assets/backdrop/hills_far.png`/`hills_near.png`, wired in `scripts/painted_hills.gd`
via `_painted_band()` with a strict `get_width() != int(band_width)` guard), and
`assets/backdrop/sky.png` (1600×1067 — NOT the contract row's 1280×900; the PNG
wins, consumed as painted) wired by a committed first-pass consumer:
`scripts/sky_sprite.gd`, attached to `SkySprite` (ext_resource "26_sky", scene
L72), a `_ready()` texture-swap — so **the painted sky already renders in normal
play**; the flat gradient remains the scene fallback (and its warm stop never
rendered — the fallback is what shows flat if the PNG goes missing). Task 2 grows
the consumer into the contract's painted-first `_draw()` + code-wash fallback
shape. `scripts/painted_prop.gd` is the shared helper (`load_texture` =
`ResourceLoader.exists` gate). That leaves the always-code-drawn surfaces (the
list below) plus the sky's broken gradient fallback as the round's sky work.

**What still renders code-drawn in normal (painted) play** — the round's true visible
surface, verified by grepping every consumer: `scripts/ambient_grass.gd`,
`scripts/ambient_flora.gd` (no PNG consumers exist for either), the fireflies half of
`scripts/ambient_butterflies.gd`, `scripts/drifting_clouds.gd`,
`scripts/floating_petals.gd`, `scripts/wonder_burst.gd`, the five HUD Control scripts
(`record_icon.gd`, `hearts_row.gd`, `wonder_icon.gd`, `hint_card.gd`,
`hud_flourish.gd`), the torch flames + order pips, the bramble ember dots, the vinyl
specular shine, the flower glow/sparkle — and the sky's flat gradient fallback
until task 2 (normal play renders the painted swap).
Everything else (terrain, hills, trees, critters, props, Lumi) is painted-render with
a code-drawn fallback.

**The sky, precisely (the diagnosis corrected — the code wins):** a sky DOES exist.
`scenes/levels/level_01.tscn` L62–72: `Sky` (ParallaxBackground) → `SkyLayer`
(ParallaxLayer, `motion_scale (0, 0)` — screen-fixed) → `SkySprite` (Sprite2D at
`(0, -90)`, `centered = false`, script = `scripts/sky_sprite.gd` via ext_resource
"26_sky" — the committed consumer, a `_ready()` texture-swap of
`assets/backdrop/sky.png` at its native 1600×1067 — texture = `GradTex_sky`, a
1280×900 `GradientTexture2D`
with two stops `(0.78, 0.85, 0.95)` → `(0.96, 0.89, 0.82)`, `fill_to (0, 1)`,
still the scene's fallback).
`project.godot` sets no clear color (only `[rendering]` gl_compatibility +
`[physics] interpolation=false`), and `scripts/main.gd` is restart-polling only — so
the flat grey-blue is **not** the default clear color. It is a gradient-visibility
bug: the viewport is 1280×720 and the 900-px canvas hangs from y = −90, so the
screen shows texture rows 90…810 = gradient offsets **0.10–0.90 — the warm stop at
offset 1.0 never renders**. The visible band is the cool top stop alone. The camera
(`Spawn/Player/Camera2D`, rigid child, `position_smoothing_enabled = false`, no
`limit_*` anywhere) moves the world, never the screen-fixed sky — the 1280×900 canvas
covers the 720 viewport with 90 px headroom and a 180 px below-screen tail, and
KILL_Y falls (y > 1200, `scripts/level.gd`) can never expose a gap. The painted
PNG at native 1:1 under the sprite's `(0, -90)`, `centered = false` covers the
viewport edge-to-edge (x 0…1600 ⊇ 0…1280, y −90…977 ⊇ 0…720) with no aspect
distortion — task 2 draws it native, and the wash's cream transition is probe-tuned
to sit at the painted PNG's horizon.

**The palette (verified read of `scripts/palette.gd`):** greens are
`SAGE_GREEN 7A9E74`, `SAGE_DEEP 3C4F2A`, `TUFT_YELLOW C1C158`, `STONE_GREY 80807A`;
`CLOAK_OLIVE 5C7A41` is the hero cloak (the contract's "olive cloak",
`visuals/02-hero.png`) but is also borrowed by world scripts — `ambient_trees.gd`'s
crown tier, `brambling.gd`'s under-layer, `gate.gd`'s weave, `ambient_flora.gd`'s
bush blobs, `squash_mushroom.gd` L65's cap speck. `INK_DARK` (HUD's ink) and the
fire palette (`EMBER_RED`/`EMBER_ORANGE`/
`FLAME_GOLD`) are contract-owned. Hardcoded literal copies of palette values also
exist (verified): `boulder.gd`'s moss cascade — `(0.478, 0.62, 0.455, 0.95/0.8)`
(`SAGE_GREEN` copies) and `(0.36, 0.50, 0.34, 0.9/0.75)` — `gate.gd`'s
`(0.27, 0.36, 0.19)` and `(0.36, 0.50, 0.34)`, `wonder_flower.gd` L61's
`(0.36, 0.50, 0.34)` stem-shadow family, and `level_01.tscn`'s `NearHills` `hill_color = Color(0.478, 0.62, 0.455, 1)` (the far
band is `(0.66, 0.75, 0.63)` ≈ A8BFA1, the round-2 probe value). The reference's
sampled greens read cooler/bluer/more saturated than ours — but **the probe (task 0)
is the arbiter of every value**, not any hand-picked number in this plan or in the
original diagnosis.

**The outline audit (verified grep of every `_draw` script):** the reference has zero
hard outlines. Our offenders, with rendering mode re-read at HEAD (`dd7d705`):
`terrain_visual.gd` L61 `draw_polyline(edge_points, Palette.SAGE_DEEP, 2.0)` — the
grass lip underline, the single biggest "vector" tell at gameplay zoom
(**fallback-only**: terrain is painted); `ambient_flora.gd` L59's `INK_DARK` stone
speck (**always renders** — the one guaranteed-visible kill); `torch.gd` L62's cup
disc (fallback-only) **+ L74's unlit-flame `INK_DARK` dot — ALWAYS renders in
painted mode** (the unlit cup's flame dot is code-drawn on the painted stand);
`checkpoint_lantern.gd` L57's cup disc (fallback-only) **+ L65's unlit dot —
ALWAYS renders**; `pushable_pebble.gd` L44's ink pupil (fallback-only: the painted
pebble rides the body); `bramble_patch.gd` L60–61 / `thorn_gate.gd` L47–48 /
`brambling.gd` L122 crown spikes (**fallback-only** — the painted sprites render;
`brambling.gd` L125–126's two eye dots are face features — they stay).
**Sanctioned non-outlines (leave untouched):** HUD ink text and icon cores,
`hearts_row.gd`'s empty-heart outline (a UI affordance), `hint_card.gd`'s 0.10–0.15
alpha hairline borders, Lumi's eye dots, the butterfly's 1.2 px body line, boulder
cracks (weathering), plinth rune grooves (carved), gate wooden rails (form),
`painted_hills.gd`'s wide soft glow polylines (light, not strokes), the wonder gate's
inner-face shading.

**The trees (verified `scripts/ambient_trees.gd`):** the painted branch
(`tree.png` via `draw_texture_rect`, `PAINTED_HEIGHT 190.0 * scale`) renders in normal
play; the code fallback — 2-segment line trunks, a symmetric 3×3 blob-tier canopy —
is the geometric read the diagnosis flagged, and it is **fallback-only** now. Same
for the hills' geometric reads: the painted bands replace the whole code path.
Scene order: `AmbientTrees` (`level_01.tscn` L123) draws AFTER `Ground`/
`TerrainVisual` (L103) — the trunks stand ON the painted grass lip, foot circles
overlapping it exactly as today — and before the gameplay platforms/player/records
(drawn later = on top).
The round's tree and hills work is therefore honest fallback quality work — scoped
and described as such (low visibility in painted mode).

**Tracker + contract state:** `docs/art-asset-contract.md` ALREADY has the full
Backdrop section (sky.png 1280×900 full-bleed; hills rows with the hard
2000/2200 widths; delivery checklist rows 9–11) — **no new row is needed.** Its
`sky.png` sentence is stale ("a small SkySprite consumer script lands with this
area's wiring; the gradient texture stays as the fallback") — task 2 rewrites it to
the truth: the consumer is `scripts/sky_sprite.gd` (grown painted-first with the
code wash as the fallback, gradient gone), and the row records the PNG's ACTUAL
size — 1600×1067, not the row's 1280×900 (the PNG wins, consumed as painted at
native 1:1). `EPICS.md`'s E2 painted items (Lumi set, terrain strips, backdrop
layers, prop sprites) are the user's lines at whatever status their commits left
them — this round adds its own "Painterly-push" items and flips only those.

**Settled decisions (user-resolved before this plan; no open questions):**
(a) wire the painted `sky.png` this round AND write the code wash as its fallback;
kill the flat gradient (the code wash replaces it); set the viewport clear color to
the wash base; update the contract sentence. (b) Probe-driven palette retune with a
hero/world split — `CLOAK_OLIVE` stays the hero cloak, world borrowers repoint;
`SAGE_GREEN`/`SAGE_DEEP`/`TUFT_YELLOW`/`STONE_GREY` retune in place; `INK_DARK` and
the fire palette untouched; the probe's output is each color's documented source.
(c) Spike/ink-dot softening on every rendering path (deep-fern tone layering).
(d) No mid-hills layer; hills polish is fallback-only and folded into the palette
task. (e) Round label "Painterly-push" (round-5 is the user's planned-not-landed
round; round 4 has landed — the label stays non-numeric either way).

## The per-task gates (every task, round-3 precedent)

- `PATH="$HOME/.local/bin:$PATH" gdformat` + `gdlint` on touched files, re-read after
  formatting (tabs, `:=`, consts before vars).
- `godot --headless --path . --import` clean.
- The full 25-suite sweep green at the round-entry (live-tree) table:
  `godot --headless --path . --fixed-fps 60 --quit-after 900 -s res://tests/test_<name>.gd`
  per file — headless exit codes lie, so also grep each log for
  `^(SCRIPT ERROR|ERROR):` (ObjectDB "instances were leaked" warnings are
  pre-existing, not a gate). ×3 consecutive on anything new or flaky.
- Smoke: `godot --headless --path . --quit-after 120` clean (same log grep).
- Screenshot probes in the temp dir (`wl-*.png`, the established pattern — the E2
  hills tone-ramp check used it): a before crop captured at HEAD pre-task, after
  crops at the touched scenes, and a **force-fallback crop** wherever the painted
  mode masks the fallback — the seam: from the throwaway capture script, poke the
  node's private texture cache (`_painted = null` for sky/trees, `_grass = null;
  _earth = null` for terrain, `_band = null` for hills) + `queue_redraw()`. Probe
  scripts and PNGs live in `$TMPDIR`, are throwaway, and never touch `assets/`,
  `visuals/`, or the user's strays (the `64fa69c` precedent: temporary debug-capture
  code is deleted, never committed).
- `.uid` companions staged with any new script under `scripts/`.
- The task's EPICS item flips to done in its completing commit — when `EPICS.md`
  carries the user's concurrent edits, stage only the round's lines via a handcrafted
  `git apply --cached` patch (the established technique).
- One commit per task, Conventional Commits, scope `wonderland`.

## Task breakdown (one commit each)

### Task 0 — the plan + the palette probe (committed together)
- **What:** the round's contract (this file) and the committed sampling tool whose
  printed output is the palette's documented source.
- **Steps:** write `.opencode/plans/wonderland-painterly-push/probe_palette.gd`
  (`extends SceneTree`, the round-5 `probe_death_flow.gd` convention — a grounding
  tool, never moved into `tests/`). It reads `visuals/01-gameplay.png` and
  `visuals/02-hero.png` via `FileAccess.get_file_as_bytes` +
  `Image.load_png_from_buffer` (raw file access — `.gdignore` only hides the dir from
  the resource scan; headless `--path .` runs resolve `res://` to the project dir).
  Sampling, all deterministic (a pure function of the PNG bytes):
  - sizes: both images' dimensions.
  - sky band: rows 0…35% of `01-gameplay` — RGB quantized to 4 bits/channel,
    top 3 clusters by population.
  - green family: whole `01` frame, pixels with hue 70°…170°, sat ≥ 0.25,
    val ≥ 0.15 — top 4 clusters by population, PLUS one top cluster per value
    band (deep 0.15…0.35, mid 0.35…0.55, lit 0.55…0.75, bright 0.75…1.0). The
    population top-4 alone surfaced only the dark mass (verified live:
    `green_0 #364A26` sits near the current `SAGE_DEEP`) — the band rows are
    what expose the lit/mid/emerald spread the palette needs.
  - warm accents: hue 20°…55°, sat ≥ 0.35, val ≥ 0.55 — top 2 (honey accent +
    tan).
  - stone family: sat ≤ 0.15, val ≥ 0.75 — top 2 (the cream stone is too
    neutral for the warm window, verified live — it needs its own family).
  - deep shadow: val ≤ 0.30 within hue 70°…200° — top 2 (deep fern).
  - hero cloak: `02-hero`'s OLIVE-family top cluster — hue 20°…70°, sat ≥ 0.15,
    val ≤ 0.60. Verified live: the sheet reads warm cream/tan with an
    olive-BROWN cloak at ~45° hue — its green-family pixel count is literally
    zero, so the row documents the sheet's true cloak tone; `CLOAK_OLIVE`
    stays regardless per the contract.
  Output: one `PROBE <name> <hex> <population>` line per result (≥ 12 lines).
- **Files:** `.opencode/plans/wonderland-painterly-push/plan.md` (this file),
  `.opencode/plans/wonderland-painterly-push/probe_palette.gd` (new)
- **Commit:** `docs(wonderland): add the painterly-push plan and palette probe`
- **Classification:** `gameplay` (planning tooling; no game code).
- **test_baseline_change:** none.
- **Done-check:** `godot --headless --path . -s res://.opencode/plans/
  wonderland-painterly-push/probe_palette.gd` exits 0 printing ≥ 12 `PROBE ` lines
  with zero `SCRIPT ERROR|ERROR:` in the output; `git ls-files .opencode/plans/
  wonderland-painterly-push/` lists plan.md and probe_palette.gd. No suite gates
  (nothing outside the plan dir changed).

### Task 1 — record the painterly-push round in EPICS.md
- **What:** tracker bookkeeping for the round.
- **Steps:** **E2** — add `todo` items with Scope/Acceptance lines, all
  "Painterly-push" (the round label; the in-flight painted items stay `todo` —
  untouched):
  - "Painterly-push sky — code wash fallback + gradient cleanup" (task 2; scope:
    grow the committed consumer `scripts/sky_sprite.gd` (already texture-swapping
    `assets/backdrop/sky.png`) into painted-first `_draw()` with the code wash as
    the fallback; the flat gradient dies — its warm stop at offset 1.0 never
    rendered (the 900 px canvas at y −90 vs the 720 viewport shows offsets
    0.10–0.90) — plus the viewport clear color and the contract row recording the
    PNG's actual size (1600×1067)).
  - "Painterly-push palette retune — probe-sampled world greens" (task 3; scope: the
    probe's sampled output is each constant's documented source; the hero/world
    split — `CLOAK_OLIVE` stays the cloak, world borrowers repoint; the hills
    fallback washes follow (warm-cool separation, folded here)).
  - "Painterly-push outline sweep" (task 4; scope: dark rims → tone layering per the
    reference's no-outline language, on every rendering path).
  - "Painterly-push organic fallback trees" (task 5; scope: fallback-only
    asymmetric multi-lobe canopies, gnarled tapering trunks, no outline strokes;
    the painted branch untouched).
  **E7** — append a painterly-push note to "Style consistency review" (2026-12-28
  review): the live screenshot vs `visuals/01-gameplay.png` verdict "still the
  graphics don't fit" — resolution: the two-track decision (this code pass + the
  user's PNG track per the contract), with the sky gradient-visibility diagnosis
  recorded. No DoD change.
- **Files:** `EPICS.md`
- **Commit:** `chore(wonderland): record the painterly-push round in epics`
- **Classification:** `gameplay` (tracker).
- **test_baseline_change:** none.
- **Done-check:** `grep -c "Painterly-push" EPICS.md` ≥ 5; the E7 findings note
  names the two-track decision; the four painted E2 items' statuses untouched;
  no code gates (the suite still runs green from the task-0 tree).

### Task 2 — the sky: the code wash fallback + the dead gradient's cleanup
- **What:** the sky's fallback goes painterly and the dead gradient dies. In
  normal play the painted `sky.png` already renders (the committed consumer
  texture-swaps it in `_ready()`); the work is the contract-promised shape —
  painted-first `_draw()` with the code wash as the fallback, the broken two-stop
  gradient deleted, the clear color set, the contract row telling the truth.
- **Steps:**
  1. Re-read the tree first (the user may have grown the consumer further
     in-flight — shrink/adapt to what's there; their strays are never touched).
  2. Confirm no sky test pin exists to move: `tests/test_level_flow.gd`'s
     conditional checks (L114–118) are hills-only — the sky is screen-fixed with no
     mirroring seam, so no width pin is warranted and **none is added** (zero test
     edits this round).
  3. Grow `scripts/sky_sprite.gd` in place (the committed consumer — a `_ready()`
     texture-swap today) into the `painted_prop.gd` pattern: `PAINT_PATH :=
     "res://assets/backdrop/sky.png"`, lazy `_paint()`; `CANVAS := Vector2(1600.0,
     1067.0)` — the PNG's NATIVE size, drawn 1:1 with no aspect distortion (the
     PNG is 1600×1067, NOT the contract row's 1280×900; under the sprite's
     `(0, -90)`, `centered = false` it covers the 1280×720 viewport edge-to-edge:
     x 0…1600 ⊇ 0…1280, y −90…977 ⊇ 0…720). `_draw()`: painted →
     `draw_texture_rect(_painted, Rect2(Vector2.ZERO, CANVAS), false)`.
     Fallback → the code wash: ~18 lerped horizontal `draw_rect` bands spanning
     local y 0…1067, azure top → azure mid → cream horizon — the transition
     concentrated at the painted PNG's horizon (probe-measured from the
     side-by-side crops, NOT assumed at the old gradient's y ≈ 500), so the warm
     glow reads at/behind the far ridge as the reference's lower ~40% of the
     frame. Plus 2–3 wide translucent warm light strips (alpha 0.06–0.10, fixed
     ys) — the painterly wash feel. **Static:** no `_process`, no timers, one
     `queue_redraw()` at `_ready` (parity with the painted mode, which doesn't
     drift either). All wash constants carry probe-source comments (the probe's
     sky-band rows; run task 0's probe first).
  4. `scenes/levels/level_01.tscn`: **delete** the `texture = SubResource(
     "GradTex_sky")` property and the `Gradient_sky`/`GradTex_sky` sub-resources —
     the two-stop gradient is dead (its warm stop never showed; the code wash
     replaces it as the fallback). The `sky_sprite.gd` ext_resource ("26_sky") and
     its `script` property STAY as committed; node name, type, position
     `(0, -90)`, `centered = false` all stay — zero node-tree churn, no pin can
     move.
  5. `project.godot`: under the existing `[rendering]` section set
     `environment/defaults/default_clear_color` to the wash's base azure darkened
     ~10% (probe-cited comment) — nothing ever flashes default grey (belt-and-
     suspenders: the screen-fixed canvas covers the viewport; if the 4.8 key form
     differs, set it once via the editor's rendering defaults and commit the saved
     file).
  6. `docs/art-asset-contract.md`: rewrite the `sky.png` row to the truth — the
     consumer is `scripts/sky_sprite.gd` on `Sky/SkyLayer/SkySprite`
     (painted-first, native 1:1 at the PNG's actual 1600×1067); the code wash is
     the fallback; the gradient is gone. (EPICS E2's "Painted backdrop layers"
     item is the user's line — untouched.)
  7. Probes: `wl-sky-before.png` (HEAD crop — the painted swap already renders,
     re-verify), `wl-sky-after.png` (the painted sky unchanged by the rework),
     `wl-sky-fallback.png` (the seam: poke `_paint_checked = true; _painted =
     null` on the SkySprite + `queue_redraw()`) — plus the **painted/fallback
     horizon parity crop** (the wash's cream transition must sit at the painted
     PNG's horizon, both crops side-by-side), one KILL_Y-extreme crop (no gap),
     and one scene-load crop (no grey flash before the first draw — the clear
     color). All reviewed side-by-side with `visuals/01-gameplay.png`.
- **Files:** `scripts/sky_sprite.gd` (grown in place), `scenes/levels/level_01.tscn`,
  `project.godot`, `docs/art-asset-contract.md`
- **Commit:** `feat(wonderland): wire the painted sky with a painterly code fallback`
- **Classification:** `visual-substantial` (a world-look element's fallback +
  cleanup) — with the design cycle already satisfied: the user's resolved
  direction (a), the probe's sampled sky band as the value source, and the
  side-by-side screenshot probe as the design verification. No separate mockup
  round is needed; the fallback is spec'd to sit under the painted sky's tone ramp.
- **test_baseline_change:** none (no pinned node moved; zero test edits).
- **Done-check:** full 25-suite sweep green at the round-entry table (incl.
  `test_level_flow` at its live ok-count — the conditional hills checks untouched);
  import + smoke clean; `grep -c "GradTex_sky\|Gradient_sky" scenes/levels/
  level_01.tscn` = 0; `grep "sky_sprite" scenes/levels/level_01.tscn` hits (the
  ext_resource stays); `grep "default_clear_color" project.godot` hits; `grep
  "sky_sprite.gd" docs/art-asset-contract.md` hits (the truth sentence) and the
  row records 1600×1067; the probe PNGs captured (painted unchanged, fallback =
  the azure→cream ramp at the painted horizon, no gap, no flash); no `.uid`
  change (the script exists); EPICS flip.

### Task 3 — probe-driven palette retune + world repoint + hills fallback polish
- **What:** the fallback palette moves to the reference's greens (probe-sampled),
  the hero/world split lands, the old-value literals are chased down, and the
  hills' fallback washes gain the reference's warm-cool separation.
- **Steps:**
  1. Run the probe; transcribe its rows.
  2. `scripts/palette.gd`: retune `SAGE_GREEN`/`SAGE_DEEP`/`TUFT_YELLOW`/
     `STONE_GREY` in place to the probe's green/warm/stone clusters; add the world
     constants the probe names — the emerald spread (lit/mid/deep), the honey
     accent, and the deep-fern shadow (task 4 consumes it). **Every changed/new
     constant's comment cites its probe row** ("sampled from visuals/01-gameplay.png
     via the plan probe: `PROBE green_2 #…`") — the probe's output is the documented
     source; it overrides every hand-picked value in this plan. **Untouched:**
     `INK_DARK`, the fire palette, `TUNIC_CREAM`, `BERET_YELLOW`, `CLOAK_OLIVE`,
     `BOOT_BROWN`, `BLUSH_PINK` (hero/contract-owned).
  3. Hero/world repoint (grep-verified borrowers of `CLOAK_OLIVE`):
     `ambient_trees.gd` crown tier, `brambling.gd` under-layer, `gate.gd`'s weave,
     `ambient_flora.gd`'s bush blobs, `squash_mushroom.gd` L65's cap speck → the
     emerald mid constant. `lumi_visual.gd`'s cloak STAYS `CLOAK_OLIVE` (the hero;
     the probe's `hero_cloak` row documents the sampled tone — a repaint is track
     2, not this round).
  4. Chase the hardcoded literal copies of the retuned values (verified list):
     `boulder.gd` moss `(0.478, 0.62, 0.455, …)`/`(0.36, 0.50, 0.34)`, `gate.gd`
     `(0.27, 0.36, 0.19)`/`(0.36, 0.50, 0.34)`, `wonder_flower.gd` L61's
     `(0.36, 0.50, 0.34)` stem-shadow family, `level_01.tscn`'s `NearHills`
     `hill_color` literal → repoint to the constants (or update the literals where
     the value is an intentional variation). The always-rendering surfaces
     (`ambient_grass.gd` blades, `ambient_flora.gd`, the HUD accents in
     `wonder_icon.gd`/`hearts_row.gd`) shift with the constants — verify the HUD
     accents keep their contrast on the cream pill (ink text unchanged; the
     emerald is darker/more saturated than the olive-sage it replaces) via the
     probe crop.
  5. `scripts/painted_hills.gd` fallback polish (folded here — same file class,
     fallback-only; the painted bands are unaffected): the deep-wash lerp target
     `Color(0.20, 0.28, 0.18)` → the new deep-fern constant (cooler), the haze
     stays warm — the reference's warm-cool separation inside the existing
     seamless ridge math (the sine-sum wavelengths stay byte-identical);
     `level_01.tscn`'s `NearHills` literal → the new `SAGE_GREEN`; `FarHills` keeps
     its hazy pale value (atmospheric distance) — optionally one probe-harmonized
     step cooler.
  6. Probes: HUD pill crop + meadow-floor crop (always-code-drawn surfaces)
     before/after; force-fallback crops for terrain + hills (the `_grass`/`_earth`
     and `_band = null` seams) — the fallback world must sit in the same
     temperature family as the painted bands that replaced it.
- **Files:** `scripts/palette.gd`, `scripts/ambient_trees.gd`, `scripts/brambling.gd`,
  `scripts/gate.gd`, `scripts/ambient_flora.gd`, `scripts/squash_mushroom.gd`,
  `scripts/wonder_flower.gd`, `scripts/boulder.gd`,
  `scripts/painted_hills.gd`, `scenes/levels/level_01.tscn` (the hill literal)
- **Commit:** `feat(wonderland): retune the code palette to the reference greens`
- **Classification:** `visual-substantial` (the code-drawn world's colors shift) —
  the design cycle is the probe: its sampled output is the arbiter (the user's
  resolved decision (b)); the side-by-side probes verify.
- **test_baseline_change:** none.
- **Done-check:** `grep -n "PROBE" scripts/palette.gd` — every changed/new constant
  cites its probe row; old-value greps return zero (`grep -rn "0.478, 0.62"
  scripts/ scenes/`, `grep -rn "0.27, 0.36, 0.19" scripts/`, `grep -rn "0.20, 0.28"
  scripts/`); `grep -rn "CLOAK_OLIVE" scripts/ | grep -v lumi_visual` = 0; full
  suite green; import + smoke clean; the probe crops captured (HUD readable,
  meadow floor emerald, fallback terrain/hills in-family); EPICS flip.

### Task 4 — the outline sweep: dark rims → tone layering
- **What:** the single biggest "vector vs painted" tell — every dark outline stroke
  on a rendering path is killed or softened into tone-on-tone layering, per the
  reference's zero-outline language.
- **Steps:**
  1. Re-read every touched script first — the user's in-flight painted wiring
     reshaped the draw paths since research (lines shift; the kill list is by
     role, not line number).
  2. `terrain_visual.gd`: the grass lip underline
     `draw_polyline(edge_points, Palette.SAGE_DEEP, 2.0)` → tone layering (a
     translucent `SAGE_DEEP` band polygon under the lip — value contrast, no
     stroke). Fallback-only.
  3. `ambient_flora.gd` L59: the stone `INK_DARK` speck (**always renders** — the
     one guaranteed-visible kill) → a stone-shade dot (or removed).
  4. `pushable_pebble.gd` L44: the ink pupil (**fallback-only** — the painted
     pebble rides the body) → a stone-shade dot, both modes for coherence.
  5. `torch.gd` + `checkpoint_lantern.gd`: the unlit-flame `INK_DARK` dots
     (torch L74, lantern L65 — **ALWAYS render in painted mode**: the unlit
     cup's flame dot is code-drawn on the painted stand) → the deep warm shadow
     tone; the fallback cup discs (torch L62, lantern L57) get the same
     treatment for coherence.
  6. The spikes — `bramble_patch.gd`, `thorn_gate.gd`, `brambling.gd`'s crown —
     `INK_DARK` → the palette's new deep-fern constant (the reference's thorns
     read as dark vegetation, not black ink). **`brambling.gd`'s two eye dots stay**
     (face features). Whatever renders in painted mode gets the same treatment.
  7. Leave the sanctioned set untouched (Context list): HUD ink text/icons,
     hearts_row's empty-heart outline, hint_card hairlines, Lumi's eyes, the
     butterfly body line, boulder cracks, plinth grooves, gate rails, the hills'
     glow polylines, the wonder gate's shading.
  8. Probes: normal + force-fallback crops of a torch stand and a checkpoint
     lantern in BOTH lit and unlit states (the unlit ink dot is the
     always-visible one — a lit-only crop would miss it), plus the spawn floor
     and a bramble stretch, before/after.
- **Files:** `scripts/terrain_visual.gd`, `scripts/ambient_flora.gd`,
  `scripts/pushable_pebble.gd`, `scripts/torch.gd`,
  `scripts/checkpoint_lantern.gd`, `scripts/bramble_patch.gd`,
  `scripts/thorn_gate.gd`, `scripts/brambling.gd`
- **Commit:** `fix(wonderland): soften dark outlines into tone layering`
- **Classification:** `visual-trivial` (a fix within the established painterly
  language).
- **test_baseline_change:** none.
- **Done-check:** `grep -n "INK_DARK" scripts/torch.gd scripts/checkpoint_lantern.gd
  scripts/ambient_flora.gd scripts/pushable_pebble.gd scripts/bramble_patch.gd
  scripts/thorn_gate.gd` returns no hits; `grep -c "INK_DARK" scripts/brambling.gd`
  = 2 (the eyes only); `grep -c "draw_polyline" scripts/terrain_visual.gd` = 0;
  full suite green (visual-only); import + smoke clean; the probe crops captured;
  EPICS flip.

### Task 5 — organic fallback trees
- **What:** honest fallback quality work per the contract — the treeline's
  code-drawn path reworked from pill canopies and capsule trunks into the
  reference's organic language: asymmetric multi-lobe canopies, gnarled tapering
  trunks, form via tone layers, zero outline strokes. Low visibility in painted
  mode (`tree.png` renders); scoped and described as such.
- **Steps:**
  1. Re-read `scripts/ambient_trees.gd`; the painted branch (the
     `draw_texture_rect` path) stays byte-identical — the diff touches only the
     fallback block.
  2. Canopy: 5–7 lobes on a deliberately asymmetric, hash-scattered ring (offsets
     and radii from `_hash(phase + k)`), three tone layers — deep base → emerald
     mid → a lit crown on the sun side (the honey glints stay) — overlapping blobs
     whose silhouette reads organic, never a symmetric pill.
  3. Trunk: three tapering kinked segments (widths ≈ 9→6→4 × scale, kinks from
     per-tree phases), a root flare (2–3 short angled lines at the foot), a warm
     sun-side bark streak — tone on tone, no `INK_DARK`, no `draw_polyline`.
  4. Envelope parity: the total drawn height stays within ±20% of the painted
     footprint (`PAINTED_HEIGHT 190.0 * scale`) so the fallback never pokes into
     screen areas the painted mode doesn't. Draw-order note: `AmbientTrees`
     (`level_01.tscn` L123) draws AFTER `Ground`/`TerrainVisual` (L103) — the
     trunks stand ON the painted grass lip, foot circles overlapping it exactly
     as today — and before the gameplay platforms/player/records (drawn later =
     on top). Keep that parity: nothing new pokes over a platform or under the
     ground line.
  5. The slow canopy sway stays phase-locked; zero new randomness — all variation
     from the existing `_hash` idiom; static detail drawn once per sway frame.
  6. Probe: force-fallback crop (the `_painted = null` seam) before/after —
     asymmetric lobes, tapered trunks, zero rim strokes.
- **Files:** `scripts/ambient_trees.gd`
- **Commit:** `feat(wonderland): organicize the fallback treeline`
- **Classification:** `visual-trivial` (fallback-only work within the established
  language — invisible in painted mode; honest scope per the user's adjustment).
- **test_baseline_change:** none.
- **Done-check:** full suite green; import + smoke clean; `git diff` shows the
  painted branch untouched (only the fallback block changed);
  `grep -c "INK_DARK\|draw_polyline" scripts/ambient_trees.gd` = 0; the
  force-fallback probe crops captured; EPICS flip.

## Edge cases already known (baked in or flagged)

- **Moving base:** the user commits concurrently — re-read `git status`/`git log`
  and every touched script at EVERY task start; tasks shrink/adapt to further
  in-flight wiring (task 2 especially: the consumer may grow again). Never touch,
  stage, or revert their strays; `assets/`, `visuals/`, and their `review/`
  screenshots are theirs. The round-entry sweep records the LIVE baseline table
  — 25 files incl. `test_crouch_slide`; expected live numbers: `level_flow` 44
  (the conditional hills width pins ACTIVE and passing), `lumi_anim` 11 (fall/push
  conditionals active; `crouch.png`/`slide.png` missing → their conditionals
  dormant) — the round rides the live numbers and adds zero test edits itself.
- **Painted-PNG masking of fallback work:** every fallback-only change is verified
  via the force-fallback probe seam (poke the private texture cache null +
  `queue_redraw()` from the throwaway capture script — per script: sky/trees
  `_painted`, terrain `_grass`/`_earth`, hills `_band`); probes and capture
  scripts live in `$TMPDIR`, never committed (the `64fa69c` debug-capture
  precedent), and never touch `assets/`.
- **Draw order:** `SkyLayer` stays the first/rearmost child of the `Sky`
  ParallaxBackground; the sky task adds no nodes (the consumer already sits on
  `SkySprite`); the trees keep their scene slot — after the ground's
  `TerrainVisual`, before the gameplay platforms/player/records (verified scene
  order) — foot circles on the grass lip as today.
- **Camera:** no `limit_*` anywhere; `SkyLayer`'s `motion_scale (0, 0)` makes the
  sky screen-fixed — falls past KILL_Y 1200 move the world, never the sky; the
  1280×900 canvas at `(0, -90)` covers the 720 viewport with headroom above and a
  tail below; the wash spans the full canvas so the clear color is pure
  belt-and-suspenders.
- **Determinism:** the sky is static (one `queue_redraw()` at `_ready`, no
  `_process`, no timers — parity with the non-drifting painted mode); everything
  else stays phase-locked (sine of accumulated time, the `_hash` idiom); the probe
  is a pure function of the PNG bytes. Zero per-frame randomness, zero clocks.
- **Perf:** zero per-frame sky cost (drawn once; ~21 one-shot `draw_rect`s); no
  per-frame allocations; gl_compatibility and the web path unaffected.
- **Zero baseline churn:** the round is visual-only — all 25 suites stay green at
  the round-entry numbers; a broken pin means the change is wrong, never the test.
- **The gradient-visibility bug is documented** (Context) so nobody later
  "simplifies" the wash back to a two-stop gradient — the old gradient's warm stop
  at offset 1.0 was never on screen; that is why the sky read flat.
- **Painted/fallback horizon parity (task 2):** the wash's cream transition sits
  at the painted PNG's horizon — probe-measured from side-by-side crops, never
  assumed from the old gradient's geometry (the PNG is 1600×1067, not the
  contract's 1280×900). One KILL_Y-extreme crop confirms no gap; one scene-load
  crop confirms no grey flash (the clear color).
- **HUD contrast regression (task 3):** the emerald accents on the cream pill
  must stay readable after the retune — an explicit probe crop, ink text
  unchanged.
- **EPICS concurrency:** when `EPICS.md` carries the user's in-flight edits, stage
  only the round's lines via a handcrafted `git apply --cached` patch (the
  established technique); the round flips only its own "Painterly-push" items.
- **The contract stays the single source for track 2:** only the stale `sky.png`
  consumer sentence updates (task 2); no new rows, no delivery-checklist changes.

## Open questions for the user

None — all five forks were resolved before this plan: (a) the painted sky wires
this round with the code wash as fallback + the clear color set; (b) the palette
retune is probe-driven with the hero/world split (`CLOAK_OLIVE` stays); (c) spikes
and ink dots soften on every rendering path; (d) no mid-hills layer — the hills
polish is fallback-only and folded into the palette task; (e) the round label is
"Painterly-push". The probe governs every color value — if its sampled greens
contradict the "cooler, bluer, more saturated" direction, the probe wins and the
task 1 EPICS wording ("probe-sampled") already says so.

Plan-review added two forks, both resolved by standing rules (recorded here so
the user can veto either at any gate): (f) `sky.png` is 1600×1067 against the
contract row's 1280×900 — **the PNG wins** (the contract's "consumed exactly as
painted" rule); task 2 draws it native 1:1 and the contract row documents the
actual size; a re-export at 1280×900 is the user's option any time (the consumer
just retunes `CANVAS`). (g) `scripts/sky_sprite.gd` is the user's committed
consumer — **grown in place, not replaced**: the both-tracks decision puts the
wiring in this round's lane, the painted path's behavior is unchanged and
done-checked, and the diff is additive (the texture-swap path becomes the
painted branch of the contract's painted-first pattern).
