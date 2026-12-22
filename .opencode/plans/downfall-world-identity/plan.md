# Downfall — world identity: art direction, pilot, canopy, props (`games/downfall/`)

## Goal

Replace the placeholder-primitive look (capsule pilot, box canopy, bare heightfield) with an authored low-poly toon identity for the test world: a palette/sky/fog/lighting pass, a procedurally animated low-poly pilot, an arc-cell paraglider canopy with suspension lines, and instanced props plus 2–3 landmark POIs — interpreted from `games/downfall/visuals/` references, never copied. Mechanics, HUD, and perf budget are frozen.

## Non-goals

- No gameplay changes: spawn `[0, 300, 0]`, glide 24 m/s with −8 m/s sink, landing clearance 2 m, ecctrl walk/run/jump, `F` redeploy, camera rig, pause semantics — all stay as-is; this slice is art only.
- No HUD work: `.opencode/design/downfall-hud/` rev 2 FINAL stands; the world adds zero on-screen text or chrome — **no POI name labels, no floating world text**.
- No shadows, postprocessing (incl. bloom), audio, texture/binary/model files, external assets, or new dependencies — `games/downfall/package.json` and the pinned 3D stack stay untouched; everything is procedural geometry + `MeshToonMaterial`.
- No Rapier colliders on props; no coins/collectibles (next roadmap item); no second world; no save/touch/gamepad.
- No touching `murder-labyrinth/**` (pre-staged user WIP!), `web/**`, root `package.json`, the HUD design, `games/downfall/visuals/**` (untracked references — never stage), `.opencode/**`.

## Context

Verified facts (2026-12-22, branch `initial-game`):

- Code to change: `src/lib/terrain.ts` (`WORLD` = 512 m / 128 segments / spawn 300; `terrainHeight` = rolling octaves + central massif (~37 m peak, the only snow) + 4 corner highlands, clamped ≥ 0; `terrainColor` = 5 bands — shore < 2.5 / grass < 12 / forest < 22 / rock < 30 / snow ≥ 30 — the palette hook); `scene.tsx` (fog `#bfd6ec` 300–1600, `<Sky>` default params, ambient 1.1 + directional 1.6); `glider.tsx` (placeholder capsule + 3.4×1.6 box canopy + one cylinder line; group pitch 0.12 / bank `−turn·0.3`; forward is +z at heading 0); `character.tsx` (Ecctrl with capsule + head sphere; already reads `handle.moveSpeed`/`currPos` per frame for HUD); `store.ts` (`worldName: "Test World"`); `player.ts` (`playerTracking` — the established module-scope per-frame channel, extend it, don't add another); `hud.tsx` (cluster text `cloud` + night-sky text-shadow, top-left — chosen because the upper sky there is darkest).
- Camera: fov 55, lerp follow, offset `(0, 4, −7)` — pilot and canopy are always near-camera; world readability from 300 m comes from banding, fog, and POI contrast, not prop detail.
- Verified APIs: drei 10.7.9 `Instances`/`Instance` (`core/Instances.d.ts`: `limit`/`range`/`frames`, per-instance `color`; source shows default `frames = Infinity` = per-frame matrix updates and a self-noted "frame too late" fragility when cutting off — for static scatter prefer a hand-rolled `THREE.InstancedMesh` set once, zero per-frame cost); drei `Sky` (Preetham: `sunPosition`, `rayleigh`, `turbidity`, `mieCoefficient`, `mieDirectionalG`) and `Stars` exist; three 0.186.1 exports `three/addons/utils/BufferGeometryUtils.js` → `mergeGeometries(geometries, useGroups)` (package exports map verified).
- Reference reads (studied via image analysis; **interpret, don't copy** — no Nintendo/IP shapes, emblems, or 1:1 replication is binding):
  - `zelda-glider.png`: take the canopy language — broad arc, tapered tips, cell ribs, 2–3 fabric bands, lines converging to risers, pilot-in-harness back view, dusk gradient (dark zenith → warm horizon), zero-HUD readability. Not the actual fabric art or branding.
  - `low-poly.png`: island banding (teal sea → sand → meadow → dark forest → rock → snow); conifer, boulder, tiny warm-roofed building prop language.
  - `low-poly-2.png`: sky-gradient technique + silhouette readability at distance, few stars — for the upper sky, not full dusk darkness (the game stays lofi-bright).
  - `low-poly-3.png`: hilltop village + tower as POI, winding path, drifting low-poly cloud blobs, bright pastel clarity.
  - `the-lightbringer.png`: haze depth layering, a single landmark tree as POI, warm floating-text-over-bright-sky proof.
  - `wingsuite.png`: high-contrast terrain banding readable from altitude, river/valley navigation lines, warm-lit settlement as a destination cue (the wingsuit itself is out of scope).
- Git hazard: the index pre-holds the user's staged `murder-labyrinth/**` changes — every commit in this loop is pathspec-limited (`git add <paths> && git commit -m <msg> -- <paths>`); never a bare `git commit`, never `git add -A`. Full `git status --porcelain` therefore always shows foreign entries: isolation checks must be path-limited (`git status --porcelain -- <task paths>`). `games/downfall/AGENTS.md` (next-dev agent block, self-re-creating) and `next-env.d.ts` are expected dirty/untracked — never stage them; no task edits them.

## Design cycle — ONE ui-designer run before Task 1

One run, slug `downfall-world`, design dir `.opencode/design/downfall-world/`: `design.md` + `mockup.html` (visual source of truth — palette swatches, SVG silhouettes of pilot/canopy/props, mood board derived from the reference reads above). The design covers all four visual tasks at once so no task reopens another: §world name + palette table (exact sRGB hex: terrain bands, sky/fog, water, accents, pilot/canopy/prop colors) and §sky/lighting/fog (exact `<Sky>` params or gradient-dome spec, light colors/intensities, fog near/far) → Task 1; §pilot (proportions in metres, parts, colorway, animation parameters, hang pose) → Task 2; §canopy (span, arc degrees, cell count, chord profile, taper, band pattern, line count/convergence, sway) → Task 3; §props/POIs (per-type geometry recipes, fixed counts, band placement rules, POI compositions + coordinates, cloud spec) → Task 4. Designer constraints: procedural geometry only; no shadows/postprocessing/audio/textures; no HUD additions or POI labels; the upper-left sky stays dark enough for `cloud` text; world amber stays distinct from HUD `glow` `#ffd98a`; mechanics frozen.

## Task breakdown

All commands run with cwd `games/downfall/`. One commit per task, pathspec-limited (see Git hazard).

### Task 1 — Art direction: palette, sky, fog, lighting, water, world name

New `src/lib/palette.ts` — single source of truth for the design's hex constants **plus the band thresholds** (exported so `terrainColor` and Task 4's placement rules share them). Rewrite `terrainColor` in `src/lib/terrain.ts` to map bands → palette; **convert hex via `new THREE.Color(hex)` (auto sRGB→linear) before writing vertex-color floats** — raw sRGB floats in the color attribute render washed out. Edit `scene.tsx`: fog color/near/far per design; `<Sky>` tuned (low warm `sunPosition`, `rayleigh`/`turbidity`/`mie*`) or a procedural gradient dome if the design prefers; light colors/intensities per design; optional `<Stars>`. New `src/components/game/water.tsx` if the design includes water: calm sea plane at y ≈ 1.2 (below the 2 m landing clearance), oversized past the heightfield so the world reads as an island and the heightfield edge is hidden; static, no per-frame cost; mounted in `scene.tsx` outside `<Physics>` like the props (no collider — see edge cases). Edit `store.ts`: `worldName` ← the design's name (HUD reads it; the HUD design file is untouched). No README edits yet (Task 5 sweeps).

Classification: **UI-substantial**.
Commit: `feat(downfall): apply world palette, sky, fog, and lighting art direction`
Done-check: machine — `npm run lint && npm run typecheck && npm run build` all exit 0; `test -f src/lib/palette.ts` and `grep -q "palette" src/lib/terrain.ts` succeed; `git status --porcelain -- src/lib/palette.ts src/lib/terrain.ts src/components/game/scene.tsx src/lib/store.ts src/components/game/water.tsx` shows only intended paths (full porcelain still lists the pre-staged `murder-labyrinth/**` and `AGENTS.md` — expected, see Git hazard). Manual — sky grades dark at the upper-left behind the HUD cluster (contrast spot-check), terrain bands distinct from spawn altitude, water meets the shore band cleanly, no console errors, spawn/glide/landing behavior unchanged.

### Task 2 — Low-poly pilot with procedural animation

New `src/components/game/pilot.tsx` — `<Pilot mode="grounded" | "gliding">`: low-poly toon body from primitives (torso, head + cap/helmet accent, backpack for back-view readability, hip-pivoted leg groups, shoulder-pivoted arm groups; exact proportions/colorway from the design). Scale to the verified ecctrl defaults (verified in the installed 2.0.2 dist): `capsuleHalfHeight 0.3` + `capsuleRadius 0.3` → a 1.2 m capsule collider centered on the body origin with `floatHeight 0.2` — the placeholder body renders at that origin (capsule at y 0.15, head 0.75), so the pilot is ~1.2 m tall, feet near y ≈ −0.6, visually hovering ~0.2 m (accepted toon convention). Procedural, frame-rate-independent animation: grounded — stride phase integrates `moveSpeed` (`phase += speed · dt · k`) with a walk/run amplitude blend and idle breathing (no foot-slide at variable speed); **paused**: character.tsx's `useFrame` early-returns on `menuOpen`, so `playerTracking.moveSpeed` goes stale — the pilot must itself read `menuOpen` from the store and hold the stride (breathing may continue), or it runs in place during pause; gliding — authored hang pose with subtle clock-driven sway. Speed channel: extend `playerTracking` in `player.ts` with `moveSpeed`; `character.tsx` writes it (it already reads `handle.moveSpeed` for HUD) and `pilot.tsx` reads it — no new re-render paths. Edits: `character.tsx` and `glider.tsx` replace their placeholder meshes with `<Pilot>` (drop the no-op `castShadow`); nothing else changes. Facing (verified in the ecctrl source): `autoBalance` defaults true — the rigid body stays upright by torque spring and yaws (a lagging spring, `autoBalanceSpringOnY`) so its +z tracks the movement direction, and children inherit that yaw; author the pilot facing **+z**, never counter-rotate inside the Ecctrl subtree, expect a slight tilt wobble on slopes; if it walks backwards, rotate the model π (browser check).

Classification: **UI-substantial**.
Commit: `feat(downfall): replace placeholder capsule with animated low-poly pilot`
Done-check: machine — lint/typecheck/build exit 0; `grep -q "Pilot" src/components/game/glider.tsx src/components/game/character.tsx`. Manual — arms and legs swing in opposition while walking, run is visibly faster, idle breathes, the gliding pose hangs under the canopy station, Esc-pause freezes the stride mid-pose (no running-in-place), and one continuous glide→land→jump→glide loop shows both poses with no console errors.

### Task 3 — Paraglider canopy: arc wing, cells, suspension lines

New `src/components/game/canopy.tsx` — `<Canopy />`: custom `BufferGeometry` (parametric surface: spanwise arc per the design's span/degrees, 7–9 cell segments with flat-shaded rib facets, cambered chord profile, tapered tips; banded cell colors via vertex colors → one material, hex through `new THREE.Color`) plus suspension lines (thin cylinders merged via `mergeGeometries` from `three/addons/utils/BufferGeometryUtils.js` — verified — or one hand-built line geometry) converging to two risers near the pilot's hands. Edit `glider.tsx`: replace the box canopy + cylinder with `<Canopy />` mounted above the pilot; add canopy sway — the bank is already computed as `−turn · 0.3`; lerp the canopy group's roll toward the body bank with slight lag/overshoot for the authored feel. **The root group's `rotation.set(0.12, heading, −turn·0.3)` runs every frame and overwrites whatever it holds** — all sway (canopy and gliding-pilot alike) must live in child groups of it, never on the root. The same component serves sky spawn and `F`-redeploy for free.

Classification: **UI-substantial**.
Commit: `feat(downfall): author arc-cell paraglider canopy with suspension lines`
Done-check: machine — lint/typecheck/build exit 0; `grep -q "Canopy" src/components/game/glider.tsx`. Manual — from the follow camera the canopy reads as an arc wing with visible cells and lines, bank turns show the sway, the silhouette is clean against the sky, redeploy shows the same canopy, no z-fighting with the pilot.

### Task 4 — Instanced props + 2–3 landmark POIs

New `src/lib/props.ts` — seeded placement (mulberry32 PRNG, fixed seed constant): band-aware rules reusing the exported band thresholds, `terrainHeight` sampling so props sit exactly on the ground, counts bounded by design (target ≤ ~600 instances total). **Placement exclusion (verified geometry)**: the glider spawns at `[0, 300, 0]` — 300 m above the central massif at the origin — and flies +z at heading 0, so keep tall props, POIs, and clouds out of the spawn column and initial corridor (rule of thumb: `|x| < 30 ∧ 0 ≤ z ≤ 150`, exact numbers in design.md) so the first seconds of glide read clean; props also only on terrain ≥ ~2.5 m (the shore band is the waterline once Task 1's sea plane exists); nothing on the massif snowcap. New `src/components/game/props.tsx` — one hand-rolled `THREE.InstancedMesh` per prop type, built once in `useMemo` (`setMatrixAt`, zero per-frame cost; drei `<Instances>` is verified available if React-driven placement is preferred — mind its default per-frame matrix re-uploads): conifer trees (cone + trunk merged), boulders, optional low-poly cloud blobs (≤ 12, trivial drift) with per-instance color jitter from the palette. New `src/components/game/pois.tsx` — 2–3 authored landmark compositions per design (e.g. hilltop beacon, shore hamlet with warm roofs, one landmark tree): procedural primitives, exaggerated vertical scale to read from 300 m, deterministic terrain-aware coordinates. Mount both in `scene.tsx` **outside `<Physics>`** (no colliders by design — see edge cases).

Classification: **UI-substantial**.
Commit: `feat(downfall): scatter instanced props and landmark pois across world`
Done-check: machine — lint/typecheck/build exit 0; `grep -q "InstancedMesh" src/components/game/props.tsx`. Manual — props and POI silhouettes visible from spawn altitude, placement identical after a dev reload, console `renderer.info.render.calls` ≤ ~50 in the glide view, walking and landing unaffected, no console errors.

### Task 5 — README sweep for the world-identity slice

Edit `games/downfall/README.md` only: replace "Test World"/"Test world" mentions with the real name; refresh "What's playable today" (pilot, canopy, props, POIs, palette/mood) and the art-direction paragraph; update the project layout with the new files (`src/lib/palette.ts`, `src/lib/props.ts`, `src/components/game/{pilot,canopy,props,pois,water}.tsx`); drop "World identity" from Next steps (renumber). No code changes.

Classification: **backend** (docs-only).
Commit: `docs(downfall): document the world-identity slice`
Done-check: machine — no `Test World` remains in README.md (`! grep -qi "Test World" README.md`) and the Task-1 name appears in it; lint/typecheck/build still exit 0. Manual — README matches the shipped game, and a final full glide→land→explore→redeploy loop plays clean.

## Edge cases already known

- **Props vs landing**: no colliders is the *consistent* choice — the glider lands via analytic `terrainHeight` (ignores props), so adding colliders would let the character bump trees the glider flew through and could spawn it inside a collider after landing "on" a treetop. Accepted trade-off: the character may visually overlap a tree.
- **Instancing cost**: hand-rolled InstancedMesh = zero per-frame work; drei `Instances` re-uploads matrices every frame by default (`frames = Infinity`) and its frames cutoff is source-commented fragile ("a frame too late") — statics must not pay per-frame cost.
- **sRGB→linear vertex colors**: hex must go through `new THREE.Color(hex)` (auto-converts to linear working space) before writing color-attribute floats; applies to terrain and any vertex-colored geometry (canopy bands). JSX `color=` props convert automatically.
- **HUD contrast**: the upper-left sky must stay dark (fog band stays mid/lower frame; no bright sun glow in the upper-left quadrant); world amber distinct from token `glow` `#ffd98a` so the low-altitude signal stays unique.
- **Silhouette from 300 m**: pilot/canopy are always near-camera (offset `(0, 4, −7)`); world readability = banding + fog + POI contrast — POIs get exaggerated vertical scale.
- **Deterministic placement**: seeded mulberry32 + `terrainHeight` sampling — stable across dev reloads; the scene is client-only (`ssr: false`), so there is no hydration surface at all.
- **Water vs mechanics**: water y ≈ 1.2 < landing clearance 2 m → analytic landing and the heightfield collider untouched; the character wades knee-deep at most; no swim system.
- **Toon material count**: shared materials via `palette.ts` constants; an optional procedural 3–4-step gradientMap (`DataTexture`) must be created once and shared if the design calls for softer banding.
- **Pilot foot-sync**: stride phase integrates speed so frequency matches displacement — no foot-slide; amplitudes blend, never snap.
- **Menu-open**: cosmetic world motion (cloud drift, canopy sway) keeps running — the HUD design §6 already rules that sky/lights/camera render while paused; no gameplay system reads props.
- **Perf budget guard**: terrain stays one vertex-colored mesh; no shadows/postprocessing/audio anywhere; `dpr={[1, 2]}` untouched; prop/POI counts are fixed constants in design.md.

## Open questions for the user (defaults auto-applied — standing "don't ask" instruction)

1. **World name** — default: the design proposes one (short, evocative, non-IP), applied in Task 1; fallback **"Larkfell"** if the design doesn't. Alternative: keep "Test World" (not recommended — the slice is literally "world identity").
2. **Time-of-day mood** — default: warm late-afternoon / golden-hour-leaning: lofi-bright palette, warm horizon, dark-enough zenith for HUD contrast (gradient technique from `low-poly-2`/`zelda-glider` applied to a brighter scene). Alternatives: full pastel day (`low-poly-3`) or full dusk (risks HUD contrast and the "bright, readable" README promise).
3. **Water** — default: oversized calm sea plane at y ≈ 1.2 extending past the heightfield (island-in-sea read, hides the world edge). Alternatives: no water, or bounded water only in the low pockets.
4. **POI set** — default: 3 (hilltop beacon on the massif flank, shore hamlet with warm roofs, one landmark tree); the design may drop to 2.
5. **Low-poly clouds** — default: include 8–12 instanced blobs drifting slowly at 150–250 m (trivial cost, adds depth to the glide). Alternative: skip.
6. **gradientMap softening** — default: only if the design calls for it — one shared procedural 3–4-step DataTexture across all toon materials. Alternative: keep the current default toon banding.

## Verification plan

- Per task, cwd `games/downfall/`: `npm run lint && npm run typecheck && npm run build` — all exit 0 (`next-env.d.ts` already generated); zero dependency changes: `git diff -- games/downfall/package.json` stays empty across the whole slice.
- Runtime per task: `npm run dev`, then `curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/` → `200`, plus each task's browser checklist (done-checks above).
- Isolation per commit: `git status --porcelain -- <task paths>` shows only that task's paths (full porcelain always shows the pre-staged `murder-labyrinth/**` and `games/downfall/AGENTS.md` — expected); every commit is pathspec-limited (`git commit -m "<msg>" -- <paths>`) because the index pre-holds `murder-labyrinth/**`; never bare `git commit`, never `git add -A`. Never stage `games/downfall/visuals/**`, `.opencode/**`, `games/downfall/AGENTS.md`, or `next-env.d.ts`.
- This repo has no pnpm/jest/black infrastructure — npm per-app only (scaffold convention).

## Risks

- **drei `Instances` statics fragility** (source self-notes "a frame too late"): the hand-rolled `THREE.InstancedMesh` is the safe default for static scatter; the three core API is stable and typed by `@types/three`.
- **Addons import under Turbopack** (`three/addons/utils/BufferGeometryUtils.js`): the exports map is verified in three's package.json; fallback: per-part meshes (counts are tiny) or a hand-merged BufferGeometry.
- **Scope creep**: "world identity" can balloon — design.md bounds it (fixed counts, named POIs); tasks refuse unnamed extras.
- **Design/implementation drift**: all hex values live in `palette.ts` — a reviewer can diff design.md's palette table against the module.
- **No migrations or breaking changes**: no dependencies, no schema, no API surface; the only store change is the `worldName` string (HUD reads it generically).
- **README lag**: Task 1 renames the world in the store while the README catches up in Task 5 — accepted drift, one docs commit at the end.
