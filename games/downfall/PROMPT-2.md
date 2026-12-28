# LLM Prompt — Downfall: painted light & atmosphere

> **How to use:** feed everything below the line to your coding LLM/agent while
> it has this repository open (it needs read/edit access to `games/downfall/`).
> This is the second enhancement pass — the motion pass (`PROMPT.md`) shipped;
> this one is the light, atmosphere, and hour-mood pass. The workstreams are
> ordered by impact; one commit per workstream.

---

You are a senior rendering engineer and 3D art director working on **Downfall**,
a relaxing, Breath-of-the-Wild-inspired browser gliding game in this repository
(`games/downfall/`). The owner's goal for this pass, in one line:

**"The world must feel lit, not just shaded."**

The game is a vertical slice in flight: an endless archipelago, five cycling
world-hours (Firstlight rose dawn → Honeylight amber afternoon → Terramar
fresh morning → Vesper mirror dusk → Moonwake silver night), a 3 km descent
through sky-islands, waterfalls, and cave tunnels. The motion pass landed
(landing beat, speed-scaled camera, buffet shake, ambient life). What is still
missing is the **light**: sun shafts, a sea that mirrors its hour, glowing
backlit canopies, contact shadows, drifting cloud shadows, hour-appropriate
motes — and a restrained per-hour grade on top.

Your job: audit the current state first (read the files below), then implement
the workstreams in order. Work **additively** — the existing systems are
deliberate and heavily tuned; understand them before touching them. Prefer
small, well-commented changes in the codebase's existing style (long
explanatory comments referencing design decisions, named constant blocks)
over rewrites.

## Context — what the game is (and what it is not)

- **Pitch:** falling is travel. Spawn at ~3,000 m, step off the launch plank,
  and glide / freefall / wingsuit-dive down through floating sky-worlds onto
  an endless archipelago. Five cycling worlds swap behind a cloud veil.
  Relaxing lofi tone, no combat, no timers, no fail state.
- **Art direction: PAINTED DAY** (design: `.opencode/design/downfall-webgl-redesign/`).
  The world is **painted, not photographed**: matte gouache, flat facets that
  read as brushstrokes, one tonal family per hour, fog used as a painting
  tool, a record-sleeve feel — **NOT** a film look, **NOT** photorealism.
- **Hard art rules:** no textures, no model files, no audio files. Everything
  from three.js primitives, merged geometries, vertex colors, and small
  hand-written shader chunks (`onBeforeCompile`). Roughness 1.0 / metalness 0
  everywhere except the deliberate water exception (0.58 / 0.04).
- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind 4 · three.js +
  React Three Fiber 9 + drei 10 + Rapier (`@react-three/rapier`) + zustand.
  Postprocessing via `@react-three/postprocessing`. Client-only scene
  (`game-mount.tsx`, `ssr: false`).
- Read `games/downfall/README.md` first — it is accurate and explains the
  design philosophy (authored-not-simulated flight, "the world is the UI",
  analytic landing).

## Explicitly out of scope (do NOT do these)

These would break the painted look. Do not introduce them even partially:

- **No normal maps, roughness maps, or PBR texture sets.** The matte gouache
  direction is texture-free by design. "Worn material" realism is the
  opposite of the look.
- **No HDRI environment maps / image-based lighting.** The authored gradient
  dome + SunRig + hemi/bounce lights *are* Downfall's sky lighting.
- **No raymarched volumetrics, no screen-space reflections, no SSAO.** Each
  workstream below has a painted equivalent; use that instead.
- **No greebling** (panel lines, vents, machinery micro-detail). The set
  dressing is bridges, mills, windmheels, stone — not sci-fi hardware.
- **No new heavy dependencies.** The existing postprocessing stack is enough;
  hand-write small shader chunks instead.

## Key files (read before writing anything)

| Area | Files |
| --- | --- |
| Scene, dome, lights, fog, shadows | `src/components/game/scene.tsx` (`DOME_SIGNATURES`, SunRig, shadow rig, fog) |
| Night sky | `src/components/game/sky-signature.tsx` (Moonwake star field + ringed planet) |
| Water | `src/components/game/water.tsx` (inner sea `onBeforeCompile`, depth bands, foam facets, `uSwell`) |
| Flora shaders | `src/components/game/props.tsx` (`floraMaterial`, tree sway, `uWindTime`, instanced scatter) |
| Particle discipline | `src/components/game/fireflies.tsx`, `land-puff.tsx`, `wade-ripples.tsx`, `surf-wake.tsx`, `wind-lines.tsx` (single InstancedMesh, module-scope pools, zero per-frame allocations) |
| Terrain color | `src/lib/terrain.ts` (`faceColor` bands, snowline), `src/lib/chunks.ts` (streaming, build budget) |
| World truth | `src/lib/worlds.ts` (five palettes, swell, fog, lights — the single source of color truth) |
| Varnish | `src/components/game/postprocessing.tsx` (bloom/vignette/grain, degradation ladder, `?dfx=`) |
| Camera speed feel (already shipped) | `src/components/game/camera-rig.tsx` (FOV stretch, buffet), `src/lib/player.ts` |
| Landmarks & tunnels | `src/components/game/pois.tsx` (canyon waterfalls), `src/components/game/tunnels.tsx` (9 cave tunnels), `src/components/game/sky-islands.tsx` |

(All paths relative to `games/downfall/`.)

## Shared rules for every workstream

- **Per-world uniforms follow the `uSwell` pattern**: a module-scope uniform
  object, initialized from `resolveWorld(0)`, re-set in a per-world effect on
  every world jump. Never hardcode a Firstlight color.
- **Determinism everywhere**: seeded placement via the existing
  `mulberry32`/hash patterns. Same seed → same world, always.
- **Per-frame discipline**: no allocations in `useFrame` (the scratch-vector
  rule); particles are single InstancedMesh with module-scope pools; fade in
  color/scale, not opacity, where the codebase already does so.
- **Pause-safe**: everything cosmetic freezes when the menu is open (the
  surf-wake rule). The world-jump veil must not leak a previous hour's look
  (re-set uniforms on commit, the `SNOWLINE` pattern in `lib/terrain.ts`).
- **Performance budget**: ~60 fps on a mid-range integrated GPU. Anything
  fragment-heavy must sit behind the existing degradation ladder
  (`postprocessing.tsx` — high tier only, dropped on low, provable with
  `?dfx=off`). Sliced chunk work stays under the existing per-frame budget.
- Keep tuning constants in named, commented blocks (the `FLIGHT` / `DIVE`
  pattern) so the owner can tune without reading the math.

---

## W1. Painted god rays (volumetric light — the headline win)

The sun exists as a disc + halo, but light never *travels* through the world.
The two places it should: the multi-tier canyon waterfalls (`pois.tsx`) and
the 9 cave tunnels (`tunnels.tsx`) — both are glided through at speed.

- **Waterfall shafts:** authored additive light shafts (billboarded quads or
  thin tapered planes, one merged geometry per landmark, additive blend,
  depthWrite off) falling from the waterfalls' lips down their tiers, tilted
  to the world's sun azimuth. Tint from `palette.lights.sun`. Gentle
  amplitude/opacity breathing with `uWindTime`-style time; no textures — a
  soft vertex-gradient (white → transparent) plus a noise-free vertex dither
  is fine.
- **Tunnel shafts:** a few shafts slanting through each tunnel's openings and
  any ceiling gaps, so a glide through a tunnel crosses bright and dark bars.
  Cheap, static geometry per tunnel, no colliders.
- **Per-hour mood:** shaft intensity/length scales with the hour — strong at
  Firstlight's low dawn sun and Vesper's dusk, soft at Honeylight's high sun,
  moon-tinted and faint at Moonwake. All from the palette, one uniform.
- **Canopy gap shafts (stretch):** if the above lands cheap, a handful of
  shafts through `props.tsx` tree-canopy gaps on the home island. Optional.

## W2. The sea's painted mirror (planar reflection)

`water.tsx`'s header promises "the sea is the hour's mirror" — Vesper's hour
is even named the mirror dusk — but the sea is only depth bands today. Give it
the painted reflection it was promised. **Not** SSR; a hand-written fragment
chunk in the existing `onBeforeCompile`:

- **Sun/moon glint path:** a soft specular streak from the sun (or Moonwake's
  moon) toward the viewer, elongated along the azimuth — the painted
  "light path on water". Gate it by view-vs-sun angle, tint per hour
  (`palette.lights.sun`), faint on choppy Terramar, strong on Vesper's 0.07
  swell.
- **Sky tint mirror:** blend the water's color response toward the dome's
  horizon band (`palette.sky.low` / `haze`) at grazing view angles, so calm
  water carries the hour's sky instead of a flat local color.
- **Silhouette streaks (stretch):** vertical dark shimmer bands under the
  floating sky-islands on calm hours, painted not projected. Optional — only
  if it reads painted and stays cheap.
- Keep the crisp flat-faceted look — the mirror works *because* the facets
  are flat (per-face normal streaking, not per-pixel gloss).

## W3. Painted backlight (subsurface scattering)

The golden-hour rim: canopies and grass should **glow** when the low sun sits
behind them. A cheap painted translucency, not real SSS:

- Extend the flora/tree sway materials (`props.tsx` `onBeforeCompile`) with a
  backlight term: `dot(viewDir, -sunDir)` driven additive tint, strongest on
  Firstlight and Vesper (low sun hours), near-zero at Terramar's high sun,
  cool-silver at Moonwake.
- One shared uniform for sun direction already exists in spirit (the SunRig);
  expose it to the flora shaders. Tint from `palette.lights` — warm amber rim
  on meadow grass, honey rim on Honeylight canopies.
- Reeds and bush accents get the same term for free if the material is
  shared; keep amplitude small — this is enhancement, not neon.

## W4. Painted contact shadows (ambient occlusion)

The biggest "grounded" win left. Everything currently floats a little
because nothing casts soft dark contact: trees, boulders, reed clumps, POIs.

- **Contact blobs:** a soft dark ellipse under each instanced prop — either
  a shared single-geometry dark disk InstancedMesh per prop category (one
  more draw call per category, aligned to terrain, no z-fighting via slight
  offset + polygonOffset), or baked per-instance vertex darkening where a
  merged geometry allows. Opacity low (painted, not black), tinted toward
  the hour's ambient (lavender at dawn, blue-silver at night) via the
  palette's `hemiGround`.
- **Crevice darkening:** in `lib/terrain.ts` `faceColor`, darken cliff/deep
  bands a touch where slope steepness is high and sun exposure is low — an
  authored gradient, not an AO pass. Tune per hour (dusk and night read most
  of it).
- Respect the existing speed-aware shadow rig — this is *contact*, it must
  not shimmer at the 4 m quantized shadow anchor.
- Keep it under the chunk build budget: contact data computed in the same
  sliced steps as the scatter that owns it.

## W5. Drifting cloud shadows (procedural noise)

The dome has drifting clouds; the ground never receives them. Spec'd in the
old world-richness pass, never landed:

- A subtle moving darkening in the terrain material (`onBeforeCompile`,
  world-space hash/value noise scrolled by a slow wind time — reuse
  `uWindTime` where sensible), opacity ~3–6%, low frequency so it reads as
  passing weather from altitude, not flicker.
- Per-hour strength: strong on Terramar's fresh morning, nearly absent on
  Moonwake's night (the moon's clouds are faint).
- No texture: analytic noise in the shader chunk, consistent with the dome's
  existing fragment noise style. Cheap: a couple of hash/sin octaves.

## W6. Ambient hour motes (particles)

Fireflies (Vesper/Moonwake) proved the pattern: single InstancedMesh, motes
anchored on a cell cross near the player, blinking in color, zero
allocations. Generalize to an hour-per-hour ambient system:

- **Firstlight (rose dawn):** slow floating pollen over meadows, warm.
- **Honeylight (amber afternoon):** drifting seed-down / dandelion fluff,
  catching the backlight of W3.
- **Terramar (fresh morning):** leaf flecks and midges near trees.
- **Moonwake (silver night):** glow-plankton shimmer in the shallows near
  shore (complements the bioluminescent foam), plus high cold dust in the
  moonlight.
- One module per hour or one shared component with per-hour behavior
  tables — your call, but follow `fireflies.tsx`'s discipline exactly
  (cell-anchored homes, re-seed on cell cross, color-fade, pause freeze).
  Counts stay tiny (dozens, not hundreds).

## W7. The committed-dive smear (motion blur — restrained)

The 42 m/s committed Space-dive should *read* fast; the glide must stay calm.
Speed FOV stretch, buffet shake, and wind lines already shipped — this is the
final layer, and it must be the subtlest:

- A **dive-gated radial smear** in the varnish (`postprocessing.tsx`): a small
  custom postprocessing Effect (few-tap radial blur toward screen center)
  whose strength eases in from ~30 m/s to the dive ceiling and is **zero** in
  every other mode (glide, hover, freefall float, ground, water).
- High tier only; the low tier must skip it without any visual pop (it is
  already zero outside dives, and the dive is readable without it).
- If in doubt, under-do it. Silhouette readability from altitude is a design
  pillar; a smear that muddies the terrain read is a regression, not a
  feature. `?dfx=off` must still feel like the same game.
- Pair with a small wind-lines intensity bump on the dive (they already
  exist — tune, don't add).

## W8. The record-sleeve grade (color grade — restrained)

"Turns the game into a film" is explicitly NOT the goal; the record-sleeve
varnish is. What's missing is a per-hour grade accent so each world's
post-read matches its hour:

- One subtle per-hour grade on the composer: a gentle tint bias (warm rose
  at dawn, honey at afternoon, green-fresh at morning, mauve-cool at dusk,
  silver-blue at night) + a per-hour micro saturation/contrast nudge. Order
  of truth stays: **palette → light → grade** — the grade is a 5% accent, the
  palettes remain the single source of color truth.
- Bloom stays luminance-gated; only consider per-hour intensity if a world
  clearly under/over-glows (Moonwake's foam should stay the hero).
- Must live behind the degradation ladder exactly like the current passes,
  and be force-checkable via `?dfx=`.

## W9. Moonwake's milky-way (volumetric nebula — painted)

The night dome has a star field and a ringed planet; the sky between them is
empty. Fill it with a painted galaxy band:

- A soft nebula/milky-way wash on Moonwake's dome (or in
  `sky-signature.tsx`): one or two low-opacity tinted bands across the dome —
  hashed noise blobs in the existing dome-signature shader style, silver-blue
  with a whisper of the hour's accent, brightest near the ringed planet.
- No textures, no star-field changes — it must sit *behind* the existing
  billboard stars in read order (draw order/depth discipline).
- Subtle enough that the first-star shimmer at Vesper remains the dusk's
  signature; the band is Moonwake's.

---

## Working method & definition of done

I want this at the level of quality where someone who does this for a living
would be impressed. You have as many hours as you need — take your time. You
won't be able to ask questions, so make the creative calls yourself.

1. **Audit first.** Read `README.md` and the files in the table above. Write a
   short audit (max 20 lines) of what already works well so you don't redo it
   — several of these systems are carefully tuned and shipped.
2. **References before code.** For each workstream, study how the real thing
   reads (screenshots you remember of painted skies, BOTW dawn haze, calm
   dusk water) and get a rough version working end to end first.
3. **Look at what you made.** Most of your time goes here: render it, zoom
   in, compare against the hour-mood the palette promises. Check
   back-to-back frames for flicker and strange motion (especially W4's
   contact shadows and W5's cloud shadows at the 4 m shadow-anchor steps).
   If it's interactive, play it like the owner would: spawn, dive (hold
   Space), steer through a tunnel, land on water, redeploy (F), dive the
   portal well into each hour. Fix whatever looks worst, then look again.
4. **Implement in order W1 → W9**, one commit per workstream, messages in the
   repo's style. After every workstream, from `games/downfall/`:
   `npm run lint && npm run typecheck && npm run build`, and play-test with
   `npm run dev` — include a `?dfx=low` and `?dfx=off` pass so nothing
   load-bearing hides behind the varnish.
5. **Small details get noticed.** If one tree or the water in the background
   looks fake, it's fake — fix or rebuild it. If something still looks off
   after a few tweaks, throw it out and rebuild it.
6. **Fresh-eyes critique.** When you think a workstream is done, treat that
   as a first draft: have a fresh subagent critique the result like a picky
   art director would, then take another full pass.
7. **Finish with a summary:** what changed, which hours to play-test
   specifically (name the world for each), the full list of tuning knobs with
   default values, and anything you noticed but did not fix.
