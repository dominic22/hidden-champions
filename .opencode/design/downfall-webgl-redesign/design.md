# Downfall — Art-Direction Redesign · “PAINTED DAY”

**Slug:** `downfall-webgl-redesign`
**Status:** rev B — post-gate revision. Rev A passed the design gate: all three
open questions are answered (§13) and the owner’s one change request —
“adjust the order 1 and 2 looks very similar” — is applied as §2.1: Honeylight
and Terramar swap slots so no two consecutive falls share an hour’s mood.
Order only — every palette hex, terrain param, veil, and seed binding is
unchanged from rev A.
Replaces the shipped rev-4 look (`.opencode/design/downfall-world/`) wholesale:
new direction, new world roster, new palettes, restyled HUD, one new
postprocessing pass.
**Companion mockup (the approval artifact):** `mockup.html` in this directory.
**Replaces:** rev 4 “warm golden-hour toon low-poly island”.

> ⚠️ **Location note (rev B):** the writing sandbox again denied the repo-root
> `.opencode/design/` path (both `edit` and `shell`), so this revision was
> written to the mirror path
> `games/downfall/.opencode/design/downfall-webgl-redesign/`. Sync it over the
> repo-root rev-A copies with:
> `cp .opencode/design/downfall-webgl-redesign/{design.md,mockup.html} ../../.opencode/design/downfall-webgl-redesign/`
> (run from `games/downfall/`), then delete the mirror directory (it contains a
> stray `.probe` sandbox-test file).

---

## 0. The direction in one paragraph

**PAINTED DAY** turns Downfall’s five-world cycle into **one long day**. Every
fall is an hour of light: you leave a rose dawn, burn through a honey
afternoon, cross a fresh green morning, still into a mauve dusk, and land in a
silver night — and the next cycle is another day. The day is **bookended, not
clock-ordered** (§2.1): dawn always opens the cycle and night always closes
it, and the three hours between — gold, morning, dusk — alternate warm and
cool so consecutive falls never read as the same hour twice. The world is
painted, not photographed: **matte gouache** (roughness 1.0, metalness 0,
saturation down, values orchestrated), **one tonal family per world plus one
marigold accent**, **deep dome → pale horizon skies** that read like
screen-printed posters, and a soft postprocessing **varnish** (bloom on lights
only, gentle vignette, paper grain). Where rev 4 was a bright candy diorama at
golden hour, PAINTED DAY is a record sleeve you fall through — five of them,
one per track, one per hour.

---

## 1. Name & pillars

**Direction name: PAINTED DAY — one day, five falls.**

| # | Pillar | What it means | Why it replaces rev 4 well |
|---|--------|---------------|--------------------------|
| 1 | **One day, five falls** | The world roster is a light cycle, **bookended dawn → night**: dawn → gold → morning → dusk → night (§2.1). Light rig, sky stops, fog, and palette all derive from the hour; the middle hours alternate warm/cool so every consecutive pair contrasts. | Rev 4’s five worlds were five *biomes* at the same golden afternoon. The day-cycle gives the loop a narrative (every cycle is another day) and makes the palette changes feel authored, not skinned — and rev B’s sequencing keeps the first two falls from reading as the same hour. |
| 2 | **Gouache, not candy** | Matte everywhere: `roughness: 1.0`, `metalness: 0`, saturation ≈ −30% vs rev 4, per-world value bands orchestrated so near ground reads mid-value and distance reads pale. | Rev 4’s candy brightness fought the relaxing brief at the top end and went muddy at the dark end. A matte mid-value world breathes at every hour, and flat facets read as **brushstrokes** — the low-poly style gets a *medium*. |
| 3 | **One family, one accent** | Each world wears tints/shades of its hour’s hue family; **marigold `#cf8c45`–`#f0bc66` is the only accent** and it is reserved: gear trim, portal runes, HUD amber. | Rev 4 used the full hue range everywhere (candy greens + turquoise + terracotta + slate in one frame). Limiting the palette makes silhouettes readable from altitude — value structure is the signal, hue noise is gone. |
| 4 | **Deep dome, pale horizon** | The sky is the poster: a deep saturated cap at the zenith melting fast to a pale haze horizon — the gouache/screen-print gradient. | Rev 4’s cerulean dome was uniform. The deep cap gives the HUD its contrast field, frames the fall, and makes every world’s hour legible in one glance. |
| 5 | **Atmosphere is the brush** | Fog is a painting tool, not a distance cue: per-world `fogNear/fogFar` (a milk-sea dawn presses close; a night holds far). Distance melts into the sky family — the woodblock-print layer trick. | Rev 4 used one fixed fog range (1600/14000) for all worlds. Painting with fog gives each hour its depth of field and doubles the altitude readability. |
| 6 | **The varnish** | One postprocessing pass as the finishing medium: luminance-thresholded bloom (only sun, moon, night foam, portal glow bloom), soft vignette, 3% paper grain. Low-end falls back by tiers — the base palettes are authored to read with zero effects. | Rev 4 had no postprocessing; its light was baked bright. The varnish is what makes matte paint *glow where it should* — and it degrades cleanly. |

Why it serves the glide specifically: the game is read from 100s of metres up
in fog out to ~14 km. Pillars 3–5 are all altitude-readability moves (value
bands, deep-to-pale gradients, fog-as-perspective), and pillar 1 means the
farther you fall, the more the light changes — the descent itself now carries a
mood arc per world, and the cycle resets it like a playlist — rev B sequences
the tracks so no two adjacent falls repeat a mood (§2.1).

---

## 2. The re-themed world roster

General rules for all five worlds:

- **Sections below are in cycle order (rev B, §2.1); each header carries its
  `worlds.ts` array slot + seed.**
- **Seeds do not change** (2026 / 8112 / 5039 / 7221 / 9417) and neither does
  the seed→world mapping — each seed keeps generating the world it generated
  in rev A (see the determinism check in §2.1). Only names, concepts, terrain
  params, palettes, and — rev B — the occupancy of the two middle slots
  change.
- **World 0 keeps the authored island geometry** (the canyon, chasm, cove,
  trails, tunnel routes, portal basin, and the six landmark footprints stay
  exactly where they are); its terrain params now shape its **lattice islands**
  (which do read `WorldTerrainParams`) so the archipelago matches the concept.
- Schema additions to `WorldPalette` (Task 2 extends the interface and updates
  every consumer): **`water.foam`** (per-world foam — closes the world-0-only
  `PALETTE.waterFoam` gap; consumers: `water.tsx` FOAM_COLOR + `lib/props.ts`
  shore-foam tint), **`sky.fogNear`** and **`sky.fogFar`** (consumers: the
  `<fog>` args in `scene.tsx`). Crest triangles derive from foam
  (`mix(foam, #ffffff, 0.35)`) — no new key.

### 2.1 · The cycle order (rev B) — bookended, sequenced for contrast

**Firstlight → Honeylight → Terramar → Vesper → Moonwake**
(dawn → gold → morning → dusk → night).

The owner’s gate note — *“adjust the order 1 and 2 looks very similar”* — was
about adjacency, and it was right: Firstlight (rose dawn) and Terramar (green
morning) are neighbouring hours in the same soft-pastel register — low rounded
terrain, pale milky air, gentle keys — so the first two falls read as one long
extended morning. The fix is sequencing, not re-painting: with dawn locked to
slot 0 (the authored island; the cycle resets to dawn, §13) and night locked to
slot 4 (§13), the gold hour moves up between them. Honeylight takes slot 1,
Terramar takes slot 2; Vesper and Moonwake do not move. The day is now
**bookended, not clock-ordered**: dawn opens every cycle, night closes it, and
the three hours between — gold, morning, dusk — alternate warm and cool so
every consecutive pair contrasts in hue, value, silhouette, and fog depth.

| Adjacent pair | Why it contrasts |
|---|---|
| **Firstlight → Honeylight** | Pale rose-lilac milk into wheat-gold: the day’s gentlest opening key (2.9) hands off to its strongest (3.6); low rounded whalebacks (peak 84) hand off to the roster’s sharpest needles (ridge 1.70); the closest fog (950) opens into the widest haze (1500). |
| **Honeylight → Terramar** | Near-complementary hues: amber grass sea vs layered jade greens; vertical wind needles (plateau 0.28) vs the broadest terraced benches (0.72); wheat haze vs the day’s clearest cool air. |
| **Terramar → Vesper** | The brightest, freshest world into the darkest daylight world: deep fresh blue vs indigo-violet, jade shallows vs ink mirror ponds, the liveliest chop (0.13) vs the flattest water (0.07), clean white key (3.3) vs ember key (2.1). |
| **Vesper → Moonwake** | The closest pair remaining, and it holds by design: rose-gold afterglow vs a silver horizon with no warm band; soft heather humps (peak 108) vs tall moon-capped needles (126); Vesper’s first-star shimmer is Moonwake’s scripted prelude — dusk into night is the intended gentle dim. |
| **Moonwake → Firstlight** (wrap) | The roster’s strongest value swing: the darkest, silverest world wakes into the palest, milkiest one — the cycle resets to dawn (§13.2). |

**What changed vs rev A:** the occupants of slots 1 and 2 only. Every palette
hex, terrain param, veil triple, fog stop, light value, water value, and sky
signature in §2 is byte-identical to rev A — no world was re-tuned, because no
remaining adjacent pair needs it (the weakest, Vesper → Moonwake, is the
designed dusk-into-night dim and was not the pair the owner flagged).

**Determinism check (`worlds.ts`):** the array order is both the cycle order
and the seed binding — `resolveWorld` picks `WORLDS[index % 5]` and each
`WorldDef` carries its own `seed`, so “reordering the roster” can only mean
swapping whole entries, world and seed together. Rev B swaps the two complete
entries: slot 1 = Honeylight (seed 5039 — Sunspire’s seed, as in rev A),
slot 2 = Terramar (seed 8112 — Canopyreach’s seed, as in rev A). The
seed→world mapping (2026→Firstlight, 8112→Terramar, 5039→Honeylight,
7221→Vesper, 9417→Moonwake), the `def.seed + index` re-roll, the authored
island at index 0, and the star-field/planet gate at index 4 are all
untouched. Cycle position *n* is still a pure function of *n* — the sequence is
deterministic, merely re-sequenced.

---

### World 1 · **FIRSTLIGHT** — the rose dawn *(slot 0 · seed 2026 · replaces Windcrag — position unchanged, the authored island)*

- **Concept.** A waking archipelago: the authored canyon island under first
  light, ringed by soft mossy **whaleback isles** adrift in a milk-fog sea.
  Nothing is fully lit yet — pale mauve crags, sage moss meadows, a sea like
  mother-of-pearl.
- **Personality.** “The world before it’s awake.”
- **Terrain shape** (lattice islands; the origin island keeps its authored
  form): `peak 84, plateau 0.62, ridge 0.55, canyon 0.70, summit 0.50,
  snowLine 4500` — low, wide, rounded; shallow valleys; no snow.
- **Sky stops** (zenith→haze): `#5c5478 · #836f96 · #d99a92 · #f2c2a0 · #f3ddc8`
  — deep lilac cap → dusty rose → apricot → warm milk.
- **Fog:** `fogNear 950, fogFar 11000` — the milk sea presses close; the
  horizon is a breath away.
- **Terrain bands:** cliffSlate `#9c93a8`, cliffHigh `#cfc4cf`, cliffDeep
  `#6e6580`, cliffWarm `#b3a099`, trail `#a5766a`, trailEdge `#855f56`,
  riverBed `#7e918a`, wetSand `#cdb59a`, sand `#e3cfaf`, meadow `#8aa06a`,
  meadowLush `#6d8656`, meadowSun `#a8b478`, terrace `#9aa273`, ochreShelf
  `#c4a878`, scree `#b7aeb4`, snow `#f7f2ec` (unused — snowLine 4500).
- **Water:** deep `#5c8a90`, mid `#7aa6a4`, shallow `#b8ccc0`, foam `#f6efe2`;
  swell amplitude **0.10** (glassy dawn).
- **Lights:** hemiSky `#e8c8c0`, hemiGround `#8a7f80`, sun `#ffd9b0` (peach,
  low), bounce `#d9a8a0` — sun intensity **2.9**, hemisphere **0.68**,
  bounce 0.18.
- **Trees:** canopy `#7c9464` (sage), accent `#c9a06a` (dry gold brush).
- **Veil:** `["#f9e9dc", "#f0d5cb", "#c9a8b8"]` — milky rose curtain.
- **Sky signature — Dawn rays:** soft light bands radiating from the sun’s
  azimuth across the upper dome, rotating imperceptibly on the shared wind
  clock (fragment-shader effect on the dome, tint = `lights.sun` `#ffd9b0`).
  Slot 0 had no signature in rev 4.

---

### World 2 · **HONEYLIGHT** — the amber afternoon *(slot 1 · seed 5039 · rev B: up one slot from rev A; the seed keeps Sunspire’s terrain family)*

- **Concept.** An **amber grass sea** broken by wind-carved **honey limestone
  needles** — the warmest and most vertical light of the day. Tall spires,
  long gold shadows, a wheat-toned haze that swallows distance.
- **Personality.** “The long warm exhale.”
- **Terrain shape:** `peak 118, plateau 0.28, ridge 1.70, canyon 1.20,
  summit 1.30, snowLine 4500` — the roster’s sharpest silhouettes; the wind
  needles give the glide its biggest readable shapes.
- **Sky stops:** `#526683 · #74869e · #cfc190 · #e8d29e · #e8d8a4` — deep slate
  blue → wheat → warm cream haze.
- **Fog:** `fogNear 1500, fogFar 13500` — warm, wide, golden.
- **Terrain bands:** cliffSlate `#b8a884`, cliffHigh `#e2d6b4`, cliffDeep
  `#8a7458`, cliffWarm `#cbb083`, trail `#b08a5e`, trailEdge `#8a6a46`,
  riverBed `#a8b090`, wetSand `#d8c294`, sand `#ecd9a8`, meadow `#c2a45c`
  (the amber grass sea), meadowLush `#a3884c`, meadowSun `#dcc272`, terrace
  `#c8ac66`, ochreShelf `#d4a860`, scree `#d2c4a0`, snow `#f6efe0` (unused).
- **Water:** deep `#6aa0a0`, mid `#8abfae`, shallow `#c4dcc0` (sun-warmed
  pale shallows), foam `#f6f2dc`; swell **0.12**.
- **Lights:** hemiSky `#e0d8b8`, hemiGround `#a8885e`, sun `#ffedbe` (honey),
  bounce `#d4b880` — sun **3.6** (the strongest key of the day), hemisphere
  **0.55** (hard light, soft fill).
- **Trees:** canopy `#7c8a4e` (olive groves), accent `#d4a850` (dry gold).
- **Veil:** `["#fdf4d8", "#f0dcac", "#c8a870"]`.
- **Sky signature — Cirrus streaks:** three to four thin warm streaks high on
  the dome (flat pow-edged bands at high elevation, drifting on the wind
  clock; tint = sun `#ffedbe`, ≈ 0.18). Painterly cirrus, replacing rev-4’s
  heat shimmer.

---

### World 3 · **TERRAMAR** — the fresh morning *(slot 2 · seed 8112 · rev B: down one slot from rev A; the seed keeps Canopyreach’s terrain family)*

- **Concept.** Stepped green shelves: **terraced tea-hills and water-mirror
  paddies** descending in long benches into jade shallows. The freshest hour —
  cool clean light, terraces like brushloads of different greens.
- **Personality.** “A slow inhale.”
- **Terrain shape:** `peak 96, plateau 0.72, ridge 0.70, canyon 1.15,
  summit 0.65, snowLine 4500` — the broadest terraces in the roster; plateau
  is the star, ridges stay gentle.
- **Sky stops:** `#3e6d94 · #5f8db6 · #b8d8dc · #e2e8d2 · #dde8d5` — deep fresh
  blue → pale aqua → cream-celadon haze.
- **Fog:** `fogNear 1400, fogFar 13000` — a clear morning, the longest sight
  lines of the day half.
- **Terrain bands:** cliffSlate `#8a9188`, cliffHigh `#c2c8ba`, cliffDeep
  `#5f6c5e`, cliffWarm `#a8a284`, trail `#96825e`, trailEdge `#74644a`,
  riverBed `#7fa392`, wetSand `#cdbf9c`, sand `#e4dab0`, meadow `#6fa066`,
  meadowLush `#4f8452`, meadowSun `#9cc472`, terrace `#82a862`, ochreShelf
  `#b0a86e`, scree `#a8b0a0`, snow `#f0f4ee` (unused).
- **Water:** deep `#3f9e96`, mid `#5cb8a8`, shallow `#a8dcc2`, foam `#eef6e8`;
  swell **0.13** (the brightest, liveliest chop).
- **Lights:** hemiSky `#b8d4dc`, hemiGround `#5a7a5e`, sun `#fff2ce` (clean
  warm white), bounce `#8fd0b0` — sun **3.3**, hemisphere **0.60**.
- **Trees:** canopy `#4f8452` (layered tea-hedge green), accent `#a8c47c`
  (pale new leaf).
- **Veil:** `["#f4f6e8", "#d5ecd8", "#8cc4a8"]`.
- **Sky signature — Mist ribbons:** three thin drifting pale bands hanging
  just above the horizon fog (slow horizontal drift on the wind clock; tint =
  foam `#eef6e8`, opacity ≈ 0.25). Morning fog fingers.

---

### World 4 · **VESPER** — the mirror dusk *(slot 3 · seed 7221 · replaces Frostfjord)*

- **Concept.** A **mirror marsh at dusk**: still ink-violet ponds between
  heather ridges and reed shoals, the horizon still ember-warm, water so calm
  it doubles the sky. The quietest daylight world.
- **Personality.** “The day doubles in still water.”
- **Terrain shape:** `peak 108, plateau 0.50, ridge 1.00, canyon 1.05,
  summit 0.90, snowLine 4500` — wide flat shelves for mirror ponds between
  soft heather humps.
- **Sky stops:** `#3d3a5e · #6e5a80 · #b07892 · #e8a084 · #b8928e` — indigo →
  violet → mauve → rose-gold afterglow → dusty rose haze.
- **Fog:** `fogNear 1100, fogFar 11500` — dusk closes in.
- **Terrain bands:** cliffSlate `#6e6480`, cliffHigh `#a898ac`, cliffDeep
  `#4a4258`, cliffWarm `#8a7484`, trail `#846456`, trailEdge `#64483e`,
  riverBed `#6a7a78`, wetSand `#9a887e`, sand `#b0a090`, meadow `#a4707e`
  (heather), meadowLush `#84566c`, meadowSun `#d0987e` (gilded heath),
  terrace `#8e6a76`, ochreShelf `#b08a6a`, scree `#7a7080`, snow `#e8e4e8`
  (unused).
- **Water:** deep `#4a4460` (ink violet), mid `#6e6484`, shallow `#a892a0`
  (pale mauve shallows), foam `#e4dce4`; swell **0.07** — the flattest water
  in the game; the mirror is the signature surface.
- **Lights:** hemiSky `#8a7898`, hemiGround `#4a4054`, sun `#ff9c74` (ember,
  very low intensity), bounce `#b088a8` — sun **2.1**, hemisphere **0.74**,
  bounce **0.22** (dusk is ambient light with an ember key).
- **Trees:** canopy `#5e6650` (dark reed-green), accent `#c48858` (dry amber
  reed heads).
- **Veil:** `["#f2d8c4", "#c8a4b4", "#5e4a70"]`.
- **Sky signature — First-star shimmer:** sparse, slow-twinkling points
  rising in the eastern upper dome — the prelude to Moonwake’s full night
  (hashed grid points in the fragment shader, tint `#e8e4e8` plus one warm
  ember near the afterglow; density ≈ 8–12 points, twinkle period 6–9 s).
  Replaces rev-4 Frostfjord’s aurora.

---

### World 5 · **MOONWAKE** — the silver night *(slot 4 · seed 9417 · replaces Starfall — slot locked by the owner, §13)*

- **Concept.** A **silver night sea** with sleeping islands: the sun disc
  becomes the moon, pale moonlit caps glow on the highest needles, foam reads
  bioluminescent, and lantern gold is the only warmth. The quietest hour — the
  game’s “lofi 2 a.m.”
- **Personality.** “The world asleep, glowing softly.”
- **Terrain shape:** `peak 126, plateau 0.34, ridge 1.35, canyon 1.10,
  summit 1.15, snowLine 60` — the roster’s second-tallest spires wear **pale
  moon caps** (the snowline band at night = moonlit caps, the night world’s
  altitude readability).
- **Sky stops:** `#1a2038 · #2c3a58 · #54688a · #9aa8bd · #8e9cb2` — deep
  indigo → slate → silver horizon glow → silver haze (moonlit fog is *silver*,
  never black).
- **Fog:** `fogNear 1300, fogFar 12500` — night air holds far enough to keep
  the stars and the moon’s horizon glow readable.
- **Terrain bands:** cliffSlate `#5c6478`, cliffHigh `#98a4b4` (pale moon
  stone), cliffDeep `#3a4054`, cliffWarm `#6a7488`, trail `#6e6272`, trailEdge
  `#504458`, riverBed `#5a7480`, wetSand `#8e94a0`, sand `#b4b8c0` (silver
  sand), meadow `#6a8074` (moonlit sea-green), meadowLush `#4c6458`,
  meadowSun `#9cb0a4` (moonlit clearing), terrace `#5e7268`, ochreShelf
  `#8a8a78`, scree `#707c8c`, snow `#eef2f6` — **the moon caps; luminance
  0.88, so the bloom pass makes them glow.**
- **Water:** deep `#26324e` (ink indigo), mid `#3a4c6a`, shallow `#7e94ac`
  (moon-silver shallows), foam `#d2f2ea` — **bio-foam: luminance 0.83,
  above the bloom threshold, so night foam and crest triangles glow softly**;
  swell **0.09**.
- **Lights:** hemiSky `#5a6884`, hemiGround `#2c3244`, sun `#dcecf2` (**the
  sun disc is the moon** — pale silver disc, halo opacity 0.18), bounce
  `#7ec8c0` (bio-cyan) — sun **1.15**, hemisphere **0.88**, bounce **0.26**
  (moonlight is ambient light; the night is *readable*, not dark).
- **Trees:** canopy `#3e5448` (ink pine-teal), accent `#d8b878` (lantern gold).
- **Veil:** `["#dce8ea", "#8ea4c4", "#2c3454"]`.
- **Sky signature — Star field + ringed planet:** the existing
  `sky-signature.tsx` module keeps its stars + ringed planet (already
  slot-4-gated); the planet’s disc re-tints to Moonwake’s pale moon stone and
  its ring to the bio-cyan bounce. **The moon is the retinted sun disc** —
  no new geometry.

---

## 3. Sky, atmosphere & light rig (pinned values)

**Tone-mapping & exposure — pinned, final:**

| Setting | Value |
|---|---|
| Tone mapping | `THREE.ACESFilmicToneMapping` (unchanged) |
| Exposure | **`toneMappingExposure = 1.05`** (rev 4: 1.04 — one nudge up because the gouache palettes carry more mid-value) |
| DPR clamp | **`dpr={[1.25, 1.75]}`** — the value rev 4’s comment already claimed; the postprocessing pass (§10) is budgeted for it. Resolves the scene.tsx comment/code disagreement. |

**Sky treatment (shared):**

- The 5-stop elevation-banded dome gradient **stays** (its structure is
  PAINTED DAY’s poster sky); each world’s stops above make it read its hour.
  The banded melt — deep cap, fast melt, pale horizon — **is** the direction.
- The sun-halo dome wash stays (it is painterly); per-world sun tints above.
- Sun disc + halo: geometry and the quantized-anchor ride stay; per-world
  disc tint = `mix(lights.sun, white, 0.3)` (existing formula). Moonwake’s
  `lights.sun` is the moon silver; halo opacity drops 0.30 → **0.18** on
  Moonwake only (a tight moon halo, not a sun bloom).
- **SunRig warmth lerps are removed:** rev 4 hard-lerps every world’s sun
  toward `#ffe0ad` and its shadow ground toward `#a88fb8` — that forces one
  golden hour on all worlds and would break dawn/dusk/night. The palette now
  carries the hour directly: `warmSun = lights.sun` straight, `pastelGround =
  hemiGround` straight. (Task 3.)
- **Light rig per world** (values in each world §2; cycle order Firstlight →
  Honeylight → Terramar → Vesper → Moonwake): sun intensity
  2.9 / 3.6 / 3.3 / 2.1 / 1.15; hemisphere 0.68 / 0.55 / 0.60 / 0.74 / 0.88;
  bounce 0.18 / 0.18 / 0.18 / 0.22 / 0.26. The key crests at the honey hour,
  settles through the morning, and dims to the night close — the cycle from
  key-light to ambient-light *is* the day.
- Shadows: the PCF B-spline patch, 2048 map, quantized anchor, and
  `lastShadowSnap` early-return all stay (untouched).
- **Fog:** per-world `fogNear/fogFar` (schema extension, §2). Fog color remains
  `sky.haze`. This is pillar 5 — fog paints the depth of field.

**Budget:** the dome is still one vertex-colored sphere; all five signatures
are fragment-shader effects on existing materials (dome or billboard), riding
the existing `uWindTime` clock. Zero new geometry, zero new draw calls.

---

## 4. Terrain band treatment

- **Threshold ladder unchanged** (riverBed < 2.2 m; wetSand band < 3.6 m; sand
  → meadow 3.1–4.8 m; patch-driven meadowSun/Lush blend; rockT by
  `macroNY` 0.72–0.79 & elevation 95–118 m; snowline frost band). The chord
  grid, heightfield contract, and `faceColor` signature are untouched — only
  the palette underneath and one new rule move.
- **New: three-stop rock strata** (one cheap addition inside `faceColor`,
  ~2 lerps per face, no new inputs — `macroNY` and `h` already exist):
  1. Base: `cliffSlate → cliffHigh` by elevation (existing).
  2. **Steep faces drop into shadow:** lerp toward `cliffDeep` by
     `1 − smoothstep(macroNY, 0.45, 0.62)`, weight 0.35.
  3. **High shallow ledges warm:** lerp toward `cliffWarm` by
     `smoothstep(macroNY, 0.80, 0.92) × smoothstep(h, 40, 90)`, weight 0.22.
  This is the gouache depth: cliffs get a shadow side and a lit shelf without
  any texture or shader.
- **Snowline = hour-appropriate caps:** unused (4500) on the four daylight
  worlds; **60 on Moonwake** for pale moon caps (which bloom, §10).
- **Material:** `createLowPolyMaterial` goes **`roughness: 1.0, metalness: 0`**
  (rev 4: 0.88 / 0.02) — matte paper across everything. `flatShading: true`
  stays (the facet is the brushstroke). The drifting cloud-shade fragment
  shader on chunk terrain stays as-is (it already paints).
- Distance “melt” needs no new shader: per-world fog (§3) + the pale
  `cliffHigh` band do the atmospheric perspective.

---

## 5. Water treatment

- **Depth-band system unchanged** (foam triangles hug `minDepth ≤ 0.42`;
  shallow ≤ 1.5 m; mid ≤ 3.5 m; deep beyond; jittered flat triangles; the
  `RING.aperture` portal cutout; two meshes, no collider).
- **Foam becomes per-world** (`water.foam` key): milk `#f6efe2`, spring
  `#eef6e8`, cream `#f6f2dc`, dusk `#e4dce4`, **bio-foam `#d2f2ea`** (the only
  foam above the bloom threshold — night foam glows).
- **Crest triangles** derive instead of hardcoding: `mix(foam, #ffffff, 0.35)`
  (replaces the `#dff8fb` const).
- **Swell amplitude becomes a per-world uniform** (vertex shader value,
  currently hardcoded 0.11): Firstlight **0.10**, Honeylight **0.12**,
  Terramar **0.13**, Vesper **0.07** (the mirror), Moonwake **0.09**.
  Bump `customProgramCacheKey` to `-v6`.
- Outer skirt: flat `water.deep` (unchanged mechanism), matte.
- Water material roughness **0.64 → 0.58** (still matte, one touch more
  light-responsive so the mirror and the moon path read).

---

## 6. Props, flora & ambient life

- **Tints** (streamed trees/boulders + per-chunk props) come from the world’s
  `trees.canopy/accent` — each world’s flora character: Firstlight
  sage/dry-gold; Honeylight olive/gold; Terramar layered tea-greens/pale-leaf;
  Vesper reed-green/amber; Moonwake ink-pine/lantern-gold. Counts, seeds, and
  placement do not change (Task 6 guardrail).
- **Materials:** all prop categories go `roughness 1.0, metalness 0`. Cloud
  `emissiveIntensity` 0.24 → **0.12** (paper clouds, not glowing ones — bloom
  must not turn every cloud into a lamp).
- **Ambient-life tint mapping** (small tint files, single color truth):
  butterflies = `meadowSun`, fireflies = `trees.accent` (Vesper/Moonwake),
  fish splashes = `water.foam`, land-puff = `sand`, wade ripples =
  `water.shallow`, surf wake = `water.foam`, wind lines = paper `#f2ecdf`,
  sky birds = `mix(cliffHigh, white, 0.3)` per world.
- **Tier-1/2 silhouette trees** re-tint to the same species families (the
  ring-seam continuity is a Task 6 done-check).

---

## 7. Gear re-dress (pilot, canopy, wingsuit)

One wardrobe for the whole day — readable against all five light hours. The
pilot carries the direction’s **marigold accent** so the player is the most
findable object in every world.

**PALETTE.character (world-0 constants, `lib/palette.ts`):**

| Part | Hex | Note |
|---|---|---|
| hood | `#cf8c45` | marigold hood — the accent |
| tunic | `#46506a` | slate |
| canvas | `#efe3cc` | paper-canvas |
| featherTeal | `#7fa8a8` | feather, dawn-teal |
| featherRust | `#cf8c45` | feather, marigold |
| sparWood | `#7a5236` | |
| rope | `#ded2b8` | |
| brass | `#c8a45c` | |
| goggleLens | `#9ad4d8` | morning glass |
| pants | `#2c3040` | |
| boots | `#232630` | |
| skin | `#e8b08e` | |
| wind | `#f2ecdf` | wind-line paper white |
| boardDeck | `#a67c4e` | surfboard: honey deck |

- **Canopy (arc-cell paraglider):** geometry and the spring lag stay; the sail
  re-dresses as **paper-canvas `#efe3cc`** cells with a **marigold `#cf8c45`**
  trim band on the outer cells and slate `#74869e` cell seams; suspension
  lines `#ded2b8`. A light sail against deep domes and pale horizons alike.
- **Wingsuit:** membrane upper = slate-indigo `#4a5470`; **leading edge =
  marigold `#cf8c45`** (the dive’s signature line); underside = paper
  `#efe3cc`; leg web = slate. Dark upper / light lower reads in every hour.
- **Pilot:** marigold hood + paper scarf, slate tunic — silhouette-first, matte.
- Poses, animation state machine, and flight math untouched (Task 7: zero
  changes in `airborne.tsx`).

---

## 8. Landmarks, sky islands, tunnels, portal & veil

- **Landmarks (Task 8):** all existing landmark *geometry and placement stay*
  (deterministic); re-dress per world family: stone = `cliffSlate/cliffHigh`,
  roofs & trim = `trees.accent`, pennants & cloth = `lights.bounce`, timber =
  `trailEdge`, plaster = `sand`, ember/lantern glow = `trees.accent`,
  outcrops = `cliffDeep/cliffWarm`. Firstlight’s six authored landmarks
  (bastion, bridge, falls, outpost, cove, mill) re-dress as pale dawn stone
  with dry-gold trim; the per-world builders re-map to the new world
  personalities (Honeylight needles, Terramar terraces, Vesper marsh,
  Moonwake lanterns). Bespoke new landmarks are out of scope (README
  next-steps own them).
- **Sky islands & tunnels (Task 8b):** the ~36-entry hardcoded `const C` block,
  the per-world ternary hexes, and the tunnel hexes all move to palette truth:
  decks = `cliffSlate/cliffHigh` stone + `meadow` tops; lanterns & spore glow =
  `trees.accent`; tunnel stone = `cliffSlate → cliffDeep` strata; tunnel trail
  = `trail/trailEdge`. Geometry, layout, seeds unchanged; enclosed-space
  readability is the done-check (lantern = accent keeps caves readable).
- **Portal Cloud-Ring (Task 9):** the ring is the **marigold accent in every
  world** — runes and light-ribbon = `#f0bc66` with **`emissiveIntensity 1.2`**
  (the one thing besides sun/moon/night-foam that clears the bloom threshold —
  the portal visibly glows in all five hours); brass studs `#c8a45c`; arc
  stone = `cliffSlate` family. The hardcoded pool hexes `#234663/#41cad2` move
  to palette truth: pool deep = `water.deep`, pool glow = `water.shallow` (per
  world). The ribbon reads as the “cassette label” you dive through.
- **Jump veil (Task 9):** cloud banks and haze shader tint from each world’s
  `veil` triple (§2). Timing constants `0.48/0.78/1.72/0.55` untouched. The
  curtain is the hour hand, in cycle order: rose → wheat → green-cream →
  mauve → silver.

---

## 9. HUD restyle

**Information architecture is locked** (rev 3): world name · phase ·
`{altitude} m · {speed} m/s`, amber below 50 m, controls only in `Esc`, zero
commands on the playfield, `w-32` keycap chips, no boxes or scrims on the
cluster. Styling only:

**`--df-*` tokens (`globals.css`):**

| Token | Rev 4 | **Painted Day** | Role |
|---|---|---|---|
| `--df-night-sky` | `#0b1524` | **`#16121f`** | page bg + pause scrim (vinyl plum-charcoal) |
| `--df-ink` | `#0e1c30` | **`#201a2e`** | keycaps, deep panels |
| `--df-panel` | `#13233b` | **`#2a2240`** | pause dialog |
| `--df-line` | `#24405f` | **`#453a60`** | borders |
| `--df-cloud` | `#eaf2fa` | **`#f2ecdf`** | cluster text — **paper white** |
| `--df-muted` | `#8fa5bd` | **`#a294bd`** | menu action text |
| `--df-sky` | `#6db3f2` | **`#9db4d8`** | focus/hover — moon periwinkle (distinct from the amber) |
| `--df-glow` | `#ffd98a` | **`#ffd08a`** | low-altitude amber (marigold family) |

**Cluster classes (`hud.tsx`):**

- Lines 1–2 keep `text-xs font-medium uppercase` but go
  `tracking-widest` → **`tracking-[0.2em]`** (the lofi label look).
- Line 3 keeps `text-sm font-medium tabular-nums`; separator ` · ` at
  `text-cloud/55`.
- World-name line: `text-cloud/85` → **`text-cloud/90`**.
- `HUD_SHADOW` re-tints to the new ink and widens the halo:
  `[text-shadow:0_1px_3px_rgba(22,18,31,0.7),0_0_14px_rgba(22,18,31,0.5)]`.
- **Amber < 50 m gets a glow class** (new `globals.css` utility, applied to the
  altitude span alongside `text-glow`):
  `.df-glow-low { text-shadow: 0 0 10px rgba(255,176,96,0.55),
  0 1px 3px rgba(22,18,31,0.75); }` — warm halo + dark rim, so the number
  survives pale sand backdrops (see the honest ratio rows below).
- Pause menu: same structure/roles in the new tokens; `Resume` hover/focus
  `text-sky` now periwinkle. The loading line (`game-mount.tsx`) re-skins in
  the same tokens.

### Contrast table — cluster text (paper `#f2ecdf`) vs each world

Ratios are WCAG 2.x relative-luminance, raw (no shadow). The cluster floats
top-left against the **upper dome** at the default chase view; the ink contact
shadow (above) adds legibility on every row. Rows in cycle order (§2.1).

| World | vs zenith | vs high | vs mid | vs sea-deep | vs sand |
|---|---|---|---|---|---|
| Firstlight | **5.96 ✓** | 3.81 ✓ | 1.98 (halo-backed) | 3.25 ✓ | 1.29 (halo) |
| Honeylight | **4.97 ✓** | 3.16 ✓ | 1.53 (halo-backed) | 2.50 (halo) | 1.18 (halo) |
| Terramar | **4.67 ✓** | 3.02 ✓ | 1.28 (halo-backed) | 2.73 (halo) | 1.19 (halo) |
| Vesper | **9.08 ✓** | 5.19 ✓ | 3.00 ✓ | 7.80 ✓ | 2.16 (halo) |
| Moonwake | **13.64 ✓** | 9.63 ✓ | 4.79 ✓ | 10.82 ✓ | 1.69 (halo) |

- ✓ = ≥ 3:1 raw. Zenith — the cluster’s home band at the default view —
  passes 4.5:1 on all five worlds **before** the shadow.
- The deepened `high` stops (pillar 4) are what buy the day-world rows;
  `mid`/`sea-shallow`/`sand` rows occur only when the camera is pitched hard
  down, and the ink halo carries them (the same convention the shipped rev-3
  table cites as “raw + shadow”).

### Contrast table — amber `< 50 m` cue (`#ffd08a` + `.df-glow-low`) vs near-ground backdrops

| World | vs sea-deep | vs sea-shallow | vs sand | vs meadow |
|---|---|---|---|---|
| Firstlight | 2.67 (halo ✓) | 1.18 | 1.06 | 2.00 |
| Honeylight | 2.05 (halo) | 1.02 | 1.03 | 1.67 |
| Terramar | 2.24 (halo ✓) | 1.07 | 1.02 | 2.12 |
| Vesper | 6.40 ✓ | 2.01 | 1.77 | 2.82 ✓ |
| Moonwake | 8.88 ✓ | 2.18 | 1.39 | 2.96 ✓ |

- This matches the shipped convention’s honesty: rev 4’s `#ffd98a` over
  turquoise `#199ab0` was ≈ 2.2:1 raw, and its table justified the cue by
  hue-distance + contact shadow. PAINTED DAY’s amber beats it on **every**
  sea-deep row, adds a warm halo + dark rim (`.df-glow-low`), and the cue
  appears at `text-sm tabular-nums` size for under a second of flight.
- The weakest rows (amber over pale sand / sea-shallow near the shore) are
  mitigated by the dark rim under the amber; the owner reviewed this row at
  the design gate and **kept the pure text + halo** (§13, decision 1) — no
  ink-rim variant.

---

## 10. Postprocessing — the varnish (Task 11)

One new dependency (`@react-three/postprocessing`, the one allowed). The
composer is a sibling of the scene (small `postprocessing.tsx`), three effects:

| Effect | Settings | What it does |
|---|---|---|
| **Bloom** | `mipmapBlur`, `intensity 0.55`, `luminanceThreshold 0.80`, `luminanceSmoothing 0.25`, `radius 0.72` | Only luminance ≥ 0.80 blooms: sun discs (0.86–0.89), the moon (0.82), Moonwake bio-foam (0.83) and moon caps (0.88), portal ribbon (emissive-driven), white cumulus cores. Day haze (0.69–0.75) stays under the threshold — no sky washout. |
| **Vignette** | `offset 0.32`, `darkness 0.28` | A gentle darkened frame — the record-sleeve edge. Never touches the HUD (DOM overlay). |
| **Noise** | `opacity 0.03`, `blendFunction BLEND`, `premultiply false` | Paper grain — the last 3% that makes matte paint read as a medium, not a shader. |

Order: Bloom → Vignette → Noise. `EffectComposer multisampling 4` on the high
tier (restores AA the composer otherwise disables).

**Fallback ladder (hand-forceable, one-way):**

1. **high** — all three effects, `multisampling 4`. Default.
2. **low** — Bloom off, `multisampling 0`, Vignette + Noise stay (both are
   ~free fragment passes). Entered when a rolling 120-frame average frame
   time exceeds **17.5 ms** for two consecutive windows.
3. **off** — no composer at all. Reserved for `?dfx=off`.
4. Force via query param **`?dfx=high|low|off`** (and a named constant
   fallback) so the degradation path is repeatable on any machine;
   degradation is one-way per session (no re-probe thrash mid-flight).
5. The palettes are authored to read at **zero** effects — the varnish is
   enhancement, not load-bearing. The veil plunge must still read as a plunge
   (done-check: the curtain peaks stay ≤ ~85% screen luminance; the rose and
   silver veils are pale, so Bloom is the only risk — 0.55 intensity keeps it
   a cloud burst, not a white-out).

**dpr interaction:** with postprocessing on, `dpr={[1.25, 1.75]}` (§3) leaves
fill-rate headroom for the half-res bloom chain.

---

## 11. Unchanged areas (explicit)

- **Flight** — `airborne.tsx` (`FLIGHT/FLARE/FLOAT/DIVE/WING_BANK/CANOPY_*`):
  untouched. Zero gameplay regression; Task 7’s done-check is an empty diff.
- **Camera rig** — orbit, free-look, dip/roll/buffet, pointer capture:
  untouched.
- **Streaming & determinism** — chunk tiers, `BUILD_BUDGET_MS = 6`, chord-grid
  surface registry (col-major j→x, i→z), island lattice, seeds and the
  seed→world mapping, per-cycle re-rolls: untouched. (Rev B’s slot swap
  re-sequences the roster by owner decision, §2.1 — the seed→world mapping
  and the `def.seed + index` re-roll mechanism are not touched.)
- **Landing & ground movement** — analytic landing, Rapier heightfields,
  walk/surf/jump state machine: untouched.
- **HUD information architecture** — world name · phase · `alt · speed`,
  amber < 50 m (`LOW_ALTITUDE = 50`), controls only in `Esc`, no boxes/scrim
  on the cluster, focus management, `aria-live` phase line, name cross-fade on
  the veil: untouched. Only tokens/tracking/shadow restyle (§9).
- **World jump mechanics** — veil timing `0.48/0.78/1.72/0.55`, commit/reveal
  beats, heading & speed carry, portal position & aperture `(0, 3.4, 48)`,
  RING cutout in water: untouched (only tints change, §8).
- **World 0 authored island shape** — canyon, chasm, cove, trails, tunnels,
  portal basin, landmark footprints, the 3 km sky-world stack and sky-island
  deck layout: untouched (re-dressed only).
- **Ambient-life systems** — birds, butterflies, fireflies, fish, wind lines:
  systems untouched; tints re-map (§6).
- **No new gameplay, no coins, no audio, no textures, no external assets.**

---

## 12. Implementation mapping (plan tasks → values)

| Plan task | What to lift from this doc |
|---|---|
| **Task 2 — palettes & re-theme** (`src/lib/worlds.ts`, `src/lib/palette.ts`) | All of §2, in cycle order (Firstlight, Honeylight, Terramar, Vesper, Moonwake — rev B swaps the Honeylight/Terramar entries whole, seed and all, §2.1): names, terrain params, and every hex; schema += `water.foam`, `sky.fogNear`, `sky.fogFar`; seed→world mapping unchanged. `palette.ts`: §7 gear constants, §8 portal constants (ribbon `#f0bc66`, brass `#c8a45c`), `createLowPolyMaterial` → `roughness 1.0, metalness 0` (§4); `waterFoam` moves to world palettes (consumers: `water.tsx`, `lib/props.ts` shore foam). |
| **Task 3 — sky, sun & light rig** (`scene.tsx`, `sky-signature.tsx`) | §3: exposure 1.05, `dpr={[1.25, 1.75]}`, per-world fog args, per-world sun/hemi/bounce intensities, remove the `#ffe0ad`/`#a88fb8` lerps, Moonwake halo opacity 0.18; dome signatures travel with their world (cycle order, §2.1): Firstlight dawn rays (tint `lights.sun`), Honeylight cirrus streaks (tint `lights.sun`), Terramar mist ribbons (tint `water.foam`), Vesper first-star shimmer (tint `terrain.snow` + ember `lights.sun`), Moonwake = existing star field + planet (still index-4-gated; ring → `lights.bounce`, disc → `terrain.snow`) — i.e. the rev-A slot-1/slot-2 signature assignments swap with the worlds. Bump `customProgramCacheKey` (`dome-signature-*-v2`). |
| **Task 4 — terrain** (`terrain.tsx faceColor`, `chunks.tsx`) | §4: palette-driven bands (no threshold changes), the three-stop rock strata rule (two new lerps), snowline 60 only on Moonwake; chunk material = matte. Bump cloud-shade key only if GLSL changes (the rule is faceColor-only ⇒ likely no bump). |
| **Task 5 — water** (`water.tsx`) | §5: per-world foam, crest = `mix(foam, white, 0.35)`, swell uniform per world (0.10/0.12/0.13/0.07/0.09, cycle order), roughness 0.58; keep 2 meshes, RING cutout; bump key to `-v6`. |
| **Task 6 — props & ambient life** (`props.tsx`, `lib/chunks.ts` materials, tint files) | §6: tree/rock/flora tints from `trees.*`, matte materials, cloud emissive 0.12, the ambient-life tint mapping table, tier-1/2 silhouette species continuity. 11 `<instancedMesh>` unchanged; bump `windcrag-flora-sway-v3` → `-v4` only if sway GLSL is touched. |
| **Task 7 — gear** (`pilot.tsx`, `canopy.tsx`, `wingsuit.tsx`) | §7: character constants + canopy cell/trim scheme + wingsuit faces. Zero `airborne.tsx` changes; bump `skyfarer-lowpoly-v2-*` → `-v3-*`. |
| **Task 8 — landmarks** (`pois.tsx`) | §8 first bullet: the re-dress rule (stone/roofs/pennants/timber/plaster/ember mapping); geometry, placement, colliders unchanged; bump POI keys `-v4` → `-v5` if flags/falls GLSL is touched. |
| **Task 8b — sky islands & tunnels** | §8 second bullet: move every hardcoded hex to palette truth; `grep "#..."` on both files returns nothing when done. |
| **Task 9 — portal & veil** (`portal.tsx`, `world-jump.tsx`) | §8 third/fourth bullets: portal marigold ribbon (emissive 1.2), pool = `water.deep/shallow` per world; veil tints from the triples; timing constants untouched. |
| **Task 10 — HUD** (`globals.css`, `hud.tsx`, `game-mount.tsx`) | §9: token table, tracking, shadow, `.df-glow-low` utility, loading line. IA and `LOW_ALTITUDE = 50` untouched. |
| **Task 11 — postprocessing** (`postprocessing.tsx`, `scene.tsx`, `package.json`) | §10: the three effects + settings, composer order, multisampling, the fallback ladder + `?dfx=` forcing, veil white-out check. |
| **Tasks 12–14** | 12 (WebGL2 fallback): styled in the new tokens. 13 (dpr): `[1.25, 1.75]` per §3. 14 (README): art-direction paragraph points here; roster names listed in the §2.1 cycle order, and “Painted Day” copy replaces rev-4 copy. |

---

## 13. Design-gate decisions (resolved — rev B)

The owner reviewed rev A at the design gate. All three open questions are
closed, and one change request was applied:

1. **Amber over pale sand — RESOLVED: keep.** The `< 50 m` cue stays pure
   text + `.df-glow-low` halo; no ink-rim variant (§9 stands as written).
2. **Night-world order — RESOLVED: night last.** Moonwake keeps slot 4 — the
   arc ends on the quietest world and the cycle resets to dawn (Firstlight,
   slot 0).
3. **Starfall’s ringed planet — RESOLVED: keep.** The planet stays as
   Moonwake’s night-sky signature (disc → pale moon stone, ring → bio-cyan,
   §2 World 5).
4. **Change request — “adjust the order 1 and 2 looks very similar” —
   APPLIED (§2.1).** Firstlight (rose dawn) and Terramar (green morning) are
   adjacent hours of the same soft-pastel register, so the first two falls
   blurred together. Honeylight and Terramar swap slots; the cycle is now
   dawn → gold → morning → dusk → night. Order only — no palette, concept,
   terrain, gear, or HUD change, and the seed→world mapping is untouched.

No open questions remain in rev B; the design is ready for implementation
pending the owner’s re-approval of the re-sequenced mockup.
