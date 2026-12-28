# Windcrag Makeover — toward the pirate-island reference (`low-poly.png`)

**Scope:** the owner wants world 0 (Windcrag) itself upgraded toward the game
design screenshot `games/downfall/visuals/low-poly.png` — the pirate-island
look. The earlier "world-0 stays byte-identical" rule was a de-risking
constraint for the streamed-world work and is now superseded by the owner's
explicit ask.

**Grounded gap analysis** (reference vs. current Windcrag):

| Reference element | Windcrag today |
| --- | --- |
| Ship-house hero: hull embedded in a cliffshelf, striped sails, cannons, porthole glows, moss | Only a small skiff dinghy |
| Palms leaning over the beaches | Umbrella oaks + clump crowns + reeds, no palms |
| Cannon battery, mooring buoys, story dressing | Piers, barrels, crates, davit — but no cannons/buoys |
| Warm sand / turquoise shallows / golden light | Already close (palette nudges only) |

The ship-house belongs at **Tinker Cove** — the authored harbor notch at
(46, 205) with tavern, boathouse, beacon, and two piers. It composes with the
existing hamlet, sits on the play path (r ≈ 210, not the far outer coast), and
reads from the descent.

## Beats (one commit each; done-check after every beat)

### Beat 1 — Shore palms (`feat(downfall): plant shore palms`)
- `scatterShorePalms()` in `lib/props.ts` — seed `mulberry32(2037)` (next free
  after 2036). Output `TreeInstance[]` like the clump/umbrella scatters.
- Sites: outer coast ring (sand band h ∈ [2.6, 7], gentle slope), Tinker Cove
  shoreline band, a few riverbank spots. Guards: `inLandmarkClearance`,
  `inBridgeClearance`, slope, min-spacing via seeded attempts. ~40 palms.
- `props.tsx`: one shared palm geometry (curved tan trunk + arched frond
  crown + coconut cluster) rendered as ONE InstancedMesh (umbrella pattern)
  with a palm sway material (`makeTreeSwayMaterial` gate above the rigid
  trunk base, larger amplitude than the oaks). Palette tones from
  `PALETTE.landmarks` / worlds palette — no new hardcoded per-world hexes.

### Beat 2 — The Ship-House hero (`feat(downfall): landmark the cove ship-house`)
- One-off terrain sampling (scratch `.mts` in the temp dir, NOT committed) to
  pick the exact shelf site + heading on the cove's east wall.
- New section 5b in `buildAllLandmarks` (`pois.tsx`): hull embedded in the
  cliffshelf (keel, bulwarks, raised stern, bow + bowsprit), deck planks,
  gunwale cannon ports, central deckhouse (plaster + `shingledGableRoof` +
  glowing `shutteredWindow`s + plank door), mainmast + striped sails
  (rust/cream, the tavern-awning pattern), rigging (C.rope beams), porthole
  rings + glow discs, hanging `lanternGarland`, barrels/crates, moss clumps,
  rope gangplank to the shore, pennants (flags bucket).
- Landable colliders (flush-deck cuboid + hull block, positive half-extents).
- Add the site to `LANDMARKS` clearance (`lib/props.ts`) and extend
  `landmarkCragMask` (`lib/terrain.ts`) with its own pad entry.

### Beat 3 — Harbor defense & moorings (`feat(downfall): dress the harbor defenses`)
- Headland battery: 2 cannons on timber carriages (iron barrels, wheel
  discs), powder barrels, timber/sandbag parapet arc, lantern post.
- 3 mooring buoys in the harbor water (float + pole + tiny pennant, static
  toon — no new animated bucket).
- Mooring ropes (C.rope beams): pier bollards ↔ shore, ship bow ↔ beach.

### Beat 4 — Warmth tune (`feat(downfall): warm the Windcrag palette`)
- Small value nudges in `lib/worlds.ts` world-0 palette only (single color
  truth preserved): sand/wetSand a touch more golden, shallow more turquoise,
  meadowSun more golden-green. Comment each nudge with the reference.

## Regression rules (carry over + additions)
- All Part A/B5 constraints still hold (authored flight math, pause-safe
  frames, no per-frame allocations, determinism, chord-grid conventions).
- New world-0 scatter must be seeded and guarded like the existing scatters.
- Palms = at most 2 new draw calls (one InstancedMesh); ship-house parts join
  the existing merged toon/glow/flags buckets (zero new draw calls).
- POI colliders positive half-extents; ship deck landable; spawn column,
  ray bands, portal basin untouched (site is deep inside existing cove).
- Done-check after every beat: `npm run lint && npm run typecheck && npm run
  build` from `games/downfall/` (expect the 5 baseline warnings).

## Review
- code-reviewer round after Beat 4 (base `9d3f5b2`), fix + re-review, then the
  owner report: what changed, what to play-test, tuning knobs.
