# Downfall — three aerial modes: freefall, glider, jumpsuit (`games/downfall/`)

## Goal

Add two airborne states to the authored flight — a **jumpsuit dive** (hold Shift: fast toward the ground) and a **freefall/floating state** (no glider, no wingsuit) — switchable mid-air with zero position/heading/velocity seams, plus the user's rev-3 HUD (four phase labels, amber across all airborne phases, new menu copy) and the world rename to **Windcrag**.

## Non-goals

- **No Windcrag world ART redesign** (recommended follow-up, user to pick up): the on-disk world design rev 2 — cerulean sky palette, sky islands, canyon terrain, wooden-spar glider, new "Skyfarer" model, `WORLD 640`, spawn `[0, 342, -10]`, initial phase `falling` — stays unimplemented. This slice keeps the shipped golden Larkfell palette/dome/props, `WORLD 512`, spawn `[0, 300, 0]`, initial phase `"gliding"`, and the arc-cell canopy.
- No per-state camera offsets/FOV, no wind-streak VFX, no goggles or other new pilot meshes beyond wingsuit membranes (the design run may add one tiny accent — auto-apply only if written into its design.md). No HUD changes beyond rev 3's three (label map, amber condition, CONTROLS copy).
- No grounded-jump → freefall auto-entry: a physics jump without F stays ecctrl's; aerial states are entered from an authored state (F-close from gliding, Shift from any aerial state, F-redeploy from a grounded jump). Deferred to the world slice (rev 2 §3.1's cliff rule).
- No new keymap entries, dependencies, shadows/postprocessing/audio/textures; perf budget, `dpr={[1,2]}`, toon materials frozen. No touch/gamepad/save.

## Context

Verified 2026-12-22, branch `initial-game`; paths under `games/downfall/`:

- **Binding HUD contract:** `.opencode/design/downfall-hud/design.md` **rev 3, user-authored, `M` in git status — read-only, never stage.** Four phases, `PHASE_LABEL` map, CONTROLS 5 rows (§1), `phase !== "grounded" && altitude < 50` amber, zero new keymap entries; markup/tokens/classes/focus/Esc listener stay 100% rev 2.
- **Surprise:** `.opencode/design/downfall-world/design.md` on disk is **rev 2 "Windcrag" — untracked user WIP, never stage** — which already drafts the three aerial states: §3.1 state machine (incl. `tap F` from jumpsuit → gliding), §3.2 envelope table, §3.3–3.4 poses + wingsuit membranes. It targets the *future* Windcrag world and a NEW character model; the committed rev-1 §4 pilot spec no longer exists on disk. This slice **mines rev 2 §3 for feel numbers and pose formulas** (transposed, not copied); the shipped pilot's living spec is `pilot.tsx` itself (pivots arm `(±0.18, 0.34, 0)`, leg `(±0.09, −0.05, 0)`, head r 0.13 at y 0.46).
- `store.ts`: `GamePhase = "gliding" | "grounded"`; `land(pos)` (analytic, sets `landingPoint`+HUD), `deployGlide(pos, heading)` (re-arm payload `glideStart`/`glideHeading`), `setHud`, `toggleMenu`/`setMenuOpen`; `worldName: "Larkfell"`. `glider.tsx`: `GLIDE {forwardSpeed 24, terminalVel −8, verticalEase 1.6, turnRate 1.1, landingClearance 2}` (**frozen**); `useLayoutEffect [phase]` re-arms `pos/heading/velY=0` from `glideStart/glideHeading`; per-frame camera-relative A/D turn, `velY` eased via `min(1, k·dt)`, constant forward, clamp `WORLD.size/2 − 20`, analytic landing at clearance 2, `playerTracking.pos` mirror, integer-throttled `setHud`, root `rotation.set(0.12, heading, −turn·0.3)` overwritten every frame (all sway in child groups); ungated canopy sway spring; renders `Pilot mode="gliding"` + `<Canopy/>` only while gliding. `Glider` is imported only by `scene.tsx`.
- `character.tsx`: grounded Ecctrl (`maxWalkVel 4.5`, `maxRunVel 8`, `jumpVel 7`, `enableToggleRun={false}`, `enable={!menuOpen}`); F edge-detected on `!handle.isOnGround` → `deployGlide(currPos + (0,2,0), euler.y)`; writes `playerTracking.pos/moveSpeed` + HUD. `pilot.tsx`: `mode: "grounded" | "gliding"`; stride integrates `moveSpeed` (menuOpen holds); hang pose via `reachLimb` exp-ease + cosmetic pendulum; module-scope toon mats from `palette.ts`. `canopy.tsx`: flat-faceted vertex-colored wing + merged lines via `three/examples/jsm/utils/BufferGeometryUtils.js` (the working import path). `hud.tsx`: rev-2 cluster (line 2 `"Glider open"/"Glider closed"`, amber `phase === "gliding" && altitude < 50`). `keymap.ts`: `run` = `["ShiftLeft","ShiftRight"]`, `glide` = `KeyF` — zero new entries. `camera-rig.tsx`: `OFFSET (0,4,−7)`, `SMOOTHING 5` (steady lag = speed/5), `lookAt(playerTracking.pos)`. `player.ts`: `playerTracking {pos, moveSpeed}` — the only per-frame channel; airborne will write `moveSpeed` too (comment updated). "Larkfell" comments: `terrain.ts`, `palette.ts`, `props.ts`, `water.tsx` (verified — the only `src/` matches besides the `worldName` string in `store.ts`); README has 3 "Larkfell" mentions, a "Wingsuit line" next step, and a "two-phase loop" State bullet. Only `glider.tsx`, `character.tsx`, and `hud.tsx` read `phase` (camera-rig/scene read none) — the widened union compiles everywhere.
- **Mechanics defaults (auto-applied, adjustable)** — per-phase targets, gliding frozen: `falling {forward 10, sink −22, turn 1.3, bank 0.18, pitch 0.28}`, `gliding {24, −8, 1.1, 0.30, 0.12}` (today's constants), `jumpsuit {36, −13, 1.45, 0.72, 1.34}` (rev 2 §3.2). Ease rates, same `min(1, k·dt)` form as today's `verticalEase`: forward k `1.2 / 3.0 / 2.5`, sink k `1.5 / 1.6 / 2.0`. Visual pitch/bank eased at k 8 (cosmetic, never physics). Mount into gliding inits `forward = 24`, `velY = 0` (exactly today).
- **HUD speed semantics (decided):** horizontal forward speed everywhere. Gliding readout stays 24 (frozen shipped behavior), falling sweeps 24→10 (rev 3's "10–24"), jumpsuit 36 (rev 3's "36–38"); altitude already tells the vertical story. 3D magnitude was rejected — it would read ~25 while gliding and break the frozen readout.
- **State machine (decided):** falling + F → gliding; falling + Shift held → jumpsuit; gliding + F → falling; gliding + Shift held (and not canopy-locked) → jumpsuit; jumpsuit + F → gliding **+ `canopyLock` until Shift is released** (F wins; no same-frame flicker); jumpsuit + Shift release → falling; any aerial within clearance 2 → `land()`. Mid-air transitions call a new store action and change *targets only* — pos/heading/velY/forward are never reset.
- Git hazard: every commit is pathspec-limited (`git add <paths> && git commit -m "<msg>" -- <paths>`); never bare commit, never `git add -A`; never stage `.opencode/**` (rev 3 + rev 2 design docs are user WIP), `games/downfall/visuals/**`, `games/downfall/AGENTS.md` (next-dev re-adds its block), `next-env.d.ts`, `murder-labyrinth/**`, `web/**`.

## Design cycle — ONE ui-designer run, done before Task 6

Slug `downfall-aerial`, dir `.opencode/design/downfall-aerial/` (never staged): `design.md` + `mockup.html` covering **exactly the in-air character visuals**, extending the shipped pilot — §falling pose (limb targets on the shipped rig's pivots, spread-eagle + flutter amplitudes/frequencies, transposed from rev-2 §3.4 State 1), §jumpsuit pose (swept dive, limb-local; the prone root pitch is controller-owned), §wingsuit membranes (anchor coordinates in shipped-pilot space at the settled dive pose — wrist/shoulder/hip/ankle; strip count; colors as new `PALETTE.wingsuit` hexes harmonized with Larkfell, reusing `canopy.sail/cream/tip` where possible), §easing constants (pose reach k, membrane inflation k ≈ 0.3 s scale-in). Inputs: rev 2 §3.3–3.4 (transpose, don't copy), `pilot.tsx`, `canopy.tsx` (flat-facet vertex-color technique), `palette.ts`. NOT in scope: HUD (rev 3 is the contract), world palette, camera, wind VFX. Runs before Task 6 starts; Tasks 1–5 (store, rename, mechanics, camera, HUD) consume nothing from it and land while it runs.

## Task breakdown

All commands run with cwd `games/downfall/`. One commit per task, pathspec-limited.

### Task 1 — Store: three aerial phases
`src/lib/store.ts`: `GamePhase = "falling" | "gliding" | "jumpsuit" | "grounded"`; export `AerialPhase = Exclude<GamePhase, "grounded">`; new action `setAirPhase(phase: AerialPhase)` (mid-air transitions, no re-arm payload); initial phase stays `"gliding"`; `deployGlide`/`land` untouched. No other file changes (all `phase ===` comparisons still compile).
Classification: **backend**. Commit: `feat(downfall): add falling and jumpsuit phases to the game store`
Done-check: machine — lint/typecheck/build exit 0; `grep -q "setAirPhase" src/lib/store.ts` and `grep -q '"jumpsuit"' src/lib/store.ts` succeed; `git status --porcelain -- src/lib/store.ts` shows only it. Manual — game plays exactly as today (spawn glide, land, jump, F-redeploy).

### Task 2 — Rename glider controller to airborne (pure refactor)
`git mv` `src/components/game/glider.tsx` → `src/components/game/airborne.tsx`, component `Glider` → `Airborne`; `scene.tsx` import + JSX swap (the only referencing file). Zero logic changes.
Classification: **backend**. Commit: `refactor(downfall): rename glider controller to airborne`
Done-check: machine — lint/typecheck/build exit 0; `test -f src/components/game/airborne.tsx && ! test -e src/components/game/glider.tsx`; `grep -q "Airborne" src/components/game/scene.tsx`. Manual — one glide→land→explore→redeploy loop plays identically.

### Task 3 — Author freefall and jumpsuit as airborne states
`src/components/game/airborne.tsx` (+ `src/lib/player.ts` comment): state ref gains `forward` and an `armed` flag — re-arm from `glideStart/glideHeading` (+ `velY = 0`, `forward = 24` gliding / `10` falling) **only when entering an aerial phase unarmed**; `armed` cleared when phase becomes `grounded`. Frame loop runs in all three aerial phases: A/D turn at per-phase `turnRate`; `forward` and `velY` ease toward per-phase targets (`min(1, k·dt)`); bound clamp, analytic landing (clearance 2 → `land(ground + 1)`, clears armed/canopyLock), `playerTracking.pos` + `playerTracking.moveSpeed = s.forward` mirror, HUD `setHud(alt, round(s.forward))` integer-throttled; eased visual pitch/bank toward per-phase targets (k 8). Input state machine: F edge-detected (pattern from `character.tsx`) — falling→gliding, gliding→falling, jumpsuit→gliding + `canopyLock`; Shift held (not canopy-locked) → jumpsuit; Shift release → falling (clears canopyLock). The F edge ref syncs to the live key state at every re-arm (unarmed→aerial), so the physical press that fired `deployGlide` from the ground is consumed exactly once and can't re-trigger as an F-close on the first airborne frame. Render gate `phase === "grounded" ? null`; canopy (with sway group) rendered only in `gliding`; `<Pilot mode="gliding" />` unchanged until Task 6. `menuOpen` early-returns (all three frozen).
Classification: **UI-substantial** (contract: rev 2 §3.1–3.2 + Context defaults — no designer run). Commit: `feat(downfall): author freefall and jumpsuit as airborne states`
Done-check: machine — lint/typecheck/build exit 0; `grep -q "setAirPhase" src/components/game/airborne.tsx` and `grep -q "armed" src/components/game/airborne.tsx`. Manual — the seamlessness proof: the HUD altitude readout stays **strictly monotonic** through F-close → Shift dive → Shift release → F-reopen (no teleport, no velY snap); WASD steers in freefall; landing from each of the three states lands standing; Esc freezes all three; the world-edge clamp holds at 36 m/s; a physics jump + F still redeploys with the `+(0,2,0)` mount; a sprint-jump (Shift held) + a single F press opens the canopy and it stays open (no deploy→instant-close flicker); holding Shift through that redeploy engages jumpsuit at once (intended).

### Task 4 — Speed-scaled camera smoothing
`src/components/game/camera-rig.tsx`: smoothing `k = SMOOTHING · clamp(playerTracking.moveSpeed / 24, 1, 1.6)` — gliding/grounded byte-identical (k 5), jumpsuit lag held ≈ 4.8 m (36/7.5) instead of 7.2 m; `lookAt` unchanged.
Classification: **UI-trivial**. Commit: `feat(downfall): scale follow camera smoothing with flight speed`
Done-check: machine — lint/typecheck/build exit 0; `grep -q "moveSpeed" src/components/game/camera-rig.tsx`. Manual — glide framing identical to today at 24 m/s; jumpsuit dive keeps the player at the same follow distance (no rubber-band on speed changes).

### Task 5 — HUD rev 3 (four-phase cluster)
`src/components/game/hud.tsx`, exactly rev 3 §1–2: `PHASE_LABEL: Record<GamePhase, string>` (import the type), line 2 renders `{PHASE_LABEL[phase]}` (keep `aria-live`, classes), `lowAltitude = phase !== "grounded" && altitude < LOW_ALTITUDE`, `CONTROLS` = the five rev-3 rows verbatim ("Move · steer in the air", "Run · hold in air for jumpsuit", "Jump", "Open & close glider (mid-air)", "Open & close this menu"). Everything else byte-identical (markup, tokens, pointer-events, focus, Esc listener).
Classification: **UI-substantial** (contract = user's rev 3; no designer run). Commit: `feat(downfall): update hud to four-phase rev 3 cluster`
Done-check: machine — lint/typecheck/build exit 0; `grep -q "PHASE_LABEL" src/components/game/hud.tsx`, `grep -q "Freefall" src/components/game/hud.tsx`, `grep -q "hold in air for jumpsuit" src/components/game/hud.tsx`; `! grep -q "Glider open" src/components/game/hud.tsx`, `! grep -q "steer the glider" src/components/game/hud.tsx`, `! grep -q "Deploy glider" src/components/game/hud.tsx`. Manual — all four labels cycle correctly; altitude turns amber below 50 m in freefall, jumpsuit, and gliding but never grounded; menu shows the 5 rev-3 rows; diff review confirms only the three sanctioned changes.

### Task 6 — Pilot poses: freefall and jumpsuit
`src/components/game/pilot.tsx`: widen `mode` to `GamePhase`; add the falling pose (spread-eagle + flutter, targets/frequencies from `downfall-aerial` design, `reachLimb` exp-ease like the hang pose) and the jumpsuit pose (swept dive); `src/components/game/airborne.tsx` passes `<Pilot mode={phase} />`. Pose easing settles during pause (holds mid-pose); cosmetic flutter keeps idling under the existing cosmetic-clock rule.
Classification: **UI-substantial**. Commit: `feat(downfall): pose pilot for freefall and jumpsuit dive`
Done-check: machine — lint/typecheck/build exit 0; `grep -q '"falling"' src/components/game/pilot.tsx` and `grep -q '"jumpsuit"' src/components/game/pilot.tsx` and `grep -q "mode={phase}" src/components/game/airborne.tsx`. Manual — freefall reads spread-eagle, jumpsuit reads swept/prone (root pitch), transitions ease with no snap, Esc holds the pose mid-air, stride still foot-synced on the ground.

### Task 7 — Wingsuit membranes
`src/lib/palette.ts`: new `PALETTE.wingsuit` fabric hexes (design). New `src/components/game/wingsuit.tsx`: procedural membrane geometry (arm-to-torso panels + leg web per design; flat facets, module-scope geometry/materials, colors via `new THREE.Color`), rendered **only in jumpsuit**, mounted in `airborne.tsx` in the pilot's body space, inflating via an eased scale-in (design k, same family as the pose ease) so it never detaches from mid-ease limbs; unmounted otherwise — zero per-frame cost beyond the inflation scalar.
Classification: **UI-substantial**. Commit: `feat(downfall): add wingsuit membranes for the dive`
Done-check: machine — lint/typecheck/build exit 0; `test -f src/components/game/wingsuit.tsx`; `grep -q "wingsuit" src/lib/palette.ts` and `grep -qi "wingsuit" src/components/game/airborne.tsx`. Manual — membranes appear only while diving, inflate over ~0.3 s, the delta silhouette reads from the follow camera, no z-fighting with arms/torso, absent in freefall/gliding/grounded.

### Task 8 — Rename the world to Windcrag
`src/lib/store.ts` `worldName: "Windcrag"`; sweep the "Larkfell" comments in `src/lib/terrain.ts`, `src/lib/palette.ts`, `src/lib/props.ts`, `src/components/game/water.tsx` (comment-only there — no hex/art bytes). README waits for Task 9.
Classification: **UI-trivial** (text). Commit: `feat(downfall): rename the world to Windcrag`
Done-check: machine — lint/typecheck/build exit 0; `! grep -rq "Larkfell" src/` (cwd `games/downfall/`) and `grep -q "Windcrag" src/lib/store.ts`. Manual — HUD line 1 renders `WINDCRAG`; world look untouched.

### Task 9 — README sweep for the aerial-modes slice
`games/downfall/README.md` only: controls table → rev-3 semantics (Shift "Run · hold in air for jumpsuit", F "Open & close glider (mid-air)"); "What's playable today" gains freefall + jumpsuit entries (glider unchanged) and its "State" bullet re-words to the four-phase loop (`falling`/`gliding`/`jumpsuit`/`grounded`); the design-idea §3 line "Later, a wingsuit adds the fast, committed line down" updated (the wingsuit ships here); Larkfell → Windcrag (3 mentions); project layout lists `airborne.tsx`/`wingsuit.tsx` + pilot modes; "Why the glide is authored math" widened to all three aerial states (`GLIDE` constants now in `airborne.tsx`); Next steps: drop "Wingsuit line", add the **Windcrag world art redesign** follow-up (`.opencode/design/downfall-world/` rev 2 — cerulean palette, sky islands, new model, per-state camera/FOV, wind VFX, spawn-into-freefall).
Classification: **backend** (docs-only). Commit: `docs(downfall): document the three aerial states`
Done-check: machine — `! grep -qi "Larkfell" README.md`, `grep -q "Windcrag" README.md`, `grep -qi "jumpsuit" README.md`; lint/typecheck/build exit 0. Manual — README matches the shipped game; a full spawn→F-close→Shift-dive→release→F→land→jump→redeploy loop plays clean.

## Edge cases already known

- **Seamlessness is the core risk:** re-arm (pos/heading/velY/forward init) fires ONLY on the unarmed → aerial transition (spawn, F-redeploy from grounded); every mid-air F/Shift transition changes targets only. F-open from freefall keeps live velY and eases −22 → −8 at the frozen 1.6/s — the canopy-catch flare, no snap.
- **Shift+F:** F wins — jumpsuit + F → gliding plus `canopyLock` suppressing Shift re-engage until Shift is released; a same-frame gliding↔jumpsuit flicker is otherwise possible (Shift is a held mode, not edge-detected). Lock also cleared on landing.
- **F press consumed at re-arm:** the character controller edge-detects the F that fires `deployGlide`; the airborne controller's own edge ref must sync to the held key at re-arm, or the still-held press closes the canopy on the very next airborne frame (deploy→instant-close flicker).
- **Shift held through a grounded jump + F-redeploy:** the first airborne frame sees Shift down and engages jumpsuit immediately. Intended per rev 3 ("Run · hold in air for jumpsuit") — do not "fix" it; releasing Shift returns to falling.
- **Shift held while landing:** `enableToggleRun={false}` (verified) — sprint is hold-only, so the freshly grounded character runs only while Shift stays held (no sprint-lock); one frame of stale `moveSpeed` (36) before ecctrl's first write is invisible at 60 fps.
- **Landing at −22 m/s:** dt clamp `1/20` → ≤ 1.1 m per step < 2 m clearance → the analytic landing check stays exact, no tunneling.
- **F edge-detection** mirrored from `character.tsx` (held F can't flicker); keys pressed during Esc-pause yield at most one edge on resume — existing shipped pattern, accepted.
- **menuOpen:** all three aerial states early-return in the frame loop; pose easing settles against static targets (holds mid-pose); cosmetic clocks (breath, sway, flutter, canopy spring) keep idling per the pause rules.
- **Canopy pop:** F-close unmounts and F-open mounts the canopy (symmetric with today's redeploy pop; per-mount geometry rebuild is trivial and R3F disposes on unmount) — no fold animation in this slice.
- **Membranes** are anchored to the settled dive pose with an eased scale-in so mid-ease arms never visibly detach; bound clamp at 36 m/s stops the horizontal component only (landing math unaffected).

## Open questions for the user (defaults auto-applied — standing "don't ask" instruction)

1. **Tuning numbers** — default: Context's per-phase table (rev 2 §3.2 for the new states; gliding frozen at shipped 24/−8/1.1). Alternative: adopt rev-2's gliding 22/−6.5 too (rejected — breaks the frozen feel and the 24 readout).
2. **HUD speed semantics** — default: horizontal forward speed (gliding stays 24). Alternative: 3D magnitude (reads ~25 in gliding — rejected).
3. **F-vs-Shift precedence** — default: F wins + `canopyLock` until Shift release. Alternative: Shift wins (F dead during a dive — rejected: "F opens the glider mid-air" must always work).
4. **File layout** — default: one controller, `glider.tsx` → `airborne.tsx` (`Airborne`). Alternative: three components sharing a module-scope state (rejected — more code, handoff risk).
5. **Grounded jump → freefall** — default: out of scope this slice (ecctrl physics jump; aerial states entered from authored states). Alternative: rev-2 §3.1's auto-fall rule — deferred to the world slice.
6. **Camera** — default: speed-scaled `k = 5 · clamp(speed/24, 1, 1.6)`. Alternatives: constant `SMOOTHING 5` (7.2 m jumpsuit lag) or rev-2 per-state offsets/FOV — follow-up.
7. **Wingsuit palette + pose easing constants** — default: from the `downfall-aerial` design run; fallback: reuse `PALETTE.canopy.sail/cream/tip` + the hang-pose `reachLimb` k 8 family.
8. **Wind-streak VFX / pilot accents (goggles)** — default: skip (poses + membranes only); the design run may include one tiny accent, auto-applied only if written into its design.md.

## Verification plan

- Per task, cwd `games/downfall/`: `npm run lint && npm run typecheck && npm run build` all exit 0; runtime `npm run dev` then `curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/` → `200` plus the task's browser checklist. `typecheck` needs `next-env.d.ts` (generated by `build`/`dev`, per the README) — if `tsc` errors on it on a fresh tree, run `npm run build` first; `next-env.d.ts` is never staged.
- Isolation per commit: `git status --porcelain -- <task paths>` shows only intended paths; `git diff -- games/downfall/package.json` stays empty across the slice.
- This repo has no pnpm/jest/black infrastructure — npm per-app only. No Next.js APIs are touched (pure client components); if any are, `node_modules/next/dist/docs/` is authoritative per `games/downfall/AGENTS.md`.

## Risks

- **Seamlessness regression:** any new reset path reintroduces a teleport — the armed-flag re-arm must remain the only initialization; the monotonic-altitude browser check catches it.
- **HUD drift:** rev 3 permits exactly three changes; a reviewer diffs `hud.tsx` against its §2 blueprint — everything else stays byte-identical.
- **Design/implementation drift:** membrane hexes live in `palette.ts`, pose targets in `pilot.tsx` — both diffable against `.opencode/design/downfall-aerial/design.md`.
- **rev-2 confusion:** the on-disk world design describes a bigger world (640 m, new spawn, new model) — tasks must adopt only its §3 feel numbers and pose formulas, never its world/art specs.
- **No migrations or breaking changes:** the store widens a union (all consumers compile-checked); no save format; the only user-visible string change is `worldName`.
