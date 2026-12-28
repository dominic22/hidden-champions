# Level 01 — The Garden of Wonders 🌸 (design)

> Detailed design for the first MVP vertical slice. This doc is the spec that
> epic E1 implements; the Zone 4 Embers passage follows the mechanics settled
> in `.opencode/plans/wonderland-embers/plan.md` (the "Bloomstone Path"), and
> the round-2 east extension (zones 6–9) follows
> `.opencode/plans/wonderland-round-2/plan.md`. Placements use the live
> geometry of `scenes/levels/level_01.tscn` on branch `add-wonderland`.
> Planned nodes are described by role — no file paths exist for them yet.

## Overview

**Intent.** Level 01 is the MVP test bed: one complete, polished slice that
exercises every pillar — gamefeel platforming, a Strength puzzle, a small
Embers puzzle, vinyl collectibles, and the level-complete loop — in the
painterly storybook style of `visuals/` once the art pass (epic E2) lands.
Round 2 answers the E7 review finding "too easy, too short": four more
zones east, four more records, and a difficulty ramp that ends in two
structural puzzles and a finale run.

**Target playtime.** ~8–12 min for a first run, ~5–6 min on a repeat run.

**Flow.** Wander east from a cozy meadow, hop up a petal grove, earn the
Wonder of Strength to wake the Garden Gatekeeper, earn the Wonder of Embers
to burn through the Bloomstone Path, climb the Tinderwood Steps, solve the
Twin Gates in sequence, light the Lantern Hollow, run the Long Meadow, then
step through the Wonder Gate to finish.

**How it's tested.**

- Headless suite: the tests under `tests/` (thirteen today; round 2 adds
  `test_traversal.gd`, `test_twin_gates.gd`, `test_lantern_door.gd`), run
  as `-s res://tests/test_<topic>.gd` — PASS-line greps with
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
| 5 | Grove Vista | 3400…3600 | Breather at the intro's east edge, sightline up the Steps |
| 6 | Tinderwood Steps | 3600…4300 | Precision ascent — the difficulty ramp begins |
| 7 | The Twin Gates | 4300…5000 | Sequential Embers→Strength double gate |
| 8 | Lantern Hollow | 5000…5600 | Four-torch door, two flowers |
| 9 | The Long Meadow | 5600…6000 | Finale run + the Wonder Gate |

**Ground geometry (load-bearing).** The main ground of
`scenes/levels/level_01.tscn` spans x −100…3100, top y=500; the Gatekeeper's
own puzzle ground spans 2100…2800 and the Bloomstone Path's spans 2700…3600,
both at the same top. Round 2 adds the `EastGround` (2500×120 at (4750, 560))
spanning 3500…6000, overlapping the Bloomstone ground's last 100px at the
same top — every ground pair overlaps; no exact abutment seam exists for
the capsule to catch. Playable ground becomes x −100…6000. Ground stays
continuous (no pits); the only fall edges are the west end (x < −100) and
the east end (x > 6000), both handled by the `KILL_Y` respawn in
`scripts/level.gd` (see Completion criteria).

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

### Zone 5 — Grove Vista (x 3400…3600)

- **Layout**: open ground at the Bloomstone Path's east edge; the Steps
  rise ahead (round 2 moved the Wonder Gate to Zone 9).
- **Beats**: a breather after the Embers puzzle — torchlight behind, the
  ascent ahead; the last flat ground before the difficulty ramp.
- **Placements**: none — deliberately empty of mechanics.
- **Refs**: `visuals/pass-1-storybook/05-world.png`.

### Zone 6 — Tinderwood Steps (x 3600…4300)

- **Layout**: three stepped platforms ascend east off the EastGround —
  StepsP1 (3765, 458) top 443 (rise 58); StepsP2 (3983, 398) top 383 (rise
  60, gap 78 from P1's east edge 3835); StepsP3 (4199, 336) top 321 (rise
  62, gap 76 from 4053). StepsP1's body under-hangs to y 473, 5px below the
  standing capsule top 468: it gates ground-level travel BY DESIGN — this
  is an ascent zone. Falls from the Steps land between P1's east edge 3835
  and the Zone 7 thorn gate; re-climbing P1's east face (rise 57) costs at
  most one re-climb. P2/P3 sit high enough (bottoms 413/351) that the
  ground path runs clear under them.
- **Beats**: the difficulty ramp — tighter rises and gaps than the grove
  ever asked (grove: 55/80; steps: rises 58–62, gaps 76–78); the record at
  the top is the reward.
- **Placements**: Record6 at (4199, 291) on StepsP3, ~62px east of the
  natural landing arc — a deliberate walk-to after the hop.
- **Jump-feasibility band (load-bearing for future zone design)**: with run
  230 px/s, gravity 1500, jump −450 (apex 67.5px), coyote 0.12s, jump buffer
  0.15s — rising hops are fair-and-tense at rises 58–62 with gaps 74–78 (the
  gap must shrink as the rise grows); rises above ~65 are unreachable;
  flat/descending gaps run ≤ ~99.
- **Refs**: `visuals/01-gameplay.png` (platform rhythm),
  `visuals/pass-1-storybook/05-world.png`.

### Zone 7 — The Twin Gates (x 4300…5000)

- **Layout**: the Twin Gates assembly at (4450, 0): thorn gate at 4500,
  boulder at 4650, rune plinth at 4850, vine gate at 4940 — two gates, two
  wonders, strictly sequential (picking a flower overwrites the active
  wonder in `scripts/game_state.gd`, so the puzzle can never require both
  wonders at once).
- **Beats**: burn the thorn gate with Embers first; then the Strength
  window opens — push the boulder 200px onto the plinth (≈1.6s of pushing
  at 140 px/s inside the 8s window) to raise the vine gate.
- **Placements**: `EmbersFlower7` (4380, 464), `StrengthFlower7` (4600,
  464), Record7 (5005, 460) — the payoff east of the opened vine gate.
- **Refs**: `visuals/06-puzzle-embers.png` (thorn gate),
  `visuals/05-puzzle-strength.png` (boulder/plinth) — composed into one
  challenge.

### Zone 8 — Lantern Hollow (x 5000…5600)

- **Layout**: the Lantern Hollow assembly at (5000, 0): four torch stands
  — ground torches at 5180/5290/5510 and a platform torch at 5380 — a
  walk-under platform (140×20 at local (380, 452) → top 442, body 442–462:
  6px clearance keeps the ground path open; top 442 = a rise-58 hop), and
  the vine gate at 5570.
- **Beats**: light all four torches to raise the vine gate; the platform
  torch asks for a positioned hop-shot. Torch3's flame circle (398–426)
  sits above the ground flight line (~476) — stray ground shots cannot
  false-light it, and a platform-level shot at Torch3 cannot reach Torch4
  (Δy 54 > flame r14).
- **Placements**: `EmbersFlower8a` (5060, 464), `EmbersFlower8b` (5250,
  464) — both on open ground west of the platform; the deliberate
  two-flower redundancy keeps the hollow soft-lock-free. Record8 at
  (5340, 412) on the platform beside Torch3.
- **Refs**: `visuals/09-night-lofi.png` (lantern glows),
  `visuals/06-puzzle-embers.png` (torches).

### Zone 9 — The Long Meadow (x 5600…6000)

- **Layout**: open meadow to the Wonder Gate; one optional Perch platform
  (140×20 at (5700, 450) → top 440, a rise-60 hop; body 440–460 leaves 8px
  walk-under clearance so the ground run to the gate stays open) with
  Record9 at (5700, 410) on it. The hop comes in from beyond the Perch's
  east face — the walk-under clearance means it is no wall, and the
  lantern gate leaves too tight a gap to hop from the west.
- **Beats**: the finale run — the vista opens into key-art framing at the
  gate; the Perch record is the last flourish.
- **Placements**: the Wonder Gate arch centered at (5900, 400); its
  completion trigger spans the full play height (~40px wide, from ground
  top y=500 up ~200px) so a max jump (apex ≈68px) cannot clear it; ground
  ends at x=6000 — the same ~80px overrun margin east of the trigger as
  the intro had.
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

### The Twin Gates (Embers → Strength, strictly sequential)

- **Setup** (assembly at (4450, 0)): thorn gate at x=4500; boulder at 4650;
  rune plinth at 4850; vine gate at 4940.
- **Teach**: the Embers flower (4380) and the Strength flower (4600) sit
  before their gates in order; the HUD countdown shows which wonder is
  live — picking the second overwrites the first
  (`scripts/game_state.gd`), so the gate order forces the solve order.
- **Solve**: burn the thorn gate (one fireball, all-or-nothing); push the
  boulder 200px east onto the plinth inside the Strength window (≈1.6s of
  pushing at 140 px/s); the plinth's rune glows and the vine gate slides
  up (`scripts/gate.gd`).
- **Soft-reset**: the thorn gate stays burned and the boulder respawns at
  its spawn if shoved off the world (`scripts/level.gd`); the
  flower-expiry risk profile matches the Gatekeeper's — kept small by
  spacing (200px push, flowers near their gates). Flowers are single-use;
  respawn stays a post-MVP decision.
- **Acceptance**: `tests/test_twin_gates.gd` prints its PASS line; both
  gates are pinned unjumpable in `tests/test_gates.gd` (MARGIN 25
  unchanged).

### The Lantern Hollow (four torches, one vine gate)

- **Setup** (assembly at (5000, 0)): torches at 5180/5290/5380/5510 —
  three on the ground, one on the hop-up platform (top 442); the vine
  gate at 5570.
- **Teach**: the Bloomstone Path lit torches as ambience; the Hollow makes
  torches the key — four flames, four shots, and the platform torch asks
  for a positioned hop-shot.
- **Solve**: light all four torches (one fireball each, idempotent,
  permanent); the assembly script counts the `lit` signals and raises the
  vine gate when all four have fired.
- **Soft-lock policy (deliberate)**: a wasted Embers window can never
  hard-lock the hollow — a second Embers flower (5250) waits past the
  first, and torches stay lit permanently so partial progress is never
  lost. Flower respawn stays post-MVP.
- **Acceptance**: `tests/test_lantern_door.gd` prints its PASS line
  (including the stray-shot assertions); the vine gate is pinned
  unjumpable in `tests/test_gates.gd`.

## Wonder flower & collectible placements

| Pickup | Position | Zone | Status |
| ------ | -------- | ---- | ------ |
| Record1 | (400, 415) | 2 | exists |
| Record2 | (620, 360) | 2 | exists |
| Record3 | (850, 305) | 2 | exists |
| Record5 | (1560, 460) | 3 | exists (E1) |
| Record4 | (3310, 460) | 4 | exists (E6) |
| Record6 | (4199, 291) | 6 | exists (round 2) |
| Record7 | (5005, 460) | 7 | exists (round 2) |
| Record8 | (5340, 412) | 8 | exists (round 2, on the platform) |
| Record9 | (5700, 410) | 9 | exists (round 2, on the Perch) |
| `StrengthFlower` | (1900, 464) | 3 | exists |
| `EmbersFlower` | (2900, 464) | 4 | exists (E6) |
| `EmbersFlower7` | (4380, 464) | 7 | exists (round 2) |
| `StrengthFlower7` | (4600, 464) | 7 | exists (round 2) |
| `EmbersFlower8a` | (5060, 464) | 8 | exists (round 2) |
| `EmbersFlower8b` | (5250, 464) | 8 | exists (round 2) |

Nine records total — all findable in one ~8–12 min run; the completion
overlay reports "records x/9" (round 2 task 7 counts the total from the
scene, so the scene stays the single source).

## Completion criteria

- **Level complete**: entering the Wonder Gate trigger (x≈5900, Zone 9)
  locks input and shows the completion overlay — run time, records x/9
  (total counted from the scene), and "Press R to restart" (epic E5; the
  restart re-counts the total from the fresh scene). A run timer in
  `scripts/game_state.gd` is E5 scope.
- **All four gates are structural**: the only path east passes the
  Gatekeeper's vine gate (2550), the Bloomstone thorn gate (3150), the
  Twin Gates (thorn 4500, vine 4940), and the Lantern Hollow vine gate
  (5570) — reaching the Wonder Gate implies every puzzle is solved; no
  separate puzzle-state check is needed at completion (the known
  boulder-as-a-step sequence break stays post-MVP, EPICS.md backlog).
- **Records are optional but tracked**: the overlay shows the count;
  "9/9" is the 100% flourish; the Perch and platform records ask for the
  two hardest hops in the level.
- **Fall/respawn policy (MVP)**: keep today's single-spawn respawn
  (`scripts/level.gd`, `KILL_Y`). There are no hazards and no death — a
  fall off the west end respawns at `Spawn` (150, 484); the east end
  (x > 6000) is unreachable past the full-height completion trigger.
  Zone-entry soft checkpoints are **declared post-MVP** (EPICS.md
  backlog). This honors the README's "no timers, no fail-state pressure":
  the only cost of a fall is walking back — at most one re-climb on the
  Steps.
- **MVP exit**: completable start→end in ~8–12 min; all 9 records
  findable; every puzzle teachable without text; headless suite green
  with clean logs; style review vs `visuals/` passed with four-role
  sign-off (E7).

## Art & audio direction

Per-zone refs — the art pass (E2) and motion pass (E3) implement the look;
the soundscape (E4) layers the beats:

| Zone | Art refs | Audio beats |
| ---- | -------- | ----------- |
| 1 | `visuals/01-gameplay.png`, `visuals/pass-1-storybook/05-world.png` | Music starts; birdsong bed; wind in grass |
| 2 | `visuals/02-hero.png`, `visuals/01-gameplay.png` | Jump/land SFX; record chimes |
| 3 | `visuals/05-puzzle-strength.png`, `visuals/pass-1-storybook/11-puzzle-strength.png` | Wonder flourish; boulder rumble; rune chime; gate creak |
| 4 | `visuals/06-puzzle-embers.png`, `visuals/pass-1-storybook/06-puzzle-embers.png` | Fireball whoosh; flame crackle; record chime |
| 5 | `visuals/pass-1-storybook/05-world.png` | Wind gusts ahead of the ascent (design intent, E4 review) |
| 6 | `visuals/01-gameplay.png` (platform rhythm) | Closer footsteps on the Steps (design intent, E4 review) |
| 7 | `visuals/06-puzzle-embers.png`, `visuals/05-puzzle-strength.png` | Whoosh + rumble as one sequential beat (existing cues) |
| 8 | `visuals/09-night-lofi.png` (lantern glows) | Torch-light crackle cues (existing flame crackle, reused) |
| 9 | `visuals/03-key-art.png`, `visuals/09-night-lofi.png` | Completion flourish over the loop |

Style notes: painterly rendering with soft gradients and visible brush
texture (README Art Style); the fire palette follows
`visuals/06-puzzle-embers.png` — crimson, dark orange, flame gold; UI stays
minimal and rounded (HUD skin is E2).

## Build notes

**Exists today** (branch `add-wonderland`, through E6 + E5 + round 1): the
level scene (`scenes/levels/level_01.tscn` — playable ground −100…3600 top
y=500, three grove platforms, five records, spawn, gradient sky + two
painted hill layers), the Gatekeeper assembly
(`scenes/puzzle/garden_gatekeeper.tscn`), the Bloomstone Path assembly
(`scenes/puzzle/bloomstone_path.tscn` — puzzle ground 2700…3600, thorn-vine
gate, torch stands, fireball), the Wonder Gate
(`scenes/levels/wonder_gate.tscn`) + completion trigger at (3525, 400) with
the completion overlay (`scenes/ui/completion_overlay.tscn`) and restart
action, the wonder flowers (`scenes/wonders/wonder_flower.tscn`), the vinyl
records (`scenes/collectibles/vinyl_record.tscn`), the scripts behind them,
and thirteen headless tests under `tests/`.

**To build** (planned nodes by role — no files exist yet):

- *Round 2* (per `.opencode/plans/wonderland-round-2/plan.md`): the
  `EastGround` (2500×120 at (4750, 560) → ground 3500…6000), the Tinderwood
  Steps platforms (StepsP1–P3) + Record6, the Twin Gates assembly at
  (4450, 0) + its two flowers + Record7, the Lantern Hollow assembly at
  (5000, 0) + its two flowers + Record8, the Perch + Record9, the Wonder
  Gate relocation to (5900, 400), and the scene-counted records total —
  with `test_traversal.gd`, `test_twin_gates.gd`, `test_lantern_door.gd`.
- *Epic E2 art path* (user-gated, per the contract in
  `docs/art-asset-contract.md`): painted PNGs under `assets/` for Lumi,
  terrain, backdrop, and props — wired area by area with the code-drawn
  art as automatic fallback; none of it changes this doc's geometry.
