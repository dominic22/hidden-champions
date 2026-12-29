# 🔍 Detective Shiro

> A cozy 2.5D mystery adventure about a pint-sized detective in a Japanese small
> town that one morning simply isn't on the ground anymore.
> Inspired by the *spirit* of Detective Conan — a sharp-eyed kid solving what
> grown-ups can't — but an entirely original character, town, and story.

## Vision

One Monday morning, the small town of **Soramachi** wakes up in the clouds.
Waterfalls spill off its edges, the trains stop coming, and the only road out
ends in blue sky. And yet the grown-ups shrug and carry on: the bakery opens
at seven, the clock tower chimes, homework is still due.

Almost nobody asks the obvious question. One kid does.

**Shiro**, age ten, runs a one-member detective agency out of his treehouse.
His newest — and biggest — case: *why is our town in the sky?*

Detective Shiro is a playful, hand-painted mystery game that runs on curiosity,
a weekly schedule, and a notebook full of doodles — not on fear or gloom.
The full design lives in [`docs/game-concept.md`](docs/game-concept.md).

## The Case

- **The town:** Soramachi (空町) — "Sky Town". It always had the name. On
  Monday morning, it grew into it.
- **The week:** the story spans one in-game week, **Monday to Sunday**, ending
  at the Star Festival on Sunday night.
- **The calm:** life upstairs feels oddly normal. Shops open, neighbors chat,
  cats nap. The surreal parts are treated matter-of-factly — which is exactly
  what Shiro finds suspicious.

## Gameplay

### A week with office hours 🕐
- In-game time runs **Monday to Sunday**, each day with a ticking clock
- Time passes gently as you explore; benches, naps, and "wait for it…" spots
  let you skip ahead when a clue only shows up later
- The weekly rhythm matters: market mornings, bath-house evenings, and a
  shrine bell that only rings on Sundays

### Puzzles that keep a schedule
- The town hides dozens of small mysteries and riddles — **some only appear
  at certain times of day** (or on certain days)
- Clues are *noticed*, not hunted: no quest arrows, no glowing trails —
  observation and the notebook are the core tools
- Solving small cases chips away at the big one: *why is the town up here?*

### The Notebook 📓
- Shiro's notebook is the single UI centerpiece: **active cases, notes on
  quests and characters**, clues, and pins on the town map
- Handwritten and doodled — a kid's notebook, not a database
- Looking things up is part of the gameplay: names, schedules, sketches

### 2D that feels 3D 🗺️
- A hand-painted **2.5D town** (see
  [`visuals/01-gameplay.png`](visuals/01-gameplay.png) and
  [`visuals/13-zoom-levels.png`](visuals/13-zoom-levels.png)): tilted view,
  tiered hillside town, bridges, waterfalls off the island's edge, clouds below
- Built like a classic top-down tileset game — painted ground tiles, tiers
  with painted cliff faces and stairs, **Y-sorted painted props** and
  4-direction characters — just with hand-painted HD art instead of pixels
  (the structure of bubbabba's *Wilderness & Forest* pack, our look)
- **Zoom out** from street level all the way to the whole floating island —
  to see where you are on the map, plan routes, and find your bearings
  among the clouds

## Art Style

The look is defined by the concept set in [`visuals/`](visuals/). The
original composition draft is [`visuals/drafts/sky-city.png`](visuals/drafts/sky-city.png);
[`visuals/03-key-art.png`](visuals/03-key-art.png) is the Japanese rebuild.

- Hand-painted 2.5D perspective, soft brush texture, clean dark outlines
- A tiered town climbing a hillside — shopping street below, residential
  lanes above, clock tower and shrine at the top, small floating fragments
  drifting nearby
- Waterfalls pour off the island's edge into a sea of clouds; birds included
- Warm, saturated golden-hour palette; warm woods, indigo roof tiles,
  matcha greens, and paper lanterns
- One clock tower everywhere: dark timber, stone base, indigo kawara roof,
  cream face with Arabic numerals, hands near ten past ten
- Shiro stays readable at every zoom: white bucket cap, oversized beige
  trench, red sneakers, brass magnifying glass
- Shop signs and boards use pictures and crests; the notebook map is the
  floating island, with waterfalls off the rim

| File | What it locks |
|------|----------------|
| `01-gameplay.png` | Street-level play camera |
| `02-hero.png` | Shiro |
| `03-key-art.png` | Floating Soramachi |
| `04-cast.png` | Aoi and the townsfolk |
| `05-notebook.png` | The one UI |
| `06`–`12` | Sky Edge, Old Town, shrine, night, festival, plaza, school |
| `13-zoom-levels.png` | Street → district → island |
| `14-noon-cat.png` | A case in the world: Judge at noon |

Placeable cuts and sheets live in [`sprites/`](sprites/README.md).

## Tone & UI

- **Playful, not informative.** The game never lectures: UI is minimal,
  diegetic, and hand-drawn; cases are titled the way a ten-year-old would
  title them ("The Case of the Noon Cat")
- Curiosity is rewarded with jokes, gossip, and tiny stories about the
  townsfolk — not stat screens
- No fail states, no timers breathing down the player's neck. The week has a
  schedule; the player doesn't.

## Audio

- Warm, small-band jazz and music-box themes — one leitmotif per weekday,
  rearranged by time of day
- Diegetic town sounds: shutters rolling up, cicadas, the clock tower's
  chime, waterfall roar at the Sky Edge, wind in the clouds

## Roadmap

| Stage | Scope |
|-------|-------|
| 🧩 Vertical slice | One district (Shopping Street + Plaza), Mon–Tue, first three cases, notebook v1, zoom camera |
| ☁️ Chapter 1 | Full town, full week, all districts, the Star Festival finale |
| ⭐ 1.0 | Post-game free-play week, side cases, collectibles for 100% |

---

## Map scaffold

The 2.5D town map PNG for Godot is
[`maps/soramachi-map-scaffold.png`](maps/soramachi-map-scaffold.png).

**How it is used:** the walkable town is *assembled*, not one fused picture —
painted ground tiles, tier faces with stairs, and the modular prop sheets in
[`sprites/`](sprites/README.md), Y-sorted under a `Camera2D` with street →
district → island zoom (Godot 4, `TileMapLayer` + Y-sort). The fused scaffold
stays as the island-level zoom layer and the master the tiles are traced from.
Details in [`docs/game-concept.md` §10](docs/game-concept.md).

## Tech Stack & Verification

**Godot 4.8 + GDScript** (decided in `docs/game-concept.md` §15):

- Desktop dev first; the `gl_compatibility` renderer keeps the browser export path open
- A Web export preset is configured (`export_presets.cfg`, output `builds/web/`) — the export templates download and first build are a later step
- The painted town is assembled, not fused: Y-sorted prop sprites from `sprites/`, code-drawn ground (`_draw()` + a `Palette` of key-art colors) until painted tiles exist, the fused `maps/` painting as the island zoom layer
- `visuals/` (key art) and `sprites/source/` (magenta masters) are `.gdignore`d — never imported, never staged
- Headless verification: `godot --headless --path games/detective-shiro --import`, scene smoke runs, and `SceneTree` test scripts in `tests/` — e.g. `godot --headless --path games/detective-shiro --fixed-fps 60 -s res://tests/test_scaffold.gd`
- Formatting: `gdformat` (gdtoolkit 4.x), the black/isort analogue for GDScript

*Deep dive: story, cast, districts, the time system, and case design live in
[`docs/game-concept.md`](docs/game-concept.md).*
