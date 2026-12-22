# Downfall — scaffold + playable vertical-slice foundation (`games/downfall/`)

## Goal

Scaffold `games/downfall/` as a standalone Next.js 16 app mirroring the proven `murder-labyrinth/` project structure, and build the minimal playable slice on the R3F + Rapier + ecctrl stack: a procedural heightmap test world, an ecctrl-driven third-person character (walk/run/jump), and a toggleable paraglider glide — the player spawns high in the sky and gliding down is the entry experience.

## Non-goals

- No full game: no finished multiple worlds, no quests/combat/items/collectibles, no save or persistence.
- No mobile/touch controls, no gamepad, no audio (no AudioContext → no user-gesture issues).
- No shadows, postprocessing, particles, or textured assets — placeholder art only.
- No CI/deploy, no changes to root tsconfig/lint/gitignore.
- No touching `murder-labyrinth/**` (uncommitted user WIP lives there), `web/**`, or anything outside `games/downfall/` and root `package.json` (Task 6 only).

## Context

Verified in-repo facts (checked 2026-12-22, branch `initial-game`):

- `games/downfall/` exists and is **not empty**: it contains one file, `visuals/loading-scenery.png`, which is **untracked** (not in the git index — verified) and looks like user-placed concept art. Scaffold tasks must leave it untouched and uncommitted; the `git status` isolation checks below must expect it. `.opencode/plans/` exists (also untracked — see edge cases).
- **`murder-labyrinth/` is the structural reference** — a fully self-contained Next app: own `package.json` (name/version `0.1.0`/private/`"type": "module"`/`engines.node >= 20.9.0`/scripts `dev`, `build`, `start`, `lint: "eslint"`, `typecheck: "tsc --noEmit"`), own `.nvmrc` (**content is literally `22`** — the engines field, not the .nvmrc, carries `>=20.9.0`; mirror both), own `.gitignore` (`/node_modules`, `/.next/`, `/out/`, `/build`, `.DS_Store`, `*.pem`, `*.tsbuildinfo`, `next-env.d.ts`, `.env*`), `tsconfig.json` (ES2017, `moduleResolution: "bundler"`, `@/*` → `./src/*`, includes `next-env.d.ts`, `.next/types/**/*.ts`, `.next/dev/types/**/*.ts`), `eslint.config.mjs` (`defineConfig`/`globalIgnores` from `eslint/config` + `eslint-config-next/core-web-vitals` + `eslint-config-next/typescript`), `postcss.config.mjs` (`@tailwindcss/postcss`), `next.config.ts` (`allowedDevOrigins: ["127.0.0.1", "localhost"]`, `experimental.agentUpgrade: "security"`), `src/app/{layout,page}.tsx`, `src/app/globals.css` (Tailwind 4: `@import "tailwindcss";` + `@theme inline` block), `AGENTS.md` (auto-written by `next dev`, committed), committed `package-lock.json`. Copy these conventions — do **not** run `create-next-app` (its Next 16 defaults differ: no `src/` dir, Cache Components; verified in `murder-labyrinth/node_modules/next/dist/docs/01-app/01-getting-started/01-installation.md`).
- Pinned sibling versions to match: `next@16.4.6`, `react`/`react-dom@19.2.8`, `tailwindcss` + `@tailwindcss/postcss@4.3.3`, `eslint-config-next@16.4.6`, `eslint@^9`, `typescript@^5`, `@types/node@^20`, `@types/react@^19`, `@types/react-dom@^19`.
- **Root `.gitignore` does NOT cover `games/downfall/.next`** (it only lists `web/.next` etc.) — the game needs its own `.gitignore` (Task 1).
- Next 16 facts verified from `murder-labyrinth/node_modules/next/dist/docs/`: Turbopack is the default bundler for dev and build; **`next/dynamic` with `ssr: false` is only allowed inside Client Components** (errors in Server Components — see `01-app/02-guides/lazy-loading.md`); min Node 20.9; `next dev`/`next build` regenerate `next-env.d.ts` (gitignored) and `next dev` writes `AGENTS.md` into the project dir (via `dist/server/lib/generate-agent-files.js`) — commit AGENTS.md like the sibling does, never commit next-env.d.ts.
- murder-labyrinth is German-first (README: "Sprache: Deutsch zuerst", `<html lang="de">`). Default for downfall matches (Open question 1).
- **3D stack — peer matrix verified live against the npm registry (2026-12-22); these pins are mutually compatible:**
  - `ecctrl@2.0.2` — peers: react/react-dom `>=19.2.7` ✓, three `>=0.184` ✓, @react-three/fiber `>=9.4` ✓, @react-three/rapier `>=2.2.0` ✓, @react-three/drei `>=10.7` (optional) ✓, `leva` (optional — do not install). Subpath exports include `./camera`, `./gravity`, `./utils`, `./animation` (plus `./all`, `./input`, `./time`, `./curves`, `./vehicle`, `./leva`). It depends on `zustand` directly; our own explicit zustand dep dedupes with it.
  - `@react-three/fiber@9.8.2` (peers react `>=19 <19.4` ✓, three `>=0.156` ✓) · `@react-three/rapier@2.2.0` (peers react `^19` ✓, fiber `^9.0.4` ✓; pins `@dimforge/rapier3d-compat@0.19.2` exactly — WASM inlined as base64 with async init, no separate `.wasm` serving needed) · `@react-three/drei@10.7.9` (peers react `^19`, three `>=0.159`, fiber `^9.0.0` ✓) · `three@0.186.1` (latest 0.186.x; registry latest overall is 0.188) · `zustand@5.1.1`.
  - **Install `@types/three@^0.186.0` as a devDependency.** `three@0.186.1` ships **no** type declarations (build dir is JS-only, no `types` field/`typesVersions` — verified on unpkg), and `@types/three` is **not** a deprecated stub: `0.186.0` (matching our three pin) and `0.188.0` are actively published. Skipping it makes `import * as THREE from "three"` fail typecheck with TS2307 under `strict`.
  - **ecctrl@2.0.2 API — verified against the published v2.0.2 README + `docs/api-reference.md` (GitHub tag `v2.0.2`); re-confirm against the installed copy in Task 3:**
    - Named export `Ecctrl`; `EcctrlProps` **extends Rapier `RigidBodyProps`**, so `position={[x, y, z]}` is valid (fallback `[0, 1, 0]`).
    - Input contract `MovementInput` = `forward/backward/leftward/rightward/joystick/run/jump` — the sprint entry in the drei keymap **must be named `run`** (not "sprint"). `enableToggleRun` defaults to `true` (Shift toggles running); pass `enableToggleRun={false}` for hold-to-sprint.
    - Movement/jump props: `maxWalkVel` (default 2), `maxRunVel` (default 5), `jumpVel` (default 5).
    - **`EcctrlHandle` (via `ref` on `<Ecctrl>`) exposes live `currPos` (THREE.Vector3, updates in place), `currLinVel`, `isOnGround`, `isFalling`, `moveSpeed`, `verticalSpeed`, `standPoint`, `standNormal`** — the documented way to track the character per frame; no children-watcher hack or Y-delta heuristic needed.
    - Camera is not a built-in follow-cam: `ecctrl/camera` exports `EcctrlCameraControls` (wraps drei `CameraControls`); alternatively hand-roll a lerped follow camera in `useFrame`.
    - README quick-start puts `<KeyboardControls>` **inside `<Physics>`** wrapping `<Ecctrl>`; placing it outside the `<Canvas>` (our plan) also works because fiber v9's Canvas bridges outer React context (its-fine). Either placement is fine.
  - Rapier colliders (verified in the published 2.2.0 `.d.ts`): both `HeightfieldCollider` and `TrimeshCollider` are exported. `HeightfieldArgs = [width, height, heights: number[], scale: {x, y, z}]` (width/height = point counts per axis; confirm the heights row-major ordering convention from Rapier docs during implementation). `TrimeshArgs = [vertices, indices]`.
- murder-labyrinth's `src/lib/store.ts` is a hand-rolled store (no zustand in that app); downfall adds zustand fresh per the stack decision. Reuse drei's `KeyboardControls`/`useKeyboardControls` for input rather than custom key listeners.
- Repo tooling: npm per-app with lockfiles; no pnpm/jest/black infrastructure exists here — verification is per-app `npm run lint|typecheck|build` plus dev-server smoke checks.

## Task breakdown

All commands run with cwd `games/downfall/` (or `--prefix games/downfall`). One commit per task. `next dev` default port is 3000 and auto-increments if taken.

### Task 1 — Hand-rolled Next.js scaffold mirroring murder-labyrinth

New files (all under `games/downfall/`): `package.json` (name `downfall`, `version 0.1.0`, `private`, `"type": "module"`, `engines.node >= 20.9.0`, scripts `dev/build/start/lint/typecheck` exactly like the sibling; deps `next@16.4.6`, `react@19.2.8`, `react-dom@19.2.8`; devDeps mirroring the sibling incl. `tailwindcss`/`@tailwindcss/postcss@4.3.3`, `eslint-config-next@16.4.6`), `.nvmrc` (`22`), `.gitignore` (copy sibling), `tsconfig.json` (copy sibling), `eslint.config.mjs` (copy sibling), `postcss.config.mjs` (copy sibling), `next.config.ts` (copy sibling, incl. `allowedDevOrigins` and `experimental.agentUpgrade: "security"`), `src/app/globals.css` (`@import "tailwindcss";` + `@theme inline` with a few game colors, sibling pattern), `src/app/layout.tsx` (`lang="en"` — Q1 decided: English; `metadata` title "Downfall", dark body, no `next/font` yet — fonts come with the design pass), `src/app/page.tsx` (full-viewport centered placeholder), `README.md` (stub: title, one-liner, run commands — expanded in Task 5), `AGENTS.md` (generated by the first `next dev` run; commit as generated), `package-lock.json` (generated by `npm install`; commit it).

Classification: **UI-substantial** (creates the user-facing app shell; design effort is placeholder-level).
Commit: `feat(downfall): scaffold Next.js app mirroring murder-labyrinth`
Done-check: `npm install` exits 0; `npm run build` exits 0 (also generates `next-env.d.ts`); `npm run lint` exits 0; `npm run typecheck` exits 0; `git status --porcelain` lists only new files under `games/downfall/` plus the two pre-existing untracked entries `games/downfall/visuals/loading-scenery.png` and `.opencode/` — never stage those two in scaffold commits.

### Task 2 — 3D foundation: pinned stack + client-only Canvas + Rapier + heightmap terrain

Install the verified pins in one step: `npm i three@^0.186.1 @react-three/fiber@^9.8.2 @react-three/drei@^10.7.9 @react-three/rapier@^2.2.0 ecctrl@^2.0.2 zustand@^5.1.1 && npm i -D @types/three@^0.186.0` (three ships no types — see Context; without `@types/three` typecheck fails). ecctrl/zustand land here so the whole dependency matrix is pinned and verified in one commit; they are used from Task 3/4 on.

New files: `src/lib/terrain.ts` — `WORLD` constants (e.g. size 512, segments 128, spawn altitude 300) and pure deterministic `terrainHeight(x, z): number` (3–4 sin/cos octaves, range ~0–60) plus a height→RGB band helper; no dependencies. `src/components/game/terrain.tsx` — displaced `PlaneGeometry` (rotate −90° X, y from `terrainHeight`, vertex colors) rendered with `MeshToonMaterial` (Q2 decided: toon-shaded; vertex colors as the gradient source, optional small stepped gradientMap for the cel look) as a fixed Rapier body with a heightfield collider (`<RigidBody type="fixed" colliders={false}><HeightfieldCollider args={[129, 129, heights, { x: 1, y: 1, z: 1 }]} /></RigidBody>`) — both `HeightfieldCollider` and `TrimeshCollider` are verified exports of @react-three/rapier@2.2.0; `HeightfieldArgs = [width, height, heights: number[], scale: {x, y, z}]` (width/height are per-axis point counts, so a 128-segment plane → 129×129). Confirm the heights row-major ordering convention (Rapier samples heights along x then z) against the Rapier docs/installed typings before wiring; fallback if it fights back: `TrimeshCollider` on the same geometry (`args: [vertices, indices]`, also verified exported). `src/components/game/scene.tsx` ("use client") — `<Canvas dpr={[1, 2]} camera={{ fov: 55, near: 0.5, far: 4000, position: [0, 140, 220] }}>`, drei `<Sky>`, `<fog attach="fog">` tuned to world size, ambient + directional lights (directional reads well with toon materials), `<Physics>` wrapping `<Terrain />`; static camera framing the terrain (no controls yet). `src/components/game/game-mount.tsx` ("use client") — `const Scene = dynamic(() => import("./scene"), { ssr: false })` with a loading fallback and a full-viewport container; `ssr: false` must live in this client component. Edit `src/app/page.tsx` to render `<GameMount />` full-screen.

Classification: **UI-substantial**.
Commit: `feat(downfall): add r3f canvas, rapier physics, and heightmap terrain`
Done-check (machine): `npm ls three @react-three/fiber @react-three/drei @react-three/rapier ecctrl zustand` exits 0 (no UNMET/invalid peers); `npm run build` exits 0; `npm run typecheck` exits 0; dev server: `curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/` prints `200` and the served HTML contains the loading fallback (Canvas is client-only, not prerendered). Manual spot-check: in a browser the terrain mesh is visible with no console errors.

### Task 3 — ecctrl third-person character (walk/run/jump)

**Mandatory first step:** re-confirm the verified API facts against the installed `games/downfall/node_modules/ecctrl/README.md` + `dist/index.d.ts` (plus drei's `KeyboardControls` typings) — the API was pre-verified against the published v2.0.2 docs (see Context): named export `Ecctrl` extending Rapier `RigidBodyProps`; input names `forward/backward/leftward/rightward/run/jump` (**`run`, not "sprint"**); camera via `EcctrlCameraControls` from `ecctrl/camera` or a hand-rolled useFrame lerp (no built-in follow-cam). Do not trust training-data prop names.

New files: `src/components/game/keymap.ts` — drei KeyboardControls map: forward/backward/leftward/rightward (WASD + arrows), jump (Space), **run (ShiftLeft)**. `src/components/game/character.tsx` — `<Ecctrl>` with `position={[0, terrainHeight(0, 0) + 2, 0]}` (valid: extends `RigidBodyProps`), `maxWalkVel={4.5}`, `maxRunVel={8}`, `jumpVel={7}`, `enableToggleRun={false}` (hold-Shift-to-run, not toggle), placeholder body (capsule + head sphere, flat materials). Camera: `EcctrlCameraControls` from `ecctrl/camera` (or useFrame lerp fallback). Edits: `game-mount.tsx` wraps the Scene in `<KeyboardControls map={keymap}>`; `scene.tsx` mounts `<Character />` inside `<Physics>`.

Classification: **UI-substantial**.
Commit: `feat(downfall): add ecctrl third-person character with walk, run, jump`
Done-check (machine): `npm run build`, `npm run typecheck`, `npm run lint` all exit 0; `curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/` prints 200. Manual spot-checks: character spawns ON the terrain (no sinking/falling through — heightfield collider works), WASD moves camera-relative, ShiftLeft runs, Space jumps, third-person camera follows.

### Task 4 — Paraglider glide prototype + sky spawn

Decisive design that avoids depending on unverified ecctrl internals:

- Zustand store `src/lib/store.ts`: `useGameStore` with `phase: "gliding" | "grounded"` (initial `"gliding"` — spawn `[0, 300, 0]`, terrain max ~60, so the entry experience is falling out of the sky), `worldName`, HUD values (`altitude`, `speed`), actions `land(pos)`, `deployGlide(pos)`. Keep a module-scope mutable (e.g. `characterState`) for per-frame reads without re-renders.
- `src/components/game/glider.tsx`: the glider is **not** a Rapier body — pure transform math in `useFrame` + analytic terrain sampling via `terrainHeight` (exact height query, no tunneling). Damped gravity (vertical velocity eased toward terminal ≈ −8 m/s), constant forward momentum ≈ 24 m/s, heading rotates toward camera-relative input, mesh = player capsule + stretched-box canopy above, camera lerps behind/above and lookAts the glider. **Landing:** glide y − `terrainHeight(x, z)` < 2 → `land()` → phase `"grounded"` → mount Ecctrl at the landing point. Store HUD values only when the rounded integer changes (no re-render storms).
- Deploy from the ground phase: attach a ref — `const ecctrlRef = useRef<EcctrlHandle>(null)` on `<Ecctrl ref={ecctrlRef}>` (verified v2.0.2 contract) — and read `ecctrlRef.current.currPos` / `isOnGround` / `isFalling` / `currLinVel` per frame in a `useFrame` watcher (inside the Canvas, sibling of `<Ecctrl>`). Pressing F while airborne (`!isOnGround`) calls `deployGlide(currPos + 2m up)` → phase `"gliding"`. `keymap.ts` gains `{ name: "glide", keys: ["KeyF"] }`, edge-detected in `useFrame`. **Fallback if the installed ref/handle contract differs:** a tiny child mesh inside `<Ecctrl>` mirrors the character position (children render at the character position — verify in the installed README) and a Y-delta heuristic detects airborne; prefer the handle.
- Edits: `character.tsx` renders only when `phase === "grounded"` (Ecctrl `position` from the store's landing point); `scene.tsx` switches `<Glider />` vs `<Character />` by phase; `store.ts`, `glider.tsx` new.

Classification: **UI-substantial** (user-perceivable mechanics).
Commit: `feat(downfall): add paraglider glide prototype with sky spawn`
Done-check (machine): `npm run build`, `npm run typecheck`, `npm run lint` all exit 0. Manual spot-checks: spawn at altitude with canopy deployed; steering visibly turns the glider camera-relative; altitude decreases at a damped (not free-fall) rate; touching terrain auto-transitions to walking on the surface (no fall-through); jump + F while airborne re-deploys the canopy; the glide→land→jump→glide cycle is repeatable.

### Task 5 — Minimal HUD + README

New file `src/components/game/hud.tsx` — HTML overlay **outside** the Canvas (sibling of the scene container in `game-mount.tsx`, `pointer-events-none` except the button): world name ("Test World"), glide indicator (open/closed + phase), integer altitude in m, controls hint (WASD · Shift · Space · F), and a glide toggle button (`pointer-events-auto`) wired to the store (grounded→gliding). **English copy (Q1 decided). Minimal dark "open sky" visual language (Q4 decided) — full design pass in this task.** Rewrite `README.md` in English: game vision (BotW-inspired 3D indie game — paraglide/wingsuit down into multiple worlds), current slice scope, controls table, run commands (`npm install && npm run dev` in `games/downfall/`; `npm run dev --prefix games/downfall` from root), stack + file map, next steps.

Classification: **UI-substantial** (HUD is the visible design surface of the slice).
Commit: `feat(downfall): add hud overlay and document game in readme`
Done-check (machine): `npm run build`, `npm run typecheck`, `npm run lint` all exit 0; `grep -q "npm run dev" games/downfall/README.md` succeeds and the README contains a controls table (`grep -qE "Space|glider"`). Manual spot-checks: HUD overlays the canvas without blocking canvas input, altitude counts down while gliding, the toggle button flips the phase to gliding, the controls hint is visible.

### Task 6 — Root convenience scripts (small, decided: include)

Edit root `package.json` only: add `"dev:downfall": "npm run dev --prefix games/downfall"` and `"build:downfall": "npm run build --prefix games/downfall"` (mirrors the existing `dev:web`/`build:web` pattern).

Classification: **backend** (no UI).
Commit: `chore(downfall): add root dev:downfall and build:downfall scripts`
Done-check: from repo root `npm run build:downfall` exits 0 and `npm run dev:downfall` serves HTTP 200 on its port; `git status --porcelain` shows only root `package.json` modified.

## Edge cases already known

- **Rapier WASM + SSR**: `<Physics>` (compat build, async WASM init) must never render on the server — the whole Scene mounts via `next/dynamic` `{ ssr: false }`, which in Next 16 is only legal inside a Client Component (`game-mount.tsx` is `"use client"`).
- **`next build` with a dynamic ssr:false chunk**: page shell stays static; keep everything heavy behind the dynamic import so the prerendered HTML is the loading fallback.
- **ecctrl API drift**: the v2.0.2 API was pre-verified against the published README/api-reference (`run` input name, `enableToggleRun` default true, `EcctrlHandle` ref with `currPos`/`isOnGround`/`isFalling`, camera via `ecctrl/camera`); Tasks 3–4 still re-confirm against the installed copy — that re-read is a confirmation, not exploration. Sharp edges: the input must be named `run` (not `sprint`) and `enableToggleRun` defaults to toggle-mode.
- **Peer/version matrix**: pins verified against the registry 2026-12-22, now including `@types/three@^0.186.0` as a required devDependency (three@0.186.1 ships no types — see Context); do not bump versions during the scaffold; `npm ls` gate in Task 2 catches conflicts. ecctrl depends on zustand directly; our explicit zustand pin dedupes with it.
- **Untracked pre-existing files**: `games/downfall/visuals/loading-scenery.png` (user concept art) and `.opencode/` must never be staged or committed by any task — every commit stages explicit paths only (never `git add -A`).
- **KeyboardControls context bridging**: drei `KeyboardControls` provides context; fiber v9's Canvas bridges outer React context (its-fine), so the map can live in `game-mount.tsx` outside the Canvas — verified fine; the ecctrl README's inside-`<Physics>` placement also works. Don't move it later without re-testing input.
- **Root lockfile unaffected by Task 6**: adding `--prefix` scripts to root `package.json` touches no dependencies — no `package-lock.json` churn at the root.
- **Git hygiene**: root `.gitignore` does not cover `games/downfall/.next` — the game's own `.gitignore` (Task 1) handles `.next/`, `next-env.d.ts`, `*.tsbuildinfo`, `node_modules/`. `next dev` will write `games/downfall/AGENTS.md` — commit it (the sibling does; it is re-added by dev anyway).
- **Typecheck on fresh clone**: `next-env.d.ts` is gitignored and generated by build/dev — run `npm run build` (or boot dev once) before `npm run typecheck`.
- **Heightfield vs trimesh**: heightfield colliders are cheap; a 128×128 trimesh (~32k tris) also works as fallback — verify `HeightfieldCollider` args from installed typings before committing to either.
- **Large heightmap geometry**: single draw call, vertex colors instead of textures, no shadow maps, `dpr={[1, 2]}` — keeps the slice fast; camera `far` (4000) ≥ ~2× world diagonal so the sky-spawn view doesn't clip; fog tuned so the spawn altitude stays readable.
- **Z-fighting/fog defaults**: fog near/far tied to `WORLD` size; drei `<Sky>` is a shader box (no far-plane issues).
- **Re-render storms**: per-frame values go through the module-scope mutable + integer-throttled store updates, never per-frame `setState`.
- **Steep slopes during glide**: analytic height sampling means exact landing detection — if terrain height exceeds glide y mid-frame, snap-land (prevents clipping into hills).
- **Port collision**: `next dev` auto-increments from 3000 if the sibling dev server is running — documented in the README.
- **Audio-context-free scaffold**: no audio at all, so no autoplay/user-gesture concerns.
- **Mobile viewport**: R3F Canvas resizes automatically; touch input is a non-goal (keyboard-only; HUD hint states it).

## Decisions (resolved 2026-12-22, user answers to the open questions)

1. **Language — English** (UI copy and README; not German-first like murder-labyrinth). `layout.tsx` uses `lang="en"`.
2. **Placeholder art style — toon-shaded**: `MeshToonMaterial` for terrain/character/glider placeholder bodies (BotW cel-shaded feel), vertex colors on terrain, directional light.
3. **Glide resource model — no resource**: pure physics feel for the slice; stamina/thermals are later mechanics.
4. **HUD visual language — minimal dark "open sky"**: fresh HUD, proper design pass in Task 5 (ui-designer → design gate → ui-implementer).

## Verification plan

- Python: not applicable (no `services/**` touched; `black`/`isort` not needed).
- This repo has no pnpm/jest infrastructure — verification is npm per-app. For every task, inside `games/downfall/`: `npm run lint`, `npm run typecheck` (after a build/dev boot generated `next-env.d.ts`), `npm run build` — all must exit 0.
- Dependency matrix (Task 2 onward): `npm ls three @react-three/fiber @react-three/drei @react-three/rapier ecctrl zustand` exits 0.
- Runtime smoke per task: `npm run dev` in `games/downfall/` (or `npm run dev:downfall` from root after Task 6), then `curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/` → `200`, plus the per-task browser checklist listed in each done-check.
- Isolation: `git status --porcelain` before each commit contains only that task's paths — everything under `games/downfall/**` (plus root `package.json` in Task 6); nothing under `murder-labyrinth/**` or `web/**`.

## Risks

- **ecctrl integration risk** (reduced): the v2.0.2 API was pre-verified from the published docs (see Context), so integration risk is low; Tasks 3–4 still re-read the installed copy. Hard fallback if the installed package fights back: a hand-rolled kinematic capsule on `@react-three/rapier` `RigidBody` keeps the slice shippable.
- **Version drift**: the matrix was verified 2026-12-22 (`ecctrl@2.0.2` peers match React 19.2.8 / three 0.186 / fiber 9 / rapier 2 / `@types/three@0.186`); bumping anything during the scaffold re-opens the matrix — don't; `npm ls` gates it.
- **Rapier WASM under Turbopack** (Next 16 default): the compat build inlines WASM and is expected to work; if dev/build chokes, `next dev --webpack` is the documented escape hatch — investigate before blaming rapier.
- **`ssr: false` in a Server Component** would hard-error the build — `game-mount.tsx` is a Client Component by design.
- **Performance of the heightmap**: bounded by constants (128 segments, vertex colors, no shadows); unbounded growth would need chunking — explicitly out of scope, noted for later worlds.
- **Backward compatibility/migrations**: none — everything is new files under `games/downfall/`; the only root change is two additive npm scripts.
- **Sibling WIP**: `murder-labyrinth/**` contains uncommitted user work — no command in any task may touch it (all installs/builds/lints run inside `games/downfall/`).
