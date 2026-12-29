# UI pass — notebook, diegetic dialogue box, interact prompt (Detective Shiro)

Design-cycle artifact for plan **shiro-vertical-slice / Task 8**. Scope: one
hand-drawn language covering (1) the notebook two-page spread
(`scenes/ui/notebook.tscn` + `scripts/ui/notebook.gd` + `scripts/ui/notebook_map.gd`),
(2) the diegetic dialogue box (`scenes/ui/dialogue_box.tscn` +
`scripts/ui/dialogue_box.gd`), and (3) the in-world interact prompt
(`scenes/ui/interact_prompt.tscn` + `scripts/ui/interact_prompt.gd`), per the
verified description of `visuals/05-notebook.png`. Visual reference:
`mockup.html` in this directory. Sibling design: `design/map/design.md`
(approved) — this pass consumes its palette and inherits its street-framing
contract (camera offset `(0, -240)`).

**Hard constraints honored here:** Godot's default font only — the hand-drawn
feel comes from parchment panels, washi tape, ink colors, and wobbly `_draw()`
borders, never from a font (a handwriting font is a later user-gated asset).
Everything is code-drawn: no new PNGs, `visuals/` untouched; doodles are
`_draw()` shapes, StyleBoxFlat borders, and polygons. All idle animation is a
pure function of accumulated time (sine of `_time`, no RNG), and the notebook
freeze is the pause itself. In-game text is ASCII-safe (wonderland's "text,
not glyphs" lesson); the one exception is the map label "shōtengai" — fall
back to "shotengai" if the glyph renders as a missing box. Every exact value
below is meant to be copied verbatim into `palette.gd` / the UI scripts — the
`test_notebook_ui.gd` done-check greps for them.

---

## 1. Goal and player experience

The notebook is the one UI (concept §2/§9): opening it is *a joy, not a
chore* — a two-page kid's casebook that pauses the world like a held breath.

- **Noticing (first `Look`):** the dialogue box slides up — a parchment strip
  taped to the bottom of the screen, the town still alive behind it. Shiro
  stays visible above it, listening/talking. `E` turns the line; the box
  leaves without ceremony when the beat ends.
- **Approaching anything:** a small sticky note pops in above the target —
  "Look", "Talk", "Wait..." with an `E` keycap — street zoom only. It bobs
  gently, like a note pinned to the world. Zoom out and it politely vanishes
  (at district/island the map itself is the interface).
- **Pressing N:** the world dims and freezes mid-drift (clouds hold, the clock
  stops — `get_tree().paused`), and the casebook spreads open over the street.
  Left page "My Cases": the case list with hand-checked boxes, gold stars,
  clue timestamps, a star-fragment badge, and a taped clock doodle showing the
  frozen time. Right page "Our Town": a doodled floating-island map with a
  live Shiro pin and red case pins. `A`/`D` turn pages; `N`/`Esc` closes and
  the town breathes again exactly where it left off.
- **After the reveal:** the solved case row carries a red check in its box, a
  gold star, and a red underline — one fragment closer to the festival.

The feeling: paper, pencil, tape, and stars — nothing HUD-like anywhere.

## 2. UI palette — extends `scripts/palette.gd`

New constants appended to the existing `class_name Palette` (same file, same
source-comment convention). Every value comes from the verified
`visuals/05-notebook.png` description.

| Constant | Hex | Alpha | Source (05-notebook.png) | Used by |
|---|---|---|---|---|
| `PARCHMENT` | `#FDFBF7` | 1.0 | warm cream page paper | page + dialogue + plate + note fills |
| `INK` | `#3D3D3D` | 1.0 | charcoal ink | all text, wobbly borders, checkbox outlines, dim wash base |
| `RED_ACCENT` | `#E74C3C` | 1.0 | muted tomato red | solved checks, title underlines, case pins, advance arrow |
| `SKY_BLUE` | `#5DADE2` | 1.0 | town-map water + accents | map water/waterfall/underline strokes, plaid stripes (derived) |
| `SEPIA` | `#8B4513` | 1.0 | doodle pencil | timestamps, hints, paw prints, landmark doodles, "???" |
| `GOLD_STAR` | `#FFD700` | 1.0 | star stickers + brass pins | solved stars, fragment badge, player pin, page pins |
| `TAPE_YELLOW` | `#FFF9C4` | 1.0 | pale-yellow washi | dialogue left tape, sticky-note paper, Shiro plate tape |
| `TAPE_BLUE` | `#BBDEFB` | 1.0 | pastel-blue washi (the plaid tape) | clock-doodle tape, dialogue right tape |
| `TAPE_ROSE` | `#F8BBD0` | 1.0 | rose washi | prompt-note tape, Aoi plate tape, map sticky note |

Derived tones (documented, **not** new constants — computed in code as shown):

| Derived | Formula | Used for |
|---|---|---|
| `PAGE_SHADE` | `PARCHMENT.lerp(INK, 0.025)` | right page + name plate (a hair deeper than the left leaf) |
| `LABEL_BLUE` | `SKY_BLUE.lerp(INK, 0.5)` ≈ `#4D7590` | map title/label *text* (≈ 4.7:1 on parchment; pure `SKY_BLUE` stays for water/underline *strokes* — accessibility §11) |
| `PLAID_STRIPE` | `TAPE_BLUE.lerp(SKY_BLUE, 0.45)` | the clock tape's plaid stripes (two directions) |
| `DIM` | `Color(INK, 0.35)` | full-rect world wash behind the open notebook |
| `INK_SOFT(a)` | `Color(INK, a)` | clue text α 0.9, hints α 0.75, "???" α 0.55 |

**Conflict note (deliberate deviation):** the plan Context and map design §10
forward-referenced *provisional* notebook hexes (`#F5F0E6` parchment, `#1A1A1A`
ink, `#C94C4C` red, `#5F9EA0` tape) from early sampling. This pass supersedes
them with the verified key-art description above (open question 1). The
already-implemented world constants in `palette.gd` are untouched; `GOLD_STAR`
matches the plan's `#FFD700` gold stars exactly.

## 3. Layer + pause model

| Layer | Node | Layer # | Process mode | Notes |
|---|---|---|---|---|
| World + prompt | `InteractPrompt` (Node2D in the slice) | default 0, `z_index = 100` | default (pausable) | world-space: under the tint *on purpose* — the prompt is a thing in the town, it tints with dusk |
| Time tint | `TimeTint` (existing) | 50 | default | unchanged |
| Dialogue | `DialogueBox` (CanvasLayer) | **60** | `PROCESS_MODE_ALWAYS` | renders above any tint; parchment is never tinted (contrast is slot-independent, §11) |
| Notebook | `Notebook` (CanvasLayer) | **70** | `PROCESS_MODE_ALWAYS` | opens over everything; the layers above 50 are the whole reason the paper stays cream at night |

Pause semantics:

- **Open:** `notebook` pressed (and `not DialogueRunner.is_active`) → set
  `GameState.notebook_open = true`, `get_tree().paused = true` immediately,
  then play the 0.22 s entrance tween (it rides `PROCESS_MODE_ALWAYS` over the
  frozen world). `GameClock` is pausable by design → the clock (and its doodle
  hands) freeze; `TimeTint` pauses holding its color; clouds hold mid-drift.
- **Close:** `notebook` or `ui_cancel` (Esc) → `GameState.notebook_open =
  false`, `get_tree().paused = false` **immediately** (tests pin same-frame),
  then a 0.12 s fade-out on the ALWAYS layer. The world resumes under the
  fading paper — reads as the book leaving your hands.
- **Notebook during dialogue: blocked (recommendation).** While
  `DialogueRunner.is_active`, `notebook` input is ignored. Reasons: (a) plan
  Task 9 already pins this seam ("notebook open blocked during dialogue");
  (b) pausing the tree mid-conversation would freeze the pausable
  `DialogueRunner` and the player's interact poll — the conversation could
  never advance until close, a soft-lock; (c) kid-logic: Aoi is mid-sentence.
- **Dialogue during notebook: impossible.** Dialogue only starts from player
  interactions; the player is paused while the notebook is open. The shutter
  gate cannot fire either (the clock that drives it is frozen). Defense in
  depth: the notebook layer (70) still renders above the dialogue layer (60).
- **Notebook across a shutter tween:** the tween is pausable; open/close
  around it freezes and resumes it cleanly (Task 9 verifies).

Input contract (all polled, test-friendly): `Input.is_action_just_pressed`
for `notebook` (N toggles), `ui_cancel` (closes only), and page edges
`move_left`/`move_right` (only while open). The player's existing interact
poll advances dialogue; the box never reads input itself.

## 4. The notebook spread — `notebook.tscn` + `notebook.gd`

### 4.1 Geometry (1280×720 design space — copy verbatim)

| Constant | Value | Meaning |
|---|---|---|
| `SPREAD_RECT` | `Rect2(96, 44, 1088, 632)` | the open book; 96 px side margins, 44 top/bottom |
| `PAGE_LEFT_RECT` | `Rect2(96, 44, 524, 632)` | "My Cases" leaf |
| `PAGE_RIGHT_RECT` | `Rect2(660, 44, 524, 632)` | "Our Town" leaf |
| `SPINE_GAP` | `40` | between-page gap (620→660); a soft ink shadow gradient inside it |
| `CORNER_RADIUS` | `18` | soft rounded corners (key art) |
| `PAGE_MARGIN` | `36` | content inset inside each page |
| `DIM_ALPHA` | `0.35` | `Color(INK, 0.35)` world wash behind the spread |
| `SHADOW_STEPS` | `3` rects grown +4/+8/+12 px at ink α 0.06 | cheap soft drop shadow under the spread |

Wobbly hand-cut outline: 3 px `INK` stroke around each page with sine wobble
amplitude 2 px, wavelength ≈ 90 px, phase from the hash idiom (§8.1) — the
deckled-edge read; true scallops are a polish pass (out of scope).

### 4.2 Left page — "My Cases"

Content rect: x `132..584`, y `80..640` (page origin + `PAGE_MARGIN`).

Header:

| Element | Spec |
|---|---|
| Title "My Cases" | 28 px `INK`, baseline (132, 96) |
| Red underline | 3 px `RED_ACCENT` wavy stroke (sine, amplitude 2) from (132, 106) to (252, 106) |
| Fragment badge | gold star r 11 at (524, 84) + text `"x %d"` 16 px `INK`, left edge x 542, baseline 90 — right-aligned to the page margin; count = `GameState.star_fragments` |
| Page pin | tiny brass star pin top-left: `GOLD_STAR` r 5 star + `SEPIA` 1.5 px outline at (116, 62); mirrored on the right page at (680, 62) |

Case rows (per `GameState` case, top to bottom):

| Constant | Value | Meaning |
|---|---|---|
| `ROW_TOP` | `132` | first row's top y |
| `ROW_GAP` | `22` | vertical gap between case blocks |
| `CHECKBOX_RECT` | `Rect2(132, row_y, 26, 26)` | checkbox; radius 6, 3 px `INK` border |
| title | 20 px `INK`, x 172, baseline `row_y + 20` | `CaseRecord.title` |
| clue x / line height | x 196, `24` | clue lines under the title |
| first clue baseline | `row_y + 46` | 15 px `Color(INK, 0.9)` |
| timestamp column | right-aligned at x 584, 13 px `SEPIA` | `ClueRecord.timestamp` (`"Mon 06:30"` format from `GameClock.hhmm`) |

Row states (shape-coded, not color-only — §11):

- **ACTIVE:** empty checkbox (parchment fill, ink border). Plain title. No
  star, no underline. Clues listed the same way.
- **SOLVED:** red check inside the box (3.5 px `RED_ACCENT` polyline, box-local
  [(6, 13), (11, 19), (21, 5)]), a `GOLD_STAR` star r 8 at (572, `row_y + 12`),
  and a 2.5 px `RED_ACCENT` wavy underline under the title at `row_y + 27`
  (width = measured title width).
- **No cases yet (pre-notice empty state):** two placeholder rows at the same
  geometry — empty checkbox + title `"???"` in `Color(SEPIA, 0.55)` — plus one
  kid-voice hint line at (132, `ROW_TOP + 92`): `"(something odd goes here - go
  notice something!)"` 13 px `Color(SEPIA, 0.75)`.

v1 renders exactly one case; if a future week's rows ever reach the clock
zone (y > 540) the implementer clips there — a scroll pass is future scope,
not v0.

Clock doodle + paw prints (key-art furniture on the left page):

| Element | Spec |
|---|---|
| Clock doodle | face circle r 28 centered (524, 588), white fill (`#FFFFFF` at α 0.75), 2 px `INK` wobbly ring, 12/3/6/9 tick marks; hour hand (length 14) and minute hand (length 20) are **pure functions of `GameClock.minutes`** — frozen while open because the clock is paused |
| Plaid tape | 60×16 `TAPE_BLUE` at (524, 552), rotation −4°, `PLAID_STRIPE` stripes (2 per direction, 3 px, 45°) |
| Time label | `GameClock.hhmm` (e.g. `"Mon 07:00"`), 12 px `SEPIA`, centered baseline (524, 634) |
| Paw prints | 4 prints from (152, 630) stepping up-right at 35°, spacing 36 px, alternating ±3 px lateral offset, `Color(SEPIA, 0.22)`; each print = ellipse 7×5 + three toe circles r 2 |

### 4.3 Right page — "Our Town" (renders via `notebook_map.gd`)

Title "Our Town" 28 px `LABEL_BLUE` at (696, 96) + `SKY_BLUE` wavy underline
(696→830, y 106). Map content in §5. Rose sticky note (empty doodle squiggle,
88×60 `TAPE_ROSE`, center (1084, 606), rotation 4°, 2 px ink wobbly border)
pins the map's bottom-right corner. Bottom-of-spread page hint (both pages,
centered at x 640, y 700, 13 px `Color(SEPIA, 0.8)`): drawn keycaps `[<]` `[>]`
+ "turn the page" + keycap `[N]` + "close" (keycaps 20×20, radius 5, 1.5 px
ink border; chevrons are drawn polylines, not glyphs).

### 4.4 Page switching + render contract

- `page: int` (0 = cases, 1 = map); clamp, no wrap. While open:
  `move_left` → `page = 0`, `move_right` → `page = 1` (just-pressed edges).
  Visual: instant data swap + 0.12 s alpha fade of page content (cosmetic
  only; tests read `page` directly).
- **Renders from GameState only** (plus three read-only world facts):
  `GameState` (cases, clues, states, `star_fragments`, `notebook_open`),
  `GameClock.hhmm`/`minutes` (clock doodle), `Shiro.global_position` (map
  pin). Nothing else; no cached copies — re-read on `case_opened` /
  `clue_noted` / `case_solved` / `fragment_gained` signals and on open.
- Test seam: `func snapshot() -> Dictionary` returning
  `{open, page, cases: [{id, title, solved, clues: [{text, timestamp}]}],
  star_fragments}` — built by the same `_collect()` helper the render uses,
  so tests pin exactly what is drawn.

## 5. The map page — `scripts/ui/notebook_map.gd`

A code-drawn hand-drawn projection of the *real* world (the map design's
placement constants), doodled in pencil. The live pin and the landmark
doodles share one transform, so the pin is honest.

| Constant | Value | Meaning |
|---|---|---|
| `MAP_SRC_RECT` | `Rect2(-900, -660, 2400, 1460)` | world-space source (matches the map design's world rect, cropped to the built slice) |
| `MAP_DST_RECT` | `Rect2(708, 190, 428, 260)` | destination on the right page; uniform scale `428/2400 ≈ 0.1783`, aspect-preserving |
| `MAP_RECT` | `Rect2(700, 124, 444, 440)` | the map's frame on the page (pencil border, 2 px `SEPIA` wobbly rounded rect) |

Projection: `map = DST.position + (world - SRC.position) * 0.1783`.
Doodle treatments (all deterministic; wobble per §8.1):

- **Island blob:** the projected world rect (x −870..1450, y −660..730 →
  ≈ (713, 190)..(1127, 438)) as a wobbly rounded outline, 3 px `INK`, filled
  `Palette.GRASS`; a `Palette.CLIFF` band along the projected south rim
  (world y 560..660 → map y ≈ 408..425) with rail ticks every ~110 world-px.
- **Lane:** the world `lane_points` polyline projected, `Palette.PAVING`
  stroke, width `280 × 0.1783 ≈ 50`.
- **Plaza:** projected `plaza_rect` (≈ (1013, 313)..(1109, 406)), fill
  `Palette.PLAZA_STONE`, wobbly edge.
- **Landmark doodles** (sepia ink + palette accents, at projected positions):
  bakery at (776, 292) — tiny house + noren flag; three shop fronts at
  (836/897/961, 292) — rects with awning zigzags; fountain at (1056, 352) —
  circle r 7 + center dot; notice board at (1019, 318) — small rect + post;
  benches as two dots (1034/1077, 384); the two machiya as tiny houses at
  (806/920, 412); the stone bridge at (993, 422) — small arc.
- **Water + clouds (floating-island read):** two `Palette.WATER` squiggle
  falls from the rim at (1036, 408) down to (1036, 448) + a splash ellipse at
  (1036, 452); four cloud puffs around the island — projected from world
  (−500, 860), (1250, 820), (−700, −760), (1300, −760) —
  `Palette.CLOUD_CREAM_LIGHT` tops with `Palette.CLOUD_CREAM_SHADE`
  undersides (world palette, not UI constants).
- **Labels:** 13 px `LABEL_BLUE` with a 1 px `PARCHMENT` halo stroke,
  anchored at projected world positions: "bakery" (−520, −135) → (776, 284),
  "shōtengai" (170, −135) → (897, 284), "plaza" (1080, 650) → (1061, 424),
  "south rim" (420, 700) → (943, 432).
- **Case-location pins:** `CASE_PINS := {&"missing-ground": Vector2(700, 540)}`
  (world coords of the overlook `NoticePoint`; design constants, since
  `CaseRecord` carries no location data). Pin = red tack: r 5.5 `RED_ACCENT`
  circle + 1.5 px ink outline + 8 px stem; label `"case!"` 12 px `INK` above.
  Cases without a dict entry draw no pin (graceful for future cases).
- **Player pin (live):** `GOLD_STAR` star r 7 + ink outline + white cap dot
  r 2.5 at the projected `Shiro.global_position`, bobbing ±2.5 px (§9).
  Hidden (null-safe) when `shiro_path` is unset (standalone instantiation).

## 6. The dialogue box — `dialogue_box.tscn` + `dialogue_box.gd`

A parchment strip taped to the bottom of the screen; the world stays alive and
untinted behind it (no dim). Hidden when `DialogueRunner.is_active == false`.

### 6.1 Geometry (copy verbatim)

| Constant | Value | Meaning |
|---|---|---|
| `DIALOGUE_RECT` | `Rect2(88, 580, 1104, 108)` | the strip; 32 px bottom margin, **108 ≤ 140 px** bottom zone |
| `PLATE_RECT` | `Rect2(112, 556, 168, 48)` | speaker name plate, overlapping the strip's top edge; radius 10, 3 px ink border |
| `TEXT_RECT` | `Rect2(120, 600, 980, 72)` | 17 px `INK` label, autowrap, up to 3 lines (72/24) |
| `TAPE_L` | center (172, 580), 64×18, rot −5°, `TAPE_YELLOW` | left tape bridging plate and strip |
| `TAPE_R` | center (1108, 580), 64×18, rot +4°, `TAPE_BLUE` | right tape |
| `KEYCAP_E` | `Rect2(1108, 656, 24, 24)` | radius 5, 1.5 px ink border, "E" 12 px |
| `ADVANCE_ARROW` | chevron-down polyline, 12 px, 3 px `RED_ACCENT`, at (1152, 668) | bobs ±2.5 px @ 1.1 Hz (§9) |

Shiro-clearance arithmetic (the plan's constraint): at the street preset the
camera sits at `shiro + (0, -240)` (map design contract), so Shiro's feet
project to screen y = 360 + 240 = **600** and his ~110 px body spans y
≈ 490–600. The box top at **580** leaves his head and coat fully visible; at
most his shins sit behind the strip — he is always the visible listener.

### 6.2 Behavior

- Subscribes to `DialogueRunner.line_changed(index)` → fill name + text from
  `current_line()`; `finished` → `visible = false` **immediately** (no exit
  animation; the test pins the same-frame hide).
- Entrance (inactive → first line): strip + plate slide up 12 px + fade in,
  0.15 s `TRANS_CUBIC`/`EASE_OUT`, plate lagging 0.04 s.
- Name plate: 18 px `INK` centered; a 40×12 tape on its top-right corner
  (rot 8°) color-coded by speaker — `TAPE_YELLOW` for Shiro, `TAPE_ROSE` for
  Aoi (identity is always the name text; tape is bonus dual-coding).
- Advance affordance = the bobbing red chevron + the `E` keycap (the
  `interact` action is E/Space; the player's existing poll does the advancing
  — the box never reads input). No typewriter effect in v0 (instant text is
  test- and determinism-friendly; noted as future polish).
- Wobbly 3 px ink outline over the StyleBoxFlat border (§8.1); the plate gets
  the same treatment at 2 px.

## 7. The interact prompt — `interact_prompt.tscn` + `interact_prompt.gd`

A diegetic sticky note pinned to the world above the nearest in-range
`Interactable` (the key art's sticky-note style). One `InteractPrompt` Node2D
in the slice scene; every physics frame it finds the nearest in-range
interactable (same nearest-wins loop as `player.gd`) and pins itself above
it. World-space: sizes below are world px == design px at the street zoom 1.0.

| Constant | Value | Meaning |
|---|---|---|
| `PROMPT_SIZE` | `Vector2(92, 44)` | sticky note; radius 6, `TAPE_YELLOW` fill, 2 px ink wobbly border |
| `PROMPT_TAPE` | 40×12 `TAPE_ROSE`, top-center, rot −4° | the pin |
| `TAIL` | triangle from note bottom (−7/+7) to tip (0, +12) | points at the target |
| `VERB_TEXT` | 16 px `INK`, left x 12, centered vertically | the verb |
| `PROMPT_KEYCAP` | 22×22 at note-local (66, 11) | radius 5, 1.5 px border, "E" 12 px |
| `z_index` | `100` | above props/Y-sort; intentionally **below** the layer-50 tint |

Verb + lift table (verb by class — no edits to `Interactable` needed; lift by
node name, since `Interactable` carries no height metadata):

| Node (slice scene) | Class | Verb | Lift (px above origin) | Clears |
|---|---|---|---|---|
| `NoticePoint` | `Interactable` (plain) | `Look` | `72` | the rim rail top (≈20 px up) + tail |
| `Aoi` | `TownNPC` | `Talk` | `152` | her 110 px pose + tail |
| `WaitSpotWest` / `WaitSpotEast` | `WaitSpot` | `Wait...` | `158` | the 88 px bench + tail |
| *(default)* | any future `Interactable` | `Look` | `120` | — |

Lift rule: `lift > art_height + 34` (note half-height 22 + tail 12).
`PROMPT_LIFTS := {"Aoi": 152.0, "WaitSpotWest": 158.0, "WaitSpotEast": 158.0,
"NoticePoint": 72.0}`, `PROMPT_LIFT_DEFAULT := 120.0`. Verb strings are ASCII
(`Wait...`, not `Wait…`) for glyph safety.

Visibility (all four must hold; re-checked every physics frame):

1. **Street preset only:** `TownCamera.preset == 0` (via exported
   `camera_path → ../TownCamera`). At district/island the map is the
   interface — no sticky notes floating in the postcard.
2. Some `Interactable` is `in_range` (nearest wins).
3. `not DialogueRunner.is_active` (the verb belongs to the conversation then).
4. `not GameState.notebook_open`.

Pop-in on target change (or first show): scale 0.6 → 1.0 over 0.18 s
`TRANS_BACK`/`EASE_OUT` (kill-and-restart tween; pausable, so it freezes
under the notebook). Idle: bob ±2.5 px @ 1.4 Hz + rotation sway −2° ± 1.5°
@ 0.9 Hz. While the tree is paused the prompt freezes in place (harmless: it
sits under the notebook's dim and its visibility rule already hides it via
rule 4).

## 8. Doodle specs — shared `_draw()` recipes

All UI scripts draw with `ThemeDB.fallback_font` (Godot's default font) and
these shared idioms — copy the helpers once (e.g. a small static helper in
`notebook.gd` or a `scripts/ui/doodle.gd` if the implementer prefers; not a
new autoload):

1. **Wobbly outline** — stroke a rounded-rect path sampled every ~14 px,
   displaced along the normal by `amp * sin(dist * TAU / wavelength + phase)`,
   `phase = h(i, j) * TAU` with the map design's hash
   `h(i,j) = fposmod(sin(i * 12.9898 + j * 78.233) * 43758.5453, 1.0)` —
   deterministic, no RNG. Amplitude 2 px (pages/strip) / 1.5 px (small notes).
2. **Tape** — rotated translucent rect (α 0.92), 1.5 px darker border
   (`lerp(color, INK, 0.25)`), optional plaid stripes.
3. **Star** — 5-point polygon (outer r, inner r × 0.45), optional 1.5 px
   `SEPIA` outline (the brass pin) or ink outline (map pins).
4. **Check** — the 3-point polyline in §4.2, round caps.
5. **Keycap** — rounded box + `draw_string` letter; chevrons `<`/`>` are drawn
   as two-line polylines (never glyph arrows).
6. **Paw / pin / clock face / tack** — as specified in §4.2/§5.

## 9. Animation spec — pausable, pure functions of time

Every animation is `f(_time)` where `_time += delta` in the owning node's
`_process` (ALWAYS layers keep counting while the world is paused — the
notebook is the one living thing over the held breath; the pausable prompt's
clock freezes with the world). No RNG, no per-frame allocation. A single
`REDUCED_MOTION := false` const in each UI script (wonderland precedent)
collapses every bob/sway to 0 and every tween to a 0.15 s crossfade.

| Beat | Spec | Node |
|---|---|---|
| Notebook open | pause instantly; spread α 0→1 + scale 0.94→1.0, 0.22 s `TRANS_CUBIC`/`EASE_OUT` | notebook (ALWAYS) |
| Notebook close | unpause instantly; α → 0 over 0.12 s | notebook (ALWAYS) |
| Page turn | instant `page` swap + 0.12 s content fade | notebook |
| Player pin bob | `sin(_t · TAU · 0.8) · 2.5` px vertical | notebook_map |
| Badge star | scale `1 ± 0.06 · sin(_t · TAU · 0.5)` | notebook |
| Clock doodle | hands = pure function of `GameClock.minutes` (frozen while paused — diegetic) | notebook |
| Dialogue entrance | slide 12 px + fade 0.15 s `TRANS_CUBIC`; plate lag 0.04 s | dialogue box |
| Advance chevron | bob `sin(_t · TAU · 1.1) · 2.5` px, α 0.65→1 | dialogue box |
| Prompt pop | scale 0.6→1.0, 0.18 s `TRANS_BACK`/`EASE_OUT`, kill-and-restart | prompt |
| Prompt idle | bob `sin(_t · TAU · 1.4) · 2.5`; sway −2° ± 1.5° @ 0.9 Hz | prompt |

Amplitudes ≤ 3 px, frequencies ≤ 2 Hz everywhere — no reduced-motion hazard,
no photosensitivity concern. Tween hygiene: kill-and-restart on retarget (the
`_punch_squash` pattern).

## 10. States

| State | What the player sees |
|---|---|
| Default (street, any slot) | no UI at all — the town is the screen; only the prompt appears near interactables |
| Prompt visible | sticky note above the nearest target; pops on retarget; street preset only |
| Dialogue active | box + plate shown, world alive and untinted behind; chevron bobs; prompt hidden; movement locked (existing player code) |
| Dialogue finished | box hidden same-frame; prompt returns on the next in-range frame |
| Notebook open | tree paused (clouds hold, clock stops, tint holds); dim + spread; page 0 cases / page 1 map; entrance tween over the frozen world |
| Notebook, no cases yet | "???" placeholder rows + kid-voice hint (§4.2) |
| Notebook during dialogue | blocked — N does nothing |
| Post-reveal | solved row: red check + gold star + red underline; badge "x 1" |
| Disabled inputs | dialogue locks movement (existing); notebook blocks interact (player paused) and world interactables; no other disable states exist in the slice |
| Death/respawn, completion | not in this game's vocabulary (no fail states, concept §2) — nothing designed |
| Web export / small viewport | 1280×720 `canvas_items` stretch scales the whole UI; all sizes here are the stretch baseline; `gl_compatibility` + StyleBoxFlat + `_draw()` primitives only; no shaders |

## 11. Accessibility

- **Contrast:** `INK` on `PARCHMENT` ≈ 10:1 (all body text). `SEPIA` on
  parchment ≈ 6.8:1 (timestamps/hints). `RED_ACCENT` (≈ 3.9:1) and
  `SKY_BLUE` (≈ 2.6:1) are **never body text** — red is 3+ px
  checks/underlines/pins (large graphical elements), and map *text* uses the
  derived `LABEL_BLUE` (≈ 4.7:1) while pure `SKY_BLUE` stays on
  water/underline strokes. The "case!" pin label is `INK`.
- **The UI never tints:** dialogue + notebook render above the layer-50 slot
  tint, so night (α 0.45 indigo) cannot degrade paper contrast — the cozy
  night read stays readable by construction.
- **Shape-coded states:** solved vs active = check + star + underline (shape),
  not color alone; speaker identity = name text always (tape color is bonus);
  prompt verbs are text, never icon-only.
- **Input hints:** the prompt carries the `E` keycap; the notebook footer
  teaches page-turn + close every time it is open; the dialogue box teaches
  `E` on every line. All letters are real `draw_string` text.
- **No flashing:** amplitudes ≤ 3 px, ≤ 2 Hz; `REDUCED_MOTION` collapses all
  of it; no information is carried by motion alone.

## 12. Gamefeel notes

- Open/close is *fast and soft*: 0.22 s in, 0.12 s out — reading should never
  wait for animation; the pause lands on the first frame (the held breath is
  the effect).
- Prompt cadence: pop 0.18 s `TRANS_BACK` reads as "a note slapped on", the
  1.4 Hz bob keeps it alive without demanding attention (compare the map
  design's 0.35 rad/s cloud bob — UI motion is quicker but just as small).
- Dialogue entrance 0.15 s is deliberately quicker than a scene change so it
  never masks a beat; text is instant (kid-voice lines are short).
- No gameplay tunables are touched: the only mechanics this pass owns are the
  pause toggle and input polling; everything else renders signals.

## 13. Implementation checklist

| Design element | Lands in |
|---|---|
| All §2 constants (hex + alpha + source comments) | `scripts/palette.gd` — appended verbatim |
| `LAYER 60`/`70`, `PROCESS_MODE_ALWAYS`, pause/unpause, open/close input, page switching, `GameState.notebook_open` toggle, `snapshot()`, §4 geometry consts | `scripts/ui/notebook.gd` + `scenes/ui/notebook.tscn` (CanvasLayer, `layer = 70`, process mode ALWAYS; exports `shiro_path`) |
| §5 map (`MAP_SRC_RECT`, `MAP_DST_RECT`, `MAP_RECT`, `CASE_PINS`, landmark doodles, pin transform) | `scripts/ui/notebook_map.gd` |
| §6 rects, signal wiring, entrance tween, speaker tape, advance affordance | `scripts/ui/dialogue_box.gd` + `scenes/ui/dialogue_box.tscn` (CanvasLayer, `layer = 60`, ALWAYS) |
| §7 size/lifts/verbs/visibility, `camera_path`, `z_index = 100` | `scripts/ui/interact_prompt.gd` + `scenes/ui/interact_prompt.tscn` (Node2D) |
| Instancing the three UI scenes into the world | `scenes/town/soramachi_slice.tscn` — node names `Notebook`, `DialogueBox`, `InteractPrompt`, exports wired (`shiro_path`, `camera_path`) — **coordination note:** the plan's task-8 file list omits this touch-point (open question 3) |
| Wobbly-outline/tape/star/keycap helpers | shared helper per §8 (in `notebook.gd` or `scripts/ui/doodle.gd`) |
| Behavior + pin checks per §14 | `tests/test_notebook_ui.gd` |

**Wiring contract:** tests fetch the live nodes via
`slice.get_node("Notebook")` etc. (the `-s` autoload gotcha: resolve autoloads
through `root.get_node("GameState")`). The notebook blocks on
`DialogueRunner.is_active`; the box hides on `finished`; the prompt hides per
§7's four rules.

## 14. Test-pin table

Grep pins (the done-check greps design values in the implementing files):

| Pin | File |
|---|---|
| `#FDFBF7` `#3D3D3D` `#E74C3C` `#5DADE2` `#8B4513` `#FFD700` `#FFF9C4` `#BBDEFB` `#F8BBD0` | `scripts/palette.gd` |
| `Rect2(96, 44, 1088, 632)` and `Rect2(660, 44, 524, 632)` | `scripts/ui/notebook.gd` |
| `Rect2(88, 580, 1104, 108)` and `Rect2(112, 556, 168, 48)` | `scripts/ui/dialogue_box.gd` |
| `Vector2(92, 44)` and `152.0` | `scripts/ui/interact_prompt.gd` |
| `Rect2(-900, -660, 2400, 1460)` and `Rect2(708, 190, 428, 260)` | `scripts/ui/notebook_map.gd` |
| `layer = 70` / `layer = 60` | the two UI `.tscn` files |

Behavior pins (`NOTEBOOK PASS`):

| Check | Seam |
|---|---|
| `Input.action_press("notebook")` → `get_tree().paused == true` the same frame; `GameState.notebook_open == true` | notebook open |
| `GameClock.minutes` identical across 60 frames while open (set `set_time` first, then step) | clock freeze |
| `Input.action_release("notebook")` → `paused == false`, `notebook_open == false` | close/unpause |
| Drive the task-7 flow → open → `notebook.snapshot()`: case `solved == true`, clue timestamps `"Mon 06:…"` and `"Mon 07:00"`, `star_fragments == 1`; badge renders the same source | SOLVED render |
| Zero-case state → snapshot shows the `"???"` placeholder path | empty state |
| `DialogueRunner.start([...])` → box `visible == true`, plate text == speaker | box show |
| `Input.action_press("move_right")` for 30 frames → Shiro moved < 1 px | movement lock |
| `Input.action_press("interact")` → `current_line()` advances; after the last line `finished` → `visible == false` | advance/hide |
| Prompt: Shiro in range at street → prompt `visible == true` with the right verb per target class | prompt show |
| `zoom_out` once (preset 1) → prompt `visible == false`; back to street → visible again | street-only rule |
| Dialogue active → prompt hidden even in range | dialogue rule |
| Notebook open → prompt hidden (rule 4) | notebook rule |

All prior suites stay green (no gameplay change); import + gdformat clean.

## 15. Out of scope (deliberately)

- Notebook People page, BIG CASE page, drag-deduction UI (plan non-goals).
- Handwriting font (later user-gated asset); any new PNG; anything in
  `visuals/`; shaders; audio.
- Typewriter text, page-flip skeletal animation, scallop deckle edges, sticky
  notes with hint text (needs data GameState does not carry).
- Save/persistence, settings, gamepad glyph set, reduced-motion auto-detect
  (const flag only), cases 2–3 pins beyond the `CASE_PINS` dict shape.
- Any change to `GameState`, `DialogueRunner`, `Interactable`, `player.gd`,
  `GameClock`, or the map design's constants.

## 16. Open questions for the approval conversation

1. **Palette supersession:** replace the plan-Context provisional notebook
   hexes (`#F5F0E6` / `#1A1A1A` / `#C94C4C` / `#5F9EA0`) with the verified
   `05-notebook.png` values in §2? (Recommend: yes — key-art-verified wins;
   world constants untouched.)
2. **Notebook during dialogue = blocked** (matches plan Task 9's pinned seam
   and avoids the pause soft-lock)? (Recommend: yes.)
3. **UI instancing touch-point:** the task-8 file list omits the scene that
   instances the three UI scenes — add `Notebook` / `DialogueBox` /
   `InteractPrompt` to `scenes/town/soramachi_slice.tscn` (one node each,
   exports wired)? (Recommend: yes; tests then fetch the live nodes.)
4. **Prompt lifts keyed by node name** (`PROMPT_LIFTS` dict, no
   `Interactable` edits in task 8) — approve, or prefer a tiny follow-up task
   adding an exported `prompt_lift` to `Interactable`? (Recommend: the dict
   now; the export when a fourth interactable type lands.)

**RESOLVED at the design gate (user, all recommended options):** the design
is approved as-is — the verified key-art palette values supersede the
provisional hexes, the notebook is blocked during dialogue, the three UI
scenes are instanced directly in `soramachi_slice.tscn`, and prompt lifts are
the name-keyed dict. No revisions; implement §1–§14 1:1.
