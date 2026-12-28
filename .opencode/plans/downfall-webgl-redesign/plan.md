# Downfall — WebGL design replacement (full art-direction redesign)

**Slug:** `downfall-webgl-redesign`
**Branch:** stay on `feature/downfall-motion-world-richness` (177+ unpushed commits of deliberately
tuned motion & world-richness work — none of it may regress). Remote diff base is `origin/main`
(there is no `origin/master`).
**Task:** "replace our design using webgl" — resolved by the owner to mean: the game already
renders via WebGL (three.js 0.186 + R3F 9 + drei 10 + Rapier + zustand, client-only via
`next/dynamic ssr:false` in `src/components/game/game-mount.tsx`); what is replaced is the
current **visual/art direction**, fully re-expressed in WebGL (sky, atmosphere, lighting,
shading, terrain look, water, per-world palettes, postprocessing, HUD styling as needed).
Gameplay systems stay.

## Goal

Give Downfall a new, owner-approved art direction — designed first, then landed slice by slice
through the game's existing single-color-truth + instanced + shader architecture — so every
world reads as the new look at ~60 fps on an integrated GPU, with zero gameplay regressions.

## Non-goals

- `web/` (the Hidden Champions site) — not the target.
- New gameplay features, coins, audio files, textures, external models/assets of any kind.
- Refactors of flight/physics/streaming beyond what the new rendering needs.
- Touching the tuned motion beats (landing impact, banking, buffet, sway) — they ride along
  unchanged under the new skin.

## Context — what exists (all paths verified against `games/downfall/`)

- **Single color truth:** `games/downfall/src/lib/worlds.ts` (`WorldPalette` — 5 worlds'
  terrain/sky/water/lights/trees/veil) is consumed by: terrain banding
  (`src/lib/terrain.ts` — the `C` palette map, `SNOWLINE`, `setActiveWorld`, `faceColor`),
  dome/fog/lights (`src/components/game/scene.tsx` — `SkyDome`, `SunRig`,
  `<fog args=[haze, 1600, 14000]>`), water (`src/components/game/water.tsx`), POIs
  (`src/components/game/pois.tsx` per-world landmark builders), and VFX
  tints (`land-puff.tsx`, `wade-ripples.tsx`, `fireflies.tsx`, `fish-splashes.tsx`).
  **Caveat:** `tunnels.tsx` and `sky-islands.tsx` only *partially* consume palettes —
  both carry large hardcoded hex blocks (`sky-islands.tsx` ~36-entry `const C` plus
  per-world ternary hexes; `tunnels.tsx` `#6b442a`/`#523a2c`/`#7d5b46`/`#cfc2b2`) —
  closed by Task 8b.
  `src/lib/palette.ts` holds world-0/character/landmark constants (`PALETTE`), the shared
  toon-PBR factory `createLowPolyMaterial`, the PCF shadow patch, and a legacy 4-band
  `gradientMap`. **A palette-layer change alone re-skins most of the game** — that is the
  redesign's implementation spine.
- **Sky systems:** elevation-banded vertex-color dome + `onBeforeCompile` signatures
  (Sunspire shimmer / Frostfjord aurora) in `scene.tsx`; billboard sun disc + halo riding the
  quantized shadow anchor (`SunRig`, `lastShadowSnap` early-return); Starfall stars + ringed
  planet in `sky-signature.tsx`. ACES tonemapping, exposure 1.04, `dpr={[1.5, 2]}`.
- **Water:** depth-banded jittered triangle grid (foam/crest triangles, swell vertex shader,
  `RING.aperture` cutout keeps the portal well dry) + 34 km outer skirt, with the
  geometry-disposal-on-swap pattern future rebuilds should copy.
- **Shared wind clock:** `uWindTime` (`props.tsx`) drives flora/tree sway, cloud shade
  (`components/game/chunks.tsx` terrain material), dome effects. Single-InstancedMesh VFX
  pattern with scratch-vector discipline + pause-safe clock: `wind-lines.tsx`.
- **Transitions:** world-jump veil is in-canvas (`world-jump.tsx` — cloud banks + haze
  ShaderMaterial, timing `COVER_T/COMMIT_T/REVEAL_T/OPEN_T`, tinted from `palette.veil`);
  portal Cloud-Ring in `portal.tsx` (note: hardcodes `#234663`/`#41cad2`/`#fff2b2`).
- **HUD:** minimal dark "open sky" language — tokens in `src/app/globals.css` (`--df-*`),
  cluster + pause menu in `src/components/game/hud.tsx`, amber altitude < 50 m, canvas-veil-safe
  name cross-fade (`.df-world-name`).
- **Perf:** chunk streaming tiers with `BUILD_BUDGET_MS = 6` sliced builds
  (`src/lib/chunks.ts`, `src/components/game/chunks.tsx`), one InstancedMesh per prop category,
  quantized shadow snapping, scratch-vector `useFrame` discipline.
- **Design docs:** `.opencode/design/downfall-world/design.md` (rev 4 — the look being
  replaced), `downfall-hud/design.md`, `downfall-aerial/design.md`, `downfall-worlds/`
  (mockup.html convention), `downfall-visuals/*.png`. Plan convention:
  `.opencode/plans/downfall-windcrag-makeover/plan.md`.
- **Surprises found:** (1) `scene.tsx` dpr comment says `[1.25, 1.75]` but the code ships
  `[1.5, 2]` — reconciled in Task 13; (2) foam color is world-0-only (`PALETTE.waterFoam`)
  while water is per-world — the design may close this gap via a `WorldPalette` key; (3) no
  postprocessing dependency exists (README defers it; prior plans marked
  `@react-three/postprocessing` the one allowed new dep); (4) nothing handles a browser
  without WebGL2 — `game-mount.tsx` mounts the Canvas and it fails blank today.

### Audit of the current design (max ~15 lines — what the redesign replaces vs keeps)

- Shipped look = warm golden-hour "rev 4" island: 5-stop gradient dome + sun halo, fog
  1600–14000 m, warm directional sun + pastel hemisphere + cool bounce, ACES @ 1.04.
- Terrain reads via `faceColor` banding (trail → riverbed → wetSand → sand → meadow → rock
  strata → snowline) on matte flat-shaded PBR, plus a drifting cloud-shade fragment shader.
- Water: depth-banded low-poly triangles, foam/crests, swell shader, seamless outer skirt.
- Per-world identity is already palette-driven; sky signatures: shimmer, aurora, stars+planet.
- Alive: swaying flora/trees/clouds, birds/butterflies/fireflies/fish, wind/dust/wake VFX.
- Missing: postprocessing, WebGL2 fallback, dpr comment/code agreement; portal pool hardcodes
  world-0 hexes; foam is not per-world; sky-islands + tunnels carry hardcoded hex blocks
  outside the palette truth (Task 8b).
- **Keep untouched (works, deliberately tuned):** authored flight math (`airborne.tsx`
  `FLIGHT/FLARE/FLOAT/DIVE/WING_BANK/CANOPY_*`), camera rig incl. dip/roll/buffet/free-look,
  chunk streaming + determinism, analytic landing/chord-grid, ambient-life systems, HUD
  information architecture (world name · phase · altitude · speed, amber < 50 m).

## Task breakdown — one commit each, dependency order

General done-check for every task (from `games/downfall/`): `npm run lint && npm run typecheck
&& npm run build` pass with **zero new warnings vs the baseline captured before Task 2** (recent
plans recorded 1 lint warning at `src/lib/tunnels.ts:523` and ~5 build warnings — capture fresh
numbers; they drift). The baseline must also record the mechanical counts the per-task checks
compare against: `grep -c "<instancedMesh" src/components/game/props.tsx` (= 11 today),
`grep -c "<mesh" src/components/game/water.tsx` (= 2 today), the `dpr=` line in
`src/components/game/scene.tsx`, and the veil constants in `src/components/game/world-jump.tsx`
(0.48/0.78/1.72/0.55 today). Then the per-task check. Play-test after every task: spawn →
steer → Shift/hold-Space dive → S hover → land → surf → jump → F redeploy → dive the portal
well into the next world; world-specific checks ride the 5-world cycle.
**Satisfied-by-design rule:** if the approved design doc marks a task's area unchanged (or
rules a conditional task out), the loop records that in the report and moves on without a
commit.

### Task 1 — Design the new art direction (the gate) · UI-substantial
- Launch the **ui-designer** subagent with **downfall grounding, not its default Agentverse
  grounding** (its prompt is Agentverse-specific): have it read `games/downfall/README.md`,
  `games/downfall/PROMPT.md`, `.opencode/design/downfall-*/**`, `games/downfall/src/components/game/scene.tsx`,
  `games/downfall/src/lib/worlds.ts`, `games/downfall/src/lib/palette.ts`, and the hard
  constraints below. It writes `.opencode/design/downfall-webgl-redesign/design.md` +
  `mockup.html` (swatches, sky strips, per-world palettes, contrast table in the
  `downfall-hud` rev-3 convention).
- `design.md` must specify: the direction's name & pillars; **the re-themed world roster
  (owner decision Q4): each world's concept, display name, personality, hex palette for all
  5 worlds (incl. veil triples, lights, water, foam — schema extensions to `WorldPalette` if
  needed), and terrain shape parameters**; sky/atmosphere treatment + **pinned tone-mapping
  & exposure** (so Task 2's hexes are final, not provisional); terrain/water/props/gear
  treatment; HUD styling (minimal cluster stays); postprocessing decision (on/off +
  settings + fallback — owner allowed the dep); an explicit **unchanged-areas** list.
- Files: `.opencode/design/downfall-webgl-redesign/**` only. Commit:
  `docs(downfall): author the webgl redesign art direction`.
- Done-check: both files exist; the commit's diff touches nothing outside
  `.opencode/design/downfall-webgl-redesign/`; design.md contains every checklist item above
  (5 world palettes with hexes, exposure pin, postprocessing decision, unchanged-areas list);
  **owner approval recorded before Task 2 starts**.

### Task 2 — Adopt the redesign's palettes & world re-theme (the data spine) · backend
- Implement the approved design in `src/lib/worlds.ts` (all 5 worlds' terrain/sky/water/
  lights/trees/veil **and, per the owner's roster re-theme decision, each world's concept,
  terrain params, and display name**) and the world-0/character/landmark constants in
  `src/lib/palette.ts`. Add `WorldPalette` keys only if the design extends the schema — then
  update every consumer in this same commit. Note: foam color is world-0-only today via
  `PALETTE.waterFoam` and has **two** consumers — `src/components/game/water.tsx:28` and
  `src/lib/props.ts` `scatterShoreFoamForWorld` (shore-foam tint, ~:924) — a per-world foam
  key must reach both. Components keep reading palette — **no new hardcoded per-world
  hexes outside the two palette modules**. Guardrails: seeds and the seed→world mapping
  stay deterministic; terrain shape params may change but `terrainHeight`'s contract
  (analytic, chord-grid col-major j→x, i→z) and `BUILD_BUDGET_MS`/tier structure do not.
- Commit: `feat(downfall): adopt the redesign world palettes`.
- Done-check: diff touches only `src/lib/worlds.ts` + `src/lib/palette.ts` (+ consumer edits
  if the schema extended, e.g. world display names in `store.ts`/HUD if re-named); typecheck
  proves all palette consumers resolve; play-test the 5-world cycle — terrain/sky/water/fog
  read in the new hexes and shapes everywhere, veil dive still swaps worlds with fresh
  seeds per cycle.

### Task 3 — Re-hang the sky, sun & light rig · UI-substantial
- `src/components/game/scene.tsx`: dome stops/shader + per-world signatures, `<fog>` args,
  `SunRig` colors/intensities, sun disc/halo, tone-mapping/exposure per the design;
  `src/components/game/sky-signature.tsx` if the design changes Starfall's extras.
- Preserve: the quantized shadow anchor + `lastShadowSnap` early-return, sun-disc depth-test
  eclipse behavior, `domeColor`'s world-swap semantics.
- Commit: `feat(downfall): re-hang the sky to the redesign`.
- Done-check: `grep customProgramCacheKey src/components/game/scene.tsx` shows bumped version
  keys for any changed shader; `grep lastShadowSnap` intact; each world's sky reads per
  design.md; veil dive still commits fully behind cover.

### Task 4 — Re-tone the terrain · UI-substantial
- `src/lib/terrain.ts` (band thresholds/tone rules in `faceColor`, palette consumption,
  snowline) and `src/components/game/chunks.tsx` (terrain material, cloud-shade shader
  constants); `src/lib/palette.ts` only if the surface treatment (roughness/flatShading)
  changes.
- Commit: `feat(downfall): re-tone the terrain to the redesign`.
- Done-check: the diff in `src/lib/terrain.ts` touches only `faceColor`/band/palette code —
  no `terrainHeight`, heightfield-matrix, or chord-grid changes; `grep BUILD_BUDGET_MS
  src/components/game/chunks.tsx` unchanged at 6; any changed cloud-shade GLSL bumps its
  `customProgramCacheKey` (`stream-terrain-cloudshade-v1` → `-v2`); streaming play-test
  holds ~60 fps; terrain bands match design.md on all 5 worlds.

### Task 5 — Pour the redesigned water · UI-substantial
- `src/components/game/water.tsx`: depth-band/foam/crest treatment, swell shader, skirt — per
  the design (per-world foam if Task 2 added the key).
- Commit: `feat(downfall): pour the redesigned water`.
- Done-check: `grep -n "RING.aperture" src/components/game/water.tsx` still guards the portal
  cutout; `grep -c "<mesh" src/components/game/water.tsx` still returns **2** (inner + skirt,
  no collider); any changed water-shader GLSL bumps its `customProgramCacheKey`
  (`downfall-lowpoly-inner-water-v5` → `-v6`); play-test from the outer ring shows no seam;
  each world's sea matches design.md.

### Task 6 — Re-skin props, dressing & ambient life · UI-substantial
- `src/components/game/props.tsx` (tree/rock/cloud/flora geometries & materials, sway shaders),
  `src/lib/chunks.ts` **streamed prop materials** (`streamPropMaterial` ~:946 and the tier-1
  silhouette trees' baked bark/crown tints ~:616–760 — the rings swap in view mid-glide, so
  their species/tints must match the re-skinned tier-0 exactly; materials only, never seeds or
  placement), and — only as the design requires — the small tint files `butterflies.tsx`,
  `fireflies.tsx`, `fish-splashes.tsx`, `land-puff.tsx`, `surf-wake.tsx`, `wade-ripples.tsx`,
  `wind-lines.tsx`. `src/lib/props.ts` placement stays seeded/deterministic; counts change
  only if the design says so.
- Commit: `feat(downfall): re-skin the props and ambient life`.
- Done-check: `grep -c "<instancedMesh" src/components/game/props.tsx` unchanged from the
  recorded baseline (**11** today — one per category); no `mulberry32`/seed changes in
  `src/lib/props.ts` or `src/lib/chunks.ts`; same-seed reload produces the same world; any
  changed sway GLSL bumps its `customProgramCacheKey` (`windcrag-flora-sway-v3` → `-v4`);
  scratch-vector discipline in any new `useFrame` code; **ring-seam tint continuity** —
  glide across a tier boundary and confirm tier-0 props and tier-1/2 silhouettes read as the
  same species/tint family mid-glide.

### Task 7 — Re-dress the pilot & aerial gear · UI-substantial (owner: full re-dress)
- `src/components/game/pilot.tsx`, `canopy.tsx`, `wingsuit.tsx` (materials + geometry per the
  design), `wind-lines.tsx` tint if the design changes it.
- Commit: `feat(downfall): re-dress the pilot and aerial gear`.
- Done-check: `git diff` shows **zero changes in `airborne.tsx`** (flight math untouched);
  any changed pilot material GLSL bumps its `customProgramCacheKey` (`skyfarer-lowpoly-v2-*`
  → `-v3-*`); play-test all four poses (freefall arch, hang-glide, wingsuit dive, grounded
  stride/surf) animate exactly as before in the new skin.

### Task 8 — Re-skin the landmarks · UI-substantial
- `src/components/game/pois.tsx` (all six Windcrag landmarks + the per-world builders
  `buildCanopyreachLandmarks`/`buildSunspireLandmarks`/`buildFrostfjordLandmarks`/
  `buildStarfallLandmarks`), with landmark tones in `src/lib/palette.ts` / per-world palettes.
- Commit: `feat(downfall): re-skin the world landmarks`.
- Done-check: landmarks silhouette-read from the descent on all 5 worlds; a glide-landing on a
  landmark deck still lands (colliders intact); world-jump rebuild disposes old geometry (the
  `water.tsx` cleanup pattern); placement stays deterministic; any changed POI shader GLSL
  bumps its `customProgramCacheKey` (`windcrag-poi-flags-v4`/`-falls-v4` → `-v5`).

### Task 8b — Re-skin the sky islands & tunnels · UI-substantial
- `src/components/game/sky-islands.tsx` and `src/components/game/tunnels.tsx` carry the two
  largest hardcoded color blocks outside the palette truth: the sky-islands' ~36-entry
  `const C` (~:30–65) plus per-world ternary hexes (`#852348`/`#215847`,
  `#06878a`/`#ffa929`/`#d24751`, `#579adb`/`#ce58e1`/`#ef6339`) and never-per-world
  `lantern`/`marble`/`plaster`/`terracotta`; the tunnels' `#6b442a`, `#523a2c`, `#7d5b46`,
  `#cfc2b2` (~:191, :632, :636, :640). Move every tone to palette truth (extend `WorldPalette`
  / `PALETTE` per the design in Task 2's schema) — geometry, layout, and seeds unchanged.
- Commit: `feat(downfall): re-skin the sky islands and tunnels`.
- Done-check: `grep -n "#[0-9a-fA-F]\{6\}" src/components/game/sky-islands.tsx
  src/components/game/tunnels.tsx` returns nothing; the `hash2`-driven layout diffs clean
  (no placement changes); **enclosed-space readability** — glide through a cave tunnel and
  past the sky-island decks on all 5 worlds: interiors and lantern/spore glow stay readable
  under the new (possibly darker) palettes.

### Task 9 — Re-skin the portal & jump veil · UI-substantial
- `src/components/game/portal.tsx` (Cloud-Ring; **move the hardcoded pool hexes
  `#234663`/`#41cad2`/`#fff2b2` to palette truth** or replace per design) and
  `src/components/game/world-jump.tsx` (cloud-bank shading, haze shader stops — tints from
  `palette.veil`).
- Commit: `feat(downfall): re-skin the portal and jump veil`.
- Done-check: `grep -n "COVER_T\|COMMIT_T\|REVEAL_T\|OPEN_T" src/components/game/world-jump.tsx`
  values unchanged at today's 0.48 / 0.78 / 1.72 / 0.55; dive the well — commit happens fully
  behind cover, reveal bursts on the new sky, heading/speed carry; pause mid-jump freezes the
  clock (menu-safe).

### Task 10 — Re-skin the HUD · UI-substantial (trivial if tokens-only)
- `src/app/globals.css` (the `--df-*` tokens), `src/components/game/hud.tsx` classes,
  `src/components/game/game-mount.tsx` loading line. The cluster keeps exactly: world name ·
  phase label · `{altitude} m · {speed} m/s`, amber < 50 m, `Esc` menu with controls.
  **Read `node_modules/next/dist/docs/` first** (AGENTS.md warning — this is Next 16.4 app code).
- Commit: `feat(downfall): re-skin the hud to the redesign language`.
- Done-check: `grep -n "altitude\|worldName\|PHASE_LABEL" src/components/game/hud.tsx` shows the
  same three-line information architecture; `grep -n "LOW_ALTITUDE" src/components/game/hud.tsx`
  still `= 50` (the amber < 50 m rule); contrast over each world's new sky meets the
  ratios in design.md's contrast table; `.df-world-name` cross-fade still rides the veil.

### Task 11 — Add the redesign postprocessing pass · UI-substantial (owner: dep allowed)
- Only if the design (and Q2) approves: `@react-three/postprocessing` (the one allowed new
  dependency) in `games/downfall/package.json`; composer in `src/components/game/scene.tsx`
  (or a small `src/components/game/postprocessing.tsx`); low-end fallback with a **hand-
  forceable degradation path** (query param or named constant — the done-check must be
  repeatable on any machine); adaptive disable on frame-time regression; interacts with the
  dpr clamp.
- Commit: `feat(downfall): add the redesign postprocessing pass`.
- Done-check: `package.json` gains exactly one dependency; build clean; with the fallback
  **forced via the query param/constant**, postprocessing disables and streaming still holds
  ~60 fps; the veil dive reads as a plunge, not a blown-out bloom wash; `npm install` succeeds
  from `games/downfall/`.

### Task 12 — Fall back gracefully without WebGL2 · edge case
- `src/components/game/game-mount.tsx`: detect WebGL2 context availability before mounting the
  scene; render a styled, static message in the HUD's design language instead of a blank
  canvas (three 0.186 requires WebGL2; today the mount just fails). Keep the detection
  additive and forceable (the done-check runs it via the browser's WebGL2 flag).
- Commit: `fix(downfall): fall back gracefully without webgl2`.
- Done-check: with WebGL2 disabled (e.g. Chrome `--disable-webgl2` or blocklist), the page
  shows the styled fallback and no console crash loop; with WebGL2 available, the fallback
  branch never renders and `git diff` shows the existing
  `dynamic(() => import("./scene"), { ssr: false, ... })` block untouched (purely additive).

### Task 13 — Align the dpr clamp with the perf budget · UI-trivial
- `src/components/game/scene.tsx`: the `dpr` array and its comment currently disagree
  (`[1.25, 1.75]` comment vs `[1.5, 2]` code) — set both to the design/perf-pass value stated
  in design.md (post-Task-11 measurement), comment truthful.
- Commit: `fix(downfall): align the dpr clamp with the perf budget`.
- Done-check: `grep -n "dpr=" src/components/game/scene.tsx` value matches the comment above it
  and design.md; play-test at the clamp bounds shows no shimmer regression on the shadow snap.

### Task 14 — Sync README & docs to the shipped look · backend
- `games/downfall/README.md`: art-direction paragraph, design-doc pointer
  (`.opencode/design/downfall-webgl-redesign/`), "Current state" line, and the tuning-knob
  summary of every new named constant block the redesign added (the `FLIGHT`/`DIVE` comment
  convention).
- Commit: `docs(downfall): update the readme for the redesign`.
- Done-check: `grep -n "downfall-webgl-redesign" README.md` returns the new design pointer; no
  stale "rev 4"/"warm late-afternoon" art copy remains; lint passes.

## Regression rules (carried into every task)

- **Procedural toon art only** — no textures, no model/audio files, no external assets;
  three.js primitives, merged geometries, vertex colors, shaders only.
- **Performance:** ~60 fps mid-range laptop (integrated GPU); one InstancedMesh per prop
  category; sliced chunk builds under `BUILD_BUDGET_MS = 6`; zero per-frame allocations in
  `useFrame` (scratch-vector discipline); quantized shadow anchor preserved; dpr clamped.
- **Determinism:** all placement stays seeded (`mulberry32`/hash patterns); same seed → same
  world. Re-skin tasks change colors/materials/geometry — never seeds or placement math.
- **Single color truth:** per-world values live only in `src/lib/worlds.ts`; world-0/character/
  landmark constants in `src/lib/palette.ts`; components read palette (grep-enforced).
- **Gameplay must not regress:** authored flight math (`airborne.tsx` untouched), mid-air mode
  switches never teleport/re-arm, analytic landing + chord-grid conventions (col-major j→x,
  i→z) untouched, camera free-look exactly as usable, every cosmetic `useFrame` clock
  pause-gated on `menuOpen` with `Math.min(delta, 1/20)` clamping.
- **HUD stays minimal:** world name · phase · altitude · speed, amber < 50 m, controls only in
  `Esc`. Styling may change; information architecture may not.
- **Staging discipline:** never `git add -A`. Stage exactly the files a task touched. The
  pre-existing untracked `.opencode/handoff.md` at the repo root (verified 2026-12-26;
  `git status --porcelain` shows nothing else) must never be committed by this loop;
  re-capture `git status --porcelain` before Task 2 to confirm the pre-existing set.
- **Next.js 16.4:** read `node_modules/next/dist/docs/` before touching app code
  (Tasks 10, 12).

## Edge cases the plan covers

- **Veil × new sky/postprocessing:** the world swap commits only behind a fully closed cover
  (`world-jump.tsx` timing untouched); new veil triples must still read as a cloud; bloom must
  not blow the plunge out (Task 11 check).
- **Shader-cache staleness:** three.js caches `onBeforeCompile` programs by
  `customProgramCacheKey` — changed GLSL without a bumped key silently renders the OLD look
  (no error). Every task touching a shader must bump its key (dome signatures, cloud-shade,
  inner water, flora sway, POI flags/falls, pilot materials — six keys exist today).
- **Pause safety for new animated shaders:** gate every new per-frame object-transform
  update on `menuOpen` (the `wind-lines.tsx`/Clouds/SkyBirds pattern); the shared
  `uWindTime` shader clock is deliberately ungated (pure function of time) — new shader
  uniforms may follow it, but any instance-matrix/position writes must pause; clamp
  delta after tab-restore.
- **Portal crossing:** portal pool hexes are world-0-hardcoded today — Task 9 moves them to
  palette truth; sun-disc eclipse-by-island depth test preserved (Task 3).
- **Low-end GPU / postprocessing fallback:** measured disable path, dpr interaction (Tasks 11,
  13) — integrated GPUs hold the frame budget or the effect drops. The degradation path must
  be **hand-forceable** (query param/constant) so the fallback is verifiable on any machine,
  not only on a weak GPU (same for the WebGL2 fallback via the browser flag — Task 12).
- **Prop-ring tint continuity:** tier-0 props re-skin while tier-1/2 silhouette trees in
  `src/lib/chunks.ts` keep baked tints — the rings swap in view mid-glide; materials must
  match species/tint families across the boundary (Task 6).
- **Enclosed-space readability under darker palettes:** cave-tunnel interiors and sky-island
  lantern/spore glows must stay readable if the new direction darkens worlds (Task 8b).
- **Browser without WebGL2:** graceful styled fallback (Task 12); today it's a blank fail.
- **Resize/visibility:** R3F owns resize; new clocks clamp delta (covered by pause rule).
- **HUD contrast on the new palette:** design.md carries a per-world contrast table (the
  `downfall-hud` rev-3 convention); Task 10 verifies against it.
- **Strict-mode/double-mount & world-jump rebuilds:** dispose geometries/materials on swap
  (the `water.tsx` cleanup pattern) for any new assets Tasks 3–9 introduce.
- **ACES/exposure coupling:** design.md pins exposure (Task 1) so Task 2's hexes land final;
  never tune exposure after the palettes without re-checking all 5 worlds.

## Resolved decisions (owner, 2026-12-26 — plan-gate question round)

1. **Art direction — designer's choice.** The designer studies the `.opencode/design/`
   references and proposes ONE direction (not a menu); the owner approves the mockup at the
   design gate (Task 1).
2. **Postprocessing — allowed.** `@react-three/postprocessing` (bloom/vignette; the one
   allowed new dep, with the hand-forceable low-end fallback). Task 11 is unconditional
   unless the approved design rules it out.
3. **Gear scope — full re-dress.** Pilot/canopy/wingsuit geometry + materials per the design
   (Task 7 runs in full; `airborne.tsx` stays untouched either way).
4. **World roster — RE-THEME the roster.** The five world identities may be re-concepted under
   the new direction (not merely re-skinned): the design doc defines each world's concept,
   palette, terrain params, and display name. Guardrails: determinism rules stay (same seed →
   same world), the chord-grid/analytic-landing conventions stay untouched, streaming
   budgets (`BUILD_BUDGET_MS`, tier structure) stay, and the cycle still works behind the
   veil (world swap at portal dive, fresh seeds per cycle).

## Verification plan

From `games/downfall/` after every task: `npm run lint && npm run typecheck && npm run build`
(zero new warnings vs the captured baseline — record the baseline output before Task 2), plus
the per-task greps/checks above, plus the play-test protocol (spawn → glide → dive → hover →
land → surf → jump → F redeploy → portal-well dive → next world; 5-world cycle for world-tied
tasks; integrated-GPU-class machine for perf claims). There is no test suite — the greps and
play-test notes are the functional checks.

## Review

After all tasks: code-reviewer round(s), then fix + re-review until APPROVED, then the owner
report (what changed, what to play-test, tuning knobs, world-by-world notes). **Scope the
reviewers to the redesign commits only:** `origin/main...HEAD` contains 177+ commits of prior,
deliberately tuned work that is out of scope. The orchestrator must hand the reviewer the
explicit range `<sha-of-commit-before-Task-2>..HEAD` (Task 1's design-only commit may be
excluded from code review; its artifacts were owner-approved at the gate) and repeat the scope
instruction on every round. Known pre-existing untracked work (`.opencode/handoff.md` at
the repo root) stays out of the review and out of every commit. Note for reviewers: this
game's rules live in the plan's
regression section (not the Python/backend checklist in their prompt) — palettes as single
color truth, determinism, perf budget, gameplay invariants.

## Risks

- **Palette schema extensions** ripple into all consumers — typecheck catches missing keys;
  land schema + consumers in the same commit (Task 2).
- **Exposure vs hexes:** a post-palette exposure change invalidates every tuned hex — pinned
  in the design doc (Task 1) to avoid a re-tuning cascade.
- **Postprocessing on integrated GPUs** — the fallback path is part of the task, not an
  afterthought; veil readability is an explicit check.
- **No test suite** — the chord-grid/landing/veil invariants are guarded by scoped diffs +
  play-test protocol, not automation; reviewers must verify the "untouched" lists (e.g. empty
  `airborne.tsx` diff in Task 7).
- **Broad staging accidents** on a 177-commit branch — per-file staging only; the untracked
  `.opencode/handoff.md` is never committed.
- **Backward compatibility:** none required beyond the game itself (no persisted state, no
  API), but world-jump/veil and analytic landing are the load-bearing behaviors to re-verify
  after every visual slice.
