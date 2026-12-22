# Downfall — flight attitude, iteration 2: no barrel roll, prone freefall

## Goal

Fix the two playtest reports against iteration 1 (plan
`.opencode/plans/downfall-smooth-flight/plan.md`, commits `38c776b`…`b5969f4`,
review APPROVED), verbatim:

1. **"it should never do a barrel roll"** — the pilot body never rolls around
   its own length axis in any aerial state; steering reads as yaw + a slight
   lean (BotW), with the **canopy wing** carrying the visible carve tilt in
   gliding.
2. **"in free fall it should not stand but lay in the air"** — freefall goes
   belly-down prone (BotW), with the falling pose retuned into an X against
   the ground.

## Non-goals

- **No physics/ease/speed changes** — `FLIGHT` forward/sink/ease/turnRate stay
  (iteration 1, approved). The catch flare, landing float, deploy grace,
  canopy fold, and the same-frame state machine are untouched.
- **No camera work** — `camera-rig.tsx` `lookAt(playerTracking.pos)` with the
  default up vector never rolls (verified); no FOV/offset changes.
- **No jumpsuit pose changes** — `wingsuit.tsx` membrane anchors are
  body-space coordinates at the settled dive pose (design §4.2/§4.4); the dive
  retune is root-attitude only (`airborne.tsx`). Guarded by done-check greps.
- **No gliding hang-pose change** (frozen), no `wingsuit.tsx` edits, no HUD
  changes (line-2 phase label untouched), no new meshes/pivots/deps.
- **No README number changes** — only the one mechanism phrase Task 1 makes
  stale ("a spring that lags the body bank", line 108).

## Context

Verified 2026-12-22 on `initial-game` @ `a75ac4f` (tree carries the user's
`.opencode` WIP — never touch it). Iteration-1 commits confirmed
`38c776b`…`b5969f4`; the aerial design doc is tracked since the user's own
`cf768a5`.

- **The barrel-roll mechanism (verified, `games/downfall/src/components/game/airborne.tsx`):**
  `group.current.rotation.set(s.pitch, s.heading, s.bank)` (line 351) — default
  XYZ Euler composes `R = Rx·Ry·Rz`, so `rotation.z` rotates the body around
  its **own pitched z-axis**: at jumpsuit pitch 1.34 the face axis points
  near-vertically (`Rx(1.34)·ẑ = (0, −0.97, 0.23)`), so the ±0.72 "carve bank"
  spins the prone body like a clock face around a near-vertical axis — the
  reported barrel roll. Dive **entry** corkscrews because the pitch eases
  0.12→1.34 (k 8) while the bank eases toward ±0.72. Falling (pitch 0.28) and
  gliding (pitch 0.12) keep the z-axis near-horizontal — real banks, no roll.
  Body bank eases at line 350 (`s.bank += (-turn * tune.bank - s.bank) * ease`,
  `ease = 1 − exp(−8·dt)`); `tune.bank` has exactly one consumer.
- **The canopy sway spring** (cosmetic frame, lines 359–383): chases
  `group.current.rotation.z` — the body bank — at **k 42 / d 8** (overshoot),
  plus an idle pendulum (`sin(t·0.55)·0.02` on z, `sin(t·0.4)·0.015` on x). It
  is the **only** consumer of the body bank (grep-verified). The deploy wrapper
  (`canopyDeploy`: `scale.setScalar` + `position.lerpVectors`) is the sway
  group's **parent** — transforms compose, no conflict. Pause rule: the main
  frame early-returns on `menuOpen`, so the spring's target freezes and the
  spring settles against it, then idles.
- **The freefall read (`games/downfall/src/components/game/pilot.tsx`
  183–206, design §2):** the falling targets were designed FOR pitch 0.28 —
  `armL/R x −0.55 ± fx·0.09` swings the hands toward +z, which at 16° reads
  "hands forward-up". At a prone pitch the same −x points the hands at the
  **ground** — the pose must retune with the pitch. The jumpsuit block
  (207–228) and the sway-wrapper no-remount guarantee (line 310:
  `return mode === "grounded" ? body : <group ref={sway}>{body}</group>`)
  must survive untouched.
- **Surprise worth naming:** design §3 (line 129) *deliberately* designed the
  roll ("the hard ±0.72 carves read as pure roll with the near wing presenting
  full area") — the user's feedback overturns an authored decision, which is
  why the doc sync is an explicit open question (OQ3), not a silent edit.
- **Flare/float interaction — verified disjoint (brief decision #4, no task):**
  `FLARE`/`FLOAT` act on `forwardTarget/sinkTarget → s.forward/s.velY` (lines
  268–306); attitude is a separate cosmetic write on `group.rotation`
  (345–351). No landing retune needed.
- `camera-rig.tsx`: OFFSET (0, 4, −7), `lookAt`, default up — level horizon,
  no change needed. `hud.tsx` `PHASE_LABEL` (23–28) — untouched. README line
  94 "banking turns" stays true (the wing banks); line 108 goes stale.
- `games/downfall/AGENTS.md`: no Next.js APIs are touched (pure client
  components + module constants); if any were needed,
  `node_modules/next/dist/docs/` is authoritative. No pnpm/jest in this app —
  npm per-app only (`dev`, `build`, `lint`, `typecheck`).
- **Rejected alternative (brief #1):** scaling bank by pitch
  (`bank × cos(pitch)`) — a per-frame coupled hack that still leaves a
  residual roll and the entry corkscrew; the bank targets go to 0 instead.

## Task breakdown

All commands run with cwd `games/downfall/`. One commit per task,
pathspec-limited; never stage `.opencode/**`, `visuals/**`,
`games/downfall/AGENTS.md`, `next-env.d.ts`, anything outside `games/downfall/`.

### Task 1 — Kill the body roll; the canopy carries the carve

`src/components/game/airborne.tsx`, `README.md`.

- **`FLIGHT` bank retune (bank column only):** `falling 0.18 → 0`,
  `jumpsuit 0.72 → 0`, `gliding 0.30 → 0.10`. Why: at prone pitch ANY
  body-frame z-rotation is a length-axis spin — freefall and the dive steer
  by yaw only (BotW freefall doesn't lean; the dive reads through the
  membranes' silhouette); gliding keeps a hint of lean (at pitch 0.12 the
  z-axis is near-horizontal — a true bank, never a roll). Extend the FLIGHT
  field-legend comment (the `bank / pitch` line, 23) with the no-roll rule —
  prone states carry bank 0, the carve tilt lives on the wing (`WING_BANK`).
  (The comment block has no per-state bank rows — only that legend.)
- **New module constant** `const WING_BANK = 0.30` (WHY comment: the visible
  carve moves to the wing — BotW's paraglider tilts the sail, the body barely
  leans).
- **The spring's new driver:** the sway ref gains the target —
  `useRef({ roll: 0, vel: 0, t: 0, wing: 0 })`. Main frame, right after the
  bank ease (line 350): `sway.current.wing += (-turn * WING_BANK - sway.current.wing) * ease;`.
  Same k 8 pre-ease, same sign (`−turn`), same ±0.30 amplitude as the old
  body-bank signal in gliding — the spring chases the same turn-shaped target
  it always chased, so the shipped lag/overshoot feel is preserved exactly;
  one number write, zero per-frame allocation.
- **Cosmetic frame line 378:** `const target = group.current.rotation.z;` →
  `const target = s.wing;`. The spring (k 42/d 8) and pendulum lines are
  unchanged. Comment: the target follows turn input in every phase —
  invisible while the wing is folded; an F-reopen mid-carve deploys the wing
  already tilted into the turn.
- **README lines 107–108:** "a spring that lags the body bank" → "a spring
  that lags the steering tilt" (the one stale claim this commit creates).
  The phrase wraps across the two lines today ("…and a spring that lags" /
  "the body bank. The same canopy…") — rewrap the sentence freely; the
  done-check grep below is wrap-safe on purpose.

Classification: **UI-substantial** (materially changes the flight read;
contract = the user's verbatim complaint #1 + the BotW reference — constants
in existing machinery, no designer run).
Commit: `fix(downfall): remove the body roll, carve-tilt the canopy instead`
Done-check: machine — build gates exit 0; `grep -qF 'WING_BANK' src/components/game/airborne.tsx`;
`grep -qF 'sway.current.wing +=' src/components/game/airborne.tsx`;
`grep -qF 'const target = s.wing;' src/components/game/airborne.tsx`;
`! grep -qF 'group.current.rotation.z' src/components/game/airborne.tsx`;
`! grep -qF 'bank: 0.72' src/components/game/airborne.tsx`;
`! grep -qF 'bank: 0.18' src/components/game/airborne.tsx`;
`grep -qF 'bank: 0.1,' src/components/game/airborne.tsx`;
`grep -qF 'steering tilt' README.md` (wrap-safe: the sentence may reflow
across lines 107–108).
Manual (the barrel-roll detector) — above 100 m hold A (then D) through
glide → Shift-dive → carve 5 s → release → F-reopen: **the body never rolls
around its length axis** — no corkscrew on dive entry, no clock-face spin
while carving; the dive steers by yaw only; the horizon stays level
throughout; in gliding the body shows only a slight lean while **the wing
visibly tilts into the turn** and settles with its familiar lag/overshoot;
F-close/F-open during a carve: the wing folds and unfurls with no tilt pop.

### Task 2 — Belly-down freefall: prone attitude + pose retune

`src/components/game/airborne.tsx` (one constant),
`src/components/game/pilot.tsx` (falling block only).

- **`FLIGHT.falling.pitch: 0.28 → 1.2`** (default; OQ1). Why: belly-down
  (≈69° — BotW freefall is horizontal; 1.2 keeps a head-up arch and stays
  readable apart from the dive's 1.34), and falling↔jumpsuit becomes
  pitch-continuous (1.2 ↔ 1.34 vs today's 0.28 ↔ 1.34) — the dive
  entry/release reads as a subtle steepen/relax of the same prone line.
- **Falling pose targets retuned for prone** (`pilot.tsx` 183–206; all flutter
  feeds, `reachLimb` k 8, and the clocks stay):
  - `armL/R x: −0.55 ± fx·0.09 → +0.12 ± fx·0.09` — arms near-lateral; at
    prone, +x lifts the hands just above the shoulder plane (toward the
    trailing camera) — the classic arch; the old −x would point the hands at
    the ground. Opposed pump kept.
  - `armL/R z: ∓/±0.95 + fz·0.08 → ∓/±1.05 + fz·0.08` — near-straight-out
    laterals (≈60°), still shy of the delta's ±1.12 so the silhouettes read
    apart; symmetric flap kept.
  - `legL/R x: −0.48 / −0.18 (asymmetric) → +0.15 ± fl·0.11` — symmetric base
    (feet trail slightly up-world: the knees-up arch read; the old negatives
    dangle the legs toward the ground); the opposed step flutter keeps the
    "stepping on air" life.
  - `legL/R z: ∓/±0.18 → ∓/±0.28` — a wider X against the ground.
  - rootBob `fz·0.008`, torso puff, sway wrapper `0.045/0.055`: unchanged —
    at prone the wrapper's z-rotation composes around the near-vertical body
    axis (±3°, reads as slow heading wobble, not roll); verify in the manual
    pass. Update the block's comment to the belly-down read. **No other
    block touched.**

Classification: **UI-substantial** (materially changes the freefall character
read; contract = the user's verbatim complaint #2 + the BotW freefall
reference — existing rig, targets only).
Commit: `fix(downfall): lay the freefall pilot belly-down`
Done-check: machine — build gates exit 0;
`grep -qF 'pitch: 1.2,' src/components/game/airborne.tsx`;
`! grep -qF 'pitch: 0.28' src/components/game/airborne.tsx`;
`grep -qF -- '0.12 + fx * 0.09' src/components/game/pilot.tsx`;
`! grep -qF -- '-0.55 + fx * 0.09' src/components/game/pilot.tsx`;
arm z + legs pinned too: `grep -qF -- '1.05 + fz * 0.08' src/components/game/pilot.tsx`,
`grep -qF -- '0.15 + fl * 0.11' src/components/game/pilot.tsx`,
`! grep -qF -- '-0.48 + fl * 0.11' src/components/game/pilot.tsx`,
`grep -qF -- '-0.28, k' src/components/game/pilot.tsx`;
jumpsuit pose + membrane anchors untouched:
`grep -qF -- '-1.12 + bz * 0.03' src/components/game/pilot.tsx`,
`grep -qF -- '0.18, -0.32' src/components/game/pilot.tsx`,
`git status --porcelain -- src/components/game/wingsuit.tsx` empty;
no-remount guarantee survives: `grep -qF 'mode === "grounded" ? body' src/components/game/pilot.tsx`.
Manual (the freefall detector) — F-close from a cruise: the body tips
belly-down within ~0.3 s and **reads as laying in the air** — belly to the
ground, arms straight out laterally in an X against the ground, legs spread
and trailing slightly up — never standing or tilted-in-the-air; hold A/D:
freefall steers by yaw with no roll; Shift into the dive: the same prone line
steepens subtly (no tip-up-then-over) as the membranes inflate; Shift-release:
relaxes back to the arch; the trailing camera still frames the
backpack/bedroll face-up (same read as the dive today); `Esc` holds the prone
pose; land from freefall: the touchdown and walk-off are unchanged.

### Task 3 — Design-doc sync (ONLY if OQ3's default is approved)

`.opencode/design/downfall-aerial/design.md` — a factual sync preserving the
doc's structure and voice:

- **§0** binding constraints: the controller-owned attitudes become falling
  `{pitch 1.2, bank 0}`, gliding `{pitch 0.12, bank 0.10}`, jumpsuit
  `{pitch 1.34, bank 0}` + one line on `WING_BANK` carrying the carve in
  gliding.
- **§2**: the **Read:** line first (the X-arch is now read against a prone
  root — "arms wide and slightly up" becomes the belly-down spread), then the
  falling targets code block + table + the "how it reads against the root"
  paragraph rewritten for the belly-down arch (pitch 1.2, bank 0).
- **§3** read paragraph: bank 0.72 → 0 — the dive carves by yaw, not roll.
- **§6** falling row (new limb targets).
- **§7** audit: the "controller-owned root bank ±0.72 carries the carve alone"
  bullet → the canopy spring carries the carve in gliding; yaw-only in the
  dive. Add one clause that the turn-coupled-flex refusal still stands — the
  tilt is controller-local (same component), not a pilot-side input read.
  The "Took" freefall bullet keeps its historical rev-2 numbers but gains a
  retune note (iteration 2 re-tuned them for the prone root: arm x +0.12,
  z ∓1.05, legs +0.15 / ∓0.28) — otherwise §7 contradicts `pilot.tsx` and
  this task's own no-contradiction manual read fails.

**Gating:** execute only if the user approves OQ3 — the loop must not rewrite
the user's authored design unasked. **No loop commit:** the doc is tracked but
lives under `.opencode/**`, which the loop never stages; the edit lands as a
working-tree change for the user to commit (their `cf768a5` pattern).
Suggested message: `docs(downfall): sync the aerial design to the no-roll prone attitudes`.
Classification: **backend** (docs-only, no code paths).
Done-check: machine — `git status --porcelain -- .opencode/design/downfall-aerial/design.md`
shows ` M` and nothing staged; `! grep -qF 'pitch 0.28, bank 0.18' .opencode/design/downfall-aerial/design.md`;
`! grep -qF 'bank 0.72' .opencode/design/downfall-aerial/design.md`;
`grep -qF '1.05' .opencode/design/downfall-aerial/design.md`. Manual — read
§0/§2/§3/§6/§7 against the shipped code: no number contradicts
`airborne.tsx` / `pilot.tsx`.

## Edge cases already known

- **Dive-entry corkscrew:** killed structurally — with jumpsuit bank 0 there
  is no large bank anywhere in the pitch ease; the corkscrew needed both.
- **Spring driver change:** the target flips from body-bank-derived to
  turn-derived with the same k 8 pre-ease, sign, and ±0.30 amplitude — the
  k 42/d 8 lag/overshoot and the idle pendulum are untouched; the deploy
  wrapper composes as the sway group's parent.
- **Folded-wing wind-up:** the wing target follows turn input in
  falling/jumpsuit too — invisible while folded (scale ≤ 0.01,
  `visible = false`); an F-reopen mid-carve deploys the wing already tilted
  into the turn (no pop, continuous with the carve).
- **Pause:** the wing target is written by the main frame, which early-returns
  on `menuOpen` — the target freezes and the spring settles against it, then
  idles (the shipped pause rule). Prone pitch/bank hold — README's "`Esc`
  holds any pose mid-air" stays true.
- **Wingsuit membrane anchors:** jumpsuit limb targets are NOT changed (only
  the root attitude is); the membranes pitch with the root and now roll 0 —
  the §4.2/§4.4 anchors are unaffected. Guarded by Task 2's greps + the
  `wingsuit.tsx` status check.
- **Falling↔jumpsuit pitch continuity:** 1.2 ↔ 1.34, both eased at k 8 from
  live values — sweeps, never snaps; state contrast comes from pose +
  membranes.
- **Redeploy / sky spawn:** `<Airborne />` is mounted unconditionally
  (`scene.tsx` line 113) and self-gates via `return null` — there is **no
  remount**, so the attitude ref is NOT reset between flights: it persists.
  A ground F-redeploy enters gliding and the pitch eases from the last
  flight's value at k 8 — after a cruise or freefall landing that is no tip
  or a brief ~0.3 s tip-up (1.34/1.2 → 0.12), which is shipped behavior
  today and unchanged here. There is no grounded→falling path
  (`store.deployGlide` only ever sets `gliding`; `character.tsx`'s F edge
  deploys the canopy); falling is only reachable mid-air (F-close /
  Shift-release), where the ease starts from the live pitch. Rapid F
  double-tap: pitch sweeps 0.12 ↔ 1.2 from live values, no snap.
- **HUD:** line 2 renders `PHASE_LABEL[phase]` ("Freefall") — untouched;
  altitude/speed integer-throttling unchanged.
- **Camera at prone:** `lookAt(playerTracking.pos)` (the group origin) with
  the default up — level horizon, no roll; the prone body spans ≈ ±0.56 m of
  z around the origin, well inside the (0, 4, −7) frame. No change needed
  (verified).
- **Landing from prone:** the clearance check is on the origin; at pitch 1.2
  the pilot's lowest world point is ≈ 0.29 m below the origin at the flutter
  extremes (the boot's bottom-outer corner; the naive bound
  `Rx(1.2)·(0, −0.6, 0)` gives 0.22) — inside the 2 m clearance with wide
  margin, no ground clip (jumpsuit at 1.34 already ships the same geometry,
  lowest ≈ 0.14 m).
- **Flare / landing float:** verified disjoint from attitude — no retune
  (brief decision #4 resolved).

## Open questions for the user

1. **Falling pitch depth** — default: **1.2** (≈69° belly-down, head-up arch;
   keeps freefall and the dive readable apart — the dive's 1.34 is steeper and
   sleeker). Alternatives: **1.34** (match the dive exactly — maximum
   transition continuity; the states then read apart only via pose and wing)
   or **1.05** (a shallower arch — risks re-reading as tilted).
2. **Gliding body lean** — default: **0.10 body + 0.30 wing** (BotW: the body
   barely leans, the sail tilts visibly; the carve keeps its life through the
   spring). Alternatives: **keep 0.30 body + 0.30 wing** (a fuller lean like
   today — still no roll at pitch 0.12) or **0 body + 0.30 wing** (an
   absolutely level body — risks a stiff read).
3. **Design-doc sync** — default: **update the doc** (Task 3; it is tracked
   since `cf768a5` and is the implementation contract — leaving §0/§2/§3
   contradicting the code misleads every later slice; the loop leaves the
   edit uncommitted for you). Alternative: **leave it and note the drift**
   (faster; the doc silently rots).

## Verification plan

- Per code task, cwd `games/downfall/`: `npm run lint && npm run typecheck && npm run build`
  — all exit 0 (`typecheck` needs `next-env.d.ts`, generated by build/dev —
  never stage it).
- Isolation per commit: `git status --porcelain -- <task paths>` shows only
  the intended paths; `git diff -- games/downfall/package.json` stays empty.
- Runtime: `npm run dev`, then each task's manual checklist (each is a
  detector for the user's exact two complaints). Master regression pass after
  Task 2: spawn → cruise (carve left/right — wing tilts, body barely leans) →
  F-close (tips prone into the arch) → Shift-dive (no roll through entry,
  carve, exit) → Shift-release (arch) → F-reopen (catch + wing tilts into the
  carve) → glide to a meadow landing (float + touchdown unchanged) → walk →
  sprint-jump + F → land. Watch: horizon level throughout, the body never
  rolls, freefall always belly-down, no snap or pop anywhere.
- No pnpm/jest/black for this app — npm per-app only. No Next.js APIs touched;
  if any are, `node_modules/next/dist/docs/` is authoritative per
  `games/downfall/AGENTS.md`.

## Risks

- **Feel tuning is empirical** — every constant is a module-scope value with a
  rationale comment and a one-line retune path; the manual detectors gate each
  task.
- **The wing-tilt driver is the one feel-adjacent refactor** — it feeds the
  same ±0.30 turn-shaped, k-8-eased target the spring always chased, so the
  shipped carve feel is preserved; if the carve reads weak, `WING_BANK`
  0.30 → 0.35 is the first dial, body lean 0.10 the second.
- **Prone amplifies any residual roll** — audited: root bank targets are 0 in
  the prone states; the pilot sway wrapper's z (falling ±0.055 / jumpsuit
  ±0.012) composes as ±3°/±0.7° heading wobble (not roll); the canopy spring
  is folded-invisible in the prone phases; the camera never rolls. Fallback
  dial if the falling sway reads as roll at prone: halve sway z.
- **Doc drift if OQ3 is rejected** — §0/§2/§3 will contradict the code;
  accepted if the user prefers authorship control.
- No migrations, no API changes, no new deps, no README number changes (one
  mechanism phrase); the only user-visible semantic shifts are the two
  requested.
