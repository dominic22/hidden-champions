# Wonderland — epics to the level 01 MVP

> Living product tracker for the first MVP: a polished vertical slice of
> `scenes/levels/level_01.tscn` whose graphics match `visuals/`. The level
> design itself is specified in `docs/level-01-design.md`; this file tracks
> the epics that get us there. Statuses are updated in the same commits that
> complete items — this file is the backlog source for the orchestrator.

## Status legend

Work items are tracked as single lines, each followed by its Scope and
Acceptance lines:

- `- [ ] **Title** · owner: <role> · status: <state>` — E5 items append
  `· mvp: <in|out>`.

Statuses flow: `todo` → `in-progress` → `review` → `done`.

Owner roles:

- **senior graphic designer** — static visual art: character sheets,
  tilesets, parallax painting, props, HUD skin.
- **senior motion designer** — animation, feel, particles, world motion,
  camera.
- **senior game developer** — gameplay systems, level design, puzzles, the
  game loop.
- **senior acoustic designer** — music, ambience, SFX, mix.

## MVP definition of done

- Level 01 completable start→end in ~14–20 min; all 12 records findable; all
  puzzles (Garden Gatekeeper, Bloomstone Path, Twin Gates, Lantern Hollow)
  teachable without text; both wonder kinds used. (`docs/level-01-design.md`,
  Completion criteria.)
- Hearts + checkpoint lanterns: deaths cost a moment, never progress
  (records, gate progress, and torch progress all survive).
- Zero clocks anywhere — wonders permanent, no torch timers.
- Zero flat placeholder rects left in level 01 — painterly style matching
  `visuals/` reviewed side-by-side.
- Full Lumi animation set with squash & stretch.
- Lofi loop (produced version swapped in) + ambience + diegetic cues mixed.
- All headless tests pass with clean logs; stable 60 fps (gl_compatibility,
  web path preserved).
- Four-role sign-off recorded in E7.

## Where we are today

Shipped on branch `add-wonderland` (all real paths):

- Player gamefeel: `scripts/player.gd` — acceleration, coyote time, jump
  buffer, jump cut, squash & stretch, strength-gated boulder pushing.
- Level 01 test level: `scenes/levels/level_01.tscn` — gradient sky, two
  parallax hill layers, 3200px ground, three platforms, three vinyl records.
- Wonder system: `scripts/game_state.gd` + `scenes/wonders/wonder_flower.tscn`
  — Strength pickup with HUD countdown (`scripts/hud.gd`).
- Garden Gatekeeper puzzle: `scenes/puzzle/garden_gatekeeper.tscn` — boulder
  → rune plinth → vine gate.
- Procedural audio: `scripts/audio.gd` — record chime + wonder flourish; no
  music yet.
- Five headless tests under `tests/`.

**The gap:** everything is drawn in code (`scripts/lumi_visual.gd`,
`scripts/terrain_visual.gd`, `scripts/palette.gd`) — flat rects and
hard-edge polygons, visibly far from the painterly storybook target in
`visuals/`. E2 and E3 close that gap.

## E1 Level 01 playable flow

*Owner: senior game developer.* Implements `docs/level-01-design.md`.
Maps to README "Vertical slice".

- [x] **Zones 1–3 layout per the design doc** · owner: senior game developer · status: done
  - Scope: place Record5 at (1560, 460); keep the platform grove and puzzle
    placements exactly as the design doc's Zone map specifies.
  - Acceptance: `tests/test_level.gd` and `tests/test_collectibles.gd` print
    their PASS lines; new headless run `-s res://tests/test_<level_flow>.gd`
    asserts the record count and placements.
- [x] **Wonder Gate end zone** · owner: senior game developer · status: done
  - Scope: Zone 5 — painted arch visual + full-height completion trigger at
    x≈3525 (max jump apex ≈68px cannot clear it), wired to a completion state.
  - Acceptance: `-s res://tests/test_<completion_trigger>.gd` prints its PASS
    line — trigger fires once, locks input, east edge unreachable past it.
- [x] **Unjumpable-gate assertions** · owner: senior game developer · status: done
  - Scope: pin headless that both gates (Strength vine gate at 2550, thorn
    gate at 3150) have no alternate route — the design doc flags the 100px vs
    ≈68px margin as thin.
  - Acceptance: `-s res://tests/test_<gates>.gd` prints its PASS line.
- [ ] **Playtest tuning pass** · owner: senior game developer · status: review
  - Scope: walk the level start→end per the design doc flow; tune tunables in
    `scripts/player.gd` if any jump feels tight; no layout reworks.
  - Acceptance: Reviewer check — full run matches the design doc's target with
    no dead ends; full test suite green.
  - Static reachability pre-checked: every grove platform rise is 55px vs the
    67.5px jump apex, gaps 80px vs ~99px of jump range plus coyote grace.
  - Round-2 finding (2026-12-28 playtest): the level is too easy and too
    short — superseded by the four east-extension items below; the pass
    re-runs over the extended level at sign-off.
  - Round-3 finding (2026-12-28 playtest of the extended level): "still
    looking really empty" and "not very difficult at all" — superseded by the
    Round-3 difficulty systems above (hearts, checkpoints, the Brambling,
    brambles, moving/crumbling platforms) and the ambient forest + interactive
    props passes; the tuning pass re-runs over the ramped level at sign-off.
- [x] **East extension — Tinderwood Steps ascent** · owner: senior game developer · status: done
  - Scope: east ground to x=6000 and the Zone 6 precision ascent per
    `docs/level-01-design.md` (rises 58→62, gaps 78→76) plus
    `tests/test_traversal.gd`.
  - Acceptance: `test_traversal` prints its PASS line (5 ok, 3× consecutive
    runs); `test_level_flow` green at 12 ok-lines.
- [x] **East extension — Twin Gates puzzle** · owner: senior game developer · status: done
  - Scope: the Zone 7 sequential Embers→Strength double gate (burn the thorn
    gate, then boulder→plinth→vine gate); `tests/test_twin_gates.gd`.
  - Acceptance: `test_twin_gates` PASS (6 ok); `test_gates` 16 ok.
- [x] **East extension — Lantern Hollow torch door** · owner: senior game developer · status: done
  - Scope: the Zone 8 four-torch vine gate with two Embers flowers
    (soft-lock-free by construction); `tests/test_lantern_door.gd`.
  - Acceptance: `test_lantern_door` PASS (6 ok); `test_gates` 20 ok.
- [x] **East extension — Long Meadow finale zone** · owner: senior game developer · status: done
  - Scope: Zone 9's open meadow with the optional Perch (8 px walk-under
    clearance so the ground run to the Wonder Gate stays open) and Record9
    on it.
  - Acceptance: `test_traversal` PASS (7 ok, incl. the Perch hop and both
    east records); `test_level_flow` 21 ok with nine records placed.
  - Round 3 supersedes the Perch — the Long Meadow gauntlet (below)
    removes it; its traversal pins moved to `test_gauntlet.gd`.
- [x] **East extension — Wonder Gate relocation + records total** · owner: senior game developer · status: done
  - Scope: Wonder Gate to (5900, 400); the records total counted from the
    scene (`Records: x/9`); completion baselines shift east.
  - Acceptance: `test_completion` PASS (12 ok, `Records: x/9` and the
    restart re-count); `test_completion_trigger` 6 ok at the new bounds;
    `test_level_flow` 21 ok with the gate at (5900, 400).
- [x] **Round-3 hearts & damage system** · owner: senior game developer · status: done
  - Scope: 3 hearts (a text pill beside the records pill), the damage interface
    on GameState, 1.0 s i-frames + knockback in `scripts/player.gd` (no
    movement-tuning change), the death fade + respawn sequence; the
    `test_completion` restart check folds the hearts reset (12 → 13 ok).
  - Acceptance: new `tests/test_hearts.gd` PASS (7 ok);
    `test_player_movement` stays 5 ok; suite green.
- [x] **Round-3 permanent wonders — no expiry, no countdown** · owner: senior game developer · status: done
  - Scope: the user decision "effects shouldn't have a time limit" — the 8 s
    wonder windows and the HUD countdown are gone; wonders last until
    replaced, death, or restart; the HUD pill shows the active wonder by name.
  - Acceptance: `test_wonder` PASS (3 ok — the expiry check rewritten as the
    switching check); all five `start_wonder` call sites updated; suite green.
- [x] **Round-3 checkpoint lanterns + fall-out respawn + flower regrow** · owner: senior game developer · status: done
  - Scope: six wayshrine lanterns (unlit → warm glow on touch, hearts refill
    on every touch), fall-out respawns at the last touched lantern instead of
    the spawn, wonder flowers regrow for re-acquisition; reverses the
    post-MVP soft-checkpoints decision.
  - Acceptance: new `tests/test_checkpoints.gd` PASS (5 ok); `test_level`
    green; `test_level_flow` 22 ok with the first lantern placed.
- [x] **Round-3 Brambling enemy** · owner: senior game developer · status: done
  - Scope: one ground-patrol critter (round bramble ball, blinking eyes);
    TWO kill verbs — the gate amendment — the Embers fireball (ball spent on
    the kill) and the stomp (player bounce, no tuning change); contact damage
    otherwise; the squash/fade death is shared by both verbs.
  - Acceptance: new `tests/test_brambling.gd` PASS (6 ok, incl. the stomp-kill
    and the rising-touch cases); `test_player_movement` stays 5 ok.
- [x] **Round-3 bramble patches** · owner: senior game developer · status: done
  - Scope: on-ground damage zones (`scripts/bramble_patch.gd`, group
    `hazard`, painterly bramble tangle with thorn spikes); no pits — ground
    stays continuous; the KILL_Y fall edges cost 1 heart and respawn at the
    last lantern.
  - Acceptance: new `tests/test_brambles.gd` PASS (4 ok); suite green.
- [x] **Round-3 moving platforms** · owner: senior game developer · status: done
  - Scope: the deterministic carrier (`scripts/moving_platform.gd`,
    AnimatableBody2D, sine of absolute accumulated time — phase-locked, no
    per-frame randomness; public `origin` for the placements pin).
  - Acceptance: new `tests/test_moving_platform.gd` PASS (3 ok); suite green.
- [x] **Round-3 crumbling platforms** · owner: senior game developer · status: done
  - Scope: touch-cycled ledges (`scripts/crumbling_platform.gd`: idle →
    shaking → gone → regen, deterministic from the touch frame); the cycle is
    platforming physics, not a countdown clock.
  - Acceptance: new `tests/test_crumbling.gd` PASS (3 ok); suite green.
- [x] **Round-3 zone ramp 3–4** · owner: senior game developer · status: done
  - Scope: the tutorial's first stakes — zone 3 Brambles1 + Brambling1 (the
    stomp perch hop over its patrol) + Checkpoint1; zone 4 Brambles2 under
    Embers + Brambling2 + Checkpoint2.
  - Acceptance: `test_hearts` 7 ok; `test_checkpoints` 6 ok (the revive
    check); `test_level_flow` 31 ok; the gates-test settle zones stay clear.
- [x] **Round-3 Tinderwood rework — ferry + crumbling ledge** · owner: senior game developer · status: done
  - Scope: StepsP2 → Ferry1 (a moving platform, phase-locked), StepsP3 →
    Crumble1 (identical numbers to the old P3; the crumble doubles as the
    descent); Checkpoint3 at the zone entry.
  - Acceptance: `test_traversal` PASS (7 ok — (b)/(c)/(e) genuinely rewritten,
    3× consecutive runs); `test_level_flow` 34 ok.
- [x] **Round-3 Twin Gates approach guard** · owner: senior game developer · status: done
  - Scope: Brambling4 patrols inside the approach corridor with an honest 11 px
    clearance from the gates-test settle capsule (overlap-free, the one
    exception to the 25 px rule — the settle is a standing start);
    Checkpoint4 before the sequential puzzle.
  - Acceptance: `test_twin_gates` 6 ok and `test_gates` 20 ok UNCHANGED;
    `test_level_flow` 36 ok.
- [x] **Round-3 order-chain Lantern Hollow — no timers** · owner: senior game developer · status: done
  - Scope: the gate decision "no timers at all" — supersedes the timed-torch
    idea; gold pips 1–4 on the stands, torches light west→east in order, a
    wrong-order shot snuffs the lit ones, the door latches open at four; zero
    clocks anywhere.
  - Acceptance: new `tests/test_torch_chain.gd` PASS (3 ok);
    `test_lantern_door` green with the genuine updates ((f) unchanged and
    first); `test_level_flow` 37 ok.
- [x] **Round-3 Long Meadow gauntlet** · owner: senior game developer · status: done
  - Scope: the Perch is removed (superseded — its geometry is incompatible
    with the gauntlet field); Record9 moves onto the crumbling finale ledge;
    the BrambleField + GauntletElevator chain + the finale sprint; the
    completion trigger fires on the ledge.
  - Acceptance: new `tests/test_gauntlet.gd` PASS (4 ok);
    `test_level_flow` 42 ok; `test_completion_trigger` 6 ok and
    `test_completion` 13 ok at the new bounds.
- [x] **Round-4 crouch & slide** · owner: senior game developer · status: done
  - Scope: hold Down/S while standing to duck in place, while moving to
    slide on momentum — the capsule really shrinks 32→20 (feet-anchored)
    so Lumi fits 21–31 px gaps; friction-based — no timers anywhere; a
    jump cancels a slide and keeps its momentum; standing back up is
    gated by an overlap check (forced-duck under a ceiling); no level-01
    geometry this round — the StepsP1 underside (27 px gap, Zone 6) is the
    one accidental crouch-only pass, verified harmless.
  - Acceptance: new `tests/test_crouch_slide.gd` PASS (20 ok);
    `test_player_movement` stays 5 ok; full suite green at the round-4
    plan's Context baselines.
  - Landed: the duck — the `crouch` action (Down/S/joypad B), the
    feet-anchored CrouchShape swap in `player.tscn`, duck-walk capped
    at 90 px/s, the stand-up gate (`STAND_CLEARANCE` rides above the
    resting pose — a placed body's depth-0 floor touch is not an
    obstacle), the buffered-jump stand-first (blocked under a ceiling:
    consumed, no delayed surprise), the crouch muzzle for ducked
    fireballs, and the completion lock's stand — plus the slide: entry
    at ≥ 140 px/s arms a friction-owned momentum slide (300 px/s², it
    settles into a duck below 40 px/s, dust puff at the kick-off,
    v²/2f ≈ 85 px from a full run), jump-out keeps its momentum, ledge
    walk-offs end standing with coyote intact, fast landings re-arm it,
    and `revive()` clears the flag; `test_crouch_slide` 20 ok (3×
    deterministic), full suite green.
- Round 5 (2026-12-28 playtest): "still a bit short and empty and doesn't have
  a lot of different elements" — the world-variety pass (rolling hills, chute
  roads, bounce flowers & grab-vines, ambient density, three new zones east of
  the gauntlet with the Wonder Gate moved east to make room; records 9 → 12).
  The `edf601d` baseline repair (death-flow hardening) landed before the round;
  the plan gate's sequencing holds — round 4 executed first, and the
  chute × slide pairing stays in-round (the chute-slide compound check below).
- Round 6 (2026-12-29 playtest): "we need more elements — areas where the
  character can fall down, flowers, other block elements; look at what most
  jump and run games support; it must be much more dynamic" — the dynamism
  pass, ONE combined round with round 5's remainder (user decision): the
  round-5 todo items below execute inside round 6's plan, joined by pits &
  gaps (the round-3 "no pits" decision reversed by the user — a fall costs
  1 heart and respawns at the last lantern, the existing KILL_Y flow), one-way
  jump-through leaf ledges, three new critter types (a hopper, a flyer, a
  spitter plant — the two kill verbs preserved), Strength-cracked walls (the
  README's unbuilt "punch through cracked walls"), dew-drop pickups (the
  coin-analog that makes the world sing), and the reactive world (grass
  parts, flowers nod, bushes burst petals, butterflies flee, fireflies
  gather at lit lanterns).
- [x] **Round-5 rolling hills terrain** · owner: senior game developer · status: done
  - Scope: the shared ground-top seam and the sloped-collision builder — new
    `scripts/terrain_profile.gd` (the full-level control table, smoothstep
    interpolation) + `scripts/hill_terrain.gd` (one continuous
    `ConcavePolygonShape2D` sampled every ~8 px, overlapping the flat base);
    hills are additive from const profiles — no pit anywhere, no clocks, no
    per-frame randomness; proven synthetically before any level placement
    (`tests/test_hills.gd`).
  - Acceptance: `test_hills` PASS (4 ok — walk-over tracking, cliff-not-floor,
    the flat-500 fallback seam, determinism), run 3×; full suite green.
- [x] **Round-5 chute roads** · owner: senior game developer · status: done
  - Scope: the ice-slide feel as pure friction physics — player tunables
    `chute_acceleration` / `chute_max_speed` / `chute_steer`, the aboard flag
    off the floor collider's `is_chute(x)`, along-slope gain from the floor
    normal, steering replaces the axis clamp, jump-off always works; zero-input
    boarding stays true. Builds on round 4's slide verb: a momentum slide
    onto a chute face compounds the entry speed — the compound check pins
    the plan-gate sequencing.
  - Acceptance: new `tests/test_chute.gd` PASS (7 ok, incl. (g) the
    slide-onto-chute compound, capped at `chute_max_speed`), run 3×;
    `test_player_movement` stays 5 ok.
- [x] **Round-5 springy bounce flowers** · owner: senior game developer · status: done
  - Scope: new `scripts/bounce_flower.gd` + `scenes/props/bounce_flower.tscn`
    (Area2D, no solid collision) with the geometric landing guard and the
    launch impulse — the sanctioned way past rises the jump band forbids; the
    player's `bounce()` seam reuses the stomp squash; never within 300 px of
    a gate band.
  - Acceptance: new `tests/test_bounce_flower.gd` PASS (7 ok, incl. the
    walk-past guard, the gate-clearance placement rule, fireball routing),
    run 3×; `test_player_movement` stays 5 ok.
- [x] **Round-5 swaying grab-vines** · owner: senior game developer · status: done
  - Scope: new `scripts/grab_vine.gd` + `scenes/props/grab_vine.tscn` — the
    phase-locked swaying handhold (absolute-phase sine, the moving-platform
    pattern): hang, ride the sway, release with the handle's analytic velocity
    plus the jump impulse; damage/death/completion clear the grab; Lumi's
    visual gains the `grab` state (see E3).
  - Acceptance: new `tests/test_grab_vine.gd` PASS (7 ok — the sway ride,
    momentum release, the dangling-ghost guards), run 3×;
    `test_lumi_anim` grows to 13 ok (E3 below).
- [x] **Round-5 west meadow mound** · owner: senior game developer · status: done
  - Scope: the ONE west addition the clearance audit allows — `MeadowMound`
    (span 1445–1615, crest 476 at 1530) over the flat `Ground` rect, clear of
    both MeadowHop walk-unders and every pinned west corridor; the
    `TerrainProfile` node lands with the level's west control rows.
  - Acceptance: `test_hills` grows to 7 ok (the mound walk-over, the Record5
    pickup over the rise, the profile table pinned); `test_level_flow`
    +1 placement pin.
- [x] **Round-5 east extension — zones 10–12 + Wonder Gate relocation** · owner: senior game developer · status: in-progress
  - Scope: three zones east of the gauntlet (6000…7620) — the Rolling Meadow
    (zone 10), the Canopy Climb (zone 11, the optional record route), the
    Long Chute (zone 12) — plus Checkpoint7/8/9 and Records10/11/12; the
    Wonder Gate moves east (5900 → 7540), so the completion baselines move
    with it and round-3's on-the-ledge gauntlet finale is superseded — the
    chute run is the new finale, recorded in the design doc the way round 3
    recorded the Perch's removal.
  - Acceptance: new `tests/test_hill_country.gd` PASS (12 ok — the gauntlet
    exit, the chutes, both flowers, the vine catch, the record sweeps, the
    Gap A walk-off, the spitter band, the flyer trace, the corridor audit;
    the (m) run-out finale joins at the gate-move task); `test_gauntlet` (d)
    genuinely rewrites (the sprint EXITS east, no completion);
    `test_completion` / `test_completion_trigger` / `test_level_flow` re-pin
    at the new bounds.
- [x] **Round-6 pits & gaps** · owner: senior game developer · status: done
  - Scope: the ground gains real fall-down holes — `TerrainProfile` grows gap
    rows that end a ground strip, `hill_terrain.gd` splits the one continuous
    polygon into span-separated shapes, and the terrain paint grows pit-wall
    rendering with depth shading; a fall is the existing KILL_Y flow — 1
    heart, respawn at the last lantern, never instant death (the user's
    2026-12-29 decision); every gap is audited against the pinned corridors
    and the gates' settle zones; the wide gaps get platform/vine/flower
    bridges so the level stays completable and exploration-friendly.
  - Acceptance: new `tests/test_pits.gd` PASS (the gap edge walk-off, the
    fall's heart + lantern respawn, the bridge crossing, no pinned corridor
    broken), run 3×; `test_hills` / `test_traversal` stay green.
- [ ] **Round-6 one-way leaf ledges** · owner: senior game developer · status: done
  - Scope: jump-through from below, land from above — new
    `scenes/platforms/leaf_ledge.tscn` (StaticBody2D, `one_way_collision`,
    the grove platforms' painterly style with a leaf-lip edge) for vertical
    play in the new zones and reworked climbs; drop-through is Down+Jump
    while standing on one (the jump is consumed, no delayed surprise —
    Down alone still ducks, the crouch stays honest); every ledge audited
    against the pinned trajectories.
  - Acceptance: new `tests/test_one_way.gd` PASS (pass-through from below,
    stand on top, drop-through via Down+Jump, side pass-through), run 3×;
    `test_player_movement` stays 5 ok.
- [ ] **Round-6 hopper critter** · owner: senior game developer · status: done
  - Scope: the second ground critter — a phase-locked hop-pause-hops cycle
    (absolute-phase, the moving-platform pattern; no per-frame randomness),
    readable wind-up squash before each hop; both kill verbs preserved
    (stomp with bounce, fireball with the ball spent), contact damage
    otherwise; shares the Brambling's squash/fade death.
  - Acceptance: new `tests/test_hopper.gd` PASS (the hop cycle's
    determinism, stomp kill with bounce, fireball kill, contact damage,
    no pinned corridor broken), run 3×.
- [ ] **Round-6 flyer critter** · owner: senior game developer · status: done
  - Scope: the vertical-lane threat — a critter on a phase-locked sine flight
    path (the absolute-phase idiom, deterministic bounds and period, never
    overlapping a pinned settle zone or the jump bands the gates rely on);
    both kill verbs preserved (stomp at its reachable dips, fireball
    anytime), contact damage otherwise; shared squash/fade death.
  - Acceptance: new `tests/test_flyer.gd` PASS (the flight path's
    determinism, stomp kill at the dip, fireball kill, contact damage),
    run 3×.
- [ ] **Round-6 spitter plant** · owner: senior game developer · status: done
  - Scope: the stationary threat — a bulb plant that lobs spore shots, only
    while the player is inside its trigger band (proximity-gated, no
    countdown clock; the wind-up squash → lob → settle cycle is
    touch-triggered, the crumbling-platform pattern); shots are one-heart
    hazards that despawn on ground contact; both kill verbs preserved
    (stomp, fireball), contact damage otherwise.
  - Acceptance: new `tests/test_spitter.gd` PASS (the trigger band gate, the
    wind-up telegraph, the lob arc, shot contact damage, stomp kill,
    fireball kill), run 3×.
- [ ] **Round-6 cracked walls — Strength's punch** · owner: senior game developer · status: done
  - Scope: the README's unbuilt Strength promise — new
    `scenes/props/cracked_wall.tscn` (StaticBody2D blocking optional side
    routes and record nooks, never the main path), breaks only while
    Strength is active (contact with the wall, boulder-push momentum
    welcome), painterly crack pattern, deterministic shatter via the
    dust-puff pattern; nothing heart-costly about the break.
  - Acceptance: new `tests/test_cracked_wall.gd` PASS (blocks without
    Strength, breaks with Strength, the break costs no heart, no pinned
    corridor broken), run 3×; `test_strength_puzzle` stays green.
- [ ] **Round-6 dew drops** · owner: senior game developer · status: in-progress
  - Scope: the moment-to-moment pickup — small dew-drop sparkles
    (`scenes/collectibles/dew_drop.tscn`) in trails and jump arcs along the
    level's flow, the genre's coin-analog; each collect plays the
    world-sings flourish (E4) and bumps a small HUD dew pill; hearts are
    NOT restored (they stay rare and kind); records stay the completion
    collectible — dew drops are pure flourish, gone until restart.
  - Acceptance: new `tests/test_dew_drops.gd` PASS (the pickup, the counter,
    a trail sweep, the restart reset), run 3×; `test_collectibles` /
    `test_completion` stay green.
- [ ] **Round-6 reactive world** · owner: senior game developer · status: todo
  - Scope: the world answers Lumi — running grass parts and springs back
    (the `ambient_grass` blades gain a bend-by-distance field), landing near
    flowers nods them and bursts a petal ring, walking through bushes
    releases petals, butterflies flee the approach, fireflies gather at
    lit lanterns; all deterministic, position/phase-locked, zero per-frame
    randomness; presentation-only — no gameplay state changes.
  - Acceptance: new `tests/test_reactive_world.gd` PASS (the grass part
    field, the landing nod, the petal burst, 3× determinism), run 3×; full
    suite green; smoke clean.

## E2 Painterly hero & world art pass

*Owner: senior graphic designer.* Painted PNGs are allowed under `assets/`
(plan-gate decision); paint sources stay outside the repo; `visuals/` is
never modified. Art is sourced from the existing concept set in `visuals/`
(execution-gate decision): usable regions are copied or cropped into
`assets/`, and `visuals/` itself stays `.gdignore`d and untouched.
Maps to README "Art pass".

- [ ] **Lumi painted character sheet** · owner: senior graphic designer · status: review
  - Scope: idle/run/jump/fall/land/push frames painted per
    `visuals/02-hero.png` (mustard beret, olive cloak, cream tunic, brown
    boots, chibi proportions); PNGs under the planned `assets/lumi/`
    directory; keep `scripts/lumi_visual.gd` as the code-drawn fallback.
  - Acceptance: Reviewer check — side-by-side with `visuals/02-hero.png`;
    headless suite still green (visuals only).
  - Landed: four frames cropped from the sheet (background flood-keyed,
    feathered, trimmed) into `assets/lumi/` — idle (hero stance, flopped to
    face right), run (mid-stride), jump (mid-leap), land (arms-raised).
    The sheet has no fall or push frames: fall maps to jump, push to run
    (documented in `scripts/lumi_visual.gd`). Sprite mode scales at 0.105
    with feet anchored to the capsule bottom; the code-drawn chibi remains
    as the automatic fallback when the PNGs are absent.
- [ ] **Painterly terrain tileset** · owner: senior graphic designer · status: review
  - Scope: replace the flat `scripts/terrain_visual.gd` rects with organic
    grass edges, tufts and moss per `visuals/01-gameplay.png`.
  - Acceptance: zero flat placeholder rects visible in level 01 (Reviewer
    check vs `visuals/01-gameplay.png`); `tests/test_level.gd` PASS.
  - Landed: `scripts/terrain_visual.gd` rewritten painterly — undulating
    sage grass lip with a deep-sage underline, three-blade tufts hanging
    over the edge (with golden highlights), earth body with depth bands,
    moss patches and stone specks. The concept set's gameplay mockups are
    busy collages with no clean croppable terrain strip, so the paint is
    code-drawn to the reference's sampled greens (`SAGE_DEEP` 3C4F2A,
    `TUFT_YELLOW` C1C158 added to `palette.gd`); detail is phase-locked to
    each platform's world position — deterministic, hand-placed feel.
    All five terrain users (main ground, three grove platforms, Bloomstone
    puzzle ground) get it from the one script.
  - Round-5 scope note: `scripts/terrain_visual.gd` gains the SLOPE mode
    (design-approved, `.opencode/design/round-5-hills/`) — a hill parent
    (`terrain` group + a real profile) paints as one continuous ribbon:
    rotated painted-strip runs and earth rows step down the normal, the
    grass lip, tufts, moss cascades and stone specks follow the slope
    angle, and chute faces read slick (combed tufts, `TUFT_YELLOW`
    fall-line streaks, emerald sheen). Every flat user answers the gate
    null and keeps the established look byte-identical; visual only, full
    suite green.
- [ ] **Parallax & sky kit** · owner: senior graphic designer · status: review
  - Scope: rolling haze-tinted hills, drifting clouds, soft gradient light
    per `visuals/pass-1-storybook/05-world.png`, replacing the two hard-edge
    `Polygon2D` hill layers.
  - Acceptance: Reviewer check vs `visuals/pass-1-storybook/05-world.png`;
    headless smoke clean.
  - Landed: `scripts/painted_hills.gd` replaces both `Polygon2D` hill
    layers — sine-sum ridge profiles (all wavelengths divide the band, so
    the hills wrap seamlessly under parallax mirroring), a warm haze glow
    along the ridge, an opaque body with translucent depth washes ramping
    toward the base, and a tree-line speckle (spacing divides the band
    exactly). The reference is a four-vignette collage with no croppable
    sky strip, so the paint is code-drawn to its style. The existing
    drifting clouds and gradient sky stay. Level smoke clean; screenshot
    probe confirms the tone ramp (A8BFA1 ridge → 64845F base).
- [ ] **Painted puzzle & pickup props** · owner: senior graphic designer · status: review
  - Scope: boulder, rune plinth, vine gate per
    `visuals/05-puzzle-strength.png`; wonder flowers per `visuals/04-wonders.png`;
    vinyl records with painted shine.
  - Acceptance: `tests/test_strength_puzzle.gd` PASS (behavior unchanged);
    Reviewer check vs the refs.
  - Landed: all five props repainted in code to the refs' sampled tones —
    boulder: warm earth stone (9E7C54) with lit crescent, depth band,
    weathering cracks and a moss size-cascade; plinth: carved warm-grey
    pedestal with a rune groove that fills gold when solved; vine gate:
    woven strand lattice (warp/weft crosshatch) with leaf clusters at the
    crossings and golden blossoms; wonder flower: layered petal crown
    (outer 6 + inner 5 ring), gradient heart, breathing glow and a phasing
    dew sparkle; vinyl: warm-black disc with groove rings, gold label with
    spin-mark, and a painted shine held world-fixed while the record spins.
    Both refs are busy collages — nothing croppable, so paint follows the
    sampled palette.
- [ ] **Rounded HUD skin** · owner: senior graphic designer · status: review
  - Scope: friendly rounded counter/countdown skin per README "UI stays
    minimal and rounded" — never gamey.
  - Acceptance: Reviewer check; `scripts/hud.gd` behavior unchanged; full
    suite green.
  - Landed: a shared rounded `StyleBoxFlat` (14px corners, warm cream at
    0.9 alpha, soft ink shadow, generous content margins) applied to both
    HUD labels via `theme_override_styles/normal`, with ink-dark font
    color — the counter and countdown now sit in friendly cream pills.
    Rides directly on the labels, so the node tree, `scripts/hud.gd`, and
    the `HUD/RecordLabel` test path are all untouched.
- [x] **Art asset contract** · owner: senior graphic designer · status: done
  - Scope: `docs/art-asset-contract.md` — per-area file layout, naming,
    dimensions, anchors, static-vs-strip, and the style language of the shared
    refs; the user paints PNG assets against this checked-in spec.
  - Acceptance: doc greps — every referenced script path real; every asset
    file named with a dimension and an anchor rule.
- [ ] **Painted Lumi set** · owner: senior graphic designer · status: todo
  - Scope: user-gated on `assets/lumi/` PNG delivery (eight states — the
    six of round 2 plus round 4's crouch + slide); per-file loader
    replaces the all-or-nothing one in `scripts/lumi_visual.gd`; the
    code-drawn chibi stays the zero-texture fallback. Until painted,
    crouch remaps to land.png and slide to run.png (the per-file loader's
    fallback).
  - Acceptance: `test_lumi_anim` PASS (11 ok at the round-4 merge —
    fall/push painted, their (g) conditionals passing; 13 once crouch +
    slide land); full suite green in sprite mode.
- [ ] **Painted terrain strips** · owner: senior graphic designer · status: todo
  - Scope: user-gated on `assets/terrain/{grass_strip,earth_tile}.png`; PNG
    mode in `scripts/terrain_visual.gd` with the painterly `_draw` as
    fallback; every terrain user picks it up from the one script.
  - Acceptance: full suite green; import + smoke clean; fallback branch
    preserved.
- [ ] **Painted backdrop layers** · owner: senior graphic designer · status: todo
  - Scope: user-gated on `assets/backdrop/{hills_far,hills_near,sky}.png`
    (band widths exactly 2000/2200 px for motion_mirroring); PNG mode in
    `scripts/painted_hills.gd` + new `scripts/sky_sprite.gd`; the code paint
    stays fallback.
  - Acceptance: `test_level_flow` PASS (23 ok post-delivery — both band-width
    checks); smoke clean.
- [ ] **Painted prop sprites** · owner: senior graphic designer · status: todo
  - Scope: user-gated on `assets/props/` (any subset); shared
    `scripts/painted_prop.gd` helper wired into the nine prop scripts; live
    effects stay code-drawn; missing props keep their code-drawn look.
  - Acceptance: full suite green in sprite mode (behavior + collision
    untouched); import + smoke clean.
- [x] **Round-3 ambient forest pass** · owner: senior graphic designer · status: done
  - Scope: the code-drawn answer to "still looking really empty" — ambient
    trees, background foliage, fireflies/butterflies, more cloud cover; all
    deterministic `_draw` scripts, phase-locked, zero per-frame randomness;
    painterly per `scripts/palette.gd` and the terrain style language.
  - Acceptance: full suite green; smoke clean; the ambience is deterministic
    (stable in headless runs).
- [x] **Round-3 interactive props — squash mushrooms, pushable pebbles** · owner: senior graphic designer · status: done
  - Scope: readable set dressing with light interaction — squash mushrooms
    (cosmetic squash + boing, NO bounce, no trajectory change) and pushable
    pebbles; placed off every pinned test trajectory.
  - Acceptance: full suite green (no pinned trajectory changes); smoke clean.
- [x] **Round-3 art contract addendum** · owner: senior graphic designer · status: done
  - Scope: append a "Round-3 addendum" to `docs/art-asset-contract.md` —
    paintable-later rows for every new visual (Brambling, bramble patch,
    checkpoint lantern, moving/crumbling platform, the ambience pieces) in
    the same table shape: file, canvas, anchor, what stays code-drawn.
  - Acceptance: doc greps — every new round-3 visual named with a dimension
    and an anchor rule; every referenced script path real.
- [ ] **Designed HUD pass** · owner: senior graphic designer · status: review
  - Scope: the approved `.opencode/design/hud/` pass ("the edges live") —
    records pill with a spinning vinyl icon and sage progress line, a drawn
    hearts row, a living wonder badge (kind motifs, breathe, one-shot Embers
    shoot hint), the spawn controls card, and the completion-card restyle.
  - Acceptance: `tests/test_collectibles.gd` PASS; `tests/test_hearts.gd`
    PASS (8 ok); `tests/test_completion.gd` PASS (13 ok); full suite green;
    import + smoke clean.
  - Landed: five code-drawn Control scripts (`scripts/record_icon.gd`,
    `scripts/hearts_row.gd`, `scripts/wonder_icon.gd`, `scripts/hint_card.gd`,
    `scripts/hud_flourish.gd`) on the design's §8 tree — RecordLabel keeps
    its Label path and gains the icon child, HeartsLabel stays as the hidden
    state mirror, WonderBadge wraps the existing WonderLabel, and the
    completion card arrives as a sibling behind the untouched `Center/VBox`
    label paths; all motion is deterministic sine/tween presentation behind
    one `REDUCED_MOTION` switch, palette-honest throughout (frost rides
    STONE_GREY, breeze SAGE_GREEN).
- [x] **Painterly-push sky — code wash fallback + gradient cleanup** · owner:
  senior graphic designer · status: done
  - Scope: grow the committed consumer `scripts/sky_sprite.gd` (already
    texture-swapping `assets/backdrop/sky.png` in `_ready()`) into the
    contract's painted-first `_draw()` shape with a painterly code wash as
    the fallback; the flat two-stop gradient dies — its warm stop at offset
    1.0 never rendered (the 1280×900 canvas at y −90 against the 1280×720
    viewport shows only offsets 0.10–0.90, which is why the fallback sky
    read flat grey-blue) — plus the viewport clear color and the contract
    sentence telling the consumer truth.
  - Acceptance: full suite green at the round-entry baselines; import +
    smoke clean; screenshot probes — painted sky unchanged, the fallback
    wash's cream transition at the painted PNG's horizon, no gap at KILL_Y
    extremes, no default-grey flash at scene load.
  - Landed: `scripts/sky_sprite.gd` is the painted-first `_draw()`
    consumer — `sky.png` drawn native 1:1 (the painter re-exported it to
    the contract's 1280×900; the earlier 1600×1067 draft is superseded),
    with the code wash as the automatic fallback: eighteen lerped bands on
    the measured row-mean ramp (#53A4E7 top → #FDF3BC horizon cream; warm
    crossing at 0.577 of the canvas — probed from the PNG, not assumed)
    plus two translucent warm strips. The scene gradient is deleted, the
    viewport clear color is the wash's top azure darkened 10%, and the
    contract sentence names the consumer. Static: one redraw at ready, no
    timers, zero per-frame work.
- [x] **Painterly-push palette retune — probe-sampled world greens** · owner:
  senior graphic designer · status: done
  - Scope: retune `scripts/palette.gd`'s world colors to the committed
    probe's sampled reference values
    (`.opencode/plans/wonderland-painterly-push/probe_palette.gd` — its
    printed output is each changed constant's documented source);
    hero/world split — `CLOAK_OLIVE` stays the hero cloak, world borrowers
    (tree crown tier, Brambling under-layer, gate weave, flora bushes,
    mushroom cap speck) repoint to the new emerald world constants;
    `INK_DARK` and the fire palette untouched; the hills' fallback washes
    follow (warm-cool separation inside the existing seamless ridge math —
    folded here).
  - Acceptance: full suite green; HUD contrast probe (the cream pill stays
    readable, ink text unchanged); before/after screenshot probes.
  - Landed: the probe won over the diagnosis — the reference's greens are
    darker, earthier and olive-gold (not the cooler/bluer emerald first
    assumed): `SAGE_GREEN` → #475C37 (green_mid), `SAGE_DEEP` → #364A26
    (the ground mass), `TUFT_YELLOW` → #869548 (the lit olive-gold band —
    the tufts were never lemon), `STONE_GREY` → #D7DBEC (the cool stone
    family), plus new `EMERALD_BRIGHT` #B9C38B, `FERN_DEEP` #273918 and
    `HONEY_ACCENT` #F8A878 — every constant's comment cites its probe row.
    World borrowers repointed (tree canopy crown, Brambling under-layer,
    gate weave, flora bushes, mushroom speck — `CLOAK_OLIVE` now hero-only
    in `lumi_visual.gd`); the hardcoded literal copies (boulder moss,
    gate weave dark, flower stem shadow, NearHills hill color) repointed
    to the constants; the hills' deep-wash lerp now targets `FERN_DEEP`.
    HUD contrast probed readable; painted world and full fallback world
    probed side-by-side.
- [x] **Painterly-push outline sweep** · owner: senior graphic designer ·
  status: done
  - Scope: the reference has zero hard outlines — dark rims on code-drawn
    paths become tone layering: the always-visible set first (flora stone
    speck, unlit torch/lantern flame dots), then the fallback-only set
    (terrain grass lip underline, pebble pupil, thorn/bramble/Brambling
    crown spikes → deep-fern tones). Face features (the chibi's and
    Brambling's eye dots) and HUD ink text stay.
  - Acceptance: full suite green; probes of torch and lantern stands in
    BOTH lit and unlit states, normal + force-fallback, before/after.
  - Landed: every ink rim on the kill list is gone — the unlit flame dots
    and cup shadows on torch/lantern (always-rendering, the
    always-visible tells) are warm boot-brown shadow tones; the flora
    stone speck and pebble pupil are stone-shade dots; the thorn/bramble
    spikes and Brambling crown are `FERN_DEEP` deep-fern vegetation; the
    terrain's grass-lip underline stroke became a translucent
    `SAGE_DEEP` tone band (no `draw_polyline` left in the script). The
    Brambling's two eye dots and HUD ink text stay untouched. Probed in
    painted and force-fallback worlds, lit and unlit states.
- [x] **Painterly-push organic fallback trees** · owner: senior graphic
  designer · status: done
  - Scope: fallback-only quality pass on `scripts/ambient_trees.gd` — the
    geometric code canopy becomes asymmetric multi-lobe shapes with tone
    layers and gnarled tapering trunks, no outline strokes; the painted
    branch (`tree.png`) stays byte-identical; the drawn envelope stays
    within ±20% of the painted footprint.
  - Acceptance: full suite green; force-fallback probes before/after;
    painted-mode crops unchanged.
  - Landed: the fallback treeline reads organic — five to seven
    hash-scattered lobes per canopy in the reference's tone language (the
    mid green forms the silhouette, the deep tone reads as underside
    shadow sunk low, the bright tone is a sun-side crown; a translucent
    sun-wash gives the directional light), and the trunk is a filled
    tapering quad-strip polygon with hash-driven leans (never the
    near-zero leans a bare sin() lands), a root flare, a bark streak and
    a knot. Zero outline strokes, zero `INK_DARK`; every variation from
    the position-locked `_hash` idiom — deterministic. Probed in the
    force-fallback world: asymmetric silhouettes, continuous taper, no
    rims; the painted branch's diff is byte-identical and the painted
    crop is unchanged.
- [ ] **Round-5 ambient density extension** · owner: senior graphic designer · status: todo
  - Scope: the round-3 pass (ambient forest + interactive props) EXTENDS —
    the dressing follows the terrain profile (`TerrainProfile.ground_top_at`
    with the flat-500 fallback), the new zones fill in, the ambient counts
    grow east to x=7620 (bands, butterflies/fireflies, clouds, petals) and
    `SquashMushroom5/6` + `PushablePebble5/6` land on the new flat shelves;
    all deterministic `_draw`, phase-locked, position-locked hashes.
  - Acceptance: full suite green (dressing is never pinned); import + smoke
    clean; side-by-side user QA vs `visuals/01-gameplay.png`.
- [ ] **Round-5 art contract addendum** · owner: senior graphic designer · status: todo
  - Scope: a "Round-5 addendum" to `docs/art-asset-contract.md` —
    paintable-later rows for every new visual (bounce flower, grab vine,
    the terrain slope-reuse note, Lumi's grab remap) in the same table
    shape; the delivery checklist grows; nothing lands this round.
    Round 6 (combined) extends the same addendum with its new visuals —
    pit walls, the hopper, the flyer, the spitter plant + its spore shot,
    the dew drop, the cracked wall, the leaf ledge, and the reactive
    flora responses.
  - Acceptance: doc greps — every new round-5 visual named with a canvas and
    an anchor rule; every referenced script path real.

## E3 Motion & juice pass

*Owner: senior motion designer.* The README's "world that's alive" +
gamefeel ethos, layered onto the shipped systems. Complements the README
"Art pass" bullet.

- [ ] **Lumi animation state machine** · owner: senior motion designer · status: review
  - Scope: idle/run/jump/fall/land/push states driven off the existing
    `jumped`/`landed` signal seams in `scripts/player.gd`; squash & stretch
    stays. Round 4 appends crouch/slide to the state list (polled off the
    player's new `is_crouched`/`is_sliding`, priority above push). Round 5
    appends the `grab` state at the head of the priority chain
    (grab > airborne > push > run > idle — a grabbed Lumi hangs off the
    floor, so an airborne-first chain would swallow the pose), painted
    remap `grab → jump.png` until painted.
  - Acceptance: `-s res://tests/test_<lumi_anim>.gd` prints its PASS line
    (11 ok at the round-4 merge — round 4's (e) crouch check also pins
    the painted path active via the `LumiSprite != null` assertion, and
    (g)'s delivered-frame conditionals pass for the painted fall/push;
    the state checks alone pass in either visual mode; 13 ok with round
    5's grab check — the tree runs 13: round 4's task-4 checks, the
    user's painted fall/push/run-strip checks, and round 5's grab-hang
    check);
    Reviewer check — chunky, expressive, squash & stretch everywhere.
- [ ] **Dust & sparkle feedback** · owner: senior motion designer · status: review
  - Scope: landing dust puffs, pickup sparkles, wonder-pickup burst.
  - Acceptance: Reviewer check; headless smoke clean.
- [ ] **Ambient world motion** · owner: senior motion designer · status: review
  - Scope: swaying grass and flowers, drifting clouds, floating petals per
    `visuals/01-gameplay.png`. Round 5 joins the grab-vine sway and the
    chute-ride feel to this item's motion pass.
  - Acceptance: Reviewer check; headless smoke clean.
- [ ] **Camera feel & parallax tuning** · owner: senior motion designer · status: review
  - Scope: smoothing, gentle look-ahead, parallax scales tuned to the new
    painted layers.
  - Acceptance: `tests/test_level.gd` PASS; Reviewer check.
  - Landed: smoothing stays on (speed 6.0), a facing look-ahead eases the
    view ahead (scripts/camera.gd, 60px at ~3/s), and the parallax depth
    stack is sky 0 → clouds 0.12 → far hills 0.2 → near hills 0.4.

## E4 Lofi audio & soundscape

*Owner: senior acoustic designer.* Procedural first, produced lofi loop
swapped in before sign-off (plan-gate decision). Maps to README "Lofi
soundtrack loop + ambient layer". Mood ref: `visuals/09-night-lofi.png`.

- [ ] **Procedural lofi loop** · owner: senior acoustic designer · status: review
  - Scope: dusty piano chords, soft drums, vinyl crackle looping cleanly;
    extends `scripts/audio.gd`.
  - Acceptance: headless smoke clean; Reviewer check — loop is seamless and
    relaxing.
- [ ] **Ambience layer** · owner: senior acoustic designer · status: review
  - Scope: wind, birdsong, brook per the design doc's zone audio beats,
    layered under the beat.
  - Acceptance: Reviewer check; headless smoke clean.
- [ ] **Movement SFX** · owner: senior acoustic designer · status: review
  - Scope: footsteps, jump, land — soft, never shrill.
  - Acceptance: `tests/test_player_movement.gd` PASS (behavior unchanged);
    Reviewer check.
- [ ] **Puzzle & diegetic cue polish** · owner: senior acoustic designer · status: review
  - Scope: boulder rumble, rune chime, gate creak, fireball whoosh, flame
    crackle, completion flourish — the world sings with you (README Audio).
  - Acceptance: full suite green; Reviewer check.
- [ ] **Mix pass + produced loop swap** · owner: senior acoustic designer · status: todo
  - Scope: balance music/ambience/SFX levels; swap in the produced lofi
    loop (audio binaries allowed like PNGs).
  - Acceptance: Reviewer check — mix reads clearly on laptop speakers; full
    suite green.
  - State: the procedural mix is balanced in code (music −3 dB, ambience
    −8 dB, per-sample gains on every one-shot). The produced loop swap is
    blocked until the produced audio file lands under `assets/`.
- [x] **Round-3 damage & checkpoint cues** · owner: senior acoustic designer · status: done
  - Scope: hurt, death, checkpoint-lantern, and Brambling cues via
    `scripts/audio.gd`'s procedural builder pattern, folded into the feature
    tasks; flips when all four cues exist (the Brambling task).
  - Acceptance: full suite green; smoke clean; Reviewer check — the cues read
    softly, never shrill.
- [x] **Round-5 traversal cues** · owner: senior acoustic designer · status: done
  - Scope: the round's traversal sounds — the chute hiss is ONE new stream
    (`play_slide` via the existing `_build_whoosh` builder), fired once on
    boarding; the bounce reuses `play_boing`, the vine grab reuses
    `play_creak`, and the release plays the existing jump cue. Soft, never
    shrill; headless runs are silent by the Dummy driver. Round 6 (combined)
    joins its cues here: the dew-drop chime (the world-sings flourish
    family), the spitter's wind-up + lob, the cracked-wall crumble, the
    pit-fall whoosh, and the hopper/flyer presence cues.
  - Acceptance: flips at the chute task (E1's item — `play_slide` exists);
    full suite green; smoke clean; Reviewer check.

## E5 MVP loop gates

*Owner: senior game developer.* Settled at the plan gate: the `in` items are
MVP, the `out` items are the single source for that work (the post-MVP
backlog references them, it does not duplicate them). No README roadmap
bullet yet.

- [x] **Completion overlay** · owner: senior game developer · status: done · mvp: in
  - Scope: CanvasLayer overlay on level completion — run time (new timer in
    `scripts/game_state.gd`), records x/5, restart prompt, per the design
    doc's Completion criteria.
  - Acceptance: `-s res://tests/test_<completion>.gd` prints its PASS line —
    overlay shows on trigger, counters correct.
- [x] **Restart action** · owner: senior game developer · status: done · mvp: in
  - Scope: R restarts level 01 from the overlay — scene reload, GameState
    counters reset.
  - Acceptance: same `-s res://tests/test_<completion>.gd` run — restart
    section passes; a fresh run completes again.
- [ ] **Title screen** · owner: senior game developer · status: todo · mvp: out
  - Scope: title/start screen with the key-art mood of
    `visuals/03-key-art.png`. Deferred post-MVP.
  - Acceptance: (post-MVP) boots straight into level 01 remains the MVP behavior.
- [ ] **Pause** · owner: senior game developer · status: todo · mvp: out
  - Scope: pause menu (Esc). Deferred post-MVP.
  - Acceptance: (post-MVP) no pause in the MVP slice.

## E6 Wonder of Embers area in level 01

*Cross-role epic.* Mechanics per `.opencode/plans/wonderland-embers/plan.md`
(Bloomstone Path); spec is `docs/level-01-design.md` Zone 4. This pulls the
README's Embers step into the MVP slice (plan-gate decision) — Frost/Breeze
stay post-MVP. Maps to README "Wonder of Embers + fireball/torch puzzles".

- [x] **Embers flower & fireball** · owner: senior game developer · status: done
  - Scope: parametrize `scripts/wonder_flower.gd` by kind; straight-flying
    Area2D fireball (420 px/s, 1.2s lifetime); `shoot` input (F / gamepad
    right shoulder — the plan-gate binding choice).
  - Acceptance: `-s res://tests/test_wonder.gd` (both flower kinds),
    `-s res://tests/test_<fireball>.gd`, `-s res://tests/test_<shoot>.gd`
    print their PASS lines.
- [x] **Bloomstone Path assembly** · owner: senior game developer · status: done
  - Scope: thorn-vine gate + torch stands + assembly at (2750, 0) with
    ground 2700…3600, `EmbersFlower` at (2900, 464), Record4 at (3310, 460),
    per the design doc Zone 4.
  - Acceptance: `-s res://tests/test_<embers_puzzle>.gd` prints its PASS
    line; placements match the design doc.
- [ ] **Painted Embers props** · owner: senior graphic designer · status: review
  - Scope: crimson Embers flower, fireball, torch stands, thorn-vine gate
    per `visuals/06-puzzle-embers.png` (crimson, dark orange, flame gold).
  - Acceptance: Reviewer check vs `visuals/06-puzzle-embers.png`; behavior
    tests still green.
  - Landed: the props already paint to the ref's exact palette — fireball
    (translucent crimson halo, dark-orange mid, flame-gold core, flicker),
    thorn-vine gate (three sinuous bramble strands, dark thorn spikes,
    ember dots hinting it burns), torch stands (stone pedestal with moss,
    lantern cup, flickering gold flame), and the Embers flower (crimson
    layered petal crown, flame-gold gradient heart) upgraded with the E2
    flower pass. Staged now rather than at its E6 landing.
- [ ] **Fire motion & particles** · owner: senior motion designer · status: review
  - Scope: flame flicker, the burn-away moment of the thorn gate, torch glow
    wobble.
  - Acceptance: Reviewer check; headless smoke clean.
- [ ] **Embers SFX** · owner: senior acoustic designer · status: review
  - Scope: fireball whoosh, flame crackle, torch-light cue. Landed with the
    embers tasks — the torch-light cue reuses the flame crackle (the embers
    plan's deliberate reuse decision, not a distinct chime).
  - Acceptance: full suite green; Reviewer check.

## E7 MVP review & sign-off

*Owner: senior game developer (lead); all four roles review.* Maps to README
"Vertical slice".

- [x] **Full verification sweep** · owner: senior game developer · status: done
  - Scope: every test under `tests/` plus the new ones, level smoke, and a
    frame-rate check.
  - Acceptance: all runs exit 0 printing their PASS lines with zero
    `SCRIPT ERROR`/`ERROR:` in the logs; stable 60 fps.
  - Verified: all 13 tests exit 0 with PASS lines and zero errors (76 ok-lines
    total); the main smoke and level scene run clean at `--fixed-fps 60`.
    Headless runs pin the fixed timestep, not wall-clock render speed —
    on-screen 60 fps rides with the user playtest checklist item below.
- [ ] **Style consistency review** · owner: senior game developer · status: review
  - Scope: side-by-side of the running level against `visuals/` — hero,
    world, motion, audio; each role signs off its remit; findings become new
    items in E1–E4 (they intentionally start `todo`, not `review`).
  - Acceptance: Reviewer check — four-role sign-off recorded here (statuses
    flipped to `done` with the sign-off commit).
  - Findings (2026-12-28 review): (1) the art still reads far from
    `visuals/` — every area needs several iterations; resolution: the user
    paints PNG assets against the E2 art-path contract, with the code-drawn
    art as automatic fallback. (2) the level is too easy and too short;
    resolution: the E1 east-extension items — four zones, four more
    records, harder. The four-role sign-off lands after round 2.
  - Round-3 findings (2026-12-28 playtest): (1) "still looking really empty" —
    resolution: the E2 Round-3 ambient forest pass + interactive props, with
    the user's painted-PNG path unchanged (E2's four painted items stay
    user-gated). (2) "not very difficult at all" — resolution: the E1
    Round-3 systems and zone reworks. (3) the user's decisions "effects
    shouldn't have a time limit" and "no timers at all" — the wonder windows
    and every clock are removed entirely; README's vision line reworded to
    match. The four-role sign-off lands after round 3.
  - Painterly-push findings (2026-12-28 screenshot review): "still the
    graphics don't fit" against `visuals/01-gameplay.png` — diagnosis: the
    fallback sky read flat grey-blue because the committed gradient's warm
    stop (offset 1.0) sits below the 720p viewport (only offsets 0.10–0.90
    show); the code palette's greens read muted against the reference's
    sampled dark-to-lit spread; dark outline strokes are the loudest
    "vector vs painted" tell. Resolution: two tracks — this code painterly
    push (E2's four Painterly-push items: sky code-wash fallback + gradient
    cleanup, probe-sampled palette retune, outline sweep, organic fallback
    trees) plus the user's ongoing PNG painting per
    `docs/art-asset-contract.md`, wired on arrival. The four-role sign-off
    lands after the painterly-push round.
- Round-6 findings (2026-12-29 playtest): "we need more elements — areas
  where the character can fall down, flowers, other block elements; look at
  what most jump and run games support; it must be much more dynamic."
  Resolution: the E1 Round-6 dynamism pass (pits & gaps — reversing the
  round-3 no-pits decision per the user's 1-heart + lantern-respawn answer,
  one-way leaf ledges, the hopper/flyer/spitter trio, Strength-cracked
  walls, dew drops, the reactive world) executed as ONE combined round with
  round 5's remainder, per the user's scope decision. The four-role
  sign-off lands after round 6.
- [ ] **Playtest checklist + README ticks** · owner: senior game developer · status: todo
  - Scope: fresh-eyes playtest per the design doc's Completion criteria;
    tick the README roadmap boxes that the slice actually ships.
  - Acceptance: README roadmap checkboxes updated in the same commit; full
    suite green.

## Post-MVP backlog

- Wonder of Frost & Wonder of Breeze (`visuals/04-wonders.png`).
- Demo: 3–5 levels with 2–3 wonders (README Roadmap).
- Save system.
- Title screen & pause — see E5's `mvp: out` items (single source).
- Web export build (preset configured; export templates not downloaded).
- Night-zone audio mood (`visuals/09-night-lofi.png`).
- Gate sequence-break hardening — a strength-pushed boulder parked at a
  closed gate can act as a step over it. Harmless for MVP (completion
  deliberately checks no puzzle state); revisit if gates must be absolute.
- Crouch-gated level geometry — duck tunnels. The round-4 crouch capsule
  fits 21–31 px gaps; today only the accidental StepsP1 underside (Zone 6,
  27 px) passes crouch-only — deliberate duck tunnels are future level work
  (the pending Zone-6 rework decides whether to embrace that lane or wall
  it).

## Epic → README roadmap traceability

| Epic | README roadmap bullet |
| ---- | --------------------- |
| E1 | Vertical slice |
| E2 | Art pass |
| E3 | Art pass (motion complements it; gamefeel ethos from the Vision) |
| E4 | Lofi soundtrack loop + ambient layer |
| E5 | — |
| E6 | Wonder of Embers + fireball/torch puzzles |
| E7 | Vertical slice |
