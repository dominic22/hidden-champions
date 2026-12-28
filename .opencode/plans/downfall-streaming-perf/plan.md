# Downfall world-streaming performance

## Goal

Kill the loading freezes of the 3D world ("it lacks quite hard"): no synchronous
multi-second prime on load/world-jump, no per-patch frame hitch during streaming,
visible-first build ordering, and cheaper world-swap costs — while preserving the
exact-landing chord convention and the shipped look.

## Non-goals

- No Web Worker terrain builder this round (deferred; see open questions).
- No changes to art direction beyond the user-approved far-field levers
  (open questions 1/2/6 answered: tier-2 segments 16, dpr [1.25, 1.75],
  fog start 2100 — Task 7; fog later dropped by the user in favor of the
  concurrent agent's `[3800, 25000]`), no gameplay, terrain shaping math, or
  collider/registry/landing agreement changes.
- No changes to the world-content refactor that just landed at HEAD
  `ced0469` ("world adjstuments": guided-chutes → tunnel-aprons, radius
  tuning) beyond keeping this work compatible with it; a concurrent agent
  may commit more world-content work while this plan executes.

## Context — verified findings

All paths under `games/downfall/`. Cite symbols, not line numbers — the
user's in-flight refactor is now COMMITTED at HEAD `ced0469` (clean tree;
`CHUNK_RADIUS` is `[2, 3]`, `applyMainlandTunnelAprons` in terrain.ts);
lint + typecheck pass on it (re-verified 2026-12-24). A concurrent agent
is adjusting world CONTENT (terrain shaping, tunnels, sky islands, props)
and may commit while this plan runs — it does not touch the streaming
machinery; re-verify symbols at execution regardless.

- **The synchronous prime** — `src/components/game/chunks.tsx`, the
  `useLayoutEffect` keyed on `worldIndex`: after `recenter(...)` it runs
  `while (queue[0].tier <= 1) buildPatch(...)` synchronously — the whole
  tier-0/1 ring (25 full tier-0 chunks + 24 tier-1 chunks with the current
  radii) builds before the first frame. A tier-0 `buildPatch` costs ~13,600
  `terrainHeight` calls (see below) → the multi-second freeze on load and on
  every world jump. `buildPatch` is called only from this component (two call
  sites), so changing its API has no other blast radius.
- **The fake per-frame budget** — same file's `useFrame` drain:
  `if (built > 0 && performance.now() - start >= BUILD_BUDGET_MS) break;` — one
  patch ALWAYS completes per frame regardless of the 6 ms budget
  (`BUILD_BUDGET_MS = 6`). One tier-0 build ≫ 6 ms → a guaranteed hitch every
  frame the queue drains.
- **Per-patch build cost** — `src/lib/chunks.ts` `buildPatch`: tier-0
  (`TIER_SEGMENTS[0] = 64`) samples the 65×65 `physGrid` (4,225
  `terrainHeight`) AND a 65×65 visual `grid` at **identical sample positions**
  (same `x0 + j*cell` expression; `cell = physCell = 160/64` because
  `TIER_SEGMENTS[0] === COLLIDER_SEGMENTS === 64`) — the second fill is 100%
  redundant for tier 0 — plus ~3,969 jittered-position samples in the vPos warp
  loop, 8,192 × `faceColor`, and deterministic tree/boulder/crag scatter
  (~1,200 more `terrainHeight` worst case). `terrainHeight`
  (`src/lib/terrain.ts`) is a heavy max-composition (Windcrag + colossal
  massif + 3×3 island lattice) — ~5–20 µs/call near spawn.
- **Landing fallback** — `src/lib/terrain.ts` `terrainSurface`: iterates the
  registered `SurfaceGrid`s and **falls back to smooth `terrainHeight` outside
  registered grids**. Colliders span only the tier-0 ring, so the ring must
  lead the player; landing uses analytic `surfaceHeight`
  (`src/lib/sky-islands.ts`), not Rapier, so an un-built chunk degrades to the
  smooth curve (up to ~26 m off on sheer terraces) — never a crash.
- **Freefall gives time** — spawn is `SUMMIT.spawnPos` (y≈2998) with sink toward
  terminal velocity ⇒ tens of seconds of flight; horizontal glide speeds ⇒ a
  chunk crossing every few seconds enqueues only a column of patches. A real
  6 ms budget at 60 fps (360 ms/s) keeps the ring ahead of the player; the
  priority terms (tier-0 first, near first) preserve that at every speed.
- **Everything casts shadows** — `chunks.tsx`: `PatchMesh` sets `castShadow`
  for ALL tiers; `StreamCrags` too (tier-0 AND tier-1 groups render crags;
  tier-2 renders none). The SunRig shadow ortho box
  (`src/components/game/scene.tsx`, 75–220 m half-extent, `mapSize 4096`,
  fixed ~25° sun elevation, center glued to the player — no lag/smoothing) is
  ±220 m in LIGHT-space axes (`SUN_RIGHT` is horizontal, `SUN_UP` ≈ mostly
  world-Y): horizontal distance does NOT bound light-space offset — a patch
  320 m away down-sun sits only ~140 m off-axis and altitude differences shift
  it ±0.9 m per metre — so near terrain a tier-1 chunk CAN geometrically enter
  the box. In practice the huge patch bounding spheres (160 m chunks spanning
  0–2,200 m altitude → r up to ~1,100 m) defeat the shadow-pass frustum cull
  almost always: tier-1 AND tier-2 meshes (~170 draws, ~1.0 M vertices, mostly
  the 133 tier-2 tiles) are effectively always submitted and rasterize
  mostly-outside fragments. Their only genuine contribution: rare long
  golden-hour spire shadows reaching the near field.
- **Water swap cost & leak** — `src/components/game/water.tsx`
  `buildInnerWater`: 168×168 non-indexed grid, per-triangle 3 × `terrainHeight`
  = **~169k calls** (0.8–2 s) synchronously inside a `useMemo` on every world
  swap, behind the veil. The old `innerGeo` is never disposed on swap (GPU
  leak per world jump — `useMemo(() => buildInnerWater(world), [world])`, no
  cleanup anywhere in the component).
- **Camera state is outside React** — `src/lib/camera.ts` (`cameraOrbit`,
  `orbitOffset`) and `useFrame`'s `state.camera` give view direction without
  re-renders.
- **Scene constants** (current values; Task 7 changes fog start and dpr):
  `dpr={[1.5, 2]}`,
  fog `[haze, 3800, 25000]`, camera `far: 42000` — tier-2 tiles out to ~2 km
  are NOT fogged; pop-in there is at 0% fog.
- **Verify commands** (no test infra exists): `npm run lint`,
  `npm run typecheck`, `npm run build` — all from `games/downfall/`, all
  green on the current tree.
- **Pre-existing user changes** — the 6 formerly-uncommitted files
  (`src/lib/chunks.ts`, `src/lib/terrain.ts`, `src/lib/tunnels.ts`,
  `src/lib/worlds.ts`, `src/lib/sky-islands.ts`,
  `src/components/game/tunnels.tsx`) are COMMITTED at `ced0469` — no hunks
  ride along anymore. Tasks 1, 2 and 7 still edit `src/lib/chunks.ts`
  (Task 7 also `scene.tsx`); before each commit, re-check that concurrent
  world-content work hasn't touched the same files.

## Task breakdown

### Task 1 — `perf(downfall): reuse the tier-0 chord grid as the visual sample grid`

- **Files:** `src/lib/chunks.ts` (user refactor committed at `ced0469` —
  no uncommitted hunks left to protect; re-check for concurrent
  world-content commits before committing)
- **What/why:** In `buildPatch`, for tier 0 the visual `grid` and `physGrid`
  sample the same 65×65 positions with the same column-major convention
  (`grid[j*n+i]` ≡ `physGrid[j*physN+i]`; `n = physN = 65`). Skip the second
  4,225-call fill: alias `grid = physGrid` when
  `tier === 0 && seg === COLLIDER_SEGMENTS` (explicit guard so a future
  `TIER_SEGMENTS[0]` change can't silently alias mismatched grids); tiers 1/2
  keep their own fill. Output is byte-identical (same expression, same
  inputs); tier-0 builds get ~30% cheaper — which also shrinks the currently
  shipped hitch before Task 2 lands. The Laplacian/curv, warp, chord-snap
  (`sampleChordGrid`), `faceColor` macro-gradient, and the registry path are
  unaffected.
- **Classification:** backend
- **Done-check:** `npm run lint` + `npm run typecheck` + `npm run build` green
  from `games/downfall/`; in `buildPatch` the `terrainHeight(x0 + j * cell, ...)`
  visual-grid fill is gated to the non-aliased case (grep: the fill appears
  once, behind a guard that also requires `seg === COLLIDER_SEGMENTS` for the
  alias); `COLLIDER_SEGMENTS` untouched (64).

### Task 2 — `perf(downfall): slice patch builds across frames under a real budget`

- **Files:** `src/lib/chunks.ts` (see Task 1),
  `src/components/game/chunks.tsx`
- **What/why:** Convert `buildPatch` into a resumable builder:
  `startPatch(key, x0, z0, size, tier)` → an object with
  `step(deadlineMs): boolean /* true when finished */` and
  `finish(): PatchBuild` (+ free partials on discard). The sample loops
  (physGrid fill, visual-grid fill, vPos warp loop) process row batches per
  `step` — a row is ≤65 `terrainHeight` calls (~1 ms), so slices fit the
  budget; the cheap dependency-bound passes between them (curv Laplacian —
  needs the complete grid — and the index/quadMap pass — needs complete
  vPos) are each one step, no `terrainHeight`. The scatter passes
  (`scatterChunkProps`/`scatterChunkCrags` — candidate loops, batchable per
  candidate) come BEFORE the finalize tail, so the finalize tail
  (`toNonIndexed` + `computeVertexNormals` + color fill, ~24.6k verts ≈
  3–8 ms) plus `registerSurface` is truly the last single step inside
  `finish()`: today's `buildPatch` registers before scatter, but nothing in
  the build reads the registry, so registering after scatter is
  behavior-identical and guarantees a superseded builder can never leave a
  registered-but-not-live entry (the landing registry must never observe a
  half-built grid, nor outlive its build). In `chunks.tsx`'s `useFrame`: keep an in-flight builder ref;
  each frame advance it with the remaining budget, then start the next queued
  patch only if budget remains; on `finish`, `live.set` + `setVersion`. Delete
  the forced-completion rule (`built > 0 && ...` guard). The synchronous prime
  stays for this commit, driving `step` to completion in a loop (behavior
  identical to today, one commit boundary). Supersession: if a mid-build patch
  is no longer desired (recenter dropped it, worldIndex flipped, or the
  key's desired TIER changed — recenter re-queues the same `c<x>,<z>` key as
  tier-0 when the player nears a tier-1 patch, so supersession must compare
  tier, not just key), discard the builder and free partials. **Why not a worker:** Turbopack documents
  `new Worker()` support but there's no repo precedent, `terrain.ts` pulls
  THREE into the worker bundle, and the exact-landing convention requires the
  builder to sample the exact active world state — main-thread slicing
  achieves "no freeze" with zero bundler/integration risk. A worker remains a
  documented follow-up (open question 4).
- **Classification:** backend
- **Done-check:** lint/typecheck/build green; the drain loop contains no
  `built > 0 &&` forced-completion guard and `useFrame` never calls a
  blocking full-patch build (grep: `startPatch`/`step`/`finish` drive the
  drain); the prime still produces the identical patch set before the first
  frame; `TIER_SEGMENTS`/`COLLIDER_SEGMENTS` unchanged; the deadline is
  checked per row batch, not per patch (code assertion).

### Task 3 — `perf(downfall): stream the spawn ring instead of priming synchronously`

- **Files:** `src/components/game/chunks.tsx`
- **What/why:** Remove the `while (queue[0].tier <= 1) buildPatch/step(...)`
  loop from the mount/world-jump `useLayoutEffect` — the effect reduces to
  resetting anchor/skip flags + `recenter(spawn)`. With Task 2's real budget
  the ring assembles over the first seconds of the freefall, and world jumps
  stop freezing behind the veil. Keep `skipFirstRefresh` semantics (the first
  useFrame commits whatever exists, bumps the version once). Strict-mode
  cleanup extends to the in-flight builder (dispose live + retired, drop the
  builder and free partials) — the same cleanup path covers world-jump
  re-run, strict-mode remount, and final unmount mid-build. Landing safety:
  the tier-0-first/near-first priority keeps the ring leading the player at
  all speeds; `terrainSurface`'s smooth fallback covers any transient.
  **User-visible behavior change** (world streams in instead of freezing
  first) — flagged in open question 3.
- **Classification:** backend (user-visible loading behavior, not a
  component/layout change; accept/reject surfaced via open question 3)
- **Done-check:** lint/typecheck/build green; the `worldIndex` effect body
  contains no build call (grep: no `step(`/`finish(`/`buildPatch(` inside
  that `useLayoutEffect`); the queue still recenters on spawn and drains only
  from `useFrame`.

### Task 4 — `perf(downfall): build in-view patches first`

- **Files:** `src/components/game/chunks.tsx`
- **What/why:** "Load only visible things": replace the queue's shift-order
  pop with pop-time priority — each frame, linear-scan the queue (≤ ~200
  items, µs) for the best candidate: `tier` first; **within tier 0, pure
  near-to-far** (no visibility term — the tier-0 ring is the landing zone,
  and `terrainSurface`'s smooth fallback is up to ~26 m off on sheer
  terraces, so the chunk under the player must never wait behind in-cone
  neighbors when the camera pitches at the horizon mid-glide); within
  tiers 1/2, in-camera-cone before out-of-cone, then near-to-far. Compute
  the cone from `useFrame`'s `state.camera` (`getWorldDirection` into a
  module-scope scratch vector; center-vs-camera dot with a generous margin
  — the chase cam always looks at the player, so the player's own chunk is
  on-axis by construction) — `lib/camera.ts`'s orbit state needs no
  re-renders. Hysteresis is structural: started builds are never cancelled
  or restarted; only the not-yet-started tail reorders, so fast mouse
  orbits can't thrash. Off-screen patches still build eventually (the world
  must be complete for camera swings) — deferred, never starved.
- **Classification:** backend
- **Done-check:** lint/typecheck/build green; the pop selection code
  contains a camera-visibility term gated to tiers 1/2 (grep: a dot-product
  view test feeding the queue selection, with `state.camera` used in
  `useFrame`, tier 0 excluded from the visibility comparison).

### Task 5 — `perf(downfall): drop far-field shadow casting`

- **Files:** `src/components/game/chunks.tsx`
- **What/why:** `PatchMesh` gets `castShadow={build.tier === 0}` and the
  tier-1 crags group drops `castShadow` (tier-2 patches render no crags —
  a prop or split `StreamCrags` usage, either is fine). NOT provably
  invisible (see Context): the win is removing ~170 effectively-always-
  submitted draws and ~1.0 M vertices (133 tier-2 × 6,144 + 24 tier-1 ×
  6,144, at this task's point before Task 7 coarsens tier-2) — mostly
  tier-2 tiles — from the
  4096² shadow pass, at the accepted price that rare long golden-hour
  shadows from ≥320 m spires disappear. `receiveShadow` stays everywhere
  (keeps the look, negligible cost).
- **Classification:** backend
- **Done-check:** lint/typecheck/build green; `PatchMesh` renders
  `castShadow={build.tier === 0}` (grep); tier-0 `StreamTrees`/
  `StreamBoulders`/`StreamCrags` keep `castShadow` while the tier-1 crags
  path does not.

### Task 6 — `perf(downfall): sample water depth per vertex and dispose the swap geometry`

- **Files:** `src/components/game/water.tsx`
- **What/why:** `buildInnerWater` currently samples depth once per
  non-indexed triangle vertex — 3 `terrainHeight` calls per triangle,
  ~169k total (0.8–2 s) — inside the `useMemo` that
  re-runs on every world swap. The triangle vertices ARE the jittered grid
  vertices — sample the grid once (~28.5k calls, 5.9× cheaper) into a depth
  array during the position pass, and compute `d0/d1/d2` per triangle from
  it. Byte-identical output (same positions sampled once instead of thrice).
  Also dispose the previous `innerGeo` when `world` changes (it never is
  today — one ~56k-tri GPU buffer leaked per world jump; `outerGeo` is stable
  and stays). The remaining build stays synchronous behind the jump veil —
  acceptable; phasing it too is overkill. (Strict mode's dispose-then-reuse
  of the same geometry is safe: three.js re-uploads a disposed-but-still-
  referenced geometry on next render — dev-only, self-healing.)
- **Classification:** backend
- **Done-check:** lint/typecheck/build green; `buildInnerWater` contains
  exactly one `terrainHeight` call site (grep: the
  `SEA_LEVEL - terrainHeight(...)` expression appears once, in the vertex
  loop); `Water` disposes the previous inner geometry on world change
  (cleanup closes over the PREVIOUS geometry, not the new one).

### Task 7 — `perf(downfall): cheapen the far field (tier-2 lod, fog horizon, dpr cap)`

- **Files:** `src/lib/chunks.ts` (see Task 1),
  `src/components/game/scene.tsx`
- **What/why:** The user-approved far-field levers: *(a)*
  `TIER_SEGMENTS[2]` 32 → 16 (320 m tiles at 20 m cells; 20 = 4 × 5 m keeps
  border vertices aligned with the tier-1 lattice — 24 does NOT divide
  cleanly, 16 or 32 only): −75% far-field triangles, ~−70% tier-2 build
  cost (terrain samples drop 2,050 → ~514 per tile). Watch item: straddling
  tiles' coarse chords can float ~1–3 m above
  the fine chunk mesh on concave flanks where they overlap the ring band
  (today ≤1 m with 10 m cells) — smoke-check from altitude at the ring
  boundary; revert to 32 if it reads as ghost slabs. *(b)* DROPPED
  2026-12-24 (user decision during execution): the fog start stays at
  3800 — the concurrent world-content agent committed `[3800, 25000]` +
  `far: 42000` at `ced0469` as deliberate art tuning, and the plan's own
  analysis showed 2100 gains only ~0–2% haze at the tier-2 pop ring;
  the coarser tiles + in-view-first ordering do the softening. *(c)*
  `dpr={[1.5, 2]}` → `[1.25, 1.75]` —
  −23% pixels at the 2.0 → 1.75 top end (−31% at the 1.5 → 1.25 floor);
  slightly softer image.
- **Classification:** backend (constants; visual deltas user-approved)
- **Done-check:** lint/typecheck/build green; `TIER_SEGMENTS[0] === 64`,
  `[1] === 32`, `[2] === 16`; fog args unchanged at
  `[world.palette.sky.haze, 3800, 25000]`; `dpr` reads `[1.25, 1.75]`;
  the tier-2 segment comment block updated to match.

## Edge cases

- **World-jump re-prime mid-flight:** the `worldIndex` effect cleanup must
  drop the in-flight builder (free partials) alongside live/retired/queue —
  `terrainHeight` samples the ACTIVE world's module state, so a builder
  stepped across `commitWorldJump` would emit half-old/half-new-world
  geometry.
- **Strict-mode double mount:** cleanup disposes everything; the second
  mount re-queues from scratch (trivially correct once the prime is gone).
- **Queue supersession:** `live.current.has(d.key)` at pop AND in-flight
  cancellation when recenter drops a mid-build patch.
- **Tier change on a mid-build key:** recenter re-queues the same
  `c<x>,<z>` key with a DIFFERENT tier (tier-1 → tier-0 as the player
  approaches) — an in-flight builder for the old tier must be discarded
  even though the key is still desired; supersession compares
  (key, tier), never key alone. An in-flight builder is otherwise
  independent of the queue: recenter reordering must not restart it
  (structural hysteresis); only desire-loss discards it.
- **Registered-but-not-live registry leak:** `registerSurface` runs only
  inside `finish()` (Task 2) — a builder discarded mid-build must never
  leave a `SURFACE` entry behind; on world jump such a stale-world entry
  would serve old-world chords to `terrainSurface` until a same-key
  rebuild overwrites it (and `SURFACE` is only cleared via
  `disposePatch`/`unregisterSurface` of live builds).
- **Final unmount mid-build:** the `worldIndex` effect cleanup runs for
  final unmount too, not just re-prime/strict-mode — the builder discard
  lives there once and covers all three paths.
- **Cone priority vs the landing zone:** the visibility term applies to
  tiers 1/2 only (Task 4) — the chunk under the player must build before any
  in-cone far-field glamour; never extend the cone test to tier 0.
- **terrainSurface fallback coverage:** landing on a not-yet-built chunk uses
  the smooth curve (≤ ~26 m off on sheer terraces) — the priority terms keep
  the ring leading the player at all speeds; never shrink the tier-0 ring
  without re-deriving this.
- **First frame before any patch exists:** sky dome + sea skirt + HUD render
  immediately; terrain pops in over the first seconds (intended after Task 3).
- **Background tab / pause menu:** rAF throttling only delays streaming; the
  Chunks `useFrame` is intentionally NOT menu-gated (keep it that way).
- **Concurrent world-content commits:** the user's refactor is landed
  (`ced0469`) and a second agent commits world-content work concurrently —
  before each commit, re-verify that `src/lib/chunks.ts` /
  `src/components/game/chunks.tsx` hunks are this loop's alone.

## Open questions for the user

ANSWERED 2026-12-24 (plan gate): 1 → yes (tier-2 segments 16, Task 7);
2 → dpr [1.25, 1.75] (Task 7); 3 → smooth-and-partial accepted (Task 3 as
planned); 5 → superseded — the refactor landed at `ced0469` before this
loop started, so there are no uncommitted hunks to ride along; 6 → fog
start 2100 (Task 7).
REANSWERED 2026-12-24 (execution, Task 7): 6 → superseded — keep the
concurrent agent's fog `[3800, 25000]` (+ camera `far: 42000`); the fog
lever is dropped, Task 7 ships tier-2 segments + dpr cap only.
Still open:

4. Web Worker terrain builder as a follow-up (10× throughput; Turbopack
   worker support documented but no repo precedent; needs identical
   world-state sampling for the chord convention) — wanted if settle-time is
   still too slow? (Deferred; revisit after the smoke test.)

## Verification plan

Per touched area, from `games/downfall/`:
- All tasks: `npm run lint`, `npm run typecheck`, `npm run build`.
- Code-level assertions listed per task (grep-verifiable, no test infra
  exists).
- Manual smoke (user): initial load shows the world assembling during the
  freefall with no multi-second freeze; sustained jumpsuit flight shows no
  per-chunk hitch; a world jump reveals without freezing; shadows on nearby
  terrain unchanged AND the near field at golden hour on the massif shows no
  missing shadows that read as wrong (Task 5 trades away rare long spire
  shadows from ≥320 m); shoreline foam bands unchanged after Task 6.

## Risks

- **Exact-landing convention:** Tasks 1–3 touch the builder around the
  `COLLIDER_SEGMENTS=64` chord grid and the registry; the plan keeps the grid
  source and `registerSurface` path byte-identical — any behavior delta in
  `terrainSurface` over registered grids is a blocker.
- **Slicing regressions:** a stepwise builder is the riskiest refactor here;
  it's staged AFTER the cheap win (Task 1) and BEFORE the prime removal
  (Task 3) so each commit is independently shippable and verifiable.
- **Baseline drift:** the user's refactor landed at `ced0469` and a
  concurrent agent commits world-content work; re-verify symbols (not line
  numbers) at execution.
- **No migrations, no API/breaking changes, no secrets involved.**
