# Downfall — slope slide: steepness-triggered land flow (Journey sand-surf)

## Goal

Make steep terrain flow: crossing a steep-enough slope with downhill
momentum eases the grounded stride into a carving slide — no button, no
stance, the terrain is the invitation. Momentum survives every hand-off:
sliding off a lip feeds the existing grounded→air rules untouched, and a
glide touchdown onto a steep slope mounts straight into the slide with
the canopy's momentum — the glide doesn't end at touchdown, it gets
closer to the ground.

## Non-goals

- **No trigger button, stance, or toggle** — steepness + downhill
  momentum are the only trigger (the user rejected BotW-style
  shield-surf). No jump required to initiate; same WASD.
- **Zero camera / HUD / keymap edits** — verified none are needed
  (Context). No camera shake, no scrape VFX, no HUD hints (chill lofi;
  the world is the UI). No new keymap entries.
- **No 5th store phase** — the slide is an authored sub-state inside
  `grounded` (Context: the ripple a 5th phase would cause).
- **Never edit or stage `src/lib/tunnels.ts`** (untracked user WIP) or
  **`src/lib/worlds.ts`** (modified user WIP — the chasm/portal-well
  redesign). Per-world slide constants live in a NEW module reading
  world identity read-only.
- No new deps, no test infra, no Next.js APIs (pure client R3F; if one
  is ever touched, `node_modules/next/dist/docs/` per
  `games/downfall/AGENTS.md`).
- Do not tune slide constants against the portal-area chasm specifics —
  tune against Windcrag's general authored slopes (the user is
  mid-flight reshaping that area).

## Context (all verified against the working tree)

**The grounded phase and the authored-force precedent.**
`src/components/game/character.tsx` runs Ecctrl (npm `ecctrl` 2.0.2) on
Rapier with an authored `JUMP` state machine on top:
`takeoff()` (98–105) does `handle.body.setLinvel({x: v.x, y: vel, z: v.z})`
— authored writes to the physics body compose with ecctrl's forces
(the shipped precedent). Standing := `isOnGround && (verticalSpeed <=
STAND_VEL 0.5 || !jumpActive)` (184–186) — **a slope-following descent
is negative verticalSpeed, so it counts as standing** (the STAND_VEL
comment at 41–44 says exactly this). Input reaches ecctrl only via
`handle.setMovement(m)` (236–247); the `Ecctrl` props (358–381):
maxWalkVel 4.5, maxRunVel 8, jumpVel 7, jumpDuration 0.2,
airDragFactor 0.35, `enable={!menuOpen}`. `menuOpen` early-returns the
whole frame (162–170) — the pause-freeze pattern. The mirror block
(249–256) writes `playerTracking` every frame; HUD is integer-throttled
(258–265) and reads `handle.moveSpeed` directly. Between the throttle
and the air rules sits the grounded **portal-well gate** (267–285):
inside the RING aperture below `RING.y + 2.4` it calls `enterAir` +
`beginWorldJump` and returns — a slide can cross it mid-flow (task 3
resets the slide state on every mount). Grounded→air rules (287–332):
`above > 3.5 && keys.run` →
jumpsuit; `above > 6 && verticalSpeed < -6` → falling; F edge →
`deployGlide` (342–352). All three hand-offs pass
`handoffHeading(handle)` (76–93) — the live velocity's heading
(`atan2(v.x, v.z)`, body-yaw fallback under 1 m/s) — so slide-lip
exits already deploy along the momentum heading; task 3 keeps the
manual check, no code needed. The phase-change `useLayoutEffect
[phase, getKeys]` (149–160) resets the jump budget on every grounded
mount — the one-shot per-mount precedent Task 2 reuses (the fresh body
also mounts facing the flight's line: `rotation={[0, landingHeading,
0]}`, 358–370).

**The ecctrl handle surface — the load-bearing discovery.**
`node_modules/ecctrl/dist/character/Ecctrl.d.ts:15-57` exposes
`body`, `currPos`, `currQuat`, `currLinVel`, `moveSpeed`,
`verticalSpeed`, `isOnGround`, `jumpActive`, `setMovement` — plus
**`standNormal: THREE.Vector3`** (the live physics contact normal of
whatever the capsule rests on) and **`actualSlopeAngle`** (that normal's
angle from up, radians), `standFriction`, `slideFriction`.
`MovementInput` bits (`types.d.ts:8-19`): forward/backward/leftward/
rightward/joystick/run/jump.

**Slope sampling needs NO finite differences.** The plan brief feared
`surfaceHeight`'s max-composition kinks; the physics normal dissolves
the problem: `handle.standNormal` is the true contact normal of the
TrimeshCollider facet under the capsule (`components/game/chunks.tsx:252-257`
builds one fixed `TrimeshCollider` per tier-0 chunk, 64 segments = 2.5 m
chords over 160 m — `lib/chunks.ts:43-49`). Downhill unit vector =
`normalize(n.x, 0, n.z)`; steepness = `handle.actualSlopeAngle`
(`src-Cz0JLHDZ.js:706-715`: `normal.angleTo(up)`, recomputed every
`floatCharacter`). Sky-island decks and POI tops are `CuboidCollider`s
(`sky-islands.tsx:862-874`, `pois.tsx:2211`) → normal (0,1,0) → flat, no
slide, no flicker at deck edges — geometry-honest for free. No `friction`
prop exists on any collider (grep-verified) → Rapier default 0.5 →
`slideFrictionCoef = clamp((0.5 + slideGripFactor 0.5)·0.5, 0, 1) = 0.5`
(`src-Cz0JLHDZ.js:946`). `standNormal`/`actualSlopeAngle` are only
meaningful while `isOnGround` (the ray hit) — the slide gates on
`standing`, so stale values never matter (on no-hit ecctrl zeroes
`actualSlopeAngle`, `src js:648-654`).

**ecctrl's force order** (`src-Cz0JLHDZ.js:899-1007`): `enable` gates
the whole loop (line 901 — the pause precedent); `applyFriction` (the
decel drag toward zero, `relativeVelOnPlane.negate()·m·0.5·0.2` →
k ≈ 6/s at 60 Hz) runs **only when `!hasMoveInput`** (978);
`moveCharacter` (492–516, impulse `m·Δv·0.2·0.5` toward 4.5/8 along
input) runs only with input (992–996); `if (jump && isOnGround)
applyJumpImpulse` (986) — and `applyJumpImpulse` (776–779) sets linvel
to `planeVel + up·jumpVel`, **preserving horizontal momentum** (the
slide-hop composes for free). `turnCharacter`/autoBalance yaws the body
toward the input dir, or toward `lastInputDir` when input is absent
(990–1001) — and `lastInputDir` is copied from the live input every
input frame (997), so zeroing the bits mid-slide leaves the yaw target
continuous. React mounts child-first, so per frame: ecctrl's useFrame →
Character's useFrame → r3f-rapier's step (`<Physics>` is the pair's
ancestor — scene.tsx:235-246 — so its step subscribes last) — the
authored assert is the
last velocity write before each physics step. `takeoff()`/cut already
rely on this order.

**The slide mechanism (decided).** An authored sub-state in
`character.tsx` (a ref like `jump`), asserted per frame the JUMP way:
read the **live** body velocity `handle.body.linvel()` (post-impulse —
NOT the stale `handle.currLinVel`, which ecctrl captures at its own
frame start; writing the stale value would cancel the float spring's,
gravity's and every jump write's vertical work), blend its horizontal
components toward the slide velocity with the eased blend
(`v + (slideV − v)·blend`), write back **preserving the live y**:
`body.setLinvel({x: bx, y: lv.y, z: bz}, true)`. The blend itself eases
`1 − exp(−k·dt)` (pilot.tsx:719's `a.air` pattern) — at blend → 0 the
assert converges to the live walk velocity, at blend → 1 to the slide:
**the ease-in/out is the lerp; nothing ever snaps**, and jump frames
need no special casing (takeoff's y = 7 is the live y the assert
preserves). While `blend > 0.5`, zero the move bits in the existing
`setMovement` bridge (keep `m.jump = s.pulse`) — below 0.5 the walk
contribution survives the lerp; above it ecctrl's camera-relative walk
impulses would fight the carve, and `turnCharacter`'s target stays
continuous through the swap (`lastInputDir === inputDir` at the
crossover). The pilot's facing never touches the physics yaw: an eased
**yaw offset on the `visual` group** (character.tsx:387 — the camera
reads `pos` only) carries the carve; no `setRotation`, no
autoBalance fight.

**The landing carry does not exist today — the loop's missing half.**
`store.land(pos, heading)` (`lib/store.ts:97-104`) sets `landingPoint`,
`landingHeading` and `speed: 0` — but no velocity; `Character` mounts
a fresh `<Ecctrl position={[landingPoint…]}
rotation={[0, landingHeading, 0]}>` (character.tsx:358–370) at **zero
linvel**. The glide's momentum dies at touchdown. Meanwhile the FLIGHT
table reads: gliding cruise **16 m/s forward / −5.5 m/s sink**
(airborne.tsx:68-76), and the landing float (`FLOAT` :132 — altitude
11, sink −2.6, forward 6.5) delivers gliding touchdowns at ≈ **6.5 m/s
horizontal**; the jumpsuit cruise is 52 m/s (:77-85) — the clamp is
what bounds it. Airborne's landing call site is airborne.tsx:464-468
(`store.land(new THREE.Vector3(s.pos.x, ground + 1, s.pos.z),
s.heading)` at 464-467); heading/speed live in `s.heading`/`s.forward`
(integration at 377–378: `x += sin(heading)·forward`, `z +=
cos(heading)·forward`). Design: `land(pos, heading, vel?)` stores a
`landingVel: THREE.Vector3` (horizontal, cloned); character's
`useLayoutEffect [phase, getKeys]` (the jump-reset effect) applies it
one-shot — `handle.body.setLinvel({x: clamped, y: 0, z: clamped}, true)`
— clamped to the active world's slide top speed. Every grounded mount
comes from a `land()` call (the initial phase is `"falling"`,
store.ts:85, and `phase: "grounded"` is written nowhere else), so the
field is always fresh; no staleness path. Flat-landing carry runs out
naturally: with no input, ecctrl's `applyFriction` bleeds at k ≈ 6/s →
a 1–2 m run-out from 6.5 m/s, then the walk takes over; with input,
`moveCharacter` eases the carry toward the run cruise over ~0.5 s.
Tunneling: clamped to 13 m/s the mount steps ≤ 0.22 m per
1/60 step (0.65 m at the 1/20 dt clamp) — under the 0.3 capsule radius
and the 2.5 m chord size.

**Auto-fall cannot misfire while sliding.** The gates live inside
`if (!standing)` and key on `above = currPos.y − surfaceHeight`; the
float spring (`springK 80 / dampingC 6 / floatHeight 0.2 / rayRadius
0.15 / rayHitForgiveness 0.28` — ecctrl defaults, `src js:44`, shapeCast
ground detection) holds the capsule ≈ 0.35–0.65 m over the contact, so
`above` never approaches 3.5/6 while the ray holds — even though a
fast 30° descent at 13 m/s produces `verticalSpeed ≈ −6.5` (standing
still holds: up-positive axis, descent is ≤ STAND_VEL). Momentary
contact loss (chord bumps) keeps `above` under ~1.3 m within
coyote-scale windows. A genuine lip launch crosses the thresholds as
designed (Shift → jumpsuit at 3.5 m; auto-fall after `above > 6` —
~0.9 s at slide sink). Slopes steeper than ecctrl's `slopeMaxAngle`
(π/2.5 = 72°, `src js:44`) are non-walkable by its own ray → `standing`
false → the slide blends out (cliff faces are the jumpsuit's domain).

**Camera / HUD / keymap verified no-ops.** Camera follow smoothing
`k = 5·clamp(moveSpeed/24, 1, 1.6)` (camera-rig.tsx:30-31, 150-152) —
at 13 m/s k stays exactly 5, identical to walking; the grounded FOV
home is 55° (camera.ts:63). HUD `PHASE_LABEL.grounded = "Grounded"`
(hud.tsx:24-29) stays true during a slide — the slide IS grounded
movement; the speed readout already shows the live value (it reads
`handle.moveSpeed` directly, character.tsx:260 — ecctrl's in-plane
velocity length, dist js:195-197). Keymap (keymap.ts:3-12) needs
nothing: WASD steers the carve, Space/F/Shift keep their shipped
meanings.

**Why not a 5th store phase.** `GamePhase` (store.ts:7) drives
`PHASE_LABEL` (hud.tsx:24), `CameraPhase`/`PHASE_HOME` (camera.ts:21,
59), `Pilot({mode: GamePhase})` (pilot.tsx:658) and
`FLIGHT: Record<AerialPhase,…>` (airborne.tsx:47) — a `"sliding"` phase
ripples into all of them plus the HUD label anti-goal. The sub-state is
ref-based in character.tsx; the pose rides two new `playerTracking`
channels (`lib/player.ts:6-24` — the per-frame module-object pattern,
no React re-renders).

**The pilot pose architecture.** pilot.tsx's grounded branch reads
`playerTracking` (693–694), eases the air blend `a.air` with
`1 − exp(−10·dt)` (719), and blends every joint through
`mixPose(stride, fall, rise, ab, rb)` (65–73) — a third pose mix keyed
on a `slide` channel slots straight in. The cadence guard
(`legAmp > 0.04`, 711) fades the stride out as the slide pose fades in.

**Per-world keying.** `getActiveIndex()` (worlds.ts:445-447) +
`resolveWorld(index).name` (424-437) — names are stable across seed
re-rolls ("Windcrag" every cycle) so a name-keyed table needs no cycle
handling; `lib/terrain.ts:687` is the precedent for live
`getActiveIndex()` gating (world-0 landmarks). slide.ts imports both
read-only (worlds.ts is deliberately dependency-free). A world swap CAN
begin grounded — the character-side portal-well gate
(character.tsx:277–284) calls `beginWorldJump` mid-slide — but the swap
lands in a fresh mount where the slide ref resets with the jump budget
(task 3); the tuning read is live per frame anyway.

**README.** The glide's published numbers are 8 m/s / −3.5 sink
(README.md:122-123 — they lag the retuned FLIGHT table; fixing them is
out of scope here); the third-person character bullet (161–165) is
where the slide's one line lands (open question 5).

## Task breakdown

All commands run with cwd `games/downfall/`. One commit per task,
pathspec-limited (`git add <paths> && git commit -m "<msg>" -- <paths>`);
never stage `src/lib/tunnels.ts`, `src/lib/worlds.ts`, `.opencode/**`,
`next-env.d.ts`, or anything outside `games/downfall/`.

Before task 1, the orchestrator confirms with `git status --porcelain`
that the tree matches the stated user-modified set
(`src/lib/worlds.ts` modified, `src/lib/tunnels.ts` untracked, plus
untracked plan files) — any other modified file joins the do-not-stage
set for this loop — and that `npm run lint && npm run typecheck` pass
on the untouched tree (stated verified). **Hard rule:** the portal WIP
is woven wide — scene.tsx renders `<Tunnels />`, and `player.ts`,
`camera.ts` and `airborne.tsx` import from `@/lib/tunnels` — so if ANY
file a task must edit (`store.ts`, `airborne.tsx`, `character.tsx`,
`player.ts`, `pilot.tsx`) is in the dirty set, STOP and ask the user
before that task: a pathspec commit would publish the user's
uncommitted portal work inside an otherwise-clean change. Tasks whose
paths are clean (1 and 4) may proceed.

### Task 1 — the per-world slide tuning table

- Classification: `backend`
- What: new `games/downfall/src/lib/slide.ts` — a pure module (no
  three.js): `interface SlideTuning` and a `Record<string, SlideTuning>`
  keyed by world **name**, with a Windcrag row (tuned) plus explicit
  rows for Canopyreach / Sunspire / Frostfjord / Starfall at
  Windcrag-default values (comment: placeholders, tune against each
  world's authored slopes when they land — Frostfjord snow / Sunspire
  sand are the natural low-friction surfaces) and a `DEFAULT` fallback.
  `activeSlideTuning(): SlideTuning` resolves
  `resolveWorld(getActiveIndex()).name` live per call. Windcrag values:
  `enterAngle 0.30` (≈17° — above meadow rolling ≤ ~8°, below
  foothill flanks ~20–25°), `exitAngle 0.21` (≈12° — the 5° hysteresis
  band absorbs 2.5 m chord-crest facet flips), `minSpeed 1.5` (the
  momentum gate — a walk downhill flows, standing still does not),
  `exitSpeed 2.5` (momentum faded), `topSpeed 13`, `fullAngle 0.61`
  (≈35° reaches top), `carveRate 1.0`, `alignRate 1.6` (fall-line
  pull), `accelK 2.5` (90% of top in ~0.9 s), `blendIn 4` / `blendOut 5`
  (90% in 0.58 s / 0.46 s — the invisible ease), `checkFactor 0.35`
  (the S-key mild check). Rationale comments on every constant.
- Files: `games/downfall/src/lib/slide.ts` (new; only file in the
  commit).
- Commit: `feat(downfall): add the per-world slope slide tuning table`
- Done-check (all must hold):
  - `npm run lint && npm run typecheck` exit 0.
  - A temp tsx script (written to the OS temp dir — NOT the repo; run
    with `npx --yes tsx <script>` from `games/downfall/` so tsconfig
    paths resolve; deleted after) imports `activeSlideTuning` and
    `setActiveIndex` (from `@/lib/worlds`) and asserts: at the default
    index 0 the returned row is the Windcrag row (`topSpeed === 13`,
    `enterAngle === 0.30`); `setActiveIndex(3)` (Frostfjord) and
    `setActiveIndex(2)` (Sunspire) return their own distinct rows;
    `setActiveIndex(0)` restores the Windcrag row (the gate re-arms
    across cycles — names repeat, rows are name-keyed).
  - `grep -qF 'activeSlideTuning' src/lib/slide.ts`;
    `grep -qF 'Frostfjord' src/lib/slide.ts`;
    `grep -q 'resolveWorld' src/lib/slide.ts`.
  - `git status --porcelain` shows only the new file added.

### Task 2 — carry glide momentum into the grounded mount

- Classification: `backend` (store/character plumbing; correctness fix)
- What:
  - `src/lib/store.ts`: `land: (pos: THREE.Vector3, heading: number,
    vel?: THREE.Vector3) => void` — keep the shipped `(pos, heading)`
    (store.ts:97-104); add the optional third param and a new field
    `landingVel: THREE.Vector3` (initial `(0,0,0)`); the action clones
    `vel` (horizontal, y ignored) or writes zero. The `speed: 0` HUD
    reset stays (the next grounded frame mirrors the real speed).
  - `src/components/game/airborne.tsx`: the landing call (464–467)
    gains the flight's horizontal momentum in its own integration
    frame: `store.land(new THREE.Vector3(s.pos.x, ground + 1, s.pos.z),
    s.heading, new THREE.Vector3(Math.sin(s.heading) * s.forward, 0,
    Math.cos(s.heading) * s.forward))` — one Vector3 per landing, rare.
  - `src/components/game/character.tsx`: in the existing
    `useLayoutEffect [phase, getKeys]` (149–160), on phase → grounded:
    read `useGameStore.getState().landingVel`, clamp its horizontal
    length to `activeSlideTuning().topSpeed` (slide.ts, task 1), and
    if the clamp-scaled vector is non-zero apply it one-shot:
    `handle.body.setLinvel({x, y: 0, z}, true)` (guard `const body =
    handle.body; if (!body) return;` — the fresh mount's live linvel is
    zero, so y 0 preserves it; the body already faces the flight's
    line via the mount rotation, 370). No flag needed — the effect
    runs once per mount and every mount's `landingVel` was just
    written by `land()`.
- Files: `games/downfall/src/lib/store.ts`,
  `games/downfall/src/components/game/airborne.tsx`,
  `games/downfall/src/components/game/character.tsx`.
- Commit: `fix(downfall): carry glide momentum into the grounded mount`
- Done-check (all must hold):
  - `npm run lint && npm run typecheck` exit 0.
  - `grep -qF 'landingVel' src/lib/store.ts`;
    `grep -qF 'landingVel' src/components/game/character.tsx`;
    `grep -qF 'Math.sin(s.heading) * s.forward' src/components/game/airborne.tsx`.
  - Manual — glide into an open meadow: the touchdown **keeps ≈6–7 m/s
    that runs out over ~1–2 m into the walk** (no full stop at mount, no
    lurch); jumpsuit landing on flat: a clamped burst ≤ 13 that bleeds
    within ~2 m; **the opening freefall landing** (the run's first
    touchdown): a short slide-out, not a dead stop and not a rocket
    lurch; flat walk/jump feel unchanged (the carry applies only on
    aerial landings); the land → jump → F → land loop feels continuous
    through every touchdown.

### Task 3 — the steepness-triggered slide sub-state

- Classification: `UI-substantial` (game-feel contract: the six settled
  design rules — no button, ease never snap, momentum not direction,
  loop integration, per-world tuning, anti-goals; authored math +
  constants, no designer run)
- What:
  - `src/lib/player.ts`: two channels on `playerTracking` —
    `slide: number` (the 0..1 blend, drives the pilot pose) and
    `slideLean: number` (−1..1 carve bank) — same doc-comment pattern
    as the existing fields.
  - `src/components/game/character.tsx`:
    - A `slide` ref (`{ blend: 0, heading: 0, speed: 0, lean: 0 }`) +
      module-scope scratch `Vector3`s (no per-frame allocation beyond
      Rapier's `linvel()` return — one small object per sliding frame,
      accepted and commented).
    - **Mount reset**: in the same `useLayoutEffect [phase, getKeys]`
      (149–160) that resets the jump budget, reset the slide ref
      (`blend 0, heading 0, speed 0, lean 0`) and zero
      `playerTracking.slide`/`slideLean` — a portal-well dive taken
      mid-slide (the grounded gate at 267–285) otherwise mounts the
      next world asserting a stale heading/speed: the exact lurch
      the blend detector forbids.
    - **Frame order**: the slide block sits after the HUD throttle
      (258–265) and before the grounded portal-well gate (267–285).
      Per frame:
      `const tune = activeSlideTuning();` then, while the block is
      live: steepness `handle.actualSlopeAngle`; downhill
      `DOWNHILL.set(n.x, 0, n.z).normalize()` from
      `handle.standNormal` (guarded by `standing`); **live** velocity
      `const lv = handle.body.linvel();` (post-impulse — the y is
      load-bearing; a code comment must say: never substitute
      `handle.currLinVel` here).
    - **Entry/exit state machine (hysteresis + momentum)**: target
      blend 1 when `standing && steep > tune.enterAngle &&
      horizSpeed(lv) > tune.minSpeed && (lv.x·d.x + lv.z·d.z) > 0`
      (downhill momentum — standing still on a steep slope never
      triggers; walking backward uphill onto steep never slides you
      backward); target 0 when `!standing || steep < tune.exitAngle ||
      horizSpeed < tune.exitSpeed || handle.currPos.y < SEA_LEVEL +
      0.5` (SEA_LEVEL from `@/lib/terrain`, value 2.4 — the slide eases
      into the existing waist-deep wading).
    - `blend += (target − blend)·(1 − exp(−(target ? blendIn :
      blendOut)·dt))`.
    - While `blend > 0`: fall line `atan2(d.x, d.z)`; heading chase
      (the glide's `turn` convention, airborne.tsx:320):
      `heading += wrap(fall − heading)·min(1, alignRate·dt) + turn·
      carveRate·dt` — the align spring is the banked pull downhill;
      carving past 90° of the fall line scales the speed target by
      `dot(headingDir, downhill)` (min 0.15) so an uphill carve bleeds
      momentum into the `exitSpeed` blend-out — momentum, not
      direction. `speed` eases toward `topSpeed·steepFactor·
      uphillFactor` (`steepFactor = smoothstep(steep, enterAngle,
      fullAngle)`), further scaled by `1 − checkFactor·(keys.backward
      ? 1 : 0)` (the mild S check). `lean` eases toward `turn`.
    - **Assert**: `slideV = (sin(heading)·speed, cos(heading)·speed)`;
      `bx = lv.x + (slideVx − lv.x)·blend` (per-axis); `handle.body.
      setLinvel({x: bx, y: lv.y, z: bz}, true)` — the live y carries
      the float spring, gravity, and every JUMP write (takeoff, cut,
      ecctrl's pulse-frame `applyJumpImpulse` — all preserve horizontal
      and own the vertical; no jump-frame special casing).
    - **Channels**: `playerTracking.slide = blend`;
      `playerTracking.slideLean = lean`; while `blend > 0.01` also
      override `playerTracking.moveSpeed = Math.hypot(bx, bz)` (the
      mirror's `handle.moveSpeed` is one frame stale; the HUD reads
      `handle.moveSpeed` directly so the override serves the camera
      and the pilot — and the airborne re-arm seeds `s.forward` from
      `playerTracking.moveSpeed` (airborne.tsx:226), so lip hand-offs
      start the flight at the true slide speed).
    - **Bits-zeroing**: in the existing bridge (236–247), zero
      `m.forward/backward/leftward/rightward/run` while
      `slide.current.blend > 0.5` (last frame's blend — one frame of
      lag, invisible); `m.jump = s.pulse` always.
    - **Facing**: while `blend > 0.01`, ease the `visual` group's yaw
      offset (character.tsx:387) toward `heading − bodyYaw` (k 8) —
      the pilot carves; never `setRotation` on the body.
    - **Exit heading — verify only, already shipped**: the three
      hand-offs (`enterAir` ×2, `deployGlide`) already pass
      `handoffHeading(handle)` (76–93), the live velocity's heading —
      slide-lip exits deploy along the momentum with no edit here.
      The manual lip checks (below) are the regression net; if they
      fail, the fix belongs in `handoffHeading`, not the slide block.
    - Comment touch in the grounded→air block (~287–305): note the
      slide's slope-following descent keeps `standing` true and
      `above` ≈ float height, so the gates can't misfire mid-slope.
- Files: `games/downfall/src/components/game/character.tsx`,
  `games/downfall/src/lib/player.ts`.
- Commit: `feat(downfall): steepness-triggered slope slide`
- Done-check (all must hold):
  - `npm run lint && npm run typecheck` exit 0.
  - `grep -qF 'activeSlideTuning' src/components/game/character.tsx`;
    `grep -qF 'standNormal' src/components/game/character.tsx`;
    `grep -qF 'playerTracking.slide' src/components/game/character.tsx`;
    `grep -qF 'slide' src/lib/player.ts`;
    `grep -qF 'SEA_LEVEL' src/components/game/character.tsx`;
    `! grep -qF 'setRotation' src/components/game/character.tsx`.
  - Manual — walk downhill off the east bench onto the canyon flank:
    crossing onto the steep slope the stride **melts into the slide
    with no visible start moment** (the blend detector — if you can see
    the moment it starts, it's wrong); HUD speed climbs past run 8
    toward ~13; carve A/D is a gentle banked veer that never reverses
    and never hard-stops; the camera is indistinguishable from walking
    (no FOV or follow change). Slide onto the meadow: eases out into
    the walk over ~0.5 s. **Slide-hop**: Space mid-slide jumps with
    the slide's momentum, no hitch, no y clobber; double jump and the
    short-press cut work; a buffered press replays on touchdown.
    **Lip**: slide off an edge → Shift exit dives (jumpsuit), no-Shift
    commits the fall after ~0.9 s; F at the lip opens the canopy
    heading down the fall line. **Glide loop**: land a glide onto a
    steep slope and the canopy's momentum continues straight into the
    slide. Stand still on a steep slope: no slide. Slide into the sea:
    eases into wading at the waterline. Esc mid-slide: blends freeze;
    resume continues with no snap. HUD label stays "Grounded" the
    whole time. **Portal well**: slide across the bottom chasm well
    aperture — clean dive, clean respawn mount (no stale-heading
    lurch on the next world).

### Task 4 — the pilot surf pose (+ README line)

- Classification: `UI-substantial` (contract: the settled design rules
  — crouch, lean, arms for balance, toon-readable from behind; no
  VFX, no shake; existing pose architecture only)
- What:
  - `src/components/game/pilot.tsx`, grounded branch: add `slide: 0`
    to the anim ref (684) and ease it toward `playerTracking.slide`
    with `1 − exp(−10·dt)` (the `a.air` pattern at 719) — pause-safe
    (the channel freezes, the pose settles against it, the wingsuit
    rule). Fade the stride: scale `legAmp/kneeAmp/armAmp/stanceFlex`
    by `(1 − a.slide)` (the cadence guard at 711 stops the walk cycle
    as it fades). Author a module-scope `SURF` pose (constants with
    rationale comments): pelvis crouch ~0.12 m via
    `rootBob.position.y`, forward lean `rootBob.rotation.x ≈ 0.22`,
    arms spread for balance (`armL/armR` z-spread, slightly raised),
    knees bent, feet level — readable from behind at chase-cam
    distance. Mix per joint around the existing grounded values:
    `const v = mixPose(stride, fall, rise, ab, rb);
    joint.rotation.x = v + (SURF.x − v)·a.slide` — the airborne mix
    stays intact, so a slide-hop reads the fall/rise poses and the
    slide re-blends on touchdown. Bank into the carve:
    `rootBob.rotation.z = playerTracking.slideLean·0.16·a.slide`
    (the glide's bank convention — lean into the turn, never a roll).
  - `games/downfall/README.md`: one line appended to the
    third-person character bullet (161–165), e.g. "steepness-triggered
    slope slide — cross a steep slope with downhill momentum and the
    stride melts into a carving crouch; no button, the terrain is the
    invitation" (implementer wordsmiths, one line, no numbers the
    constants would invalidate later).
- Files: `games/downfall/src/components/game/pilot.tsx`,
  `games/downfall/README.md`.
- Commit: `feat(downfall): pilot surf pose`
- Done-check (all must hold):
  - `npm run lint && npm run typecheck && npm run build` exit 0.
  - `grep -qF 'playerTracking.slide' src/components/game/pilot.tsx`;
    `grep -n 'slide' README.md` returns ≥ 1 line.
  - Manual — from the default chase view (behind the pilot): sliding
    reads as a **crouched, forward-leaning carve with arms out for
    balance**, banking into the A/D veer; the pose eases in/out with
    no visible start or end moment (the same blend detector as task
    3); idle, walk, run, jump and the aerial poses are unchanged when
    not sliding; Esc mid-slide holds the pose, resume shows no flash;
    the slide-hop reads the jump pose and re-blends into the surf on
    touchdown.

## Edge cases already known

- **Auto-fall misfire while sliding**: impossible while the ground ray
  holds — `standing` is true on descents (up-positive axis) and
  `above` stays ≈ 0.35–0.65 m (float height) against the 3.5 / 6 m
  gates; momentary chord-bump contact loss keeps `above` < ~1.3 m.
  Genuine lip launches cross the gates as designed (baked into task
  3's comment touch).
- **Slide-hop / buffered jumps / double jump**: the JUMP machine is
  untouched; `takeoff` and ecctrl's `applyJumpImpulse` both preserve
  horizontal momentum, and the assert preserves the live y — no
  special-cased frames (task 3's live-`linvel()` read is what makes
  this safe).
- **F from a slide lip**: the shipped deployGlide path;
  `handoffHeading` (76–93) already opens the canopy along the live
  momentum heading — verify only in task 3 (the lip manual checks).
- **Stale slide across grounded mounts**: the mount reset in the
  phase `useLayoutEffect` (task 3) zeroes the slide ref and the
  channels — the only path that re-enters `grounded` without a fresh
  `land()` (the portal-well dive/respawn) can't inherit a stale
  heading/speed.
- **The opening freefall landing**: the run's first touchdown can
  arrive near 18 m/s horizontal — the carry clamp bounds it to the
  slide top speed, so the first-ever landing is a short slide-out,
  not a rocket lurch (task 2 manual check).
- **Tunnel floors (user WIP surface)**: tunnels are plain trimesh
  colliders to the slide — `standNormal` reads their facets like any
  terrain; grounded movement has no containment concept, and
  `lib/tunnels.ts` is never edited by this loop.
- **Sliding into the sea**: the `SEA_LEVEL + 0.5` exit gate blends into
  the existing wading (task 3).
- **Pause mid-slide**: `menuOpen` early-returns character's frame and
  `enable={!menuOpen}` stops ecctrl's loop (line 901) — blends, heading
  and speed freeze in refs; the pilot settles toward the frozen
  channel (pause-safe, wingsuit rule).
- **Surface kinks / deck edges**: the slide samples the physics
  contact normal, not a finite difference of `surfaceHeight` — cuboid
  deck/POI tops read flat (no slide, no flicker at rect edges), and
  the 17°/12° hysteresis absorbs 2.5 m chord-crest facet flips.
- **Standing still / backward uphill on steep**: momentum-gated
  (`v·downhill > 0` and `minSpeed`) — no slide, matching the settled
  answer that stillness does not trigger.
- **Flat landing with big carried momentum**: friction bleed k ≈ 6/s →
  a 1–2 m run-out, then ecctrl walk/run owns it (task 2).
- **Carry tunneling**: clamped to the slide top speed → ≤ 0.22 m per
  1/60 step (0.65 m at the 1/20 clamp) vs the 0.3 capsule radius and
  2.5 m chords — none (task 2).
- **Camera at slide speed**: k = 5 below 24 m/s — identical to walking;
  no FOV work (verified, no edits).
- **5th store phase**: rejected — the ripple list (HUD label, camera
  table, pilot mode, FLIGHT Record) is exactly why the slide is a
  sub-state.
- **Slopes > 72°** (ecctrl `slopeMaxAngle`): non-walkable by its own
  ray → `standing` false → blend-out; those faces belong to the
  jumpsuit.
- **World swap mid-slide**: possible grounded now — the portal-well
  gate (character.tsx:267–285) calls `beginWorldJump` mid-slide —
  but the mount reset (task 3) clears the slide ref and channels
  before the next world's mount, and `activeSlideTuning()` reads the
  live index anyway, with name-keying stable through seed re-rolls.

## Open questions for the user (defaults auto-applied — surfaced at the plan gate)

1. **Slide top speed** — default: **13 m/s** (the 11–14 band: faster
   than run 8, well under the wingsuit; keeps the camera at its
   walking k, and 0.22 m/step leaves no tunneling margin anxiety).
   Alternatives: 11 (tighter, more stride-adjacent) or 14 (friskier).
2. **S while sliding** — default: **a mild check — the target scales to
   ~65% (`checkFactor 0.35`), never a reversal or stop** (momentum is
   the flow; the glide's full hover-brake would read as a hard stop =
   the anti-goal). Alternative: no S effect at all (pure terrain).
3. **Entry/exit thresholds** — default: **17° / 12°** (gentle enough
   that a walk onto a hill flank flows; meadows ≤ ~8° stay walkable;
   5° of hysteresis kills facet flicker). Alternative: 15°/10° (flow
   starts on gentler shelves; more misfires on rolling terrain).
4. **Jumpsuit landings** — default: **the carry is generic — every
   aerial landing carries its horizontal momentum, clamped to the
   slide top speed** (one code path, the clamp bounds the 52 m/s
   dive cruise). Alternative: carry only gliding landings (a phase
   check at the call site; rejected — more code for less continuity).
5. **README bullet** — default: **one line in the third-person
   character bullet** (task 4). Alternative: no README touch this
   slice.

## Verification plan

- Per task, cwd `games/downfall/`: `npm run lint && npm run typecheck`
  — both pass on the current tree (re-verify before task 1); task 4
  additionally runs `npm run build` (never stage `next-env.d.ts`).
- Behavioral checks: the temp tsx script in task 1's done-check
  (written to the OS temp dir, run via `npx --yes tsx` with
  `games/downfall/` as cwd, deleted — nothing test-related enters the
  repo); everything else is the per-task manual checklist
  (`npm run dev`), each item a detector for a snap / visible-start /
  misfire / clobber. Master regression pass after task 4: spawn →
  glide → land on a meadow (carry runs out) → walk → slide the canyon
  flank → carve → slide-hop → lip → jumpsuit → glide onto a steep
  slope (mounts into the slide) → slide to the sea → wade — watching
  for: no visible start/end moments anywhere, no velocity snaps at any
  hand-off, the camera indistinguishable from walking throughout.
- Commit isolation: `git status --porcelain -- <task paths>` shows only
  the intended paths; `git diff -- src/lib/tunnels.ts src/lib/worlds.ts`
  stays empty after every task. Per-task staging guard (the Task
  breakdown's hard rule): `git status --porcelain` is re-checked before
  each task — a task-target file that has become user-dirty since the
  plan gate STOPs that task for a user decision.
- No test framework exists in the repo (npm scripts: dev/build/start/
  lint/typecheck) — none is added.

## Risks

- **The user's uncommitted work**: `src/lib/tunnels.ts` (untracked) and
  `src/lib/worlds.ts` (modified — the chasm-bottom portal-well
  redesign) must never be edited, staged, or committed by this loop.
  `slide.ts` and the world gating import from `worlds.ts` **read-only**
  (`getActiveIndex`/`resolveWorld` — the same imports `lib/terrain.ts`
  already makes); per-world constants live in the new
  `src/lib/slide.ts` keyed by world name — never in `WorldDef`.
- **Staging discipline**: pathspec-limited commits only, never
  `git add -A`; never stage `.opencode/**`, `next-env.d.ts`, or
  anything outside `games/downfall/`.
- **The live-y read is load-bearing**: the per-frame assert must read
  `handle.body.linvel()` (post-impulse), never the stale
  `handle.currLinVel` — the stale value would cancel the float spring,
  gravity, and every jump write's vertical work (a code comment in
  task 3 says so; the slide-hop manual check is the regression net).
- **ecctrl version pinning**: `standNormal` / `actualSlopeAngle` /
  `applyJumpImpulse`-preserves-horizontal are verified against
  `ecctrl@2.0.2`'s dist in `node_modules`; the handle is TypeScript-
  typed, so a future bump that moves them fails typecheck rather than
  silently breaking the slide.
- **Feel tuning is empirical** — every constant is a module-scope
  value with a rationale comment (slide.ts) and the manual blend/carve
  detectors gate each task; retuning is a one-line change. Constants
  are tuned against Windcrag's general authored slopes, not the
  in-flight portal-area chasm.
- **Behavior changes (intended)**: aerial landings now carry clamped
  horizontal momentum (a visible slide-out where landings used to
  stop dead); steep slopes with momentum now flow instead of walking.
  The HUD, camera, keymap and all shipped gates are untouched.
- **No migrations, no API changes, no new deps, no security surface.**
