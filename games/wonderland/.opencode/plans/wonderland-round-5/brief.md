# Wonderland — round 5: a living, varied world (planner brief)

## Goal

The user playtested level 01 again and reports it is **"still a bit short and empty and
doesn't have a lot of different elements."** Round 5 is a world-variety pass over
`scenes/levels/level_01.tscn`: four new element families — **rolling hills terrain**,
**slide-down chute roads**, **springy bounce flowers + swaying grab-vines**, and the
**ambient forest density** pass — woven into the existing zones 1–9 **plus 2–3 new
zones**, so the world reads hand-made and alive instead of flat and sparse.

## What to plan (the four families)

1. **Rolling hills terrain** — break the single flat y=500 run: gentle berms, mounds,
   and plateaus in the meadow/run zones. Painterly slopes: `scripts/terrain_visual.gd`
   gains slope rendering (grass lip, tufts, depth bands follow the slope angle). Prefer
   true sloped collision over stair-steps (CharacterBody2D handles gentle slopes —
   verify `floor_max_angle`). **Load-bearing warning:** the flat top y=500 is baked
   into pins everywhere — the five gates' unjumpable margins and settle capsules, the
   torch flight line y≈476, record/checkpoint/bramble placements, KILL_Y, the
   completion corridor. Stance: hills live in the meadow/run/breather zones; puzzle
   grounds (Gatekeeper, Bloomstone, Twin Gates, Lantern Hollow) stay flat unless the
   plan explicitly moves their pins. Ground stays continuous end-to-end — undulating,
   **still no pits**; the only fall edges remain the two level ends.
2. **Slide-down chute roads** — long grassy downslopes with low friction so Lumi rides
   them with momentum (classic ice-slide feel, painterly grass): gravity along the
   slope compounds speed, the run-out flings into the next hop or record. **Zero
   clocks:** pure friction/velocity physics, never a fixed duration. Open question:
   pair with round-4's drafted crouch/slide verb (hold-Down momentum slide) or land
   standalone as friction-low panels so chutes work without crouch — or sequence
   round 4 first.
3. **Springy bounce flowers & swaying grab-vines** (README-promised traversal) —
   bounce flower: a touch/land pad with a deterministic launch impulse; spec the
   number (stronger than the jump, e.g. −650 vs jump −450) so it enables plateau
   reaches the jump-feasibility band forbids (rises >~65 are jump-unreachable — the
   flower is the sanctioned way past). Squash & stretch + a boing cue. Vine: a
   grabbable, sine-swaying vine — hang, swing, release preserves momentum — or a
   simpler climbable; pick the scope that stays deterministic and headless-testable
   (sine of absolute accumulated time, phase-locked — the moving-platform pattern).
   Keep round-3's deliberately *cosmetic* squash mushrooms distinct from real
   launchers.
4. **Ambient forest density** — the pending E2 pass, folded into this round: ambient
   trees, background foliage, fireflies/butterflies, denser cloud cover, plus the
   interactive props (squash mushrooms, pushable pebbles). All deterministic `_draw`,
   phase-locked, zero per-frame randomness; painterly per `scripts/palette.gd` and the
   terrain style language; placed off every pinned test trajectory.

**Plus 2–3 new zones** built on these families (e.g. a rolling hillside run, an
elevated canopy/vine route, a big chute descent). Placement is the planner's call with
rationale — inserted between existing zones, elevated above the run, or east of the
gauntlet (which moves the Wonder Gate + completion baselines east if so). Records may
grow past 9 (the completion overlay counts the total from the scene); the design doc's
record table and EPICS wording must update honestly.

## House rules (settled — do not reopen)

- **Zero clocks anywhere.** Sine phases, crumble cycles, and chute friction are
  physics, not clocks.
- **Wonders stay permanent; only Strength + Embers.** No Frost/Breeze this round; the
  new traversal is environmental, never wonder-gated.
- **No per-frame randomness** — deterministic, phase-locked, headless-stable.
- **Chill ethos** — a mistake costs a moment, never the run; hearts + lanterns stay
  the only stakes; no twitch walls.
- **No pits** — ground continuity end-to-end.
- **Code-drawn painterly art only** — `palette.gd` tones; `visuals/` untouched; the
  PNG path stays user-gated; `docs/art-asset-contract.md` gains rows for every new
  visual (hill slopes, chute panels, bounce flower, vine, trees, fireflies, pebbles).
- Jump-feasibility band stays load-bearing: rises 57–62 fair-and-tense, flat gaps
  ≤ ~99.
- Audio cues (boing, swing, chute hiss) fold into the feature tasks per
  `scripts/audio.gd`'s procedural builder pattern — soft, never shrill.

## Verify at HEAD before planning (do not assume)

- **In-flight work:** the round-3 Tinderwood rework (Ferry1 + Crumble1, Checkpoint3,
  `test_traversal`/`test_level_flow` updates) sits **uncommitted** in the working
  tree; round-3 still has todo items (Twin Gates guard, order-chain Lantern Hollow,
  Long Meadow gauntlet) and round-4 (crouch & slide) is drafted but not landed. State
  the exact base this round builds on and how it sequences with the pending work —
  do not assume any uncommitted geometry is final.
- Re-run the full headless suite and the level smoke at the stated base; every
  PASS-line count the plan relies on must be runtime-verified.
- Re-read ground geometry, gate pins, the torch flight line, KILL_Y, and the
  completion corridor from the live scene — the flat-ground assumptions this round
  deliberately breaks are load-bearing for many of them.

## Deliverable

`.opencode/plans/wonderland-round-5/plan.md` in house style: goal, non-goals, verified
context, one-commit-per-task breakdown with per-task done-checks (named headless tests
+ expected ok-line counts), edge cases, and plan-gate open questions (chute/crouch
sequencing, vine scope, new-zone placement, which flat pins move if any hill reaches a
puzzle ground). `EPICS.md` and `docs/level-01-design.md` are updated in the same round's
commits, not after.
