# Map v0 — painted ground + composition (Detective Shiro, Soramachi slice)

Design cycle artifact for plan **shiro-vertical-slice / Task 4**. Scope: the
code-drawn painterly ground, final prop composition for the graybox slice,
cloud-sea polish, and the six slot-tint starting colors. Implementation targets:
`scripts/palette.gd`, `scripts/town/town_ground.gd`,
`scripts/town/cloud_sea.gd`, `scenes/town/soramachi_slice.tscn`,
`tests/test_map_design.gd`. Visual reference: `mockup.html` in this directory.

**Hard constraints honored here:** no new PNGs, `visuals/` untouched, palette
constants cite their source images (wonderland `palette.gd` convention), jitter
is a pure function of cell hash (no `randf`, no per-frame ground redraw), and
every exact value below is meant to be copied verbatim into `palette.gd` and the
scene exports — the `test_map_design.gd` done-check greps for them.

---

## 1. Goal and player experience

The slice is a **painted street canyon you walk through, opening onto a plaza,
ending at the sky**. At street zoom the player sees: a meandering cobble
Shōtengai lane flanked by the four shopfronts (north) and low machiya homes
(south), lanterns and crates dotting the verges, a flagstone plaza around the
fountain, and — past the rope-rail rim — grass lip, a thin cliff edge, then a
soft cream haze dissolving into the cloud sea. Nothing floats: the haze band is
what makes the town read as *the top of a floating island* instead of a diorama
on a table, and it is the visual bridge that keeps the district zoom grounded
until task 5's island painting cross-fades in.

Player feel at each step:

- **Spawn (Mon 6:30, lane center):** warm peach dawn wash over cream-and-matcha
  ground; lantern glows and shop plaster read clearly through the tint.
- **Walking the lane:** cobble cell-tint variation and grass tufts give the
  ground painterly life without a single animation frame; Shiro is never
  occluded on the lane (composition fix, §5).
- **Reaching the plaza:** the ground material changes underfoot (cobble →
  flagstone), the fountain anchors the space, benches/notice-board read as
  interactable furniture.
- **The rim overlook:** the rail, the bridge lip, and the haze-to-cloud
  gradient deliver the "no ground under Soramachi" story beat *environmentally*
  — the case's first clue is visible in the ground design itself.
- **Zooming out (task 5):** district shows lane + plaza + rim + haze in one
  frame; island cross-fades to the scaffold painting over the cloud sea.

## 2. Visual structure

| Preset (task 5) | Camera zoom | Sees | Ground's job |
|---|---|---|---|
| Street | 1.0, offset `(0, -240)` | ~1280×720 world px; full shopfronts (eaves may bleed ~40–60 px off-frame, like the key art), Shiro in the lower third | Cobble/flag/grass detail at full painterly strength; AO under props; haze only at the frame's bottom when near the rim |
| District | 0.5 | ~2560×1440; whole slice + rim | Ground detail compresses gracefully (large shapes, no thin lines); **haze band + cloud tops visible south of the rim** so the district doesn't read as a floating diorama |
| Island | 0.22 | ~5818×3273; task 5 cross-fades the scaffold painting in over the clouds | Ground reads as an island top; haze merges into `cloud_sea`; no per-pixel detail needed |

Street camera note: the graybox `FollowCamera` offset `(0, -60)` frames Shiro
center-frame and cuts the shopfronts in half. Retune to **`(0, -240)`** so the
classic key-art framing works: full shop row, Shiro's feet ~85% down the frame.
Task 5's `town_camera.gd` must carry this offset as its street-preset follow
offset (flagged in §12 and in the open questions).

## 3. Palette — `scripts/palette.gd` (`class_name Palette`)

Every constant cites its source image. Values are the plan's probe-sampled
starting palette (plan Context, "Sampled palette"); the four marked ▲ are new
starting values chosen in this design cycle (tunable at the island-zoom pass;
they are within-family mixes of sampled neighbors, not new hues).

| Constant | Hex | Alpha | Source | Used by |
|---|---|---|---|---|
| `PAVING` | `#A89B8D` | 1.0 | `visuals/01-gameplay.png` (¾ cobble lane, mid stone) | lane base + cobbles |
| `PAVING_LIGHT` | `#C4B5A5` | 1.0 | `visuals/01-gameplay.png` (sunlit cobble tops) | cobble lit stones, lane edge highlight |
| `PAVING_SHADE` | `#7A6E63` | 1.0 | `visuals/01-gameplay.png` (cobble shadow / gaps) | cobble gaps, painted lane edges, AO ellipses, back-lot dirt |
| `PLAZA_STONE` | `#BDB29E` | 1.0 | `visuals/13-zoom-levels.png` (plaza flagstone) | plaza base + flags |
| `GRASS` | `#6DA35B` | 1.0 | `visuals/01-gameplay.png` (matcha verge) | grass shoulders base |
| `GRASS_DEEP` | `#4A7A3E` | 1.0 | `visuals/13-zoom-levels.png` (grass mass) | grass wash blobs, rim lip |
| `CLIFF` | `#6E6357` | 1.0 | `maps/soramachi-map-scaffold.png` (rim cliff face) | rim cliff lip |
| `CLIFF_SHADE` | `#5A5147` | 1.0 | `maps/soramachi-map-scaffold.png` (cliff shadow streaks) | cliff streaks, cliff underside |
| `WOOD` | `#7A5233` | 1.0 | `visuals/01-gameplay.png` (shopfront joinery) | palette completeness (bakery shutter, task 6); ground: doorstep accents |
| `PLASTER` | `#D4C5B2` | 1.0 | `visuals/01-gameplay.png` (shopfront plaster) | palette completeness; mockup silhouettes; plaza step accents |
| `ROOF_INDIGO` | `#2B2F34` | 1.0 | `visuals/01-gameplay.png` (kawara roofs) | palette completeness; mockup silhouettes |
| `WATER` | `#4CA8C2` | 1.0 | `maps/soramachi-map-scaffold.png` (falls/pond) | cloud underside lerp anchor; future pond |
| `CLOUD_CREAM_LIGHT` | `#F1E8DD` | 1.0 | `maps/soramachi-map-scaffold.png` (cloud tops) | cloud-sea lit lobes, haze far color |
| `CLOUD_CREAM_SHADE` | `#D6CFC3` | 1.0 | `maps/soramachi-map-scaffold.png` (cloud shade) | cloud-sea shaded undersides, haze near color |
| `CLOUD_BLUE` ▲ | `#AEC7D6` | 1.0 | `visuals/13-zoom-levels.png` (cloud-sea shadow lobes) — ▲ starting value, retune at island pass | cloud-sea underside smear |
| `HAZE_CREAM` ▲ | `#EAE0D2` | 1.0 | `visuals/13-zoom-levels.png` (depth haze band) — ▲ starting value | distance-haze wash south of the rim |
| `LANTERN_GLOW` | `#E8C84A` | 1.0 | `visuals/09-night.png` (warm lantern glow) | task 6 shutter glow + night accents; mockup lantern dots |
| `TINT_DAWN` | `#F6B08A` | 0.25 | `visuals/13-zoom-levels.png` (dawn row) — ▲ starting value | `time_tint.gd` slot 0 |
| `TINT_MORNING` | `#FFF4DC` | 0.06 | clear-slot whisper (derived from key-art morning warmth) | `time_tint.gd` slot 1 |
| `TINT_NOON` | `#FFFFFF` | 0.00 | fully clear | `time_tint.gd` slot 2 |
| `TINT_AFTERNOON` | `#FFE2AE` | 0.10 | gentle high-sun gold (derived) | `time_tint.gd` slot 3 |
| `TINT_EVENING` | `#ED9C4A` | 0.26 | `visuals/13-zoom-levels.png` (evening amber row) | `time_tint.gd` slot 4 |
| `TINT_NIGHT` | `#1E2440` | 0.45 | `visuals/09-night.png` (pinned by plan) | `time_tint.gd` slot 5 |

Slot order matches `GameClock`: 0 Dawn (5:00–7:00), 1 Morning, 2 Noon,
3 Afternoon, 4 Evening, 5 Night (20:00–5:00, wraps midnight). Task 6's
`time_tint.gd` exponential-lerps toward `TINT_*` on `slot_changed`.

## 4. Ground plan — `scripts/town/town_ground.gd`

A **static** `_draw()` painter on a `TownGround` Node2D child of the slice root
(`z_index = -10`, above the `ParallaxBackground` cloud sea at layer −100, below
every Y-sorted prop; Y-sort never reorders it because z-index outranks it). It
draws once at ready; **no `queue_redraw`, no `randf`** — all jitter is
`h(i, j) = fposmod(sin(float(i) * 12.9898 + float(j) * 78.233) * 43758.5453, 1.0)`
(the wonderland hash idiom, 2D-flavored).

### 4.1 Placement exports (exact — copy into the scene's TownGround node)

| Export | Value | Meaning |
|---|---|---|
| `world_rect` | `Rect2(-870, -830, 2320, 1560)` | the full painted canvas; matches the graybox border walls exactly |
| `lane_points` | `PackedVector2Array(-870, -14, -520, 4, -180, 22, 160, -4, 500, 16, 810, 62)` | lane centerline, west border → plaza mouth; gentle ±20 px meander |
| `lane_half_width` | `140.0` | cobble band ≈ 280 px wide, meandering |
| `plaza_rect` | `Rect2(810, 30, 540, 520)` | x 810–1350, y 30–550; fountain (1050, 250) inside |
| `rim_rect` | `Rect2(-870, 560, 2320, 170)` | y 560–730: grass lip 560–610, cliff lip 610–660, haze start 660 |
| `haze_rect` | `Rect2(-870, 650, 2320, 240)` | haze spill y 650–890 — deliberately overshoots `rim_rect` and the south border so it dissolves into the cloud band (tops ≈ y 720+) |
| `cell` | `128.0` | ground grid = the concept §10 tile size, so painted tiles later drop in 1:1 |
| node | `z_index = -10`, `y_sort_enabled = false` | under all props, over clouds |

Derived geometry the painter uses (not exports): distance-to-polyline for "is
this cell lane", `plaza_rect.grow(-24.0)` rounded corners (r ≈ 40 painted),
rim sub-bands at `rim_rect.position.y + 50` (grass→cliff) and `+100`
(cliff→haze).

### 4.2 Zone treatments (painterly spec)

- **Cobble lane.** Base: thick `draw_polyline` stroke, width
  `2 × lane_half_width`, round joints, `PAVING`. Per 128-px cell inside the
  band: one wash `draw_rect` tinting the cell toward `PAVING_LIGHT` or
  `PAVING_SHADE` by hash (≤ 12% lerp). Cobbles: 3 rows × 4 cols of squashed
  circles (~30×22 px, `draw_set_transform` scale), positions jittered ±7 px by
  hash; each stone lerps its cell base toward `PAVING_LIGHT` (hash ≤ 0.45) or
  `PAVING_SHADE` (hash ≤ 0.35); thin `PAVING_SHADE` bottom-right crescent
  stroke on ~1 in 3 stones. Never a grid-perfect pattern — the meander + jitter
  is the painterly read.
- **Paved edges.** Along both lane polyline offsets (±`lane_half_width`): a 5 px
  `PAVING_SHADE` polyline, then a 2.5 px `PAVING_LIGHT` polyline inset 4 px —
  the "painted edge" from concept §10. Grass tufts overhang the south edge
  every ~140 px (hash phase), see grass treatment.
- **Plaza paving.** Base fill `PLAZA_STONE` with rounded painted corners;
  flagstones: one 128-px flag per cell (jittered ±6, drawn as slightly rounded
  rects via 2 overlapped rects), each lerped toward `PLAZA_STONE`/`PAVING_SHADE`
  by hash ≤ 0.18; 1.5 px `PAVING_SHADE` gap lines on two hash-chosen sides per
  flag. A west-edge opening where the lane enters: the plaza's west painted
  edge line is skipped for y ∈ [−80, 190] so cobble flows into flagstone. Under
  the fountain: three stacked `PAVING_LIGHT` circles (α 0.10/0.08/0.06,
  r 150/230/310) — a subtle sunlit center.
- **Grass shoulders** (all `world_rect` ground that is not lane/plaza/rim):
  base `GRASS`; per cell 1–2 hash-placed `GRASS_DEEP` blobs (α 0.12,
  r 45–95); static 3-blade tufts (two `GRASS` strokes + one lit stroke lerped
  0.4 toward `PAVING_LIGHT`, 8–13 px tall) at density ~1 per 96 px on verge
  edges and ~1 per 256 px inside; hash phase per tuft. **Static strokes — no
  sway** (the ground painter never animates; ambient sway is a later task if
  wanted at all).
- **Back-lot strip** (behind the shops, y −230…−90): `PAVING_SHADE` wash at
  α 0.35 with a hash-jagged top edge + sparse dirt patches — a service alley
  so shop backs don't sit on lawn. Walkable (no collision); being behind the
  shops, Shiro is correctly occluded there by Y-sort (test (g) territory).
- **Rim** (`rim_rect`): grass lip 560–610 (`GRASS` + `GRASS_DEEP` blobs,
  the rope-rail props sit on it); cliff lip 610–660: `CLIFF` fill, hash
  vertical `CLIFF_SHADE` streaks (8–14 px wide, full band), 2.5 px
  `PAVING_LIGHT` sunlit top edge; below 660 the haze takes over.
- **Distance-haze band** (`haze_rect`, the anti-diorama pass): 7 stacked
  horizontal washes from y 650 → 890, color `lerp(HAZE_CREAM,
  CLOUD_CREAM_LIGHT, t)` (t = band index / 6), each α 0.11, with a sine-wiggle
  top edge (amplitude 10 px, hash phases — the `painted_hills.gd` wash
  technique). Two wide `CLOUD_CREAM_LIGHT` polylines (α 0.10, widths 26/12)
  hug the band's midpoint like a lit cloudbank line. Result: cliff lip → cream
  blur → cloud tops, no hard seam anywhere.
- **Contact AO** (see §6): two stacked ellipses per solid prop, painted by the
  ground painter from the prop list at ready.

Determinism & budget: every draw is a pure function of exports + the hash;
the determinism unit (draw twice, identical command counts) holds trivially.
Command budget ≈ 2–3 k primitives, drawn once.

## 5. Composition retune — `scenes/town/soramachi_slice.tscn`

**The graybox flaw this fixes:** the machiya row (feet y = 150, 550 px tall)
paints facades from y −400 to 150 — over the walkable lane. Shiro on the south
half of the lane sorts *behind* that art and disappears. Retune: machiya become
short foreground homes (240 px) with feet at y = 380, so their art spans
y 140–380 — **south of the cobble band** — and Shiro is always in front of them
on the lane, while the tall shops rise behind their roofs (the key-art depth
sandwich). The lane becomes a broad promenade: cobble y ≈ −150…190, garden
verge, machiya fronts, then lawns to the rim.

**Frozen by `test_town_scene.gd` (f):** Bakery position `(-520, -90)`, footprint
`(220, 90)` — not retuned. No other prior-test pin touches positions/heights
(test (d) measures each prop against *its own* export), so all retunes below
keep the town suite green. Shop spacing (340–360 px) vs ~550-tall content means
adjacent shopfront art may overlap up to ~40 px at the seams — that is the
*fused shōtengai arcade* look the sprites README describes; pinned numbers
assume it. QA nudge allowance: ±40 px along x only if a seam reads badly
(re-check the town suite after any nudge; the bakery column x −528…−512 between
y 60 and −90 must stay clear — test (f)).

| # | Prop | Graybox | v0 design | Change |
|---|---|---|---|---|
| 1 | Bakery | pos (-520, -90) h550 fp(220,90) | **keep** (test-pinned) | keep |
| 2 | TofuShop | (-180, -90) h550 fp(220,90) | **keep** | keep |
| 3 | TeaShop | (160, -90) h550 fp(220,90) | **keep** | keep |
| 4 | GeneralStore | (520, -90) h550 fp(220,90) | **keep** | keep |
| 5 | Machiya | (-350, 150) h550 fp(200,100) | pos **(-350, 380)**, height **240**, fp **(200, 90)** | retune (lane-occlusion fix; low foreground home) |
| 6 | MachiyaSouth | (250, 150) h550 fp(200,100) | pos **(290, 380)**, height **240**, fp **(200, 90)** | retune (sits before the tea/general seam) |
| 7 | NorenBread | (-520, -55) h90 solid=false | pos **(-520, -70)**, h90, solid false | retune y (hangs on the bakery door, above the lane) |
| 8 | AwningWest | (-180, -70) h130 fp(110,40) | **keep** | keep |
| 9 | AwningMid | (160, -70) h130 fp(110,40) | **keep** | keep |
| 10 | AwningEast | (520, -70) h130 fp(110,40) | **keep** | keep |
| 11 | LanternFlowerWest | (-650, 70) h176 fp(40,24) | pos **(-640, 255)** | retune (was mid-cobble; now lights the bakery's garden corner) |
| 12 | LanternFlowerMid | (-100, 70) h176 fp(40,24) | pos **(-100, 250)** | retune (south verge, clear of the cobble) |
| 13 | LanternFlowerEast | (300, 70) h176 fp(40,24) | pos **(430, 250)** | retune (clear of MachiyaSouth's x 190–390) |
| 14 | LanternFlowerPlaza | (700, 70) h176 fp(40,24) | pos **(760, 180)** | retune (marks the lane→plaza turn) |
| 15 | StoneLanternWest | (-730, 0) h160 fp(36,26) | pos **(-810, 60)** | retune (west gatepost on the cobble's south edge) |
| 16 | StoneLanternEast | (760, -40) h160 fp(36,26) | pos **(770, 110)** | retune (junction marker, pairs with #14 across the plaza mouth) |
| 17 | Barrel | (-60, 110) h70 fp(36,30) | pos **(-60, 215)** | retune (verge clutter, not mid-lane) |
| 18 | Crate | (60, 115) h70 fp(36,30) | pos **(95, 222)** | retune (offset pair with #17) |
| 19 | BreadCrate | (-430, 40) h60 fp(46,26) | pos **(-430, -48)** | retune y (bakery doorstep display, 90 px east of the door column) |
| 20 | HydrangeaLane | (-250, 100) h80 fp(40,26) | pos **(-215, 335)** | retune (Machiya west front garden) |
| 21 | Fountain | (1050, 250) h275 fp(170,120) | **keep** | keep |
| 22 | NoticeBoard | (870, 90) h150 fp(70,30) | pos **(845, 60)** | retune (plaza NW corner, seen on arrival) |
| 23 | StoneBenchWest | (930, 430) h88 fp(80,34) | **keep** (wait spot) | keep |
| 24 | StoneBenchEast | (1170, 430) h88 fp(80,34) | **keep** (wait spot) | keep |
| 25 | StoneLanternPlazaWest | (850, 130) h160 fp(36,26) | **keep** | keep |
| 26 | StoneLanternPlazaEast | (1250, 130) h160 fp(36,26) | **keep** | keep |
| 27 | HydrangeaPlazaWest | (880, 380) h80 fp(40,26) | **keep** | keep |
| 28 | HydrangeaPlazaEast | (1220, 380) h80 fp(40,26) | **keep** | keep |
| 29 | StoneBridge | (700, 640) w340 fp(300,60) | **keep** (overlook set-piece; beyond `BorderSouth` it is scenery, not a walk target) | keep |
| 30 | RopeRail | (0, 560) w900 fp(880,20) | **keep** (spans x −450…450) | keep |
| 31 | Aoi | (1140, 330) h110 fp(20,14) | **keep** (fountain SE talk spot) | keep |
| 32 | **RopeRailWest** *(new instance)* | — | pos **(-660, 560)**, `fit` WIDTH, `target_world_width` **420**, fp **(400, 20)** | add (rim rail now runs x −870…−450) |
| 33 | **RopeRailEast** *(new instance)* | — | pos **(1160, 560)**, `fit` WIDTH, `target_world_width` **560**, fp **(540, 20)** | add (rim rail now runs x 880…1440) |
| 34 | FollowCamera (child of Shiro) | position (0, -60) | position **(0, -240)** | retune (street framing; task 5 carries it) |
| 35 | BorderSouth | y 730 | y **600** | retune (walkable rim ends at the grass lip; Shiro stands at the rail) |
| 36 | TownGround *(new node)* | — | `town_ground.gd`, exports per §4.1, `z_index = -10` | add |

Walkable bands after retune: cobble lane y ≈ −84…184 (between shop feet and
cobble south edge), gardens y 184…554, rim promenade y 570…600; behind-shops
alley y −824…−186 (intentionally occluded play). The overlook stand point for
the case's notice beat (task 7's Interactable): **(700, 585)** — at the bridge's
north lip, rail opening to the south.

## 6. Contact shadows — decision

Prop PNGs are isolated redraws; whether each carries a baked contact shadow is
unknowable without pixel probes, and `prop.gd` is outside task 4's file list.
Decision: **the ground painter paints uniform, faint AO under every solid prop**
(found via group `prop` at ready, tree order — deterministic), and props' own
baked shadows (if any) land on top of it.

- Each AO: two stacked ellipses centered at the prop origin + offset
  **(3, 3)** (golden-hour light from upper-left, per the key art): wide pass
  `footprint × 1.3` at `PAVING_SHADE` **α 0.07**, tight pass
  `footprint × 1.05` at **α 0.10**. Added darkness ≤ 0.17 α — a unifying
  ground-consistency pass, not a shadow; doubling with baked shadows reads as
  painted richness, and every prop gets *the same* light direction regardless
  of how its PNG was shadowed.
- Non-solid props (NorenBread) and Shiro get none (the noren hangs; Shiro
  moves — a moving blob shadow belongs to `shiro_visual.gd`, logged as a
  follow-up outside task 4's files; Aoi is a static Prop and is covered).

## 7. Cloud-sea retune — `scripts/town/cloud_sea.gd`

Keep the architecture (ParallaxBackground layer −1 → one ParallaxLayer per
depth → painter nodes; drift via `motion_offset.x += drift_speed * delta` —
time-based, deterministic under `--fixed-fps`). Retune to the palette and to
**two depths + cumulus shapes**:

- **Near layer** (replaces the current single layer):
  `motion_scale = (0.08, 0.04)` (keep), `drift_speed = 6.0` (keep).
  20 cumuli, x span −3200…4800, y 720…1700; each cumulus = 3–5 overlapping
  circles (main r 150–260 by hash; side lobes at hash offsets, r × 0.55–0.75):
  lit top `CLOUD_CREAM_LIGHT`, shaded base circle offset +r×0.35 in
  `CLOUD_CREAM_SHADE`, plus a wide flat `CLOUD_BLUE` ellipse (α 0.18,
  r × 1.25, at +r×0.45) as the sky-shadowed underside — the scaffold
  painting's cream-with-cool-underside read.
- **Far layer** (new ParallaxLayer): `motion_scale = (0.05, 0.02)`, 14 smaller
  cumuli (r 60–110), α 0.55, lighter (lerp toward `HAZE_CREAM` 0.4) — depth
  behind the near bank.
- **Bob:** each cumulus bobs `sin(_time * 0.35 + hash * TAU) * 4.0` px on y
  (time-based, amplitude 4 px — felt, not seen; requires `queue_redraw()` per
  frame, which is allowed: the house rule bans randomness, not animation).
- Blob positions/radii/lobe offsets stay pure index-hash functions (existing
  `(i * 521) % …` idiom, retuned ranges). Colors come from `Palette` constants
  (§3), not local duplicates — the graybox's local `CLOUD_LIGHT/SHADE` consts
  are deleted.

## 8. Slot-tint starting colors

See the `TINT_*` rows in §3 — that table is the contract (six slots, exact hex
+ alpha, night pinned by the plan to `#1E2440` @ 0.45 per `09-night.png`).
Implementation notes for task 6: single full-rect `ColorRect` on a CanvasLayer
above the world, below UI; exponential lerp (≈ 4/s) toward the slot target on
`slot_changed`; noon's α 0.00 target disables the rect. The tints are
*luminance-and-warmth* shifts (dawn/evening warm, night dark-indigo) — slot
changes stay readable without relying on hue alone (§10).

## 9. States

- **Default (street, any slot):** ground static; only clouds drift/bob.
- **Zoom states (task 5):** street/district keep Shiro-follow; island
  retargets to the island center. The ground's haze band is tuned so district
  already shows grounded cloud tops (§2).
- **Paused (notebook, task 8):** tree pauses → clouds freeze mid-drift; tint
  holds. Acceptable and cozy (a held breath while reading).
- **Dialogue active:** world + clouds stay alive behind the box (task 7/8
  contract); ground unaffected.
- **Bakery gate (7:00, task 6):** shutter tweens up on the bakery facade; the
  ground's doorstep AO (#19) anchors the crate that appears with the open
  noren. No ground change.
- **Death/respawn, completion:** not in this game's vocabulary (no fail states,
  concept §2) — nothing designed.
- **Web export / small viewport:** 1280×720 `canvas_items` stretch scales the
  whole frame; ground detail is large-shape (no hairlines below ~2 px at zoom
  1) so downscale stays clean; the only animation is the cloud drift/bob —
  gentle by design (4 px amplitude, 6 px/s parallax drift), no reduced-motion
  hazard, and trivially freezable later if a global motion toggle is ever
  added.

## 10. Accessibility

- **Shiro readability:** white cap + beige coat on `PAVING` cobble and `GRASS`
  verge = strong figure-ground at every slot; at night the 0.45 indigo wash
  leaves the lane ≈ `#626B6B` mid-value — cap still pops (≥ 4:1 approx).
- **Slot readability without hue:** slots differ in luminance and warmth
  (dawn/evening brighten warmly, night darkens) — not hue-only signaling.
- **Rim safety read:** the rail line, cliff lip, and haze gradient clearly
  separate walkable lip (y < 600) from "the sky below" — the world border does
  the enforcing; the paint does the explaining.
- **Interactables stay spatial:** benches/notice-board/Aoi are furniture in the
  composition; no color-coded quest markers exist to be colorblind-hostile
  (pillar: "curiosity is the cursor").
- **HUD text:** none in this pass (notebook is task 8; parchment `#F5F0E6` on
  ink `#1A1A1A` per plan Context).

## 11. Gamefeel notes

- Ground is static by design — all feel lives in the camera and clouds:
  street camera offset `(0, -240)` (framing, §2/§5); cloud drift 6 px/s at
  motion scale 0.08/0.04 (near) and a slower far layer; bob ±4 px @ 0.35 rad/s.
- Task 5 tuning context: zoom presets 1.0 / 0.5 / 0.22 with the frame-rate
  independent exponential lerp — the haze band is what the eye crosses during
  the district→island transition, so it must not have a hard south edge
  (§4.2 haze spec).
- Task 6 context: tint lerp ≈ 4/s toward §3 targets; the 7:00 shutter tween
  happens over the morning boundary — the dawn tint (α 0.25 peach) is the
  brightest under which the closed shutter must still read as "closed".

## 12. Implementation checklist

| Design element | Lands in |
|---|---|
| All §3 constants (hex + alpha + source comments) | `scripts/palette.gd` (`class_name Palette`) — verbatim |
| §4.1 exports (`world_rect`, `lane_points`, `lane_half_width`, `plaza_rect`, `rim_rect`, `haze_rect`, `cell`) + `z_index = -10` | `scenes/town/soramachi_slice.tscn` new `TownGround` node |
| Cobble/flag/grass/edges/back-lot/rim/haze/AO painters, hash idiom, no `randf`, no per-frame redraw | `scripts/town/town_ground.gd` |
| §5 rows 5–33 (positions/heights/footprints/fits), row 34 camera offset, row 35 `BorderSouth` y 600 | `scenes/town/soramachi_slice.tscn` |
| §7 two-layer cumulus sea, palette colors, bob | `scripts/town/cloud_sea.gd` |
| Pins: §3 hexes present in `palette.gd`; §4.1 constants present as scene exports; ground drawn twice → identical command counts | `tests/test_map_design.gd` (per plan done-check) |
| Street camera offset carried into zoom presets | `scripts/town/town_camera.gd` (task 5 — coordination note) |
| `TINT_*` consumed per §8 | `scripts/town/time_tint.gd` (task 6 — consumes, does not redefine) |

Out of scope (deliberately): painted ground tile art (the later art pass —
`cell = 128` keeps the slot 1:1), cliff terraces/stairs (full-town tiers),
waterfalls/koi pond, lantern glow *dynamics* (static `LANTERN_GLOW` constant
only), Shiro's moving blob shadow (`shiro_visual.gd`, follow-up), notebook/dialogue
UI (task 8's cycle), scaffold alignment offset (task 5), any new PNG, anything
in `visuals/`.

## 13. Open questions for the approval conversation

1. **Shop-seam overlap:** pinned spacing assumes ≤ ~40 px content overlap
   between adjacent shopfronts (the fused-arcade look). Approve, or prefer
   guaranteed gaps (would require spreading shops beyond the current border
   span — not recommended)?
2. **Camera offset `(0, -240)`:** full-shopfront framing with slight eave
   bleed, Shiro low in frame (key-art match) — approve as the street-preset
   contract that task 5 inherits?
3. **Machiya height 240:** reads as cozy low foreground homes and fixes the
   lane occlusion; the alternative (keep 550, push feet south past y 500) would
   eat the entire garden band. Comfortable with the shorter read?
4. **▲-marked palette values** (`CLOUD_BLUE`, `HAZE_CREAM`, `TINT_DAWN`,
   `TINT_AFTERNOON`; plus the whisper-clear `TINT_MORNING`): approved as
   starting values to be retuned at the island/night passes?

**RESOLVED at the design gate (user, all recommended options):** the design
is approved as-is — shop-seam overlap ≤ ~40 px confirmed, camera offset
`(0, -240)` confirmed as the street-preset contract task 5 inherits, machiya
height 240 confirmed, and all ▲-marked palette starting values confirmed.
No revisions; implement §1–§12 1:1.
