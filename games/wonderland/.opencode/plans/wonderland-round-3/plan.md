# Wonderland — round 3: stakes, enemies, precision & a full meadow (level 01 difficulty + density, zero clocks)

## Goal

The user playtested the extended level and reported **"still looking really empty"** and
**"not very difficult at all."** Round 3 answers both on the critical path everyone must
clear: a hearts + damage + death system with checkpoint lanterns, one enemy kind (the
Brambling) plus bramble hazards, moving and crumbling platforms, an order-chain Lantern
Hollow and a Long Meadow finale gauntlet — plus a code-drawn ambience pass (trees, flora,
butterflies/fireflies, more clouds), interactive props, and a difficulty-curve rewrite of
`docs/level-01-design.md`. Two user decisions shape all of it: **wonders become
permanent** ("effects shouldn't have a time limit") and **there are no timers anywhere**
— no wonder countdown, no torch burn-out. The 2026-12-28 plan gate then resolved all
eleven open questions — ten approved as proposed, one amendment: **the Brambling gains
stomping** (a second kill verb beside the Embers fireball). The painted-PNG art path
stays user-gated exactly as-is; only the contract doc grows rows for the new props.

## Non-goals

- **No pits.** Ground stays continuous x −100…6000 — verified load-bearing (the completion
  corridor, `test_traversal`'s safe-fall pin, and the KILL_Y math all ride on it). Round 3's
  hazards sit ON the ground; falling off any platform lands on ground (light stakes: a
  re-climb, or a heart in brambled stretches). The design doc's ground paragraph is
  reworded honestly for the new fall cost, not for pits.
- **No new wonder kinds; the two existing wonders become permanent** (user decision — the
  8 s windows and the HUD countdown are gone; a wonder ends only by switching, death, or
  restart). **Two kill verbs (2026-12-28 gate amendment):** the Embers fireball and the
  stomp; Strength never interacts with critters (no bonk). `scripts/player.gd` gains
  only the stomp-bounce seam (one const + one tiny method, task 6) — its movement tuning
  stays untouched (the 5 pinned checks hold).
- **No countdown clocks anywhere** (user decision): no torch burn-out timers — the
  Lantern Hollow's round-3 depth is the west→east order chain, not a clock. The moving
  platforms' sine phase and the crumbling ledges' touch→regen cycles are platforming
  physics the user explicitly requested for difficulty — they are NOT clocks and stay
  (settled decision 17).
- **No PNGs land this round.** Everything is code-drawn (`palette.gd` tones, `_draw`);
  the E2 painted-path items stay gated; `visuals/` untouched. The contract doc gains rows
  only.
- No Level 02, title screen, pause, save system, web build; `review/` never staged;
  `.opencode/handoff.md` untouched; no per-frame randomness anywhere (headless determinism).
- Heart *pickups* are out — lanterns refill hearts; vinyl records stay the only collectibles.

## Context (verified at HEAD on branch `add-wonderland`, 8 commits ahead of origin)

**Runtime-verified at `64fa69c "minor fix"`** (working tree clean): the full 16-test suite
and the level smoke re-ran green at exactly the baselines below — the plan's numbers ride
a verified base. `64fa69c` also deleted the temporary debug-capture autoload
(`tests/capture_boot.gd`); `project.godot`'s autoloads are `GameState` and `Audio` only,
so the smoke command boots the plain main scene.

**Load-bearing today:** ground −100…6000 top y=500 in three overlapping StaticBody2Ds
(`Ground` 3200×120 @ (1500,560), puzzle grounds 2100…2800 & 2700…3600, `EastGround`
2500×120 @ (4750,560)); 9 records; 5 gates all pinned unjumpable (`tests/test_gates.gd`
MARGIN 25, 20 ok); `WonderGate` trigger 40×200 @ (5900,400) — band x 5880…5920, y
300…500 — band-top margin 50 pinned; StepsP1/P2/P3 @ (3765,458)/(3983,398)/(4199,336),
tops 443/383/321 (rises 57/60/62 from the ground, gaps 78/76 — the apex-67.5 band; P1's
rise is 57 — the design doc's "rise 58" is off by one and task 2 corrects it); Perch
140×20 @ (5700,450) top 440 (8 px walk-under); Record9 @ (5700,410); Lantern Hollow
torches 5180/5290/5380/5510 (gate 5570), idempotent, permanent; Twin Gates thorn 4500 /
boulder 4650 / plinth 4850 / vine 4940; completions corridor: `test_completion` +
`test_completion_trigger` teleport to (5770,484) and run east — **the stretch 5770–5900
must stay hazard-free**.

**Jump math (design constraints reused all round):** run 230 px/s, gravity 1500, jump
−450 → apex 67.5; rising hops fair at rises 57–62 / gaps 74–78; rises > ~65 unreachable;
flat gaps ≤ ~99; full-speed walk-off drift ≈ 110–210 px (P3's east edge 4269 tops out at
~4471 vs the thorn gate face 4482 — a 16 px margin that **forbids any zone-6 platform east
of ~4270**; the round-3 chain respects it).

**Test patterns (all 16 files read):** `extends SceneTree`, `_initialize → await _run()`,
`await physics_frame` before touching autoloads, `_check` + PASS line + quit(0/1);
teleports settle free of puzzle state; every run must fit `--quit-after 900`.
`tests/test_level.gd` is 0-ok but **asserts real behavior**: a KILL_Y fall respawns the
player at the spawn with zero velocity, and a fallen boulder resets — both stay true
under the new policy (the default respawn point is still the spawn until a lantern is
touched). Baselines: player_movement 5, wonder 3, strength_puzzle 3, fireball 4, shoot 5,
embers_puzzle 8, level_flow 21, completion_trigger 6, completion 12, lumi_anim 7, gates
20, traversal 7, twin_gates 6, lantern_door 6; level + collectibles bare PASS (16 files).
`start_wonder(wonder, duration)` is called with a duration in five existing tests
(`test_strength_puzzle` L35, `test_embers_puzzle` L115, `test_shoot` L42,
`test_twin_gates` L69, `test_completion_trigger` L52) — task 4 updates all five
call sites mechanically.

**Systems seams round 3 plugs into:** `scripts/game_state.gd` (records/wonders/is_completed
+ `reset_run`), `scripts/player.gd` (early-return input lock on `is_completed` — the
death lock mirrors it; `_punch_squash`, `Audio.play_*`), `scripts/level.gd` (`_ready`
scans groups/children — boulders, Record* count; `_physics_process` KILL_Y + boulder
respawn), `scripts/fireball.gd` routing (`_on_body_entered`: player pass-through →
thorns burn → any other body despawns the ball; areas only `torch`), `scripts/torch.gd`
(idempotent `light()` + `lit` signal, `_process` flicker — the order-chain logic rides
its signal), `scripts/audio.gd` (per-cue `AudioStreamPlayer`s built in `_ready`; headless
= Dummy driver, silent — new cues are free for tests), HUD lives in `scenes/main.tscn`
(`HUD/RecordLabel` @ (24,24), `HUD/WonderLabel` @ (24,70), shared `Style_hud` pill — a
hearts pill slots at (190,24)), `scripts/completion_overlay.gd` (`Records: %d/%d`),
`scripts/terrain_visual.gd` (any new platform gets the painterly top from the one script).

**Round-2 precedents this round reuses:** the per-task gates (gdformat/gdlint → re-read;
`--import`; every test `-s`-run clean; smoke `--quit-after 120` redirected to a file then
`echo $?`); "split tests or trim windows before ever weakening an assertion"; cues folded
into feature tasks (the torch-light cue already reuses the flame crackle — the chain's
snuff cue reuses it again); placements pinned in `test_level_flow.gd`'s dict; the tuning
protocol (±4 px inside the band, doc + plan amended in the same commit).

## Settled design decisions (the forks, grounded; confirmed at the 2026-12-28 user
gate — ten questions approved as proposed, one amendment: stomping added to decision 5)

1. **Hearts — 3, text pill, one damage API.** `GameState` gains `hearts := 3`,
   `max_hearts := 3`, `hearts_changed` + `player_died` signals, `lose_heart()` /
   `restore_hearts()`; `reset_run()` restores hearts (a restart never inherits 0 —
   pinned in `test_completion`, whose restart check folds into task 3, 12 → 13 ok).
   HUD: a `HeartsLabel` pill ("Hearts: %d") at
   `offset_left 190, offset_top 24` beside the records pill, same rounded skin (the
   ♥-glyph alternative is rejected: default-font coverage risk on the web path;
   approved as proposed at the gate — question 1). Damage interface: hazards/enemies call `player.take_damage(source_x)` —
   the player owns i-frames (`INVULN_TIME 1.0 s`, sine-flicker on `LumiVisual.modulate.a`,
   deterministic) + hurt knockback (`KNOCKBACK_X 180` away from the source,
   `KNOCKBACK_Y −260` pop). `GameState.lose_heart()` emits `player_died` at 0; the player
   sets `is_dead` + locks input (the `is_completed` pattern) + plays the cue. No heart
   pickups; lanterns refill.
2. **Death — the level owns the cinematic.** `level.gd` connects `GameState.player_died`:
   `end_wonder()` (a fresh attempt starts clean) → fade `LumiVisual.modulate:a → 0`
   (0.35 s) → teleport to the respawn point + zero velocity + camera
   `reset_smoothing()` (the existing KILL_Y pattern) → `restore_hearts()` → reset
   critters → regrow consumed flowers → fade in → `player.revive()`. Records, gate and
   torch progress never regress; crumbled platforms regen on their own cycles.
3. **Checkpoints — wayshrine lanterns, 6 of them, eastward-only.** A post lantern
   (`scenes/props/checkpoint_lantern.tscn`, Area2D r 18 at the head, Marker2D `Respawn`
   child) glows warm when lit. Touch = `hearts restored + checkpoint chime`; the level's
   `_respawn_point` moves only eastward (`pos.x > _respawn_point.x`), so walking back
   west never regresses it. Placements: CP1 (1050), CP2 (2850), CP3 (3650), CP4 (4445),
   CP5 (5020), CP6 (5600) — all at node y 470, respawn marker global y 484. The
   marker sits at local (-34, 14) — deliberately **west of and outside the r-18
   trigger circle**: an in-circle marker (the original (0,14)) let the physics
   server's teleport-lagged overlap tracking re-fire `body_entered` on the next
   fall-respawn and refill the heart the fall had just cost (found by test (e));
   respawns never sit inside a trigger. This
   **reverses the post-MVP "soft checkpoints" backlog line** (EPICS.md) — round 3 ships
   it, including **wonder-flower regrow on death** (the level snapshots every
   `WonderFlower` child's scene/position/`wonder_name` at `_ready` — no `duration` any
   more, task 4 landed first — and re-instantiates missing ones on respawn, same node
   names), which is what keeps the order-chain Lantern Hollow soft-lock-free (mandate:
   "round 3 reverses that decision").
4. **KILL_Y falls — one heart, lantern respawn, i-frame-proof.** `player.fall_out()`
   bypasses the i-frame guard (a fall is not a hit): lose one heart, then respawn at the
   lantern if alive, or the death flow if not (which also restores to 3 — dying is the
   full reset, intended). `test_level.gd`'s spawn-respawn assertion survives: with no
   lantern touched the point is still the spawn.
5. **Enemy — one kind, the Brambling — two kill verbs (gate amendment: stomping
   added).** A round mossy bramble-ball (deep sage body, dark thorn spikes, blinking
   cream eyes — the thorn gate's language, phase-locked waddle bob).
   `CharacterBody2D` + hurt `Area2D` (CircleShape2D r 16, offset to local (0, −8)
   toward the head) polling overlapping player bodies each physics frame, branching
   **stomp before damage** (damage re-triggers after i-frames; the player's guard
   makes it a no-op mid-i-frames). **The stomp — deterministic and frame-exact:** the
   overlapping player is falling (`velocity.y > 0.0`) AND its capsule bottom is
   above the critter's centerline → `die()` (the shared squash/fade death + pop cue)
   + `player.stomp_bounce()` sets `velocity.y = STOMP_BOUNCE (−300 → 30 px apex)` in
   the stomp frame — the only new seam in `player.gd`, no tuning touched. The
   head-offset is what makes it race-free: the hurt circle's overlap begins 12 px
   before a falling capsule can touch the body (circle top = center − 24 vs body top
   = center − 12), so the player is always classified while genuinely falling —
   landing on the body can never zero the velocity condition first (the game's
   fastest stomp-relevant fall ≈ 8 px/frame < the 12 px pre-contact band).
   **Anything else is contact damage:** `take_damage(critter.x)` (i-frames apply; the
   stomp branch needs none — landing on a critter always kills); a ground walk-in
   may read mid-gravity `velocity.y > 0` but its capsule bottom sits below the
   centerline → damage. **The fireball (unchanged):** `fireball.gd` gains a `critter`
   group branch — `body.die()`, **ball spent** (no pierce; consistent with
   thorn/torch spending). **Strength never interacts** (no bonk); jumping and
   platforms remain the dodge (MeadowHop1 teaches platform-dodging — and is the
   stomp perch, task 10). Ground patrol at 60 px/s between `spawn_x ± patrol_half`,
   flip at extents or walls. `die()`: dead flag + collision off + fade/shrink tween
   (stays node-alive) + pop cue; `reset()` on player death revives it at its spawn —
   enemies respawn on death (each attempt is fresh). With permanent Embers (decision
   16) every critter east of a flower is also snipeable from range — **dodge-or-kill
   is the enemy model: the stomp free, the fireball ranged**; the pre-flower
   stretches (zone 3 before any flower, zone 7's approach before `EmbersFlower7`)
   are stomp-or-dodge, never defenseless. **Honest difficulty note:** the stomp is
   the free kill verb — no Embers needed — so encounters land slightly easier than
   the fireball-only design; the ramp compensates via placement/counts exactly as
   already planned (decision 13's distribution stands).
6. **Hazards — permanent on-ground bramble patches, not burnable.** `Area2D`
   (rect `patch_width × 20` on the ground band, shape duplicated + resized per instance)
   polling overlapping players each physics frame: one heart + knockback away from the
   patch center. Not in group `thorns` (fireballs pass through — pinned), never fade or
   regrow; the jump-over is always available (width 60 ≪ 99 flat range). The big
   BrambleField (90 wide) is jumpable only at a perfect full-speed takeoff — light
   stakes by design; the chain above it is the reliable no-damage route.
7. **Moving platforms — one script, two uses, phase-locked.** `moving_platform.tscn` =
   `AnimatableBody2D` 100×20 + `TerrainVisual`; `position = origin + amplitude *
   sin(TAU * _time / period)` with `_time` accumulated from `_physics_process` (fixed
   1/60 headless → frame-exact; never `Time.get_ticks_msec()`); `sync_to_physics` carries
   riders. Zone 6: **Ferry1** (3983, 393), amplitude (55,0), period 5 — replaces StepsP2
   (same catch height, top 383). Zone 9: **GauntletElevator** (5700, 428), amplitude
   (0,26), period 5 — top oscillates 392–444: the ground catch (rise 56) exists only
   near the low phase — the round's phase-locked hop; at its lowest the platform's
   bottom (464) clears both a walking player's head (468, 4 px) and the field
   critter's body top (476, 12 px) — the amp-40 draft overlapped both (a correction
   folded with the gate update: the stomp's hurt-circle offset exposed the geometry);
   Crumble9 (top 373) is unreachable from the ground (rise 127 > band) and from the
   elevator's low phase (rise 71 > 67.5), so the ride up is structurally required.
   The sine phase
   is platforming rhythm, NOT a countdown clock (decision 17).
8. **Crumbling platforms — deterministic from first touch, regen.** StaticBody2D 140×30 +
   `TerrainVisual` + a top-strip Touch `Area2D` (140×8): player stands → 0.8 s shake
   (code-drawn wobble + `play_rumble` reuse) → collision off + fade → 3.0 s regen →
   back. The cycle starts at the touch frame — headless-exact, and a deterministic
   physics cycle, not a clock (decision 17). **Zone 6: Crumble1 replaces StepsP3 at the
   identical (4199,336)** — land, grab Record6, and the ledge crumbles into the descent
   (the fall lands on ground, no damage — the pinned-rise numbers stay). **Zone 9:
   Crumble9 (5830,388)** — the finale sprint (Record9 at (5820,343) mid-ledge) whose
   east tip feeds the Wonder Gate band.
9. **Zone 6 keeps its column.** The chain (ferry + crumble) never leaves x ≤ 4270, so the
   max-jump east-drift still lands west of the thorn gate face 4482 — no new sequence
   break; the zone-7 approach (4130…4482) stays the landing ground.
10. **Zone 8 — the order-chain door (no timers).** The four Hollow torches carry gold
    pips 1–4 (`order_index` export drawn on the stand; 0 = bare — Bloomstone's torches
    and the test fixtures stay untouched); `lantern_hollow.gd` tracks the next expected
    index and connects each torch's `lit` with its index bound: **in-order** advances
    (the fourth opens the vine gate and freezes the chain — the latch, on top of
    `gate.gd`'s structural `open()` latch); **out-of-order** snuffs every lit torch
    (the offender's flame catches and gutters within the same frame — it never stands)
    and resets the board; the gutter cue reuses the flame crackle. Zero clocks — pure
    event order, frame-exact by construction. Soft-lock-free: any wrong shot is
    recovered by relighting from Torch1, Embers is permanent (task 4), and both flowers
    regrow on death. **`test_lantern_door.gd` is genuinely updated in the same commit**:
    (f) is UNCHANGED (the platform flight line never contacts Torch4 — no order question
    even arises), (e)'s crossing proof flips from "lights the fourth stand" to "its
    flame catches Torch4 out of order and is snuffed" (asserting
    `not torch3.is_lit and not torch4.is_lit and _lit_signals == 1`), a new (g) pins the
    snuff-and-recover on a board with progress, and (a)/(b)/(c)/(d) survive with
    in-order shots.
11. **Zone 9 — the Perch is removed.** Its geometry is incompatible with the gauntlet
    (the field must sit under the chain; the Perch's walk-under + the west-approach
    45 px run-up pin it exactly where it is, and the gate at 5900 forbids an east move).
    Record9 moves onto Crumble9 (5820,343); `test_traversal` (f)/(g) are replaced by the
    new `test_gauntlet` (the genuine update); the level_flow Record9 entry updates.
    **Completion fires ON the ledge:** the gate band (5880–5920) overlaps Crumble9's
    east tip (5760–5900), so the full-height trigger fires at x≈5880 while Lumi is still
    aboard — the `is_completed` input lock then settles her in place; the east drop is
    flavor, not the trigger.
12. **Zone 7 depth under pinned tests.** `test_twin_gates` and `test_gates` pin the
    puzzle's operating zone (4420…5010 settles, pushes, hops) — the rework's guard
    patrols 4315–4385: its hurt-circle east reach (4401) stays **11 px** clear of the
    gates-test settle capsule's west edge (4422 settle − capsule half-width 10 = 4412)
    — overlap-free, though tighter than the 25 px rule elsewhere (the settle is a
    standing start and its jump arcs push east, away from the reach); the exact numbers
    are pinned in task 13. The checkpoint sits at 4445 between guard and gate. Zone 7's
    identity stays the two-wonder sequence — now **the swap is the tension** (decision
    16), since nothing expires.
13. **Enemy/patch distribution is honest about corridors:** critters Z3:1, Z4:2, Z7:1,
    Z9:1 (the field rider); patches Z3:1, Z4:1, Z9:1 field. Late-ramp difficulty grows
    via precision + the order-chain door + the gauntlet rather than enemy count — the
    Hollow (torch flight lines) and the completion corridor (5770–5900) are structurally
    critter-free (the 2026-12-28 gate approved this distribution — question 5). With
    permanent Embers the zone-4 pair textures the swap: pre-`EmbersFlower` the critters
    are stomp-only (Strength can't touch them, no fireball yet), post-swap the fireball
    adds the ranged kill on top of the stomp.
14. **Playtime & DoD:** target ~12–18 min first run (~7–9 repeat); MVP DoD gains
    "hearts + lanterns: a death costs a checkpoint, never progress" and "zero clocks
    anywhere — wonders permanent, no torch timers". The README Vision line "No timers,
    no fail-state pressure" is now half-stale — round 3 adds hearts (fail-state
    pressure, the kind kind) while removing every clock; the reword (approved
    verbatim at the gate — question 9; lands with task 2) must reflect BOTH truths
    honestly.
15. **Audio (folded into feature tasks, round-2 precedent):** `play_hurt`
    (`_build_sweep(320→160)`) + `play_death` (`_build_sweep(220→70, 0.5 s)`) in task 3;
    `play_checkpoint` (`_build_note_seq` G4→D5) in task 5; `play_critter_pop`
    (`_build_thud(0.06, 0.22, 0.3)`) in task 6; crumble shake reuses `play_rumble`; the
    chain's snuff gutter reuses the flame crackle (no new stream); mushroom squash gets
    `play_boing` (`_build_sweep(180→420)`) in task 17.
16. **Permanent wonders (user decision — "effects shouldn't have a time limit").**
    `start_wonder(wonder)` drops the duration param; `wonder_remaining` and the
    countdown/auto-expiry leave `game_state.gd` (`_process` keeps only the run clock);
    `end_wonder`/`wonder_ended` stay — switching, death, and restart are the only ways a
    wonder ends; the HUD pill shows the wonder's name with no numbers;
    `wonder_flower.gd` drops its `duration` export. Tactical consequence: **wonder
    choice becomes the resource.** The Twin Gates forces Strength over Embers (the
    boulder), which makes the Hollow's Embers flowers structurally necessary
    re-acquisition rather than grace — 8a (5060) is the load-bearing swap point after
    the gate, 8b (5250) stays as post-death grace (both stay placed; their
    `test_level_flow` pins are untouched). The Gatekeeper's old expiry soft-lock risk
    vanishes structurally: Strength persists until swapped, and the Embers flower at
    2900 sits beyond the Gatekeeper's gate, so the swap can never strand the boulder.
    Call-site updates: five existing tests drop their duration args (task 4) —
    assertions and ok-counts untouched.
17. **No timers anywhere (user decision; the interpretation note).** No wonder
    countdown, no torch burn-out — the Hollow's depth is the order chain (decision 10).
    **The moving platforms' sine phase and the crumbling ledges' touch→shake→regen
    cycles are platforming physics the user explicitly requested for difficulty — they
    are NOT countdown clocks and stay; no later pass "fixes" them.** The README Vision
    reword (approved at the gate — question 9; lands with task 2) states both truths:
    hearts exist (kind ones), clocks are gone.

## Task breakdown (one commit each; 18 tasks — systems before the level reworks that
consume them; all `backend` — game code and docs, no ui/ design cycle; every task's
commit flips its EPICS item and stages new `.uid` files)

### Task 1 — record round-3 findings in EPICS.md
- **What:** tracker bookkeeping for the round.
- **Steps:** **E1** — add `todo` items with Scope/Acceptance lines:
  "Round-3 hearts & damage system" (task 3, `test_hearts`; scope notes the
  `test_completion` restart-check fold, 12 → 13 ok), "Round-3 permanent wonders — no
  expiry, no countdown" (task 4, the `test_wonder` switching rewrite; notes the user
  decision), "Round-3 checkpoint lanterns + fall-out respawn + flower regrow" (task 5,
  `test_checkpoints`), "Round-3 Brambling enemy" (task 6, `test_brambling`; scope
  notes the two kill verbs — Embers fireball with the ball spent, and the stomp with
  the player bounce — the gate amendment), "Round-3
  bramble patches" (task 7, `test_brambles`), "Round-3 moving platforms" (task 8,
  `test_moving_platform`), "Round-3 crumbling platforms" (task 9, `test_crumbling`),
  "Round-3 zone ramp 3–4" (tasks 10–11), "Round-3 Tinderwood rework — ferry + crumbling
  ledge" (task 12), "Round-3 Twin Gates approach guard" (task 13), "Round-3 order-chain
  Lantern Hollow — no timers" (task 14, `test_torch_chain`; notes the supersession of
  the timed-torch idea), "Round-3 Long Meadow gauntlet" (task 15, `test_gauntlet`;
  notes the Perch supersession). **E2** — add `todo`: "Round-3 ambient forest pass"
  (task 16), "Round-3 interactive props — squash mushrooms, pushable pebbles" (task 17),
  "Round-3 art contract addendum" (task 18). **E4** — add `todo`: "Round-3 damage &
  checkpoint cues" (flips at task 6 when all four cues exist). **E7** — append a
  round-3 findings note to "Style consistency review" (empty → the code-drawn ambience
  pass + the painted path unchanged; not difficult → the E1 round-3 systems; timers →
  removed entirely, the user's two decisions) and to E1's "Playtest tuning pass"
  (superseded by the round-3 difficulty items; the pass re-runs over the ramped level at
  sign-off). **MVP definition of done:** "~8–12 min" → "~12–18 min", plus "hearts +
  checkpoint lanterns: deaths cost a moment, never progress", plus "zero clocks
  anywhere — wonders permanent, no torch timers"; "all 9 records findable" stays.
  **Post-MVP backlog:** delete the "Zone-entry soft checkpoints and wonder-flower
  respawn" line (round 3 reverses it — now the E1 round-3 items).
- **Files:** `EPICS.md`
- **Commit:** `chore(wonderland): record round-3 findings in epics`
- **test_baseline_change:** none.
- **Done-check:** `grep -c "Round-3" EPICS.md` ≥ 16; `grep -c "soft checkpoints"
  EPICS.md` = 0; the DoD reads "~12–18 min" and "zero clocks"; `grep -c "burn_out"
  EPICS.md` = 0 (the timed variant never shipped); `git ls-files .opencode/plans/
  wonderland-round-3/` shows plan.md (already tracked — this round's plan-update commit
  lands before task 1). No code gates.

### Task 2 — round-3 overhaul of docs/level-01-design.md (+ the README Vision reword)
- **What:** the spec the build tasks implement — the round's design contract.
- **Steps:** rewrite the load-bearing sections:
  - **Round-3 intent paragraph** (the two playtest findings; the chosen direction; the
    two user decisions — permanent wonders, zero clocks).
  - **Wonders section:** the 8 s windows become permanent everywhere they're mentioned
    (zone 3/7 tables, the Gatekeeper's "inside the 8s window", the Hollow's flower
    notes); the Gatekeeper's expiry soft-lock paragraph is replaced with the structural
    argument (decision 16); the Twin Gates paragraph reframes "strictly sequential" as
    the forced swap, not a clock race.
  - **No-timers interpretation note** (decision 17, verbatim intent): platform phase
    and crumble regen cycles are physics, not clocks; they stay.
  - **Difficulty curve section:** per-zone ramp table — Z1–2 gentle; Z3 first hazards
    (Brambles1 1370–1430 + Brambling1 1150–1300, MeadowHop platforms as the dodge
    route and the stomp perch); Z4 hazard under Embers (Brambles2 2960–3020 +
    Brambling2 2600–2720 + Brambling3 3380–3520) + BloomstoneHop, and the swap texture
    (stomp-only before the Embers flower — the fireball adds the ranged kill after);
    Z6 precision (Ferry1 + Crumble1 replace StepsP2/P3
    at identical numbers; the crumble is the descent; **P1's rise corrected 58 → 57**);
    Z7 the guard (4315–4385, reach 4401 — 11 px clear of the gates-test settle) before
    the sequential puzzle; Z8 the order-chain door (pips 1–4, catch-and-snuff, latch;
    permanent Embers + regrow keep it lock-free); Z9 the gauntlet (BrambleField
    5660–5750 with Brambling5 riding it, GauntletElevator (5700,428) amp (0,26)/period 5
    (the low phase clears both the critter and a walking head — the ground lane never
    blocks), Crumble9 (5830,388), Record9 (5820,343), Perch removed and why, the
    on-ledge completion at x≈5880, and the honest note that the brave ground route
    costs hearts).
  - **Checkpoints & hearts section:** 3 hearts; i-frames 1.0 s + knockback; lantern
    placements CP1–CP6 (1050/2850/3650/4445/5020/5600, node y 470); refill on touch +
    on death; eastward-only respawn point; fall-out = 1 heart; flower regrow on death.
  - **Ground paragraph reworded (honest):** still no pits — playable ground stays
    continuous −100…6000; falls land on ground; the KILL_Y edges (x < −100, x > 6000
    past the gate) now cost one heart and respawn at the last lantern; every hazard
    sits ON the ground.
  - **Fall/respawn policy rewrite:** hearts/death/respawn flow; the "no timers, no
    fail-state pressure" quote resolves on both axes — cozy pressure valves enumerated
    (dense lanterns, refill on touch, deaths never lose records/gates/torch progress,
    i-frames) and zero clocks kept.
  - **Placements table:** all new nodes with exact numbers (the table in this plan);
    Record9's move; the wonder-flower respawn note. **Playtime:** ~12–18 / ~7–9.
  - **"How it's tested":** the 8 new test files + the rewritten traversal/lantern_door
    + the `test_wonder` switching check. **README Vision reword — approved verbatim at
    the gate (question 9):** "No clocks anywhere — wander at your own pace. Hearts
    are few and lanterns are kind: a mistake costs a moment, never the run." (the
    README edit lands with this task; the design doc references the decision).
    **Plus two honest README staleness fixes** (the same decision's consequences —
    permanent wonders make them wrong): README L25 "grant temporary abilities" →
    "grant lasting abilities" (or equivalent), and README L36 "The abilities are
    intentionally temporary" → states they last until replaced/death/restart.
- **Files:** `docs/level-01-design.md`, `README.md` (the approved Vision reword
  + the two "temporary" staleness fixes above)
- **Commit:** `docs(wonderland): overhaul level 01 design for round 3`
- **test_baseline_change:** none.
- **Done-check:** `grep -c "Checkpoint\|Brambling\|Brambles" docs/level-01-design.md` ≥
  10; the placements table lists CP1–CP6 (`grep -c "^| Checkpoint" …` ≥ 6);
  `grep "12–18" docs/level-01-design.md` hits; `grep -c "no pits"
  docs/level-01-design.md` ≥ 1 (the honest reword keeps the claim); Wonder Gate still
  5900; `grep -c "burn_out\|8s window\|8 s window" docs/level-01-design.md` = 0;
  `grep "permanent" docs/level-01-design.md` hits (wonders). No code gates.

### Task 3 — hearts, damage & the death sequence
- **What:** the health system end-to-end.
- **Steps:** `scripts/game_state.gd`: add `hearts`/`max_hearts`, `hearts_changed` +
  `player_died` signals, `lose_heart()` (floors at 0, emits `player_died` at 0) and
  `restore_hearts()`; `reset_run()` restores hearts. `scripts/player.gd`: consts
  `INVULN_TIME/KNOCKBACK_X/KNOCKBACK_Y` before vars (gdlint); `is_dead`, `_invuln_timer`;
  `take_damage(source_x)` (guards: `is_dead`, `is_completed`, i-frames; hurt knockback
  away from the source + pop + `play_hurt` + flicker while invulnerable — deterministic
  sine); `fall_out()` (no guard bypass — same heart loss, no knockback); `_start_death()`
  (`is_dead = true`, input lock mirroring the `is_completed` early-return, `play_death`);
  `revive()`. `scripts/level.gd`: connect `GameState.player_died` → the death cinematic
  (end_wonder → fade out 0.35 s on `Spawn/Player/LumiVisual` → respawn at
  `_respawn_point` (initialized to the spawn) → `restore_hearts` → fade in → `revive`);
  KILL_Y: `fall_out()` + respawn-if-alive (replaces the teleport-to-spawn). HUD:
  `scenes/main.tscn` adds `HeartsLabel` (pill at offset (190,24), text "Hearts: 3");
  `scripts/hud.gd` binds `hearts_changed`. Audio: `play_hurt`/`play_death` streams +
  players. New `tests/test_hearts.gd` (level scene + a main-scene HUD section):
  (a) hearts start 3; (b) `take_damage` from the east → 2 hearts + westward knockback
  + upward pop; (c) an immediate second hit is a no-op (i-frames); (d) after 66 frames
  damage works again; (e) third hit → death: `is_dead`, input locked (jump does
  nothing), `player_died` fired exactly once; (f) the level revives: hearts 3, player
  at the spawn, input live, all within ~90 frames; (g) main scene: `HeartsLabel` reads
  "Hearts: 3" then "Hearts: 2" after a hit. Plus the restart fold: `tests/
  test_completion.gd`'s (d) restart section gains `gs.hearts == 3` alongside the
  records/clock reset — `reset_run` must restore hearts before the fresh scene settles.
- **Files:** `scripts/game_state.gd`, `scripts/player.gd`, `scripts/level.gd`,
  `scripts/hud.gd`, `scripts/audio.gd`, `scenes/main.tscn`, `tests/test_hearts.gd` (new),
  `tests/test_completion.gd`
- **test_baseline_change (genuine):** `test_hearts` NEW — 7 ok-lines.
  `test_completion` 12 → 13 — genuine: the restart section gains the hearts-reset
  assertion in this commit (`reset_run` restores hearts; a restart never inherits 0).
  No other pinned test changes: `test_level.gd` still passes (no lantern touched →
  spawn respawn; the heart cost is invisible to its assertions),
  `test_player_movement` 5 untouched (no tuning changed).
- **Commit:** `feat(wonderland): add hearts, damage, and the death sequence`
- **Done-check:** `test_hearts` exits 0 printing `HEARTS PASS` with 7 ok-lines;
  `test_completion` 13 ok; `test_level`, `test_player_movement` still green (baselines
  unchanged); suite green; import + smoke clean; EPICS flip.

### Task 4 — permanent wonders (no expiry, no countdown)
- **What:** the user's "effects shouldn't have a time limit" decision — wonders last
  until replaced, death, or restart.
- **Steps:** `scripts/game_state.gd`: `start_wonder(wonder: StringName)` drops the
  duration param; remove `wonder_remaining` and the countdown/auto-expiry block from
  `_process` (the run-clock accumulation stays); `end_wonder`/`wonder_ended` retained
  (switching + death + restart are the only endings). `scripts/wonder_flower.gd`: drop
  the `duration` export and its pass-through. `scripts/hud.gd`: the wonder pill becomes
  a persistent active-wonder label — text = the wonder's capitalized name set once on
  `wonder_started`, hidden on `wonder_ended`; remove the `%.1fs` formatting and the
  per-frame `_process` text update. `scenes/main.tscn`: the `WonderLabel` placeholder
  text "Strength — 8.0s" → "Strength" (cosmetic, same node). `tests/test_wonder.gd` —
  genuine rewrite of the expiry check (3 ok stays 3): (a) `gs.start_wonder(&"strength")`
  → active + `wonder_started` once ("wonder starts and emits wonder_started");
  (b) wait 120 frames (2 s — past the old 0.5 s test window) → still
  `&"strength"`, `wonder_ended` never fired ("wonders never expire on their own");
  (c) the embers flower pick switches → `active_wonder == &"embers"`, the flower freed,
  `wonder_ended` exactly once (from the switch) ("an embers flower switches the active
  wonder — ends strength exactly once"). Call-site updates (genuine — the API changed;
  assertions and ok-counts untouched): `test_strength_puzzle.gd` L35,
  `test_embers_puzzle.gd` L115, `test_shoot.gd` L42, `test_twin_gates.gd` L69,
  `test_completion_trigger.gd` L52 — drop the duration args; also update the docstrings
  that describe the timer.
- **Files:** `scripts/game_state.gd`, `scripts/wonder_flower.gd`, `scripts/hud.gd`,
  `scenes/main.tscn`, `tests/test_wonder.gd`, `tests/test_strength_puzzle.gd`,
  `tests/test_embers_puzzle.gd`, `tests/test_shoot.gd`, `tests/test_twin_gates.gd`,
  `tests/test_completion_trigger.gd`
- **test_baseline_change (genuine):** `test_wonder` 3 ok stays 3 — the expiry check
  becomes the never-expires + switching checks (behavior genuinely changed per the
  user decision; the run gets faster — the expiry wait is gone). The five call-site
  tests stay green at unchanged baselines (3/8/5/6/6).
- **Commit:** `feat(wonderland): make wonders permanent`
- **Done-check:** `test_wonder` exits 0 printing `WONDER PASS` with 3 ok
  (start / never-expires / flower-switch); `test_strength_puzzle` 3,
  `test_embers_puzzle` 8, `test_shoot` 5, `test_twin_gates` 6,
  `test_completion_trigger` 6 all green (call-site-only updates); `grep -rn
  "wonder_remaining" scripts/ tests/` → empty; suite green; import + smoke clean;
  EPICS flip.

### Task 5 — checkpoint lanterns, fall-out respawn & flower regrow
- **What:** the reversal of the post-MVP checkpoints line.
- **Steps:** new `scripts/checkpoint_lantern.gd` (Area2D, group `checkpoint`, signal
  `touched(respawn: Vector2)`; body_entered player → always `GameState.restore_hearts()`;
  first touch also lights the lantern (warm glow + flicker, the torch's pattern),
  plays `play_checkpoint`, emits `touched` with the `Respawn` marker's global position;
  drawn: post from local +2…+30, hanging lantern head at the origin, unlit ember dot →
  lit flame-gold flicker) + `scenes/props/checkpoint_lantern.tscn` (CircleShape2D r 18
  at the head, `Marker2D "Respawn"` at (-34,14) outside the trigger circle → global (x-34, 484)). `scripts/level.gd`:
  `_respawn_point` init = spawn; connect all `checkpoint` group nodes in `_ready`;
  `_on_checkpoint_touched(pos)` moves the point only eastward; snapshot every
  `WonderFlower` child (name → scene preload + position + `wonder_name` — no
  `duration`, task 4 removed it) in `_ready` and re-instantiate missing ones in the
  death flow (same names). Audio: `play_checkpoint`
  (`_build_note_seq([392.0, 587.33], 0.3, 0.14, 0.35)`). Place `Checkpoint1` at
  (1050, 470) in `level_01.tscn` (the system's proof placement; the remaining lanterns
  land with their zone tasks). New `tests/test_checkpoints.gd`:
  (a) KILL_Y fall with no lantern → respawn at the spawn + one heart lost (3→2);
  (b) drain 2 hearts, walk through Checkpoint1 → lantern lit + hearts restored to 3;
  (c) KILL_Y fall again → respawn at Checkpoint1's marker (±3 px), heart lost;
  (d) pick `StrengthFlower` (teleport onto it) then die → after the respawn the flower
  node exists again at (1900,464) with `wonder_name == &"strength"` and
  `active_wonder == &""` (the death ended the wonder);
  (e) dying resets the respawn state cleanly (a second fall respawns at the lantern
  again).
- **Files:** `scripts/checkpoint_lantern.gd` (new), `scenes/props/checkpoint_lantern.tscn`
  (new), `scripts/level.gd`, `scripts/audio.gd`, `scenes/levels/level_01.tscn`,
  `tests/test_checkpoints.gd` (new), `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_level_flow` +`Checkpoint1` entry → 22
  ok-lines. `test_checkpoints` NEW — 5 ok-lines. (`test_level.gd` stays green: its
  fall happens before any lantern exists in that scene instance.)
- **Commit:** `feat(wonderland): add checkpoint lanterns and fall-out respawn`
- **Done-check:** `test_checkpoints` exits 0 printing `CHECKPOINTS PASS` with 5 ok;
  `test_level_flow` 22 ok; `test_level` still exits 0; suite green; gates clean; EPICS
  flip.

### Task 6 — the Brambling enemy (two kill verbs: fireball + stomp)
- **What:** the round's one enemy kind, wired into fireball routing, the stomp seam
  and death resets (gate amendment: stomping added).
- **Steps:** new `scripts/brambling.gd` (CharacterBody2D, group `critter`; exports
  `speed := 60.0`, `patrol_half := 60.0`; `_spawn_x` captured at `_ready`; `_dir`;
  `is_dead`; `_physics_process`: gravity, patrol between extents (flip at bounds or
  `is_on_wall`), move_and_slide; hurt `Area2D` child — CircleShape2D r 16 at local
  (0, −8), toward the head — polls overlapping player bodies each physics frame with
  the **stomp-before-damage branch**: stomp = `body.velocity.y > 0.0` AND the
  player's capsule bottom above the critter's centerline → `die()` +
  `player.stomp_bounce()`; any other overlap → `take_damage(global_position.x)`
  (i-frames apply; the stomp branch needs none); the head offset is load-bearing:
  overlap begins 12 px before a falling capsule can touch the body (circle top =
  center − 24 vs body top = center − 12), so the stomp is always classified while
  the player is still falling — landing on the body can never zero the velocity
  condition first (decision 5's race-free argument); `die()`: `is_dead`, both
  collision shapes off (`set_deferred`), shrink+fade tween → invisible,
  `play_critter_pop` (shared by both kill verbs — no new cue); `reset()` revive at
  spawn. `scenes/critters/brambling.tscn` (CircleShape2D r 12 + the offset hurt
  CircleShape2D r 16 — the horizontal reach is unchanged by the vertical offset, so
  task 13's 4401/4412 clearance numbers stand). `_draw`: mossy round body (sage
  cascade, lit crescent), dark thorn spikes around the crown, two eyes with a
  deterministic blink, waddle bob phase-locked to its own x. `scripts/player.gd`:
  the stomp's one seam — `const STOMP_BOUNCE := -300.0` (30 px apex at gravity 1500)
  before vars (gdlint) + `func stomp_bounce() -> void: velocity.y = STOMP_BOUNCE`;
  no tuning change, none of the 5 pinned movement checks touched; the only caller
  is the critter's stomp branch, and a locked player (`is_dead`/`is_completed`) is
  settled at zero velocity, so the seam cannot fire for them.
  `scripts/fireball.gd`: in `_on_body_entered`, before the fall-through —
  `if body.is_in_group("critter"): body.die(); queue_free(); return` (ball spent,
  no pierce). `scripts/level.gd`: `_reset_critters()` in the death flow
  (`get_tree().get_nodes_in_group("critter")` → `reset()`). Audio:
  `play_critter_pop` (`_build_thud(0.06, 0.22, 0.3)`); the stomp kill reuses it. New
  `tests/test_brambling.gd` (synthetic: ground + critter + player; `critter.reset()`
  + `gs.restore_hearts()` between the damage/kill checks so each starts from 3
  hearts, live critter): (a) patrol — moves ≥ 10 px and turns around within its
  bounds (small `patrol_half` export set by the test); (b) walking into it costs a
  heart + knockback — the not-a-stomp ground case (capsule bottom below the
  centerline → damage regardless of mid-gravity velocity jitter); (c) a fireball
  kills it AND the ball is freed (spent, no pierce); (d) the dead critter no longer
  damages (walk over the spot — hearts unchanged); (e) the stomp — teleport 40 px
  above with `velocity.y = 100.0` (already falling — immune to the player/critter
  physics order), fall on → critter `is_dead` AND hearts still 3 AND the player
  bounced (`velocity.y < 0.0` the frame after — the branch flipped a fall into an
  upward bounce; a misclassification would instead have cost a heart); (f) a rising
  touch is NOT a stomp — teleport overlapping from the side with
  `velocity.y = -450.0` → heart lost, critter alive (the same branch also guards
  the falling side-touch: capsule bottom below the centerline). No level placements
  yet (zone tasks place them).
- **Files:** `scripts/brambling.gd` (new), `scenes/critters/brambling.tscn` (new),
  `scripts/player.gd`, `scripts/fireball.gd`, `scripts/level.gd`, `scripts/audio.gd`,
  `tests/test_brambling.gd` (new)
- **test_baseline_change (genuine):** `test_brambling` NEW — 6 ok-lines (old → new:
  4 → 6 — the gate's stomp amendment added (e) the stomp+bounce check and (f) the
  not-a-stomp rising touch before the task ever ran). `test_fireball` stays 4 (no
  critters in its synthetic scene; the routing change is pinned where it is
  exercised — `test_brambling` (c) on a real critter scene).
  `test_player_movement` stays 5 — the bounce seam adds one const + one method, no
  tuning change, no pinned assertion touched.
- **Commit:** `feat(wonderland): add the brambling enemy with stomp kills`
- **Done-check:** `test_brambling` exits 0 printing `BRAMLING PASS` with 6 ok (run 3×
  — the stomp classification is order-immune and now pinned); `test_player_movement`
  5 ok unchanged; `test_fireball` 4 ok unchanged; suite green; gates clean; EPICS
  flips (E1 enemy + E4 cues items).

### Task 7 — bramble patches
- **What:** the ground hazard zones.
- **Steps:** new `scripts/bramble_patch.gd` (Area2D, group `hazard`; export
  `patch_width := 60.0`; `_ready` duplicates the collision shape and resizes it to
  `Vector2(patch_width, 20)`; `_physics_process` polls overlapping bodies → player →
  `take_damage(global_position.x)` — the player's i-frames make re-standing
  re-damage every ~1 s by design; `_draw`: a ground-hugging tangle of dark bramble
  arcs, thorn spikes (the thorn gate's `INK_DARK`), ember dots, a couple of sage
  leaves — painterly, phase-locked to the node x, NO burnability and NO group
  `thorns` membership) + `scenes/hazards/bramble_patch.tscn` (RectangleShape2D 60×20
  placeholder, resized per instance). New `tests/test_brambles.gd` (synthetic): (a)
  walking in costs a heart + knockback away from the patch center; (b) standing in
  it re-damages after the i-frame window (~70 frames); (c) a full-speed running jump
  clears a 60 px patch untouched (the `_hop`-style run-up); (d) a fireball flies
  straight through the patch unimpeded (survives past its far edge — not a torch,
  not thorns).
- **Files:** `scripts/bramble_patch.gd` (new), `scenes/hazards/bramble_patch.tscn`
  (new), `tests/test_brambles.gd` (new)
- **test_baseline_change (genuine):** `test_brambles` NEW — 4 ok-lines.
- **Commit:** `feat(wonderland): add bramble patches`
- **Done-check:** `test_brambles` exits 0 printing `BRAMBLES PASS` with 4 ok; suite
  green; gates clean; EPICS flip.

### Task 8 — moving platforms (the ferry/elevator script)
- **What:** the deterministic carrier, proven before the level consumes it.
- **Steps:** new `scripts/moving_platform.gd` (AnimatableBody2D; exports
  `amplitude := Vector2(55, 0)`, `period := 5.0`; public `origin: Vector2` captured at
  `_ready` — level_flow pins the origin, not the moving position; `_time` accumulated
  in `_physics_process`; `position = origin + amplitude * sin(TAU * _time / period)`
  — absolute-phase sine, zero randomness, zero clocks) + `scenes/platforms/
  moving_platform.tscn` (RectangleShape2D 100×20 + `TerrainVisual` 100×20). New
  `tests/test_moving_platform.gd` (synthetic, ground below): (a) determinism — settle
  2 physics frames first (`_ready` and the origin capture run at the first frame
  in the tree, not during add_child — a frame-zero origin read returns the
  declared default), then after N more frames the position matches
  `ANCHOR + amplitude * sin(TAU * ((2 + N)/60) / period)` within 2 px, computed
  independently in the test against the placed anchor constant, with the origin
  capture pinned to the placement; (b) the carry — teleport the player on
  top, 60 frames, the player's x moved > 15 px with the platform and stayed on it;
  (c) the rider stays aboard across a direction turn (ride 150 frames — still on the
  platform).
- **Files:** `scripts/moving_platform.gd` (new), `scenes/platforms/moving_platform.tscn`
  (new), `tests/test_moving_platform.gd` (new)
- **test_baseline_change (genuine):** `test_moving_platform` NEW — 3 ok-lines.
- **Commit:** `feat(wonderland): add moving platforms`
- **Done-check:** `test_moving_platform` exits 0 printing `MOVING PLATFORM PASS` with
  3 ok (run 3× — determinism); suite green; gates clean; EPICS flip.

### Task 9 — crumbling platforms
- **What:** the timed-by-touch ledges, proven before the level consumes them.
- **Steps:** new `scripts/crumbling_platform.gd` (StaticBody2D; exports
  `shake_time := 0.8`, `regen_time := 3.0`; states idle → shaking (the Touch area's
  player body_entered starts it; code-drawn wobble sine + `play_rumble` once) → gone
  (collision `set_deferred disabled`, fade to invisible; `is_gone` flag) → regen
  (a fixed-frame physics cycle → collision on, fade in, idle); the cycle starts at the
  touch frame — deterministic, and a physics cycle rather than a clock, per decision 17)
  + `scenes/platforms/crumbling_platform.tscn` (RectangleShape2D 140×30 +
  `TerrainVisual` 140×30 + Touch Area2D 140×8 at local (0,−13), player-group bodies
  only — amended in task 12: a landing body rests safe_margin ABOVE the top
  plane, so a band flush with the top never sees it (the synthetic test's
  exact-plane teleport fired, a real landing never did); the band's top
  now sits 2 px above the top plane).
  New `tests/test_crumbling.gd` (synthetic: a crumble platform
  above a ground
  strip): (a) standing starts the shake and after `shake_time` the collision disables
  and the player falls to the ground (`is_gone` true, player `is_on_floor` below);
  (b) after `regen_time` the collision is back (`is_gone` false); (c) a second stand
  starts a fresh crumble cycle.
- **Files:** `scripts/crumbling_platform.gd` (new),
  `scenes/platforms/crumbling_platform.tscn` (new), `tests/test_crumbling.gd` (new)
- **test_baseline_change (genuine):** `test_crumbling` NEW — 3 ok-lines.
- **Commit:** `feat(wonderland): add crumbling platforms`
- **Done-check:** `test_crumbling` exits 0 printing `CRUMBLING PASS` with 3 ok; suite
  green; gates clean; EPICS flip.

### Task 10 — zone 3 rework: the first hazards (west→east reworks begin)
- **What:** the tutorial's first stakes, on the critical walk.
- **Steps:** in `level_01.tscn`: `Brambles1` (instance of `bramble_patch.tscn`) at
  (1400, 490), `patch_width 60` → spans 1370–1430 (jumpable); `Brambling1` at
  (1225, 488), `patrol_half 75` → patrols 1150–1300; `MeadowHop1` 140×20 at
  (1225, 450) top 440 — directly over the patrol, 8 px walk-under, the safe dodge
  route and the stomp perch (drop from it onto Brambling1 — the free kill; rise-60
  hop, the Perch precedent); `MeadowHop2` 140×20 at (1700, 450).
  StaticBody2D + `TerrainVisual` children like the Perch. `test_level_flow.gd`: add
  the four placements → 26 ok. `test_checkpoints.gd`: add the level-scene revive check
  (+1): kill Brambling1 with a fireball, die by damage, respawn → Brambling1 alive at
  its spawn again (the death flow resets critters — genuine new behavior to pin).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_level_flow.gd`,
  `tests/test_checkpoints.gd`
- **test_baseline_change (genuine):** `test_level_flow` 22 → 26 ok (+4 placements);
  `test_checkpoints` 5 → 6 ok (+ the revive check).
- **Commit:** `feat(wonderland): ramp zone 3 with the first hazards`
- **Done-check:** `test_level_flow` 26 ok; `test_checkpoints` 6 ok; suite green
  (incl. `test_strength_puzzle` — its synthetic scene has no hazards; and the level's
  puzzle corridor is untouched); gates clean; EPICS flip (with task 11).

### Task 11 — zone 4 rework: hazards under Embers + checkpoint 2
- **What:** the puzzle approach grows stakes; the second lantern.
- **Steps:** in `level_01.tscn`: `Brambles2` at (2990, 490), width 60 → spans
  2960–3020 (clear of the Embers flower 2900 by 60 px and of `test_gates`' thorn-gate
  settle arc zone [3050, 3132] by ≥ 30 px — the audit is load-bearing); `Brambling2`
  at (2660, 488), `patrol_half 60` → 2600–2720 (east of the Gatekeeper's vine gate
  2550, under nothing); `Brambling3` at (3450, 488), `patrol_half 70` → 3380–3520;
  `BloomstoneHop` 140×20 at (2700, 450) top 440 (8 px walk-under; outside the
  2900–3150 fireball corridor so shots to the thorn gate stay clean);
  `Checkpoint2` at (2850, 470). `test_level_flow.gd`: +5 placements → 31 ok.
  `test_checkpoints.gd`: +2 — (g) a KILL_Y fall after touching CP2 respawns at CP2;
  (h) walking back west and re-touching CP1 does NOT move the point back (fall again
  → still CP2) — the eastward-only rule pinned. With permanent wonders the pair also
  teaches the swap (decision 13): pre-`EmbersFlower` the critters are stomp-only
  (Strength holds, no fireball yet), post-swap the fireball adds the ranged kill on
  top of the stomp — no code needed, a doc note.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_level_flow.gd`,
  `tests/test_checkpoints.gd`
- **test_baseline_change (genuine):** `test_level_flow` 26 → 31 ok (+5 placements:
  Brambles2, Brambling2, Brambling3, BloomstoneHop, Checkpoint2);
  `test_checkpoints` 6 → 8 ok.
- **Commit:** `feat(wonderland): ramp zone 4 under embers`
- **Done-check:** `test_level_flow` 31 ok; `test_checkpoints` 8 ok; `test_gates` 20
  ok unchanged (the settle-zone audit holds — the patch sits west of 3020, the settle
  is 3072); `test_embers_puzzle` 8 ok unchanged (synthetic); suite green; EPICS flips
  (zone ramp 3–4 item).

### Task 12 — zone 6 rework: the Tinderwood ferry + crumbling ledge
- **What:** the precision zone gets its mover and its touch-cycle — geometry preserved.
- **Steps:** in `level_01.tscn`: replace `StepsP2` with `Ferry1` (instance of
  `moving_platform.tscn` at (3983, 393), `amplitude (55, 0)`, `period 5.0` — top 383
  when centered, center oscillating 3928–4038; the P1 catch is a rise-60 hop
  available while the ferry's west edge ≤ 3913, i.e. its west swing); replace
  `StepsP3` with `Crumble1` (instance of `crumbling_platform.tscn` at (4199, 336) —
  top 321, span 4129–4269, identical numbers to the old P3; caught from the ferry's
  east swing when its east edge ≥ 4053). The crumble is the descent: land, walk to
  Record6 (the 62 px walk-to stays), and the ledge drops you to the ground west of
  the zone-7 approach — the east edge 4269 keeps every max-jump landing west of the
  thorn gate face 4482 (no new sequence break). `Checkpoint3` at (3650, 470).
  `tests/test_traversal.gd` — genuine rewrites, same check count: (b) poll
  `Ferry1.global_position.x <= 3963` (west swing) then the P1 → ferry hop, asserting
  the landing on the ferry's moving top (y 367±3, x inside its current span);
  (c) poll the east swing (`>= 4003`), teleport onto the ferry top, settle, run east,
  jump → land on Crumble1 (player center y 305 on its top 321 — the `_hop` center-y
  assertion); (e) after Record6, stand still — the ledge crumbles and drops you:
  assert `is_on_floor`, y ≈ 484, x ∈ (4130, 4305) (the no-input crumble-fall window;
  deliberately west of Brambling4's future patrol — noted for task 13).
  (a)/(d)/(f)/(g) untouched this task. Add a `_poll_x(node, threshold, below)`
  helper. Also update the test's docstring — it still says "rises 58/60/62" from
  round 2; the zone is now the ferry/crumble route, so the header describes the
  actual checks. `test_level_flow.gd`: +`Crumble1`, +`Checkpoint3` exact entries and a
  bespoke `Ferry1` check against its public `origin` (± first-frame sine drift < 3
  px — the placements dict stays exact for static nodes) → 34 ok.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_traversal.gd`,
  `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_traversal` stays 7 ok but (b)/(c)/(e) are
  rewritten for the new zone (behavior genuinely changed); `test_level_flow` 31 → 34
  ok. Run `test_traversal` 3× in the done-check; if a hop flakes, tune ±4 px inside
  the band and amend this plan + the design doc in the same commit.
- **Commit:** `feat(wonderland): rework the tinderwood steps with ferry and crumble`
- **Done-check:** `test_traversal` exits 0 printing `TRAVERSAL PASS` with 7 ok, three
  consecutive runs (≤ ~710 frames); `test_level_flow` 34 ok; suite green; gates
  clean; EPICS flip.

### Task 13 — zone 7 rework: the approach guard + checkpoint 4
- **What:** hazard depth before the sequential puzzle — inside the pinned corridors.
- **Steps:** in `level_01.tscn`: `Brambling4` at (4350, 488), `patrol_half 35` →
  patrols 4315–4385 — hurt-circle east reach 4401 stays **11 px** clear of the
  gates-test settle capsule's west edge 4412 (4422 settle − capsule r10), overlap-free
  though tighter than the 25 px rule elsewhere (the settle is a standing start and
  its jump arcs push east, away from the reach), and east of traversal (e)'s
  crumble-fall window 4130–4305; `Checkpoint4` at (4445, 470) — between the guard
  and the gate face 4482 (the gates-test settle at 4422 may clip its Area2D —
  harmless: lanterns never damage or block). `test_level_flow.gd`: +2 → 36 ok.
  Interference audit is the heart of this task: `test_twin_gates` (teleports
  4420/4400/4800, pushes 4620–4870) and `test_gates` (settles 4422/4470) must stay
  green UNCHANGED.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_level_flow` 34 → 36 ok. No other baseline
  moves — that is the point of the audit.
- **Commit:** `feat(wonderland): guard the twin gates approach`
- **Done-check:** `test_level_flow` 36 ok; `test_twin_gates` 6 ok unchanged;
  `test_gates` 20 ok unchanged; suite green; EPICS flip.

### Task 14 — zone 8 rework: the order-chain Lantern Hollow (no timers)
- **What:** the round's puzzle-depth change — a clock-free order puzzle replacing the
  timed-torch idea (user decision: no timers anywhere). A genuine behavior change;
  `test_lantern_door.gd` is updated explicitly in the same commit.
- **Steps:** `scripts/torch.gd`: add `@export var order_index := 0` (0 = unchained —
  Bloomstone's torches and every test fixture stay bare and behavior-identical) and
  `func snuff()` (if lit: `is_lit = false`, `queue_redraw`, `Audio.play_flame()` —
  the gutter cue reuses the flame crackle, the round-2 cue-reuse precedent); draw
  `order_index` gold pips on the pedestal when > 0 (the readable order cue; an
  optional brighter halo on the next-expected torch is polish, not scope). NO
  `burn_out`, no `extinguished` signal, no timer. `scripts/lantern_hollow.gd`:
  rewrite to the chain — `_next := 0`, `_opened := false`; `_ready` connects each
  torch's `lit` with its index bound (`_on_torch_lit.bind(i)`); in-order advances and
  the fourth opens the gate + freezes the chain (`_opened` — the latch, on top of
  `gate.gd`'s structural open-latch); out-of-order snuffs every lit torch (the
  offender included — its flame catches and gutters within the same frame, never
  standing) and resets `_next`. `scenes/puzzle/lantern_hollow.tscn`: `order_index`
  1/2/3/4 on Torch1–Torch4. `Checkpoint5` at (5020, 470) in `level_01.tscn` (40 px
  west of `EmbersFlower8a` at 5060 — no accidental pickup on respawn; permanent
  Embers + the regrow system keep the chain soft-lock-free). With task 4 landed,
  `EmbersFlower8a` is the necessary re-acquisition after the Twin Gates' forced
  Strength swap, and `8b` stays as grace — both keep their placements and pins.
  Rewrite `tests/test_lantern_door.gd` (genuine — behavior changed; NO assertion
  weakened): **(f) first on fresh torches, UNCHANGED** — the platform-level stray
  shot sails over Torch4 (geometry: no contact, so no order question arises);
  **(e) genuinely updated** — the ground stray shot still crosses the walk-under
  corridor (proof: its flame catches Torch4) but is snuffed out-of-order:
  `not torch3.is_lit and not torch4.is_lit and _lit_signals == 1 and not
  vine.is_open`; **(g) NEW** — light Torch1 (in order), then a skip-shot at Torch3:
  Torch1 is snuffed, Torch3 never stands, the gate stays closed
  (`not torch1.is_lit and not torch3.is_lit and _lit_signals == 3`); **(a)** is the
  recovery — relight T1 (5150), T2 (5260), T3 (5340 platform) in order → three lit,
  gate closed; **(b)** T4 (5440 ground) opens it; **(c)** a fifth fireball at the
  lit platform torch changes nothing (`_lit_signals == 7 and vine.is_open` — the
  lit-torch hit is a pure idempotent no-op); **(d)** the walk-through tightens to
  the post-gate corridor (40 frames, assert x ∈ (5590, 5660) — future-proofed
  against task 15's field west edge 5660). New `tests/test_torch_chain.gd`
  (synthetic — `lantern_hollow.tscn` standalone, direct `light()` calls, no
  fireballs): (a) lighting Torch2 first is snuffed, the board stays clean, the gate
  closed; (b) T1→T4 in order opens the gate (collision disabled); (c) post-open the
  chain is frozen — further `light()` calls change nothing, all four stay lit, the
  gate stays open (the latch). `test_level_flow.gd`: +`Checkpoint5` → 37 ok.
- **Files:** `scripts/torch.gd`, `scripts/lantern_hollow.gd`,
  `scenes/puzzle/lantern_hollow.tscn`, `scenes/levels/level_01.tscn`,
  `tests/test_lantern_door.gd`, `tests/test_torch_chain.gd` (new),
  `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_lantern_door` 6 → 7 ok (rewritten: (f)
  unchanged and still first, (e)'s crossing proof flips to caught-and-snuffed, (g)
  is new, (a)/(b)/(c)/(d) survive in-order); `test_torch_chain` NEW — 3 ok;
  `test_level_flow` 36 → 37 ok. `test_embers_puzzle` 8 ok unchanged (Bloomstone's
  torches stay unchained and permanent).
- **Commit:** `feat(wonderland): chain the lantern hollow torches in order`
- **Done-check:** `test_lantern_door` exits 0 printing `LANTERN DOOR PASS` with 7 ok
  ((f) first — the order is pinned); `test_torch_chain` exits 0 with 3 ok;
  `test_embers_puzzle` 8 ok unchanged; `test_level_flow` 37 ok; suite green (worst
  case ~450 frames — the burn-out waits never existed); gates clean; EPICS flip.

### Task 15 — zone 9 rework: the Long Meadow gauntlet
- **What:** the finale gauntlet — the chain replaces the Perch.
- **Steps:** in `level_01.tscn`: remove `Perch` (its geometry is incompatible — the
  doc says why); `Record9` moves to (5820, 343) (on the new ledge); add `BrambleField`
  at (5705, 490) `patch_width 90` → spans 5660–5750 (the completion teleports at
  5770 stay 20 px clear; `test_lantern_door`'s (d) window (5590, 5660) stays valid);
  `Brambling5` at (5705, 488) `patrol_half 40` → rides the field 5665–5745
  (critters are bramble-immune — thematic); `GauntletElevator` (instance of
  `moving_platform.tscn`) at (5700, 428), `amplitude (0, 26)`, `period 5.0` →
  column 5650–5750 hovering over the field, top oscillating 392–444 — the ground
  catch (rise 56) exists only near the low phase (and from the low top Crumble9's
  rise is 71 > 67.5: the ride up is required); the platform's bottom at its lowest
  (464) clears a walking player's head (468) by 4 px and the field critter's body
  top (476) by 12 px — the amp-40 draft overlapped both (a correction folded with
  the gate update: the stomp's hurt-circle offset exposed the geometry);
  `Crumble9` (instance of
  `crumbling_platform.tscn`) at (5830, 388) → span 5760–5900, top 373 (unreachable
  from the ground: rise 127 > band; a 10 px gap from the elevator's east extreme,
  no collision overlap at any phase); `Checkpoint6` at (5600, 470) (post-room between
  the open lantern gate face 5585 and the elevator column 5650). The finale: catch the
  elevator low → ride high → hop east onto Crumble9 → sprint to Record9 → **completion
  fires ON the ledge** (the gate band 5880–5920 overlaps Crumble9's east tip — the
  full-height trigger catches Lumi at x≈5880 mid-sprint and the input lock settles
  her; the east drop is flavor, not the trigger). `tests/test_traversal.gd`: remove
  (f)/(g) (the Perch is gone — genuine) → 5 ok. New `tests/test_gauntlet.gd`:
  (a) open the lantern door fast (four flight-line balls, in order), settle at
  (5615, 484), poll the elevator's low phase (`position.y >= 450`), run east + jump →
  land on the elevator's top; (b) ride to the high phase (`position.y <= 406`), run
  east + jump → land on Crumble9; (c) run east and collect Record9 (records == 1)
  inside the crumble window; (d) run east along the ledge → `GameState.is_completed`
  within 90 frames (the band catches the sprint on the ledge — decision 11).
  `test_level_flow.gd`: +`BrambleField`, +`GauntletElevator` (bespoke origin check),
  +`Crumble9`, +`Checkpoint6`, Record9 entry → (5820, 343) → 42 ok — amended in task 15: Brambling5 joins the critter spawn dict as well (the round's convention: every patrolling critter takes a spawn-band check, Brambling1–4 all have one; the list above missed the fifth). EPICS E1's Long
  Meadow item notes the Perch supersession (findable in the doc's history).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_traversal.gd`,
  `tests/test_gauntlet.gd` (new), `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_traversal` 7 → 5 ok (Perch checks leave —
  the Perch is removed); `test_gauntlet` NEW — 4 ok; `test_level_flow` 37 → 42 ok
  (+4 entries, Record9's entry updated in place). `test_completion`/
  `test_completion_trigger` UNCHANGED and green (the 5770 corridor audit).
- **Commit:** `feat(wonderland): build the long meadow gauntlet`
- **Done-check:** `test_gauntlet` exits 0 printing `GAUNTLET PASS` with 4 ok (≤ ~760
  frames; 3× runs); `test_traversal` 5 ok; `test_level_flow` 42 ok; `test_completion`
  13 ok + `test_completion_trigger` 6 ok both unchanged and green; suite green; EPICS
  flip.

### Task 16 — the ambient forest pass (visual density)
- **What:** the code-drawn answer to "still looking really empty."
- **Steps:** three new deterministic `_draw` scripts, all phase-locked to position or
  absolute accumulated time, zero per-frame randomness, all painterly per
  `palette.gd` + the terrain style language: `scripts/ambient_trees.gd` (a tree
  roughly every 450 px across a band — gnarled trunk, layered canopy blobs with a
  sage size-cascade, golden highlights; band exports like `ambient_grass.gd`'s);
  `scripts/ambient_flora.gd` (mushrooms, rock clusters and bush clumps every ~90 px,
  offset from the grass tufts' 140 px rhythm — size cascades, no collision, drawn
  behind gameplay); `scripts/ambient_butterflies.gd` (drifting butterflies on sin
  paths + a firefly band around the Hollow: `firefly_band_center := 5300.0`,
  `firefly_band_half_width := 300.0` — warm glow dots with a sine pulse, the
  night-lofi ref's bioluminescence). Bump `drifting_clouds.gd`'s `cloud_count`
  default 5 → 8 and `floating_petals.gd`'s `petal_count` 22 → 30 on the level node
  (exported, deterministic — "more clouds"). Add the three nodes to
  `level_01.tscn` spanning the full −100…6000 band. Perf: three more fullscreen
  `_draw` Node2Ds in the existing pattern — inside gl_compatibility headroom.
- **Files:** `scripts/ambient_trees.gd` (new), `scripts/ambient_flora.gd` (new),
  `scripts/ambient_butterflies.gd` (new), `scripts/drifting_clouds.gd`,
  `scripts/floating_petals.gd`, `scenes/levels/level_01.tscn`
- **test_baseline_change (genuine):** none — visual-only (the round-2 ambience
  precedent). The determinism rule is enforced by review, not a baseline.
- **Commit:** `feat(wonderland): add the ambient forest pass`
- **Done-check:** `grep -c "ambient_" scenes/levels/level_01.tscn` ≥ 3 (all three
  nodes wired); `grep cloud_count` shows 8; full suite green; import + smoke clean
  (zero `^(SCRIPT ERROR|ERROR):`); gdformat/gdlint clean. User QA (not a machine
  gate): screenshot zones 1, 5 and 8 side-by-side with `visuals/01-gameplay.png` —
  the checker looks for trees breaking the horizon line, flora tufts along the
  walk, and visible motion in the Hollow's fireflies. EPICS flip.

### Task 17 — interactive props: squash mushrooms & pushable pebbles
- **What:** the "light interaction if cheap" set dressing — no trajectory changes.
- **Steps:** `scripts/squash_mushroom.gd` (Area2D r 12; a player body entering squashes
  it — a squash tween on the drawn cap + `play_boing` (`_build_sweep(180, 420, 0.12,
  0.25)`) — purely cosmetic, NO bounce, NO velocity change (a bounce pad would break
  every gate's unjumpable pin); cap + stem painted in `TUFT_YELLOW`/sage, regrows
  upright over 0.5 s) + `scenes/props/squash_mushroom.tscn`.
  `scripts/pushable_pebble.gd` (a tiny RigidBody2D r 5, mass ~0.5 — the solver shoves
  it aside when walked into; if solver contact proves too weak in the smoke run, the
  fallback is a small scripted impulse on player contact — one script either way) +
  `scenes/props/pushable_pebble.tscn` (a warm-grey pebble with a moss fleck,
  `_draw`). Place in `level_01.tscn`: `Mushroom1–4` at (250, 484), (980, 484),
  (3470, 484), (5420, 484); `Pebble1–4` at (500, 484), (1620, 484), (3520, 484),
  (5465, 484) — all verified clear of records, flowers, torch flight lines, the
  Hollow's shot lanes and every test settle/teleport zone (the 5465 pebble is 5 px
  west of the lantern_door (d) teleport at 5470; the walk goes east). No level_flow
  entries (dressing is not pinned — placements live in the scene + design doc).
- **Files:** `scripts/squash_mushroom.gd` (new), `scenes/props/squash_mushroom.tscn`
  (new), `scripts/pushable_pebble.gd` (new), `scenes/props/pushable_pebble.tscn`
  (new), `scripts/audio.gd`, `scenes/levels/level_01.tscn`
- **test_baseline_change (genuine):** none — cosmetic interaction; behavior tests
  all stay green (the mushrooms are Area2Ds the fireball ignores — not `torch` group;
  the pebbles are light rigid bodies clear of every puzzle lane).
- **Commit:** `feat(wonderland): add squash mushrooms and pebbles`
- **Done-check:** `grep -c "SquashMushroom\|PushablePebble" scenes/levels/level_01.tscn`
  ≥ 8; full suite green (incl. `test_twin_gates`, `test_lantern_door`, `test_gauntlet`
  — the placement audit); smoke clean; gdformat/gdlint clean. User QA: the checker
  looks for the squash beat and the pebble roll in zones 1/2. EPICS flip.

### Task 18 — the art contract's round-3 addendum
- **What:** the paintable-later rows for every new visual — the user's PNG path
  catches up with the round's props.
- **Steps:** append a "Round-3 addendum" section to `docs/art-asset-contract.md`
  (same table shape: file, canvas, anchor, what stays code-drawn) and extend the
  delivery checklist:
  - `props/brambling.png` 96×96, centered — the round body (~r 12) on the origin;
    blink, waddle bob and the death poof (shared by both kill verbs) stay code-drawn
    (the sprite rides the node).
  - `props/bramble_patch.png` 128×32, **seamless horizontally** (tiles across
    `patch_width` via `draw_texture_rect` tile=true); ember dots stay code-drawn.
  - `props/checkpoint_lantern.png` 48×96 — post + housing only, canvas bottom →
    local +30 (ground contact); the lit flame, flicker and warm glow stay code-drawn.
  - `props/torch_chain_pips.png` — NOT a file: the order pips are drawn on the
    stands; note under the existing `torch.png` row that the pips + the flame stay
    code-drawn when the stands are painted.
  - Platform note: moving + crumbling platforms reuse `terrain/grass_strip.png` +
    `earth_tile.png` through `scripts/terrain_visual.gd` — no new platform rows.
  - Ambience: `props/tree.png` 256×512 (trunk base at canvas bottom = node ground
    contact); `props/mushroom.png` 64×64 + `props/pebble.png` 32×32 (centered);
    `props/butterfly.png` 32×32 (wing flutter + firefly glow stay code-drawn).
  - State the wiring path: like the E2 prop set, these wire via the
    `painted_prop.gd` helper pattern when painted — nothing lands this round.
- **Files:** `docs/art-asset-contract.md`
- **Commit:** `docs(wonderland): extend the art contract for round-3 props`
- **test_baseline_change:** none.
- **Done-check:** `grep -c "assets/props" docs/art-asset-contract.md` ≥ 15 (the new
  rows named); every referenced script path in the addendum exists
  (`grep -o "scripts/[a-z_]*\.gd" docs/art-asset-contract.md | sort -u` → all real);
  each new file has a canvas + an anchor rule; the delivery checklist gained its
  rows; the torch row notes the code-drawn pips. No code gates. EPICS flip.

## Edge cases already known (baked in or flagged)

- **The completion corridor is sacred:** 5770–5900 stays critter-free, patch-free and
  un-platformed at ground level (Crumble9's body 373–403 leaves 65 px of walk-under
  clearance — capsule top 468 vs body bottom 403 — and the pinned completion tests
  run east, never jump); a full max jump under the ledge head-bumps its bottom
  (capsule top 400.5 at apex vs body bottom 403 — a 2.5 px graze), so jump-under
  needs a jump-cut; `test_completion`, `test_completion_trigger`, `test_gauntlet` and
  the real finale all ride it. Every zone-9 placement was audited against it — that
  audit is why the field ends at 5750, the critters cap at 5745 reach, and Brambling5
  rides the field instead of guarding the east stretch. Completion itself fires ON
  Crumble9 (band overlap, decision 11) — the input lock settles Lumi there.
- **Gates-test settle zones:** every patch/critter keeps ≥ 25 px (counting hurt radii
  and capsule half-widths) clear of [face−70, face+10] at all five gates — with one
  honest exception: the zone-7 guard's east reach is 11 px clear of the twin-thorn
  settle capsule (4401 vs 4412; verified overlap-free — task 13 pins the numbers).
  `test_gates`' 20 ok never move.
- **The zone-6 column discipline:** no platform east of x 4270 (P3's east edge) — a
  full-speed max-jump from 4269 already lands ~4471 vs the thorn face 4482 (16 px
  margin); Crumble1 sits exactly at the old P3 and the crumble-fall has no east
  run-up. No new sequence break.
- **Under-platform headroom traps:** every walk-under platform keeps its body bottom
  above the standing capsule top 468 (MeadowHop1/2 + BloomstoneHop at 460 bottom —
  8 px, the Perch pattern); hazards are never placed under walk-under platforms
  (you cannot jump there); Crumble9's under-route is 65 px of walk-under clearance
  with the max-jump graze noted above.
- **Fireball-eating enemies:** a critter in a torch lane eats the shot. The Hollow
  (5060–5570) is critter-free and patch-free for exactly this reason; the two
  zone-4 critters sit outside the 2900–3150 flight corridor. Two kill verbs
  (decision 5): every critter is stompable for free (the gate amendment) and, with
  permanent Embers, every critter east of a flower is also snipeable — encounters
  land slightly easier than the fireball-only design, and the ramp's placements and
  precision systems, not kill-verb scarcity, carry it. **Stomp mechanics:** the hurt
  circle (r 16, offset (0,−8) toward the head) overlaps a falling capsule 12 px
  before body contact is possible (circle top = center − 24 vs body top =
  center − 12), so the classification always happens mid-fall — at the game's
  fastest stomp-relevant fall (≈ 8 px/frame) the pre-contact band still spans ≥ 1
  poll frame, regardless of the player/critter `_physics_process` order in the
  scene tree; `die()` defers its shape-off, so the bounce (30 px apex,
  `STOMP_BOUNCE −300`) never clips; the bounce apex sits far under the unjumpable
  jump apex 67.5 (MARGIN 25 and band-top 50 pins stand), and the ≥ 25 px
  critter-vs-settle clearance keeps critters away from gates anyway; a locked player
  (`is_dead`/`is_completed`) is settled at zero velocity, so the stomp branch cannot
  fire during death or completion.
- **Frame budgets (all ≤ 900):** traversal ~710 (poll windows dominate: worst-case
  150 frames per ferry phase); gauntlet ~760 (elevator low-poll 150 + high-ride
  150); lantern_door ~450 worst case (the burn-out waits never existed;
  `_wait_spent` early-breaks dominate); torch_chain ~80; wonder ~140 (the expiry
  wait is gone); hearts ~330; checkpoints ~350; brambling ~350 (the stomp-fall and
  rising-touch setups), brambles/moving/crumbling ~200–400 each. Release valve
  before weakening anything: split the file or trim a poll window.
- **The i-frames economy:** patches re-trigger every ~1 s — the 100 px field costs
  ONE heart when sprinted (0.43 s < 1 s window) — the ground route is light stakes
  by construction; the chain is the no-damage route.
- **Soft-lock audit:** order-chain door — a wrong shot snuffs but never blocks
  (relight from Torch1; Embers is permanent and both flowers regrow on death; the
  chain has no clock to strand anyone); with permanent wonders the Gatekeeper's
  expiry soft-lock vanishes structurally (the Embers flower at 2900 sits beyond its
  gate — the swap can never strand the boulder), and the Hollow's 8a becomes the
  necessary re-acquisition after the Twin Gates' forced swap, with 8b as grace;
  Crumble9's touch-regen cycle (0.8 s shake + 3.0 s regen — a deterministic physics
  cycle, not a clock; decision 17) means a missed Record9 is always re-climbable;
  gates and records never regress on death; `end_wonder()` on death prevents wonder
  leakage across attempts.
- **`test_level.gd`'s hidden pins:** its KILL_Y fall happens before any lantern —
  the respawn point defaults to the spawn, so its assertion survives task 5; the
  boulder reset is untouched.
- **Moving-platform pinning:** `level_flow` can't pin a moving node's position — the
  script exposes a public `origin` and the test pins that (± first-frame drift < 3
  px); the poll-based checks never assume a start phase.
- **AnimatableBody2D carry** is engine behavior pinned by `test_moving_platform`
  BEFORE the level consumes it (task 8 before 12/15).
- **Permanent-wonders edges:** the HUD pill never shows a number (nothing to go
  stale); death and restart end the wonder (fresh attempt); picking the same wonder
  again re-emits `wonder_started` (harmless — the pill restates); the five test call
  sites are updated in the same commit as the signature change so no run breaks
  mid-round.
- **Pebble shove risk:** solver-contact shoving is the cheap path; if the smoke run
  shows dead pebbles, the scripted-impulse fallback stays inside the one script —
  either way no trajectory/wonder interaction.
- **Web/gl_compatibility:** everything is `_draw`, Area2D/CharacterBody2D, tweens and
  sine motion — no shaders; the three new ambient nodes keep the existing
  redraw-per-frame pattern inside the established headroom.
- **gdlint/gdformat:** new scripts order consts before vars/exports; re-read every
  file after formatting (long signatures reflow); `.uid` companions staged with
  every new script/scene/test; `--import` before committing.
- **Eastward-only respawn** prevents west-walking regressions (pinned in
  test_checkpoints (h)); touching a lantern mid-check (e.g. the gates-test settle
  at 4422 near CP4) is harmless — lanterns never damage or block.

## Open questions — RESOLVED at the 2026-12-28 user gate

All 11 were put to the user. **Ten approved exactly as proposed.** **One amendment —
question 3: the Brambling gains STOMPING** (a second kill verb alongside the Embers
fireball, which keeps its ball-spent rule; folded into decision 5 and task 6; the
round's only baseline change from the gate: `test_brambling` 4 → 6 ok). The plan above
already incorporates every decision — the questions remain below as the record of what
was asked and what was decided.

1. **Hearts:** 3 hearts; HUD as a "Hearts: 3" rounded pill beside the records pill
   (text, not glyphs — the ♥ glyph is a default-font coverage risk on the web path);
   refill at lanterns + on death, no heart pickups; i-frames 1.0 s with knockback.
   Approve, or prefer glyph/icon hearts?
   **Resolved: approved as proposed.**
2. **Checkpoint form:** the wayshrine lantern (unlit → warm glow on touch) at
   (1050/2850/3650/4445/5020/5600) — six lanterns, hearts refill on every touch.
   Approve the form + count, or adjust spacing?
   **Resolved: approved as proposed.**
3. **Enemy:** ONE kind — the Brambling (a round bramble-ball critter, dark thorn
   spikes, blinking eyes), ground patrol 60 px/s, contact damage, **fireball-killable
   with the ball spent; no stomping; no Strength interaction** (Embers is the only
   kill verb; jumping/platforms dodge). Approve, or add a stomp?
   **Resolved: approved with the amendment — ADD STOMPING.** Two kill verbs: the
   fireball (ball spent, unchanged) and the stomp — a falling player whose capsule
   bottom is above the critter's centerline kills it with the shared squash/fade and
   bounces (a small upward velocity set in the stomp frame); every other touch still
   damages; Strength still never interacts. See decision 5 + task 6;
   `test_brambling` 4 → 6 ok.
4. **Hazards & pits:** on-ground bramble patches only — **no pits** (ground stays
   continuous; falls land on ground; KILL_Y edges cost 1 heart + lantern respawn).
   Approve, or do you want true pits in select zones next round?
   **Resolved: approved as proposed** (no pits this round).
5. **Enemy density:** critters Z3:1, Z4:2, Z7:1, Z9:1 — honest about the pinned-test
   corridors (the Hollow's torch lanes and the 5770–5900 finale corridor are
   structurally enemy-free). More late-zone enemies would mean genuine test churn —
   accept the distribution, or accept the churn?
   **Resolved: approved as proposed** (the distribution stands).
6. **Zone 6:** StepsP2 → a moving ferry, StepsP3 → a crumbling ledge at identical
   numbers; the crumble is the descent. Approve the rework?
   **Resolved: approved as proposed.**
7. **Zone 8 — the order-chain door:** the four torches light west→east (gold pips
   1–4 on the stands; a wrong-order shot's flame catches and gutters, snuffing the
   lit ones; the door latches open at four). **No timers anywhere.** Approve the
   chain, or prefer decoy torches?
   **Resolved: approved as proposed** (the chain, not decoys).
8. **Zone 9 — the Perch is removed** (its geometry is incompatible with the
   gauntlet field; Record9 moves onto the crumbling finale ledge; the finale sprint
   completes ON the ledge — the gate band overlaps its east tip, and the input lock
   settles Lumi there). Approve the Perch's removal?
   **Resolved: approved as proposed.**
9. **Playtime & README Vision:** target ~12–18 min first run (~7–9 repeat). Round 3
   adds hearts (fail-state pressure — the kind kind) while removing every clock, so
   the README's "No timers, no fail-state pressure" is half-stale. Proposed reword:
   "No clocks anywhere — wander at your own pace. Hearts are few and lanterns are
   kind: a mistake costs a moment, never the run." Approve the reword, or keep the
   old line with an asterisk?
   **Resolved: approved as proposed** — the reword lands verbatim with task 2.
10. **Permanent wonders:** the 8 s windows and the HUD countdown are gone — wonders
    last until replaced, death, or restart. This makes wonder choice the tactical
    resource (the Twin Gates forces Strength over Embers, which makes the Hollow's
    Embers flowers necessary re-acquisition rather than grace) and every Brambling
    snipeable (dodge-or-kill is the enemy model; precision carries the ramp). If
    you later want kill-pressure back, that's a next-round enemy design
    (shielded/dodge-only critters) — not a timer restore. Approve the model?
    **Resolved: approved as proposed** (question 3's amendment broadens the
    "snipeable" line to two kill verbs — decision 5 states the model honestly).
11. **Names:** the Brambling, wayshrine lanterns, the order-chain door, the Long
    Meadow gauntlet — placeholders; rename freely.
    **Resolved: approved as proposed** (the placeholders stand).

## Verification plan (all commands from the game root; gates run after every task
that touches the listed area)

- Format/lint (every task touching `.gd`):
  `PATH="$HOME/.local/bin:$PATH" gdformat <touched .gd files>` then
  `PATH="$HOME/.local/bin:$PATH" gdlint <touched .gd files>` → exit 0 (max line 100);
  re-read each file after formatting.
- Import (every task adding scripts/scenes/assets):
  `godot --headless --path . --import` → exit 0; commit new `.uid` (and `.import`)
  files next to their sources; `.godot/` stays ignored.
- Tests (per task): `godot --headless --path . --fixed-fps 60 --quit-after 900
  -s res://tests/<name>.gd > /tmp/out.txt 2>&1; echo $?` → exit 0 AND its PASS line
  AND zero `^(SCRIPT ERROR|ERROR):` (`ObjectDB instances leaked` is pre-existing
  noise). Full suite = **24 files**, final baselines: player_movement 5, wonder 3
  (the never-expires + switching checks land at task 4), strength_puzzle 3, fireball
  4, shoot 5, embers_puzzle 8, level_flow 41, completion_trigger 6, completion 13
  (the hearts-reset restart check lands with task 3), lumi_anim 7, gates 20,
  traversal 5, twin_gates 6, lantern_door 7 (the order-chain rewrite lands at task
  14), hearts 7, checkpoints 8, brambling 6 (the gate's stomp amendment — old → new:
  4 → 6), brambles 4, moving_platform 3,
  crumbling 3, torch_chain 3, gauntlet 4; level + collectibles bare PASS (level's
  two hidden assertions still hold). The five `start_wonder` call-site tests keep
  their baselines at task 4. Stability runs 3× for traversal, gauntlet,
  moving_platform, brambling (the stomp frame is order-immune and pinned). The whole
  16-test suite + smoke re-verified green at `64fa69c`
  before the round starts.
- Smoke (every task): `godot --headless --path . --fixed-fps 60 --quit-after 120 >
  /tmp/smoke.txt 2>&1; echo $?` → 0 and zero `^(SCRIPT ERROR|ERROR):` (never pipe
  through grep — it inverts exit semantics; the plain main-scene boot after
  `64fa69c`'s capture-autoload removal).
- Repo hygiene: one commit per task, Conventional Commits scope `wonderland`; never
  push; never stage `review/`; the plan file is git-tracked before task 1 (the
  round-3 verification + no-timers update and the 2026-12-28 gate fold land as their
  own docs commits) and is
  amended in-task when physics/build reality disproves a spec (record the
  correction in the same commit, round-2 precedent); EPICS statuses flip in the
  completing commits.
- Manual QA (user only, not a done-check): a full start→Wonder Gate run for the
  ramp's feel; the ambience/prop visual reads named in tasks 16/17.

## Risks

- **Plan-math vs build reality:** every hop/gap/catch window here is arithmetic, not
  a build — the tuning protocol (±4 px inside the pinned band, plan + design doc
  amended in the same commit) is the release valve; traversal/gauntlet run 3× to
  prove frame stability.
- **`test_lantern_door`'s rewrite is the riskiest churn:** it is a genuine behavior
  change (the order chain), the fairness pins survive ((f) first and unchanged on
  fresh torches, idempotency, closed-at-three, unjumpable gates elsewhere), (e)'s
  crossing proof flips honestly, and the ~450-frame budget has huge slack — the
  split-file escape hatch stays just in case.
- **Permanent wonders + the stomp change the difficulty model:** every critter east
  of a flower is snipeable, and with the gate's stomping amendment every critter is
  stompable for free — encounters land slightly easier than the fireball-only design.
  The ramp compensates via placement/counts, precision systems and the forced-swap
  chain (decisions 5, 13, 16); if the user wants kill-pressure back, that's a
  next-round enemy design (shields/dodge-only), never a timer restore.
- **Enemy/patch interference with pinned tests** is the round's sharpest edge — every
  placement carries its clearance numbers (the zone-7 guard's 11 px is the honest
  exception); if a suite test flakes mid-round, the fix is to move the hazard (not
  weaken the test).
- **Death-flow regressions:** the respawn flow touches four systems (hearts,
  critters, flowers, camera) — `test_hearts` + `test_checkpoints` pin each seam; the
  `is_dead`/`is_completed` early-return pair must stay independent (completion past
  the gate can never resurrect a dead player).
- **Order-chain readability:** the pips teach the order, the catch-and-gutter gives
  the feedback, and a wrong shot costs only a relight walk — if playtests find it
  opaque, the valve is the visual (a brighter next-expected halo), never a clock.
- **Baseline churn is itemized per task** — every change is a genuine behavior
  change (new placements, the moved record, the removed Perch, the order-chain door,
  the hearts reset, the permanent-wonders switch, the gate's stomp checks); MARGIN
  25, band-top 50,
  `Records: x/9`, the (f)-first order, the nine-record total and movement's 5 pins
  are never weakened.
- **Perf headroom:** three new ambient redraw nodes + two movers + five critters +
  patches stay inside the existing gl_compatibility pattern; the smoke run and the
  user's 60 fps playtest are the checks.
- **Backward compatibility:** Bloomstone torches stay unchained and permanent
  (`order_index` default 0), existing scenes/tests untouched unless a task names
  them; the painted-PNG path and its fallbacks are untouched — only the contract
  doc grows.
