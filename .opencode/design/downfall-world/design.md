# Downfall — World & Aerial States Visual Design: **Windcrag** · rev 2

**Slug:** `downfall-world`
**Status:** rev 2.1 — enriched character & world detail pass grounded in `.opencode/design/downfall-visuals/01-world.png`–`05-freefall.png` (synthesized from `games/downfall/visuals/`) and the **three aerial states** (`regular falling`, `gliding`, `falling with jumpsuit`).
**Replaces:** rev 1 ("Larkfell"), which misread the reference set into murky orange haze (`#d8a271`), smooth 37 m cosine hills, Christmas-tree cones, and a single sport-paraglider pose.
**Visual source of truth:** `mockup.html` in this directory + `.opencode/design/downfall-visuals/01..05.png` (world, character turnaround, gliding, jumpsuit, freefall).
**Companion HUD spec:** `.opencode/design/downfall-hud/design.md` (rev 3).

---

## 0. Technical & Aesthetic Constraints

- **Web-native procedural low-poly:** Zero `.glb` models, zero image textures, zero postprocessing, zero shadow maps, zero external asset dependencies. Every form is built from flat-faceted `BufferGeometry` + `MeshToonMaterial` / `MeshLambertMaterial` (`flatShading: true` or `.toNonIndexed()`) and `MeshBasicMaterial` for sky dome and wind streaks.
- **Crisp flat facets (`toNonIndexed()`):** Unlike rev 1's smooth-shaded indexed terrain, terrain, cliffs, sky-islands, boulders, and canopy foliage use **non-indexed per-face normals** so every polygon reads as a distinct sunlit or lavender-shaded facet (`low-poly-2.png`, `low-poly-3.png`).
- **HUD zero-commands rule stands:** During gameplay, the screen shows only the top-left 3-line floating-text instrument cluster (`world name` / `state` / `altitude · speed`). Zero POI nameplates, zero floating world text, zero on-screen key hints. Controls live exclusively in the `Esc` pause menu.
- **No fail state:** Touching down in *any* airborne state (`falling`, `gliding`, or `jumpsuit`) within the 2 m landing clearance triggers a clean analytic landing transition to `grounded` (with a visual flare kick). Falling is travel, never punishment.
- **Original synthesis, zero IP copying:** Takes silhouette craft, atmospheric perspective, faceted cliff architecture, wooden-spar sail craft, and webbed wingsuit geometry language from `visuals/` — never Nintendo emblems, TotK runes/masks, or 1:1 copied layouts (§9 audit trail).

---

## 1. World Identity — **Windcrag**

**Name:** `Windcrag` (`store.worldName = "Windcrag"`; HUD renders `WINDCRAG`).

Windcrag is a vertical diorama built around **sheer drop, canyon carving, and sunlit turquoise water**:

1. **Above (`y = 166–344 m`) — Floating Sky-Island Sanctuaries (`01-world.png`, `05-freefall.png`):** Jagged inverted-pyramid stone monoliths capped with vibrant green turf, weathered stone archways, high rope sky-bridges, rustic wooden-and-canvas windmills, fluttering windsocks, cantilevered timber launch planks, and a sky-waterfall spilling into mist. You spawn at `[0, 342, -10]` stepping straight off the **Sky-Arch Sanctum** plank into immediate **Regular Falling**.
2. **Mid-altitude (`y = 38–156 m`) — Twin Sheer Faceted Canyon Ridges, Waterfalls & Fortifications (`01-world.png`, `03-gliding.png`, `04-jumpsuit.png`):** Steep angular slate-lavender cliffs and sunlit olive-green terraces flank a central chasm, carved by a **cascading multi-tier waterfall** and winding terracotta switchback trails with rope railings. Spanning the chasm at `y = 94 m` is **The Chasm Rope Bridge** — sagging timber planks hung with colorful cloth flags, high enough to dive *under* in the Jumpsuit or glide *over* under canopy. Perched on the West cliff shelf (`y = 80 m`) stands the **Cliffside Bastion** — three faceted octagonal stone towers with steep peach-terracotta conical roofs, cobalt pennants, an arched stone viaduct bridge, wooden cargo cranes, and glowing wall torches — balanced on the East plateau by the **Hillside Trader Outpost** with its red-and-cream striped awning.
3. **Below (`y = 0–38 m`) — Turquoise River Chasm & Sailor's Tinker Cove (`01-world.png`):** A luminous turquoise river winds past a riverside waterwheel mill, low stone fly-through arch, and flat-topped umbrella trees into a bustling sandy harbor: a multi-story shipwreck-and-timber tavern roofed in red-and-cream striped sails, a tall X-braced timber beacon tower with a blazing fire brazier, twin plank piers with a moored striped-sail skiff, barrels, and crates.

---

## 2. Palette — Single Diffable Source of Truth (`src/lib/palette.ts`)

All hexes are sRGB; convert through `new THREE.Color(hex)` whenever writing linear `BufferAttribute` vertex colors.

### 2.1 Sky, Atmosphere & Water (`zelda-glider.png`, `wingsuite.png`, `the-lightbringer.png`, `low-poly.png`)

| Key | Hex | Role |
|---|---|---|
| `skyZenith` | `#1b5ca8` | Dome ≥ +52° — deep clear azure; top-left HUD raw contrast **5.9:1** |
| `skyHigh` | `#3582d0` | Dome +28° — crisp mid-morning cerulean |
| `skyMid` | `#66b3ea` | Dome +12° — airy sky blue |
| `skyLow` | `#9cd7f5` | Dome +3° — bright cyan horizon band |
| `haze` | `#c4e7f8` | Fog (`near 380, far 2100`) + dome ≤ 0° — cool atmospheric perspective (`zelda-glider.png`, `low-poly-3.png`) |
| `waterDeep` | `#199ab0` | Open turquoise sea & deep canyon channel (`y = 2.4 m`) |
| `waterShallow` | `#56cfd6` | Riverbank & cove shallows (`terrainHeight > 0.8 m`) |

### 2.2 Slope + Elevation Faceted Terrain (`low-poly-2.png`, `low-poly-3.png`, `the-lightbringer.png`)

Unlike rev 1's height-only bands, Windcrag colors each **flat triangle** by **both face slope (`normal.y`) and elevation** — flat tops read lush green while vertical drops immediately beneath them read crisp stone:

| Key | Rule | Hex | Visual Read |
|---|---|---|---|
| `cliffSlate` | `normal.y < 0.66 && 4.5 ≤ h < 112` | `#8e8ca6` | Sheer faceted canyon & sky-island cliff walls (`low-poly-2.png`) |
| `cliffHigh` | `normal.y < 0.66 && h ≥ 112` | `#b6b4c7` | High pale-grey alpine rock faces (`low-poly-3.png`) |
| `trail` | Within `3.2 m` of cliff trail spline (`normal.y ≥ 0.62`) | `#b86443` | Winding reddish-terracotta footpath (`low-poly-3.png`) |
| `sand` | `h < 4.5` | `#ead5a7` | Warm cove beach & canyon sandbars (`low-poly.png`) |
| `meadow` | `4.5 ≤ h < 42` | `#72b650` | Vibrant diorama grass (`the-lightbringer.png`, `zelda-glider.png`) |
| `terrace` | `42 ≤ h < 88` | `#a4b856` | Sunlit olive-lime mid-bench plateau |
| `ochreShelf` | `88 ≤ h < 134` | `#cab06a` | Warm golden-tan highland bench (`low-poly-2.png`) |
| `snow` | `h ≥ 134 && normal.y ≥ 0.66` | `#f4f6fb` | Crisp sunlit summit snowcap (`low-poly-3.png`) |

### 2.3 Two-Tone Golden Sunlight & Cool Lavender Shadow (`low-poly-2.png`, `low-poly-3.png`)

| Light | Color(s) | Intensity | Position / Notes |
|---|---|---|---|
| Hemisphere fill | Sky `#a4c8f8` · Ground `#7d769b` | `0.95` | Tints shaded cliff facets cool blue-lavender instead of dead grey |
| Golden sun | `#fff1cf` | `1.65` | `[-160, 125, 70]` — rakes across the N–S canyon so East-facing walls glow warm cream-gold and West-facing facets sit in crisp lavender shadow |
| Cove rim bounce | `#6fd4dc` | `0.28` | `[80, 30, 180]` — subtle turquoise water bounce on underside of glider, jumpsuit, and bridge planks |

**HUD `--df-glow` (`#ffd98a`) separation:** The sky and fog are cool cerulean/cyan (`#1b5ca8`–`#c4e7f8`), completely opposite in hue to `#ffd98a` warm butter-amber; when altitude drops `< 50 m`, the amber HUD readout pops unmistakably against both sky and turquoise water.

### 2.4 Character ("The Skyfarer") & Aerial Gear Colorway

| Role | Key | Hex | Source Inspiration |
|---|---|---|---|
| Pointed hood & wind-scarf | `hood` | `#c84b39` | `the-lightbringer.png` red-rust hood |
| Adventurer tunic | `tunic` | `#267388` | `the-lightbringer.png` / `zelda-glider.png` teal-cerulean tunic |
| Tunic trim & glider/wingsuit main canvas | `canvas` | `#f2e5cb` | `low-poly.png` / `wingsuite.png` warm sailcloth |
| Glider & jumpsuit teal feather accent | `featherTeal` | `#1f6670` | `wingsuite.png` trailing-edge pattern |
| Glider & jumpsuit rust chevron accent | `featherRust` | `#c84b39` | `low-poly.png` striped sail / `wingsuite.png` trim |
| Carved wooden spars, pack & grips | `sparWood` | `#7d4e2d` | `zelda-glider.png` wooden glider frame |
| Rope lashings & suspension cords | `rope` | `#e4d7be` | `low-poly-3.png` / `low-poly.png` hemp rope |
| Brass goggles & wing stabilizer fins | `brass` | `#d19b3e` | `wingsuite.png` bronze-gold stabilizers |
| Goggle lenses | `goggleLens` | `#6ce5ee` | `wingsuite.png` luminous cyan-glass lenses |
| Trousers | `pants` | `#5d412f` | Earth leather |
| Cuffed boots & gloves | `boots` | `#39251b` | Dark espresso leather |
| Skin | `skin` | `#efb98c` | Warm peach |
| Wind-streak VFX needles | `wind` | `#eef9ff` | `zelda-glider.png` / `wingsuite.png` airflow streaks |

### 2.5 Landmark & Prop Colorway

| Role | Key | Hex |
|---|---|---|
| Bastion & ruin stone | `bastionStone` | `#aba7c2` |
| Bastion conical roofs | `terracottaRoof` | `#df7953` |
| Bastion pennants | `pennantBlue` | `#2b6cb8` |
| Bridge, dock & tavern timber | `timber` | `#9a5f39` |
| Lattice tower frame (`the-lightbringer.png`) | `latticeOrange` | `#cf7136` |
| Tavern plaster | `plaster` | `#ecdec6` |
| Brazier / window warm flame | `ember` | `#ff8e3c` |
| Clump tree emerald (`zelda-glider.png`) | `treeEmerald` | `#56a344` |
| Clump tree golden-ochre (`low-poly-2.png`) | `treeOchre` | `#d5a74c` |
| Umbrella canopy top (`zelda-glider.png`) | `umbrellaGreen` | `#468e45` |
| Tree trunks | `trunk` | `#694933` |
| Sky cloud | `cloudWhite` | `#f7fbff` |

---

## 3. The Three Aerial States + Grounded (`pilot.tsx`, `glider-rig.tsx`, `wingsuit.tsx`, `wind-lines.tsx`)

### 3.1 State Machine & Input Flow

```
              [Spawn at (0, 342, -10) / Walk or Jump off Ledge]
                                     │
                                     ▼
                         ┌───────────────────────┐
          ┌──── tap F ──▶│    REGULAR FALLING    │◀── release Shift ───┐
          │              │      ("Freefall")     │                     │
          │              └───────────────────────┘                     │
          │                   │             │                          │
        tap F              tap F        hold Shift                     │
          │                   ▼             ▼                          │
   ┌──────────────┐          │      ┌──────────────────┐               │
   │   GLIDING    │◀─────────┘      │    JUMPSUIT      │───────────────┘
   │ ("Gliding")  │─── hold Shift ─▶│  ("Jumpsuit")    │─── tap F ──▶ GLIDING
   └──────────────┘                 └──────────────────┘
          │                                  │
          └────── Analytic Landing (< 2 m) ──┴── (also from REGULAR FALLING)
                                     │
                                     ▼
                         ┌───────────────────────┐
                         │       GROUNDED        │
                         │     ("Grounded")      │
                         └───────────────────────┘
```

- **Store phase union (`store.ts`):** `export type GamePhase = "falling" | "gliding" | "jumpsuit" | "grounded";` (initial: `"falling"` at `[0, 342, -10]`, `heading: 0`).
- **Momentum blending:** Switching between `falling`, `gliding`, and `jumpsuit` preserves live world position `pos`, `heading`, and smoothly eases `forwardSpeed` and `velY` (`1 - exp(-5 * dt)`) — opening the Glider from a Jumpsuit dive gives a satisfying upward/forward flare before settling into the `-3.5 m/s` sink!
- **Grounded → Air:** Jumping + pressing `F` opens `gliding`; jumping + holding `Shift` (when `heightAboveGround > 3.5 m`) engages `jumpsuit`; walking/jumping off a cliff or sky-island where `currPos.y - ground > 6 m && verticalSpeed < -6` automatically enters `falling`!

### 3.2 Flight & Camera Envelope per State

| Parameter | 1 · Regular Falling (`falling`) | 2 · Gliding (`gliding`) | 3 · Falling with Jumpsuit (`jumpsuit`) | Grounded (`grounded`) |
|---|---|---|---|---|
| **HUD State Chip** | `FREEFALL` | `GLIDING` | `JUMPSUIT` | `GROUNDED` |
| **Forward Speed** | `10 m/s` (light drift) | `8 m/s` (floaty cruise) | `36 m/s` (fast canyon dive) | `0–4.5 m/s` walk · `8 m/s` run |
| **Terminal Sink (`velY`)** | `-22 m/s` | `-3.5 m/s` | `-13 m/s` | Rapier gravity |
| **Turn Rate** | `1.30 rad/s` | `0.90 rad/s` | `1.45 rad/s` | `ecctrl` camera-relative |
| **Max Bank Roll** | `±0.18 rad` (`±10°`) | `±0.32 rad` (`±18°`) | `±0.72 rad` (`±41°` aggressive carve) | upright |
| **Body Root Pitch** | `+0.28 rad` (`+16°` chest-forward) | `+0.10 rad` (`+6°` slight forward lean) | `+1.34 rad` (`+77°` prone belly-down) | `0 rad` |
| **Camera Offset** | `(0, 5.2, -6.0)` (high steep look-down) | `(0, 2.7, -7.2)` (shallow horizon + world) | `(0, 2.1, -6.4)` (tight low chase) | `(0, 3.0, -7.0)` |
| **Camera Look Target** | `pos + (0, -1.8, 1.5)` | `pos + (0, 0.4, 2.8)` | `pos + (0, -0.6, 4.0)` | `pos + (0, 0.5, 1.8)` |
| **Camera FOV** | `58°` | `55°` | `64°` (lerped speed sense) | `55°` |

### 3.3 The Skyfarer Character Model (`1.25 m` tall, faces `+z`, `pilot.tsx`, `02-character.png`)

Built from crisp low-poly primitives (`flatShading` / low radial segments; static accessories merge per material into torso/pack/limb meshes so draw calls stay minimal):

| Part | Geometry | Local Transform | Color Key |
|---|---|---|---|
| **Tunic Torso + Embroidered Hem** | `CylinderGeometry(0.12, 0.175, 0.36, 6)` + cream hem band + brass geometric trim + cross-chest leather harness straps | `(0, 0.19, 0)` | `tunic` `#267388` + `canvas` `#f2e5cb` + `brass` `#d19b3e` + `pants` `#5d412f` |
| **Utility Belt & Altimeter** | Waist ring `Cylinder(0.155, 0.16, 0.045, 6)` + glowing cyan-centered brass compass buckle `(0, 0.04, 0.16)` + hip coin pouch + brass carabiner clip | `(0, 0.04, 0)` | `boots` `#39251b` + `brass` `#d19b3e` + `goggleLens` `#6ce5ee` |
| **Head** | `IcosahedronGeometry(0.13, 1)` + sculpted brown hair tuft under brow | `(0, 0.47, 0)` | `skin` `#efb98c` + `sparWood` `#7d4e2d` |
| **Peaked Hood & Cowl** | `ConeGeometry(0.16, 0.25, 6)` tilted `-0.35 rad` X + thick neck cowl ring | `(0, 0.53, -0.03)` | `hood` `#c84b39` |
| **Scarf Tail** (hinged group) | 2× articulated `BoxGeometry(0.095, 0.025, 0.24)` with cream/rust striped tips | Pivot `(0, 0.38, -0.11)` | `hood` `#c84b39` + `canvas` `#f2e5cb` |
| **Brass Aviator Goggles** | Leather brow strap + 2× `CylinderGeometry(0.044, 0.044, 0.042, 6)` brass frames + beveled cyan glass lenses | Perched on hood brow `(0, 0.52, 0.02)`, `rotX -0.35` | `brass` `#d19b3e` + `goggleLens` `#6ce5ee` |
| **Rigger's Flight Pack** | Framed leather/wood pack `Box(0.23, 0.29, 0.13)` + top rolled cream bedroll `Cylinder(0.055, 0.055, 0.27, 8)` + side coiled hemp rope torus + 2 stowed wooden spar tubes | `(0, 0.21, -0.155)` | `sparWood` `#7d4e2d` + `canvas` `#f2e5cb` + `rope` `#e4d7be` |
| **Pack Wind-Vane & Mini-Lantern** | Diagonal wooden staff topped with spinning 4-blade brass wind-vane pinwheel `(0.11, 0.44, -0.19)` + swinging warm-ember lantern `(0, 0.03, -0.18)` | Child pivots on pack | `brass` `#d19b3e` + `ember` `#ff8e3c` |
| **Arms & Wing-Clasp Gauntlets L/R** | Pivot `(±0.17, 0.34, 0)` → sleeve `Box(0.085, 0.24, 0.085)` + leather gauntlet bracer with brass wing-emblem clasp + glove `Dodecahedron(0.048, 0)` | Hand at `(0, -0.37, 0)` rel pivot | `tunic` + `boots` + `brass` |
| **Legs, Shin Puttees & Boots L/R** | Pivot `(±0.085, -0.02, 0)` → knee-patched trouser `Box(0.105, 0.26, 0.105)` + cream cloth shin wraps `Cylinder(0.052, 0.046, 0.16, 6)` + buckled hiking boot `Box(0.12, 0.115, 0.165)` | Sole at `y ≈ -0.59` | `pants` + `canvas` + `boots` + `brass` |

### 3.4 Visual Spec of Each Aerial State

#### State 1 — Regular Falling (`mode="falling"`, `05-freefall.png`)
- **Silhouette goal:** Unmistakably *unassisted skyfall* — compact X/arch silhouette against the canyon below, dynamic cloth & rigger-pack motion.
- **Limb pose & flutter (`6.5 Hz` air-buffet):**
  - Arms spread wide and angled slightly up: `armL/R.rotation.z = ∓0.95 ± sin(t * 6.5) * 0.08`, `rotation.x = -0.55 + cos(t * 5.8) * 0.10`.
  - Legs bent asymmetrically like stepping on air: `legL.rotation.x = -0.48 + sin(t * 6.0) * 0.12`, `legR.rotation.x = -0.18 - sin(t * 6.0) * 0.12`, `legL/R.rotation.z = ∓0.18`.
  - Scarf tail & dangling pack lantern pitch upward (`+1.25 rad` + `sin(t * 11) * 0.22` whip) streaming *above* the falling pilot while the brass wind-vane spins rapidly!
  - Rigger's flight pack shows the stowed wooden spars, coiled rope, and white bedroll intact on the back.
- **Airflow VFX:** **8 vertical wind-streak needles** (`CylinderGeometry(0.008, 0.002, 1.8, 4)`, `#eef9ff`, opacity `0.5`) cycling upward (`+y` at `28 m/s` local, radius `0.9–2.2 m` around pilot).

#### State 2 — Gliding (`mode="gliding"`, `03-gliding.png`)
- **Silhouette goal:** Broad, warm **wooden-spar & stitched-canvas wing** with trailing striped cloth ribbons overhead; relaxed vertical hang silhouette below.
- **Crafted Wooden-Spar Glider (`glider-rig.tsx`, replaces sport cell-wing):**
  - **Span:** `3.8 m` (`halfSpan = 1.9 m`), mounted at `(0, 1.42, 0.22)` above pilot in a spring-lagged `canopySway` child group (`k = 42, d = 8`, lags & overshoots body bank by ~10%).
  - **Wooden Frame:** Swept leading-edge timber spars (`2× CylinderGeometry(0.032, 0.022, 1.98, 6)` swept back `14°`, slight gull dihedral `+5°` inner / `-8°` outer) meeting at a carved bronze-bound nose boss `(0, 0.04, 0.42)`, plus a `1.15 m` central wooden keel beam (`#7d4e2d`) and rope lashings (`#e4d7be`).
  - **Wooden Trapeze Crossbar:** Twin angled down-cords dropping to a continuous `0.44 m` horizontal wooden control crossbar at `(0, 0.56, 0.12)` in glider-root space — gripped with both hands by the Skyfarer's wing-clasp gauntlets.
  - **Stitched Multi-Panel Canvas Sail (flat-faceted `BufferGeometry`):** 8 spanwise panels with scalloped trailing edge (`chord 1.05 m` center → `0.52 m` tip):
    - Center 4 panels: warm cream sailcloth `#f2e5cb` with gold-embroidered seam trim `#d19b3e` and a rust-crimson `#c84b39` leading-edge border strip
    - Flanking 2 panels: rust-terracotta `#c84b39` chevron band
    - Outer 2 tip panels: deep sea-teal `#1f6670`
  - **Trailing Wingtip Streamers:** Two `1.35 m` articulated 4-segment red-and-cream striped cloth ribbons (`width 0.09 m`, `#c84b39` & `#f2e5cb`) attached at `(±1.82, -0.12, -0.22)`, undulating smoothly (`sin(t * 5.2 - seg * 0.9) * 0.14`).
- **Pilot Hang Pose:** Arms raised overhead gripping the wooden crossbar (`armL/R.rotation.x = -2.62, z = ∓0.08`), shin-wrapped knees softly bent & dangling (`legL.rotation.x = 0.28`, `legR.rotation.x = 0.42`), gentle pendulum sway (`sin(t * 0.9) * 0.035`), scarf streaming horizontally back (`-z`), warm pack lantern swaying gently beneath the pack.
- **Airflow VFX:** **2 subtle wingtip slipstream threads** (`length 2.2 m`, opacity `0.32`) trailing along `-z` from the outer spars.

#### State 3 — Falling with Jumpsuit (`mode="jumpsuit"`, `04-jumpsuit.png`)
- **Silhouette goal:** Razor-clean **flying-squirrel / kite-hawk delta silhouette** — horizontal belly-down dive, taut feathered wing-membranes clipped to the brass wrist gauntlets, intense forward speed lines.
- **Pilot Skydiving Pose:**
  - Body pitches prone (`+1.34 rad` X on dive group so chest faces the dive slope, rigger backpack + coiled rope + glowing lantern face the trailing camera!).
  - **Arms swept out in delta-wing stance** (hands empty, brass-winged gauntlets anchoring the leading edges): `armL/R.rotation.z = ∓1.12 rad` (`~64°` from torso), swept slightly back (`rotation.x = 0.22 rad`), banking input asymmetrically flexes inner/outer wing (`±turn * 0.14 rad`).
  - **Legs spread in V-tail:** `legL/R.rotation.z = ∓0.32 rad`, knees slightly flexed (`rotation.x = 0.18 + turn * ±0.12`).
- **Jumpsuit Wing-Membranes & Hardware (`wingsuit.tsx`):**
  - **Left & Right Underarm Wings:** Flat-faceted custom triangle fans spanning **Gauntlet Clasp `(±0.51, 0.26, -0.06)` → Shoulder `(±0.17, 0.34, 0)` → Waist Harness `(±0.14, -0.04, -0.02)`**:
    - Leading edge: brass-reinforced spar strip `#d19b3e`
    - Main membrane: taut warm sailcloth `#f2e5cb`
    - Mid chevron band: sea-teal `#1f6670`
    - Serrated feather-scale trailing edge: alternating rust-crimson `#c84b39`, sea-teal `#1f6670`, and cream `#f2e5cb` triangular points (`04-jumpsuit.png`)
  - **Tail Web Membrane:** Feathered triangular web stretched between left shin-wrap, crotch `(0, -0.06, 0)`, and right shin-wrap (`#1f6670` with `#c84b39` & `#f2e5cb` serrated trailing feathers).
  - **Pack Wind-Vane & Lantern:** Wind-vane pinwheel spins at top speed (`24 rad/s`) while the striped scarf and warm `#ff8e3c` lantern trail tightly back along `-z`.
- **Airflow VFX:** **12 elongated speed streaks** (`length 3.2 m`, `#ffffff`, opacity `0.62`, cycling backward along `-z` at `48 m/s` local) + FOV smoothly opens to `64°`.

---

## 4. World Architecture, Topography & Landmarks

### 4.1 World Dimensions & Terrain Recipe (`src/lib/terrain.ts`)

- **`WORLD`:** `size: 640`, `segments: 160` (`4 m` cell size; `51,200` flat-shaded triangles in 1 draw call), `spawnPos: [0, 342, -10]`.
- **Topography formula (`terrainHeight(x, z)`):**
  1. **S-Curved Central Canyon (`z ∈ [-260, +220]`):** Canyon spine `cx(z) = 24 * Math.sin(z * 0.009)`. Channel carve factor `canyon = 1 - Math.exp(-((x - cx)² / (50 * 50)))` carves the centerline down to `y ≈ 0.4–1.8 m` (flooded by `water.tsx` at `y = 2.4 m` → **continuous 55–80 m wide turquoise river**!).
  2. **Twin Sheer Canyon Walls & Stepped Terraces:** West ridge centered near `x = -118` (summit `~142 m`) and East ridge centered near `x = +122` (summit `~156 m`), shaped with a **terrace-quantize blend** (`h = lerp(raw, Math.round(raw / 38) * 38, 0.32)`) so cliffs step cleanly at `~38 m`, `~78 m`, and `~116 m` with `> 65°` faceted stone drop-offs between flat grassy shelves (`low-poly-2.png`, `low-poly-3.png`).
  3. **South Harbor Cove (`z > 155`) & Island Falloff (`r > 245`):** Canyon widens into a sheltered crescent beach & turquoise lagoon (`(x - 35)² + (z - 205)²`), while outer edges (`r > 265 m`) taper cleanly beneath sea level (`y = 0`) so the entire 640 m landmass sits as a dramatic vertical island in open turquoise sea.
- **Collider synchronization:** Use `<RigidBody type="fixed" colliders="trimesh">` on the terrain geometry (or verified column-major `HeightfieldCollider` matching `terrainHeight(x, z)` directly — `trimesh` on 51k static triangles initializes in `< 15 ms` in Rapier WASM and matches the non-symmetric canyon S-curve and flat facets 1:1 with zero axis-swap hazard).

### 4.2 Floating Sky-Islands (`src/components/game/sky-islands.tsx`)

4 authored low-poly floating islands (`zelda-glider.png`, `wingsuite.png`, `the-lightbringer.png`), mounted **inside `<Physics>`** with fixed `CuboidCollider`s on their flat top decks (plus analytic `surfaceHeight(x, z, playerY)` check so landing works seamlessly on sky-islands too!):

| Island | Deck Center `(x, y, z)` | Deck Size | Visual Composition |
|---|---|---|---|
| **1 · Sky-Arch Sanctum** *(Spawn)* | `(0, 344, -26)` | `18 × 18 m` | Flat emerald turf deck + `22 m` deep faceted inverted-cone slate crag underside + ancient pale-stone archway (`8.5 m` tall) + glowing brass brazier + `13 m` cantilevered timber launch plank extending to `(0, 344, -12)` with twin rust-and-gold wind-banners |
| **2 · West Cloud Spire & Skyfall** | `(-54, 266, 42)` | `14 × 14 m` | Tiered stone-and-grass monolith + ochre clump tree + rustic timber-and-canvas windmill + narrow sky-waterfall spilling off its East lip into mist + wooden jump-ramp |
| **3 · Bridge Overlook Isle** | `(50, 212, 108)` | `15 × 15 m` | Ruined stone plinth + high rope sky-bridge linking a satellite crag + glowing brass brazier + launch plank aimed down the river canyon |
| **4 · Cove Leap Crag** | `(-28, 166, 174)` | `12 × 12 m` | Compact floating crag with fluttering cloth windsock overlooking Sailor's Tinker Cove |

### 4.3 Six Authored Landmarks (`src/components/game/pois.tsx`, `01-world.png`)

1. **The Chasm Suspension Bridge** — `z = 88 m`, deck `y = 94 m` (`~92 m` above canyon river!), spanning `x = -56` to `x = +56` (`112 m` span):
   - Catenary sag `y(u) = 94 - 4.6 * (1 - u²)` (`u ∈ [-1, 1]`).
   - 28 chunky timber planks (`3.6 × 0.22 × 2.2 m`, `#9a5f39`), twin thick cream-hemp suspension cables (`r = 0.11 m`, `#e4d7be`) draped from `11 m` timber A-frame cliff pylons at `(±56, 94, 88)` with vertical rope hangers and colorful fluttering signal pennants (`#c84b39`, `#2b6cb8`, `#d19b3e`).
   - Connects on both ends to winding cliffside terracotta switchback trails lined with timber posts & rope railings.
   - **Playable vertical gate:** Fly *over* the cables under canopy (`y > 106 m`) or thread *underneath* the `89.4 m` belly of the bridge at `36 m/s` in the Jumpsuit!
2. **Cliffside Bastion Fortress, Viaduct & Cargo Crane** — West canyon shelf `(-86, 80, 128)`:
   - Three flat-faceted 8-sided lavender-stone towers (`#aba7c2`, heights `13 m`, `15.5 m` & `19 m`) with crenellated battlements, steep conical peach-terracotta roofs (`#df7953`), cobalt pennants (`#2b6cb8`), and warm `#ff8e3c` wall-sconce torches.
   - Linked to a forward guard tower by an **arched stone viaduct gate bridge** fitted with an overhanging **timber cargo crane & rope pulley rig** jutting out over the canyon drop.
3. **Cascading Multi-Tier Canyon Waterfall** — West cliff wall `(-62, 2.4..96, 62)`:
   - Faceted cyan-and-white water ribbons (`#56cfd6` + `#eef9ff`) stepping down two rocky cliff ledges into a frothy low-poly foam ring (`Icosahedron` clusters) in the canyon river — readable from `340 m` spawn altitude as a vertical landmark line.
4. **East Cliff Trader Outpost** — East canyon plateau `(88, 68, 114)`:
   - Cozy timber-and-plaster hillside merchant lodge shaded by a bold **red-and-cream striped cloth awning** (`#c84b39` / `#f2e5cb`), cargo barrels, and a lantern post beside the winding East cliff rope-fenced trail.
5. **Sailor's Tinker Cove, Striped-Sail Tavern & Blazing Beacon Tower** — Cove shore `(46, 3.2, 205)`:
   - **Ship-Mast Tavern:** Multi-story timber-and-plaster harbor lodge (`#ecdec6` walls, `#9a5f39` beams, `#ff8e3c` lit windows) roofed with a draped **red-and-cream striped ship sail** and rope rigging.
   - **Wooden Lattice Beacon Lighthouse:** `17 m` tall X-braced orange-timber tower (`#cf7136`) beside the dock crowned with a blazing `#ff8e3c` fire brazier visible across the island.
   - **Harbor Piers & Moored Skiff:** Two chunky plank piers (`#9a5f39`) extending `18 m` into the shallow turquoise bay (`#56cfd6`), dressed with wooden barrels, crates, and a moored low-poly wooden sailboat with a matching red-and-cream striped sail.
6. **Canyon Stone Arch & Riverside Waterwheel** — Low canyon floor `(cx(148), 2.4, 148)`:
   - A faceted lavender-stone arch bridge (`y = 14 m` crown) spanning the turquoise river beside a turning timber waterwheel — a tight low-altitude Jumpsuit/Glider fly-under gate just upstream of the harbor!

### 4.4 Instanced Low-Poly Scatter (`src/components/game/props.tsx`, Seed `2026`, `≤ 530` total)

- **Clump Canopy Trees (`240` instances, `low-poly-2.png`):** Angled 5-sided trunk (`#694933`) + 3 asymmetric flat-faceted `IcosahedronGeometry(1, 0)` foliage clumps. Placed on flat shelves (`normal.y > 0.78`, `8 ≤ h < 110`): lower meadows tint emerald (`#56a344`), mid/upper terraces tint golden-ochre (`#d5a74c`).
- **Umbrella / Mushroom Valley Trees (`65` instances, `zelda-glider.png`):** Thick tapered trunk + wide flat-faceted 8-sided disc canopy (`#468e45`, `4.5–8.5 m` tall) along the moist canyon floor & riverbanks (`4.5 ≤ h < 28`, `|x - cx(z)| < 68`).
- **Angular Faceted Boulders & Crag Spires (`185` instances, `low-poly.png`, `low-poly-3.png`):** Non-uniformly stretched `IcosahedronGeometry(1, 0)` shards in `#9e9bb4` cliff-slate and `#d2be99` sandstone along cliff bases, ridges, and shore.
- **Drifting Faceted Sky Clouds (`14` instances, `zelda-glider.png`):** Crisp `#f7fbff` low-poly multi-lobe clouds at `y = 195–315 m` (outside a `75 m` spawn-column clearance), drifting gently at `0.45 m/s`.

---

## 5. Camera-Frame Storyboards (What the Player Sees)

1. **Frame 01 · Spawn in Regular Falling (`342 m`, off Sky-Arch Sanctum):**
   - You drop off the cantilevered wooden launch plank in **Freefall** — arms/legs spread, crimson scarf whipping upward, crisp white wind streaks rushing past. Directly below, the deep turquoise river splits twin `150 m` lavender-slate canyon cliffs; dead ahead at `94 m` hangs the Chasm Rope Bridge, with the Bastion's peach tower roofs on the left cliff shelf and Sailor's Cove gleaming turquoise in the distance. Top-left HUD reads `WINDCRAG / FREEFALL / 338 m · 19 m/s` against deep `#1b5ca8`–`#3582d0` azure sky.
2. **Frame 02 · Gliding Over the Canyon (`185 m`, `F` pressed):**
   - The swept wooden-spar & stitched cream/rust/teal canvas wing snaps open overhead with twin rust streamers fluttering from the wingtips; the Skyfarer hangs relaxed from the twin wooden grips as the camera lifts toward the bright cerulean-to-cyan horizon, framing floating stepping-stone sky-islands and the Cliffside Bastion towers.
3. **Frame 03 · Falling with Jumpsuit Through the Chasm (`102 m`, `Shift` held):**
   - The Skyfarer pitches belly-down, goggles snapped over eyes, cream-teal-rust feathered wing-membranes taut from wrists to hips, FOV widening to `64°` with dense speed streaks as you carve at `36 m/s` right underneath the sagging planks of the Chasm Rope Bridge toward the river arch below!
4. **Frame 04 · Grounded at Sailor's Tinker Cove (`4 m`):**
   - Landed on the warm sand pier beside the wonky striped-sail tavern and `17 m` orange lattice watchtower; turquoise water glints against faceted stone cliffs towering overhead — ready to climb, explore, or redeploy.

---

## 6. Reference Audit Trail (`games/downfall/visuals/`)

| Reference File | Extracted Into Windcrag | Deliberately Refused |
|---|---|---|
| `zelda-glider.png` | Bright cerulean-to-cyan sky & cool blue distance haze; wooden-frame + patterned fabric glider with trailing wingtip streamers & wind lines; relaxed two-handed bent-knee hang pose; floating sky islands; valley umbrella/mushroom canopy trees | Link's tunic/quiver/Sheikah-eye shield; Nintendo tribal motif; painterly brush textures |
| `wingsuite.png` | Prone belly-down skydiving pose; wrist-to-waist webbed fabric wings with teal & rust geometric feather trailing edge; brass/cyan flight goggles & shoulder stabilizer fins; dense white speed streaks; high sky-island drop context | TotK mechanical owl mask & glowing Zonai tattoos/runes; exact Nintendo costume cut |
| `low-poly-3.png` | Crisp non-indexed flat-faceted mountain & cliff geometry; deep vertical chasm; catenary wooden suspension rope bridge + winding terracotta cliff trail with rope posts; warm golden sun vs cool blue-slate shadow facets | Monochromatic grey-only world (combined with turquoise water & lush terrace greens from sibling refs) |
| `low-poly-2.png` | Tiered sheer cliff shelves over a winding turquoise canyon river; lavender-grey faceted stone; octagonal stone bastion towers with steep conical peach-terracotta roofs & flags; clumped emerald & golden-ochre low-poly trees | Isometric fixed camera; enclosed castle courtyard layout |
| `the-lightbringer.png` | Chunky vertical stone-cliff islands over turquoise water; red-hooded teal-tunic adventurer silhouette; tall orange wooden lattice lookout tower; rope-hung wooden docks & platforms | Isometric top-down camera; heart/gem HUD icons; crab enemies/combat |
| `low-poly.png` | Vibrant cyan-turquoise coastal cove energy; chunky slightly-wonky hand-built timber architecture; ship mast with bold red-and-cream striped canvas sail; plank piers, barrels & angular shore boulders | Hand-painted diffuse brush textures; pirate cannons |

---

## 7. Accessibility, Readability & Performance Budget

- **HUD Contrast:** Top-left sky sits in `#1b5ca8`–`#3582d0` (**4.3:1 to 5.9:1** raw contrast with `cloud` `#eaf2fa`, **> 8:1** effective with the night-sky contact shadow); worst-case horizon haze `#c4e7f8` retains the proven rev-2 shadow halo.
- **Value + Silhouette Separation:** All three aerial states have radically distinct **silhouettes** (compact X-spreadeagle vs wide overhead curved spar-wing vs prone delta triangle) in addition to motion cues — state is readable in peripheral vision without reading text, and colorblind-safe by shape + luminance.
- **Draw-Call Guard:** 1 terrain mesh + 1 water mesh + 1 sky dome + 4instanced prop meshes + merged static landmark/sky-island meshes + Skyfarer/gear (`≈ 32–38` draw calls total, `0` shadow maps, `0` postprocessing passes) — 60 fps in a standard laptop browser tab.
