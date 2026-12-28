# Downfall — Archipelago Richness ("the islands look empty" / "more pixels")

Owner's ask: *"still the islands going down not the main island looks pretty empty.
furthermore the design needs more pixels so it looks better."* Scope confirmed by the
owner: **dress all islands on all worlds** + **both** richness levers (density/foam
pass AND terrain far-field resolution). Design reference: `visuals/low-poly.png`
(dense dressing, foam scallops at every waterline, dressed islets).

## Verified ground truth

- The endless archipelago: `lib/terrain.ts` — `terrainHeight` = max(seabed, origin
  island, 3×3 lattice islands). `ISLAND_CELL = 1720` (terrain.ts:66), island radii
  190–270 m, ~28% of cells open ocean, portal sea lane kept clear
  (`PORTAL_LANE`, terrain.ts:70 — clearance 26 terrain-side; the prop scatters
  guard at 38, lib/chunks.ts:794). Lattice centres sit at (i+0.5)·1720 ± 48 m
  (terrain.ts:474–475), so the nearest lattice-island EDGE from the main island is
  ≈ **2.2 km** (centre ≥ ~2484 m minus radius ≤ 270) — its near rim just enters
  the tier-2 tile field at spawn (tiles reach 2240 m from the player's tile,
  TILE_RADIUS 6), it sits inside the fog band (near 1600 / far 14000,
  scene.tsx:388), and every island dresses fully as the player approaches.
- Prop ownership today: tier-0 chunks (d ≤ 2; boundary 320–480 m out) full props +
  colliders; tier-1 (d ≤ 3; 480–640 m)
  silhouette trees (no colliders); **tier-2 (±1920 m) `trees: null, boulders: null`
  — bare** (lib/chunks.ts:391–407). World 0's static authored flora (lib/props.ts,
  `BOUND = WORLD.size/2 − 20 = 470`, props.ts:22) renders globally and owns the
  main island's look at every distance;
  streamed worlds (1–4) have NO static flora (props.tsx:919 early return).
- ⇒ The owner's "empty islands": every island beyond ~480 m of the player —
  the lattice islands seen from the main island, everything seen on the 3 km spawn
  descent of worlds 1–4, the far halves of islands as you fly between them.
- Streaming seams: patch builds are keyed by `worldIndex`-independent keys; the game
  swaps terrain math + active index BEFORE `worldIndex` updates (store.ts
  `commitWorldJump`: `setActiveWorld(to)` at :158 precedes `set({worldIndex: to})`
  at :160), and the Chunks `worldIndex` effect discards every in-flight + live
  build and re-queues on the new spawn (chunks.tsx:539–559) — so per-world seeded
  scatter may read `getActiveIndex()` at BUILD time (all existing scatters do;
  builds only run for the already-committed world) and static per-world scatter
  reads the store's `worldIndex` at mount. `islandParams` (terrain.ts:469–493) has
  NO world term in its math (hash2 of cell indices only) — lattice layout + per-cell
  seeds are world-independent; flora streams MUST mix the world seed
  (`seed = def.seed + index` — VERIFIED cycle-aware, worlds.ts:434). The
  `ISLAND_PARAMS` cache is keyed by active index and cleared on swap
  (terrain.ts:776–778).
- Renderer: the tier-1/2 branch (components/game/chunks.tsx:630–643) renders
  `build.trees` via `StreamTrees` with the silhouette geometry, guarded by
  `build.trees && build.trees.length > 0` (line 633) — tier-2 trees render with
  **zero renderer changes**. But that branch does NOT render `build.boulders`
  (only the tier-0 FullPatch does, chunks.tsx:382) — tier-2 boulders need ONE
  added `<StreamBoulders … castShadow={false} />` conditional. Shared
  `streamPropMaterial`; `StreamTrees` already takes a `geometry` prop
  (chunks.tsx:254–259). No third `palms` array: far-field shore-band instances
  ride the `trees` array accent-tinted — the established read (tier-0 renders
  "desert palms" as accent-tinted standard trees, lib/chunks.ts:884–886; the
  shore palm cluster geometry is the wrong shape/scale for canopy instances).
- Tier-2 mesh build computes its chord grid (local `grid`, 17×17 today — 33×33
  after Beat D) inside the generator BEFORE the tier-2 return (fill at
  lib/chunks.ts:206–214, return at 391–407) — the scatter can sample it
  (bilinear) in the same scope. Grounding is **chord-exact, not vertex-exact**:
  the mesh tangentially warps interior vertices (±0.36 cell, chunks.ts:234–259)
  and re-samples terrainHeight at the warped spot, so props on bilinear chords
  sit within the chord-vs-curve error — the done-check's |curve − chord| gate
  bounds it on accepted sites. Props on tier-2 need NO colliders: they are
  discarded (with the tile) before the player arrives; tier-0 chunk props with
  colliders take over.
- Tier safety: only tier-0 registers SurfaceGrid/colliders (lib/chunks.ts:434–444);
  tier-1/2 are visual-only. `TIER_SEGMENTS` is consumed ONLY at lib/chunks.ts:178
  (grep: definition + comments elsewhere); the physGrid/`physCell` math
  (184–205) is tier-0-only and keyed off COLLIDER_SEGMENTS, and the tier-1
  silhouette geometry is static — a tier-1/2 segment change touches nothing
  else. Divisibility invariant (lib/chunks.ts:27–30): tier-1 cell size must
  divide into tier-0's, tier-2's into tier-1's. [64,32,32] keeps ALL invariants
  (2.5→5→10 m: 10/5 = 2, 5/2.5 = 2, tile borders at 10 m stay on the 5 m tier-1
  lattice); [64,48,24] breaks tier-0→1 (160/48 = 3.33 m is not a multiple of
  2.5 m).
- Chunk scatter precedents to copy: per-cell origin skip `r < 340` on world 0
  (lib/chunks.ts:891 — ownership boundaries are established practice), portal lane
  clearance **38** (lib/chunks.ts:794 — the scatter guard's number), `chunkRng`
  seeded from chunk coords (lib/chunks.ts:976+), budget×~4 attempts, slope/height
  gates via `groundNormalY` + height bands.
- Streamed worlds' landmarks sit on their origin islands (site rings 112–330 m;
  Frostfjord's village reaches the waterline, pois.tsx:3909+, shoreward fallback
  walk 3922–3937). `poiSiteSearch` (pois.tsx:2558–2618) returns the site CENTRE
  `{x, z, base}` and is deterministic per ABSOLUTE world (bearings/radii off
  `poiHash(world.seed, k)`, pois.tsx:2571–2573) — re-running it with the SAME
  tuning at tier-2 build time reproduces the landmark builder's site exactly.
  Footprints beyond a flat 48 m disk: Canopyreach's satellite platforms reach
  8.9+span+3.4 = **54.3–74.3 m** (pois.tsx:2688–2689), Sunspire's obelisk avenue
  marches to **~93 m along ONE cardinal ray** (17 + 6·12.5, pois.tsx:3793–3794),
  Starfall's satellites reach **45.6–61.6 m** (12.4+span+3.2, pois.tsx:4372–4373);
  Frostfjord tops out at ~30 m (boardwalks 44/26, pois.tsx:4007/4011 + ice arch
  at 27 m, pois.tsx:4143) — hence per-slot guard radii in the table
  (80 / 48+ray-band / 66 / 48).
- Water: swell ±0.11 m only inside ±620 m (INNER_HALF, water.tsx:21; edge mask
  smoothstep at :59); the inner triangles already carry a foam tint (FOAM_COLOR
  `#f4fcff` at water.tsx:28, applied at :191–193); the outer skirt is flat at
  SEA_LEVEL. Foam scallops are additive accents, static. The lattice shore
  falloff is a crisp monotone `linearRamp(q, 0.84, 0.99)` (terrain.ts:614) —
  band ≈ 15% of radius ≈ 28–40 m wide, and the spire feet stay inside q ≤ 0.70,
  so a 6–8 m radial march always brackets the single SEA_LEVEL crossing
  (world 0's falloff is smoothstep(r, 418, 454), terrain.ts:437 — same story).
- Scratch precedent: `src/scratch-cam` does NOT exist in the current tree (the
  tsconfig comment at tsconfig.json:28–31 describes past untracked scratch) —
  today's lint baseline is the single warning at `lib/tunnels.ts:523`.
  `src/scratch-cam` is excluded from the type graph (tsconfig.json:26–32) but
  eslint has NO ignore for it (eslint.config.mjs:9–15) — a new scratch file IS
  linted and must be lint-clean. `tsx` is NOT in devDependencies (`npx tsx`
  fetches it); tsx resolves this tsconfig's `paths` (`@/* → ./src/*`,
  tsconfig.json:21–23) when run from `games/downfall/`, so the driver imports
  the REAL lib modules via `@/lib/…` — fallback if that ever fails: the
  `src/scratch-tunnel/` convention (copies with relative `./x.ts` specifiers).
  Never touch baseline files.

## Beats (one commit each)

### Beat A — far-field archipelago flora (tier-2 tile props)
1. `lib/terrain.ts`: export `islandParams`, `originIslandParams`, `IslandParams`
   (currently module-private, terrain.ts:461–493, 622–634).
2. NEW `src/lib/poi-sites.ts` (NOT exported from pois.tsx — lib must not import
   a component module): move `poiHash` (pois.tsx:317), `SiteTuning`
   (pois.tsx:2539) and `poiSiteSearch` (pois.tsx:2558–2618) into it, plus one
   module table `STREAMED_LANDMARK_SITES` (roster slot → SiteTuning + guard
   radius) holding the four tunings from the inline call sites (pois.tsx:2627,
   3372, 3909, 4335): Canopyreach 80 m, Sunspire 48 m + an avenue ray-band
   (within ~12 m of the site's one cardinal ray out to 96 m), Starfall 66 m,
   Frostfjord 48 m; `pois.tsx` imports everything from there (single truth).
   Export `streamedLandmarkSite(worldIndex): {x, z} | null` (null for slot 0 —
   streamed Windcrags have no landmark) that returns the POST-fallback site —
   it must re-apply Frostfjord's shoreward walk (pois.tsx:3922–3937) or the
   guard centres up to 240 m off the village — memoized per ABSOLUTE
   worldIndex (cycles re-roll seeds; resolveWorld's cache is the precedent).
3. `lib/chunks.ts` tier-2 branch (391–407): after the chord grid is computed, run
   `scatterFarFieldPropsSteps` — a sliced generator like the chunk scatter:
   - Walk the 3×3 lattice cells whose island disk intersects this tile (disks
     never leave their cell + 318 m, terrain.ts:474–484 — one cell of margin
     suffices); on worlds > 0 also the origin island's disk (its params come
     from the now-exported `originIslandParams`, radius 390–430, centre ±24 m,
     terrain.ts:629–631); on world 0 SKIP the origin disk entirely
     (`x²+z² < 470²` — the static flora owns it and is visible at all distances).
   - Candidates: `chunkRng`-style stream seeded from tile coords mixed with
      `resolveWorld(getActiveIndex()).seed` (cycles re-roll; builds only run for
      the committed world — see the streaming-seams bullet); attempts
      proportional to the island's area inside the tile; caps per tile ≈
      shore-band trees 6 / trees 10 / boulders 6 per island (split across tiles
      by overlap area, hard cap ~40/tile).
   - Gates: portal lane 38 m; the streamed landmark guard from
     `streamedLandmarkSite` (per-slot radii, step 2); height bands shore-band
     trees ("palms") 2.6–7.4 & slope ≥ 0.58, trees 6–34 & slope ≥ 0.75,
     boulders per the chunk rules (shore shards + steep crags) — all slopes from
     finite differences ON the tile's chord grid; y = bilinear chord sample minus
     the established embed offsets (shore band −0.12, trees −0.06, boulders
     −0.14·sy).
   - Tints from the active world palette (canopy/accent/slate/sand) exactly like
     the chunk scatter (lib/chunks.ts:872–876) — per-world look for free.
   - DECIDED — no `palms` third array: shore-band instances ride the `trees`
     array (accent-tinted; the silhouette geometry reads as jungle/beach at
     1–2 km, matching tier-0's "desert palms"). Return `{ trees, boulders }` in
     the tier-2 PatchBuild — both fields already exist on the interface, no
     schema change. Draw calls: ≤ +2 per tile, only when non-empty.
4. Renderer: ONE added conditional in the tier≠0 branch (chunks.tsx:630–643) —
   `{build.boulders && build.boulders.length > 0 && <StreamBoulders
   instances={build.boulders} castShadow={false} />}` (that branch renders
   trees + crags only today; FullPatch's boulder render at :382 is tier-0
   only). Trees flow through the existing guard at :633 unchanged.
5. Streamed origin-island ground carpets (the owner walks these): a small per-world
   static set — grass 140 + flowers 45 around the origin island shelf band
   (h 6–40, slope ≥ 0.7, landmark guard from the step-2 helper, lane 38 m),
   instanced via existing `FloraField`/`StaticScatter` (props.tsx:721, :690 —
   both take geometry + instances), keyed by worldIndex in Props'
   `worldIndex !== 0` branch (props.tsx:919–935; mount lands after
   `commitWorldJump` flipped active index + terrain math, store.ts:153–160).
   Seeds: `resolveWorld(worldIndex).seed ^ SALT` with salts distinct from the
   shipped set (0x50ce / 0x71ee / 0x51f3, lib/chunks.ts:976/1022/1062).
Done-check: lint/typecheck/build with zero NEW warnings (baseline today: 1 —
`lib/tunnels.ts:523`; any present scratch-cam files keep their own warnings);
new `src/scratch-cam/archipelago-check.mts` (eslint-clean via `npx eslint
src/scratch-cam/archipelago-check.mts`; run via `npx tsx` from `games/downfall/`):
two runs byte-identical; lane ≥ 38 everywhere; per-slot landmark guards hold;
per-island caps; world-0 origin disk empty; grounding = |curve − chord|
samples small on accepted sites. In-game: the 3 km descent of a streamed world shows
dressed islands; from the main island's shore the neighbors read dressed; fly to a
lattice island — props hand off at the tier-0→1 ring (320–480 m) with no pop-through.

### Beat B — waterline foam scallops (the reference's white ring)
Static per-world InstancedMesh via existing `StaticScatter` (one draw, no colliders,
no sway): per island (main + 3×3 lattice + streamed origin), march N bearings,
walk outward in ~6–8 m radial steps recording every h = SEA_LEVEL crossing
(12-step bisection refine); drop flat white scallop wedges (`FOAM_COLOR` —
water.tsx:28, applied at :191–193; swell only inside INNER_HALF = 620, water.tsx:21)
at SEA_LEVEL − 0.02…+0.06 with ±4° pitch (no coplanar
z-fight), ~185 on the main island + ~24–28 per lattice island + ~90 on streamed
origin islands (≤ ~530 instances/world). Guards: portal aperture + 8, lane 38,
pier boxes (lib/props.ts:276–277), `inLandmarkClearance` (world 0) / the streamed
landmark guard from Beat A's helper — per-slot radii (worlds 1–4). Seeded per world
(`world.seed ^ 0x8f6a` etc.).
Done-check: gate + scratch assertion (determinism, guards, ≤ 530); in-game: the
white ring reads from the descent on every world; no foam on the piers/portal.

### Beat C — main island density pass ("more pixels")
lib/props.ts band targets: palms 31/38/45 → 45/56/70 (total 45 → 70); carpet grass
1920 → 4100 and flowers 585 → 1225 (totals 4,380 / 1,280 with the shipped accent
loops); reeds 320 → 460; bushes 460 → 700. All existing guards/clearances/spacing
unchanged. If the count check shows attempt saturation (reeds/carpet are the
candidates), bump `ATTEMPT_CAP` 42000 → 64000 (measure first — only if needed).
Update every count-bearing header comment (lib/props.ts:1–11, ~640–650;
components/game/props.tsx:44) and the module doc line.
Done-check: gate + scratch asserting exact array lengths (± tolerance for
band-3 which is open-ended); in-game: shorelines and meadows read dense like the
reference; frame rate on the meadow fly-over unchanged (instance cost only).

### Beat D — far-field terrain resolution ("more pixels", mesh tier)
`TIER_SEGMENTS: [64, 32, 16] → [64, 32, 32]` (lib/chunks.ts:58) + update BOTH
header comments (lib/chunks.ts:19–30's "16 segments" and :51–57's "20 = 4 × 5 m"
cadence math — now 10 = 2 × 5 m; the documented 2.5→5→10 m ladder stays intact —
every divisibility invariant preserved; the far field doubles: 20 m → 10 m facets).
Cost: tris/tile 512→2048 (4×) across ~160 live tiles ≈ **+246k tris (~336k →
~582k)**, ≈ +26 MB non-indexed GPU buffers; tier-1/2 draws are never frustum-culled
(components/game/chunks.tsx:236–239). Build is frame-sliced (startPatch) — verify
no world-swap hitch. Opt-in upgrade if QA shows headroom: `[64, 48, 24]`
(3.33 m tier-1 — breaks the tier-0→1 divisibility invariant, check the 320–480 m
ring for seams first).
Done-check: gate; scratch printing per-tier sample/tri counts before/after;
in-game QA: 3 km descent (no hitch at veil commit), crossing the 480 m ring
(no seam sparkle), world swap veil ~0.94 s unchanged, frame time on the
main-island meadow unchanged (tier-2 only affects far field).

### Beat E — review, fix, report
code-reviewer over the full range (base = pre-Beat-A HEAD): determinism, lane/
landmark/pier clearances, no per-frame allocations, instance budgets, tier bump
safety (physics/landing untouched — tier-0 only), worlds 1–4 zero regression for
existing systems, wind-clock sharing, cache invalidation on world swap. Fix
findings, re-review, final report with play-test list + tuning knobs.

## Edge cases
- radius-0 (open ocean) lattice cells — skip via the existing `p.radius === 0`.
- Islands straddling 2–4 tiles — budgets split by overlap area; determinism comes
  from per-tile seeding, so a straddling island dresses coherently across tiles.
- World cycling: absolute `worldIndex` → roster slot (`worldSlot`) — landmark
  sites resolve per slot; seeds mix absolute-cycle world seed via
  `resolveWorld(worldIndex).seed` (cycle-aware, worlds.ts:434).
- `ISLAND_PARAMS` stale-cache: the tier-2 scatter runs inside patch builds which
  happen on the active world — safe; the static carpets run at Props mount when
  the new world is already active (swap ordering, verified). The landmark-site
  helper must memoize per ABSOLUTE index (a cycle's slot-1 site differs from the
  next cycle's) and return null for slot 0 (world 0 has its own clearances).
- Frostfjord's guard site is the POST-FALLBACK spot (pois.tsx:3922–3937 reassigns
  `spot` when the ring search lands in deep water) — the extracted helper must
  reproduce the fallback walk, not just the ring search.
- Straddle-band doubling: in the 560–640 m band both tier-1 silhouette trees and
  tier-2 far-field props can dress the same ground — accepted (visual-only,
  sparse, both deterministic; reads as natural thickening at the seam).
- Spawn column / portal basin / portal lane / tunnels (`findTunnelAt` precedent)
  must stay clear of ALL new placement (lane 38; basin + aperture guards in foam).
- Tier-2 props at world 0's rim: the static flora's outer edge (BOUND 470) meets
  the tier-2 skip (470) — no gap, no overlap.

## Open questions (decided within mandate)
- 3×3 lattice walk (fog ends ~1600 m; the 4th ring is invisible) ✔
- Landmark-site table extraction (single truth) ✔
- `[64,32,32]` primary (invariant-safe, doubles the far field where the complaint
  is), `[64,48,24]` as QA-gated opt-in ✔
- Far-field boulders/trees/palms: NO colliders (handoff precedes arrival) ✔
- Foam ~185 on the main island (reference density; one instanced draw) ✔
- ATTEMPT_CAP: measure-then-bump (64000 only if saturated) ✔
