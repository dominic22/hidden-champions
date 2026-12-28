# 🌸 Wonderland

> A chill lofi 2D puzzle-platformer, set in a hand-painted world of wonders.
> Inspired by the *art style* of Super Mario Bros. Wonder — but an entirely original game. No Mario, no clone, just the vibe.

## Vision

Wander through a cozy, painterly world. No clocks anywhere — wander at your own pace. Hearts
are few and lanterns are kind: a mistake costs a moment, never the run. Just you, a warm lofi
soundtrack, and clever puzzles scattered along the way.
Every puzzle is a little moment of "aha", every wonder you find changes how you see the path ahead.

## Gameplay

### Platforming
- Classic run-and-jump movement with a focus on *feel*: smooth acceleration, generous coyote time, forgiving landings — plus a duck and a momentum slide for squeezing under tight spots
- Bouncy mushrooms? No — our own thing: swaying vines, drifting petals, springy flowers that bounce you across gaps
- Exploration over execution: the world rewards looking around, not perfect reflexes

### Puzzles
- Environmental puzzles block the relaxed path forward: heavy doors, unlit torches, frozen paths, overgrown vines, misplaced mechanics
- Puzzles are solved by combining platforming with the right **Wonder** at the right place
- Optional side puzzles hide collectibles (sketchbook pages? cassette tapes? vinyl records 🎵) for 100% runs

### Wonders ✨
Magical flower-like pickups that grant lasting abilities. Wonders are **puzzle keys first, powers second**:

| Wonder | Ability | Puzzle Use |
|--------|---------|------------|
| 💪 **Wonder of Strength** | Tremendous power | Push boulders, lift heavy gates, punch through cracked walls |
| 🔥 **Wonder of Embers** | Shoot fireballs | Light torches, melt ice, burn thorny vines |
| ❄️ **Wonder of Frost** | Freeze things in place | Create platforms from waterfalls, stop moving hazards |
| 🌬️ **Wonder of Breeze** | Gusts of wind | Blow leaves, spin windmills, extend glides |

*(More wonders to be dreamed up…)*

The abilities last until replaced, death, or restart — puzzles are designed around *which* wonder you hold and *where* you use it, not twitchy combat.

## Art Style

Borrowing only the **look and feel** of the Mario Wonder key art (see reference):

- Painterly 2.5D rendering — backgrounds look hand-painted, soft gradients, visible brush texture
- Cheerful, highly saturated palette with soft rim lighting on characters
- A world that's alive: swaying grass and flowers, floating particles, drifting clouds
- Layered parallax hills, chunky expressive character animation (squash & stretch everywhere)
- UI stays minimal and rounded — friendly, never gamey

**Original identity**: our own protagonist, world, and lore. The hero is a small curious wanderer,
not a plumber. The world is a dreamlike garden of wonders, not the Mushroom Kingdom.

## Audio

- Mellow lofi hip-hop loops: dusty piano chords, soft drums, vinyl crackle
- Zones get their own mood: rainier pads at night, brighter keys at dawn
- Diegetic ambience (wind, birdsong, bubbling brooks) layered under the beat
- Wonder pickups trigger a short musical flourish — the world sings with you

## Roadmap

> Epics for the level-01 MVP slice are tracked in [EPICS.md](EPICS.md).

- [ ] Prototype: movement & jump feel (gamefeel first)
- [ ] First puzzle mechanics + **Wonder of Strength**
- [ ] **Wonder of Embers** + fireball/torch puzzles
- [ ] Art pass: painterly tileset, parallax layers, first character design
- [ ] Lofi soundtrack loop + ambient layer
- [ ] Vertical slice: one complete, polished level
- [ ] Demo: 3–5 levels with 2–3 wonders

## Tech Stack

**Godot 4.8 + GDScript** (decided Dec 2026):

- Desktop dev first; the `gl_compatibility` renderer keeps the browser export path open
- A Web export preset is configured (`export_presets.cfg`, output `builds/web/`) — the export templates download and first build are a later step
- Placeholder visuals are drawn in code (`_draw()` + a `Palette` of concept-art colors) — painterly sprites come in a later art pass
- Headless verification: `godot --headless --path games/wonderland --import`, scene smoke runs, and `SceneTree` test scripts in `tests/` — e.g. `godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_player_movement.gd`
- Formatting: `gdformat` (gdtoolkit 4.x), the black/isort analogue for GDScript

## References

- Super Mario Bros. Wonder (key art / art direction only — the game is its own thing)
- lofi hip-hop radio – beats to relax/study to
