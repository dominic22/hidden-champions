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
  Windcrag's mountain, 130 static clouds, no other creatures. On worlds 1–4
  those flocks still circle the same fixed spots.
- **Atmosphere is flat:** a static gradient dome, no sun disc, no cloud
  shadows, no ambient particles (pollen/leaves/fireflies), no stars for the
  twilight world, no postprocessing.
- **Only Windcrag has landmarks** (6 POIs). Canopyreach, Sunspire, Frostfjord
  and Starfall have zero — those worlds are pure terrain.

### B1. Density pass on the streamed world (highest priority)

- Raise tier-0 scatter budgets meaningfully (aim ~3–4× trees per chunk, tuned
  against frame time) and make counts **per-world** (jungle dense, desert
  sparse-but-dramatic). Keep determinism and the sliced build steps — respect
  the **~6 ms/frame build budget** (yield as often as needed).
- Give **tier-1 chunks instanced tree silhouettes** (a simplified canopy mesh
  is fine — few triangles, per-world tint, no colliders), so mid-range islands
  read alive from the glide, where the game is played most.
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
- **Drifting clouds**: give cloud instances a slow world-space drift (wrap
  around a radius; instanced, one draw call).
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
world palette tints, landable/decorative, landmark crag-mask protection in
`lib/terrain.ts` if they sit on the origin island):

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
