# Level 01 — The Garden of Wonders 🌸 (design)

> Detailed design for the first MVP vertical slice. This doc is the spec that
> epic E1 implements; the Zone 4 Embers passage follows the mechanics settled
> in `.opencode/plans/wonderland-embers/plan.md` (the "Bloomstone Path"), the
> round-2 east extension (zones 6–9) follows
> `.opencode/plans/wonderland-round-2/plan.md`, the round-3 difficulty and
> density pass follows `.opencode/plans/wonderland-round-3/plan.md`, the
> round-5 variety pass (zones 10–12 — hills, chutes, bounce flowers,
> grab-vines) follows `.opencode/plans/wonderland-round-5/plan.md` (its
> unexecuted remainder rides round 6), and the round-6 dynamism pass — ONE
> combined round adding pits & gaps, one-way leaf ledges, the
> hopper/flyer/spitter critter trio, Strength-cracked walls, dew drops and
> the reactive world in zone 13 — follows
> `.opencode/plans/wonderland-round-6/plan.md`.
> Placements use the live geometry of `scenes/levels/level_01.tscn` on branch
> `add-wonderland`. Planned nodes are described by role — no file paths exist
> for them yet.

## Overview

**Intent.** Level 01 is the MVP test bed: one complete, polished slice that
exercises every pillar — gamefeel platforming, a Strength puzzle, a small
Embers puzzle, vinyl collectibles, and the level-complete loop — in the
painterly storybook style of `visuals/` once the art pass (epic E2) lands.
Round 2 answered "too easy, too short" with four more zones east. Round 3
answers the 2026-12-28 playtest findings — "still looking really empty" and
"not very difficult at all" — with real stakes on the critical path: hearts
and hazards, checkpoint lanterns, the Brambling enemy, moving and crumbling
platforms, an order-chain torch door, and a finale gauntlet; plus a
code-drawn ambient forest pass and interactive props for density.

**Round 5 (the variety pass).** The 2026-12-28 playtest reports the level
"still a bit short and empty and doesn't have a lot of different elements"
— round 5 answers with **four new element families** woven through the
world: **rolling hills terrain** (the flat y=500 run finally rolls — one
audited west mound plus a whole east extension of berms, plateaus and
ridges, all additive so no pinned flat number moves), **slide-down chute
roads** (deterministic friction physics, zero clocks), **springy bounce
flowers + swaying grab-vines** (the README's platforming promise — "springy
flowers that bounce you across gaps", "swaying vines" — delivered as the
sanctioned way past rises the jump band forbids), and the **ambient forest
density extension** (the round-3 pass grows east and onto the hills). The
three new zones sit **east of the gauntlet** (6000…7620): the Rolling
Meadow (10), the Canopy Climb (11) and the Long Chute (12) — and the
**Wonder Gate moves east with them** (5900 → 7540, records 9 → 12), so the
gauntlet becomes the late-run challenge and the chute run is the new
finale. One honest supersession comes with the move: round 3 pinned
completion firing ON Crumble9 (the gate band overlapped the ledge); the
band no longer does, so that pin is superseded — the sprint exits the
gauntlet east and completion fires on the flat run-out at x≈7530 (see
Completion criteria). *(Round 6 supersedes these numbers before they
landed — the gate moves once, to (8340, 400), records 9 → 13; see the
round-6 paragraph below.)*

**Round 6 (the dynamism pass).** The 2026-12-29 playtest asks for "more
elements — areas where the character can fall down, flowers, other block
elements; look at what most jump and run games support; it must be much
more dynamic." Round 6 answers as **ONE combined round** (user decision)
that absorbs round 5's unexecuted remainder (chute roads, bounce flowers,
grab-vines, the west mound, zones 10–12 + the Wonder Gate relocation, the
ambient density extension, the art addendum) and adds the **eight new
element families** recorded in EPICS: **pits & gaps** (round 3's "no
pits" decision reversed by the user's 2026-12-29 decision — a fall costs
1 heart and respawns at the last lantern, the existing KILL_Y flow),
**one-way leaf ledges** (jump-through from below, drop-through via
Down+Jump), the **hopper**, the **flyer** and the **spitter plant** (the
critter trio — the Brambling's contract, both kill verbs everywhere),
**Strength-cracked walls** (the README's unbuilt "punch through cracked
walls"), **dew drops** (the coin-analog — trails of pickups that make
the world sing), and the **reactive world** (grass parts, flowers nod,
bushes burst, butterflies flee, fireflies gather). Everything new lands
in a fresh east zone — **zone 13, The Sunken Hollow (7620…8400)** — plus
an audited set of west placements (the mound, `Hopper2`, the dew
trails), with the **Wonder Gate's final move to (8340, 400)** carrying
all the completion churn once.

**Two user decisions shape round 3.** Wonders are **permanent** — they last
until replaced, death, or restart; there is no countdown anywhere. And **no
timers at all**: no torch burn-out, no clocks of any kind.

**No clocks (interpretation note).** The moving platforms' sine phase and
the crumbling ledges' touch→shake→regen cycles are platforming physics, not
countdown clocks — they stay, and no later pass "fixes" them. Round 5's
additions ride the same ruling: the vine's sway is the moving platform's
absolute-phase sine, and the chute's slide is friction — neither is a
clock. Round 6's additions ride it too: the hopper's pause→wind-up→hop
and the spitter's wind-up→lob→settle are touch/phase-triggered state
cycles (the crumbling-platform pattern), the flyer rides the
absolute-phase sine idiom, and the reactive world's terms are pure
per-frame functions — no countdowns anywhere.

**Target playtime.** ~16–22 min for a first run, ~9–12 min on a repeat run.

**Flow.** Wander east from a cozy meadow, hop up a petal grove, earn the
Wonder of Strength to wake the Garden Gatekeeper, earn the Wonder of Embers
to burn through the Bloomstone Path, climb the Tinderwood ferry and its
crumbling ledge, pass the Twin Gates' guarded approach, light the Lantern
Hollow's torch chain in order, run the Long Meadow gauntlet, roll east over
the meadow's hills and ride its gentle chute, bounce and vine-swing the
optional canopy, ride the Long Chute down to its run-out, hop the Sunken
Hollow's teaching pit, leaf-ledge its wide gap past the critter trio,
punch the cracked wall for the dew hoard, then step through the Wonder Gate
to finish.

**How it's tested.**

- Headless suite: the tests under `tests/` (twenty-six today; round 3
  added `test_hearts.gd`, `test_checkpoints.gd`, `test_brambling.gd`,
  `test_brambles.gd`, `test_moving_platform.gd`, `test_crumbling.gd`,
  `test_torch_chain.gd`, `test_gauntlet.gd` — genuinely rewriting
  `test_traversal.gd` for the ferry route, `test_lantern_door.gd` for the
  order chain, and `test_wonder.gd`'s expiry check as the switching check;
  round 4 added `test_crouch_slide.gd`, and round 5's landed hills task
  added `test_hills.gd`), run as
  `-s res://tests/test_<topic>.gd` — PASS-line greps with
  `SCRIPT ERROR`/`ERROR:` excluded (headless exits 0 even on script errors).
  Round 6 — ONE combined round absorbing round 5's remainder (user
  decision) — adds twelve new suites (thirty-eight files at round end):
  - `test_chute.gd` (round 5's remainder)
  - `test_bounce_flower.gd` (round 5's remainder)
  - `test_grab_vine.gd` (round 5's remainder)
  - `test_hill_country.gd` (round 5's remainder)
  - `test_pits.gd` (round 6)
  - `test_one_way.gd` (round 6)
  - `test_hopper.gd` (round 6)
  - `test_flyer.gd` (round 6)
  - `test_spitter.gd` (round 6)
  - `test_cracked_wall.gd` (round 6)
  - `test_dew_drops.gd` (round 6)
  - `test_reactive_world.gd` (round 6)

  The genuine rewrites all ride the Wonder Gate's single move to
  (8340, 400): `test_gauntlet.gd`'s (d) (the sprint exits the gauntlet
  east onto the flat shelf, no completion), `test_completion.gd` (the
  moved corridor and the 13-record totals), `test_completion_trigger.gd`
  (the new teleport and east-edge bound), `test_level_flow.gd` (the new
  placement pins and record count) and `test_lumi_anim.gd` (+1 for the
  grab state, 12 → 13). `test_player_movement.gd`'s five pins stay: the
  chute, grab and leaf-ledge seams are floor- and input-gated, dormant on
  ordinary ground.
- By eye: side-by-side against the zone art refs below; final sign-off in
  epic E7 with all four senior roles.
- Feel: the playtest checklist tracked in EPICS.md (E7).

## Zone map

| Zone | Name | x-range | Purpose |
| ---- | ---- | ------- | ------- |
| 1 | Intro Meadow | −100…320 | Safe first steps, world-alive mood, sightline east |
| 2 | Petal Grove | 320…950 | Teach jump feel, first records |
| 3 | Garden Gatekeeper | 950…2600 | Strength wonder, the main puzzle, first stakes |
| 4 | Bloomstone Path | 2600…3400 | Embers wonder, hazards under the puzzle |
| 5 | Grove Vista | 3400…3600 | Breather at the intro's east edge, sightline up the Steps |
| 6 | Tinderwood Steps | 3600…4300 | Precision ascent — ferry and crumbling ledge |
| 7 | The Twin Gates | 4300…5000 | Guarded approach, then the sequential double gate |
| 8 | Lantern Hollow | 5000…5600 | Order-chain torch door, two flowers |
| 9 | The Long Meadow | 5600…6000 | The gauntlet — the late-run challenge, no longer the finale (round 5) |
| 10 | The Rolling Meadow | 6000…6640 | Rolling hills + the gentle teaching chute; the flower-required plateau and Record10 |
| 11 | The Canopy Climb | 6640…7080 | The optional record route — bounce up, ride the vine, land the canopy (Record11) |
| 12 | The Long Chute | 7080…7620 | The penultimate beat — the big chute ride, the run-out east (round 6 hands the finale to zone 13) |
| 13 | The Sunken Hollow | 7620…8400 | The dynamism zone — the teaching pit, the leaf-ledge bridge over the wide gap, the critter trio, the cracked-wall dew nook, the Wonder Gate finale (round 6) |

**Ground geometry (load-bearing).** The main ground of
`scenes/levels/level_01.tscn` spans x −100…3100, top y=500; the Gatekeeper's
own puzzle ground spans 2100…2800 and the Bloomstone Path's spans 2700…3600,
both at the same top. Round 2 added the `EastGround` (2500×120 at (4750, 560))
spanning 3500…6000, overlapping the Bloomstone ground's last 100px at the
same top. Round 5 extends east with `EastGround2` (hill_terrain,
5900…7620), overlapping `EastGround`'s last 100 px flat-on-flat, and
round 6 adds `EastGround3` (hill_terrain, 7620…8400), overlapping
`EastGround2`'s flat run-out flat-on-flat — every ground pair still
overlaps; no exact abutment seam exists for the capsule to catch.
Playable ground is x −100…8400. **Round 5's hills are additive** —
mounds, plateaus and ridges sit ON the flat base as `hill_terrain` bodies
built from const control-point profiles, so no pinned flat number moves:
the one west mound is `MeadowMound` (1445–1615, crest 476 at 1530), in the
first of only two genuinely free west stretches — the other is 1770–1900,
between `MeadowHop2`'s east edge and the StrengthFlower, `Hopper2`'s home
(round 6; every other west stretch is pinned — the spawn shelf, the
critter patrols, the patch bands, the walk-under platforms, the fireball
corridors, the checkpoint/heart teleports); east of the gauntlet the
rolling `EastGround2` profile plus `MeadowPlateau`, the two canopy
plateaus and `ChuteRidge` carry the variety, and `EastGround3` carries
the Hollow. **Round 6 reverses round 3's "no pits"** (the user's
2026-12-29 playtest decision): the ground gains real fall-down holes —
span-split terrain, not new bodies, so a pit fall is the existing KILL_Y
flow (1 heart, respawn at the last lantern, never instant death). **No
gap west of 7760** — carving the west would gamble every pinned corridor;
the audit is the record: the only gaps are the Hollow's Gap A
(7760–7830) and Gap B (7950–8080), the dressing scripts skip gap x's,
`ground_top_at` clamps inside a gap to the west edge's top, and Gap B's
leaf-ledge bridge keeps the level completable. The west end (x < −100)
and the east end (x > 8400, unreachable past the full-height completion
trigger at the gate band) remain fall edges; every fall — pit or edge —
costs one heart and respawns at the last touched checkpoint lantern
(see Hearts & checkpoints).

## Hearts, checkpoints & hazards (round 3)

- **Hearts**: Lumi has 3. The HUD shows a "Hearts: 3" rounded pill beside
  the records pill (text, not glyphs — the ♥ glyph is a default-font
  coverage risk on the web path). Damage sources: bramble patches, critter
  contact (the Brambling — plus, in round 6, the hopper, the flyer and the
  spitter plant), the spitter's spore shots (round 6), and fall-outs
  (edges and pits alike).
- **Damage**: one heart lost, 1.0 s of i-frames, and a knockback away from
  the damage source (`scripts/player.gd` — no movement-tuning changes; the
  pinned movement tests stay untouched).
- **Death**: at 0 hearts, the death sequence (fade + respawn) restores
  Lumi at the last touched lantern with 3 hearts. Dying is the full reset
  — intended; it costs a moment, never progress: records, dew tallies,
  gate progress, and torch progress all survive death — and a shattered
  cracked wall stays shattered (round 6).
- **Checkpoint lanterns**: eleven wayshrine lanterns — an unlit post
  lantern that blooms warm on touch — placed eastward along the run (six
  through round 4; round 5's Checkpoint7/8/9 east of the gauntlet, each
  on a flat shelf so the post's ground contact reads true; round 6's
  Checkpoint10/11 flanking the Sunken Hollow's gaps, their respawn
  markers on solid ground — 10's at 7611 on the chute run-out west of
  Gap A, 11's at 8091 east of Gap B's lip — so both respawn walks
  re-touch their lanterns). Touching one
  refills hearts and moves the respawn point (only eastward — re-touching
  an earlier lantern never moves it back). Fall-outs (KILL_Y) cost one
  heart and respawn at the last touched lantern, or at the spawn if none
  has been touched yet. The lantern's respawn marker sits 34 px west of
  the post — deliberately outside the lantern's r-18 trigger circle, so a
  respawn teleport can never read as a fresh touch (refills happen only
  when the player deliberately walks in).
- **Wonder-flower regrow**: flowers are no longer single-use — on death the
  level re-instantiates any picked flower (the level snapshots every
  `WonderFlower` child at `_ready`), so re-acquisition is always possible.
  This is the reversal of the old post-MVP soft-checkpoints decision.
- **Hazards**: permanent on-ground bramble patches — dark bramble tangles
  with thorn spikes, `Area2D` damage zones. Not burnable (fireballs pass
  through — they are not the thorn gate's `thorns` group); never fade or
  regrow; the jump-over is always available (a 60-wide patch against ~99px
  of flat jump range). The wide BrambleField (90) is jumpable only at a
  perfect full-speed takeoff — the platform chain above it is the reliable
  no-damage route.

**Difficulty curve (the ramp lives on the critical path):**

| Zone | Stakes | What round 3 adds |
| ---- | ------ | ----------------- |
| 1–2 | none — tutorial | nothing (gentle stays gentle) |
| 3 | first hazards | Brambles1 (jumpable), Brambling1 under a hop platform (the stomp perch), Checkpoint1 |
| 4 | hazards under the puzzle | Brambles2 before the thorn gate, two critters, a hop platform, Checkpoint2 |
| 5 | breather | nothing |
| 6 | precision | Ferry1 (a moving platform) replaces StepsP2; Crumble1 (a crumbling ledge) replaces StepsP3; the crumble is the descent; Checkpoint3 |
| 7 | guarded approach | Brambling4 patrols the approach corridor; Checkpoint4 before the sequential puzzle |
| 8 | puzzle depth | the order-chain torch door (no timers); Checkpoint5 |
| 9 | the gauntlet | BrambleField with a riding critter, GauntletElevator, Crumble9, the finale sprint; Checkpoint6 |

The enemy/patch distribution is honest about the pinned headless corridors:
the Hollow's torch flight lanes and the completion corridor (5770–5900
through round 4; round 6 moves it east with the Wonder Gate — the Sunken
Hollow's flat 8270–8400) are structurally critter-free; late-ramp
difficulty grows through precision, the order chain, and the gauntlet
rather than enemy count. Round 5 adds no enemies or hazards anywhere (the
plan gate settled it): zones 10–12's variety is terrain and traversal —
the hills, the chutes, the bounce flower and the vine. **Round 6 is the
dynamism pass** — the pits, the critter trio and the spore shots live in
zone 13's fresh ground, the west gains only the audited set (`Hopper2`
plus dew trails — Area2D pickups that cannot alter a trajectory), every
new hazard costs exactly one heart (never instant death), and the
completion corridor stays structurally free.

## Crouch & slide (round 4)

- **The verb pair** (settled at the round-4 plan gate): hold Down/S while
  standing to **duck** in place (a low profile, a slower walk capped at
  90 px/s); hold Down/S while moving to **slide** on momentum (entry needs
  ≥ 140 px/s; friction 300 px/s² decays it; below 40 px/s it settles into a
  duck). Release to return to normal.
- **The capsule really shrinks**: standing r10/h32 → crouch r10/h20, both
  capsule bottoms anchored at Lumi's feet — so floors, platform carries and
  the stomp classification are structurally unchanged. Crouch-only gaps are
  21–31 px tall.
- **Standing back up is gated**: an overlap check with the standing capsule
  (the player's own body excluded) must come back clear; under a low ceiling
  Lumi stays ducked until she walks out (forced-duck).
- **Zero timers** (round-3 house rule): the slide is pure momentum +
  friction — never a fixed duration — and the duck is hold-based. A jump
  cancels a slide and keeps its horizontal momentum (blocked under a
  ceiling: the buffered jump is consumed, no delayed surprise). Crouch
  mid-air is a no-op; landing re-evaluates the held input.
- **Movement-feel only this round** — no deliberate crouch-gated geometry.
  One accidental crouch-only pass exists: StepsP1's underside (the 27 px
  gap under the Tinderwood steps ledge, closed to standing travel by
  design in Zone 6) threads crouched with 7 px spare — verified harmless
  to every pinned trajectory. The pending Zone-6 rework decides whether to
  embrace the duck lane or wall it.
- **Round 5 pairs the slide with the chute roads**: a momentum slide onto
  a chute face compounds the entry speed (slide speed + the along-slope
  gain, capped at `chute_max_speed`) — the one deliberate interaction, and
  zero-input chute boarding stays true without it (see Hills, chutes,
  flowers & vines).

## Hills, chutes, flowers & vines (round 5)

Round 5's traversal families — all deterministic: const profiles,
absolute phases, pure velocity math. Zero clocks, zero per-frame
randomness (the house rule).

- **Rolling hills (additive, const profiles).** The flat y=500 base stays
  the level's spine; every hill is a `hill_terrain` StaticBody2D sitting
  ON it. A `TerrainProfile` Node2D (`scripts/terrain_profile.gd`) holds the
  whole level's ground-top control table (an exported `PackedVector2Array`
  of x:top_y points) and answers `ground_top_at(x)` with smoothstep
  interpolation between bracketing control points — C1 continuity, no
  kink snags; the ambient dressing queries it (a flat-500 fallback when no
  profile node exists, so synthetic scenes keep working).
  `scripts/hill_terrain.gd` samples its exported profile span every ~8 px
  into ONE continuous `ConcavePolygonShape2D`, the polygon descending
  60+ px into the flat base so every hill/ground pair overlaps like the
  grounds themselves; it exports `chute_spans` and answers
  `is_chute(world_x)`. Walkable slopes stay ≤ ~33° (the `ChuteRidge` west
  face, the steepest) against Godot's default `floor_max_angle` 45°; cliff
  flanks are deliberately 50–60° — NOT floors, the capsule slides, which
  is what makes the bounce flower required; valley dips stay ≤ 8 px below
  500.
- **Chute roads (friction physics, not timers).** Aboard a `chute_spans`
  face the player gains three tunables (`chute_acceleration := 650`,
  `chute_max_speed := 430`, `chute_steer := 400`): the horizontal axis
  clamp is replaced by steering (`velocity.x += axis * chute_steer *
  delta` — brake or boost, always reversible), an along-slope gain of
  `chute_acceleration` derived from `get_floor_normal()` (a pure rotation
  — the downslope direction), and a speed-magnitude cap at
  `chute_max_speed`. Jump, coyote and jump-cut stay untouched — jumping
  off always works (chill); walking up a chute face fights the down-slope
  gain and honestly loses (the ice-slide read); boarding works with zero
  input. The `_aboard_chute` flag is set after `move_and_slide()` when
  the floor collider is a `hill_terrain` answering `is_chute(x)` — dormant
  on every ordinary floor, so the pinned movement numbers never move.
  Round 4's slide compounds aboard (the pairing above). Audio: the
  round's ONE new cue — `play_slide` on the existing
  `_build_whoosh(0.4, 0.35)` builder — fired once on boarding.
- **Springy bounce flowers (the sanctioned launcher).**
  `scripts/bounce_flower.gd` — an Area2D with an r-12 pad circle at the
  bloom and NO solid collision (the player sweeps through; nothing else's
  trajectory changes) — exports `launch_impulse := -650`. The **geometric
  landing guard** (the Brambling stomp precedent): the pad fires only
  when the player body enters AND `velocity.y > 0` AND the capsule bottom
  is above the bloom center — a flat-ground walk-past reads floor jitter
  (`velocity.y ≈ 5`) but its capsule bottom sits below the bloom center,
  so it never fires; a landing from above crosses the centerline mid-fall
  and bounces that frame. The player seam `bounce(impulse)` sets
  `velocity.y`, punches the stretch squash and reuses `play_boing`; the
  flower's cap squashes on the beat and regrows. Distinct from the
  cosmetic squash mushrooms (no bounce, pinned): a big round pad-bloom,
  golden with a flame-gold heart, in the `wonder_flower.gd` petal-crown
  language. Fireballs pass (not torch/thorns/critter).
- **Swaying grab-vines (the handhold).** `scripts/grab_vine.gd` — the
  GrabVine family; the level's instance is `Vine1`: a drawn strand bowing
  on an absolute-phase sine (the `moving_platform` pattern — never
  `Time.get_ticks`), a `GrabHandle` AnimatableBody2D whose physics-frame
  position is the analytic bowed tip, an r-16 grab Area2D on it, and a
  public `handle_velocity()` (the analytic derivative — deterministic
  release momentum). Player seams, polled and input-gated: `is_grabbing`;
  the handle's grab area calls `grab(handle)` (guards: dead, completed —
  the stomp rule); while grabbing, velocity zeroes and Lumi hangs at the
  handle + (0, 18); a buffered jump press releases with
  `handle_velocity() + (0, jump_velocity)` — sway momentum preserved, jump
  impulse added. Damage, death and completion clear the grab (never a
  dangling ghost). Lumi's visual gains a `grab` state at the head of the
  priority chain (grab > airborne > push > run > idle — a grabbed Lumi is
  not on the floor), honestly remapped to `jump.png` until a `grab.png`
  row lands, with a code-drawn hands-up hang. Vine grab reuses
  `play_creak`; the release plays the existing jump cue.

## Pits, ledges, critters, walls & dew (round 6)

Round 6's eight families, debuting in zone 13 — same house rules as every
round: const geometry, absolute phases, physics-tick state cycles,
position-locked hashes; zero clocks, zero per-frame randomness.

- **Pits & gaps (span-split terrain, not new bodies).**
  `scripts/hill_terrain.gd` gains `gaps` (local x pairs, node-anchored
  like `chute_spans`): the collision builder splits the profile span at
  the gaps and emits one closed `ConcavePolygonShape2D` per sub-span,
  each descending below its top — the gap between sub-spans is open to
  KILL_Y, so a fall is the existing flow (1 heart + lantern respawn,
  never instant death; `play_fall_wind` — a whoosh-builder reuse — is
  the fall's new cue, fired in `fall_out()`).
  `scripts/terrain_profile.gd` gains the world-x gap rows with
  `is_gap(x)` and a static seam; `ground_top_at` clamps inside a gap to
  the west edge's top; the three dressing scripts (grass, trees, flora)
  each skip elements whose base x falls inside a gap. The painterly
  slope rendering builds one ribbon per sub-span — paint ≡ collision,
  no ribbon painted across a gap mouth (the FOOT_EXTEND drape hangs
  over the lips deliberately, the grass-overhang idiom) — and the 90°
  end faces get the saturated flank treatment plus `EARTH_SHADOW` depth
  strata below the lips: the pit walls, within the established terrain
  language.
- **One-way leaf ledges** (`scripts/leaf_ledge.gd` +
  `scenes/platforms/leaf_ledge.tscn`): a StaticBody2D whose top-face
  shape carries `one_way_collision` — jump up through from below, land
  from above, walk in through its side. **Drop-through is Down+Jump
  while standing on one**: a floor-collider flag (the chute seam's
  pattern) plus one branch in the buffered-jump block — the ledge's
  shape disables and re-arms after a 0.25 s physics-tick state cycle
  (the crumbling pattern, never a clock), and the jump is consumed (no
  delayed surprise — the round-4 precedent). On ordinary ground the
  round-4 chord stands unchanged: Down+Jump is stand-and-jump, Down
  alone always ducks. The look rides the grove platforms' painterly
  language with a drawn leaf-lip row (position-locked hashes);
  fireballs pass — nothing about a ledge is torch or critter.
- **The critter trio — the Brambling's contract, not its file.** Each
  new critter joins group `critter`, implements `die()` (the squash/fade
  pop, `play_critter_pop`, shapes off) and `reset()` (revive at spawn
  for the death flow), and carries a Hurt Area2D poll with the geometric
  stomp read (falling AND the capsule bottom above the centerline →
  `die()` + stomp bounce, no heart lost); contact damage otherwise
  (i-frames apply). The fireball routing (`scripts/fireball.gd`) and
  the level's `_reset_critters()` work unchanged.
  - **Hopper** (`scripts/hopper.gd`, CharacterBody2D): a
    pause→wind-up(squash)→hop state cycle on physics ticks from the
    spawn/reset frame — hop impulse toward the patrol direction, gravity
    lands it, `hop_half` bounds flip the direction (it can never hop
    into a pit); the landing thud reuses `play_footstep`.
  - **Flyer** (`scripts/flyer.gd`, AnimatableBody2D — a physics body
    precisely so the fireball's `body_entered` sees it): the
    absolute-phase sine path verbatim from the moving-platform idiom
    (public `origin`, `amplitude`, `period`), positioned analytically
    every physics frame; stompable at its dips, fireball-killable
    anytime.
  - **Spitter plant** (`scripts/spitter_plant.gd`, StaticBody2D):
    stationary, proximity-gated — the wind-up (0.5 s squash)→lob→settle
    (0.8 s) cycle runs only while the player is inside its
    `trigger_band`, re-arming on the next tick if the player stays (the
    crumbling pattern, no countdown). The wind-up reuses `play_creak`,
    the lob `play_fireball`. The **spore shot**
    (`scripts/spore_shot.gd`, an Area2D): a deterministic parabola read
    at the lob tick (velocity toward the player's x, vy −300, gravity
    1500), 1-heart contact damage, despawn on solid contact; NOT
    torch-group, so fireballs pass shots — kill the source.
- **Strength-cracked walls** (`scripts/cracked_wall.gd` +
  `scenes/props/cracked_wall.tscn`, StaticBody2D + a Touch Area2D — the
  crumbling pattern): blocks like a wall and deals no damage — it is
  not a hazard. It shatters — shapes off, a deterministic
  dust-puff-style shatter on position-locked hashes, `play_rumble` — on
  player contact while Strength is active, or on boulder contact while
  Strength is active (the pushed-boulder momentum welcome). The break
  costs no heart; a broken wall stays broken — death never restores it
  ("costs a moment, never progress"); the restart's scene reload does.
  Fireballs are spent against it but never crack it: **Strength is the
  only key** — the README's "punch through cracked walls".
- **Dew drops** (`scripts/dew_drop.gd` +
  `scenes/collectibles/dew_drop.tscn`, Area2D r-8, group `dew`, a
  phase-locked bob): pickup → `GameState.collect_dew()` + `play_dew` (a
  chime-builder reuse, the world-sings flourish family) + a sparkle +
  `queue_free`. **Hearts are NOT restored; records stay the completion
  collectible; drops are gone until restart** — the death flow never
  regrows them (no snapshot), while the counter survives death the way
  records do; `reset_run()` clears it. Trails are laid out by
  `scripts/dew_trail.gd` — one Node2D per trail placing its drops along
  a straight or arc run from exported params at `_ready` (the table
  under Placements). The **HUD dew pill** is a new self-syncing
  `scripts/dew_pill.gd` Control under the HUD node in
  `scenes/main.tscn` — a small rounded capsule in the status cluster
  under the hearts row, auto-faded by hud.gd's existing
  fade-all-children-on-completion loop (`scripts/hud.gd` is never
  edited).
- **The reactive world (presentation-only, the signature feel).** Five
  behaviors, all deterministic and stateless-per-frame where possible:
  grass blades **part** by distance (a pure bend-by-distance function of
  the player's x); landing near flowers **nods** them (a scale tween on
  the player's `landed` signal — `wonder_flower.gd` and
  `bounce_flower.gd` join group `flower`); walking through bushes
  **bursts** a petal puff (touch-triggered re-arm; petal directions on
  position-locked hashes, never `randf`); butterflies **flee** the
  approach (a repulsion term); the Hollow's fireflies **gather** at lit
  checkpoint lanterns (an attraction term; the lit set is observable).
  No gameplay state changes anywhere.

## Zone details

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
  (2100…2800). Round 3 adds the first stakes mid-run: `Brambles1` (a
  60-wide bramble patch at (1400, 490) → spans 1370–1430, comfortably
  jumpable), `Brambling1` patrolling 1150–1300 beneath `MeadowHop1` (140×20
  at (1225, 450) → top 440, an 8 px walk-under) — the hop platform is the
  safe dodge route AND the stomp perch (drop from it onto the critter — the
  free kill); `MeadowHop2` (140×20 at (1700, 450)) stretches the hop
  lesson. Round 5 breaks the flat run mid-meadow with `MeadowMound` — the
  clearance audit's ONE west undulation (span 1445–1615, crest 476 at
  1530, both slopes ≤ 16°): it sits in the only genuinely free west
  stretch (between Brambles1's east edge 1430 and MeadowHop2's west edge
  1630), clears both MeadowHop walk-unders by ≥ 15 px, and Record5's
  pickup circle still clears the raised east face (capsule 449–481 vs
  the record's 450–470 circle). Round 6 adds the second free stretch's
  lone west critter: `Hopper2` (1830, 488; `hop_half` 30 → hop bounds
  1800–1860) — its hurt reach stays clear of the pinned checkpoint-test
  teleport at 1900 (26 px) and 30 px east of `MeadowHop2`'s east edge
  1770, teaching the hopper's wind-up read on safe ground long before
  the Hollow's trio.
- **Beats**: a relaxed run — then the golden Strength flower pulls the eye;
  the boulder, plinth, and vine gate compose the puzzle picture. The first
  critter teaches the stomp before any flower is in hand.
- **Placements**: `Checkpoint1` at (1050, 470); Record5 at (1560, 460)
  mid-run; `Hopper2` at (1830, 488), hopping bounds 1800–1860 (round 6);
  the `StrengthFlower` at (1900, 464); the boulder at (2150, 484);
  the rune plinth at (2400, 490); the vine gate at (2550, 450).
- **Refs**: `visuals/05-puzzle-strength.png`,
  `visuals/pass-1-storybook/11-puzzle-strength.png`.

### Zone 4 — Bloomstone Path (x 2600…3400)

- **Layout**: ground 2700…3600 (E6); the Embers flower, the thorn-vine
  gate, and two torch stands. Round 3 adds hazards around the puzzle:
  `Brambles2` at (2990, 490) → spans 2960–3020 (60 px clear of the Embers
  flower and 30+ px clear of the thorn gate's approach); `Brambling2`
  patrolling 2600–2720 (east of the Gatekeeper's vine gate);
  `Brambling3` patrolling 3380–3520 (the Grove Vista stretch);
  `BloomstoneHop` (140×20 at (2700, 450) → top 440, 8 px walk-under —
  outside the 2900–3150 fireball corridor, so shots to the thorn gate stay
  clean).
- **Beats**: the crimson flower grants fireballs — **permanent** Embers;
  a shot burns the thorn gate away in a fade; beyond it, torch stands light
  one by one and a record glints between them. The two critters texture the
  swap: before the Embers flower they are stomp-only (Strength can't touch
  them and there is no fireball yet); after it, the fireball adds the ranged
  kill on top of the stomp.
- **Placements** (E6, per the Embers plan): `Checkpoint2` at (2850, 470);
  `EmbersFlower` at (2900, 464); the thorn-vine gate at (3150, 450), 36×100
  spanning y 400…500; torch stands at (3270, 470) and (3350, 470), flame
  circles r≈14 sitting on the fireball flight line y≈476; Record4 at
  (3310, 460) between them.
- **Refs**: `visuals/06-puzzle-embers.png`,
  `visuals/pass-1-storybook/06-puzzle-embers.png`.

### Zone 5 — Grove Vista (x 3400…3600)

- **Layout**: open ground at the Bloomstone Path's east edge; the Steps
  rise ahead (round 2 moved the Wonder Gate to Zone 9). Brambling3's east
  patrol (to 3520) reaches into the vista's west edge — the breather keeps
  its center clear.
- **Beats**: a breather after the Embers puzzle — torchlight behind, the
  ascent ahead; the last flat ground before the difficulty ramp.
- **Placements**: none new — deliberately empty of mechanics at its center.
- **Refs**: `visuals/pass-1-storybook/05-world.png`.

### Zone 6 — Tinderwood Steps (x 3600…4300)

- **Layout**: the stepped ascent, now with a moving ferry and a crumbling
  ledge: StepsP1 (3765, 458) top 443 (rise 57); **Ferry1** — a moving
  platform centered at (3983, 393), amplitude (55, 0), period 5 s —
  replaces StepsP2 (the same catch height, top 383; its center oscillates
  3928–4038, so the P1 catch exists on its west swing); **Crumble1** — a
  crumbling platform at (4199, 336), top 321, span 4129–4269 — replaces
  StepsP3 at identical numbers (caught from the ferry's east swing).
  StepsP1's body under-hangs to y 473, 5px below the standing capsule top
  468: it gates ground-level travel BY DESIGN — this is an ascent zone.
  Falls from the chain land between P1's east edge 3835 and the Zone 7
  thorn gate; re-climbing P1's east face (rise 57) costs at most one
  re-climb.
- **Beats**: the difficulty ramp — a moving catch and a ledge that won't
  hold still; the record at the top is the reward, and the crumble doubles
  as the descent (stand, grab, and the ledge drops you to the ground west
  of the zone-7 approach — no damage).
- **Placements**: `Checkpoint3` at (3650, 470) at the zone entry; Record6
  at (4199, 291) on Crumble1, ~62px east of the natural landing arc — a
  deliberate walk-to after the hop (walk before it crumbles).
- **Column discipline (load-bearing)**: the chain never leaves x ≤ 4270,
  so the max-jump east-drift still lands west of the zone-7 thorn gate's
  face 4482 — no new sequence break.
- **Jump-feasibility band (load-bearing for future zone design)**: with run
  230 px/s, gravity 1500, jump −450 (apex 67.5px), coyote 0.12s, jump buffer
  0.15s — rising hops are fair-and-tense at rises 57–62 with gaps 74–78 (the
  gap must shrink as the rise grows); rises above ~65 are unreachable;
  flat/descending gaps run ≤ ~99. The ferry's phase and the crumble's
  touch→regen cycle are platforming physics, not clocks. Round 5 adds two
  sanctioned exceptions, both deterministic and environmental.
  **Bounce-flower band**: a pad launch of −650 reaches apex ≈ 141 — rises 75–120
  are flower-reachable with ≥ 20 px of margin, and nothing above ~135 is;
  a −650 launch clears every 100-tall gate band (capsule bottom 500 − 141
  = 359 vs gate top 400), so **no flower sits within 300 px of any gate
  band** (held by construction — nearest gate 5570, nearest flower 6395,
  825 px — and pinned headless). **Vine reach**: a handle is catchable
  when the jump apex carries the capsule into its r-16 grab circle —
  `Vine1`'s handle at (6935, 340) hangs its circle at 324–356, and the
  jump east off CanopyPlateau1's edge (top 420) puts the apex capsule at
  336.5, inside the circle; every handle hangs ≥ 130 px above a walking
  capsule on the ground below, so a walk-under can never grab
  (geometrically impossible — no guard needed).
- **Refs**: `visuals/01-gameplay.png` (platform rhythm),
  `visuals/pass-1-storybook/05-world.png`.

### Zone 7 — The Twin Gates (x 4300…5000)

- **Layout**: the Twin Gates assembly at (4450, 0): thorn gate at 4500,
  boulder at 4650, rune plinth at 4850, vine gate at 4940 — two gates, two
  wonders, strictly sequential (picking a flower overwrites the active
  wonder in `scripts/game_state.gd`, so the puzzle can never require both
  wonders at once). Round 3 adds a guarded approach: `Brambling4` patrols
  4315–4385 in the landing corridor west of the thorn gate — its hurt
  reach (4401) stays overlap-free clear of the headless gates-test settle
  capsule (west edge 4412), the one honest exception to the 25 px rule
  (the settle is a standing start; its jump arcs push east, away from the
  reach).
- **Beats**: dodge or stomp the guard, then burn the thorn gate with
  Embers first; the Strength swap opens the boulder push — **the swap is
  the tension now, not a clock race**: nothing expires, so the puzzle is
  about choosing (and re-choosing) the right wonder. Push the boulder
  200px onto the plinth at 140 px/s to raise the vine gate.
- **Placements**: `Checkpoint4` at (4445, 470) between guard and gate;
  `EmbersFlower7` (4380, 464), `StrengthFlower7` (4600, 464), Record7
  (5005, 460) — the payoff east of the opened vine gate.
- **Refs**: `visuals/06-puzzle-embers.png` (thorn gate),
  `visuals/05-puzzle-strength.png` (boulder/plinth) — composed into one
  challenge.

### Zone 8 — Lantern Hollow (x 5000…5600)

- **Layout**: the Lantern Hollow assembly at (5000, 0): four torch stands
  — ground torches at 5180/5290/5510 and a platform torch at 5380 — a
  walk-under platform (140×20 at local (380, 452) → top 442, body 442–462:
  6px clearance keeps the ground path open; top 442 = a rise-58 hop), and
  the vine gate at 5570.
- **Beats — the order-chain door (no timers)**: gold pips 1–4 mark the
  torch stands; light them west→east in order. An out-of-order shot's
  flame catches and gutters within the same frame (it never stands),
  snuffing every lit torch and resetting the board — relight from Torch1.
  The fourth in-order torch opens the vine gate and freezes the chain (the
  latch, on top of `gate.gd`'s structural open-latch). The platform torch
  asks for a positioned hop-shot; Torch3's flame circle (398–426) sits
  above the ground flight line (~476) — stray ground shots cannot
  false-light it, and a platform-level shot at Torch3 cannot reach Torch4
  (Δy 54 > flame r14).
- **Placements**: `Checkpoint5` at (5020, 470), 40 px west of
  `EmbersFlower8a` (5060, 464) — no accidental pickup on respawn;
  `EmbersFlower8b` (5250, 464). With permanent wonders, 8a is the
  necessary Embers re-acquisition after the Twin Gates' forced Strength
  swap; 8b stays as post-death grace. Record8 at (5340, 412) on the
  platform beside Torch3.
- **Refs**: `visuals/09-night-lofi.png` (lantern glows),
  `visuals/06-puzzle-embers.png` (torches).

### Zone 9 — The Long Meadow (x 5600…6000)

- **Layout**: the gauntlet — the late-run challenge since round 5 moved
  the finale east. The Perch is **removed** (its walk-under geometry pins
  it exactly where the gauntlet's field must sit, and the Wonder Gate at
  5900 forbade an east move; its geometry is incompatible, superseded —
  and round 5's gate move does not restore it). In its place:
  `BrambleField` (a 90-wide
  bramble patch at (5705, 490) → spans 5660–5750 — jumpable only at a
  perfect full-speed takeoff) with `Brambling5` riding it (patrols
  5665–5745; critters are bramble-immune, thematically); the
  `GauntletElevator` — a moving platform at (5700, 428), amplitude
  (0, 26), period 5 s — hovering over the field, its top oscillating
  392–444 (the ground catch, rise 56, exists only near the low phase; at
  its lowest the platform's bottom 464 clears a walking player's head 468
  by 4 px and the field critter's body top 476 by 12 px, so the ground
  lane never blocks); `Crumble9` — a crumbling platform at (5830, 388),
  span 5760–5900, top 373 (unreachable from the ground, rise 127; a
  10 px gap from the elevator's east extreme) — the gauntlet sprint ledge.
- **Beats**: catch the elevator low → ride high → hop east onto Crumble9
  → sprint to Record9 → drop east onto the flat exit shelf (zone 10's
  opening). Round 3 pinned the completion ON the ledge — the gate band
  (5880–5920) overlapped Crumble9's east tip, the trigger fired mid-sprint
  at x≈5880 and the input lock settled Lumi aboard. **Round 5's plan
  supersedes that pin** (the gate band moves off the ledge, so the sprint
  EXITS the gauntlet east onto the flat shelf with no completion —
  `test_gauntlet.gd` (d) re-pins the exit), and **round 6 retargets the
  move before it landed**: the Wonder Gate moves ONCE, from (5900, 400)
  to (8340, 400) in zone 13, and the finale is the Sunken Hollow's
  gap-and-ledge run-out. The brave ground route through the
  field costs hearts — the chain above it is the reliable no-damage
  route.
- **Placements**: `Checkpoint6` at (5600, 470) between the open lantern
  gate and the elevator column; Record9 at (5820, 343) mid-ledge — the
  100% flourish asks for the gauntlet's hardest catch. The Wonder Gate
  arch that closed the zone at (5900, 400) **moves east in round 6**
  (superseding round 5's planned (7540, 400) before it landed) — it now
  centers at (8340, 400) in zone 13 (band 8320–8360); the ground
  continues east through zones 10–13 to 8400.
- **Refs**: `visuals/03-key-art.png` (the gauntlet's framing),
  `visuals/09-night-lofi.png`.

### Zone 10 — The Rolling Meadow (x 6000…6640)

- **Layout**: the flat gauntlet-exit shelf (5900…6000) opens east into the
  level's first rolling ground. `EastGround2` (hill_terrain, 5900…7620,
  overlapping `EastGround`'s last 100 px flat-on-flat) carries the whole
  east profile: a first berm rising to (6180, 472), the teaching chute
  face 6180→6320 — a 34 px drop stretched over 140 px ≈ 14°
  (`chute_spans [(6180, 6320)]`), a gentle teaching read against the
  finale's 24° — then a valley flat at 506 (6320…6400,
  6 px below 500), then smooth back to 500 by 6640. `MeadowPlateau`
  (6450–6590, flat top 425, cliff flanks ~56°) rises from the valley
  floor — deliberately not walkable-up (the capsule slides; the flower is
  the way up).
- **Beats**: the ground itself is the teacher — the run visibly rolls,
  and the ~14° chute reads the slide gently against the finale's 24°:
  board from rest with no input and the slope carries you; steering
  brakes or boosts, and jumping off always works. The plateau teaches
  the bounce flower: `BounceFlower1` on the valley floor launches past
  the 81-px rise the jump band forbids (apex 141 → 60 px margin), and
  Record10 waits on top.
- **Placements**: `Checkpoint7` (6000, 470) on the flat exit shelf;
  `BounceFlower1` (6395, 492); `MeadowPlateau` top 425; `Record10`
  (6520, 385) floating 40 above the plateau — the bounce is the only way
  up.
- **Refs**: `visuals/01-gameplay.png`,
  `visuals/pass-1-storybook/05-world.png`.

### Zone 11 — The Canopy Climb (x 6640…7080)

- **Layout**: the optional record route, over a ground lane that keeps
  running underneath (the flat 500 base — falls land on ground, no
  pits; a ground walker simply misses Record11). `CanopyPlateau1`
  (6760–6880, top 420) and `CanopyPlateau2` (6970–7080, top 430), both
  cliff-flanked and flower/vine-reached; `BounceFlower2` (6720, 492)
  reaches plateau 1 (rise 80 — jump-impossible, flower-sanctioned);
  `Vine1` (anchor (6935, 280), strand ~60, sway ±36, period 4.5) hangs
  its grab handle at ~(6935, 340) between the plateaus.
- **Beats**: bounce up to plateau 1 → jump east off its edge into the
  vine's r-16 grab circle (the apex carries the capsule to 336.5, inside
  the handle's 324–356 circle — the vine reach note in Zone 6) → hang
  and ride the sway → release with a jump press (the handle's analytic
  velocity plus the jump impulse) → land on plateau 2 and walk to
  Record11.
- **Placements**: `Checkpoint8` (6650, 470) on the flat zone-11 entry
  shelf; `BounceFlower2` (6720, 492); `Vine1` anchor (6935, 280);
  `Record11` (7020, 392) on plateau 2.
- **Refs**: `visuals/pass-1-storybook/05-world.png`,
  `visuals/01-gameplay.png`.

### Zone 12 — The Long Chute (x 7080…7620)

- **Layout**: the penultimate beat since round 6 moved the finale east.
  `ChuteRidge` (7180–7470, additive over the
  flat base): a ~33° walkable west face (7180→7290) up to the crest 430,
  a flat boarding shelf (7290–7310, top 430), then the chute east face
  7310→7470 — 70 px over 160 px ≈ 24°, `chute_spans [(7310, 7470)]` —
  the big slide; the run-out east of its foot is flat 7470–7620.
- **Beats**: walk up the west face, board from rest, ride: the cap (430)
  bounds the exit, Record12 sweeps mid-ride, and the run-out sprint
  hands off to the Hollow's first lantern. Round 5 planned completion
  here on the flat at x≈7530; **round 6 supersedes that pin** — the
  Wonder Gate moves on to (8340, 400) in zone 13, and this run-out is
  the approach, not the finale (the supersession is recorded the way
  round 3 recorded the Perch's removal — see Completion criteria).
- **Placements**: `Checkpoint9` (7110, 470) on the flat before the west
  face; `Record12` (7445, 460) over the chute's lower face — swept
  mid-ride.
- **Refs**: `visuals/03-key-art.png` (finale framing),
  `visuals/01-gameplay.png`.

### Zone 13 — The Sunken Hollow (x 7620…8400)

Round 6's dynamism zone — every new family's debut, every number audited
against the pinned corridors (the only pins east of 6000 are this round's
own).

- **Layout**: `EastGround3` (hill_terrain) at (7620, 500), overlapping
  `EastGround2`'s flat run-out flat-on-flat — local profile rows (0,0),
  (140,0), (210,0), (330,0), (460,0), (780,0); `gaps = [(140, 210),
  (330, 460)]` → world: flat 7620–7760, **Gap A 7760–7830** (70 wide —
  flat-jumpable, the teaching pit), flat 7830–7950, **Gap B 7950–8080**
  (130 wide — bridge-only), flat 8080–8400. The Hollow's drama is the
  gaps, not the hills — the ground is otherwise flat.
- **Beats**: the chute's run-out reaches `Checkpoint10` (7645, 470;
  marker 7611, on the run-out's solid ground), then `Hopper1` (7712,
  488; `hop_half` 22 → bounds 7690–7734, r-16 hurt reach 7674–7750 —
  11 px east of the lantern's trigger edge 7663, 10 px west of the Gap
  A lip) teaches the hopper's wind-up read on safe ground. **Gap A**
  teaches the pit itself: 70 px sits inside the flat-jump band (≤ ~99),
  so the full-speed hop clears it — and a fall costs 1 heart, respawning
  at the lantern (the kind kind of stakes). **Spitter1** (7890, 488;
  `trigger_band` 110 → 7780–8000, its east edge 270 px west of the
  corridor) lobs spore shots across the flat between the gaps — stomp
  it, shoot it, or time the runs. **Gap B** is the bridge beat:
  `LeafLedge1` (8025, 461; 70×12 → top 455, span 7990–8060) — west lip
  7950 → ledge west edge 7990 (a 40 px gap, 45 rise — comfortable),
  ledge east edge 8060 → east lip 8080 (20 px, descending) — with
  `Flyer1` (origin (8015, 405); amplitude (55, 30), period 4.2 → lane
  x 7960–8070, y 375–435) riding the crossing: its dip grazes 12 px
  over a ledge-walker's head — the timing threat, stompable from the
  ledge at the dip. **Record13 (8035, 415)** is swept by the crossing
  hop — on the critical bridge, never missable. East of the gap,
  `Checkpoint11` (8125, 470; marker 8091, 11 px east of the lip) rests
  the player before the nook: `StoneShelf` (a StaticBody2D, 110×20 at
  (8190, 450) → x 8135–8245, top 440, bottom 460 — the 8 px walk-under
  precedent; a rise-60 jump-up, fair-and-tense) with **`CrackedWall1`**
  (20×80 at (8190, 400) → x 8180–8200, y 360–440) standing mid-shelf —
  both approaches hit it, so the east pocket (8200–8245) is
  Strength-sealed. The pocket holds the **dew hoard** (3 drops at y
  428, 3 at y 410) and nothing else — dew is the showcase; records stay
  findable in one run. `StrengthFlower13` (8255, 464), east of the
  shelf, is the nook's key — its pickup circle's east edge (8267)
  stays 3 px west of the completion corridor. The corridor flat
  8270–8400 is hazard-, critter- and flower-free by construction; the
  Wonder Gate waits at its east end (see Completion criteria).
- **Placements**: `Checkpoint10` (7645, 470); `Hopper1` (7712, 488);
  `Spitter1` (7890, 488); `LeafLedge1` (8025, 461); `Flyer1` (origin
  (8015, 405), amplitude (55, 30), period 4.2); `Record13` (8035, 415);
  `Checkpoint11` (8125, 470); `StoneShelf` (110×20 at (8190, 450));
  `CrackedWall1` (20×80 at (8190, 400)); the dew-hoard trail (6 drops,
  8200–8245); `StrengthFlower13` (8255, 464); `WonderGate` (8340, 400).
- **Refs**: `visuals/01-gameplay.png`,
  `visuals/pass-1-storybook/05-world.png`.

## Puzzle specs

### The Garden Gatekeeper (Wonder of Strength)

- **Setup**: the boulder rests on the puzzle ground at x=2150; the rune
  plinth waits 250px east at x=2400; the vine gate at x=2550 blocks the path.
- **Teach**: the Strength flower at x=1900 glows 250px before the boulder —
  picking it grants permanent Strength (no countdown — the HUD pill names
  the active wonder) and the boulder pushes at 140 px/s instead of 2 px/s
  (`scripts/player.gd` strength gate); a golden aura marks the change.
- **Solve**: push the boulder east onto the plinth; once it settles
  (`scripts/plinth.gd`: boulder in group `boulder`, speed < 30), the plinth's
  rune glows and the gate slides up 90px over 0.8s with its collision off
  (`scripts/gate.gd`).
- **Soft-reset (structural, round 3)**: the old expiry soft-lock risk is
  gone — Strength persists until swapped, and the Embers flower at 2900
  sits beyond the Gatekeeper's gate, so a swap can never strand the
  boulder; flowers regrow on death, and a boulder shoved off the world
  respawns at its spawn (`scripts/level.gd`).
- **Acceptance**: `tests/test_strength_puzzle.gd` stays green; the gate is
  100px tall vs a ≈68px jump apex — unjumpable, but the margin is thin, so E1
  pins it with a headless assertion (no alternate route east).

### The Bloomstone Path (Wonder of Embers)

- **Setup**: the Embers flower at x=2900; the thorn-vine gate at x=3150
  blocks the path; two torch stands and a record wait beyond it (x
  3270/3310/3350).
- **Teach**: pick the crimson flower (~250px before the gate) for
  permanent Embers; **shoot** (input: F / gamepad right shoulder, the
  plan-gate binding choice) fires straight-flying fireballs at 420 px/s
  with a 1.2s lifetime (range ≈504px) on the muzzle line y≈476 — gate and
  torches are all within range.
- **Solve**: a fireball burns the thorn gate open (all-or-nothing, collision
  off, 0.4s fade); walk through; light each torch with one fireball
  (idempotent). The record between the torches is the payoff — lighting both
  torches is ambience, not a gate. *This settles the Embers plan's open
  torch-payoff question deliberately: no extra unlock — "puzzle keys first,
  powers second" — and it makes the puzzle soft-lock-free by construction.*
- **Soft-reset**: the burned gate stays burned and the record is reachable
  on foot; unlit torches are a missed flourish, nothing more. Embers never
  expires, so nothing here can expire mid-puzzle.
- **Acceptance**: the Embers chain's headless tests (fireball, shoot, puzzle
  assembly) print their PASS lines; like the vine gate, the thorn gate is
  100px tall and has no alternate route (E1 pins it headless).

### The Twin Gates (Embers → Strength, strictly sequential)

- **Setup** (assembly at (4450, 0)): thorn gate at x=4500; boulder at 4650;
  rune plinth at 4850; vine gate at 4940.
- **Teach**: the Embers flower (4380) and the Strength flower (4600) sit
  before their gates in order; the HUD pill shows which wonder is live —
  picking the second overwrites the first (`scripts/game_state.gd`), so
  the gate order forces the solve order. **The swap is the tension**:
  with permanent wonders the puzzle is about managing which wonder you
  hold, not racing a clock.
- **Solve**: burn the thorn gate (one fireball, all-or-nothing); push the
  boulder 200px east onto the plinth at 140 px/s; the plinth's rune glows
  and the vine gate slides up (`scripts/gate.gd`).
- **Soft-reset**: the thorn gate stays burned; the boulder respawns at its
  spawn if shoved off the world (`scripts/level.gd`); flowers regrow on
  death. No clock means no expiry risk at all — the only failure is
  walking away with the wrong wonder, and both flowers regrow.
- **Acceptance**: `tests/test_twin_gates.gd` prints its PASS line; both
  gates are pinned unjumpable in `tests/test_gates.gd` (MARGIN 25
  unchanged).

### The Lantern Hollow (four torches, one order, no timers)

- **Setup** (assembly at (5000, 0)): torches at 5180/5290/5380/5510 —
  three on the ground, one on the hop-up platform (top 442); the vine
  gate at 5570. Gold pips 1–4 mark the stands.
- **Teach**: the Bloomstone Path lit torches as ambience; the Hollow makes
  torches the key — four flames, four shots, in west→east order, and the
  platform torch asks for a positioned hop-shot.
- **Solve**: light the torches in pip order (one fireball each); the fourth
  opens the vine gate and freezes the chain. An out-of-order shot catches,
  gutters within the same frame, snuffs every lit torch, and resets the
  board. Zero clocks — pure event order.
- **Soft-lock policy (deliberate)**: any wrong shot is recovered by
  relighting from Torch1; Embers is permanent, and both flowers regrow on
  death — the chain can never lock.
- **Acceptance**: `tests/test_lantern_door.gd` prints its PASS line
  (including the stray-shot assertions — (f) first, unchanged);
  `tests/test_torch_chain.gd` pins the chain on a synthetic board; the
  vine gate is pinned unjumpable in `tests/test_gates.gd`.

## Wonder flower, collectible & hazard placements

| Pickup / node | Position | Zone | Status |
| ------------- | -------- | ---- | ------ |
| Record1 | (400, 415) | 2 | exists |
| Record2 | (620, 360) | 2 | exists |
| Record3 | (850, 305) | 2 | exists |
| Record5 | (1560, 460) | 3 | exists (E1) |
| Record4 | (3310, 460) | 4 | exists (E6) |
| Record6 | (4199, 291) | 6 | exists (round 2; moves onto Crumble1, round 3) |
| Record7 | (5005, 460) | 7 | exists (round 2) |
| Record8 | (5340, 412) | 8 | exists (round 2, on the platform) |
| Record9 | (5820, 343) | 9 | round 3 (planned, on Crumble9; moves off the Perch) |
| `StrengthFlower` | (1900, 464) | 3 | exists |
| `EmbersFlower` | (2900, 464) | 4 | exists (E6) |
| `EmbersFlower7` | (4380, 464) | 7 | exists (round 2) |
| `StrengthFlower7` | (4600, 464) | 7 | exists (round 2) |
| `EmbersFlower8a` | (5060, 464) | 8 | exists (round 2) |
| `EmbersFlower8b` | (5250, 464) | 8 | exists (round 2) |
| Checkpoint1 | (1050, 470) | 3 | round 3 (planned) |
| Checkpoint2 | (2850, 470) | 4 | round 3 (planned) |
| Checkpoint3 | (3650, 470) | 6 | round 3 (planned) |
| Checkpoint4 | (4445, 470) | 7 | round 3 (planned) |
| Checkpoint5 | (5020, 470) | 8 | round 3 (planned) |
| Checkpoint6 | (5600, 470) | 9 | round 3 (planned) |
| `Brambles1` (patch 60) | (1400, 490) → 1370–1430 | 3 | round 3 (planned) |
| `Brambling1` (patrol 1150–1300) | (1225, 488) | 3 | round 3 (planned) |
| `MeadowHop1` (140×20, top 440) | (1225, 450) | 3 | round 3 (planned) |
| `MeadowHop2` (140×20, top 440) | (1700, 450) | 3 | round 3 (planned) |
| `Brambles2` (patch 60) | (2990, 490) → 2960–3020 | 4 | round 3 (planned) |
| `Brambling2` (patrol 2600–2720) | (2660, 488) | 4 | round 3 (planned) |
| `Brambling3` (patrol 3380–3520) | (3450, 488) | 4 | round 3 (planned) |
| `BloomstoneHop` (140×20, top 440) | (2700, 450) | 4 | round 3 (planned) |
| `Ferry1` (amplitude (55,0), period 5) | (3983, 393) | 6 | round 3 (planned, replaces StepsP2) |
| `Crumble1` (140×30, top 321) | (4199, 336) | 6 | round 3 (planned, replaces StepsP3) |
| `Brambling4` (patrol 4315–4385) | (4350, 488) | 7 | round 3 (planned) |
| `BrambleField` (patch 90) | (5705, 490) → 5660–5750 | 9 | round 3 (planned) |
| `Brambling5` (patrol 5665–5745) | (5705, 488) | 9 | round 3 (planned) |
| `GauntletElevator` (amplitude (0,26), period 5) | (5700, 428) | 9 | round 3 (planned) |
| `Crumble9` (140×30, top 373) | (5830, 388) | 9 | round 3 (planned) |
| `Perch` | — | 9 | removed in round 3 (planned) |
| `TerrainProfile` (Node2D — the level's ground-top control table, `ground_top_at(x)`) | level-wide | — | round 5 (planned) |
| `MeadowMound` (hill_terrain, additive; profile 1445:500 → 1530:476 → 1615:500) | span 1445–1615, crest (1530, 476) | 3 | round 5 (planned) |
| `EastGround2` (hill_terrain; profile 5900:500 → 6040:500 → 6180:472 → 6320:506 → 6400:506 → 6640:500 → 7080:500 → 7470:500 → 7620:500; `chute_spans [(6180, 6320)]`) | span 5900–7620 | 9–12 | round 5 (planned) |
| `Checkpoint7` | (6000, 470) | 10 | round 5 (planned) |
| `BounceFlower1` (launch −650) | (6395, 492) | 10 | round 5 (planned) |
| `MeadowPlateau` (hill_terrain, additive; top 425, cliff flanks ~56°) | span 6450–6590 | 10 | round 5 (planned) |
| `Record10` | (6520, 385) | 10 | round 5 (planned) |
| `Checkpoint8` | (6650, 470) | 11 | round 5 (planned) |
| `BounceFlower2` (launch −650) | (6720, 492) | 11 | round 5 (planned) |
| `CanopyPlateau1` (hill_terrain, additive; top 420, cliff-flanked) | span 6760–6880 | 11 | round 5 (planned) |
| `Vine1` (the GrabVine family, `scripts/grab_vine.gd`; strand ~60, sway ±36, period 4.5; handle ~(6935, 340)) | anchor (6935, 280) | 11 | round 5 (planned) |
| `CanopyPlateau2` (hill_terrain, additive; top 430, cliff-flanked) | span 6970–7080 | 11 | round 5 (planned) |
| `Record11` | (7020, 392) | 11 | round 5 (planned) |
| `Checkpoint9` | (7110, 470) | 12 | round 5 (planned) |
| `ChuteRidge` (hill_terrain, additive; profile 7180:500 → 7290:430 → 7310:430 → 7470:500; `chute_spans [(7310, 7470)]`) | span 7180–7470, crest (7290, 430) | 12 | round 5 (planned) |
| `Record12` | (7445, 460) | 12 | round 5 (planned) |
| `Hopper2` (hop_half 30 → bounds 1800–1860; r-16 hurt reach 1784–1876, 26 px clear of the checkpoints-test teleport at its east) | (1830, 488) | 3 | round 6 (planned; 30 px east of MeadowHop2's east edge 1770) |
| `EastGround3` (hill_terrain at (7620, 500); profile rows (0,0) (140,0) (210,0) (330,0) (460,0) (780,0); `gaps [(140, 210), (330, 460)]` → Gap A 7760–7830 (70, flat-jumpable), Gap B 7950–8080 (130, bridge-only)) | span 7620–8400 | 13 | round 6 (planned) |
| `Checkpoint10` (respawn marker 7611, on the chute run-out west of Gap A) | (7645, 470) | 13 | round 6 (planned) |
| `Hopper1` (hop_half 22 → bounds 7690–7734, r-16 hurt reach 7674–7750) | (7712, 488) | 13 | round 6 (planned) |
| `Spitter1` (trigger_band 110 → 7780–8000) | (7890, 488) | 13 | round 6 (planned) |
| `LeafLedge1` (70×12 one-way → top 455, span 7990–8060; the Gap B bridge) | (8025, 461) | 13 | round 6 (planned) |
| `Flyer1` (amplitude (55, 30), period 4.2 → lane x 7960–8070, y 375–435) | origin (8015, 405) | 13 | round 6 (planned) |
| `Record13` | (8035, 415) | 13 | round 6 (planned, on the critical bridge) |
| `Checkpoint11` (respawn marker 8091, 11 px east of the Gap B lip) | (8125, 470) | 13 | round 6 (planned) |
| `StoneShelf` (StaticBody2D 110×20 → x 8135–8245, top 440, bottom 460) | (8190, 450) | 13 | round 6 (planned) |
| `CrackedWall1` (20×80 → x 8180–8200, y 360–440; Strength the only key, stays broken through death) | (8190, 400) | 13 | round 6 (planned) |
| `DewHoard13` (the pocket's hoard — 3 drops at y 428, 3 at y 410) | 8200–8245 | 13 | round 6 (planned, Strength-sealed) |
| `StrengthFlower13` (pickup circle's east edge 8267 — 3 px west of the corridor) | (8255, 464) | 13 | round 6 (planned) |
| `WonderGate` (moves from (5900, 400) — past round 5's pinned (7540, 400), superseded before it landed; band 8320–8360, corridor teleport (8280, 484), east-edge bound < 8390) | (8340, 400) | 13 | round 6 (planned, moves once) |

Thirteen records total — all findable in one ~16–22 min run (Record13 sits on
the critical bridge hop, never missable); the completion overlay reports
"records x/13" (the scene stays the single source of the total). Wonder
flowers regrow on death (round 3), so no flower placement is ever
permanently missable — and dew drops never regrow (round 6: gone until
restart; the tally survives death like the records count), so the dew pill
is a per-run flourish, never a completion gate.

### Dew trails (round 6)

`scripts/dew_trail.gd` lays out its drops along a straight run or an arc
from exported params at `_ready` — one scene node per trail, not dozens of
pins. Walk-swept drops sit at y ≈ 478 (inside the standing capsule's
sweep); hop-swept arcs ride the natural jump/bounce parabolas above; the
hill-following trails track `ground_top_at(x) − 22`. **No trail enters a
gate band or the Hollow's torch flight lanes** — drops are Area2D pickups,
collision-free, so a trail can never alter a trajectory.

| Trail | Zone | Run / arc | Shape & params |
| ----- | ---- | --------- | -------------- |
| `DewTrailSpawn` | 1 | the spawn meadow run, x −60…280 | straight run, 6 drops, walk-swept y ≈ 478 |
| `DewTrailGrove1` | 2 | the first grove hop, x 340–450 | arc, 4 drops, apex y ≈ 445 |
| `DewTrailGrove2` | 2 | the second ascent, x 560–670 | arc, 4 drops, apex y ≈ 390 |
| `DewTrailGrove3` | 2 | the third ascent, x 790–900 | arc, 4 drops, apex y ≈ 335 |
| `DewTrailMound` | 3 | the mound's crest run, x 1445–1615 | straight run, 7 drops, walk-swept `ground_top_at(x) − 22` (crest drops at y ≈ 454) |
| `DewTrailBrambles2` | 4 | the Brambles2 jump-over, x 2945–3035 | arc, 4 drops, apex y ≈ 450 |
| `DewTrailSteps` | 6 | the StepsP1 catch, x 3700–3800 | arc, 4 drops, apex y ≈ 415 |
| `DewTrailHollow8` | 8 | the hop up to the platform torch, x 5280–5360 | arc, 4 drops, apex y ≈ 420 (above the y≈476 torch flight lanes) |
| `DewTrailField9` | 9 | the BrambleField jump-over, x 5640–5770 | arc, 5 drops, apex y ≈ 445 |
| `DewTrailPlateau10` | 10 | the bounce up to MeadowPlateau, x 6400–6510 | arc, 5 drops, apex y ≈ 365 (the −650 launch parabola) |
| `DewTrailCanopy11` | 11 | the vine release onto CanopyPlateau2, x 6935–7020 | arc, 4 drops, apex y ≈ 345 |
| `DewTrailChute12` | 12 | the Long Chute ride, x 7310–7470 | straight run, 6 drops, ride-swept `ground_top_at(x) − 22` |
| `DewTrailGapA` | 13 | Gap A's full-speed hop, x 7760–7830 | parabola arc, 4 drops, apex y ≈ 440 |
| `DewTrailLedge` | 13 | the leaf-ledge bridge, x 7995–8055 | straight run, 4 drops, walk-swept y ≈ 433 (ledge top 455 − 22) |

The cracked-wall pocket's hoard (`DewHoard13` in the placements table) is
the trail family's showcase — the one trail that is itself the reward.

## Completion criteria

- **Level complete**: entering the Wonder Gate trigger (x≈8340, Zone 13)
  locks input and shows the completion overlay — run time, records x/13
  (total counted from the scene), and "Press R to restart" (epic E5; the
  restart re-counts the total from the fresh scene). The gate band
  (8320–8360) sits on the Sunken Hollow's corridor flat (8270–8400): the
  completion corridor is hazard-, critter- and flower-free flat ground by
  construction (audited headless — the nearest approach,
  `StrengthFlower13`'s pickup circle, clears the corridor's west edge by
  3 px), the corridor teleports land at (8280, 484), and the east-edge
  bound reads < 8390 — the trigger fires on the flat at x≈8330 as the
  Hollow's run-out sprint crosses the band, and the input lock settles
  Lumi there. **This supersedes round 5's on-the-flat-7530 pin exactly the
  way round 5 superseded round 3's on-the-ledge pin** (recorded the way
  round 3 recorded the Perch's removal): the finale is now the Hollow's
  gap-and-ledge run-out — the teaching pit, the spitter's flat, the
  leaf-ledge bridge and the cracked-wall nook all sit west of the
  corridor — and the gauntlet sprint now EXITS east onto its flat shelf
  with no completion. The single move is pinned in `test_gauntlet.gd`
  (d) (the exit), `test_completion.gd` / `test_completion_trigger.gd`
  (the moved corridor and the 13-record totals) and
  `test_hill_country.gd` (m) (the on-the-flat finale at x≈8330).
- **All four gates are structural**: unchanged — the only path east
  passes the Gatekeeper's vine gate (2550), the Bloomstone thorn gate
  (3150), the Twin Gates (thorn 4500, vine 4940), and the Lantern Hollow
  vine gate (5570) — reaching the Wonder Gate implies every puzzle is
  solved; no separate puzzle-state check is needed at completion (the
  known boulder-as-a-step sequence break stays post-MVP, EPICS.md
  backlog). Nothing west of 7760 moves except the audited dynamism set —
  `Hopper2` in the zone-3 free stretch and the dew trails (Area2D
  pickups that cannot alter a trajectory); the four gates, the puzzle
  grounds, the torch flight lines, every critter patrol, every
  walk-under and every checkpoint keep their exact numbers, so the
  argument holds unchanged.
- **Records are optional but tracked**: the overlay shows the count;
  "13/13" is the 100% flourish; the gauntlet ledge (Record9), the Hollow
  platform (Record8), the flower-required plateaus (Record10), the vine
  ride (Record11), the mid-chute sweep (Record12) and the Hollow's bridge
  hop (Record13) ask for the hardest catches in the level.
- **Fall/respawn policy (round 3, grown by round 6)**: hearts, hazards,
  and checkpoint lanterns replace the old no-fail walk — kindly. The
  README's old "no timers, no fail-state pressure" resolves on both
  axes: **zero clocks anywhere** (wonders permanent, no torch timers, no
  countdowns — the platform phases, crumble cycles, hopper/spitter state
  cycles and vine/chute/flier sines are physics, not clocks), and the
  fail-state pressure is the kind kind — dense lanterns, hearts refill
  on every touch, one-heart falls, and deaths that never lose records,
  dew tallies, gate progress, or torch progress. A mistake costs a
  moment, never the run. Round 6's pits ride the same flow: a pit fall
  IS a fall-out — one heart, respawn at the last lantern (or the
  spawn), never instant death — and the east fall edge (x > 8400) is
  unreachable past the full-height completion trigger.
- **MVP exit**: completable start→end in ~16–22 min; all 13 records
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
| 3 | `visuals/05-puzzle-strength.png`, `visuals/pass-1-storybook/11-puzzle-strength.png` | Wonder flourish; boulder rumble; rune chime; gate creak; first hurt + critter pop cues; the hopper's landing thud (round 6) |
| 4 | `visuals/06-puzzle-embers.png`, `visuals/pass-1-storybook/06-puzzle-embers.png` | Fireball whoosh; flame crackle; record chime; checkpoint chime |
| 5 | `visuals/pass-1-storybook/05-world.png` | Wind gusts ahead of the ascent (design intent, E4 review) |
| 6 | `visuals/01-gameplay.png` (platform rhythm) | Closer footsteps on the Steps; crumble shake reuses the rumble |
| 7 | `visuals/06-puzzle-embers.png`, `visuals/05-puzzle-strength.png` | Whoosh + rumble as one sequential beat (existing cues) |
| 8 | `visuals/09-night-lofi.png` (lantern glows) | Torch-light crackle cues; the order-chain snuff gutters with the same crackle |
| 9 | `visuals/03-key-art.png`, `visuals/09-night-lofi.png` | The gauntlet's chain rides the established cues (elevator, crumble, critter pop) |
| 10 | `visuals/01-gameplay.png`, `visuals/pass-1-storybook/05-world.png` | The bounce boing (reused); the teaching chute's hiss (`play_slide`) |
| 11 | `visuals/pass-1-storybook/05-world.png`, `visuals/01-gameplay.png` | Vine grab reuses the creak; the release plays the existing jump cue |
| 12 | `visuals/03-key-art.png` | The big slide's hiss into the run-out over the loop |
| 13 | `visuals/03-key-art.png`, `visuals/01-gameplay.png` | The Hollow's gap beats ride the established cues (hop thud, fireball lob, critter pop); the cracked wall rumbles; the dew chime (`play_dew`) — the flourish family's debut; the pit-fall wind (`play_fall_wind`) |

Style notes: painterly rendering with soft gradients and visible brush
texture (README Art Style); the fire palette follows
`visuals/06-puzzle-embers.png` — crimson, dark orange, flame gold; UI stays
minimal and rounded (HUD skin is E2). Round 3's procedural cues (hurt,
death, checkpoint chime, critter pop, mushroom boing) follow the same
soft-never-shrill rule, and so do rounds 5–6's — **three new streams
total across both rounds**: the chute hiss `play_slide` (a
whoosh-builder reuse), the dew chime `play_dew` (the chime builder at
880 Hz), and the pit-fall wind `play_fall_wind` (a whoosh builder,
fired in `fall_out()`); everything else reuses — hopper landings
`play_footstep`, critter pops `play_critter_pop`, the spitter's wind-up
`play_creak` and lob `play_fireball`, the wall crumble `play_rumble`,
the bounce `play_boing`, the vine grab `play_creak`. The reactive world
moves without announcing (it bends, bursts, nods and drifts — no cue of
its own); the ambient density extension follows
`TerrainProfile.ground_top_at(x)` east onto the Hollow, all
phase-locked and position-locked.

## Build notes

**Exists today** (branch `add-wonderland`, through E6 + E5 + rounds 2–4 +
round 5's landed hills task): the level scene
(`scenes/levels/level_01.tscn` — playable ground −100…6000 top y=500, the
grove platforms, the Tinderwood Steps, the Lantern Hollow platform, nine
records, spawn, gradient sky + two painted hill layers), the Gatekeeper
assembly
(`scenes/puzzle/garden_gatekeeper.tscn`), the Bloomstone Path assembly
(`scenes/puzzle/bloomstone_path.tscn` — puzzle ground 2700…3600, thorn-vine
gate, torch stands, fireball), the Twin Gates assembly
(`scenes/puzzle/twin_gates.tscn`), the Lantern Hollow assembly
(`scenes/puzzle/lantern_hollow.tscn`), the Wonder Gate
(`scenes/levels/wonder_gate.tscn`) + completion trigger at (5900, 400) with
the completion overlay (`scenes/ui/completion_overlay.tscn`, records total
counted from the scene) and restart action, the wonder flowers
(`scenes/wonders/wonder_flower.tscn`), the vinyl records
(`scenes/collectibles/vinyl_record.tscn`), the scripts behind them, the
landed round-5 terrain seam (`scripts/terrain_profile.gd`,
`scripts/hill_terrain.gd`, `scripts/terrain_visual.gd` — the painterly
slope rendering; systems proven synthetically by `tests/test_hills.gd`,
no level nodes placed yet), and twenty-six headless tests under `tests/`.

**To build** (planned nodes by role — no files exist yet):

- *Round 3* (per `.opencode/plans/wonderland-round-3/plan.md`): the hearts
  system (HUD pill + damage/death flow in `scripts/game_state.gd` and
  `scripts/player.gd`), permanent wonders (no expiry, no countdown), the
  wayshrine checkpoint lanterns + fall-out respawn + wonder-flower
  regrow, the Brambling enemy (stomp + fireball kills), the bramble patch
  hazard, the moving platform (Ferry1, GauntletElevator), the crumbling
  platform (Crumble1, Crumble9), the zone 3/4 hazard ramp, the order-chain
  torch door, the Long Meadow gauntlet (Perch removed, Record9 moved), the
  ambient forest pass, squash mushrooms and pushable pebbles, and the art
  contract's round-3 addendum.
- *Round 5* (per `.opencode/plans/wonderland-round-5/plan.md` — its
  remainder absorbed by round 6, ONE combined round, user decision): the
  player's chute seam (`chute_acceleration` / `chute_max_speed` /
  `chute_steer` + `play_slide`), the bounce flowers
  (`scripts/bounce_flower.gd` + the `bounce(impulse)` seam), the grab vines
  (`scripts/grab_vine.gd` + the grab/release seams + Lumi's `grab`
  state), the west `MeadowMound`, the east extension — zones 10–12,
  Checkpoint7/8/9, Records10–11–12, the ambient density extension onto
  the hills — and the Wonder Gate relocation, re-pinned below.
- *Round 6* (per `.opencode/plans/wonderland-round-6/plan.md`): the eight
  new families — **pits & gaps** (span-split terrain + pit-wall paint +
  `play_fall_wind`), **one-way leaf ledges** (jump-through from below,
  Down+Jump drop-through), the **hopper**, the **flyer** and the
  **spitter plant** (the critter trio; both kill verbs everywhere), the
  **Strength-cracked walls** (player contact or boulder momentum while
  Strength is active; fireballs never crack it), **dew drops** (trails +
  the self-syncing HUD pill; gone until restart), and the **reactive
  world** (grass parts, flowers nod, bushes burst, butterflies flee,
  fireflies gather — presentation-only) — plus the west dynamism set
  (`Hopper2` + the dew-trail table above), the zone-13 build (The Sunken
  Hollow, every placement in the table above), and the **Wonder Gate's
  single move to (8340, 400)** carrying all the completion churn once
  (band 8320–8360, corridor teleport (8280, 484), east-edge bound
  < 8390 — see Completion criteria).
- *Epic E2 art path* (user-gated, per the contract in
  `docs/art-asset-contract.md`): painted PNGs under `assets/` for Lumi,
  terrain, backdrop, and props — wired area by area with the code-drawn
  art as automatic fallback; none of it changes this doc's geometry.
