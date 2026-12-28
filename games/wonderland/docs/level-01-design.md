# Level 01 — The Garden of Wonders 🌸 (design)

> Detailed design for the first MVP vertical slice. This doc is the spec that
> epic E1 implements; the Zone 4 Embers passage follows the mechanics settled
> in `.opencode/plans/wonderland-embers/plan.md` (the "Bloomstone Path").
> Placements use the live geometry of `scenes/levels/level_01.tscn` on branch
> `add-wonderland`. Planned nodes are described by role — no file paths exist
> for them yet.

## Overview

**Intent.** Level 01 is the MVP test bed: one complete, polished slice that
exercises every pillar — gamefeel platforming, a Strength puzzle, a small
Embers puzzle, vinyl collectibles, and the level-complete loop — in the
painterly storybook style of `visuals/` once the art pass (epic E2) lands.

**Target playtime.** ~3–5 min for a first run, ~2 min on a repeat run.

**Flow.** Wander east from a cozy meadow, hop up a petal grove, earn the
Wonder of Strength to wake the Garden Gatekeeper, earn the Wonder of Embers to
burn through the Bloomstone Path, then step through the Wonder Gate to finish.

**How it's tested.**

- Headless suite: the five existing tests (`tests/test_player_movement.gd`,
  `tests/test_level.gd`, `tests/test_collectibles.gd`, `tests/test_wonder.gd`,
  `tests/test_strength_puzzle.gd`) plus new ones per epic, run as
  `-s res://tests/test_<topic>.gd` — PASS-line greps with
  `SCRIPT ERROR`/`ERROR:` excluded (headless exits 0 even on script errors).
- By eye: side-by-side against the zone art refs below; final sign-off in
  epic E7 with all four senior roles.
- Feel: the playtest checklist tracked in EPICS.md (E7).

## Zone map

| Zone | Name | x-range | Purpose |
| ---- | ---- | ------- | ------- |
| 1 | Intro Meadow | −100…320 | Safe first steps, world-alive mood, sightline east |
| 2 | Petal Grove | 320…950 | Teach jump feel, first records |
| 3 | Garden Gatekeeper | 950…2600 | Strength wonder, the main puzzle |
| 4 | Bloomstone Path | 2600…3400 | Embers wonder, the small second puzzle |
| 5 | Wonder Gate | 3400…3600 | Finish: completion trigger + overlay |

**Ground geometry (load-bearing).** The main ground of
`scenes/levels/level_01.tscn` spans x −100…3100, top y=500; the Gatekeeper's
own puzzle ground spans 2100…2800 at the same top. Zones 4–5 do **not** fit on
today's ground: the Bloomstone Path assembly (epic E6, per the Embers plan)
adds a puzzle ground spanning 2700…3600, extending playable ground to x=3600 —
E1's Wonder Gate end zone sits on that ground. Ground is continuous (no pits);
the only fall edges are the west end (x < −100) and the east end (x > 3600),
both handled by the `KILL_Y` respawn in `scripts/level.gd` (see
Completion criteria).

### Zone 1 — Intro Meadow (x −100…320)

- **Layout**: flat, open ground; the existing `Spawn` marker at (150, 484).
- **Beats**: Lumi wakes in a sun-washed meadow; swaying grass and drifting
  petals (epic E3) set the "world that's alive" tone before any input is
  demanded.
- **Placements**: none — deliberately empty of mechanics.
- **Sightline**: parallax hills east; the grove platforms of Zone 2 visible
  ahead to pull the player forward.
- **Refs**: `visuals/01-gameplay.png`,
  `visuals/pass-1-storybook/05-world.png`.

### Zone 2 — Petal Grove (x 320…950)

- **Layout**: the three existing platforms ascend east — (400, 460),
  (620, 405), (850, 350); the ground continues underneath, so nothing is
  gated and falling costs nothing.
- **Beats**: hop up the grove; each platform holds a record; pickups chime.
- **Placements**: Record1–3 at (400, 415), (620, 360), (850, 305) — each
  record sits just above its platform, teaching "jump + collect" in one motion.
- **Tuning note**: gaps ride the existing gamefeel tunables
  (`scripts/player.gd`: coyote time, jump buffer); no numeric changes are
  planned — E1 verifies the chain feels forgiving (covered by
  `tests/test_level.gd` and `tests/test_player_movement.gd`).
- **Refs**: `visuals/02-hero.png` (Lumi mid-hop), `visuals/01-gameplay.png`.

### Zone 3 — Garden Gatekeeper (x 950…2600)

- **Layout**: a long meadow run (950…2100) onto the puzzle ground
  (2100…2800).
- **Beats**: a relaxed run — then the golden Strength flower pulls the eye;
  the boulder, plinth, and vine gate compose the puzzle picture.
- **Placements**: Record5 (new, E1) at (1560, 460) mid-run; the
  `StrengthFlower` at (1900, 464); the boulder at (2150, 484); the rune plinth
  at (2400, 490); the vine gate at (2550, 450) — all existing except Record5.
- **Refs**: `visuals/05-puzzle-strength.png`,
  `visuals/pass-1-storybook/11-puzzle-strength.png`.

### Zone 4 — Bloomstone Path (x 2600…3400)

- **Layout**: ground 2700…3600 (E6); the Embers flower, the thorn-vine gate,
  and two torch stands.
- **Beats**: the crimson flower grants fireballs; a shot burns the thorn
  gate away in a fade; beyond it, torch stands light one by one and a record
  glints between them.
- **Placements** (E6, per the Embers plan): `EmbersFlower` at (2900, 464);
  the thorn-vine gate at (3150, 450), 36×100 spanning y 400…500; torch
  stands at (3270, 470) and (3350, 470), flame circles r≈14 sitting on the
  fireball flight line y≈476; Record4 at (3310, 460) between them.
- **Refs**: `visuals/06-puzzle-embers.png`,
  `visuals/pass-1-storybook/06-puzzle-embers.png`.

### Zone 5 — Wonder Gate (x 3400…3600)

- **Layout**: open ground; a painted arch — the "Wonder Gate" (planned
  Area2D trigger + arch visual, E1) — centered at x≈3525.
- **Beats**: the vista opens into key-art framing; stepping through the arch
  ends the level with the completion overlay: run time, records found,
  restart prompt.
- **Placements**: the trigger spans the full play height (from ground top
  y=500 up ~200px, ~40px wide) so a max jump (apex ≈68px) cannot clear it.
- **Refs**: `visuals/03-key-art.png` (finale framing),
  `visuals/09-night-lofi.png` (audio mood for the outro flourish).

## Puzzle specs

### The Garden Gatekeeper (Wonder of Strength)

- **Setup**: the boulder rests on the puzzle ground at x=2150; the rune
  plinth waits 250px east at x=2400; the vine gate at x=2550 blocks the path.
- **Teach**: the Strength flower at x=1900 glows 250px before the boulder —
  picking it up starts the HUD countdown ("Strength — 8.0s") and the boulder
  pushes at 140 px/s instead of 2 px/s (`scripts/player.gd` strength gate);
  a golden aura marks the change (aura polish is E2/E3).
- **Solve**: push the boulder east onto the plinth; once it settles
  (`scripts/plinth.gd`: boulder in group `boulder`, speed < 30), the plinth's
  rune glows and the gate slides up 90px over 0.8s with its collision off
  (`scripts/gate.gd`).
- **Soft-reset**: a boulder shoved off the world respawns at its spawn
  (`scripts/level.gd`); if the flower expires first, the boulder reverts to
  weak-push and the single-use flower is gone — a known soft-lock risk, kept
  small by the 250px spacing; flower respawn is a post-MVP decision.
- **Acceptance**: `tests/test_strength_puzzle.gd` stays green; the gate is
  100px tall vs a ≈68px jump apex — unjumpable, but the margin is thin, so E1
  pins it with a headless assertion (no alternate route east).

### The Bloomstone Path (Wonder of Embers)

- **Setup**: the Embers flower at x=2900; the thorn-vine gate at x=3150
  blocks the path; two torch stands and a record wait beyond it (x
  3270/3310/3350).
- **Teach**: pick the crimson flower (~250px before the gate) for 8s of
  Embers; **shoot** (input: F / gamepad right shoulder, the plan-gate
  binding choice) fires
  straight-flying fireballs at 420 px/s with a 1.2s lifetime (range ≈504px)
  on the muzzle line y≈476 — gate and torches are all within range.
- **Solve**: a fireball burns the thorn gate open (all-or-nothing, collision
  off, 0.4s fade); walk through; light each torch with one fireball
  (idempotent). The record between the torches is the payoff — lighting both
  torches is ambience, not a gate. *This settles the Embers plan's open
  torch-payoff question deliberately: no extra unlock — "puzzle keys first,
  powers second" — and it makes the puzzle soft-lock-free by construction.*
- **Soft-reset**: the burned gate stays burned and the record is reachable
  on foot, so Embers expiring mid-puzzle can never block progression; unlit
  torches are a missed flourish, nothing more.
- **Acceptance**: the Embers chain's headless tests (fireball, shoot, puzzle
  assembly) print their PASS lines as they land per
  `.opencode/plans/wonderland-embers/plan.md`; like the vine gate, the thorn
  gate is 100px tall and has no alternate route (E1 pins it headless).

## Wonder flower & collectible placements

| Pickup | Position | Zone | Status |
| ------ | -------- | ---- | ------ |
| Record1–3 | (400, 415) / (620, 360) / (850, 305) | 2 | exists |
| Record5 | (1560, 460) | 3 | E1 (planned) |
| Record4 | (3310, 460) | 4 | E6 (planned, Embers plan) |
| `StrengthFlower` | (1900, 464) | 3 | exists |
| `EmbersFlower` | (2900, 464) | 4 | E6 (planned, Embers plan) |

Five records total — all findable in one ~3–5 min run; the completion overlay
reports "records x/5" (`scripts/game_state.gd` already counts them).

## Completion criteria

- **Level complete**: entering the Wonder Gate trigger (x≈3525) locks input
  and shows the completion overlay — run time, records x/5, and "Press R to
  restart" (epic E5). A run timer in `scripts/game_state.gd` is new E5 scope.
- **Both puzzles are structural**: the only path east passes both gates, so
  reaching the Wonder Gate implies the Gatekeeper is solved and the thorn
  gate burned — no separate puzzle-state check is needed at completion.
- **Records are optional but tracked**: the overlay shows the count; "5/5" is
  the 100% flourish.
- **Fall/respawn policy (MVP)**: keep today's single-spawn respawn
  (`scripts/level.gd`, `KILL_Y`). There are no hazards and no death — a fall
  off the west end respawns at `Spawn` (150, 484); the east end (x > 3600) is
  unreachable past the full-height completion trigger. Zone-entry soft
  checkpoints are **declared post-MVP** (EPICS.md backlog). This honors the
  README's "no timers, no fail-state pressure": the only cost of a fall is
  walking back.
- **MVP exit**: completable start→end in ~3–5 min; all 5 records findable;
  both puzzles teachable without text; headless suite green with clean logs;
  style review vs `visuals/` passed with four-role sign-off (E7).

## Art & audio direction

Per-zone refs — the art pass (E2) and motion pass (E3) implement the look;
the soundscape (E4) layers the beats:

| Zone | Art refs | Audio beats |
| ---- | -------- | ----------- |
| 1 | `visuals/01-gameplay.png`, `visuals/pass-1-storybook/05-world.png` | Music starts; birdsong bed; wind in grass |
| 2 | `visuals/02-hero.png`, `visuals/01-gameplay.png` | Jump/land SFX; record chimes |
| 3 | `visuals/05-puzzle-strength.png`, `visuals/pass-1-storybook/11-puzzle-strength.png` | Wonder flourish; boulder rumble; rune chime; gate creak |
| 4 | `visuals/06-puzzle-embers.png`, `visuals/pass-1-storybook/06-puzzle-embers.png` | Fireball whoosh; flame crackle; record chime |
| 5 | `visuals/03-key-art.png`, `visuals/09-night-lofi.png` | Completion flourish over the loop |

Style notes: painterly rendering with soft gradients and visible brush
texture (README Art Style); the fire palette follows
`visuals/06-puzzle-embers.png` — crimson, dark orange, flame gold; UI stays
minimal and rounded (HUD skin is E2).

## Build notes

**Exists today** (branch `add-wonderland`): the level scene
(`scenes/levels/level_01.tscn` — ground −100…3100 top y=500, three platforms,
three records, spawn, gradient sky + two parallax hill layers), the Gatekeeper
assembly (`scenes/puzzle/garden_gatekeeper.tscn` — puzzle ground 2100…2800,
boulder, plinth, vine gate), `scenes/wonders/wonder_flower.tscn`,
`scenes/collectibles/vinyl_record.tscn`, `scenes/player/player.tscn`, the
scripts behind them (`scripts/player.gd`, `scripts/level.gd`,
`scripts/game_state.gd`, `scripts/hud.gd`, `scripts/audio.gd`,
`scripts/garden_gatekeeper.gd`, `scripts/boulder.gd`, `scripts/plinth.gd`,
`scripts/gate.gd`, `scripts/wonder_flower.gd`, `scripts/vinyl_record.gd`),
and five headless tests under `tests/`.

**To build** (planned nodes by role — no files exist yet):

- *Epic E6* (per `.opencode/plans/wonderland-embers/plan.md`): the fireball
  (straight-flying Area2D), the thorn-vine gate (StaticBody2D), torch stands
  (Area2D), the Bloomstone Path assembly at (2750, 0) with its puzzle ground
  2700…3600, the `EmbersFlower` + Record4, and the `shoot` input action.
- *Epic E1*: Record5 at (1560, 460); the Wonder Gate arch + full-height
  completion trigger at x≈3525 (Area2D), wired to a completion state.
- *Epic E5*: the completion overlay (CanvasLayer over the level), the restart
  action (R), and the run timer in `scripts/game_state.gd`.
- *Epics E2–E4*: replace the code-drawn placeholders with painted assets
  (planned `assets/` directories), motion systems, and the audio beds — none
  of which change this doc's geometry.
