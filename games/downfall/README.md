# Downfall

> **Glide down into new worlds.** A 3D web game about leaving the sky —
> paraglider open, worlds below.

Downfall is a relaxing, Breath of the Wild–inspired 3D game that runs
in a browser tab — no install, no launcher, no gaming rig. The core
idea: **you glide or swing down mountains into new worlds.** You step
off a launch plank 342 m up, into freefall — the canopy stays folded
until `F` — and the descent is the first playable minute: read the
terrain from altitude, bank toward a landing spot, touch down where
you choose.

Current state: a playable vertical slice — an **endless archipelago**
of chunk-streamed islands around the authored home island of
**Windcrag**, **five cycling worlds** with their own terrain shapes and
palettes, and a **Cloud-Ring portal**: dive through it and a cloud veil
hands you into the next world mid-fall. No loading screens.

## The design idea — what we want to do

Downfall is built around one observation: the best minute in Breath of
the Wild is the glide. The moment you step off a ledge, canopy open, and
the world spreads out beneath you — steering matters, altitude matters,
and where you land is your first real decision. Most games spend that
feeling once, on an intro. We want to make it the way you enter **every**
world.

The pitch in one sentence: **a game where falling is travel.** You don't
walk into new worlds — you glide or swing down mountains into them.

What follows from that:

1. **The sky is the front door.** No menu maze, no loading corridor, no
   tutorial. You spawn at altitude, canopy open, world below — and within
   ten seconds you're playing. The descent sets the tone, teaches
   steering, and hands you your first choice (where to land) before your
   feet ever touch the ground.
2. **The fall is playable, not a cutscene.** The glide is camera-relative
   steering with banking turns and a damped sink — it reads as a light
   aircraft, not a falling rock. And it is deliberately _authored, not
   simulated_: the glider is not a physics body, it's tuned transform math
   (a cruise you can brake to a standstill, vertical speed eased toward
   terminal velocity, analytic terrain landing). If it feels right, it
   is right.
3. **Many worlds, one verb.** Landing is not the end of the glide, it's a
   pause in it: jump, press F, and you're flying again. The loop — glide,
   land, explore, jump, glide — is one continuous verb, and it carries
   across every world we build. The wingsuit adds the fast, committed
   line down; thermals and stamina can add risk and reward.
4. **Progression is collecting, not fighting.** Later, each world holds
   **coins to collect**, and gathering enough of them **opens the next
   world**. There is no combat, no fail state — you explore because the
   world is worth exploring, and the coins give the glide a destination.
5. **Every world is a unique scene.** Not a reskin: each world gets its
   own distinct landscape, palette, and mood — a new place to fall into.
   The mountain you leave is never the mountain you land on.
6. **Relaxing first.** This is a chill game — no timers, no threats, no
   pressure. A **chilling lofi atmosphere** (soft beats, warm tones,
   slow light) carries the whole experience. You play Downfall the way
   you put on a lofi mix: to breathe, not to sweat.
7. **A browser tab is enough.** Web-native or it doesn't exist. That
   constrains the art (toon-shaded, readable silhouettes) and the
   performance budget (props instanced into single draw calls,
   chunk-streamed terrain on a per-frame build budget, soft shadows) —
   and those constraints are the style, not a compromise.

**Art direction:** bright, toon-shaded, readable from altitude — you
_read_ the world while you fall into it. Warm palettes, gentle light,
lofi-album-cover moods. The shipped look (design:
`.opencode/design/downfall-world/`) is a warm late-afternoon island: a
golden-haze horizon that melts into the fog, banded terrain from shore
to a single snowcap, an animated low-poly pilot under an arc-cell
canopy, and landmark POIs worth steering toward. Reference images live
in a local, untracked `visuals/` directory (BotW glider, wingsuit,
low-poly landscapes, The Lightbringer's floating-text minimalism) —
concept art on disk, not part of the repo.

**HUD philosophy: the world is the UI.** Like BotW mid-glide, the screen
stays empty except a small floating-text cluster (world name, flight
state, altitude · speed). Altitude turns amber below 50 m — brace for
landing. A world jump sweeps a tinted cloud veil across the screen
while the cluster stays mounted. Nothing else is visible during
gameplay: no hints, no buttons. Controls live in exactly one place —
the `Esc` pause menu.

**Locked decisions for the slice:** English-first UI · toon-shaded
procedural art (no model or texture assets) · no glide resource model
(stamina/thermals later) · minimal dark "open sky" HUD language
(shipped; design in `.opencode/design/downfall-hud/`).

## What's playable today

- **Endless archipelago** — the world no longer ends at Windcrag's
  shore: deterministic islands stream in on a jittered lattice across
  an open turquoise sea while you glide. Terrain is chunk-streamed
  around the player in LOD tiers (64-segment near patches with
  heightfield colliders and per-chunk props, coarser tiles out toward
  the fog), built on a per-frame time budget — new parts of the world
  load while flying, old parts unload behind. Ditching between
  islands is waist-deep wading, not a fail state.
- **Windcrag, the home island** — the authored world 0: faceted
  canyon, terraces and crags; height bands from shore through grass
  and rock to a single snowcap, toon-shaded vertex colors in a warm
  late-afternoon palette. Four floating sky-island sanctuaries hang
  between 166 and 344 m — you spawn on the highest one.
- **Five cycling worlds** — Windcrag plus Canopyreach (jungle),
  Sunspire (desert), Frostfjord (snow above, lagoon below) and
  Starfall (twilight crystal caldera), each with its own terrain
  shape, palette, sky, fog, water and tree tints (design:
  `.opencode/design/downfall-worlds/`). The cycle repeats with fresh
  seeds — no revisit repeats.
- **The Cloud-Ring world jump** — a colossal stone-and-gold ring
  stands in the sea lane south of Tinker Cove, its gold light-ribbon
  visible from altitude. Dive through the aperture and a ~1.5 s cloud
  veil sweeps the screen — rushing faceted cloud shards tinted toward
  the next world — while the world swaps behind the curtain. You
  burst out at 342 m over the new world's spawn with heading, speed
  and aerial state carried through; the HUD never unmounts.
- **Sky spawn & freefall** — you step off the Sky-Arch Sanctum's
  launch plank at 342 m, canopy folded; `F` opens it. Camera-relative
  steering with banking turns, 8 m/s floaty cruise, damped descent
  toward a −3.5 m/s sink.
- **Mouse-orbit camera** — click the world to capture the mouse and the
  view swings freely: yaw orbits the player, pitch tilts from a
  near-level horizon read to near top-down (reading the terrain is the
  glide's verb). An untouched mouse keeps the shipped chase view exactly
  — the orbit's zero is the old `(0, 4, -7)` offset. Grounded WASD
  re-frames automatically (ecctrl reads the camera); airborne A/D
  always bank the craft's own left/right, so no orbit angle can invert
  a held turn — looking around mid-glide never changes your line (a
  front-on view mirrors the veer on screen, the standard free-look
  trade-off). `Esc` releases the mouse together with
  the pause menu; Resume re-captures. Where pointer lock is unavailable
  (sandboxed iframes), holding the left button and dragging orbits
  instead.
- **Three aerial modes** — switch mid-air with no seam: hold `Shift` to
  dive in the jumpsuit (36 m/s, a taut delta with membrane wings),
  release to float in freefall (−22 m/s sink, steering still works),
  press `F` to open or close the canopy. Position, heading, and speed
  carry through every switch.
- **Authored pilot** — a low-poly toon pilot with procedural animation:
  a foot-synced stride blending walk and run, idle breathing on the
  ground, and three flight poses — a hanging hang-glide stance, a
  wind-buffeted freefall arch, and a swept wingsuit dive — plus
  permanently worn flight goggles. `Esc` holds any pose mid-air.
- **Authored canopy** — an arc-cell paraglider wing: tapered tips, a
  banded sail, suspension lines to two risers, and a spring that lags
  the steering tilt. The same canopy serves sky spawn and `F` redeploy.
- **Props & landmarks** — a seeded, instanced scatter across the home
  island (clump and umbrella trees, boulders, cliff outcrops, trail
  cobbles, drifting clouds, sky birds) plus per-chunk streamed trees
  and boulders tinted per world, and six authored landmarks worth
  gliding toward: the chasm suspension bridge, the cliffside bastion
  fortress with stone viaduct and cargo crane, multi-tier canyon
  waterfalls, a trader outpost, Sailor's Tinker Cove, and a canyon
  fly-through arch with a waterwheel mill.
- **Analytic landing** — exact terrain-height queries (no tunneling
  through slopes); touching down seamlessly mounts the ground character
  at the landing point.
- **Third-person character** — walk, run, jump and double jump via the
  ecctrl controller on Rapier physics (heightfield collider for the
  terrain), with jump-'n'-run feel: coyote time, a jump buffer, variable
  jump height, and mid-air steering. The camera follows the interpolated
  physics transform, so walking pans smoothly on any refresh rate.
  Steepness-triggered slope slide: cross a steep slope with downhill
  momentum and the stride melts into a carving crouch — no button, the
  terrain is the invitation, and a glide's touchdown hands its momentum
  straight into the slide.
- **Redeploy** — press `F` while airborne (e.g. after a jump) and the
  canopy opens again. Glide → land → explore → jump → glide, repeatable.
- **HUD & pause menu** — during play the screen shows only a small
  floating-text cluster (world name, flight state, altitude · speed).
  `Esc` opens a pause menu that lists the controls and pauses the game.
- **State** — the game is a four-phase loop (`falling` / `gliding` /
  `jumpsuit` / `grounded`) in a zustand store; mid-air switches keep the
  live position and speed. The store also carries the world index,
  name and the jump beat (`active` / `veil`), so the HUD, the veil
  curtain and the scene swap stay in lockstep. HUD values (altitude,
  speed) already flow, integer-throttled against per-frame re-renders.

## Controls

| Input                    | Action                                                     |
| ------------------------ | ---------------------------------------------------------- |
| `W A S D` / arrow keys   | Move · steer in the air                                     |
| `Shift` (hold)           | Run · hold in air for jumpsuit                             |
| `Space`                  | Jump · press again mid-air · hold in air to dive faster     |
| `F` (while airborne)     | Open & close glider (mid-air)                              |
| `S` / `↓` (while gliding) | Brake to a hover — hold to stay still, release to cruise    |
| Mouse (click to capture) | Orbit the camera · `Esc` releases                          |
| `Esc`                    | Open/close pause menu (game pauses; controls listed there) |

Keyboard and mouse for now — touch and gamepad come later.

## Run

```sh
cd games/downfall
npm install
npm run dev
```

or from the repo root:

```sh
npm run dev --prefix games/downfall
```

`next dev` serves on port 3000 and auto-increments if taken . Node 22 (`.nvmrc`;
engines floor 20.9).

Verify:

```sh
npm run lint
npm run typecheck   # after a build/dev boot generated next-env.d.ts
npm run build
```

## Stack

- **Next.js 16 (App Router) + TypeScript + Tailwind CSS 4** — app shell
  mirrors the sibling game `murder-labyrinth/`
- **three.js + React Three Fiber (+ drei)** — rendering, an authored
  gradient-dome sky, `KeyboardControls`
- **Rapier physics via @react-three/rapier** — terrain collision
  (per-chunk heightfield colliders)
- **ecctrl** — third-person character controller
- **zustand** — phase, HUD & world-jump state

The scene is client-only: it mounts via `next/dynamic` with
`ssr: false` in `src/components/game/game-mount.tsx`, because Rapier's
WASM can't run on the server.

### Why flight is authored math

All three aerial modes skip Rapier entirely — pure `useFrame` transform
math plus analytic `terrainHeight` sampling. That gives an exact landing
check (no mid-slope tunneling, at any sink rate), a stable feel that
tuning constants control (`FLIGHT` in `airborne.tsx`), and zero
fighting between a physics engine and a flight model. The ground
character is the opposite: a full physics body, because walking should
obey the terrain. Its jump feel is authored on top in
`character.tsx` (`JUMP`): every jump — ground, coyote, double, buffered —
is one state machine that pulses ecctrl's jump input so the physics
spring never eats a takeoff, plus a release-cut for variable jump height.
The store's phase switch is the hand-off point between the two.

## Project layout

```
games/downfall/
  src/
    app/                 layout + full-viewport page; globals.css (HUD, veil & name-line styles)
    components/game/
      game-mount.tsx      client-only mount (dynamic scene import)
      scene.tsx           Canvas: gradient dome, fog, lights, Physics; world-reactive palette
      chunks.tsx          endless-terrain streaming manager: LOD tiers, colliders, chunk props
      water.tsx           per-world sea: depth-tinted inner mesh + far skirt (no collider)
      portal.tsx          Cloud-Ring: stone arc, brass studs, swirls, gold light-ribbon
      world-jump.tsx      jump-beat clock: commit (world swap), reveal, end
      character.tsx       ecctrl character + jump state machine (grounded phase)
      pilot.tsx           low-poly pilot: stride + one pose per aerial phase
      airborne.tsx        flight controller: freefall, glider, jumpsuit; portal crossing & respawn
      canopy.tsx          arc-cell wing, suspension lines (vertex colors)
      wingsuit.tsx        membrane wings + leg web (jumpsuit only)
      wind-lines.tsx      state-reactive wind-streak VFX (single instanced mesh)
      props.tsx           authored world-0 scatter (clouds & birds always) + shared geometries
      pois.tsx            six Windcrag landmarks (bridge, fortress, waterfalls, …)
      sky-islands.tsx     four floating sanctuaries (decks from lib/sky-islands)
      camera-rig.tsx      mouse-orbit follow camera: pointer capture, speed-scaled
      keymap.ts           KeyboardControls map
      hud.tsx             DOM overlay: HUD cluster, pause menu, cloud-veil curtain
    lib/
      terrain.ts          endless terrainHeight (Windcrag + seeded lattice), surface registry
      chunks.ts           patch builds: displaced mesh, collider heights, chunk scatter
      worlds.ts           five-world roster: palettes, terrain params, RING, cycle seeds
      sky-islands.ts      sky-island deck truth (gameplay + visual data)
      palette.ts          Windcrag palette, band thresholds, shared toon ramp
      props.ts            seeded deterministic prop placement
      store.ts            zustand phase, HUD & world-jump state
      player.ts           per-frame player tracking (outside React state)
      camera.ts           mouse-look orbit state + offset math (outside React state)
  visuals/                concept-art references (local, untracked)
```

## Next steps

1. **Coin gate on the Cloud-Ring** — collectible coins; the ring
   starts as quiet dormant stone over solid mist and ignites its
   golden runes, swirls and light-ribbon once the goal is hit (the
   design's unlock signal — zero popup text). First progression loop.
2. **Bespoke per-world landmarks** — Windcrag has its six authored
   landmarks; give the other worlds theirs from the concept art:
   Canopyreach's world-tree temple, Sunspire's turquoise-domed bazaar,
   Frostfjord's stilt-village lagoon, Starfall's lantern bridges and
   crystal canyon.
3. **Lofi soundtrack & ambience** — the relaxing backbone; soft audio,
   gentle day-night light.
4. **Later** — thermals/stamina, save games, gamepad/touch,
   postprocessing.
