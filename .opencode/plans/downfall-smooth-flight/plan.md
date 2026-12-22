# Downfall — BotW-smooth glide & fall transitions

## Goal

Make the falling ↔ gliding ↔ jumpsuit loop feel like Breath of the Wild's
paraglider: every transition is one continuous velocity vector — a punchy
canopy catch with a small lift beat on open, a fast gravity-like tip-over on
close, horizontal momentum that carries instead of dumping, a canopy that
folds and unfurls instead of popping, a redeploy that inherits the jump's
momentum, and a glide that floats in to touchdown. No teleports, no snaps,
no frozen frames.

## Non-goals

- **Gliding cruise core stays 24 / −8** (README-published, the game's core
  feel). Rev 2's −6.5 is an open question with default *rejected*.
- **No camera/FOV work.** `camera-rig.tsx` reads the live eased
  `playerTracking.moveSpeed`; Task 3 removes the last snap source (the
  re-arm's 24-vs-run-8 forward snap), so the rig follows smooth values.
  Per-state offsets/FOV belong to the world slice (rev 2 §3.2).
- **No HUD/keymap/palette/world-art changes.** `hud.tsx` renders live store
  values — semantics unchanged; the rev-3 HUD doc (user WIP, `M`) is
  read-only; no new keymap entries; no new deps; no shadows/postprocessing.
- **No wingsuit changes.** Its entry inflate already animates (§4.5); its
  exit pop is motion-masked by the arm sweep and out of the reported loop.
- **No pose changes.** The gliding hang pose stays frozen; `reachLimb` k 8
  and the sway-wrapper no-remount guarantee must survive untouched.
- **No physics engine for flight** — authored math stays (README §"Why
  flight is authored math"). The landing hand-off stays analytic
  (`land(ground + 1)` → ecctrl mount); Task 5 softens the *approach*, the
  "flare kick" landing animation is rev-2 world-slice material.
- No ground-jump auto-fall, thermals/stamina, wind VFX, save/touch/gamepad.

## Context

Verified 2026-12-22 on `initial-game` (origin == HEAD). All paths under
`games/downfall/`. Read-only inputs: `.opencode/design/downfall-world/design.md`
rev 2 (user WIP — mine §3.1–3.2 *feel intent* only), `.opencode/design/downfall-aerial/design.md`
(§4.5 inflation precedent), `.opencode/plans/downfall-aerial-modes/plan.md`
(previous slice — its "canopy pop is sanctioned" edge note and its "frozen
1.6/s catch" note are **lifted by this task**; its state-machine semantics
and analytic-landing edge analysis stand).

- `src/components/game/airborne.tsx` — the slice lives here:
  - `FLIGHT` (21–60): falling `{forward 10, sink −22, forwardEase 1.2, sinkEase 1.5, turn 1.3, bank 0.18, pitch 0.28}`, gliding `{24, −8, 3.0, 1.6, 1.1, 0.30, 0.12}`, jumpsuit `{36, −13, 2.5, 2.0, 1.45, 0.72, 1.34}`. Eases (169–170) are first-order `min(1, k·dt)`: 90% settling takes `ln(10)/k` — **1.54 s at k 1.5, 1.44 s at k 1.6. That is the reported mush.**
  - State machine (135–159): **only the Shift branches `return`** (141–142 jumpsuit, 145–146 falling) — that is the one-frame hitch. The F branch does *not* return, but `tune` is read at line 130 from the pre-switch `phase`, so F toggles integrate one frame on the departed phase's targets. `s.fPressed` updates at 159 only on frames that reach the F branch — a Shift-switch frame swallows a coincident F edge to the next frame (shipped semantics; keep). The `menuOpen`/grounded guard (128) and the landing `return` (189) stay.
  - Re-arm `useLayoutEffect [phase]` (104–125): fires only on unarmed→aerial (spawn, F-redeploy); `s.velY = 0` (115) and `s.forward = FLIGHT[phase].forward` (116) are the redeploy velocity snap; F-press consume (122); mid-air switches never re-arm (correct, keep).
  - Render gates (229–247): grounded → null; wingsuit jumpsuit-only; canopy `{phase === "gliding" && <group ref={canopySway} position={[0, 1.35, 0.3]}>}` — **the pop on every F toggle** (and the sway spring's mount).
  - Sway spring useFrame (217–227): ungated on `menuOpen` (pause-settle rule), `k 42 / d 8`, writes `canopySway.rotation.z/x` — the deploy wrapper must not touch these.
- `src/components/game/character.tsx` (212–222): the F edge fires when **not standing** (`pressed && !glidePressed.current && !standing`, `standing = isOnGround && verticalSpeed ≤ 0.5`) → `deployGlide(handle.currPos.clone().add(new THREE.Vector3(0, 2, 0)), euler.y)` — **the +2 m teleport**. Its `useFrame` already has the delta param and the repo clamp (`(_, delta)` line 120, `Math.min(delta, 1/20)` line 123). The ecctrl handle exposes the live velocity directly — `currLinVel: THREE.Vector3` (the same getter `takeoff()` reads at line 68) and `verticalSpeed` (up-positive, linvel projected on up) — so Task 3 reads `currLinVel.y` instead of differencing positions. `playerTracking.moveSpeed = handle.moveSpeed` (198) is written every grounded frame *before* the F check (198 < 212) — the deploy frame mirrors the live run speed.
- `src/lib/store.ts` (25, 51–56): `deployGlide(pos, heading)` clones `pos` into `glideStart`; **exactly one call site** (grep-verified). Task 3 adds a `glideVelY` field.
- `src/components/game/canopy.tsx` (94–101): riser knots at canopy-local `(±0.15, −0.87, −0.14)` → body space `(±0.15, 0.48, 0.16)` under the (0, 1.35, 0.3) mount — "at the pilot's hands". Consequence: a **uniform scale on a deploy wrapper at the mount point** sweeps the knots from overhead down to the hands as `s: 0→1` — the suspension lines visibly tension as the wing opens. Zero geometry work.
- `src/components/game/wingsuit.tsx` (194–200): the inflation precedent — one eased scalar, `1 − exp(−10·dt)`, 95% at 0.30 s, `scale.setScalar`, pause-safe settle against a static target.
- `src/components/game/pilot.tsx` (111, 112–121, 249): pose reach k 8 = `1 − exp(−8·dt)`; gliding hang pose frozen; sway wrapper mounted for every aerial mode with one tree shape — **the no-remount guarantee, must survive**.
- `src/components/game/camera-rig.tsx` (8–31): `OFFSET (0, 4, −7)`, `k = 5 · clamp(moveSpeed/24, 1, 1.6)`, `lerp(…, 1 − exp(−k·delta))`, `lookAt(playerTracking.pos)` — reads the live mirrored speed; no task here (verified).
- `src/lib/terrain.ts` (25–40): `terrainHeight` is pure math (~8 trig + 2 exp) — a second per-frame call (Task 5) is free.
- `src/lib/player.ts` (6–13): `playerTracking {pos, moveSpeed}` — Task 3's re-arm reads `moveSpeed` as the live momentum.
- `src/components/game/hud.tsx`: untouched — live `altitude`/`speed`, integer-throttled upstream. The rev-3 HUD doc (read-only) line 87 describes freefall's typical readout as "10–24 m/s"; Task 2's falling forward 14 shifts the settled freefall readout to ~14 (open question 2).
- `README.md`: nothing this slice invalidates — "24 m/s forward momentum, damped descent toward an 8 m/s sink" (94), the jumpsuit "36 m/s" and freefall "−22 m/s sink" (97–98), "Position, heading, and speed carry through every switch" (99–100 — Task 3 makes the grounded→air hand-off *actually* true to that line), the authored-math section all stay true. Freefall's forward target is **not** README-published (the "10–24 m/s" wording lives in the read-only rev-3 HUD doc, line 87 — covered by open question 2). **No README task** (verified against every number the README publishes).
- `package.json` scripts: `dev`, `build`, `lint`, `typecheck` ✓. Repo has no pnpm/jest/black — npm per-app only. No Next APIs touched (pure client components); if any are, `node_modules/next/dist/docs/` is authoritative per `games/downfall/AGENTS.md`.

**Design shape (decided):** per-phase ease rates are already transition-aware in
effect — `k` only matters on *entry into* that phase — so the retune keeps the
`FLIGHT` table shape. The BotW "catch with a flare" is delivered as an
**authored half-sine bump on the sink target**, not a 2nd-order spring: the
repo's style is first-order exponentials plus authored curves (README's
"authored, not simulated"), a spring would add a velocity-state and per-phase
damping tuning with oscillation risk on the dive states, and the bump gives
exact control of the monotonic-altitude guarantee in 3 lines.

## Task breakdown

All commands run with cwd `games/downfall/`. One commit per task,
pathspec-limited (`git add <paths> && git commit -m "<msg>" -- <paths>`);
never stage `.opencode/**`, `games/downfall/visuals/**`,
`games/downfall/AGENTS.md`, `next-env.d.ts`, anything outside `games/downfall/`.

### Task 1 — Same-frame phase switches

`src/components/game/airborne.tsx` only. In the main `useFrame`, restructure
the machine (135–159) into a single-pass else-if chain on a local
`let active: AerialPhase = phase`:

1. canopyLock clear first (unchanged).
2. `if (shiftHeld && !s.canopyLock && active !== "jumpsuit") { store.setAirPhase("jumpsuit"); active = "jumpsuit"; }` — **no return**.
3. `else if (!shiftHeld && active === "jumpsuit") { store.setAirPhase("falling"); active = "falling"; }`.
4. `else { const pressed = !!input.glide; if (pressed && !s.fPressed) { …today's F logic verbatim — target test on `active`, `if (phase === "jumpsuit") s.canopyLock = true;` unchanged… } s.fPressed = pressed; }`.

Move `const tune = FLIGHT[active]` to **after** the machine (today it is read
before, line 130, so even the fall-through F path ran on the departed phase's
targets) and run the rest of the frame (steering, eases, integration, clamp,
landing check, mirror/HUD, attitude) with `active`'s tune. Semantics kept
exactly: at most one switch per frame; a Shift switch swallows a coincident F
edge to the next frame (`s.fPressed` untouched — shipped behavior); the
landing `return` stays. Comment the WHY: a phase switch must not cost a frame
of motion.

Classification: **backend** (frame-flow refactor; no tuning, no visuals).
Commit: `fix(downfall): integrate aerial phase switches in the same frame`
Done-check: machine — `npm run lint && npm run typecheck && npm run build` exit 0; `grep -qF 'FLIGHT[active]' src/components/game/airborne.tsx`; `grep -qF 'active = "jumpsuit"' src/components/game/airborne.tsx`; diff review: no `return` between the machine and the integration block except the landing one. Manual — above 100 m, spam F and Shift in every combination for ~10 s: the HUD altitude ticks down continuously with **no visible stutter/freeze beat at any toggle** (the hitch detector), every toggle lands the intended state (Shift→jumpsuit, release→falling, F toggles canopy, F-from-dive locks Shift out until release), and the craft never pops sideways.

### Task 2 — Punchy, momentum-keeping transition dynamics + the catch flare

`src/components/game/airborne.tsx` only. Two changes:

**A. Retune `FLIGHT`** (same shape, comment rewritten — rates are per-entry
transition rates; 90% settling = `ln(10)/k`; initial rate = `k × gap`):

| phase | forward | sink | forwardEase | sinkEase | rationale |
|---|---|---|---|---|---|
| falling | **14** | −22 | **0.8** | **3.0** | close: sink accelerates at 3×14 ≈ 42 m/s² (≈4.3 g tip-over, 90% at 0.77 s) — gravity-like, not mush; forward **decays as drag** — 24→14 covers 90% in 2.9 s, momentum kept for seconds (BotW keeps it, the old target 10 dumped it); 14 keeps freefall drift alive while staying rev-2's "light drift" class |
| gliding | 24 | −8 | 3.0 | **4.5** | the catch: decelerates at 4.5×14 ≈ 63 m/s² from the cruise gap (≈83 m/s² at the flare's peak gap 18.5 — real paraglider openings are 3–7 g; BotW's catch is a hard stop), 90% at 0.51 s (rev 2 §3.1 drafted k 5); forward surges 14→24 / bleeds 36→24 in ~0.8 s |
| jumpsuit | 36 | −13 | 2.5 | **2.5** | dive builds ~1 s (a carve, not a snap); dive entry flattens the fall −22→−13 quickly |

**B. The catch flare.** Module constant
`const FLARE = { lift: 6, time: 0.7 }` — the sink target rides a half-sine
bump for `time` seconds: the craft decelerates hard and **visits ≈ −4.5 m/s
at ~0.55 s (from a −22 freefall entry; ≈ −3.8 from a −13 dive) before
relaxing to the −8 cruise** (rev 2 §3.1's "satisfying upward/forward flare").
Sized by simulation against the k 4.5 ease — a smaller/shorter bump (the
drafted 4.5 / 0.35 s) is *invisible* from the freefall entry: the ease lags
the moving target and velY just settles to −8. Monotonicity margin,
simulated: the shallowest velY from *any* aerial entry stays ≤ −3.0 (worst
case is a rapid F double-tap re-entering at ≈ −4.5 mid-flare → dips only to
−3.1; the 0.7 s half-sine also survives the dt clamp — its peak at 0.35 s is
exactly the 7th 1/20 step). State ref gains `flareT: Infinity` (idle).
Trigger `s.flareT = 0` on canopy-open: the F-branch open path *and* the
re-arm effect when `phase === "gliding"` (spawn + redeploy are canopy-opens
too). Per frame: `if (s.flareT < FLARE.time) s.flareT += dt;` and the sink
ease target becomes
`tune.sink + (s.flareT < FLARE.time ? FLARE.lift * Math.sin(Math.PI * s.flareT / FLARE.time) : 0)`
— Task 5 scales this bump out inside the landing float (`× (1 − u)`) so the
float owns the shallow approach. Pause: `flareT` lives in the main frame, so
Esc holds it mid-flare (existing rule).

Classification: **UI-substantial** (contract: rev 2 §3.1–3.2 feel intent + the
task's BotW reference points; constants only — no designer run).
Commit: `feat(downfall): punchy momentum-keeping flight transitions`
Done-check: machine — build gates exit 0; `grep -qF 'FLARE' src/components/game/airborne.tsx`; `grep -qF 'forward: 14' src/components/game/airborne.tsx`. Manual — **the catch**: F-open from freefall decelerates hard within ~0.5 s (the HUD altitude rate flattens from ~22 m/s of sink to ≈ −4…−5 m/s just after the catch, then eases back toward the −8 cruise — the flare beat), HUD speed builds toward 24 within ~1 s; from a jumpsuit dive the same catch reads as an up-forward flare (the mush detector: nothing takes 1.4 s anymore); **the close**: F-close tips forward and the fall steepens toward −22 (90% in ~0.77 s) while HUD speed bleeds slowly (≈14–24 for seconds — no dump to 10); through the full F-close → Shift-dive → Shift-release → F-reopen loop the HUD altitude is **strictly non-increasing** (no snap, no teleport, no uptick).

### Task 3 — Momentum-preserving redeploy (kill the +2 m teleport and the velY snap)

`src/lib/store.ts`, `src/components/game/character.tsx`, `src/components/game/airborne.tsx`.

- **store.ts**: `deployGlide(pos, heading, velY)`; new field `glideVelY: number` (interface + initial `0` for the sky spawn + set in the action). One call site (verified, character.tsx:220).
- **character.tsx**: on the F edge read the live vertical velocity straight off the handle — `const vy = handle.currLinVel.y` (verified on `EcctrlHandle`; the same getter `takeoff()` already reads) — and call `deployGlide(handle.currPos, euler.y, vy)` — **delete the `.clone().add(new THREE.Vector3(0, 2, 0))`** (the store clones). No position-differencing: a `lastY` ref would skew under the clamped dt and need pause/resume caveats; the handle's velocity is exact (a mid-pause F reads the genuinely live velocity — correct, not an artifact).
- **airborne.tsx** re-arm effect: `s.velY = glideVelY` (replaces `= 0` — the jump's live vertical momentum feeds the catch); `s.forward = playerTracking.moveSpeed` (replaces the `FLIGHT[phase].forward` snap — the live run/jump speed carries; sky spawn builds 0→24 over ~1 s, the opening beat); set a deploy grace `s.graceT = DEPLOY_GRACE` (`const DEPLOY_GRACE = 0.3`, module scope; decrement in the main frame `if (s.graceT > 0) s.graceT -= dt;`). The landing check gains one guard: **skip while `s.graceT > 0 && s.velY > 0`** — a rising craft cannot be landing. Without it, F pressed while still *rising* below 2 m (a cut short hop — `cutVel` 2.5 puts cut-jump apexes under 1 m) snaps the mount to `ground + 1` mid-rise: a pop this slice exists to kill. Descending/level F at < 2 m still lands instantly (velY ≤ 0 → no skip — "land, not hover" holds); after 0.3 s the check is unconditional again, so the hop crests, descends into clearance, and lands normally. Comment the WHY: one continuous velocity vector across the grounded→air hand-off; the +2 offset existed only to dodge the instant landing check at deploy — the grace replaces it without the teleport.

Classification: **backend** (store/character plumbing; correctness fix).
Commit: `fix(downfall): carry jump momentum into the canopy redeploy`
Done-check: machine — build gates exit 0; `grep -qF 'glideVelY' src/lib/store.ts`; `! grep -qF '0, 2, 0' src/components/game/character.tsx`; `grep -qF 'playerTracking.moveSpeed' src/components/game/airborne.tsx`. Manual — sprint-jump + F: HUD altitude **continues the jump's arc with no +2 m pop** and the speed readout carries ~8 and builds to 24 (no reset); jump straight up + F: the craft finishes the rise, the wing catches, it settles into the glide (no freeze-then-drop snap); a tapped short hop (Space released early) + F while still rising: the craft **crests and only then lands — no mid-rise snap to the ground**; F within ~0.1–0.5 m of the ground while descending: **lands immediately, no hover**; glide → land → jump → F × 5 iterations feel continuous and the camera never jolts across the hand-off (the snap detector).

### Task 4 — Canopy deploy/collapse animation (kill the pop)

`src/components/game/airborne.tsx` only. The canopy stays mounted for every
aerial phase; the fold is a scalar, not a remount:

- Module constants: `const CANOPY_MOUNT = new THREE.Vector3(0, 1.35, 0.3)` (today's mount, lines 244), `const CANOPY_STOW = new THREE.Vector3(0, 0.45, -0.35)` (just off the backpack mesh at (0, 0.22, −0.165) — the wing "lives on the pack", rev-2's glider narrative), `CANOPY_OPEN_K = 10`, `CANOPY_CLOSE_K = 14` — module scope, no per-frame allocation.
- Render: replace the `{phase === "gliding" && …}` gate with an always-mounted (while airborne) pair, initial `visible={false}` (the frame takes over; no state, no re-render):
  `<group ref={canopyDeploy} visible={false}><group ref={canopySway}><Canopy /></group></group>` — the position moves to `canopyDeploy` via the frame (see below); the sway spring's rotation writes are untouched.
- State: `const deploy = useRef({ s: 0, open: false })`. Re-arm effect: `deploy.current = { s: 0, open: phase === "gliding" }` (fresh mount always opens from 0 — spawn and redeploy both play the unfurl). Main frame, after the machine: `deploy.current.open = active === "gliding"` (F-close *and* Shift-into-dive both fold it; F-open unfurls).
- The cosmetic sway `useFrame` (pause-safe settle, the wingsuit §4.5 pattern) drives it: `s += (target − s) × (1 − exp(−k·dt))` with `k = open ? CANOPY_OPEN_K : CANOPY_CLOSE_K` (95% at **0.30 s open** — the §4.5 precedent; **0.21 s close** — the ~0.2 s fold), then `canopyDeploy.scale.setScalar(s)`, `canopyDeploy.position.lerpVectors(CANOPY_STOW, CANOPY_MOUNT, s)` (open: the wing sweeps up-and-forward out of the pack while the riser knots glide from behind the back to the hands at near-constant height — knot body-space y = 0.45 + 0.03·s, x = ±0.15·s, z = −0.35 + 0.51·s — the lines stay attached to the pilot throughout and tension as the sail scales open overhead; close: reverse), and `canopyDeploy.visible = s > 0.01` (a plain Object3D property — zero draws folded, zero React re-renders; the constant `visible={false}` JSX prop is diffed by R3F and only applied on mount, so it never fights the frame's write).

Classification: **UI-substantial** (contract: `.opencode/design/downfall-aerial/design.md`
§4.5 inflation precedent — one eased scalar, k 10 — plus rev-2's
glider-on-the-pack; existing geometry only, no new palette/meshes — no
designer run).
Commit: `feat(downfall): fold and unfurl the canopy on toggle`
Done-check: machine — build gates exit 0; `grep -qF 'CANOPY_STOW' src/components/game/airborne.tsx`; `! grep -qF 'phase === "gliding" &&' src/components/game/airborne.tsx`. Manual — F-close: **the wing folds up and drifts to the pack, gone in ~0.2 s — no pop, no vanish-frame** (the pop detector); F-open: the wing unfurls from behind up overhead in ~0.3 s with the lines tensioning to the hands; rapid F double-tap: the wing flutters shut-reopen with no remount flash; sky spawn plays the open animation once; Esc mid-fold: the fold **settles out during the pause** (the wingsuit settle rule — a settle toward the frozen target) and the open state holds; resume shows the folded/open wing with no flash; once open the glide framing is unchanged and banking still shows the sway lag (the spring survived).

### Task 5 — Landing float (soft touchdown)

`src/components/game/airborne.tsx` only. Module constant
`const FLOAT = { altitude: 9, sink: -3.5, forward: 15 }` — in the last
stretch of a glide the targets ease shallower so the analytic hand-off
arrives at ≈ −5 m/s and ≈ 17 m/s instead of −8 / 24 (roughly half the
jolt on both axes); ground-effect skimming below 9 m is the relaxing bonus.
Glide-only — falling is the committed line.

In the frame, **before** the velocity eases, query
`const ground = terrainHeight(s.pos.x, s.pos.z)` (a second call — pure math,
free). If `active === "gliding"`: `const above = s.pos.y - ground;` and when
`above < FLOAT.altitude`, `const u = 1 - above / FLOAT.altitude` (0 at 9 m →
1 at touchdown — continuous in altitude, no step at the boundary); the base
sink target becomes `lerp(tune.sink, FLOAT.sink, u)` and the forward target
`lerp(tune.forward, FLOAT.forward, u)` (the live `forward` keeps easing at
`forwardEase`). The flare bump adds **after** the float lerp, **scaled by
`(1 − u)`** — inside the float the flare fades out so the float owns the
shallow approach (an unscaled bump would push the composed target to
+1.0 m/s and the sink to ≈ −1 m/s near touchdown — a hover-thin margin;
scaled, the composed target peaks at −3.5 and velY stays ≤ −3.5, monotonic
with margin). Simulated touchdown from a 40–60 m glide: ≈ −5 m/s sink and
≈ 17 m/s forward at the 2 m clearance. **Trap, baked
in:** the landing check keeps its own post-integration `terrainHeight` query
and 2 m clearance — never reuse the pre-move sample there (at −22 m/s it
would land up to 1.1 m late, clip the terrain, and snap).

Classification: **UI-trivial** (a small feel adjustment inside the existing
machinery; contract: rev 2 §0's "landing with a visual flare kick" + the
task's "soft touchdown" reference — no designer run).
Commit: `feat(downfall): float the glide in for a soft touchdown`
Done-check: machine — build gates exit 0; `grep -qF 'FLOAT' src/components/game/airborne.tsx`; `grep -c 'terrainHeight(' src/components/game/airborne.tsx` ≥ 2. Manual — glide into an open meadow from 40 m: below ~9 m **the HUD altitude ticks visibly slower** (sink shallowing toward ≈ −4) and the touchdown mounts the walker with no freeze-frame jolt (the snap detector); skim at 3–4 m and the float holds until the 2 m clearance lands you; F-close below 9 m still drops fast (the float is the glide's language); landings from freefall/jumpsuit are unchanged; F-open at ≤9 m (flare + float composed) still lands — never hovers.

## Edge cases already known

- **Same-frame F + Shift:** Shift wins the frame, the F edge fires next frame — the shipped swallow, now via the else-if structure instead of early returns (Task 1).
- **F at <2 m after the +2 removal (Task 3):** descending or level → instant landing — intended ("land, not hover"); still **rising** → the 0.3 s deploy grace skips the check while `velY > 0`, the hop crests and lands on the descent (no mid-rise mount pop; cut short hops have apexes under 1 m, so this is the common case, not a corner). F at jump apex: a hop-glide carrying the jump's rise (velY > 0 briefly — the jump's own arc, HUD may tick up within it: correct). Cliff caveat: inside the grace a rising craft can carry ≤ 0.3 s further toward a cliff face before the (unchanged) pop-up landing — accepted.
- **Pause:** the machine, flare timer, float, and deploy grace freeze (main frame early-returns); the deploy scalar keeps settling toward its frozen target (the wingsuit pause rule — a mid-fold Esc *completes* the fold during the pause, then holds; no flash on resume). Esc mid-flare holds mid-beat.
- **Landing mid-fold or mid-open:** the whole airborne group unmounts on `land()` — the fold never plays on touchdown (masked by the hand-off, same as today); the next redeploy opens from `s = 0`.
- **canopyLock + fold:** Shift re-press after F-from-dive folds the wing while the membranes inflate — reads as a gear swap; intended.
- **Landing-check sampling trap:** two `terrainHeight` queries — float samples pre-move, landing samples post-move (Task 5).
- **HUD amber vs the float (Task 5):** the HUD altitude is absolute y, the float measures agl — on high terrain (massif ≈ 26 m) the float engages at absolute ≈ 35 m, already inside the amber < 50 m "brace for landing" zone; the float *is* the brace — consistent, no HUD change.
- **Rapid F double-tap within the fold (~0.2 s):** the deploy scalar dips and returns (a wing flutter); the edge-detected machine stays correct. Double-tap **mid-flare** re-enters gliding at velY ≈ −4.5 — the second catch dips only to ≈ −3.1 m/s (simulated worst case): stays negative, altitude monotonic.
- **Stale one-frame render on switch frames** (Pilot mode/gates re-render next frame): unchanged from today; no snap — the pose reach eases.
- **`playerTracking.moveSpeed` at re-arm** is the last grounded write (run speed carried); at sky spawn it is 0 → the 1 s opening build. One stale frame after landing (the airborne last write) is corrected by character's first grounded frame — the previous slice's accepted note.
- **dt clamp 1/20 keeps everything stable:** `min(1, k·dt)` ≤ 0.225 at k 4.5; the sway spring (k 42) is untouched.
- **Perf:** all changes are scalar math on refs + module-scope constants — zero per-frame allocations, zero per-frame vertex writes, no new draw calls (folded canopy is `visible = false`), `dpr={[1,2]}` stays.

## Open questions for the user (defaults auto-applied — surfaced at the plan gate)

1. **Gliding cruise sink** — default: **keep −8** (frozen core; README-published; the flare already visits BotW's ≈ −3.5 mid-catch). Alternative: rev-2's −6.5 (floatier cruise — re-bases the core feel; rejected as default).
2. **Freefall forward target** — default: **14** (BotW keeps horizontal momentum on close; the old 10 dumped 24→10). Alternatives: keep 10 (rev-2 §3.2 verbatim, and the rev-3 HUD doc's descriptive "10–24" readout) or 16 (driftier). Recommend 14.
3. **Sky-spawn behavior** — default: **animated open + speed build** (spawn plays the 0.3 s unfurl and sweeps 0→24 over ~1 s — "the wing fills and the glide builds"). Alternative: spawn pre-formed (needs a special case to skip the anim — rejected: more code, and the build-up reads intentional).
4. **Canopy fold motion** — default: **fold + stow drift to the backpack** (2 eased scalars; the "lives on the pack" read). Alternative: pure scale at the overhead mount (simpler; loses the stow storytelling). Recommend the stow.
5. **Landing float** — default: **glide-only float below 9 m** (Task 5; severable last task). Alternatives: none (defer), or extend to freefall/jumpsuit (rejected — falling is the committed line).
6. **Flare size** — default: **+6 m/s over 0.7 s** (Task 2's simulated spec: velY visits ≈ −4.5 from a −22 freefall entry / ≈ −3.8 from a dive; worst case, a rapid F double-tap re-entering mid-flare at ≈ −4.5, dips only to ≈ −3.0 — stays negative, altitude strictly monotonic). Alternatives: no flare at all (the bare k 4.5 catch — loses rev-2's "satisfying upward/forward flare" beat), or +8/0.7 s (visits ≈ −3.4; the double-tap worst case thins to ≈ −1.5 — hover-adjacent; rejected).

## Verification plan

- Per task, cwd `games/downfall/`: `npm run lint && npm run typecheck && npm run build` — all exit 0. `typecheck` needs `next-env.d.ts` (generated by build/dev) — run `build` first on a fresh tree; **never stage it**.
- Runtime: `npm run dev`, then the task's manual checklist (each is a detector for the reported pop / mush / snap / hitch). Master regression pass after Task 5: spawn → cruise → F-close → Shift-dive → release → F-reopen → glide to a meadow landing → walk → sprint-jump + F → land → repeat, watching: strictly non-increasing altitude through every mid-air transition, the catch decelerates within ~0.5 s, the close tips over within ~0.8 s, the wing folds/unfurls with no pop, the redeploy continues the jump arc, the touchdown floats in, no frozen frames anywhere.
- Isolation per commit: `git status --porcelain -- <task paths>` shows only intended paths; `git diff -- games/downfall/package.json` stays empty.
- No pnpm/jest/black infrastructure in this repo — npm per-app only. No Next.js APIs touched (pure client components); if any are, `node_modules/next/dist/docs/` is authoritative per `games/downfall/AGENTS.md`.

## Risks

- **Feel tuning is empirical** — every constant is a module-scope value with a rationale comment; the manual feel checks gate each task, and retuning is a one-line change.
- **Task 1 must preserve precedence exactly** (F wins + `canopyLock`; Shift-through-redeploy engages at once; the edge swallow) — the else-if chain is specified verbatim; the F/Shift spam check is the regression net.
- **Task 3 changes a store signature** — two files, typechecked; the `<2 m F must land` (descending → instant) and rising-hop (deploy grace) paths are specified and manually checked.
- **Task 5's landing-check trap** — specified (post-move sample); the grep count ≥ 2 guards it.
- **The canopy stays mounted while falling/jumpsuit** — an extra hidden subtree; `visible = false` keeps draws at zero and no remount cost on reopen (strictly fewer mounts than today).
- **No migrations, no breaking changes, no new deps**; the only user-visible semantic shifts are the ones requested (transition feel, redeploy height, low-glide float).
- Git hazard: pathspec-limited commits only; never stage `.opencode/**` (this plan + the user's design docs are WIP), `visuals/**`, `games/downfall/AGENTS.md`, `next-env.d.ts`, anything outside `games/downfall/`.
