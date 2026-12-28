# LLM Prompt — Downfall: motion polish & world richness

> **How to use:** feed everything below the line to your coding LLM/agent while
> it has this repository open (it needs read/edit access to `games/downfall/`).
> Parts A and B are independent workstreams — you can also split them into two
> separate runs if you want each one focused.

---

You are a senior gameplay engineer and 3D art director working on **Downfall**,
a relaxing, Breath-of-the-Wild-inspired browser gliding game in this repository
(`games/downfall/`). The owner's feedback, verbatim:

1. "Improve the **motion** of our game" — it does not *feel* good enough yet.
2. "The **landscape and world** are looking very empty and amateur" — the
   world must read as hand-crafted and alive, not as a tech demo.

Your job: first audit the current state (read the files listed below), then
implement improvements in the two workstreams below, in priority order. Work
**additively** — the existing systems are deliberate and heavily tuned;
understand them before touching them. Prefer small, well-commented changes in
the codebase's existing style (long explanatory comments referencing design
decisions) over rewrites.

## Context — what the game is

- **Pitch:** you spawn at ~3,000 m, step off a launch plank, and glide (or
  freefall / wingsuit-dive) down through floating sky-islands, cave tunnels,
  and waterfalls onto an endless archipelago. Falling is travel. Five cycling
  worlds (Windcrag, Canopyreach, Sunspire, Frostfjord, Starfall) swap behind a
  cloud veil via a portal well. Relaxing lofi tone, no combat, no timers.
- **Art direction:** bright toon-shaded procedural low-poly — NO textures, NO
  external models or assets. Flat facets, readable silhouettes from altitude,
  warm golden-hour light, per-world palettes. Reference images:
  `.opencode/design/*.png` and design docs in `.opencode/design/downfall-*`.
- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind 4 · three.js 0.186
  + React Three Fiber 9 + drei 10 + Rapier (`@react-three/rapier`) + zustand.
  The scene is client-only (`game-mount.tsx`, `ssr: false`).
- Read `games/downfall/README.md` first — it is accurate and explains the
  design philosophy (authored-not-simulated flight, "the world is the UI",
  analytic landing).

## Key files (read before writing anything)

| Area | Files |
| --- | --- |
| Flight (glider/freefall/wingsuit) | `src/components/game/airborne.tsx` (all tuning in `FLIGHT`, `FLARE`, `FLOAT`, `DIVE`, `WING_BANK`, `CANOPY_*`) |
| Ground movement + surf | `src/components/game/character.tsx`, `src/lib/ground.ts`, `src/lib/slide.ts` |
| Character animation | `src/components/game/pilot.tsx` (procedural walk/run/surf + 3 aerial poses), `canopy.tsx`, `wingsuit.tsx` |
| Camera | `src/components/game/camera-rig.tsx`, `src/lib/camera.ts` (mouse-orbit, boom collision cast, `PHASE_HOME`) |
| World terrain | `src/lib/terrain.ts` (analytic height + `faceColor`), `src/lib/chunks.ts` (tier 0/1/2 streaming, sliced builds, per-chunk scatter) |
| Props & landmarks | `src/lib/props.ts` (authored world-0 scatter), `src/components/game/props.tsx` (instanced rendering + GPU flora sway), `components/game/pois.tsx` (6 Windcrag landmarks), `sky-islands.tsx` |
| World definitions | `src/lib/worlds.ts` (5 palettes + terrain params + `RING`), `src/lib/palette.ts` |
| Scene / light / water / VFX | `src/components/game/scene.tsx` (dome, fog 1600–14000 m, SunRig, dpr [1.5,2], ACES), `water.tsx`, `wind-lines.tsx`, `surf-wake.tsx` |
| State | `src/lib/store.ts`, `src/lib/player.ts` (per-frame tracking channel) |

(All paths relative to `games/downfall/`.)

---

## PART A — Motion & game feel

Current baseline is solid in places (cadence-calibrated walk cycle, coyote
time + jump buffering, canopy deploy/catch animation, speed-aware shadow
frustum), but the following beats are missing or weak. Implement in this
order; each item is one commit if possible.

### A1. Landing impact beat (highest priority)

Right now touchdown is a silent teleport between systems: `airborne.tsx` calls
`store.land(...)` and the grounded character mounts at the point. Nothing sells
the arrival.

- Add a **landing recovery**: a short (≤ 0.4 s) knee-compression + weight settle
  on the pilot (extend `pilot.tsx`'s grounded pose mixing — it already blends
  `air` → stride, add a `landT` squash channel driven from the landing sink
  speed captured in `store.land`), scaled by vertical impact speed.
- Add a **camera dip**: a one-shot, quickly-recovering offset (a damped spring
  impulse) in `camera-rig.tsx` proportional to sink speed at touchdown.
- Add **dust/spray VFX**: a small instanced-mesh puff (the `wind-lines.tsx`
  single-InstancedMesh pattern — 1 draw call, zero allocations) tinted per
  surface (meadow dust, sand, snow, sea spray when landing below `SEA_LEVEL`
  + wading).
- Soft **landing roll** for hard landings (sink > ~10 m/s): the pilot pose
  plays a tucked roll-flavored blend. Cosmetic only — never physics.

### A2. Flight feel — banking, speed, and camera coupling

The craft's visible bank is tiny (`FLIGHT.gliding.bank = 0.12`, body only) and
the camera never participates. At cruise the glide should *carve*.

- **Bank the craft into turns** harder (raise body bank, keep the carve-on-
  canopy `WING_BANK` and its sway spring), and add a **camera roll fraction**
  (e.g. 15–25% of the bank, eased) so the horizon tilts into the turn like
  BotW/Journey. Keep it subtle — this is a relaxed game. Orbit free-look must
  still work at every yaw.
- **Speed-scaled camera**: stretch the boom and FOV with `playerTracking
  .moveSpeed` (e.g. boom +0–3 m and FOV +0–8° from cruise 13.5 → dive 42+ m/s),
  eased with the existing `k` smoothing. Add a very slight high-speed
  **buffet shake** (amplitude ∝ dive blend × speed², small — 2–4 cm) on the
  camera anchor during hold-Space dives.
- **Velocity look-ahead**: aim the camera anchor slightly ahead of the player
  along the horizontal velocity (a metre or two, speed-scaled, eased) so
  fast flight reads as forward intent instead of a chased dot.
- **Wind lines**: raise density/intensity scaling (currently max 14 instances)
  with speed, and fade them in harder on the dive. Keep the single
  InstancedMesh.

### A3. Takeoff & mode-change beats

- **Jump anticipation**: a tiny crouch (2–3 frames) before takeoff from a
  stand, and a **one-frame+ stretch** leaving the ground; on landing-to-jump
  chains keep it snappy (never slow the player).
- **Canopy open from the ground** (`F` deploy) already carries run speed — add
  a visible **two-step beat**: a hop (already implicit) plus a brief pitch-up
  of the craft while the canopy scalar unfurls, so the deploy reads as
  "wing catches air" rather than "hover on".
- **Hover (hold S while gliding)** should get a subtle pendulum sway (already
  exists on the canopy idle) plus a slight nose-up attitude so it reads as a
  brake, not a freeze.

### A4. Ground motion polish

- **Footstep puffs** on run (reuse the A1 dust instanced mesh, throttled).
- **Wading**: when `pos.y` is near/below `SEA_LEVEL`, spawn gentle ripple rings
  + slow the pace slightly; splash spray on landing in water.
- **Surf** already has momentum/carve/tricks — add a **spray wake** intensity
  curve with speed (check `surf-wake.tsx`, it may already have one; tune it)
  and a light speed-line VFX at top speed (26 m/s).
- Tune (don't rebuild) the freefall flail in `pilot.tsx`: damp the sinusoidal
  limb flailing as sink approaches terminal so it reads as airflow-stabilized,
  not puppet windmilling.

### A5. Rules that must not break (regression checklist)

- Flight stays **authored transform math** — no Rapier body for the craft.
- Mid-air mode switches must never teleport or re-arm the controller.
- Cosmetic frames stay **pause-safe** (menu-open behavior preserved).
- The analytic landing / collider / visual **chord-grid agreement**
  (column-major j→x, i→z) is load-bearing — do not disturb conventions in
  `lib/chunks.ts` / `lib/terrain.ts`.
- Camera free-look (mouse orbit) must remain exactly as usable; bank/roll is
  additive on top, zeroed when orbiting.
- HUD stays minimal (altitude · speed · world name only).

---

## PART B — World richness (fix the "empty" look)

Honest diagnosis from the code, for grounding:

- **Streamed islands are sparse.** A 160 m tier-0 chunk scatters at most
  **36 trees + 16 boulders + 14 crags** (`scatterChunkPropsSteps` /
  `scatterChunkCragsSteps` in `lib/chunks.ts`). Tier-1 chunks (the ±560 m
  mid-range ring) get **crags only — no trees**. Tier-2 tiles (out to ~2 km)
  get **nothing**. So every island beyond the home island is a bare rock cone.
- **The meadow flora is thinner than designed.** `lib/props.ts`'s header
  promises "2,200 grass tufts & 640 wildflowers" but the loops cap at
  **280 tufts / 55 flowers**, and only near slope breaks — the big emerald
  meadows are visually empty.
- **Trees are rigid.** Grass/bushes/reeds have GPU wind sway
  (`floraMaterial` in `props.tsx`), but the **canopy trees do not sway at
  all** — a large share of the visible world is perfectly still.
- **Ambient life is fixed.** 51 birds in 6 authored flocks pinned around
  Windcrag's mountain, 130 clouds, no other creatures. On worlds 1–4
  those flocks still circle the same fixed spots. (The clouds already
  drift slowly — `CLOUD_DRIFT = 0.45` m/s along −x with a wrap — the
  gap is variety: one uniform drift speed and direction for all 130.)
- **Atmosphere is flat:** a static gradient dome, no sun disc, no cloud
  shadows, no ambient particles (pollen/leaves/fireflies), no stars for
  the twilight world, no postprocessing.
- **Only Windcrag has landmarks** (6 POIs). Canopyreach, Sunspire, Frostfjord
  and Starfall have zero — those worlds are pure terrain.

### B1. Density pass on the streamed world (highest priority)

- Raise tier-0 scatter budgets meaningfully (aim ~3–4× trees per chunk, tuned
  against frame time) and make counts **per-world** (jungle dense, desert
  sparse-but-dramatic). Keep determinism and the sliced build steps — respect
  the **~6 ms/frame build budget** (yield as often as needed).
- Give **tier-1 chunks instanced tree silhouettes** (a simplified canopy mesh
  is fine — few triangles, per-world tint, no colliders), so mid-range islands
  read alive from the glide, where the game is played most. (The tier-1 ring
  is up to ~2 dozen patches — measure against `desiredSet`, not a fixed 16.)
- Add **shore dressing** on streamed islands: reeds/palms/rock clusters along
  the waterline band (terrain height between ~0.5–4 m), foam-friendly.
- Fix the meadow flora deficit: bring `lib/props.ts` grass/flower counts up
  toward the design intent (thousands of tufts, hundreds of flower clusters),
  using instanced rendering + the existing sway material. Watch draw calls —
  one InstancedMesh per category, one shared geometry.

### B2. Make the world move (cheap life)

- **Wind sway for trees**: extend the GPU sway shader to tree canopy instances
  (vertex shader offset by `uWindTime`, amplitude baked per-instance or via
  instance scale) — the single biggest "alive" win for the cost.
- **Drifting clouds**: give the existing cloud instances varied
  world-space drift (per-cloud speed/direction from the seeded scatter,
  wrapping around a radius; still one instanced draw call — a slow
  uniform drift already exists, add variety to it).
- **Birds everywhere**: replace the fixed 6 flocks with a deterministic
  per-chunk/per-island ambient system (small flocks that wheel near the
  player's vicinity, per-world tint/size), or at minimum re-seed flock
  positions per world. Birds add motion to every horizon.
- **Water life**: subtle jumping-fish splashes near shores; fireflies for
  Starfall/Canopyreach dusk moods; butterflies over meadows on the home
  island. All instanced, all tiny.

### B3. Atmosphere & depth cues

- **Sun disc + glow** on the dome in the sun's direction (a simple billboard
  or dome vertex-color boost), per-world tint from `palette.lights`.
- **Cloud shadows**: a large soft noise blob texture-free — e.g. a low-opacity
  moving darkening in the terrain material (`onBeforeCompile`, world-space
  sine/noise) is acceptable; keep it subtle and cheap.
- **Per-world sky extras**: stars + a moon or ringed planet silhouette for
  Starfall's twilight; heat shimmer bands for Sunspire; aurora hint for
  Frostfjord. One feature each, dome- or shader-level, no geometry cost.
- **Optional postprocessing**: subtle bloom + vignette via
  `@react-three/postprocessing` — flag it as the one allowed new dependency,
  keep it light and behind the existing perf profile (integrated GPUs must
  hold ~60 fps; drop it if frame time regresses).

### B4. Landmarks for the other four worlds

The README's "Next steps" already asks for this: give each world 2–3 bespoke
authored POIs in the existing `pois.tsx` pattern (merged low-poly geometry,
world palette tints, landable/decorative). NOTE (reviewer): `landmarkCragMask`
in `lib/terrain.ts` only exists for Windcrag's `windcragHeight` — worlds 1–4
build on the generic `originIslandParams`/`genericIslandHeight` islands, so
their landmarks must **sample `terrainHeight` at build time** (positions
cannot be authored as world-0 constants) and `Pois` must **rebuild per
`worldIndex`** (it currently `useMemo`s once and returns null for
worldIndex !== 0):

- **Canopyreach (jungle):** world-tree temple, rope-bridge canopy walk.
- **Sunspire (desert):** turquoise-domed bazaar, obelisk avenue.
- **Frostfjord (snow/lagoon):** stilt-village lagoon, ice arch gate.
- **Starfall (twilight caldera):** lantern bridges, crystal spire garden.

Place them deterministically on each world's origin island; they should be
visible from the descent (silhouette-readable from ~1–2 km).

### B5. Constraints for Part B

- **Procedural toon art only** — no textures, no model files, no audio files.
  Everything from three.js primitives, merged geometries, vertex colors.
- **Performance budget:** ~60 fps on a mid-range laptop (integrated GPU).
  Keep single InstancedMesh per prop category per chunk; keep the sliced
  chunk build under ~6 ms/frame; no per-frame allocations in `useFrame`
  (the codebase's scratch-vector discipline); watch total draw calls.
- Deterministic, seeded placement everywhere (existing `mulberry32`/hash
  patterns) — same world seed must always produce the same world.
- Keep the per-world palette system (`lib/worlds.ts`) as the single source of
  color truth — no hardcoded Windcrag colors in new systems.

---

## Working method & definition of done

1. Start by reading `README.md` and the files in the table above. Write a
   short audit (max 20 lines) of what already works well so you don't redo it
   — several of these systems are carefully tuned and shipped.
2. Implement in priority order (A1 → A2 → A3 → A4, B1 → B2 → B3 → B4), one
   commit per beat, with messages in the repo's style.
3. After every beat, from `games/downfall/`:
   `npm run lint && npm run typecheck && npm run build`
   and play-test with `npm run dev` (http://localhost:3000): spawn, glide,
   steer, dive (Shift / hold Space), hover (S), land, surf, jump, redeploy (F),
   dive the portal well into the next world.
4. Group every feel constant you touch or add into named, commented blocks
   (the `FLIGHT` / `DIVE` pattern) so the owner can keep tuning without
   reading the math.
5. Finish with a summary: what changed, what to play-test specifically, the
   full list of tuning knobs with their default values, and any regressions
   you noticed but did not fix.

---

## Task breakdown (reviewer)

One commit per beat, in order. Every task's done-check: `npm run lint &&
npm run typecheck && npm run build` pass from `games/downfall/`, plus the
task-specific check. Classifications: backend / UI-substantial / UI-trivial /
edge case. (A "UI" here means in-canvas game presentation, not DOM UI — the
substantial/trivial split tracks visual blast radius.)

**Part A — motion:**

1. `feat(downfall): capture sink speed at touchdown` — backend. Files:
   `src/lib/store.ts` (extend `land()` with sink param — single call site,
   `airborne.tsx:548`), `src/lib/player.ts` (landing-impact channel on
   `playerTracking`). Done-check: grep shows the new field written in
   `land()` and read by the pilot; build passes.
2. `feat(downfall): add a landing recovery beat to the pilot` — UI-substantial.
   Files: `src/components/game/pilot.tsx` (a `LAND` tuning block: `landT`
   squash channel on the grounded branch, knee-compression + weight settle
   ≤ 0.4 s, scaled by sink; tucked roll-flavored blend for sink > ~10 m/s;
   reset on takeoff). ⚠️ this file has uncommitted owner work — see Open
   questions. Done-check: grep shows a `LAND`/`landT` block; play-test shows
   the crouch on hard landings only.
3. `feat(downfall): dip the camera on touchdown` — UI-trivial. Files:
   `src/components/game/camera-rig.tsx` (one-shot damped-spring impulse ∝
   sink, zeroed while `freeLook > 0`, pause-safe). Done-check: grep shows the
   dip block; free-look unaffected.
4. `feat(downfall): land with a surface-tinted dust puff` — UI-substantial.
   Files: new instanced-puff component following the `wind-lines.tsx`
   single-InstancedMesh pattern (1 draw call, scratch objects, no per-frame
   allocations), per-surface tint (meadow/sand/snow from active world
   palette; sea spray below `SEA_LEVEL`), mounted in `character.tsx`.
   Done-check: exactly one new InstancedMesh; lint/typecheck/build.
5. `feat(downfall): bank the glide into its turns` — UI-substantial. Files:
   `src/components/game/airborne.tsx` (raise `FLIGHT.gliding.bank`, keep
   `WING_BANK` + sway spring), `src/components/game/camera-rig.tsx`
   (camera-roll fraction 15–25%, eased, zeroed when orbiting/free-look).
   Done-check: banking eases, orbit works at every yaw (play-test).
6. `feat(downfall): stretch the boom and fov with speed` — UI-trivial.
   Files: `camera-rig.tsx` (boom +0–3 m, FOV +0–8° with
   `playerTracking.moveSpeed`, existing k easing; buffet shake amplitude ∝
   dive × speed², 2–4 cm, hold-Space only). Done-check: FOV eases cruise→
   dive without popping; dive shake present only during hold-Space.
7. `feat(downfall): look ahead of the flight` — UI-trivial. Files:
   `camera-rig.tsx` (anchor look-ahead 1–2 m along horizontal velocity,
   speed-scaled, eased; zeroed when hovering/backpedaling).
8. `perf(downfall): scale wind lines with speed` — UI-trivial. Files:
   `wind-lines.tsx` (raise `MAX_LINES`, per-phase slot cutoffs updated
   together, density/intensity scale with speed, fade in harder on dive;
   still one InstancedMesh). Done-check: still exactly one InstancedMesh.
9. `feat(downfall): add jump anticipation to the takeoff` — backend+trivial.
   Files: `src/lib/ground.ts` (2–3-frame crouch before takeoff, never slowing
   landing-to-jump chains), `pilot.tsx` (one-frame+ stretch leaving ground).
   Done-check: jump height/timing unchanged (physics untouched); play-test.
10. `feat(downfall): play the canopy open as a wing catching air` —
    UI-substantial. Files: `airborne.tsx` (brief pitch-up target while the
    deploy scalar unfurls — composes with `FLARE`, pitch only, never
    position). Done-check: deploy from ground + mid-air both show the beat;
    no teleport/re-arm (regression checklist).
11. `feat(downfall): give hover a brake attitude` — UI-trivial. Files:
    `airborne.tsx` (slight nose-up pitch target while S held + pendulum sway
    already on canopy; `pilot.tsx` untouched or trivial). Done-check: hover
    reads as braking, sink/float math unchanged.
12. `feat(downfall): puff dust on footsteps and in wading` — UI-substantial.
    Files: reuse task 4's instanced puff (throttled footsteps at run cadence),
    `src/lib/ground.ts` (wading pace slowdown near `SEA_LEVEL`), ripple rings
    in water. Done-check: no new InstancedMesh beyond task 4's (or one for
    rings); wading pace measurably slower.
13. `feat(downfall): tune the surf wake with speed` — UI-trivial. Files:
    `surf-wake.tsx` (spray intensity curve with speed; light speed-line at
    26 m/s), optionally the puff mesh. Done-check: wake scales from walk-in
    to 26 m/s.
14. `feat(downfall): damp the freefall flail toward terminal` — UI-trivial.
    Files: `pilot.tsx` (flail amplitude eased down as sink approaches
    terminal; airflow-stabilized read). Done-check: build; visual check.

**Part B — world:**

15. `feat(downfall): densify per-world stream scatter` — backend. Files:
    `src/lib/chunks.ts` (per-world tier-0 tree budgets ~3–4×, counts keyed to
    the world (jungle dense, desert sparse), keep chunkRng determinism, keep
    yields, respect 6 ms budget; preserve origin-island skip + PORTAL_LANE).
    Done-check: same seed → same scatter (re-open check); build time per
    chunk unchanged ±20%.
16. `feat(downfall): silhouette trees on the tier-1 ring` — backend+UI.
    Files: `src/lib/chunks.ts` (simplified tree geometry + tier-1 scatter
    steps, no colliders), `src/components/game/chunks.tsx` (StreamTrees
    reuse, castShadow=false). Done-check: tier-1 chunks render trees; no new
    colliders; frame holds on integrated GPU.
17. `feat(downfall): dress streamed shorelines` — backend. Files:
    `src/lib/chunks.ts` (reeds/palms/rock clusters in the 0.5–4 m waterline
    band, seeded, sliced). Done-check: shoreline band populated on streamed
    islands; determinism preserved.
18. `feat(downfall): restore the meadow flora budget` — backend+UI. Files:
    `src/lib/props.ts` (grass/flowers toward design intent — thousands of
    tufts / hundreds of clusters; keep `inLandmarkClearance`, one
    InstancedMesh per category), `props.tsx` if count plumbing changes.
    Done-check: counts in header match the loops; fps holds (see Open
    questions for the target).
19. `feat(downfall): sway the canopy trees` — UI-substantial. Files:
    `props.tsx` (extend the GPU sway to clump/umbrella tree crown instances —
    `uWindTime`, amplitude via instance scale or per-instance attribute;
    bump `customProgramCacheKey`; trunk stays rigid).
20. `feat(downfall): vary the cloud drift` — UI-trivial. Files: `props.tsx`
    (per-cloud seeded drift speed/direction, wrap; still one InstancedMesh).
21. `feat(downfall): reseed the birds per world` — UI-substantial. Files:
    `lib/props.ts` + `props.tsx` (per-world flock placement around the
    active world's origin island / player vicinity, per-world tint; mesh
    count fixed at mount — remount on worldIndex). Done-check: worlds 1–4
    show birds near the player, not at Windcrag coordinates.
22. `feat(downfall): add ambient water and meadow life` — UI-substantial.
    Files: new small instanced systems (jumping-fish splashes near shores,
    fireflies for Starfall/Canopyreach dusk, butterflies over home-island
    meadows), pause-safe, seeded, one InstancedMesh each.
23. `feat(downfall): hang a sun disc on the dome` — UI-substantial. Files:
    `scene.tsx` (billboard or dome vertex-color boost in `SUN_OFFSET`
    direction, per-world tint from `palette.lights`). ⚠️ scene.tsx has
    uncommitted owner work — see Open questions.
24. `feat(downfall): soften the light with cloud shadows` — UI-substantial.
    Files: `src/lib/palette.ts` or `chunks.tsx` (`onBeforeCompile` on the
    terrain material, world-space noise darkening, low opacity, cheap).
25. `feat(downfall): give each world one sky signature` — UI-substantial.
    Files: `scene.tsx` / new small module (stars + moon/ringed planet for
    Starfall; heat shimmer for Sunspire; aurora hint for Frostfjord;
    dome/shader-level only, no geometry cost).
26. `feat(downfall): landmark Canopyreach` — world-tree temple + rope-bridge
    canopy walk. Files: `pois.tsx` (rebuild per worldIndex, terrainHeight-
    sampled placement, per-world palette), colliders, dispose old geometry.
27. `feat(downfall): landmark Sunspire` — turquoise-domed bazaar + obelisk
    avenue. As above.
28. `feat(downfall): landmark Frostfjord` — stilt-village lagoon + ice arch
    gate. As above.
29. `feat(downfall): landmark Starfall` — lantern bridges + crystal spire
    garden. As above. (26–29 done-check: silhouette-readable from 1–2 km on
    the descent; deterministic placement; landable colliders; fps holds.)
30. `chore(downfall): summarize tuning knobs` — docs/summary (final report,
    no commit needed beyond the loop's report).

## Edge cases (reviewer)

- **Uncommitted owner work**: `pilot.tsx` (character redesign) and
  `scene.tsx` (TEMP DebugBridge) have uncommitted owner changes; untracked
  `PROMPT.md` and `src/scratch-cam/` exist. Never stage files the task did
  not change; when a task must touch `pilot.tsx`/`scene.tsx`, the commit
  will include the owner's uncommitted work in those files — ask the user
  first (Open question 1).
- **Pause-safety**: every new `useFrame` cosmetic beat freezes on `menuOpen`
  (copy the `wind-lines.tsx` clock pattern; note existing `SkyBirds`/`Clouds`
  skip the check — new code must not copy that inconsistency).
- **Chord-grid + colliders**: column-major j→x, i→z convention untouched;
  tier-0 stays the only collider ring; no physics seams.
- **Determinism**: all new scatter seeded (mulberry32/chunkRng/hash2),
  per-world counts keyed to the resolved world; same seed → same world.
- **Channels not state**: `playerTracking` stays a per-frame channel;
  no per-frame allocations in `useFrame` (scratch-vector discipline).
- **Free-look integrity**: camera dip/roll/buffet are additive and zeroed
  while `freeLook > 0` or while orbiting; `followHeading` untouched.
- **land() ripple**: single call site today; new sink param must be
  optional-safe; landing channels reset on takeoff (`enterAir`/`deployGlide`)
  and world jump (respawn), never re-arming the controller.
- **Wind lines**: raise `MAX_LINES` once; per-phase slot cutoffs (falling
  10, gliding 4+dive) updated together.
- **Streaming perf**: scatter steps keep yielding; tier-1 tree silhouettes
  multiply per-patch draws (up to ~2 dozen tier-1 patches) — measure; flora
  counts × ~10 respect the `groundFloraRef` 650 m visibility gate.
- **Pois rebuild**: per-world rebuild must dispose old geometry (water.tsx
  cleanup pattern); birds' InstancedMesh count is fixed at mount — remount
  on world change.

## Open questions (reviewer)

1. `pilot.tsx` and `scene.tsx` carry uncommitted owner work (character
   redesign; TEMP DebugBridge). Tasks 2, 9, 14, 19, 23 touch them. Include
   the owner's uncommitted changes in those commits, or stash them first?
2. Add `@react-three/postprocessing` at all? README "Next steps" defers
   postprocessing to "Later"; the plan marks it optional. Skip for now?
3. Meadow flora target: "thousands of tufts" per design intent vs
   integrated-GPU budget — what's the ceiling? (proposal: ~2,200 tufts /
   ~640 flowers as the header promised, gated by the existing 650 m
   visibility toggle; drop if fps regresses)
4. Untracked `PROMPT.md` / `src/scratch-cam/`: leave untracked (assumed).
