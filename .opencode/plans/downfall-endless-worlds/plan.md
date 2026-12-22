# Endless archipelago & the Cloud-Ring world jump (`downfall-endless-worlds`)

## Goal

Ship the `.opencode/design/downfall-worlds/` concept: **falling is travel** across an
endless world. Three shipped outcomes in `games/downfall/`:

1. **Endless archipelago** — the world no longer ends at Windcrag's sea. Deterministic
   islands stream in on a lattice across an open turquoise sea while you glide;
   terrain is chunk-streamed around the player (new parts of the world load while
   flying; old parts unload behind).
2. **The Cloud-Ring portal** — a colossal stone-and-gold ring in the sea lane south of
   Tinker Cove (always active; the coin gate is a later step). Dive through the
   aperture to jump worlds.
3. **Five worlds** — Windcrag (world 0, the authored island) + the design roster
   **Canopyreach** (jungle), **Sunspire** (desert), **Frostfjord** (snow→water),
   **Starfall** (twilight), each a distinct terrain shape, palette, sky, fog, water and
   tree tint; the cycle repeats with fresh seeds. The jump is the approved 3-beat
   cloud-veil handoff: veil in (~0.55 s) → world swap behind the curtain → veil out,
   HUD stays mounted, heading/speed/aerial state carry through, altitude resets to the
   342 m spawn.

User-confirmed scope (2026-12-22): endless archipelago (not one landmass) · Windcrag +
the 4 design worlds cycle · always-active ring (no coin gate yet).

## Non-goals

- Coins/progression (the ring's dormant→awakened states), audio, thermals/stamina,
  save games, touch/gamepad, shadows/postprocessing.
- Authored bespoke geometry per world (castle/jungle/desert landmarks from the concept
  art) — worlds differ by seeded terrain parameters + palette + mood; bespoke
  landmarks are future work.
- The flight-attitude domain (`FLIGHT` bank/pitch, pilot poses, canopy sway spring,
  `wingsuit.tsx` membrane geometry) — parallel-work ground rule; this plan's
  `airborne.tsx` edits are surgical around the jump/portal logic only.
- Anything outside `games/downfall/` (plus this plan file).

## Context (verified on the live tree)

- **Parallel work in flight:** uncommitted `airborne.tsx` (WindLines wiring),
  `canopy.tsx`, `wingsuit.tsx` rewrites by the user. Never revert or reformat them;
  my `airborne.tsx` edits build on the live tree and keep those lines. Commit
  `3f0f049` shipped a typecheck-breaking typo in `pilot.tsx:718` (`legR` guard passes
  `legL.current`) — fixed as Task 0 so every later commit can be verified green.
- **Load-bearing conventions:** Rapier heightfield matrix is column-major `j → x,
  i → z` (`terrain.tsx` comment + `terrainSurface`); analytic landing must sample the
  same piecewise-linear chords as the collider/mesh, not the smooth `terrainHeight`
  curve (up to ~26 m divergence on sheer terraces — fix `697d314`). The chunk system
  must preserve both exactly.
- **Terrain:** `terrainHeight` is authored Windcrag (S-canyon, terraces, crags) with
  island falloff to −16 beyond r ≈ 257–279. `SURFACE_GRID` (257² samples) is built at
  module load for `terrainSurface`. `faceColor` reads module-scope `C` colors from
  `PALETTE`.
- **Scene:** dome stops/fog/lights/water read `PALETTE` (Windcrag only). Water =
  detailed inner mesh ±360 m (depth-tinted via `terrainHeight`, sea level 2.4) + flat
  skirt to ±2800. Sky islands at fixed world coords (decks ≥ 166 m; generic island
  peaks are capped below them). Props: module-load authored scatter (world-0 terrain
  truth) + instanced meshes; geometries reusable.
- **Store:** `worldName` already flows to the HUD; `phase` handoffs (`land`,
  `enterAir`) mount the grounded/airborne controllers. `playerTracking.pos` is the
  streaming anchor.
- **Airborne:** authored math controller; bounds clamp `WORLD.size/2 − 20`; landing
  check `pos.y − surfaceHeight < 2`. Portal detection slots in after integration,
  before the landing check.
- **HUD:** DOM overlay (`hud.tsx`) over the canvas — the veil curtain mounts there,
  1:1 with the approved `mockup.html` (rushing faceted cloud SVG + gradient, 400 ms
  opacity fades, per-world veil tint, HUD cluster stays mounted on top).
- **Design data:** per-world palettes/swatches and veil gradients come from
  `.opencode/design/downfall-worlds/mockup.html` (`worlds[]` script block + swatch
  chips); transition beats 0 → 0.32 → 0.95 → 1.42 s.
- **Verify:** `cd games/downfall && npm run lint && npm run typecheck && npm run build`
  after every task; grep done-checks from `games/downfall/src`. No unit tests exist.

## Task breakdown

One conventional commit per task, verified green before committing.

### Task 0 — `fix(downfall)`: jumpsuit right-leg animation typo

- `pilot.tsx:718`: `reachLimb(legL.current, …)` inside the `if (legR.current)` guard →
  `reachLimb(legR.current, …)`. Done: `npm run typecheck` exits 0.

### Task 1 — `docs(downfall)`: record this plan

- Commit this file.

### Task 2 — `feat(downfall)`: five-world roster and per-world palettes

- **Files:** new `src/lib/worlds.ts`; `src/lib/terrain.ts` (faceColor palette
  plumbing only).
- `WorldDef`: name, terrain-shape params `{peak, plateau, ridge, canyon, summit,
  snowLine}` + seed, terrain color overrides, sky stops + haze, water colors, lights,
  veil gradient stops, tree tints. `WORLDS = [windcrag, canopyreach, sunspire,
  frostfjord, starfall]`; `worldFor(index)` resolves `WORLDS[index % 5]` with
  `seed += index` (fresh terrain every cycle). Module state `setActiveWorld(index)`
  (idempotent) + `getActiveWorld()`; `faceColor`'s `C` rebuilt on switch (Windcrag
  values byte-identical at index 0).
- Palettes from the design swatches (jungle greens/temple stone, red sandstone/dune
  gold, glacier/basalt/lagoon, dusk indigo/maple/crystal); veil gradients from the
  mockup's `veilBg` values.
- Done: typecheck/lint/build green; world-0 visuals unchanged (no consumer changes
  yet).

### Task 3 — `feat(downfall)`: endless archipelago height function

- **Files:** `src/lib/terrain.ts`, `src/components/game/terrain.tsx`.
- `SEA_FLOOR = −2.5` (wading-depth seabed; replaces the −16 falloff target — "no fail
  state" wading like the flooded riverbed). `terrainHeight(x,z) = max(seabed,
  originIsland, lattice islands in the 3×3 cell neighborhood)`:
  - origin island = authored Windcrag formula (world 0) or the generic seeded island
    (worlds > 0), centered ≈ origin, radius ≤ 270 (keeps the (46, 306) ring lane and
    the y ≥ 166 sky-island decks clear);
  - lattice: 720 m cells, jittered centers (±64), radius 210–300, ~72% occupancy,
    per-cell seeded shape (massif + rim crags + summit + S-canyon carve + terraces +
    shore falloff), scaled by the active `WorldDef.terrain` params; per-cell params
    memoized in a Map;
  - generic peaks ≤ 150 m (under the floating decks).
- `terrainSurface` → `SurfaceGrid` registry (`registerSurface` / `unregisterSurface`,
  keyed grids with `{x0, z0, cell, n, heights}`); interpolation math unchanged;
  smooth-curve fallback outside registered grids. `SURFACE_GRID` module-load precompute
  deleted (load-time win). `terrain.tsx` registers its existing 257² grid on mount /
  unregisters on unmount (interim commit keeps chord-exact landings).
- Done: build green; Windcrag island byte-identical inside r < 279; terrain beyond the
  falloff is ≥ −2.5 and shows neighbor island slopes at the old mesh's far edge
  (teaser, replaced next task); landing on Windcrag still samples chords
  (`grep SURFACE_GRID src/lib/terrain.ts` → only registry comments).

### Task 4 — `feat(downfall)`: chunk-streamed endless terrain

- **Files:** new `src/lib/chunks.ts`, new `src/components/game/chunks.tsx`; delete
  `src/components/game/terrain.tsx`; `src/components/game/scene.tsx` (mount swap);
  `src/components/game/props.tsx` (export shared geometries/material).
- `CHUNK = 160` m; tiers by chebyshev chunk distance from the player chunk:
  d ≤ 2 → 64 seg (2.5 m cells) + `HeightfieldCollider` + surface registration +
  per-chunk props; d ≤ 4 → 16 seg; d ≤ 7 → 4 seg (~1.2 km radius, inside the 2100 m
  fog). ~169 meshes.
- `buildChunk(cx, cz, tier)`: sample the (n+1)² grid once, displace the plane, flat-
  facet + `faceColor`, and (full tier) build the col-major heights matrix and a
  deterministic tree/boulder scatter (per-chunk seed; accept rules like `lib/props`;
  skipped on world 0's origin island where the authored scatter lives).
- Streaming manager: `useFrame` tracks `playerTracking.pos`; on chunk-crossing,
  recompute the desired set, dispose out-of-range builds (geometry dispose + surface
  unregister), queue missing/same-tier rebuilds (full first, then mid, then far);
  build with a ~7 ms/frame budget; `useLayoutEffect` prime (FULL+MID around the
  spawn chunk) on mount and world change — idempotent under React strict mode.
- Per-chunk props: one instanced mesh per type per chunk (shared geometries from
  `props.tsx`, per-world tints) + one fixed Rapier body per chunk (trunk cylinders,
  boulder cuboids).
- Done: build green; `grep -r "terrain.tsx" src` empty; no `SURFACE_GRID`-style module
  precompute; the old single-mesh terrain and heightfield are gone.

### Task 5 — `feat(downfall)`: cloud-ring portal and world-jump state

- **Files:** new `src/components/game/portal.tsx`, new
  `src/components/game/world-jump.tsx`; `src/lib/store.ts`, `src/lib/worlds.ts`
  (RING constant), `src/components/game/airborne.tsx`,
  `src/components/game/scene.tsx`, `src/components/game/water.tsx`,
  `src/components/game/props.tsx`.
- Store: `worldIndex` / `worldName`; `jump {active, veil, toWorld, respawn}` with
  actions `beginWorldJump` / `commitWorldJump` / `revealWorldJump` / `endWorldJump` /
  `consumeRespawn`. `commitWorldJump` sets index+name, calls
  `worlds.setActiveWorld`, raises `respawn`.
- Portal: colossal ring at `(46, 34, 306)`, aperture r 24, plane normal +z — plinth
  from the seabed, 12 stone arc blocks, brass rune studs, two transparent swirl discs
  + rotating gold needles, a gold light-ribbon up to y ≈ 318 (`fog:false`, additive,
  the high-altitude landmark). Swirl rotation keeps running during pause (the
  windmill precedent). No colliders (flight is authored math; the ring is a fly-
  through gate).
- Airborne: after integration — plane-crossing detection inside the aperture →
  `beginWorldJump` (gated on `!jump.active`); while `jump.active`: skip portal,
  landing and bounds checks (the veil owns the frame); on `respawn`: reposition to
  the spawn point, heading/speed/phase carry, consume the flag. Bounds clamp
  ±300 → ±2400 (dome safety).
- `WorldJump` driver (inside Canvas): pause-gated `useFrame` clock — t 0.55 →
  `commitWorldJump`, t 1.35 → `revealWorldJump`, t 1.75 → `endWorldJump`.
- Scene reacts to `worldIndex`: dome colors rebuilt (`useMemo [worldIndex]`), fog
  args, hemisphere/sun/bounce colors, `Water` inner rebuild + per-world water colors,
  `Props` authored scatter gated to `worldIndex === 0` (Clouds always).
- Done: build green; dive through the ring swaps world name/palette/terrain with the
  swap-behind-the-veil timing (visible pop until Task 6's curtain lands).

### Task 6 — `feat(downfall)`: cloud-veil transition curtain

- **Files:** `src/components/game/hud.tsx`, `src/app/globals.css`.
- The mockup's veil, 1:1: full-viewport curtain under the HUD cluster (cluster stays
  mounted — design "HUD continuity"), per-target-world radial gradient + the rushing
  faceted cloud shard / wind-needle SVG (CSS `@keyframes` in `globals.css`, 900 ms
  linear infinite), 400 ms opacity fades driven by `jump.veil`; world-name line
  cross-fades on `worldName` change.
- Done: build green; the world swap is fully occluded by the curtain; HUD text stays
  readable on top.

### Task 7 — `docs(downfall)`: endless worlds and the portal loop

- README: "What's playable today" + project layout + next steps (coin gate on the
  ring; bespoke per-world landmarks; audio).

## Edge cases handled

- Chunk-corner LOD T-junctions: tier segment counts divide (64/16/4); cracks stay
  sub-metre on cliffs, fog-softened beyond 240 m; colliders only span the uniform
  full-res ring (no physics seam).
- Landing beyond the collider ring: analytic mount + the ring re-centers on the new
  player chunk within a few frames (ecctrl tolerates the gap; the shipped
  "depeneration on mount" acceptance covers residual clips).
- Sea landing: seabed −2.5 + sea level 2.4 → waist-deep wading (no fail state).
- Strict-mode double effects: prime rebuilds from scratch; `setActiveWorld`
  idempotent.
- `props.ts` module-load scatter runs with world 0 active (import order guarantees
  the authored terrain truth).
- Portal re-trigger: gated on `!jump.active`; the respawn point is 300+ m from the
  ring plane.
