class_name Palette
## Detective Shiro's key-art palette (design/map/design.md §3). Every
## constant cites the source image it was sampled from — the wonderland
## palette.gd convention. ▲ marks a design-cycle starting value, tunable at
## the island/night passes; the TINT_* constants are the six slot-tint
## targets task 6's time_tint.gd lerps toward (the contract, not the
## applier).

## visuals/01-gameplay.png (¾ cobble lane, mid stone) — lane base + cobbles.
const PAVING := Color("#A89B8D", 1.0)
## visuals/01-gameplay.png (sunlit cobble tops) — lit stones, lane edge.
const PAVING_LIGHT := Color("#C4B5A5", 1.0)
## visuals/01-gameplay.png (cobble shadow / gaps) — gaps, painted edges, AO
## ellipses, back-lot dirt.
const PAVING_SHADE := Color("#7A6E63", 1.0)
## visuals/13-zoom-levels.png (plaza flagstone) — plaza base + flags.
const PLAZA_STONE := Color("#BDB29E", 1.0)
## visuals/01-gameplay.png (matcha verge) — grass shoulders base.
const GRASS := Color("#6DA35B", 1.0)
## visuals/13-zoom-levels.png (grass mass) — grass wash blobs, rim lip.
const GRASS_DEEP := Color("#4A7A3E", 1.0)
## maps/soramachi-map-scaffold.png (rim cliff face) — rim cliff lip.
const CLIFF := Color("#6E6357", 1.0)
## maps/soramachi-map-scaffold.png (cliff shadow streaks) — cliff streaks.
const CLIFF_SHADE := Color("#5A5147", 1.0)
## visuals/01-gameplay.png (shopfront joinery) — bakery shutter (task 6),
## doorstep accents.
const WOOD := Color("#7A5233", 1.0)
## visuals/01-gameplay.png (shopfront plaster) — plaza step accents.
const PLASTER := Color("#D4C5B2", 1.0)
## visuals/01-gameplay.png (kawara roofs) — roof silhouettes.
const ROOF_INDIGO := Color("#2B2F34", 1.0)
## maps/soramachi-map-scaffold.png (falls/pond) — cloud underside lerp
## anchor; future pond.
const WATER := Color("#4CA8C2", 1.0)
## maps/soramachi-map-scaffold.png (cloud tops) — cloud-sea lit lobes, haze
## far color.
const CLOUD_CREAM_LIGHT := Color("#F1E8DD", 1.0)
## maps/soramachi-map-scaffold.png (cloud shade) — cloud-sea shaded
## undersides, haze near color.
const CLOUD_CREAM_SHADE := Color("#D6CFC3", 1.0)
## ▲ starting value — visuals/13-zoom-levels.png (cloud-sea shadow lobes);
## retune at the island pass.
const CLOUD_BLUE := Color("#AEC7D6", 1.0)
## ▲ starting value — visuals/13-zoom-levels.png (depth haze band).
const HAZE_CREAM := Color("#EAE0D2", 1.0)
## visuals/09-night.png (warm lantern glow) — task 6 shutter glow + night
## accents; lantern dots.
const LANTERN_GLOW := Color("#E8C84A", 1.0)

## The six slot tints (§3/§8) in GameClock slot order: 0 Dawn (5:00–7:00),
## 1 Morning, 2 Noon, 3 Afternoon, 4 Evening, 5 Night (20:00–5:00, wraps
## midnight). Task 6 exponential-lerps toward these on slot_changed.
## ▲ starting value — visuals/13-zoom-levels.png (dawn row).
const TINT_DAWN := Color("#F6B08A", 0.25)
## Clear-slot whisper (derived from key-art morning warmth).
const TINT_MORNING := Color("#FFF4DC", 0.06)
## Fully clear.
const TINT_NOON := Color("#FFFFFF", 0.0)
## ▲ starting value — gentle high-sun gold (derived).
const TINT_AFTERNOON := Color("#FFE2AE", 0.10)
## visuals/13-zoom-levels.png (evening amber row).
const TINT_EVENING := Color("#ED9C4A", 0.26)
## visuals/09-night.png — pinned by the plan.
const TINT_NIGHT := Color("#1E2440", 0.45)

## The notebook-UI palette (design/ui/design.md §2 — the verified
## visuals/05-notebook.png language; these supersede the plan-Context
## provisional notebook hexes, user-approved at the task-8 design gate).
## Derived tones (PAGE_SHADE, LABEL_BLUE, PLAID_STRIPE, the dim wash) are
## computed in code (Doodle helpers), not constants.
## visuals/05-notebook.png — warm cream page paper: notebook leaves,
## dialogue strip, name plate, sticky notes.
const PARCHMENT := Color("#FDFBF7", 1.0)
## visuals/05-notebook.png — charcoal ink: all text, wobbly borders,
## checkbox outlines.
const INK := Color("#3D3D3D", 1.0)
## visuals/05-notebook.png — muted tomato red: solved checks, title
## underlines, case pins, the advance chevron.
const RED_ACCENT := Color("#E74C3C", 1.0)
## visuals/05-notebook.png — town-map water + accents: map water strokes,
## underlines (map text uses the derived LABEL_BLUE for contrast).
const SKY_BLUE := Color("#5DADE2", 1.0)
## visuals/05-notebook.png — doodle pencil: timestamps, hints, paw prints,
## landmark doodles, "???" placeholders.
const SEPIA := Color("#8B4513", 1.0)
## visuals/05-notebook.png — star stickers + brass pins: solved stars, the
## fragment badge, the live player pin, page pins.
const GOLD_STAR := Color("#FFD700", 1.0)
## visuals/05-notebook.png — pale-yellow washi: dialogue left tape, sticky
## notes, Shiro's plate tape.
const TAPE_YELLOW := Color("#FFF9C4", 1.0)
## visuals/05-notebook.png — pastel-blue washi (the plaid tape): the clock
## doodle's tape, the dialogue right tape, default speaker tape.
const TAPE_BLUE := Color("#BBDEFB", 1.0)
## visuals/05-notebook.png — rose washi: the prompt's pin tape, Aoi's plate
## tape, the map's sticky note.
const TAPE_ROSE := Color("#F8BBD0", 1.0)
