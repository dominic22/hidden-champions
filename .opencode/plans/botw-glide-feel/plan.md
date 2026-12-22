# BotW glide feel — slow floaty cruise + hover (`botw-glide-feel`)

## Goal

Retune the gliding flight state to a slow, floaty Breath-of-the-Wild-paraglider feel (≈ 8 m/s forward, −3.5 m/s sink) and add a stay-still hover: hold `S` while gliding to brake horizontal motion to zero (still sinking, still steering) and release to resume cruise. Two commits, lint/typecheck/build green at each.

## Non-goals

- The flight-attitude domain: `bank`/`pitch` FLIGHT columns, `WING_BANK`, the canopy sway spring, `pilot.tsx`, `wingsuit.tsx`, `canopy.tsx`, `CANOPY_MOUNT`/`CANOPY_STOW` (rev-2 Task 6 retunes them).
- Freefall/jumpsuit numbers (falling 10/−22, jumpsuit 36/−13 stay), camera (`PHASE_HOME`, smoothing — verified fine at 0 m/s: k clamps to 5), the windcrag-rev2 loop's files, new visual components (rev-2 Task 10 adds wind-lines to `airborne.tsx` — mount nothing there).
- A vertical hover/hang (BotW's paraglider always sinks — hover means horizontal stillness only), keymap changes, stamina/thermals.

## Context (verified)

**Parallel-work ground rule (read first).** The windcrag-rev2 loop (`.opencode/plans/windcrag-rev2/plan.md`, Tasks 4–11 remaining) is active in this repo with uncommitted in-flight work in `props.tsx`, `scene.tsx`, deleted `pois.tsx`, its own plan file, and `.opencode/design/downfall-worlds/mockup.html`. Binding on both tasks here: before each commit run `git log --oneline -3` + `git status --porcelain`, re-read `airborne.tsx`/`README.md` if new parallel commits landed, and commit **only the task's explicit pathspec** (never `git add -A`). Rev-2 Task 11 later rewrites `README.md` wholesale reading the live tree — the minimal README edits here compose and get subsumed.

**Grounding (this loop's verification, live tree at `airborne.tsx`):**
- `FLIGHT` (42–81): gliding `{forward 22, sink −6.5, forwardEase 3.0, sinkEase 4.5, turnRate 1.1, bank 0.1, pitch 0.12}` (63–71) — the bank/pitch cells are the attitude domain's, untouched here. `FLARE {lift 5, time 0.7}` (96, comment 83–95: composed peak −1.5 invariant, double-tap worst case −5 → −2.5). `DEPLOY_GRACE 0.3` (125, "land, not hover" wording at 122 — collides with the new mechanic, reworded in Task 2). `FLOAT {altitude 9, sink −3.5, forward 15}` (136, comment 127–135: composed targets at the 2 m clearance −4.2/16.5). `LANDING_CLEARANCE 2` (140).
- Comment contracts citing the old numbers (update, never delete): 16–17 ("keeps the shipped cruise"), 38 ("22 → 10"), 64–65, 86, 130–131, 207 ("no 22 snap"), 322–323 (float flare fade); **plus two the brief missed**: 35–36 (falling sinkEase tip-over "≈47 m/s²" — re-derives to ≈56 from the shallower −3.5 close) and 204–211 (arm continuity — run speed 8 == new cruise 8 makes the F-deploy hand-off seamless by construction). Lines 32–34 (catch ≈92 m/s²) need **no** change — the composed peak −1.5 is preserved by `lift 2` (see Task 1).
- Input: `keymap.ts:5` `backward` (KeyS/ArrowDown), read only by `character.tsx:210` (ecctrl) — unused in flight; `airborne.tsx` reads `leftward/rightward/run/glide` only. Steering `s.heading += turn * turnRate * dt` (298) runs per-frame for every phase — a 0-forward hover still steers. Float/flare composition lives at 305–343; `input` is in scope (243).
- HUD (`hud.tsx`): cluster `{altitude} m · {speed} m/s` (95–101, integer-throttled by the controller at `airborne.tsx:374–380` — hover shows 0 naturally); pause-menu `CONTROLS` list 31–38. Pilot aerial poses don't read `moveSpeed` (`pilot.tsx:81+` — grounded stride only), so hover doesn't disturb them.
- Camera (`camera-rig.tsx:140–142`): k = 5 × clamp(moveSpeed/24, 1, 1.6) → k 5 at 0 m/s; gliding home `(0, 2.7, −7.2)`/`(0.4, 2.8)`/55° (`lib/camera.ts:53`). No change needed — verified.
- Grounded run speed 8 (`character.tsx:295` `maxRunVel`); `WORLD {size 640, spawnPos [0, 342, −10]}` (`lib/terrain.ts:34,39`). From 342 m a −3.5 sink gives ≈ 97 s aloft, ≈ 780 m at 8 m/s — spans the 640 m world. BotW reference (user's stated feel target): ≈ 7–8 m/s horizontal, ≈ −3.5 m/s sink.
- Docs: `README.md:94–95` states stale rev-1 glide numbers ("24 m/s forward momentum … 8 m/s sink" — never updated for rev-2's 22/−6.5); line 111 freefall −22 stays correct; line 41 "constant forward momentum" goes stale with hover; controls table 145–152. `.opencode/design/downfall-world/design.md` §3.2 rows 149–151 (22 m/s / −6.5 m/s / 1.10 rad/s, gliding column), §3.1 line 141 (−6.5 sink sentence); its committed `mockup.html` mirrors the envelope at lines 196, 503, 564. Deliberately NOT touched: `downfall-aerial/design.md:279` (attitude domain's mining note), `downfall-hud/design.md:88` (illustrative example), `downfall-worlds/mockup.html` (parallel loop's uncommitted file).

## Task breakdown

Each task = exactly one conventional commit, verified before committing with `cd games/downfall && npm run lint && npm run typecheck && npm run build` (all three green; never commit a broken state). No unit tests exist — done-checks are lint/typecheck/build + greps + manual dev-run behaviors.

### Task 1 — BotW cruise retune (gliding 8 / −3.5, FLARE/FLOAT re-derived)

- **Classification:** backend (game-feel constants, comment contracts, docs).
- **Files:** `games/downfall/src/components/game/airborne.tsx`, `games/downfall/README.md`, `.opencode/design/downfall-world/design.md`, `.opencode/design/downfall-world/mockup.html`.
- **Approach:**
  - `FLIGHT.gliding` speed/steer columns → `forward 8, sink −3.5, turnRate 0.9` (from 22/−6.5/1.1); keep `forwardEase 3.0`, `sinkEase 4.5`, and the attitude cells. Ladder stays coherent: falling 10/−22 drift-dive, gliding 8/−3.5 floaty (now the slowest forward state — the point), jumpsuit 36/−13 committed dive. turnRate 0.9: turn radius v/ω = 8/0.9 ≈ 8.9 m (was 22/1.1 = 20 m); keeping 1.1 gives 7.3 m — tighter than freefall's 7.7 m, pivoty at floaty speed. Ease rates hold up: the catch from −22 is unchanged (see FLARE), the F-close forward bleed becomes 8 → 10 (the drift-dive is now slightly faster than the glide — rewrite the line-38 comment for that), and the grounded→air hand-off starts `s.forward` at run speed 8 == cruise — seamless by construction (rewrite 204–211's "no 22 snap").
  - **FLARE re-derivation** (invariant: composed sink-target peak ≤ −1.5 from every entry, so live velY stays < 0): peak = −3.5 + lift ≤ −1.5 → **`FLARE.lift = 2`** (peaks at −1.5; the current lift 5 would peak at **+1.5 → violation**). Re-derive the visits with the shipped method — the ease chases the half-sine (ω = π/0.7 ≈ 4.49) with sinkEase 4.5: response amplitude = lift·k/√(k²+ω²) = 2·0.71 ≈ 1.42 m/s, lag atan(ω/k) ≈ 0.78 rad, so velY visits ≈ −3.7 from a −22 entry and ≈ −2.9 from a dive. Worst case = instant F double-tap at the first flare's shallow point (≈ −3.7): a fresh flare lifts velY only to ≈ −2.0; a pathological F-hammer chain converges ≈ −1.8 — margin ≥ 1.8 m/s under zero everywhere (this model reproduces the shipped documented −5 → −2.5 worst case exactly, so the method is calibrated). Document the derived numbers in the 83–95 comment block. The 32–34 catch-deceleration lines stay true (identical −1.5 peak from −22): ≈ 92 m/s² initial closing, 90% in 0.51 s.
  - **FLOAT re-derivation**: with sink −3.5 == cruise the current float is Y-neutral — re-derive → **`FLOAT = {altitude 9, sink −2.2, forward 5}`**. Composed targets at the 2 m clearance (u = 1 − 2/9 ≈ 0.78): forward lerp(8, 5, 0.78) ≈ 5.7, sink lerp(−3.5, −2.2, 0.78) ≈ −2.5 (live values lag — re-derive the "arrives at" numbers by the shipped comment's own method; the 9 m band now takes ≈ 2.6 s at −3.5). Flare-fade inside the float (322–323): unscaled −2.2 + 2 = −0.2 near touchdown (the fade is load-bearing); scaled ≈ −2.05 at the clearance. Update the 127–135 comment ("halves the touchdown jolt" → ~40% shallower on both axes).
  - Line 35–36: falling close-tip-over from −3.5 → −22 at sinkEase 3.0 → initial closing ≈ 56 m/s² (was ≈ 47). Update the FLIGHT header (16–17) for the new envelope.
  - Docs: README 94–95 → "8 m/s floaty cruise, damped descent toward a −3.5 m/s sink" (only the glide-speed claims — rev-2 Task 11 owns the rest of the README's staleness). design.md §3.1 line 141 `−6.5 m/s` → `−3.5 m/s`; §3.2 gliding column → `8 m/s` (floaty cruise) / `−3.5 m/s` / `0.90 rad/s` (rows 149–151 only — the bank/pitch/camera rows are not this loop's). `mockup.html` lines 196, 503, 564 → 8 m/s · −3.5 m/s.
- **Done-checks:** lint/typecheck/build green; `grep -n "6\.5" src/components/game/airborne.tsx` → nothing; `grep -n "forward: 8\|lift: 2\|sink: -2.2" src/components/game/airborne.tsx` → one hit each; `grep -n '22 m/s\|6\.5 m/s' ../../../.opencode/design/downfall-world/design.md` → nothing; `grep -n "24 m/s" README.md` → nothing. Dev (manual): spawn → F → catch flare (altitude rate flattens) then a slow floaty cruise — HUD ≈ 8 m/s, altitude ≈ −3.5/s; A/D steers lazily; F-close tips into the −22 freefall (HUD speed drifts 8 → 10); Shift → 36 m/s dive; altitude strictly non-increasing through F/Shift loops; near ground the sink visibly shallows and touchdown is soft (≈ −2.5 m/s).
- **Edge cases:** gliding becomes slower than freefall's drift (8 < 10) — the F-close now gains 2 m/s forward, a nose-down pick-up, intended; the flare-from-jump-arc entries (velY > 0) still cross zero monotonously toward the ≤ −1.5 target (grace handles the rise); the `s.forward: 24` initial ref value (line 155) is pre-arm dead state — leave it.
- **Commit:** `feat(downfall): slow the glide to a botw-like cruise`

### Task 2 — Stay still: hold S to hover on the canopy

- **Classification:** backend (flight mechanics; the riding HUD/README copy lines are UI-trivial).
- **Files:** `games/downfall/src/components/game/airborne.tsx`, `games/downfall/src/components/game/hud.tsx`, `games/downfall/README.md`.
- **Approach:**
  - In the main frame's gliding branch (313–326), after the float block, add the hover gate: `if (input.backward) forwardTarget = 0;` — hover wins over both the cruise and the float's forward, while the float's sink still applies (and FLARE, sink-only, composes untouched). No new knob: the existing `forwardEase 3.0` governs both directions — 8 ↔ 0 in 90% of ln(10)/3 ≈ 0.77 s, stop distance ≈ v/k ≈ 2.7 m. Heading keeps steering (line 298 is phase-wide) → turn-in-place to aim a landing (90° in ≈ 1.7 s at 0.9 rad/s); release S eases back to cruise along the new heading. HUD speed shows 0 naturally (`Math.round(s.forward)`), camera k clamps to 5. Write an authored comment block above the gate in the house style (BotW "pick your spot" beat: horizontal stillness only — the craft still sinks, hover composes with the float for a soft touchdown, no edge-detect/lock needed — held key read per frame, so mid-hover F/Shift state switches just leave the branch and the ease re-targets).
  - Reword the DEPLOY_GRACE comment (line 122) — `"land, not hover"` now collides with the real hover mechanic; keep the semantics (descending/level deploys land immediately), e.g. "land, don't linger".
  - `hud.tsx` `CONTROLS` (31–38): add `["S / ↓", "Brake to a hover while gliding"]` after the F row. README: add the matching controls-table row (after line 147) and fix line 41's "(constant forward momentum, …)" parenthetical — the glide no longer promises constant forward momentum.
- **Done-checks:** lint/typecheck/build green; `grep -n "input.backward" src/components/game/airborne.tsx` → one hit; `grep -n "land, not hover" src/components/game/airborne.tsx` → nothing; `grep -n "hover" src/components/game/hud.tsx` → the new row. Dev (manual): glide → hold S → craft stops horizontally (~0.8 s, ~2.7 m) with HUD 0 m/s, still descending; A/D rotates in place and release S departs on the new heading; S+F → freefall (S does nothing there), S+Shift → jumpsuit dive; hover near ground → float sink lands softly; Esc freezes it; HUD phase stays GLIDING throughout.
- **Edge cases:** redeploy while braking — the arm starts `s.forward` at live run speed and the held S re-brakes (no snap, no lock); hover at the world bounds is inert (no motion to clamp); the wing carve and body bank still ease into a held turn while stationary (cosmetics lean into the veer — reads as banking to aim; attitude domain owns those amplitudes); pause/resume re-reads the live key state — no stale gate.
- **Commit:** `feat(downfall): hold S to hover on the canopy`

## Edge cases & risks (consolidated)

- **Parallel-loop collision (both tasks):** `airborne.tsx` and `README.md` are shared files. Re-check `git log --oneline -3` + `git status --porcelain` and re-read them before each task; commit explicit pathspecs only; never stage the rev-2 loop's in-flight files; never touch the attitude domain (see Non-goals).
- **FLARE sizing is the one hard invariant:** lift 2 keeps the composed peak at −1.5 and the worst case ≈ −1.8/-2.0 — if the gate picks a different cruise sink, lift must be re-derived as `−1.5 − sink` (documented in the comment so future tunings keep it).
- **FLOAT ordering:** hover must override the float's forward while its sink still applies — gate placement after the float block is load-bearing.
- **README sequencing:** rev-2 Task 11's wholesale rewrite reads the live tree — the minimal edits here must land numbers-correct, not prose-polished.
- **Stale cites deliberately left:** `downfall-aerial/design.md:279`, `downfall-hud/design.md:88`, `downfall-worlds/mockup.html` (not this loop's files).

## Open questions — for the plan gate

1. **Hover control scheme** — recommend **hold-S** (`backward`, already in the keymap, unused in flight). Alternatives: release-all-keys-to-hover (breaks BotW's always-forward glide), a new key (keymap + copy churn).
2. **Cruise numbers** — recommend **8 / −3.5** (BotW ≈ 7–8 m/s / −3.5; ≈ 97 s and ≈ 780 m from spawn 342 — spans the 640 m world). Alternative: 9 / −4 (brisker, ≈ 86 s).
3. **Hover sink** — recommend **keep the phase sink −3.5** (float-composed near ground) — BotW's paraglider always sinks; hover is horizontal stillness. Alternative: a shallower hover-only sink (adds a third target, dilutes the float).
4. **Design doc §3.2 update in this loop** — recommend **yes** (single diffable source of truth; one sentence + three table cells + three mockup cites; attitude rows untouched).
5. **Gliding turnRate** — recommend **0.9 rad/s** (radius ≈ 8.9 m at 8 m/s; 1.1 would turn tighter than freefall at drift speed). Alternative: keep 1.1.

## Verification plan

No unit tests exist in this game (npm-based; the repo's Python `black`/`isort` and `ui/agentverse-app` pnpm areas do not apply).

- **Every task, before its commit:** `cd games/downfall && npm run lint && npm run typecheck && npm run build` — all three green.
- **Greps:** per-task, from `games/downfall` (paths in each done-check).
- **Dev-run behavioral checks (manual):** `npm run dev`, exercise the done-check behaviors — the catch flare, the floaty cruise readout, the S-hover stop/steer/release, near-ground soft landings, state-switch loops with strictly non-increasing altitude.
- **Parallel-loop hygiene:** before each commit, `git log --oneline -3` + `git status --porcelain`; stage only the task's pathspec; never stage `.opencode/plans/windcrag-rev2/**`, `.opencode/design/downfall-worlds/**`, `props.tsx`, `scene.tsx`, `pois.tsx`, `next-env.d.ts`, `package.json`.
