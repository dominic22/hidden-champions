# Wonderland — painted asset contract (v1)

> The spec you paint against. Round 2 replaced the "iterate the code-drawn
> art" path with this contract: you paint PNGs, we wire them in as they
> arrive — area by area, file by file — with the code-drawn art staying as
> the automatic fallback for anything missing. Paint sources (PSD, Krita,
> Procreate…) stay outside the repo; only the exported PNGs land here.

## The deal

- **Format:** PNG, 32-bit RGBA, transparent where nothing is painted,
  straight (non-premultiplied) alpha. No animation formats — motion comes
  from the engine.
- **Paths:** files land under `assets/` at the exact paths and names below
  (lowercase, underscores). We run Godot's import and commit the files
  together with their generated `.import` metadata.
- **Source of truth:** `visuals/` — never modified by anyone. The engine
  consumes your PNGs exactly as painted: no re-coloring, no palette snap.
  `scripts/palette.gd` is only the code-drawn fallback's palette.
- **Independence:** every area wires on its own, and inside an area every
  file is optional — missing files simply keep the code-drawn look
  (`ResourceLoader.exists` branches). Partial delivery is first-class.
- **Live effects stay code-drawn:** flickers, glows, sway, fades, spins.
  Your PNGs are the static bodies; the engine animates around them. Each
  file's entry lists what stays live.
- **Collision never changes:** prop collision is already tuned and tested,
  and is at least as large as the drawn art (e.g. the plinth collides at
  radius 14 while drawn at 13; the sketch page at 10 vs drawn 9; torch flame
  radius 14; flower 12; fireball 6). Paint the visible prop; the canvas
  covers the paint envelope, not the collision. Gameplay feel is untouched.

## Style language (from the four shared refs)

The refs are the source of truth — these are the notes extracted from them:

- **Terrain** (`visuals/01-gameplay.png`): plush moss-cushion grass edges
  draping over cliff edges; layered, soft-edged brush strokes; tufts and
  individual blades in close-up; warm terracotta-brown earth body; moss
  cascading down sides; smooth rounded pebbles. Strong atmospheric
  perspective — saturated foreground, pastel and desaturated into the
  distance. Soft blended edges everywhere except focal points; diagonal
  sweeping strokes for landforms; subtle grain.
- **Hero** (`visuals/02-hero.png`): chibi proportions, roughly 1:2.5–3
  head-to-body, oversized feet. **No hard outlines** — edges by color
  separation and soft shading. Mustard beret with a leaf sprout, olive
  cloak with light-sage lining and a wooden toggle, cream turtleneck,
  off-white bloomers, dark-green ribbed socks, saddle-brown buckle boots,
  tan satchel, wooden staff with an ivory tulip bud. Key light from the
  top left.
- **Key art day** (`visuals/03-key-art.png`): warm late-morning light,
  gouache/watercolor washes, floating islands and terraces, waterfalls,
  twisted trunks, oversized daisies; soft bloom glows; cooler and
  desaturated into the distance.
- **Night lofi** (`visuals/09-night-lofi.png`): indigo-to-navy sky,
  silver-blue crescent moon halo, dark teal-green silhouettes, warm amber
  lantern glows, pastel bioluminescent flowers and fireflies, diffuse
  additive halos, film grain, vignette. This ref informs the sketch-page,
  torch, and fireball glows (which stay code-drawn around your art).

## Lumi — `assets/lumi/` (8 files)

| File | Status | Content |
| ---- | ------ | ------- |
| `idle.png` | exists (repaint optional) | standing pose, gentle |
| `run.png` | exists (repaint optional) | walk cycle frame 0, mid-stride |
| `run_1.png` … `run_3.png` | optional cycle | the other walk frames; the engine loops every delivered run frame |
| `jump.png` | exists (repaint optional) | rising, legs tucked |
| `fall.png` | **new** | descending, legs loose, cloak lifted |
| `land.png` | exists (repaint optional) | squash beat, knees bent |
| `push.png` | **new** | braced lean, arms forward |
| `crouch.png` | **new** | tucked duck-walk, knees bent, head low |
| `slide.png` | **new** | low stretched lean, cloak trailing |

Rules (the binding ones):

- **One static pose per state**, except walking: `run.png` may be joined
  by `run_1.png`, `run_2.png`, and `run_3.png`, and the engine cycles
  every run frame that exists.
- **No ground under the boots.** Each frame is the character only, on
  transparent pixels.
- Use one consistent square canvas for the whole set — **384×384
  recommended**. (The existing four are ragged per-pose crops from the
  hero sheet; the consumer is size-agnostic, but a uniform canvas keeps
  the set aligned.)
- Character **horizontally centered** on every frame.
- **Feet touching the bottom edge** on every frame — the engine anchors
  the canvas bottom at the capsule's feet.
- Keep **consistent feet and eye lines** across all eight frames so state
  swaps don't pop.
- Paint facing **right** — the engine mirrors for leftward movement.
- Until `fall.png` lands, fall reuses the jump pose; until `push.png`
  lands, push reuses run; until round 4's `crouch.png` and `slide.png`
  land, crouch reuses land and slide reuses run (today's honest remaps,
  kept as the fallback).

Consumer: `scripts/lumi_visual.gd` — `_apply_frame` centers the frame on
x and anchors its bottom edge 16 px below the player origin (the capsule
bottom), rendered at `SPRITE_SCALE = 0.105`. Any canvas size works as
long as the feet sit on the bottom edge.

## Terrain — `assets/terrain/` (2 files)

| File | Canvas | Seam rule |
| ---- | ------ | --------- |
| `grass_strip.png` | 512×64 | seamless **horizontally** — left and right edges match pixel-exactly |
| `earth_tile.png` | 512×512 | seamless **both axes** — all four edge pairs match |

- `grass_strip.png`: the plush grass lip. Blades and tufts reach the
  canvas **top** edge (they overhang the platform edge once placed); the
  solid grass band fills the lower half of the canvas, blending into
  earth tones at the bottom.
- `earth_tile.png`: warm terracotta earth with depth bands, moss
  cascades, and rounded pebbles — tiling in both directions.
- Placement (engine-side, in `scripts/terrain_visual.gd` local space):
  the strip's **bottom edge lands 12 px below the platform's top edge**
  and tiles horizontally; the earth tile fills from there down to the
  platform's bottom and tiles both ways. Every terrain user — the main
  ground, the east ground, grove and zone platforms, puzzle grounds —
  picks both up from the one script, so any platform size works.

## Backdrop — `assets/backdrop/` (3 files)

| File | Canvas | Hard requirement |
| ---- | ------ | ---------------- |
| `hills_far.png` | **exactly 2000 px wide** (height ≈ 560 recommended) | left and right edges pixel-identical |
| `hills_near.png` | **exactly 2200 px wide** (height ≈ 520 recommended) | left and right edges pixel-identical |
| `sky.png` | 1280×900 | full-bleed wash |

- The hill widths are a **hard requirement**: they equal the parallax
  `motion_mirroring` values, so the band wraps around the camera
  seamlessly only if the left and right edges match. A conditional
  headless check pins both widths on delivery.
- Hills: paint the **ridge baseline at canvas row 140** (far) / **260**
  (near) — the consumer draws each band 1:1 at its horizon. Everything
  above the ridge stays fully transparent (the sky layer is behind);
  fill the hill body down to the canvas bottom. Leave ~100 px of
  transparent canvas above the highest ridge top for the glow.
- Far band: pale, desaturated, hazy (atmospheric distance). Near band:
  a step more saturated, still soft. Tree-line speckle along the ridge
  is welcome — it reads as distant woods.
- `sky.png`: a cloud-free or faint-wisp late-morning wash, edge to edge.
  The drifting clouds stay code-drawn on top. The consumer is
  `scripts/sky_sprite.gd` on the level's `Sky/SkyLayer/SkySprite`:
  painted-first `_draw()` at native 1:1 (1280×900), with the painterly
  code wash in the same script as the automatic fallback. The old scene
  gradient is gone (its warm stop never rendered inside the 720px
  viewport).

## Props — `assets/props/` (10 files)

All static, all centered on the node origin unless noted. Behavior and
collision untouched. Live effects stay code-drawn as listed.

| File | Canvas | Anchor | Stays code-drawn |
| ---- | ------ | ------ | ---------------- |
| `boulder.png` | 64×64 | centered — the stone (~r16) on the node origin | the golden Strength aura (its rim reads around the sprite) |
| `plinth.png` | 64×64 | centered — the stone (~r13) on the origin | the solved gold rune glow (drawn on top) |
| `vine_gate.png` | 96×128 | centered — the woven lattice inside the logical band x −15…15, y −50…50 | nothing (the gate slides up with the node on solve) |
| `thorn_gate.png` | 96×128 | centered — the bramble inside the logical band x −18…18, y −50…50 | nothing (the burn-away fade rides the sprite) |
| `flower_strength.png` | 96×160 | bloom center at canvas (48, 110) → node-local (0, −14); canvas bottom → local +36 (ground) | the breathing glow and dew sparkle; the node's gentle sway rides the sprite |
| `flower_embers.png` | 96×160 | same anchor | same |
| `sketch_page.png` | 32×32 | centered — the sheet on the origin | nothing — the page bobs and sways with the node |
| `torch.png` | 48×96 | the lantern cup's mouth at canvas (24, 66) → the node origin; canvas bottom → local +30 (ground contact) | the flame and its flicker at the cup mouth, and the round-3 order pips on the chained stands' pedestals |
| `fireball.png` | 32×32 | centered — the solid core (~r6) | the translucent crimson halo with its flicker |
| `wonder_gate.png` | 256×480 | **bottom edge = the ground line** (the consumer anchors bottom-center at node-local (0, 100)); arch horizontally centered | the vista glow through the arch |

`wonder_gate.png` detail: the code-drawn arch's envelope is local
x −61…61, y −123…100 — pillars centered at ±46 (canvas x 82 and 174),
caps reaching ±61, arch-arc top at local −123 (canvas row 257). Paint
the pillars standing on the canvas bottom edge; sky above the arch stays
transparent. Stone with moss at the base, matching the key art.

## Round-3 addendum — `assets/props/` (7 more files)

Round 3 added five mechanic props and an ambient forest; their
paintable-later rows follow. Same deal, same table shape: painted PNGs
wire in on arrival, the code-drawn look stays the fallback, behavior and
collision untouched. Nothing here lands this round — these rows are the
spec the painter paints against. Like the E2 prop set above, each wires
through the `painted_prop.gd` helper pattern when its PNG arrives.

| File | Canvas | Anchor | Stays code-drawn |
| ---- | ------ | ------ | ---------------- |
| `brambling.png` | 96×96 | centered — the round body (~r12) on the node origin | the blink, the waddle bob, and the death poof (shared by both kill verbs) — the sprite rides the node |
| `bramble_patch.png` | 128×32 | **seamless horizontally** — it tiles across `patch_width` via `draw_texture_rect` (tile=true) | the ember dots |
| `checkpoint_lantern.png` | 48×96 | canvas bottom → local +30 (ground contact); the post centered | the lit flame, its flicker, and the warm glow — paint the post + housing only |
| `tree.png` | 256×512 | trunk base at the canvas bottom = the node's ground contact | the slow canopy sway |
| `mushroom.png` | 64×64 | centered — the cap on the node origin, the stem reaching the ground | the squash beat and the regrow — the engine's transform flattens the painted cap |
| `pebble.png` | 32×32 | centered — the stone (~r5) on the body origin | nothing — the shove is physics; the stone rides the body |
| `butterfly.png` | 32×32 | centered | the wing flutter and the Hollow fireflies' glow |

Consumers: `scripts/brambling.gd`, `scripts/bramble_patch.gd`,
`scripts/checkpoint_lantern.gd`, `scripts/ambient_trees.gd`,
`scripts/squash_mushroom.gd`, `scripts/pushable_pebble.gd`,
`scripts/ambient_butterflies.gd` — each grows its `ResourceLoader.exists`
branch when its PNG arrives.

Notes:

- **No `torch_chain_pips.png`:** the round-3 order pips are drawn on the
  stands' pedestals by the engine, painted stands included — see the
  torch row above (`scripts/torch.gd` keeps drawing them).
- **No new platform rows:** the round-3 moving and crumbling platforms
  reuse `assets/terrain/grass_strip.png` + `assets/terrain/earth_tile.png`
  through `scripts/terrain_visual.gd`, like every other terrain user.

## Delivery checklist

| # | File | Size | Key rule |
| - | ---- | ---- | -------- |
| 1 | `assets/lumi/idle.png` | 384×384 (rec.) | feet on bottom edge |
| 2 | `assets/lumi/run.png` | 384×384 (rec.) | consistent feet/eye lines |
| 3 | `assets/lumi/jump.png` | 384×384 (rec.) | facing right |
| 4 | `assets/lumi/fall.png` | 384×384 (rec.) | new state |
| 5 | `assets/lumi/land.png` | 384×384 (rec.) | squash beat |
| 6 | `assets/lumi/push.png` | 384×384 (rec.) | new state |
| 7 | `assets/lumi/crouch.png` | 384×384 (rec.) | new state |
| 8 | `assets/lumi/slide.png` | 384×384 (rec.) | new state |
| 9 | `assets/terrain/grass_strip.png` | 512×64 | horizontally seamless |
| 10 | `assets/terrain/earth_tile.png` | 512×512 | seamless both axes |
| 11 | `assets/backdrop/hills_far.png` | **exactly 2000 wide** | edges match; ridge at row 140 |
| 12 | `assets/backdrop/hills_near.png` | **exactly 2200 wide** | edges match; ridge at row 260 |
| 13 | `assets/backdrop/sky.png` | 1280×900 | full-bleed wash |
| 14 | `assets/props/boulder.png` | 64×64 | centered |
| 15 | `assets/props/plinth.png` | 64×64 | centered |
| 16 | `assets/props/vine_gate.png` | 96×128 | band x −15…15, y −50…50 |
| 17 | `assets/props/thorn_gate.png` | 96×128 | band x −18…18, y −50…50 |
| 18 | `assets/props/flower_strength.png` | 96×160 | bloom (48, 110); bottom → +36 |
| 19 | `assets/props/flower_embers.png` | 96×160 | bloom (48, 110); bottom → +36 |
| 20 | `assets/props/sketch_page.png` | 32×32 | centered |
| 21 | `assets/props/torch.png` | 48×96 | cup mouth (24, 66); bottom → +30 |
| 22 | `assets/props/fireball.png` | 32×32 | centered |
| 23 | `assets/props/wonder_gate.png` | 256×480 | bottom edge = ground line |
| 24 | `assets/props/brambling.png` | 96×96 | centered; blink/poof code-drawn |
| 25 | `assets/props/bramble_patch.png` | 128×32 | horizontally seamless |
| 26 | `assets/props/checkpoint_lantern.png` | 48×96 | post + housing only; bottom → +30 |
| 27 | `assets/props/tree.png` | 256×512 | trunk base at bottom edge |
| 28 | `assets/props/mushroom.png` | 64×64 | centered; squash beat code-drawn |
| 29 | `assets/props/pebble.png` | 32×32 | centered |
| 30 | `assets/props/butterfly.png` | 32×32 | centered; flutter + glow code-drawn |

## How delivery is verified

- **Per area, on arrival:** we commit the PNGs, wire the consumer, and
  re-run the full headless suite — behavior and collision must stay
  untouched. Conditional checks pin the wiring (Lumi's fall and push
  must differ from their remaps once they exist — and once round 4's
  `crouch.png`/`slide.png` are painted, crouch must differ from its
  land remap and slide from its run remap; the hill bands must be
  exactly 2000/2200 px wide).
- **Lumi's loader is per-file** (the E2 loader, landed with the round-3
  deliveries): each state loads its own PNG as it arrives — a missing
  state falls back to its remap (crouch→land, slide→run until painted),
  and the code-drawn chibi shows only when no frame exists at all.
- **Paint quality is user QA:** machine gates can't judge art. After each
  area wires, review it side-by-side against `visuals/` and iterate by
  re-painting — the engine always consumes the latest PNG as-is.
