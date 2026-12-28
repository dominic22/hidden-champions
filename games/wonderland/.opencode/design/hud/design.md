# Wonderland HUD pass — "the edges live" (design)

> A richer, warmer HUD for the 1280×720 frame that answers the playtest finding
> **"still there is a lot of empty UI"** — filling the screen edges with
> purpose while staying minimal, rounded, and friendly (README: *"UI stays
> minimal and rounded — friendly, never gamey"*).
> Everything is code-drawn with Godot built-ins; no PNGs, no custom fonts, no
> addons. A game-implementer builds this 1:1 after approval; this document is
> the contract. Visual reference: `mockup.html` in this folder.

---

## 1. Goal and player experience

**Goal.** Turn the bare screen chrome into a warm, readable frame: a status
cluster top-left, a living wonder badge top-right, a one-time controls card
bottom-left, and a completion card that finally belongs to the same family.
The center of the screen always stays clear — the painterly world is the
content; the HUD only frames it.

**What the player sees and feels, step by step:**

- **Spawn (Zone 1).** Lumi wakes in the meadow. Top-left, a cream capsule pill
  shows a spinning vinyl disc and "0 / 9" with a tiny sage progress line —
  records now have an identity (the treasure is music). Below it, three plump
  red hearts sit in their own soft pill. Bottom-left, a friendly keycard —
  `[A][D] Move · [Space] Jump` — fades in gently, then sinks away the moment
  the player commits to walking. The edges feel held, not plated.
- **First wonder (Zone 3).** Picking the Strength flower bursts gold sparks;
  top-right a badge slides into being: golden boulder icon + "Strength". No
  timer, no bar — the badge is a name tag, not a countdown. It breathes, very
  slightly, like the flower it came from.
- **Mid-run (Zones 4–8).** Taking a hit pops one heart from red to a quiet
  outline — a soft ring pulse, never a violent flash. Touching a checkpoint
  lantern refills them with a staggered, happy pop. Switching to Embers swaps
  the badge with a small crossfade and teaches "F to shoot" in a whisper pill
  under it — the hint exists exactly when the input becomes real, and leaves
  after the first shot.
- **Completion (Zone 9).** The HUD melts away (0.3 s) and the completion card
  arrives: a rounded cream panel, a little golden bloom twinkling above the
  title, the run's time and record count in the same ink-on-cream language.

**The feeling:** calm, held, kind. Nothing blinks for attention; everything
either reports state, teaches once, or celebrates.

---

## 2. Visual structure — placement map (1280×720)

```
1280 × 720 (stretch mode canvas_items; all values in design px)
┌────────────────────────────────────────────────────────────┐
│ ┌ RecordsPill ┐                              ┌ WonderBadge ┐│
│ │ (24,24)     │                              │ right-24,24 ││
│ └─────────────┘                              └─────────────┘│
│ ┌ HeartsPill ┐                                (hint: F to  ││
│ │ (24,72)    │                                 shoot, y 70)││
│ └─────────────┘                                             │
│                                                             │
│                  (world — always clear)                     │
│                                                             │
│ ┌ HintCard ┐                                                │
│ │ (24,616) │                              (bottom-right:   ││
│ └──────────┘                               breathing room) ││
└────────────────────────────────────────────────────────────┘
```

- **Safe margin: 24 px** on every anchored element (matches today's 24/24).
- **Top-left = status** (what you have): records + hearts, stacked as one
  24-px-aligned column. **Top-right = power** (what you are): the active
  wonder. **Bottom-left = teaching** (what to press): the spawn card, transient.
  **Bottom-right stays empty** deliberately — one open corner keeps the frame
  from feeling plated; it is the reserved home for a future quiet mute toggle
  (open question Q1).
- **Top-center and bottom-center never carry UI.** Petals and clouds drift
  through them; completion/restart prompts live in the overlay, not the frame.
- **Contrast strategy (extends the proven language):** the existing cream pill
  + soft ink shadow already reads over the busy hills. This pass keeps it and
  hardens it: pill background alpha 0.9 → **0.92**, plus a hairline
  **1 px ink border at 0.10 alpha** so pill edges survive the bright sky band
  (`#C7D9F2` → `#F5E3D1` gradient) at the top corners.

## 3. Elements

### 3.1 Records pill — identity for the collectible

| Property | Value |
| --- | --- |
| Node | `HUD/RecordLabel` (existing Label, **path kept** — see §8) |
| Position | (24, 24) |
| Pill | capsule StyleBoxFlat, height 38, radius 19 (= height/2, a full capsule), bg `TUNIC_CREAM` α 0.92, 1 px border `INK_DARK` α 0.10, shadow `INK_DARK` α 0.22 size 5 (today's shadow, kept) |
| Icon | child `RecordIcon` (Control, 22×22 at label-local (12, 8)) — a **vinyl record drawn exactly in `vinyl_record.gd`'s language**: disc `Color(0.15, 0.13, 0.11)`, groove rings cream α 0.13 (r 4.4/5.4/6.3/7.2/8.1 scaled ×1.22), label `BERET_YELLOW` with `TUNIC_CREAM` ring, ink spindle hole, top-left shine arc |
| Text | `"%d / %d"` (records, records_total) — font size 16, `INK_DARK`; content margins left 44 / right 16 / top-bottom 8. When `records_total == 0` (synthetic scenes), show `"%d"` alone |
| Progress line | 32×4 rounded-2 track `INK_DARK` α 0.12 under the text, fill `SAGE_GREEN`, width = records/total fraction (hidden when total == 0) |
| Idle life | disc spins continuously at **0.8 rad/s** (the world records spin at 1.5 — the HUD copy is calmer) |
| Collect feedback | on `record_collected`: disc scale 1 → 1.3 → 1 (0.05 s out, 0.18 s back, `TRANS_BACK`/`EASE_OUT` — the `_punch_squash` rhythm), a 7-spark gold burst at the icon (`pickup_sparkle.gd` recipe, 0.45 s), progress line width tweens 0.25 s `TRANS_CUBIC`, count text swaps at pop apex |

### 3.2 Hearts pill — drawn hearts, friendly damage

| Property | Value |
| --- | --- |
| Visual node | `HUD/HeartsRow` (new Control, 104×38 at (24, 72)) — draws its own capsule with `draw_style_box` using the shared pill StyleBoxFlat, then three hearts |
| Heart cell | 18 px wide heart, centers at x = 24 / 52 / 80, y = 19 (row-local) |
| Filled heart | body `EMBER_RED` (two r 4.5 circles at (±3.5, −2.5) + bottom triangle polygon), specular dot `BLUSH_PINK` r 1.8 at (−3, −3) — the flower's dew-sparkle motif |
| Empty heart | outline only: `INK_DARK` α 0.28, 1.5 px — a quiet slot, clearly "was a heart" |
| State mirror | `HUD/HeartsLabel` (existing Label) **keeps node, text format `"Hearts: %d"`, and update logic** but renders `visible = false` — the drawn row is the visual; the label is the test/debug-visible state (see §8) |
| Damage feedback | on loss: that heart crossfades red → outline over 0.25 s while scaling 1 → 1.25 → 1.0 (`TRANS_BACK`), plus a single 1 px `EMBER_RED` ring pulse (r 9 → 14, α 0.5 → 0, 0.3 s). HUD never flickers during i-frames — damage feedback lives here, calmly |
| Refill feedback | on `restore_hearts`: hearts pop 0.85 → 1.0 staggered 60 ms apart, `TRANS_BACK`/`EASE_OUT` 0.2 s each |
| Death (0 hearts) | all three outline; the row does one gentle "wilt" (scale y 0.9 → 1.0, 0.3 s). No red flash — dying is already cinematic |

### 3.3 Wonder badge — which wonder, never how long

> Binding decision honored: **wonders are permanent. The badge shows WHICH
> wonder is active — icon + name. No countdown, no bar, no timer anywhere.**

| Property | Value |
| --- | --- |
| Node | `HUD/WonderBadge` (new Control, anchored top-right, 24 px margins, `grow_horizontal = begin` so it grows leftward) containing `WonderLabel` (existing Label, pill style as §3.1, text = capitalized wonder name, content margins left 44 / right 16) with child `WonderIcon` (22×22 at label-local (12, 8)) |
| Visibility | hidden when `active_wonder == &""` (today's behavior) |
| Entrance | on `wonder_started`: a one-shot petal-spark ring at the icon (`wonder_burst.gd` recipe — 8 sparks + expanding glow ring, kind color, LIFE 0.55 s) while the badge scales 0.6 → 1.0, `TRANS_BACK`/`EASE_OUT` 0.30 s; a kind-colored halo (`glow` color from the flower table) fades out over 0.6 s |
| Switch | `wonder_ended` then `wonder_started` fire in the same frame when swapping (game_state.gd) — the HUD collapses nothing: it crossfades icon + name in place (0.15 s out, entrance-in 0.25 s) and re-bursts sparks in the new kind color. On a true end (death/restart): fade + scale to 0.85, 0.25 s, then hidden |
| Idle life | the whole badge breathes scale 1.0 ± 0.04 on `sin(t · 1.6)` — the flower's exact breathe cadence (`wonder_flower.gd`) |
| Embers shoot hint | `HUD/WonderHint` (new Label, right-anchored at y 70): text `"F to shoot"`, 14 px `INK_DARK` α 0.7 on a mini cream pill (α 0.85, radius 10, margins 10/4). Fades in 0.3 s, 0.4 s after the Embers badge lands; fades out 0.4 s on the first shot (HUD polls `Input.is_action_just_pressed("shoot")` while `active_wonder == &"embers"`) or when the wonder ends. Teaching the input at the moment it becomes true is the point — it is not on the spawn card |

**Icon motifs (all 22×22, code-drawn, palette-only; the family is complete so
frost/breeze land ready):**

| Wonder | Motif | Draw recipe (icon-local, 22×22 box) |
| --- | --- | --- |
| **Strength** | the golden boulder | `BERET_YELLOW` disc r 7.5 at center; two facet arcs `BERET_YELLOW` darkened 25 % toward `INK_DARK` (the game already derives tones by lerp — `wonder_flower.gd`'s `petals.lerp`); three short `FLAME_GOLD` power ticks radiating from the upper-left (the aura's rim language) |
| **Embers** | the flame | `EMBER_RED` teardrop polygon (two-lobe base), inner `FLAME_GOLD` teardrop, `EMBER_ORANGE` core dot; sways ±1 px at 3 Hz — the torch flame's flicker language |
| **Frost** | the snowflake | six `STONE_GREY` spokes (length 8 from center, 60° apart) with small tick pairs at r 5; `TUNIC_CREAM` center dot. Cool grey is the honest palette-honest ice tone (see Q4) |
| **Breeze** | the gust | three `SAGE_GREEN` horizontal gust arcs (draw_arc segments, lengths 14/10/6, offset y −4/0/+4) trailing a small `TUFT_YELLOW` leaf dot |

### 3.4 Controls hint card — teach once, then leave

**Recommendation: build it.** It is the single most purposeful answer to
"empty UI": the bottom-left edge carries real information for exactly as long
as it is needed, then the corner returns to the world.

| Property | Value |
| --- | --- |
| Node | `HUD/HintCard` (new Control, 196×80 at (24, 616); draws its own capsule + content) |
| Rows | `[A][D] Move` and `[Space] Jump` — the actions that exist today (`project.godot`: `move_left` A/←, `move_right` D/→, `jump` Space/gamepad A) |
| Keycaps | 22×22 rounded-6 boxes drawn with `draw_style_box` (StyleBoxFlat `TUNIC_CREAM` α 0.95, 1 px `INK_DARK` α 0.15 border, plus a 2 px offset shadow rect `INK_DARK` α 0.12 beneath — a soft plastic key). Letters 12 px `INK_DARK` via `draw_string` with `ThemeDB.fallback_font` (built-in font — allowed; no custom fonts) |
| Row labels | 15 px `INK_DARK` α 0.8 ("Move", "Jump") |
| **Shoot is NOT on this card** | deliberate: `shoot` (F / gamepad RB) does nothing until Embers is held. The input is taught by the badge hint (§3.3) at the moment it becomes true. When the crouch/slide action lands (roadmap), its row joins THIS card in the same keycap format — slot reserved as row 2/3 (binding name = Q3) |
| Motion | fades in + rises 8 px over 0.4 s, starting 0.3 s after scene load (the world lands first). Hide: after cumulative 0.25 s of sustained move input, wait 0.8 s of grace, then sink 6 px + fade over 0.5 s, then `visible = false` |
| Re-appearance | only on a fresh scene (restart/death-reload). Never re-shows on checkpoint respawn — the player has already moved |

### 3.5 Completion overlay restyle — same family

| Property | Value |
| --- | --- |
| Paths | **`Backdrop`, `Center`, `Center/VBox/{Title,Time,Records,Prompt}Label` all kept** — text formats `"Time: %.1fs"` and `"Records: %d/%d"` untouched (§8) |
| New: card | `CompletionOverlay/CardPanel` — a Panel **sibling inserted between `Backdrop` and `Center`** (never an ancestor of `Center`, so label paths stay). 440×270, centered via anchors (0.5/0.5, offsets −220/+220, −135/+135). StyleBoxFlat: `TUNIC_CREAM` α 0.97, radius 24, shadow `INK_DARK` α 0.25 size 8 |
| Labels | Title 30 px `INK_DARK` (was 28); Time + Records 22 px `INK_DARK` α 0.85 (was 20); Prompt 15 px α 0.65 (was 14); VBox separation 12 → 10 |
| Flourish | `CardPanel/Flourish` (Control child of the panel — free to add): a small golden bloom drawn with `wonder_flower.gd`'s crown recipe (six `BERET_YELLOW` petal circles r 4 on r 5.6 ring, `TUNIC_CREAM` heart r 3.6), breathing ±4 %, plus three 4-point sparkles (`TUFT_YELLOW`/`BERET_YELLOW`, alpha twinkle on `sin(t·2 + i·2.1)`) — the game's most joyful moment, quoted in miniature |
| Entrance | backdrop alpha 0 → 0.55 (0.3 s); card scale 0.92 → 1.0 + fade (0.35 s `TRANS_CUBIC`/`EASE_OUT`); labels stagger-fade in 60 ms apart. HUD fades out 0.3 s in the same beat |
| Restart prompt | stays `"Press R to restart"` in `PromptLabel` — plain words, no keycap needed here (the hint card's keycap language is reserved for the play frame) |

---

## 4. Palette and styling

**All colors from `scripts/palette.gd` — module constant names used verbatim:**

| Token | Hex | Used for |
| --- | --- | --- |
| `Palette.TUNIC_CREAM` | `#F5F0E3` | pill backgrounds (α 0.92 pills / 0.97 card), heart empty-slot fill, bloom heart |
| `Palette.INK_DARK` | `#1F1C1A` | all text, pill borders (α 0.10), shadows (α 0.22/0.25), empty-heart outline (α 0.28), progress track (α 0.12) |
| `Palette.EMBER_RED` | `#DC143C` | filled hearts, Embers motif body, damage ring |
| `Palette.BLUSH_PINK` | `#F2CFC0` | heart specular dot |
| `Palette.BERET_YELLOW` | `#E6B800` | vinyl label, Strength motif, completion bloom petals |
| `Palette.FLAME_GOLD` | `#FFD700` | Strength power ticks, Embers inner flame, sparkle bursts |
| `Palette.EMBER_ORANGE` | `#FF8C00` | Embers core dot |
| `Palette.SAGE_GREEN` | `#7A9E74` | records progress fill, Breeze gusts |
| `Palette.SAGE_DEEP` / `TUFT_YELLOW` / `STONE_GREY` / `BOOT_BROWN` / `CLOAK_OLIVE` | `#3C4F2A` / `#C1C158` / `#80807A` / `#8B5E3C` / `#5C7A41` | Frost motif, Breeze leaf, backdrop mockup earth/terrain only |
| vinyl disc body | `#26211C` = `Color(0.15, 0.13, 0.11)` | **not a new color** — the exact warm-black `vinyl_record.gd` already draws |

**Shape language.** Everything is a capsule or a rounded card: pills radius 19
(= half of the 38 px height — a full capsule; deviation from today's 14, see
§7), keycaps radius 6, completion card radius 24, progress line radius 2. No
hard corners anywhere. Icons are two-to-six primitive draws (circles, arcs,
one or two polygons) — the same density as the game's existing `_draw()` art.

**Typography.** Godot's built-in default font only (`ThemeDB.fallback_font`
for `draw_string`; plain Labels elsewhere). Sizes: pill text 16, badge name 16,
badge hint 14, hint-card keycaps 12 / row labels 15, completion Title 30 /
stats 22 / prompt 15. **No glyph risk:** no "♥", no em dashes, no box-drawing
characters anywhere — hearts and icons are drawn polygons, so the round-3 web
font-coverage concern (`docs/level-01-design.md`: "text, not glyphs") is
satisfied *and* the hearts get their icons: drawn shapes bypass font coverage
entirely.

---

## 5. States

| State | HUD behavior |
| --- | --- |
| **Idle / default run** | records pill + hearts pill visible; wonder badge hidden; hint card per §3.4 (spawn only); vinyl spins; badge breathes when present |
| **Wonder active** | badge shown with kind motif + name; entrance flourish on grant; crossfade on switch; `WonderHint` only for Embers, until first shot |
| **Damage / i-frames** | one heart animates red → outline + ring pulse (§3.2); the player's world flicker is *not* mirrored in the HUD — the HUD stays calm |
| **Hearts refill** | staggered refill pops (§3.2) |
| **Death** | hearts all outline + single wilt; badge fades out (wonder ends on death by `game_state.gd`); hint card stays hidden |
| **Completion** | HUD modulate fades to 0 over 0.3 s; completion card entrance per §3.5; run clock frozen by `game_state.gd` (unchanged) |
| **Restart (R)** | scene reloads → fresh HUD: hearts full, records 0 / 9, badge hidden, hint card returns (fresh scene) |
| **Disabled inputs** | death lock and completion lock change nothing visually except the states above — the HUD never implies a pause |
| **Paused** | no pause system exists today — out of scope (§9). If one lands, the spec is: pills dim to α 0.6, hint card does **not** return |
| **Web export / small viewport** | stretch `canvas_items` scales the whole HUD proportionally; no separate layout (desktop-browser target). All pills stay legible because the design sizes (16 px text in 38 px pills) are the stretch baseline. `gl_compatibility` unaffected — StyleBoxFlat + `_draw` primitives only |
| **Reduced motion** | a single const `REDUCED_MOTION := false` in `hud.gd` (optionally auto-set on web via `JavaScriptBridge` `matchMedia('(prefers-reduced-motion: reduce)')` — nice-to-have, not required): all scale pops and the badge breathe become plain 0.15 s crossfades; loops (vinyl spin, flame flicker, sparkles) freeze at phase 0. No information is carried by motion alone |

---

## 6. Gamefeel notes (timings the implementer targets)

All UI motion rides the game's existing tween grammar — nothing new is
invented, nothing touches gameplay tunables, and **no timer, countdown, or
time-based gameplay element is introduced** (UI tweens are presentation).

| Beat | Timing | Echoes |
| --- | --- | --- |
| Collect pop (record icon) | 0.05 s to ×1.3, 0.18 s settle, `TRANS_BACK` | `player.gd` `_punch_squash` (0.05 / 0.15) |
| Pickup spark burst | 0.45 s, 7 gold sparks | `pickup_sparkle.gd` LIFE 0.45 |
| Wonder entrance | 0.30 s scale 0.6→1 `TRANS_BACK`/`EASE_OUT`; spark ring 0.55 s | `wonder_burst.gd` LIFE 0.55 |
| Wonder switch crossfade | 0.15 s out / 0.25 s in | half-beat of the land squash |
| Heart loss | 0.25 s crossfade + scale; ring 0.3 s | i-frame-adjacent, calmer than the 1.0 s flicker |
| Heart refill | 0.2 s pops, 60 ms stagger | pickup-chime rhythm |
| Badge breathe | `sin(t · 1.6)`, ±4 % | `wonder_flower.gd` breathe |
| Vinyl idle spin | 0.8 rad/s | world records 1.5 rad/s (HUD is the calm copy) |
| Hint card | in 0.4 s (+0.3 s delay); out 0.5 s after 0.25 s move + 0.8 s grace | land-squash pace |
| Completion entrance | card 0.35 s `TRANS_CUBIC`; backdrop 0.3 s; HUD out 0.3 s; labels 60 ms stagger | gate-slide 0.8 s cadence, faster |
| Tween hygiene | kill-and-restart every retimed tween (the `_punch_squash` pattern) | — |

---

## 7. Deviations from sibling patterns (and why)

- **Capsule radius 19 instead of the shared 14.** The pills grow taller than
  the old text-only pills (38 px vs ~34) to carry icons; a half-height radius
  reads as a friendly capsule rather than a rounded rectangle. The completion
  card goes further (24) to read as a plate, not a pill.
- **`HeartsLabel` becomes a hidden state mirror.** Round 3 wrote "text, not
  glyphs" because the ♥ *character* was a font-coverage risk; drawn polygons
  remove that risk, so hearts upgrade to icons. The label stays (§8).
- **Shoot taught at the badge, not at spawn.** The task proposed the hint card
  carry shoot; the design splits teaching by truthfulness — F does nothing at
  spawn, so its hint lives with the Embers badge (§3.3) and dies after first
  use.
- **HUD records format `"N / 9"`.** The count text still contains the count
  (test-safe) and gains the total + progress line, because "how close am I to
  100%" is the actual question the pill answers.

---

## 8. Test-path constraints — every grep hit accounted

| Test hit | Constraint | How the design complies |
| --- | --- | --- |
| `tests/test_collectibles.gd:29` — `main.get_node("HUD/RecordLabel")` must be a **Label** whose text contains the count | node type + path + content | `RecordLabel` stays a direct Label child of `HUD` at (24, 24); text `"%d / %d"` contains the count; the icon is a **child node** (`RecordIcon`), which does not affect `get_node` or `.text`. **No test change.** |
| `tests/test_hearts.gd:93–97` — `HUD/HeartsLabel` must be a **Label** with text exactly `"Hearts: 3"` / `"Hearts: 2"` | node type + path + exact text | `HeartsLabel` keeps node, path, text format, and the `hearts_changed` update logic verbatim; only `visible = false` is added. The drawn row is the new `HUD/HeartsRow` sibling. The test reads `.text` — passes unchanged. **No test change.** (Alternative if the user prefers no shim: rewrite (g) to assert `HUD/HeartsRow.filled == 2` — flagged as Q2.) |
| `tests/test_completion.gd:55–56` — `overlay.get_node("Center/VBox/TimeLabel")`, `.../RecordsLabel`, exact texts `"Time: %.1fs"`, `"Records: 2/9"` | paths + text formats | `CardPanel` is inserted as a **sibling between `Backdrop` and `Center`**, never an ancestor of `Center`; `TimeLabel`/`RecordsLabel` keep paths, types, and text formats; only font sizes and the card behind them change. **No test change.** |
| `tests/test_collectibles.gd` / `test_hearts.gd` run the full `main.tscn` | HUD must not break scene load | all new HUD nodes are plain Controls with scripts; no autoloads added; `hud.gd` keeps its GameState signal bindings and adds no `_process`-ticking state machines beyond the §3 polling already spec'd |
| `WonderLabel` — grep: **no test hits** (only `main.tscn`, `hud.gd`, plan docs) | free to restructure | kept as the badge's text Label (inside `WonderBadge`) for continuity; its hide/show semantics preserved (`wonder_started`/`wonder_ended`) |
| `EPICS.md:288` precedent — round 3 deliberately rode the pill style "directly on the labels so the node tree and test path are untouched" | spirit | this pass follows the same doctrine: labels stay, visuals attach around them |

**Implementation map (node tree after the pass):**

```
Main (main.tscn)
├─ Level01
├─ HUD (CanvasLayer, scripts/hud.gd — extended, signals unchanged)
│  ├─ RecordLabel   (Label @ (24,24), pill style, "%d / %d")
│  │  └─ RecordIcon  (Control, scripts/record_icon.gd — _draw vinyl, spin + pop)
│  ├─ HeartsLabel   (Label, "Hearts: %d", visible = false — state mirror, §8)
│  ├─ HeartsRow     (Control, scripts/hearts_row.gd — _draw capsule + 3 hearts)
│  ├─ WonderBadge   (Control, top-right anchors)
│  │  └─ WonderLabel (Label, pill style, "Strength")     ← existing node, moved
│  │     └─ WonderIcon (Control, scripts/wonder_icon.gd — 4 motifs)
│  ├─ WonderHint    (Label, "F to shoot", right-anchored @ y 70)
│  └─ HintCard      (Control, scripts/hint_card.gd — _draw keycaps + rows)
└─ CompletionOverlay
   ├─ Backdrop      (ColorRect — unchanged)
   ├─ CardPanel     (Panel, 440×270 centered — NEW sibling, §3.5)
   │  └─ Flourish   (Control, scripts/hud_flourish.gd — bloom + sparkles)
   └─ Center (CenterContainer)
      └─ VBox (VBoxContainer)
         ├─ TitleLabel / TimeLabel / RecordsLabel / PromptLabel  (paths intact)
```

New scripts (five small Control `_draw()` scripts, all consuming
`scripts/palette.gd`): `scripts/record_icon.gd`, `scripts/hearts_row.gd`,
`scripts/wonder_icon.gd`, `scripts/hint_card.gd`, `scripts/hud_flourish.gd`.
Modified: `scenes/main.tscn` (new nodes + styleboxes), `scripts/hud.gd`
(pill sync, tweens, hint logic, `REDUCED_MOTION`),
`scenes/ui/completion_overlay.tscn` (+ `scripts/completion_overlay.gd`: card
entrance, font sizes, flourish wiring — label text formats untouched).
The pill StyleBoxFlat (bg α 0.92, radius 19, border ink α 0.10, shadow 5/0.22)
is one shared sub-resource reused by all three pill labels + `HeartsRow`'s
`draw_style_box` call.

---

## 9. Accessibility

- **Contrast.** Ink-on-cream text ≈ 13:1. Filled hearts (`EMBER_RED` on cream)
  ≈ 4.9:1 as a 18 px solid glyph; the empty state differs by **shape**
  (outline vs solid), not color alone. Progress uses **length + color**.
  Wonder state is icon **plus name text** — never icon-only.
- **No flashing.** The only high-frequency motion is the Embers flame sway
  (±1 px) and sparkle twinkles (≤ 2 Hz sine, low amplitude); the HUD never
  mirrors the player's 3 Hz i-frame flicker. Photosensitivity-safe.
- **Input hints.** Keycap letters are always real text (`draw_string`); the
  badge hint is plain words ("F to shoot"). Gamepad users see the same keys —
  noting pad equivalents is future text work if requested (out of scope §10).
- **Reduced motion.** One flag collapses every pop to a crossfade and freezes
  loops (§5) — no meaning is lost.
- **Readable at web scale.** 16 px ink-on-cream at 1280×720 baseline; stretch
  scaling keeps proportions on any window size.

## 10. Out of scope

- Any PNG/icon assets (future user-gated delivery per
  `docs/art-asset-contract.md` — the drawn icons are designed to be trivially
  replaceable by painted 22×22 PNGs later, same slots).
- Custom fonts, addons, shaders, or any engine upgrade.
- Pause menu, settings, mute button (Q1), gamepad glyph set.
- Crouch/slide UI (the input doesn't exist yet; the card slot is reserved).
- Any gameplay/GameState change — the HUD only reads existing signals and
  fields (`records`, `records_total`, `hearts`, `active_wonder`, `run_time`).
- Night-zone HUD variants (the cream pills are legible on the night palette's
  amber glows; verify at E7 style review).

## 11. Open questions for the user (batched)

1. **Bottom-right mute toggle?** The one remaining empty corner could hold a
   quiet drawn speaker pill; it needs a small `Audio` autoload addition
   (mute/volume API doesn't exist today). Recommend deferring — the empty
   corner is doing compositional work.
2. **Hearts test: keep the hidden-label shim (recommended — zero test edits)
   or rewrite `test_hearts.gd` (g) to assert on `HeartsRow`?**
3. **Crouch/slide binding** — when the action lands, what's its key? (Reserves
   the hint card's third row format now.)
4. **Frost/Breeze tint** — ship their motifs in palette-honest
   `STONE_GREY`/`SAGE_GREEN` (this design, no palette change), or add dedicated
   ice/wind constants to `palette.gd` when those wonders are implemented?
