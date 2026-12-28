# Wonderland — round 3: stakes, enemies, precision & a full meadow (level 01 difficulty + density)

## Goal

The user playtested the extended level and reported **"still looking really empty"** and
**"not very difficult at all."** Round 3 answers both on the critical path everyone must
clear: a hearts + damage + death system with checkpoint lanterns, one enemy kind (the
Brambling) plus bramble hazards, moving and crumbling platforms, a timed-torch Lantern
Hollow and a Long Meadow finale gauntlet — plus a code-drawn ambience pass (trees, flora,
butterflies/fireflies, more clouds), interactive props, and a difficulty-curve rewrite of
`docs/level-01-design.md`. The painted-PNG art path stays user-gated exactly as-is; only
the contract doc grows rows for the new props.

## Non-goals

- **No pits.** Ground stays continuous x −100…6000 — verified load-bearing (the completion
  corridor, `test_traversal`'s safe-fall pin, and the KILL_Y math all ride on it). Round 3's
  hazards sit ON the ground; falling off any platform lands on ground (light stakes: a
  re-climb, or a heart in brambled stretches). The design doc's ground paragraph is
  reworded honestly for the new fall cost, not for pits.
- **No new wonder kinds, no wonder-duration changes** (8 s windows unchanged); no stomping
  mechanic and no Strength-vs-enemy interaction — Embers stays the only kill verb, so
  `scripts/player.gd`'s movement tuning stays untouched (its 5 pinned checks hold).
- **No PNGs land this round.** Everything is code-drawn (`palette.gd` tones, `_draw`); the
  E2 painted-path items stay gated; `visuals/` untouched. The contract doc gains rows only.
- No Level 02, title screen, pause, save system, web build; `review/` never staged;
  `.opencode/handoff.md` untouched; no per-frame randomness anywhere (headless determinism).
- Heart *pickups* are out — lanterns refill hearts; vinyl records stay the only collectibles.

## Context (verified at HEAD on branch `add-wonderland`, 8 commits ahead of origin)

**Load-bearing today:** ground −100…6000 top y=500 in three overlapping StaticBody2Ds
(`Ground` 3200×120 @ (1500,560), puzzle grounds 2100…2800 & 2700…3600, `EastGround`
2500×120 @ (4750,560)); 9 records; 5 gates all pinned unjumpable (`tests/test_gates.gd`
MARGIN 25, 20 ok); `WonderGate` trigger 40×200 @ (5900,400), band-top margin 50 pinned;
StepsP1/P2/P3 @ (3765,458)/(3983,398)/(4199,336), tops 443/383/321 (rises 58/60/62,
gaps 78/76 — the apex-67.5 band); Perch 140×20 @ (5700,450) top 440 (8 px walk-under);
Record9 @ (5700,410); Lantern Hollow torches 5180/5290/5380/5510 (gate 5570), idempotent,
permanent; Twin Gates thorn 4500 / boulder 4650 / plinth 4850 / vine 4940; completions
corridor: `test_completion` + `test_completion_trigger` teleport to (5770,484) and run
east — **the stretch 5770–5900 must stay hazard-free**.

**Jump math (design constraints reused all round):** run 230 px/s, gravity 1500, jump
−450 → apex 67.5; rising hops fair at rises 58–62 / gaps 74–78; rises > ~65 unreachable;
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

**Systems seams round 3 plugs into:** `scripts/game_state.gd` (records/wonders/is_completed
+ `reset_run`), `scripts/player.gd` (early-return input lock on `is_completed` — the
death lock mirrors it; `_punch_squash`, `Audio.play_*`), `scripts/level.gd` (`_ready`
scans groups/children — boulders, Record* count; `_physics_process` KILL_Y + boulder
respawn), `scripts/fireball.gd` routing (`_on_body_entered`: player pass-through →
thorns burn → any other body despawns the ball; areas only `torch`), `scripts/torch.gd`
(idempotent `light()` + `lit` signal, `_process` flicker — the burn-out timer lands there),
`scripts/audio.gd` (per-cue `AudioStreamPlayer`s built in `_ready`; headless = Dummy
driver, silent — new cues are free for tests), HUD lives in `scenes/main.tscn`
(`HUD/RecordLabel` @ (24,24), `HUD/WonderLabel` @ (24,70), shared `Style_hud` pill — a
hearts pill slots at (190,24)), `scripts/completion_overlay.gd` (`Records: %d/%d`),
`scripts/terrain_visual.gd` (any new platform gets the painterly top from the one script).

**Round-2 precedents this round reuses:** the per-task gates (gdformat/gdlint → re-read;
`--import`; every test `-s`-run clean; smoke `--quit-after 120` redirected to a file then
`echo $?`); "split tests or trim windows before ever weakening an assertion"; cues folded
into feature tasks; placements pinned in `test_level_flow.gd`'s dict; the tuning protocol
(±4 px inside the band, doc + plan amended in the same commit).

## Settled design decisions (the forks, grounded)

1. **Hearts — 3, text pill, one damage API.** `GameState` gains `hearts := 3`,
   `max_hearts := 3`, `hearts_changed` + `player_died` signals, `lose_heart()` /
   `restore_hearts()`; `reset_run()` restores hearts (a restart never inherits 0 —
   pinned in `test_completion`). HUD: a `HeartsLabel` pill ("Hearts: %d") at
   `offset_left 190, offset_top 24` beside the records pill, same rounded skin (the
   ♥-glyph alternative is rejected: default-font coverage risk on the web path — open
   question 1). Damage interface: hazards/enemies call `player.take_damage(source_x)` —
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
   torch progress never regress; crumbled platforms regen on their own timers.
3. **Checkpoints — wayshrine lanterns, 6 of them, eastward-only.** A post lantern
   (`scenes/props/checkpoint_lantern.tscn`, Area2D r 18 at the head, Marker2D `Respawn`
   child) glows warm when lit. Touch = `hearts restored + checkpoint chime`; the level's
   `_respawn_point` moves only eastward (`pos.x > _respawn_point.x`), so walking back
   west never regresses it. Placements: CP1 (1050), CP2 (2850), CP3 (3650), CP4 (4445),
   CP5 (5020), CP6 (5600) — all at node y 470, respawn marker global y 484. This
   **reverses the post-MVP "soft checkpoints" backlog line** (EPICS.md) — round 3 ships
   it, including **wonder-flower regrow on death** (the level snapshots every
   `WonderFlower` child's scene/position/`wonder_name`/`duration` at `_ready` and
   re-instantiates missing ones on respawn, same node names), which is what keeps the
   timed Lantern Hollow soft-lock-free (mandate: "round 3 reverses that decision").
4. **KILL_Y falls — one heart, lantern respawn, i-frame-proof.** `player.fall_out()`
   bypasses the i-frame guard (a fall is not a hit): lose one heart, then respawn at the
   lantern if alive, or the death flow if not (which also restores to 3 — dying is the
   full reset, intended). `test_level.gd`'s spawn-respawn assertion survives: with no
   lantern touched the point is still the spawn.
5. **Enemy — one kind, the Brambling.** A round mossy bramble-ball (deep sage body, dark
   thorn spikes, blinking cream eyes — the thorn gate's language, phase-locked waddle
   bob). `CharacterBody2D` + hurt `Area2D` (r 16) polling overlapping player bodies each
   physics frame (re-triggers after i-frames; the player's guard makes it a no-op
   mid-i-frames). Ground patrol at 60 px/s between `spawn_x ± patrol_half`, flip at
   extents or walls. Contact = `take_damage(critter.x)`. **Killable by fireball only**:
   `fireball.gd` gains a `critter` group branch — `body.die()`, **ball spent** (no
   pierce; consistent with thorn/torch spending). **No stomping, no Strength bonk** —
   Embers is the only kill verb, jumping is the dodge (and MeadowHop1 teaches
   platform-dodging). `die()`: dead flag + collision off + fade/shrink tween (stays
   node-alive) + pop cue; `reset()` on player death revives it at its spawn — enemies
   respawn on death (each attempt is fresh).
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
   (0,40), period 5 — top oscillates 378…458: the ground catch (rise 42) exists only at
   the low phase — the round's timed hop; Crumble9 (top 373) is unreachable from the
   ground (rise 127 > band), so the elevator is structurally required.
8. **Crumbling platforms — deterministic from first touch, regen.** StaticBody2D 140×30 +
   `TerrainVisual` + a top-strip Touch `Area2D` (140×8): player stands → 0.8 s shake
   (code-drawn wobble + `play_rumble` reuse) → collision off + fade → 3.0 s regen →
   back. Timer starts at the touch frame — headless-exact. **Zone 6: Crumble1 replaces
   StepsP3 at the identical (4199,336)** — land, grab Record6, and the ledge crumbles
   into the descent (the fall lands on ground, no damage — the pinned-rise numbers stay).
   **Zone 9: Crumble9 (5830,388)** — the finale sprint (Record9 at (5820,343) mid-ledge)
   with the drop off its east edge falling through the Wonder Gate band.
9. **Zone 6 keeps its column.** The chain (ferry + crumble) never leaves x ≤ 4270, so the
   max-jump east-drift still lands west of the thorn gate face 4482 — no new sequence
   break; the zone-7 approach (4130…4482) stays the landing ground.
10. **Zone 8 — timed torches, latching door.** `torch.gd` gains exported `burn_out := 0.0`
    (0 = permanent — Bloomstone's stay pinned as-is) + an `extinguished` signal + a
    deterministic timer with a visible last-second guttering; `lantern_hollow.tscn`
    instances override `burn_out = 8.0` on its four torches; `lantern_hollow.gd` counts
    `lit` up and `extinguished` down (the gate has no close path — `gate.gd`'s `open()`
    latches structurally, so the door is permanently open once all four are
    simultaneously lit). Fairness math: the natural route (8a → T1 → auto-pick 8b → T2 →
    platform hop → T3 → T4) lights the last torch ~7.5 s after the first ≈ 2 s inside
    the 8 s window, with the flower refresh + regrow-on-death keeping it lock-free.
    **This is a genuine behavior change: `test_lantern_door.gd` is rewritten in the same
    commit** — the (f)/(e) stray-shot checks still run FIRST on fresh torches, the
    idempotency, closed-at-three, opens-on-four and walk-through checks survive, (d)'s
    window tightens to the post-gate corridor, and a new latch check (torch burn-outs
    after the open never re-close it) fits inside the 900-frame budget.
11. **Zone 9 — the Perch is removed.** Its geometry is incompatible with the gauntlet
    (the field must sit under the chain; the Perch's walk-under + the west-approach
    45 px run-up pin it exactly where it is, and the gate at 5900 forbids an east move).
    Record9 moves onto Crumble9 (5820,343); `test_traversal` (f)/(g) are replaced by the
    new `test_gauntlet` (the genuine update); the level_flow Record9 entry updates.
12. **Zone 7 depth under pinned tests.** `test_twin_gates` and `test_gates` pin the
    puzzle's operating zone (4420…5010 settles, pushes, hops) — the rework's guard
    patrols 4315…4385 (clear of every settle by ≥ 25 px + hurt-radius margin) and the
    checkpoint sits at 4445 between guard and gate. Zone 7's "ordered" identity stays
    the two-wonder sequence itself; the hazard ramp (guard + neighboring zones) is its
    round-3 depth.
13. **Enemy/patch distribution is honest about corridors:** critters Z3:1, Z4:2, Z7:1,
    Z9:1 (the field rider); patches Z3:1, Z4:1, Z9:1 field. Late-ramp difficulty grows
    via precision + the timed door + the gauntlet rather than enemy count — the Hollow
    (torch flight lines) and the completion corridor (5770–5900) are structurally
    critter-free (open question 5 offers the churn-heavy alternative).
14. **Playtime & DoD:** target ~12–18 min first run (~7–9 repeat); MVP DoD gains
    "hearts + lanterns: a death costs a checkpoint, never progress." The README Vision
    line "No timers, no fail-state pressure" is now stale — proposed reword in open
    question 9.
15. **Audio (folded into feature tasks, round-2 precedent):** `play_hurt`
    (`_build_sweep(320→160)`) + `play_death` (`_build_sweep(220→70, 0.5 s)`) in task 3;
    `play_checkpoint` (`_build_note_seq` G4→D5) in task 4; `play_critter_pop`
    (`_build_thud(0.06, 0.22, 0.3)`) in task 5; crumble shake reuses `play_rumble`;
    mushroom squash gets `play_boing` (`_build_sweep(180→420)`) in task 16.

## Task breakdown (one commit each; all `backend` — game code and docs, no ui/ design
cycle; every task's commit flips its EPICS item and stages new `.uid` files)

### Task 1 — record round-3 findings in EPICS.md + stage the plan
- **What:** tracker bookkeeping for the round; the plan file becomes git-tracked here.
- **Steps:** **E1** — add `todo` items with Scope/Acceptance lines:
  "Round-3 hearts & damage system" (task 3, `test_hearts`),
  "Round-3 checkpoint lanterns + fall-out respawn + flower regrow" (task 4,
  `test_checkpoints`), "Round-3 Brambling enemy" (task 5, `test_brambling`),
  "Round-3 bramble patches" (task 6, `test_brambles`), "Round-3 moving platforms"
  (task 7, `test_moving_platform`), "Round-3 crumbling platforms" (task 8,
  `test_crumbling`), "Round-3 zone ramp 3–4" (tasks 9–10), "Round-3 Tinderwood rework —
  ferry + crumbling ledge" (task 11), "Round-3 Twin Gates approach guard" (task 12),
  "Round-3 timed-torch Lantern Hollow" (task 13, `test_timed_torches`), "Round-3 Long
  Meadow gauntlet" (task 14, `test_gauntlet`; notes the Perch supersession). **E2** —
  add `todo`: "Round-3 ambient forest pass" (task 15), "Round-3 interactive props —
  squash mushrooms, pushable pebbles" (task 16), "Round-3 art contract addendum"
  (task 17). **E4** — add `todo`: "Round-3 damage & checkpoint cues" (flips at task 5
  when all four cues exist). **E7** — append a round-3 findings note to "Style
  consistency review" (empty → code-drawn ambience pass + painted path unchanged;
  not difficult → the E1 round-3 systems) and to E1's "Playtest tuning pass" (superseded
  by the round-3 difficulty items; the pass re-runs over the ramped level at sign-off).
  **MVP definition of done:** "~8–12 min" → "~12–18 min", plus "hearts + checkpoint
  lanterns: deaths cost a moment, never progress; all 9 records findable stays".
  **Post-MVP backlog:** delete the "Zone-entry soft checkpoints and wonder-flower
  respawn" line (round 3 reverses it — now the E1 round-3 items).
- **Files:** `EPICS.md`, `.opencode/plans/wonderland-round-3/plan.md` (staged here)
- **Commit:** `chore(wonderland): record round-3 findings in epics`
- **test_baseline_change:** none.
- **Done-check:** `grep -c "Round-3" EPICS.md` ≥ 15; `grep -c "soft checkpoints"
  EPICS.md` = 0; the DoD reads "~12–18 min"; `git ls-files .opencode/plans/
  wonderland-round-3/` shows plan.md. No code gates.

### Task 2 — round-3 overhaul of docs/level-01-design.md (+ the README Vision reword)
- **What:** the spec the build tasks implement — the round's design contract.
- **Steps:** rewrite the load-bearing sections:
  - **Round-3 intent paragraph** (the two playtest findings; the chosen direction).
  - **Difficulty curve section:** per-zone ramp table — Z1–2 gentle; Z3 first hazards
    (Brambles1 1370–1430 + Brambling1 1150–1300, MeadowHop platforms as the dodge
    route); Z4 hazard under Embers (Brambles2 2960–3020 + Brambling2 2600–2720 +
    Brambling3 3380–3520) + BloomstoneHop; Z6 precision (Ferry1 + Crumble1 replace
    StepsP2/P3 at identical numbers; the crumble is the descent); Z7 the guard
    (4315–4385) before the sequential puzzle; Z8 the timed door (burn_out 8.0 s,
    gutter warning, latch; flowers + regrow keep it lock-free); Z9 the gauntlet
    (BrambleField 5660–5750 with Brambling5 riding it, GauntletElevator
    (5700,428) amp (0,40)/5 s, Crumble9 (5830,388), Record9 (5820,343), Perch
    removed and why, the final drop through the gate; the brave ground route costs
    hearts — honest).
  - **Checkpoints & hearts section:** 3 hearts; i-frames 1.0 s + knockback; lantern
    placements CP1–CP6 (1050/2850/3650/4445/5020/5600, node y 470); refill on touch +
    on death; eastward-only respawn point; fall-out = 1 heart; flower regrow on death.
  - **Ground paragraph reworded (honest):** still no pits — playable ground stays
    continuous −100…6000; falls land on ground; the KILL_Y edges (x < −100, x > 6000
    past the gate) now cost one heart and respawn at the last lantern; every hazard
    sits ON the ground.
  - **Fall/respawn policy rewrite:** hearts/death/respawn flow; the "no fail-state
    pressure" quote resolved — cozy pressure valves enumerated (dense lanterns,
    refill on touch, deaths never lose records/gates/torch progress, i-frames).
  - **Placements table:** all new nodes with exact numbers (the table in this plan);
    Record9's move; the wonder-flower respawn note. **Playtime:** ~12–18 / ~7–9.
  - **"How it's tested":** the 8 new test files + the rewritten traversal/lantern_door
    baselines. **README Vision reword** per open question 9 (proposed wording in the
    plan; the doc no longer quotes the stale line).
- **Files:** `docs/level-01-design.md`, `README.md` (Vision line only, pending open
  question 9's approval — the task records the reword and the doc references it)
- **Commit:** `docs(wonderland): overhaul level 01 design for round 3`
- **test_baseline_change:** none.
- **Done-check:** `grep -c "Checkpoint\|Brambling\|Brambles" docs/level-01-design.md` ≥
  10; the placements table lists CP1–CP6 (`grep -c "^| Checkpoint" … ` ≥ 6);
  `grep "12–18" docs/level-01-design.md` hits; `grep -c "no pits" docs/level-01-design.md`
  ≥ 1 (the honest reword keeps the claim); Wonder Gate still 5900. No code gates.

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
  "Hearts: 3" then "Hearts: 2" after a hit.
- **Files:** `scripts/game_state.gd`, `scripts/player.gd`, `scripts/level.gd`,
  `scripts/hud.gd`, `scripts/audio.gd`, `scenes/main.tscn`, `tests/test_hearts.gd` (new)
- **test_baseline_change (genuine):** `test_hearts` NEW — 7 ok-lines. No pinned test
  changes: `test_level.gd` still passes (no lantern touched → spawn respawn; the heart
  cost is invisible to its assertions), `test_player_movement` 5 untouched (no tuning
  changed), `test_completion` unchanged this task.
- **Commit:** `feat(wonderland): add hearts, damage, and the death sequence`
- **Done-check:** `test_hearts` exits 0 printing `HEARTS PASS` with 7 ok-lines;
  `test_level`, `test_player_movement`, `test_completion` all still green (baselines
  unchanged); suite green; import + smoke clean; EPICS flip.

### Task 4 — checkpoint lanterns, fall-out respawn & flower regrow
- **What:** the reversal of the post-MVP checkpoints line.
- **Steps:** new `scripts/checkpoint_lantern.gd` (Area2D, group `checkpoint`, signal
  `touched(respawn: Vector2)`; body_entered player → always `GameState.restore_hearts()`;
  first touch also lights the lantern (warm glow + flicker, the torch's pattern),
  plays `play_checkpoint`, emits `touched` with the `Respawn` marker's global position;
  drawn: post from local +2…+30, hanging lantern head at the origin, unlit ember dot →
  lit flame-gold flicker) + `scenes/props/checkpoint_lantern.tscn` (CircleShape2D r 18
  at the head, `Marker2D "Respawn"` at (0,14) → global y 484). `scripts/level.gd`:
  `_respawn_point` init = spawn; connect all `checkpoint` group nodes in `_ready`;
  `_on_checkpoint_touched(pos)` moves the point only eastward; snapshot every
  `WonderFlower` child (name → scene preload + position + `wonder_name` + `duration`)
  in `_ready` and re-instantiate missing ones in the death flow (same names).
  Audio: `play_checkpoint` (`_build_note_seq([392.0, 587.33], 0.3, 0.14, 0.35)`).
  Place `Checkpoint1` at (1050, 470) in `level_01.tscn` (the system's proof placement;
  the remaining lanterns land with their zone tasks). New `tests/test_checkpoints.gd`:
  (a) KILL_Y fall with no lantern → respawn at the spawn + one heart lost (3→2);
  (b) drain 2 hearts, walk through Checkpoint1 → lantern lit + hearts restored to 3;
  (c) KILL_Y fall again → respawn at Checkpoint1's marker (±3 px), heart lost;
  (d) pick `StrengthFlower` (teleport onto it) then die → after the respawn the flower
  node exists again at (1900,464) with `wonder_name == &"strength"` and
  `active_wonder == &""` (the death ended the wonder); (e) dying resets the respawn
  state cleanly (a second fall respawns at the lantern again).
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

### Task 5 — the Brambling enemy
- **What:** the round's one enemy kind, wired into fireball routing + death resets.
- **Steps:** new `scripts/brambling.gd` (CharacterBody2D, group `critter`; exports
  `speed := 60.0`, `patrol_half := 60.0`; `_spawn_x` captured at `_ready`; `_dir`;
  `is_dead`; `_physics_process`: gravity, patrol between extents (flip at bounds or
  `is_on_wall`), move_and_slide; hurt `Area2D` child polls overlapping bodies → player
  → `take_damage(global_position.x)`; `die()`: `is_dead`, both collision shapes off
  (`set_deferred`), shrink+fade tween → invisible, `play_critter_pop`; `reset()`
  revive at spawn. `scenes/critters/brambling.tscn` (CircleShape2D r 12 + hurt
  CircleShape2D r 16). `_draw`: mossy round body (sage cascade, lit crescent), dark
  thorn spikes around the crown, two eyes with a deterministic blink, waddle bob
  phase-locked to its own x. `scripts/fireball.gd`: in `_on_body_entered`, before the
  fall-through — `if body.is_in_group("critter"): body.die(); queue_free(); return`
  (ball spent, no pierce). `scripts/level.gd`: `_reset_critters()` in the death flow
  (`get_tree().get_nodes_in_group("critter")` → `reset()`). Audio:
  `play_critter_pop` (`_build_thud(0.06, 0.22, 0.3)`). New `tests/test_brambling.gd`
  (synthetic: ground + critter + player): (a) patrol — moves ≥ 10 px and turns around
  within its bounds (small `patrol_half` export set by the test); (b) walking into it
  costs a heart + knockback; (c) a fireball kills it AND the ball is freed (spent, no
  pierce); (d) the dead critter no longer damages (walk over the spot — hearts
  unchanged). No level placements yet (zone tasks place them).
- **Files:** `scripts/brambling.gd` (new), `scenes/critters/brambling.tscn` (new),
  `scripts/fireball.gd`, `scripts/level.gd`, `scripts/audio.gd`,
  `tests/test_brambling.gd` (new)
- **test_baseline_change (genuine):** `test_brambling` NEW — 4 ok-lines. `test_fireball`
  stays 4 (no critters in its synthetic scene; the routing change is pinned where it
  is exercised — `test_brambling` (c) on a real critter scene).
- **Commit:** `feat(wonderland): add the brambling enemy`
- **Done-check:** `test_brambling` exits 0 printing `BRAMLING PASS` with 4 ok;
  `test_fireball` 4 ok unchanged; suite green; gates clean; EPICS flips (E1 enemy +
  E4 cues items).

### Task 6 — bramble patches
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

### Task 7 — moving platforms (the ferry/elevator script)
- **What:** the deterministic carrier, proven before the level consumes it.
- **Steps:** new `scripts/moving_platform.gd` (AnimatableBody2D; exports
  `amplitude := Vector2(55, 0)`, `period := 5.0`; public `origin: Vector2` captured at
  `_ready` — level_flow pins the origin, not the moving position; `_time` accumulated
  in `_physics_process`; `position = origin + amplitude * sin(TAU * _time / period)`
  — absolute-phase sine, zero randomness) + `scenes/platforms/moving_platform.tscn`
  (RectangleShape2D 100×20 + `TerrainVisual` 100×20). New
  `tests/test_moving_platform.gd` (synthetic, ground below): (a) determinism — after N
  frames the position matches `origin + amplitude * sin(TAU * (N/60) / period)` within
  2 px, computed independently in the test; (b) the carry — teleport the player on
  top, 60 frames, the player's x moved > 15 px with the platform and stayed on it;
  (c) the rider stays aboard across a direction turn (ride 150 frames — still on the
  platform).
- **Files:** `scripts/moving_platform.gd` (new), `scenes/platforms/moving_platform.tscn`
  (new), `tests/test_moving_platform.gd` (new)
- **test_baseline_change (genuine):** `test_moving_platform` NEW — 3 ok-lines.
- **Commit:** `feat(wonderland): add moving platforms`
- **Done-check:** `test_moving_platform` exits 0 printing `MOVING PLATFORM PASS` with
  3 ok (run 3× — determinism); suite green; gates clean; EPICS flip.

### Task 8 — crumbling platforms
- **What:** the timed ledges, proven before the level consumes them.
- **Steps:** new `scripts/crumbling_platform.gd` (StaticBody2D; exports
  `shake_time := 0.8`, `regen_time := 3.0`; states idle → shaking (the Touch area's
  player body_entered starts it; code-drawn wobble sine + `play_rumble` once) → gone
  (collision `set_deferred disabled`, fade to invisible; `is_gone` flag) → regen
  (timer → collision on, fade in, idle); the timer starts at the touch frame —
  deterministic) + `scenes/platforms/crumbling_platform.tscn` (RectangleShape2D
  140×30 + `TerrainVisual` 140×30 + Touch Area2D 140×8 at local (0,−11), player-group
  bodies only). New `tests/test_crumbling.gd` (synthetic: a crumble platform above a
  ground strip): (a) standing starts the shake and after `shake_time` the collision
  disables and the player falls to the ground (`is_gone` true, player `is_on_floor`
  below); (b) after `regen_time` the collision is back (`is_gone` false); (c) a second
  stand starts a fresh crumble cycle.
- **Files:** `scripts/crumbling_platform.gd` (new),
  `scenes/platforms/crumbling_platform.tscn` (new), `tests/test_crumbling.gd` (new)
- **test_baseline_change (genuine):** `test_crumbling` NEW — 3 ok-lines.
- **Commit:** `feat(wonderland): add crumbling platforms`
- **Done-check:** `test_crumbling` exits 0 printing `CRUMBLING PASS` with 3 ok; suite
  green; gates clean; EPICS flip.

### Task 9 — zone 3 rework: the first hazards (west→east reworks begin)
- **What:** the tutorial's first stakes, on the critical walk.
- **Steps:** in `level_01.tscn`: `Brambles1` (instance of `bramble_patch.tscn`) at
  (1400, 490), `patch_width 60` → spans 1370–1430 (jumpable); `Brambling1` at
  (1225, 488), `patrol_half 75` → patrols 1150–1300; `MeadowHop1` 140×20 at
  (1225, 450) top 440 — directly over the patrol, 8 px walk-under, the safe dodge
  route (rise-60 hop, the Perch precedent); `MeadowHop2` 140×20 at (1700, 450).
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
  puzzle corridor is untouched); gates clean; EPICS flip (with task 10).

### Task 10 — zone 4 rework: hazards under Embers + checkpoint 2
- **What:** the puzzle approach grows stakes; the second lantern.
- **Steps:** in `level_01.tscn`: `Brambles2` at (2990, 490), width 60 → spans
  2960–3020 (clear of the Embers flower 2900 by 60 px and of `test_gates`' thorn-gate
  settle arc zone [3050, 3132] by ≥ 30 px — the audit is load-bearing); `Brambling2`
  at (2660, 488), `patrol_half 60` → 2600–2720 (east of the Gatekeeper's vine gate
  2550, under nothing); `Brambling3` at (3450, 488), `patrol_half 70` → 3380–3520;
  `BloomstoneHop` 140×20 at (2700, 450) top 440 (8 px walk-under; outside the
  2900–3150 fireball corridor so shots to the thorn gate stay clean);
  `Checkpoint2` at (2850, 470). `test_level_flow.gd`: +4 placements → 30 ok.
  `test_checkpoints.gd`: +2 — (g) a KILL_Y fall after touching CP2 respawns at CP2;
  (h) walking back west and re-touching CP1 does NOT move the point back (fall again
  → still CP2) — the eastward-only rule pinned.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_level_flow.gd`,
  `tests/test_checkpoints.gd`
- **test_baseline_change (genuine):** `test_level_flow` 26 → 30 ok;
  `test_checkpoints` 6 → 8 ok.
- **Commit:** `feat(wonderland): ramp zone 4 under embers`
- **Done-check:** `test_level_flow` 30 ok; `test_checkpoints` 8 ok; `test_gates` 20
  ok unchanged (the settle-zone audit holds — the patch sits west of 3020, the settle
  is 3072); `test_embers_puzzle` 8 ok unchanged (synthetic); suite green; EPICS flips
  (zone ramp 3–4 item).

### Task 11 — zone 6 rework: the Tinderwood ferry + crumbling ledge
- **What:** the precision zone gets its mover and its timer — geometry preserved.
- **Steps:** in `level_01.tscn`: replace `StepsP2` with `Ferry1` (instance of
  `moving_platform.tscn` at (3983, 393), `amplitude (55, 0)`, `period 5.0` — top 383
  when centered, oscillating center 3928–4038; the P1 catch is a rise-60 hop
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
  jump → land on Crumble1 (top 305); (e) after Record6, stand still — the ledge
  crumbles and drops you: assert `is_on_floor`, y ≈ 484, x ∈ (4130, 4305) (the
  no-input crumble-fall window; deliberately west of Brambling4's future patrol —
  noted for task 12). (a)/(d)/(f)/(g) untouched this task. Add a `_poll_x(node,
  threshold, below)` helper. `test_level_flow.gd`: +`Crumble1`, +`Checkpoint3` exact
  entries and a bespoke `Ferry1` check against its public `origin` (± first-frame
  sine drift < 3 px — the placements dict stays exact for static nodes) → 33 ok.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_traversal.gd`,
  `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_traversal` stays 7 ok but (b)/(c)/(e) are
  rewritten for the new zone (behavior genuinely changed); `test_level_flow` 30 → 33
  ok. Run `test_traversal` 3× in the done-check; if a hop flakes, tune ±4 px inside
  the band and amend this plan + the design doc in the same commit.
- **Commit:** `feat(wonderland): rework the tinderwood steps with ferry and crumble`
- **Done-check:** `test_traversal` exits 0 printing `TRAVERSAL PASS` with 7 ok, three
  consecutive runs (≤ ~710 frames); `test_level_flow` 33 ok; suite green; gates
  clean; EPICS flip.

### Task 12 — zone 7 rework: the approach guard + checkpoint 4
- **What:** hazard depth before the sequential puzzle — inside the pinned corridors.
- **Steps:** in `level_01.tscn`: `Brambling4` at (4350, 488), `patrol_half 35` →
  patrols 4315–4385 (≥ 25 px clear of `test_gates`' twin-thorn settle zone
  [4412, 4477] counting the hurt radius, and east of traversal (e)'s crumble-fall
  window 4130–4305); `Checkpoint4` at (4445, 470) — between the guard and the gate
  face 4482 (the gates-test settle at 4422 may clip its Area2D — harmless: lanterns
  never damage or block). `test_level_flow.gd`: +2 → 35 ok. Interference audit is
  the heart of this task: `test_twin_gates` (teleports 4420/4400/4800, pushes
  4620–4870) and `test_gates` (settles 4422/4470) must stay green UNCHANGED.
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_level_flow` 33 → 35 ok. No other baseline
  moves — that is the point of the audit.
- **Commit:** `feat(wonderland): guard the twin gates approach`
- **Done-check:** `test_level_flow` 35 ok; `test_twin_gates` 6 ok unchanged;
  `test_gates` 20 ok unchanged; suite green; EPICS flip.

### Task 13 — zone 8 rework: the timed-torch Lantern Hollow
- **What:** the round's puzzle-depth change — a genuine behavior change, test updated
  explicitly.
- **Steps:** `scripts/torch.gd`: exported `burn_out := 0.0` (0 = permanent —
  Bloomstone's torches and `test_embers_puzzle` stay untouched) + `extinguished`
  signal; the deterministic timer runs in the existing `_process` — a lit torch with
  `burn_out > 0` gutters (visibly smaller flame) in its last second, then `is_lit =
  false` + emit + redraw. `scenes/puzzle/lantern_hollow.tscn`: `burn_out = 8.0` on
  all four torch instances. `scripts/lantern_hollow.gd`: connect `extinguished` →
  decrement `_lit_count` (the gate cannot un-open — `gate.gd`'s `open()` latches;
  assert that, don't assume it). `Checkpoint5` at (5020, 470) (40 px west of
  `EmbersFlower8a` at 5060 — no accidental pickup on respawn; the regrow system makes
  the timed door soft-lock-free). Rewrite `tests/test_lantern_door.gd` (genuine —
  behavior changed; NO assertion weakened): (f)/(e) stray-shot geometry still FIRST
  on fresh torches; (a) three-of-four lit keeps the gate closed (inside all burn-out
  windows); (b) the fourth opens it; (c) idempotent relight changes nothing; (d) the
  walk-through tightens to the post-gate corridor (40 frames, assert x ∈ (5590,
  5660) — future-proofed against task 14's field west edge 5660); + new (g) the
  latch: wait out the burn-out (to ~frame 880) — torches have extinguished, the gate
  stays open with collision disabled. Budget: ~830/900 worst case (the
  `_wait_spent` early-breaks make the real total ~600 — arithmetic in Edge cases).
  New `tests/test_timed_torches.gd`: (a) light Torch1 alone → wait past the window →
  unlit + `extinguished` fired + the door still closed; (b) relight works after a
  burn-out; (c) all four lit within the window open the gate (rapid flight-line
  balls, the lantern_door pattern). `test_level_flow.gd`: +`Checkpoint5` → 36 ok.
- **Files:** `scripts/torch.gd`, `scenes/puzzle/lantern_hollow.tscn`,
  `scripts/lantern_hollow.gd`, `scenes/levels/level_01.tscn`,
  `tests/test_lantern_door.gd`, `tests/test_timed_torches.gd` (new),
  `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_lantern_door` 6 → 7 ok (rewritten: same
  six assertions survive, (d) window tightens for the real corridor, + the latch);
  `test_timed_torches` NEW — 3 ok; `test_level_flow` 35 → 36 ok. `test_embers_puzzle`
  8 ok unchanged (Bloomstone torches permanent).
- **Commit:** `feat(wonderland): time the lantern hollow torches`
- **Done-check:** `test_lantern_door` exits 0 printing `LANTERN DOOR PASS` with 7 ok
  ((f)/(e) first — the order is pinned); `test_timed_torches` exits 0 with 3 ok;
  `test_embers_puzzle` 8 ok unchanged; suite green; gates clean; EPICS flip.

### Task 14 — zone 9 rework: the Long Meadow gauntlet
- **What:** the finale gauntlet — the chain replaces the Perch.
- **Steps:** in `level_01.tscn`: remove `Perch` (its geometry is incompatible — the
  doc says why); `Record9` moves to (5820, 343) (on the new ledge); add `BrambleField`
  at (5705, 490) `patch_width 90` → spans 5660–5750 (the completion teleports at
  5770 stay 20 px clear; `test_lantern_door`'s (d) window (5590, 5660) stays valid);
  `Brambling5` at (5705, 488) `patrol_half 40` → rides the field 5665–5745
  (critters are bramble-immune — thematic); `GauntletElevator` (instance of
  `moving_platform.tscn`) at (5700, 428), `amplitude (0, 40)`, `period 5.0` →
  column 5650–5750 hovering over the field, top oscillating 378–458 — the ground
  catch (rise 42) exists only at the low phase; `Crumble9` (instance of
  `crumbling_platform.tscn`) at (5830, 388) → span 5760–5900, top 373 (unreachable
  from the ground: rise 127 > band; a 10 px gap from the elevator's east extreme,
  no collision overlap at any phase); `Checkpoint6` at (5600, 470) (post-room between
  the open lantern gate face 5585 and the elevator column 5650). The finale: catch the
  elevator low → ride high → hop east onto Crumble9 → sprint to Record9 → the ledge
  crumbles or you drop off the east edge → the fall crosses the Wonder Gate band →
  complete. `tests/test_traversal.gd`: remove (f)/(g) (the Perch is gone — genuine)
  → 5 ok. New `tests/test_gauntlet.gd`: (a) open the lantern door fast (four
  flight-line balls), settle at (5615, 484), poll the elevator's low phase
  (`position.y >= 466`), run east + jump → land on the elevator's top; (b) ride to
  the high phase (`position.y <= 390`), run east + jump → land on Crumble9; (c) run
  east and collect Record9 (records == 1) inside the crumble window; (d) hold east
  off the ledge → `GameState.is_completed` within 90 frames (the finale drop).
  `test_level_flow.gd`: +`BrambleField`, +`GauntletElevator` (bespoke origin check),
  +`Crumble9`, +`Checkpoint6`, Record9 entry → (5820, 343) → 40 ok. EPICS E1's Long
  Meadow item notes the Perch supersession (findable in the doc's history).
- **Files:** `scenes/levels/level_01.tscn`, `tests/test_traversal.gd`,
  `tests/test_gauntlet.gd` (new), `tests/test_level_flow.gd`
- **test_baseline_change (genuine):** `test_traversal` 7 → 5 ok (Perch checks leave —
  the Perch is removed); `test_gauntlet` NEW — 4 ok; `test_level_flow` 36 → 40 ok
  (+4 entries, Record9's entry updated in place). `test_completion`/`test_completion_trigger`
  UNCHANGED and green (the 5770 corridor audit).
- **Commit:** `feat(wonderland): build the long meadow gauntlet`
- **Done-check:** `test_gauntlet` exits 0 printing `GAUNTLET PASS` with 4 ok (≤ ~760
  frames; 3× runs); `test_traversal` 5 ok; `test_level_flow` 40 ok; `test_completion`
  12 ok + `test_completion_trigger` 6 ok both unchanged and green; suite green; EPICS
  flip.

### Task 15 — the ambient forest pass (visual density)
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

### Task 16 — interactive props: squash mushrooms & pushable pebbles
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

### Task 17 — the art contract's round-3 addendum
- **What:** the paintable-later rows for every new visual — the user's PNG path
  catches up with the round's props.
- **Steps:** append a "Round-3 addendum" section to `docs/art-asset-contract.md`
  (same table shape: file, canvas, anchor, what stays code-drawn) and extend the
  delivery checklist:
  - `props/brambling.png` 96×96, centered — the round body (~r 12) on the origin;
    blink, waddle bob and the death poof stay code-drawn (the sprite rides the node).
  - `props/bramble_patch.png` 128×32, **seamless horizontally** (tiles across
    `patch_width` via `draw_texture_rect` tile=true); ember dots stay code-drawn.
  - `props/checkpoint_lantern.png` 48×96 — post + housing only, canvas bottom →
    local +30 (ground contact); the lit flame, flicker and warm glow stay code-drawn.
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
  rows. No code gates. EPICS flip.

## Edge cases already known (baked in or flagged)

- **The completion corridor is sacred:** 5770–5900 stays critter-free, patch-free and
  un-platformed at ground level (Crumble9's body 358–388 clears the capsule top 468 by
  80 px); `test_completion`, `test_completion_trigger`, `test_gauntlet` and the real
  finale all ride it. Every zone-9 placement was audited against it — that audit is
  why the field ends at 5750, the critters cap at 5745 reach, and Brambling5 rides
  the field instead of guarding the east stretch.
- **Gates-test settle zones:** every patch/critter keeps ≥ 25 px (counting hurt radii
  and capsule half-widths) clear of [face−70, face+10] at all five gates — the
  numbers in tasks 9–14 are those clearances; `test_gates`' 20 ok never move.
- **The zone-6 column discipline:** no platform east of x 4270 (P3's east edge) — a
  full-speed max-jump from 4269 already lands ~4471 vs the thorn face 4482 (16 px
  margin); Crumble1 sits exactly at the old P3 and the crumble-fall has no east
  run-up. No new sequence break.
- **Under-platform headroom traps:** every walk-under platform keeps its body bottom
  above the standing capsule top 468 (MeadowHop1/2 + BloomstoneHop at 460 bottom —
  8 px, the Perch pattern); hazards are never placed under walk-under platforms
  (you cannot jump there); Crumble9's under-route has 80 px of headroom — jumping
  under it works.
- **Fireball-eating enemies:** a critter in a torch lane eats the shot. The Hollow
  (5060–5570) is critter-free and patch-free for exactly this reason; the two
  zone-4 critters sit outside the 2900–3150 flight corridor.
- **Frame budgets (all ≤ 900):** traversal ~710 (poll windows dominate: worst-case
  150 frames per ferry phase); gauntlet ~760 (elevator low-poll 150 + high-ride
  150); lantern_door ~830 worst case (~600 real — `_wait_spent` early-breaks);
  timed_torches ~640; hearts ~330; checkpoints ~350; brambling/brambles/moving/
  crumbling ~200–400 each. Release valve before weakening anything: split the file
  or trim a poll window.
- **The i-frames economy:** patches re-trigger every ~1 s — the 100 px field costs
  ONE heart when sprinted (0.43 s < 1 s window) — the ground route is light stakes
  by construction; the chain is the no-damage route.
- **Soft-lock audit:** timed door — two flowers + refresh-on-pickup + regrow-on-death
  (a death restores consumed flowers AND resets the torch board to its burn-out
  state); Crumble9 regen (3 s) means a missed Record9 is always re-climbable; gates
  and records never regress on death; `end_wonder()` on death prevents wonder
  leakage across attempts.
- **`test_level.gd`'s hidden pins:** its KILL_Y fall happens before any lantern —
  the respawn point defaults to the spawn, so its assertion survives task 4; the
  boulder reset is untouched.
- **Moving-platform pinning:** `level_flow` can't pin a moving node's position — the
  script exposes a public `origin` and the test pins that (± first-frame drift < 3
  px); the poll-based checks never assume a start phase.
- **AnimatableBody2D carry** is engine behavior pinned by `test_moving_platform`
  BEFORE the level consumes it (task 7 before 11/14).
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

## Open questions for the user (plan gate — approve/adjust each)

1. **Hearts:** 3 hearts; HUD as a "Hearts: 3" rounded pill beside the records pill
   (text, not glyphs — the ♥ glyph is a default-font coverage risk on the web path);
   refill at lanterns + on death, no heart pickups; i-frames 1.0 s with knockback.
   Approve, or prefer glyph/icon hearts?
2. **Checkpoint form:** the wayshrine lantern (unlit → warm glow on touch) at
   (1050/2850/3650/4445/5020/5600) — six lanterns, hearts refill on every touch.
   Approve the form + count, or adjust spacing?
3. **Enemy:** ONE kind — the Brambling (a round bramble-ball critter, dark thorn
   spikes, blinking eyes), ground patrol 60 px/s, contact damage, **fireball-killable
   with the ball spent; no stomping; no Strength interaction** (Embers is the only
   kill verb; jumping/platforms dodge). Approve, or add a stomp?
4. **Hazards & pits:** on-ground bramble patches only — **no pits** (ground stays
   continuous; falls land on ground; KILL_Y edges cost 1 heart + lantern respawn).
   Approve, or do you want true pits in select zones next round?
5. **Enemy density:** critters Z3:1, Z4:2, Z7:1, Z9:1 — honest about the pinned-test
   corridors (the Hollow's torch lanes and the 5770–5900 finale corridor are
   structurally enemy-free). More late-zone enemies would mean genuine test churn —
   accept the distribution, or accept the churn?
6. **Zone 6:** StepsP2 → a moving ferry, StepsP3 → a crumbling ledge at identical
   numbers; the crumble is the descent. Approve the rework?
7. **Zone 8:** torches burn out 8.0 s after lighting (Bloomstone's stay permanent);
   the door latches open once all four are simultaneously lit; two flowers +
   regrow-on-death keep it soft-lock-free. Approve the 8 s value?
8. **Zone 9 — the Perch is removed** (its geometry is incompatible with the
   gauntlet field; Record9 moves onto the crumbling finale ledge; the last drop
   lands through the Wonder Gate). Approve the Perch's removal?
9. **Playtime & README Vision:** target ~12–18 min first run (~7–9 repeat). The
   README's "No timers, no fail-state pressure" is now stale — proposed: "Hearts are
   few and checkpoints are kind — a fall costs a moment, not the run." Approve the
   reword, or keep the old line with an asterisk?
10. **Names:** the Brambling, wayshrine lanterns, the Long Meadow gauntlet —
    placeholders; rename freely.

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
  noise). Full suite = **24 files**, final baselines: player_movement 5, wonder 3,
  strength_puzzle 3, fireball 4, shoot 5, embers_puzzle 8, level_flow 40,
  completion_trigger 6, completion 13, lumi_anim 7, gates 20, traversal 5,
  twin_gates 6, lantern_door 7, hearts 7, checkpoints 8, brambling 4, brambles 4,
  moving_platform 3, crumbling 3, timed_torches 3, gauntlet 4; level +
  collectibles bare PASS (level's two hidden assertions still hold).
  **Note:** `test_completion` reaches 13 only via task 14's wake — its genuine +1
  (hearts reset on restart) lands in the first task that touches the restart flow:
  fold the check into task 3's commit (hearts reset in `reset_run`) → completion
  12 → 13 at task 3. Stability runs 3× for traversal, gauntlet, moving_platform.
- Smoke (every task): `godot --headless --path . --fixed-fps 60 --quit-after 120 >
  /tmp/smoke.txt 2>&1; echo $?` → 0 and zero `^(SCRIPT ERROR|ERROR):` (never pipe
  through grep — it inverts exit semantics).
- Repo hygiene: one commit per task, Conventional Commits scope `wonderland`; never
  push; never stage `review/`; the plan file rides task 1's commit and is amended
  in-task when physics/build reality disproves a spec (record the correction in the
  same commit, round-2 precedent); EPICS statuses flip in the completing commits.
- Manual QA (user only, not a done-check): a full start→Wonder Gate run for the
  ramp's feel; the ambience/prop visual reads named in tasks 15/16.

## Risks

- **Plan-math vs build reality:** every hop/gap/catch window here is arithmetic, not
  a build — the tuning protocol (±4 px inside the pinned band, plan + design doc
  amended in the same commit) is the release valve; traversal/gauntlet run 3× to
  prove frame stability.
- **`test_lantern_door`'s rewrite is the riskiest churn:** it is a genuine behavior
  change (the timer), the fairness pins survive ((f)/(e) first on fresh torches,
  idempotency, closed-at-three, unjumpable gates elsewhere), and the latch check's
  budget arithmetic (~830 worst case) has a split-file escape hatch.
- **Enemy/patch interference with pinned tests** is the round's sharpest edge — every
  placement carries its clearance numbers; if a suite test flakes mid-round, the
  fix is to move the hazard (not weaken the test).
- **Death-flow regressions:** the respawn flow touches four systems (hearts,
  critters, flowers, camera) — `test_hearts` + `test_checkpoints` pin each seam; the
  `is_dead`/`is_completed` early-return pair must stay independent (completion past
  the gate can never resurrect a dead player).
- **Timed-door fairness:** an 8 s burn-out vs the 8 s wonder window is tight by
  design (~2 s of slack on the natural route); the exported `burn_out` is the
  playtest valve, and the door cannot hard-lock (flowers regrow on death).
- **Baseline churn is itemized per task** — every change is a genuine behavior
  change (new placements, the moved record, the removed Perch, the timed door, the
  hearts reset); MARGIN 25, band-top 50, `Records: x/9`, the (f)/(e)-first order,
  the nine-record total and movement's 5 pins are never weakened.
- **Perf headroom:** three new ambient redraw nodes + two movers + five critters +
  patches stay inside the existing gl_compatibility pattern; the smoke run and the
  user's 60 fps playtest are the checks.
- **Backward compatibility:** Bloomstone torches stay permanent (`burn_out` default
  0), existing scenes/tests untouched unless a task names them; the painted-PNG path
  and its fallbacks are untouched — only the contract doc grows.
