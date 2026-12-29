# Wonderland round 5 — painterly slope rendering (design)

> `scripts/terrain_visual.gd` learns to paint **slopes**: the grass lip, hanging
> tufts, earth body and depth bands follow the hill profile; steep flanks get
> the moss-cascade + stone-speck treatment; chute faces read slick with a
> tighter tuft rhythm and `TUFT_YELLOW` streaks down the fall line. The
> painted PNG path (the active, established primary look) and the code-drawn
> fallback **both** grow the slope mode, and the flat users — every existing
> platform and ground — keep their exact established look. A game-implementer
> builds this 1:1 after approval; this document is the contract. Visual
> reference: `mockup.html` in this folder.

---

## 1. Goal and player experience

**Goal.** Round 5's hills are additive collision bodies (task 3, landed); until
task 4 paints them they render as nothing at all. This pass gives every hill
the same painted material as the flat ground — same strip, same earth, same
lip — bent along the profile, so the meadow's one mound and the three new east
zones read as **one continuous hand-painted countryside**, not boxes with
grass on top.

**What the player sees and feels, moment by moment:**

- **The MeadowMound (zone 3, west).** The flat 500 run visibly swells +24 px
  mid-meadow. The strip rises with it, blades leaning a few degrees downhill;
  the seam into the flat grass on both sides is invisible — same texture, same
  scale, same lip. It feels of-a-piece: the meadow grew a gentle hill, nothing
  was pasted in.
- **The Rolling Meadow (zone 10).** Berms roll at ≤ ~17°: plush lip, tufts
  combing gently downhill, a pale sunlit thread along every crest. The teaching
  chute (~14°) reads *slightly* slicker — shorter combed tufts, a few olive-gold
  streaks pointing down the face — a soft promise of what the finale does.
- **The cliff flanks (50–60°).** The lip thins and hugs the crest; moss
  cascades stretch down the rock in the fall line; bright stone specks cluster
  with little shadow crescents under them. The face honestly reads
  **un-walkable** before the player commits — which is exactly why the bounce
  flowers beside them read as the way up.
- **The Long Chute (zone 12).** The 24° face is visibly a ride: tufts lie
  combed flat down the slope, olive-gold streaks run the fall line every ~26 px,
  a faint pale-green sheen hugs the edge, stones are worn away. At the pinned
  430 px/s cap the streak rhythm passes ~16/s — a shimmer underfoot, not a
  strobe. Slickness is legible **before** the player steps on.
- **Crests and valleys.** Crests break the skyline: the lip bulges +2 px and a
  couple of taller tufts stand against the sky. Valley dips (≤ 8 px) calm the
  lip wave and pool a whisper of settled shade under the lip — gentle, never
  pit-feel.

**The feeling:** the same plush painterly ground everywhere; slope is expressed
as *how the material behaves* (drape, thin, comb, cascade), never as a new
color or a new outline.

---

## 2. Visual structure — two paint modes, one surface model

### 2.1 Activation (flat users are untouchable)

```
# terrain_visual.gd — cached in _ready()
func _slope_parent() -> Node2D:
    var p := get_parent()
    if p is Node2D and p.is_in_group(&"terrain") and "profile" in p:
        if (p.get("profile") as PackedVector2Array).size() >= 2:
            return p
    return null
```

- Only `hill_terrain.gd` joins group `&"terrain"` today; no flat ground or
  platform does, and none carries a `profile` — the duck-typed check is
  doubly safe. When `_slope_parent()` answers `null`, `_draw()` runs **today's
  exact code path**, byte-for-byte in behavior. Flat mode is never re-entered
  from slope mode.
- A degenerate hill (fewer than 2 rows) also falls back to the flat path
  (it draws nothing today — a hill with no profile is a body without paint).

### 2.2 The surface ribbon (the one model both modes render from)

Slope mode models the hill as a **ribbon**: the parent's own profile resampled
at 6 px (denser than the collision's 8 px — smoothstep curvature is gentle, so
paint and collision agree to well under a pixel):

| Ribbon field | Definition (per sample, local space) |
| --- | --- |
| `pos` | `(x, top)` from `TerrainProfile.sample(parent.profile_sorted, x)` — **the same sampler the collision body uses**, so paint ≡ collision by construction |
| `tangent` | normalize(`pos(x+3)` − `pos(x−3)`), pointing east |
| `normal` | `(t.y, −t.x)` — points out of the hill; on flat it is exactly `(0, −1)` (up) |
| `angle` | `atan2(t.y, t.x)`; steepness = `|angle|` in degrees |
| `fall` | the tangent sign-flipped so `fall.y > 0` — the downhill direction (the fall line) |
| `curvature` | `angle(x+6)` − `angle(x−6)`; positive = convex (crest), negative = concave (valley) |

Angle bands drive the treatment (all thresholds `const`):

| Band | Read | Treatment |
| --- | --- | --- |
| 0–8° | flat-quiet | lip + tufts at the flat formulas (droop ≈ 0) — indistinguishable from a platform |
| 8–35° | berm | tuft droop ∝ angle, crest light on convex samples, valley shade on concave |
| 35–60° | flank | moss cascades + stone specks, lip thins to ×0.55, tufts ×0.75 |
| inside `chute_spans` | chute | the §3.6 slick treatment (overrides the band treatments) |

---

## 3. Elements

### 3.1 What the visual needs from the hill node (the task-4 wiring contract)

| Need | Source | Notes |
| --- | --- | --- |
| Profile samples | **new** `hill_terrain.top_samples(step := 6.0) -> PackedVector2Array` | local `(x, top_y)` pairs west→east, sampled with `PROFILE.sample` over `_sorted` — the only new member the body gains |
| Chute faces | `hill_terrain.chute_spans` (existing export) | local x pairs; `is_chute()` semantics unchanged |
| Body bottom | `max(samples.y) + hill_terrain.base_depth` (existing export) | the bury line — §3.7 |
| Span bounds | `samples[0].x` / `samples[samples.size()-1].x` | the west/east feet |
| World anchor | `hill_terrain.global_position` | every `_hash` phase is locked to **world** position |

Wiring: `hill_terrain._ready()` appends one child — `TerrainVisual`
(`scripts/terrain_visual.gd`) — after the collider. No scene-file edits for the
visual itself (the hills' scene entries land with tasks 8–11); synthetic test
scenes get the visual for free. The visual draws once per `_draw()`; **no
`_process` is added** — the paint is fully static.

### 3.2 Painted-strip mode (primary) — rotated sub-region placement

The art contract's slope note made the call: *"hills and chutes reuse
`assets/terrain/grass_strip.png` + `earth_tile.png` through
`scripts/terrain_visual.gd`'s slope mode (rotated strip placement along the
profile)"*. The chosen form is **rotated sub-region placement**, not a whole-
hill shear (a shear distorts the earth tile on strong slopes and cannot follow
an undulating profile) and not one-rotation-per-hill (a 290 px ridge would get
a single angle and lose the crest entirely):

1. Walk the ribbon by arc length in **runs of 128 px** (`RUN_LEN`), stepping
   112 px (`RUN_LEN − RUN_OVERLAP`, overlap 16). On high-curvature samples
   (`|Δangle| > 8°` across a run — crest crowns) shrink runs to 64 px, so the
   strip never chords off the surface. Deterministic: pure profile math.
2. Per run: `draw_set_transform(run_mid + normal · (−12), run_angle)` then
   `draw_texture_rect_region(_grass, Rect2(−64, −64, 128, 64), Rect2(src_x, 0, 128, 64))`
   — the slice's grass-band baseline (12 px above its bottom edge, the flat
   mode's `GRASS_OVERHANG` geometry) rides the profile line, blades overhanging
   up-slope exactly as the flat strip overhangs a platform edge.
3. `src_x` is phase-locked to world x (the `_hash` doctrine) in **two
   decorrelated streams** — strips `fmod(world_mid_x · 0.7 + 211, 384)`, earth
   rows `fmod(world_mid_x · 0.7, 384)` — so strip and earth patterns never
   repeat in lockstep, two hills never show the same blade run, and nothing
   flickers.
4. **Earth body:** the same run grid, one `earth_tile.png` 128×64 slice per
   depth **row** — rows step 50 px down the normal (`ROW_H 64 − SEAM_OVERLAP
   14` tuck, the flat mode's seam tuck generalized to 2D), the first row's top
   edge +2 px **above** the profile (tucked under the strip's buried bottom,
   like the flat mode's `earth_top − SEAM_OVERLAP`), rows continuing until the
   body bottom (§3.1) is over-buried by one row. Row `r` samples the tile at
   `src_y = (r · 64) mod 512` — the tile's painted depth bands (light near its
   top, moss cascades, darker with depth) then arrive with depth exactly as
   they do on the flat mode's tiled body.
5. Why the joins are invisible: both textures are seamless (`grass_strip`
   horizontally, `earth_tile` both axes per the contract), adjacent-run angle
   deltas on the plan's profiles are < ~2°, runs overlap 16 px along the
   surface, and rows overlap 14 px down the normal. A straight butt of two
   same-texture slices at a common angle is pixel-continuous; the tiny angle
   change hides under the blade fringe and the tone thread (§3.4).

### 3.3 Code-drawn fallback — the same ribbon in `_draw` primitives

Same ribbon, same constants, the established idioms:

1. **Earth body:** `draw_colored_polygon` of the samples closed to the body
   bottom in the flat body tone `Color(0.36, 0.26, 0.17)` (`#5C422B`).
2. **Depth washes follow the surface:** three wash polygons — the profile
   offset down the normal by 25 % / 55 % / 80 % of the local body depth, each
   closed to the bottom — in `#4D3724` at α 0.5 / 0.5 / 0.6, cumulative to the
   base dark. This is the flat mode's two-rect darkening, sheared onto the
   slope; the offset-copy idiom is `painted_hills.gd`'s wash stack.
3. **Grass lip:** the undulating band as a ribbon polygon — top edge at
   `normal · wave`, bottom edge at `normal · (wave·0.6 + LIP_eff)`. The wave is
   today's formula verbatim, `sin(phase + wx·0.11)·1.6 + sin(phase·1.7 +
   wx·0.043)·1.4`, with `phase = hill_world_x · 0.05` and `wx` the sample's
   world x — at 0° it degenerates to the flat lip. Band thickness is measured
   **along the normal**, so the lip keeps constant visual thickness on a slope.
4. **Tone band under the lip:** the flat mode's deep-sage melt
   (`SAGE_DEEP` α 0.45, 3 px) as a second ribbon band — tone layering, never a
   stroke.
5. **Tufts** (§3.5 for the slope rule), then **lip shadow**: the flat mode's
   soft grounding line (`Color(0.20, 0.15, 0.09)` α 0.35 · depth) as a polyline
   following the lip base, width 2.

### 3.4 Slope garnish (both modes) — crest light, valley shade, tone thread

- **Crest light.** Where the ribbon is convex and the angle clears ~8° (α
  ramps 0 → full over 8°–16°, then stays on — the sun catches every crown from
  berm to cliff edge), a 5 px `EMERALD_BRIGHT` band hugs the lip's top edge at
  α ≤ 0.22 (×0.7 in painted mode — the painted strip already carries a baked
  lit edge; this matches it on the bends). This is the README's soft rim light
  and the reference's canopy-top tone, placed only where the slope turns —
  **it is slope-gated precisely so no flat platform gains a bright thread**.
- **Valley shade.** Where concave, a `FERN_DEEP` band under the lip
  (normal offsets `LIP_eff … LIP_eff + 12`), α 0.18 · concavity, widest at the
  dip's lowest sample. Valleys are ≤ 8 px, so this is a whisper.
- **Tone thread.** A soft `SAGE_DEEP` two-pass polyline along the baseline
  (widths 6/3, α 0.30/0.25) straddling the strip's buried bottom edge — melts
  run joints, feathering to α 0 over the last 12 px past each foot (§3.7).

### 3.5 The tuft rule — blades along the slope normal

**Decision: blade direction = the ribbon normal**, matching the painted strip's
baked blades (which rotate with placement) so the two modes read identically on
the same hill. Tips bend toward the fall line by a gravity fraction:

```
tip = base + normal · tall
      + fall · tall · 0.25 · clampf(angle / 33°, 0, 1)   # DROOP := 0.25
      + tangent · sin(phase · 2.3 + i) · 1.5              # today's sway, verbatim
```

- At 0°: `fall` term is zero, `normal` is up, sway unchanged — **today's tuft
  code exactly**. The flat look cannot drift. The base sits 2 px into the lip
  along −normal (today's `+2` offset generalized), and the cadence walk
  tightens to 8 px inside chute spans (§3.6).
- Spacing is **arc length** (14 px `BLADE_SPACING`; ×0.8 at valley floors,
  ×0.6 in chutes), so a 33° face doesn't compress the rhythm.
- Heights: base `3 + _hash(phase + i·1.618) · 4` (today's); ×1.5 for the two
  crest skyline tufts; ×1.3 at valley floors; ×0.75 on flanks; ×0.6 in chutes.
  Colors stay today's: `SAGE_DEEP`, with `TUFT_YELLOW` when
  `_hash(phase·3.1 + i·2.7) > 0.62`.

### 3.6 Chute faces — the slick, rideable read

Inside `chute_spans` (the teaching chute 6180–6320 ~14°, the Long Chute
7310–7470 ~24° average / 33° smoothstep peak — §6):

| Element | Value |
| --- | --- |
| Tuft rhythm | spacing 14 → **8 px** along the surface; height ×0.6; direction = normalize(`normal·0.35` + `fall·0.65`) — combed flat against the face, pointing the way the player will slide |
| `TUFT_YELLOW` streaks | every **26 px** of arc: a 2.5 px line from just under the lip (`normal · (LIP_eff + 2)`) down the fall line, length `18 + _hash·18` px (18–36), α 0.5 code / 0.35 painted; every 3rd streak (hash-gated) is a **glint**: ×1.6 length, α +0.1 |
| Sheen | a 8 px `EMERALD_BRIGHT` band hugging the lip along the whole span, α 0.13 — the polished, worn read |
| Lip | `LIP_eff = LIP · 0.75` — a tight tidy edge vs the plush berm edge |
| Stones | count ×0.5 — the face is worn smooth |
| Treatment scale | the teaching chute (~14°) runs the same recipe at spacing 34, α ×0.7 — streak intensity ∝ slope, so the gentle face makes a gentler promise |

The physics this must sell (task 5, not this task): `chute_acceleration 650`,
`chute_max_speed 430`. At the cap, 26 px streak spacing passes ≈ 16 streaks/s —
a shimmer, safely below any flash concern.

### 3.7 Steep flanks — the moss cascade + stone-speck treatment (35–60°)

What reads at 56° that cannot at 0°:

- **Moss cascades.** Below 35° moss stays today's round patches
  (`SAGE_GREEN` α 0.35 circles, per 90 px). From 35° the patches **stretch into
  the fall line**: two-layer elongated streaks starting under the lip — outer
  `SAGE_GREEN` α 0.30 (length 14–48 px, width 5–9, hash-driven), core
  `SAGE_DEEP` α 0.25 (×0.6 length, ×0.5 width) — density per 60 px at 50°+.
  Moss drips down the rock the way the reference's cushion edges drape.
- **Stone specks.** Density per 130 px → per 70 px of surface, radius 2–3.5,
  `STONE_GREY` — and each flank stone gains a **shadow crescent**: a 1.2 px
  `FERN_DEEP` α 0.35 arc under its lower edge (tone layering, no outline — the
  soften-outlines pass). On flat, stones stay plain dots, exactly today.
- **The lip thins.** `LIP_eff = LIP · (1 − 0.45 · smoothstep(35°, 55°, angle))`
  → 6 px plush on berms, 3.3 px tight on flanks: the cushion drapes over the
  crest and thins down the bare face. Painted mode keeps the strip's full
  thickness (the drape read — the strip cannot thin) and expresses the flank
  through the cascades; code mode thins the drawn lip (see Q3).
- **Tufts** ×0.75 height (wind-stunted), still normal-pointing with full droop.

### 3.8 The hill ↔ flat seam (the visual half of every-pair-overlaps)

- **Grass:** the first and last runs extend `FOOT_EXTEND = 24 px` past the
  profile's feet along the surface tangent, lying over the flat platform's own
  strip at a near-0° angle — same texture, seamless-horizontally, so the joint
  is pixel-continuous. The tone thread feathers to α 0 across those 24 px.
- **Earth:** rows continue to the body bottom (`lowest top + base_depth`,
  e.g. 560 for a 500-footed hill) — ≥ 40 px inside the flat ground's own earth
  body (500–620), same tile, same tones: buried, no bare tile edge, no gap.
- **Tree order:** hills are placed **after** the grounds they overlap in
  `level_01.tscn` (MeadowMound after `Ground`, `EastGround2` after
  `EastGround`, plateau/ridge after `EastGround2`), so the drape and bury paint
  over the flat strip. Default `z_index` everywhere — tree order only.

### 3.9 The MeadowMound — one hill of-a-piece in the flat west

Span 1445–1615, crest 476 at 1530 (the plan's literal 3-row profile), additive
over `Ground`. Its read: the same strip at native scale, world-x-locked src
phases, the same 12 px baseline geometry as every meadow platform; berms-band
treatment only (≤ ~23° local — see Q4): gentle droop, one crest-light pass, two
skyline tufts. No cascades, no streaks — it must never read "east zones
leaked west". `Record5` (1560, 460) floats over its east face; the pickup
circle clears the drawn crest (the plan's clearance audit) — the paint never
rises above the collision it decorates, so the audit survives by construction.

### 3.10 Draw order + implementation map

Per hill, both modes, bottom-to-top: earth body/rows → depth washes →
moss/stone/cascade detail → lip band (or strip runs) → tone thread → crest
light / valley shade → lip shadow → tufts → chute sheen + streaks.

```
Level01 (scene tree order = paint order)
├─ Ground / EastGround / puzzle grounds (StaticBody2D, flat)
│  └─ TerrainVisual            ← flat path, untouched
├─ MeadowMound (HillTerrain)   ← task 8
│  ├─ CollisionShape2D         ← built by hill_terrain._ready()
│  └─ TerrainVisual            ← appended by hill_terrain._ready() · slope path
├─ EastGround2 (HillTerrain)   ← task 9 · berm + teaching chute + valley rows
├─ MeadowPlateau (HillTerrain) ← 56° flanks · cascade treatment
├─ CanopyPlateau1/2 (HillTerrain) ← task 10
└─ ChuteRidge (HillTerrain)    ← task 11 · 33° west face, 24° chute face
```

`terrain_visual.gd` grows: `_slope_parent()` (§2.1), the ribbon builder,
`_draw_slope_painted()` (§3.2), `_draw_slope_code()` (§3.3), and the shared
garnish helpers (§3.4–3.6). New `const`s: `SLOPE_STEP 6.0`, `RUN_LEN 128.0`,
`RUN_OVERLAP 16.0`, `ROW_TUCK 14.0`, `FOOT_EXTEND 24.0`, `DROOP 0.25`,
`FLANK_START 35.0`, `FLANK_FULL 55.0`, `CHUTE_TUFT_SPACING 8.0`,
`STREAK_SPACING 26.0` (consts-before-vars, gdlint). `hill_terrain.gd` grows
only `top_samples()` + the visual child.

---

## 4. Palette and styling

**All colors from `scripts/palette.gd` (current painterly-push values, probe-
sampled from `visuals/01-gameplay.png`) plus the script's two in-body earth
companions:**

| Token | Hex | Used for |
| --- | --- | --- |
| `Palette.SAGE_GREEN` | `#475C37` | lip band, moss patches/cascades (α 0.30–0.35) |
| `Palette.SAGE_DEEP` | `#364A26` | tone band (α 0.45), tone thread (α 0.25–0.30), tuft blades, cascade cores |
| `Palette.TUFT_YELLOW` | `#869548` | tuft highlights (hash > 0.62), **chute fall-line streaks** (α 0.35–0.5) |
| `Palette.EMERALD_BRIGHT` | `#B9C38B` | crest light (α ≤ 0.22), chute sheen (α 0.13) |
| `Palette.FERN_DEEP` | `#273918` | valley shade (α ≤ 0.18), flank stone shadow crescents (α 0.35) |
| `Palette.STONE_GREY` | `#D7DBEC` | stone specks (the probe's cool bright cream) |
| earth body | `Color(0.36, 0.26, 0.17)` = `#5C422B` | code-mode body / row underlay — today's in-script value, unchanged |
| earth deep | `Color(0.30, 0.215, 0.14)` = `#4D3724` | depth washes / lower band — today's value |
| earth shadow | `Color(0.20, 0.15, 0.09)` = `#332617` | lip grounding line (α 0.35 · depth) — today's value |
| `Palette.HONEY_ACCENT` | `#F8A878` | not used in this pass (listed for completeness) |

**Shape language.** No outline strokes anywhere — every edge is tone layering
(translucent bands melting into each other), per the user's soften-outlines
pass. Slope reads come from **shape behavior**: drape (feet), thin (flanks),
comb (chutes), bulge (crests), pool (valleys). Rounded everything: elliptical
cascades, circular stones, polyline lips. No text is drawn in-world — no font
or glyph surface at all.

**Texture discipline.** Painted mode consumes the PNGs exactly as painted (the
contract's rule); the engine adds only translucent directional washes on top
(streaks α 0.35, cascades α 0.22, crest light α ≤ 0.16 painted) — garnish, not
re-coloring. `src` regions come from the seamless tiles; no new assets.

---

## 5. States

| State | Behavior |
| --- | --- |
| **Flat platform/ground (all existing users)** | `_slope_parent()` → null → today's exact draw path; painted flat users keep strip-tile + earth-tile placement verbatim |
| **Hill, 0–8° sections** (boarding shelves, feet) | slope path active but treatment ≈ flat — indistinguishable from a platform's look |
| **Hill, berm 8–35°** | droop ∝ angle, crest light on convex bends, valley shade in dips |
| **Hill, flank 35–60°** | cascades + specks + crescents, lip ×0.55, tufts ×0.75 |
| **Chute span** | §3.6 treatment; outside the span the same hill returns to its band treatment — the span edge is visible in the material, which is the point (`is_chute()` and the paint agree, both from `chute_spans`) |
| **Death/respawn, completion, paused, disabled inputs** | no HUD/overlay involvement; the paint is static scenery — nothing reacts, nothing changes |
| **Web export** | `gl_compatibility`-safe primitives only (`draw_set_transform`, `draw_texture_rect_region`, polygons, lines, arcs — all core 2D, all already used in the project's painters). No shaders, no `Image` reads added, no per-frame work; stretch `canvas_items` scales the 6 px lip and 1.4 px blades with the world exactly as today's flat detail does |
| **Reduced motion** | the paint is fully static (zero `_process`) — nothing to gate; the only "motion" on a chute is the player's own physics |

Determinism: every hash input is world position (`_hash(phase + i·k)` with
`phase` from world x) — zero randomness, zero clocks, headless-stable, the
plan's non-negotiable.

---

## 6. Gamefeel notes — the paint must tell the physics truth

The visual's job is to make each face's **collision contract legible before
contact**. Every number below is from the plan's settled decisions / landed
tunables:

| Face | Collision truth | Visual contract |
| --- | --- | --- |
| Berms ≤ ~17° (zone 10 rolls) | floors, walkable | plush lip, near-upright tufts — reads walkable |
| ChuteRidge west face ~33° (smoothstep peak) | steepest walkable floor | droop at 25 % of blade height hints the grade without exaggerating it |
| MeadowPlateau / canopy flanks ~56° | **not floors** — the capsule slides | thin lip + cascades + specks: honestly un-walkable, which makes the bounce flowers read as the way up |
| Valley dips ≤ 8 px | gentle both sides (re-ascent bound ~8°) | calm wave + shade pool — never pit-feel |
| Teaching chute ~14° avg (6180–6320) | gentle gain, teaching read | light streaks (α ×0.7, spacing 34) |
| Long Chute ~24° avg / 33° peak (7310–7470) | accel 650, cap 430, jump-off always works | full §3.6 treatment; 26 px rhythm ≈ 16 shimmer/s at cap; the face points visibly downhill |
| Crest moments | launch/hop points above the flower band | +2 px lip bulge, ×1.5 skyline tufts — the skyline break marks where air begins |
| MeadowMound +24 | a walk-over bump; Record5's circle clears it | paint follows the profile exactly — never taller than the collision |

Proportions: lip 6 px and tuft heights 3–7 px against Lumi's 32 px capsule and
~45 px painted height — detail stays subservient to the character, as on the
flat ground today.

---

## 7. Deviations from sibling patterns (and why)

- **Tuft droop is new behavior on slopes** (flat: exactly zero). The painted
  strip's baked blades rotate with placement; the fallback must match the
  primary's read or the two modes visibly disagree on the same hill — the
  droop is the minimal rule that keeps them twins.
- **Chute tufts break the normal rule** (they lie along the fall line). The
  chute's whole job is promising slickness before contact; a combed-flat tuft
  reads as worn slide-lane grass, and the task's own streak language is
  fall-line directional.
- **Flank stones gain a shadow crescent** (flat stones stay plain dots). At
  50–60° ungrounded specks read as noise; the crescent is tone layering, not
  an outline.
- **Crest light is slope-gated** (fades in 8–16°) rather than always-on. An
  always-on bright thread would retint every existing flat platform — the one
  thing this task forbids.
- **Slope `src` phases are world-x-locked; flat strips keep tiling from their
  platform origin.** Hills are single continuous spans where one material
  history across the profile reads as one landform; changing flat tiling is
  out of bounds.
- **The seam relies on tree order** (hills after grounds) rather than z_index
  gymnastics — the same convention the additive collision already assumes.

---

## 8. Test-path constraints — every grep hit accounted

| Requirement | How the design complies |
| --- | --- |
| Task 4 done-check: `grep -c "profile\|slope" scripts/terrain_visual.gd` ≥ 3 | `_slope_parent()` reads `profile`; `_draw_slope_*` / ribbon naming mention slope throughout — satisfied many times over |
| Flat users' look must not change (the hard constraint) | §2.1's doubly-safe gate (group + profile); flat path returns before any slope code; all garnish is slope-gated (§3.4) |
| `test_baseline_change`: none — visual-only | no behavior, collision, signal, or scene-tree read changes; `hill_terrain` gains one additive method + one visual child no test inspects; all 25 suites re-run green |
| Plan's user QA: "the lip reading along the slope and no flat-rect regression west" | §3.2/§3.3 make the lip a ribbon; §3.8 + §3.9 are the west check (MeadowMound, no flat rects) |
| No per-frame randomness; gl_compatibility; web-safe | §5 — position-locked `_hash` only, core 2D calls, no shaders/Images/clocks |
| Art contract (task 13's addendum) | this design **is** the consumer behavior that addendum row describes: rotated strip placement along the profile, one consumer, no new files |

---

## 9. Accessibility

- **Never color-only.** Steep = thin lip + cascades + specks (texture/shape);
  chute = combed tufts + directional streaks + sheen (pattern + direction);
  crest = skyline tufts (shape). Each state carries redundant non-color cues —
  colorblind-safe by construction.
- **Contrast is the reference's own.** The lip `#475C37` vs earth `#5C422B`
  juxtaposition is the probe-sampled pairing from `visuals/01-gameplay.png`;
  the tone band (`#364A26` α 0.45) deepens the junction and the painted strip
  bakes its own internal separation in the primary mode.
- **No flashing.** The paint is static; the densest "motion" (chute streaks
  under a 430 px/s ride) is player-caused parallax at ~16 elements/s, low
  contrast (olive-gold on sage), amplitude ≤ 3 px — photosensitivity-safe.
- **No text in-world.** No font-coverage surface, no glyph risk (the round-3
  lesson), no reading required to use the terrain.
- **Small viewports.** Everything scales with the world under stretch; minimum
  stroke stays today's 1.4 px blade floor; no information lives only in fine
  detail.

## 10. Out of scope

- Any new PNG (the painter's slope rows ride task 13's contract addendum — this
  design defines what that addendum's one consumer note must say).
- The ambient dressing's profile seam (`ambient_grass/trees/flora` following
  `TerrainProfile`) — task 12; this design only pins `terrain_visual`'s paint.
- Collision, physics, chute tunables, audio (`play_slide` is task 5),
  Lumi, props, gates, HUD.
- Grass overhanging past flank toes mid-face (the drape reads only at the
  feet, into the flat); cliff-face verticals beyond 60°; night-palette variants.
- Anything outside `scripts/terrain_visual.gd` + `scripts/hill_terrain.gd`.

## 11. Open questions for the user (batched)

1. **Chute glints stay strictly `TUFT_YELLOW`?** The task names `TUFT_YELLOW`
   streaks; this design keeps even the hash-gated glints in it (α +0.1 only).
   Alternative: let 1-in-6 glints take `FLAME_GOLD` for a sun-metal sparkle.
   Recommend strict — the olive-gold family is what the probe found in the ref.
2. **No engine-drawn stones in painted mode.** The earth tile's baked pebbles
   carry stones there; the full speck+crescent treatment is code-mode only —
   doubling them over the painted tile would clutter. Confirm.
3. **Flank lip thinning is code-mode only** (painted flanks keep the strip's
   full plush thickness — the drape read; the strip cannot thin). Confirm the
   modes may differ by this one degree, or painted flanks should add a thin
   `SAGE_DEEP` under-lip wash to *suggest* the thin.
4. **MeadowMound peak slope.** The plan's literal 3-row profile (500→476→500
   over 85 px halves) peaks ~23° under 1.5-gain smoothstep, while the plan text
   says "both slopes ≤ 16°". The mockup renders the literal rows. Confirm
   whether task 8 should add intermediate rows (wider ease, ≤ 16° true) or the
   23° peak is accepted — the walk test rides the real shape either way.
