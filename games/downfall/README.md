# Downfall

> **Glide down into new worlds.** A 3D web game about leaving the sky —
> paraglider open, worlds below.

Downfall is a relaxing, Breath of the Wild–inspired 3D game that runs
in a browser tab — no install, no launcher, no gaming rig. The core
idea: **you glide or swing down mountains into new worlds.** You step
off a launch plank ~3,000 m up, into freefall — the canopy stays folded
until `F` — and descend the **Sky Trail**: an ordered line of **27
landable stops** zigzagging down the fall line in short forgiving
beats, bridged pairs forming short rideable trail segments, a painted
course path across the decks, and scenery isles flanking the line —
past cascading waterfalls and mountain cave tunnels, down to the canyon
Mainland below, where the last stop glides onto the downhill track's
start butte.

Current state: a playable vertical slice — a **3 km Sky Trail** (an
ordered descent of 27 stops down the fall line) through landable sky
worlds, outer isles, and long surf meadows onto a **wide
Firstlight mainland** (~450 m shore) in an **endless archipelago**, **9
walkable & flyable cave tunnels**, **five cycling worlds**, and a
**grounded Bottom Portal Well** — the finish of an **authored downhill
track** that carves the Mainland mountain into three stacked tiers of
rideable benches and cliff lips (`src/lib/track.ts`). Ride it down
into the portal plaza and dive the well: a cloud passage hands you
into the next world already falling. Ground movement is walk-or-surf:
downhill momentum rides a board down the slope, and deep water is no
slog — it softly returns you to the last trail you stood on. No
loading screens, no floating guide rings. Art direction: **PAINTED
DAY** (`.opencode/design/downfall-webgl-redesign/`).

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

**Art direction: PAINTED DAY — one day, five falls.** The five-world
cycle is one long day; every fall is an hour of light. You leave a
rose dawn (Firstlight), burn through a honey afternoon (Honeylight),
cross a fresh green morning (Terramar), still into a mauve dusk
(Vesper), and land in a silver night (Moonwake) — and the next cycle
is another day. The world is painted, not photographed: matte gouache
(`roughness 1.0`, `metalness 0`, saturation down), one tonal family
per world plus one reserved marigold accent, deep-dome → pale-horizon
skies that read like screen-printed posters, fog used as a painting
tool, and a soft postprocessing **varnish** — luminance-thresholded
bloom on lights only, a gentle vignette, 3% paper grain (design:
`.opencode/design/downfall-webgl-redesign/`). Where the old look was
one bright candy diorama at a fixed golden hour, PAINTED DAY is a
record sleeve you fall through — five of them, one per hour.
Reference images live in a local, untracked `visuals/` directory —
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
(architecture: `.opencode/design/downfall-hud/`; the PAINTED DAY
restyle lives in §9 of the redesign doc).

## What's playable today

- **Endless archipelago** — the world no longer ends at Windcrag's
  shore: deterministic islands stream in on a jittered lattice across
  an open turquoise sea while you glide. Terrain is chunk-streamed
  around the player in LOD tiers (64-segment near patches with
  heightfield colliders and per-chunk props, coarser tiles out toward
  the fog), built on a per-frame time budget — new parts of the world
  load while flying, old parts unload behind. Ditching between
  islands is wading, not a fail state — and past the deep-water
  threshold the water itself carries you back to the last trail you
  stood on.
- **The Sky Trail (`0–3,000 m`)** — the ordered descent: **27 landable
  stops** zigzag down the fall line in short forgiving beats through
  the five fixed hub anchors (Olympus, Highspire, the Sporewood Lagoon,
  the Windmill Canals, Cloud-Watch); four bridged pairs join into
  short rideable trail segments, and a **painted course path** crosses
  the decks in the mainland ribbon's trail tones. Off-route isles —
  the horizon spires and four long surf meadows among them — stay
  landable scenery flanking the line. The last stop glides onto the
  downhill track's start butte, so one authored line runs from the
  3 km launch plank to the Bottom Portal Well (course tables:
  `COURSE`/`COURSE_LINKS` in `src/lib/sky-islands.ts`, with the
  descent's beats asserted at module load). Matte flat-faceted
  low-poly facets read as brushstrokes (PAINTED DAY §4) over a
  widened mainland with coastal headlands; cascading waterfalls, pond
  terraces, floating rock shards, and 9 bidirectional cave tunnels
  offer alternate ways down.
- **Five cycling worlds — one long day** — Firstlight (rose dawn),
  Honeylight (honey afternoon), Terramar (fresh green morning), Vesper
  (mauve dusk) and Moonwake (silver night), in cycle order: each with
  its own terrain shape, palette, sky, fog, water and tree tints
  (design: `.opencode/design/downfall-webgl-redesign/`). The cycle
  repeats with fresh seeds — no revisit repeats.
- **Downhill track (`src/lib/track.ts`)** — an authored winding route
  down the Mainland mountain, carried by every world's terrain math:
  three stacked ground tiers of carved benches (6–14° sustained
  grades, steeper cliff-lip chutes), braided lines that merge and
  split, narrow cliff lips to drop a tier, a painted trail ribbon on
  the treads, and the scatter kept off the corridor — the mountain
  dresses right up to the moat. It starts at the butte where the Sky
  Trail's last stop lands and runs down to the portal plaza.
- **Grounded Bottom Portal Well** — a horizontal stone-and-cloud vortex
  recessed into the lowest Mainland chasm floor (`(0, 3.4, 48)`),
  reachable from the canyon above or through the Mainland's West & East
  underground tunnels (never floating in mid-air) — and the downhill
  track's finish line: the carved benches ride down into the portal
  plaza, where the basin blend hands over to the well. Dive or step
  into the aperture and the camera plunges through a cloud passage.
  Behind the cover the world swaps; the cover parts on the next
  world's high sky and you are already falling, heading and speed
  carried through.
- **Sky spawn & freefall** — you step off the Sky-Arch Sanctum's
  launch plank at `2,998 m`, canopy folded; `F` opens it. Camera-relative
  steering with banking turns, 13.5 m/s floaty cruise, damped descent
  toward a −4.2 m/s sink.
- **Mouse-orbit camera** — click the world to capture the mouse and the
  view swings freely: yaw orbits the player, pitch tilts from a
  near-level horizon read to near top-down (reading the terrain is the
  glide's verb). An untouched mouse keeps the shipped chase view exactly
  — the orbit's zero is the old `(0, 4, -7)` offset. Grounded WASD
  re-frames automatically (the ground probe reads the camera); airborne
  A/D
  always bank the craft's own left/right, so no orbit angle can invert
  a held turn — looking around mid-glide never changes your line (a
  front-on view mirrors the veer on screen, the standard free-look
  trade-off). `Esc` releases the mouse together with
  the pause menu; Resume re-captures. Where pointer lock is unavailable
  (sandboxed iframes), holding the left button and dragging orbits
  instead.
- **Three aerial modes** — switch mid-air with no seam: hold `Shift` to
  dive in the jumpsuit (42 m/s, a taut delta with membrane wings),
  release to float in freefall (−28 m/s sink, steering still works),
  press `F` to open or close the canopy. Position, heading, and speed
  carry through every switch. A fast, low wingsuit ride sits on a
  **ground-effect cushion**: below ~14 m over the terrain the sink
  eases toward a gentle climb, so flying the descending track low
  sustains and builds speed instead of lawn-darting (a held Space
  dive still wins).
- **Authored pilot** — a low-poly street skater with procedural animation:
  a foot-synced stride blending walk and run, idle breathing on the
  ground, a board under the feet while surfing, and three flight poses —
  a hanging hang-glide stance, a wind-buffeted freefall arch, and a
  swept wingsuit dive. `Esc` holds any pose mid-air.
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
- **Third-person character** — walk, run, jump and double jump on a
  kinematic Rapier probe (the same meshes you see). Coyote time, jump
  buffer, variable jump height. **Ground surfing** is the downhill gait:
  momentum carries, downhill feeds speed, uphill taxes it, `A`/`D` carve,
  `W` pumps, hold `S` to stop and stay, and a lip launch keeps the ride.
  A jump takes skate-style tricks: `A`/`D` spin, `W` grab, `S` kickflip.
  Walking keeps flats, tunnels, standstill, and uphill. The board hides
  in the air.
- **Water checkpoint reset** — deep water (past the wading threshold)
  is a soft return, not a slog: the flight re-arms a metre above the
  last dry trail you stood on (`src/lib/checkpoint.ts`) and lands you
  back on it behind a short water-tinted fade. Shallow shoreline
  wading is unchanged, the Bottom Portal Well stays diveable, and a
  fresh world's checkpoint starts at its spawn column — ditch before
  touching land and the shipped wading still stands.
- **Redeploy** — press `F` while airborne (e.g. after a jump) and the
  canopy opens again. Glide → land → explore → jump → glide, repeatable.
- **HUD & pause menu** — during play the screen shows only a small
  floating-text cluster (world name, flight state, altitude · speed).
  `Esc` opens a pause menu that lists the controls and pauses the game.
- **State** — the game is a four-phase loop (`falling` / `gliding` /
  `jumpsuit` / `grounded`) in a zustand store; mid-air switches keep the
  live position and speed. The store also carries the world index,
  name, the jump beat (`active` / `veil`) and the water-reset beat
  (`respawning`), so the HUD, the veil curtain, the respawn wash and
  the scene swap stay in lockstep. HUD values (altitude,
  speed) already flow, integer-throttled against per-frame re-renders.

## Controls

| Input                    | Action                                                     |
| ------------------------ | ---------------------------------------------------------- |
| `W A S D` / arrow keys   | Move · steer in the air                                     |
| `Shift` (hold)           | Run · hold in air for jumpsuit                             |
| `Space`                  | Jump · press again mid-air · hold in air to dive faster     |
| Jump + `A`/`D`           | Spin                                                       |
| Jump + `W`               | Grab                                                       |
| Jump + `S`               | Kickflip                                                   |
| `F` (while airborne)     | Open & close glider (mid-air)                              |
| `S` / `↓`                | Stop and stay on the ground · hover while gliding          |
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
- **@react-three/postprocessing** — the varnish pass: bloom, vignette,
  paper grain, with a hand-forceable degradation ladder
- **Rapier physics via @react-three/rapier** — terrain collision
  (per-chunk heightfield colliders) and the grounded character's
  kinematic probe (raycast floor / walls / headroom, `lib/contact.ts`)
- **zustand** — phase, HUD & world-jump state

The scene is client-only: it mounts via `next/dynamic` with
`ssr: false` in `src/components/game/game-mount.tsx`, because Rapier's
WASM can't run on the server. Browsers without WebGL 2 get a styled
static fallback instead of a crashed canvas.

### Why flight is authored math

All three aerial modes skip Rapier entirely — pure `useFrame` transform
math plus analytic `terrainHeight` sampling. That gives an exact landing
check (no mid-slope tunneling, at any sink rate), a stable feel that
tuning constants control (`FLIGHT` in `airborne.tsx`), and zero
fighting between a physics engine and a flight model. The ground
character is the opposite: a kinematic probe over the physics world —
raycast floor, walls and headroom (`lib/contact.ts`) with authored
stepping (`lib/ground.ts`) — because walking should read exact and
terrain-true without a physics body fighting the authored gaits. Its
jump feel is authored on top (`lib/ground.ts` + `character.tsx`):
every jump — ground, coyote, double, buffered — is one state machine
over that probe, plus a release-cut for variable jump height.
The store's phase switch is the hand-off point between the two.

### Look-tuning knobs

The redesign's look follows the same convention — named constant
blocks next to what they tune:

- **Light rig** — `scene.tsx`: `SUN_INTENSITY` / `HEMI_INTENSITY` /
  `BOUNCE_INTENSITY` / `SUN_HALO_OPACITY` (one slot per world, in
  cycle order) and `DOME_SIGNATURES` (each hour's dome effect).
- **Color truth** — `src/lib/worlds.ts` (per-world palettes, fog
  ranges, water, veil) and `src/lib/palette.ts` (world-0 bands, the
  day-neutral gear wardrobe, shared landmark tones).
- **Resolution** — the `dpr={[1.25, 1.75]}` clamp on the Canvas in
  `scene.tsx`.
- **Varnish** — `postprocessing.tsx`: `FORCED_TIER` (hand force) and
  `WINDOW_FRAMES` / `BAD_WINDOW_MS` / `BAD_WINDOWS_TO_DROP` /
  `TAB_RESTORE_S` — the adaptive ladder drops to the low tier after
  two consecutive 120-frame windows averaging over 17.5 ms, one-way
  per session. Repeatable on any machine with `?dfx=high|low|off` on
  the URL, or by setting `FORCED_TIER`.

## Project layout

```
games/downfall/
  src/
    app/                 layout + full-viewport page; globals.css (design tokens, HUD, veil, name-line & respawn-wash styles)
    components/game/
      game-mount.tsx      client-only mount (dynamic scene import, WebGL2 fallback)
      scene.tsx           Canvas: gradient dome, fog, lights, Physics; world-reactive palette
      postprocessing.tsx  the varnish: bloom · vignette · grain + degradation ladder (?dfx=)
      chunks.tsx          endless-terrain streaming manager: LOD tiers, colliders, chunk props
      water.tsx           per-world sea: depth-tinted inner mesh + far skirt (no collider)
      portal.tsx          Cloud-Ring: per-world stone arc, brass studs, marigold rune ribbon
      world-jump.tsx      jump-beat clock: commit (world swap), reveal, end
      character.tsx       grounded controller: the probe frame, jump & water-reset hand-offs
      pilot.tsx           low-poly pilot: stride + one pose per aerial phase
      airborne.tsx        flight controller: freefall, glider, jumpsuit; ground effect, portal crossing & respawn
      canopy.tsx          arc-cell wing, suspension lines (vertex colors)
      wingsuit.tsx        membrane wings + leg web (jumpsuit only)
      wind-lines.tsx      state-reactive wind-streak VFX (single instanced mesh)
      props.tsx           authored world-0 scatter (clouds & birds always) + shared geometries
      pois.tsx            six Windcrag landmarks (bridge, fortress, waterfalls, …)
      sky-islands.tsx     39 sky islands: the Sky Trail's stops, bridges, painted path & scatter (decks from lib/sky-islands)
      camera-rig.tsx      mouse-orbit follow camera: pointer capture, speed-scaled
      keymap.ts           KeyboardControls map
      hud.tsx             DOM overlay: HUD cluster, pause menu, world-name cross-fade, respawn wash
    lib/
      terrain.ts          endless terrainHeight (Windcrag + seeded lattice), surface registry
      track.ts            the authored downhill track: nodes, three tiers, cliff lips, corridor clearance
      chunks.ts           patch builds: displaced mesh, collider heights, chunk scatter
      worlds.ts           five-world roster: palettes, terrain params, RING, cycle seeds
      sky-islands.ts      sky-island deck truth + the Sky Trail course tables (COURSE/COURSE_LINKS)
      palette.ts          world-0 constants, gear wardrobe, shared landmark tones
      props.ts            seeded deterministic prop placement
      contact.ts          the grounded probe: raycast floor, wall traverse, headroom
      ground.ts           grounded stepping: stand/wade/jump machine, checkpoint capture & deep-water trigger
      slide.ts            steer & surf math: walk vs ride, carve, pump, stop-and-stay
      store.ts            zustand phase, HUD & world-jump state
      checkpoint.ts       the deep-water reset's trail checkpoint (module state)
      player.ts           per-frame player tracking (outside React state)
      camera.ts           mouse-look orbit state + offset math (outside React state)
  visuals/                concept-art references (local, untracked)
```

## Next steps

1. **Coin gate on the Cloud-Ring** — collectible coins; the ring
   starts as quiet dormant stone over solid mist and ignites its
   marigold runes, swirls and light-ribbon once the goal is hit (the
   design's unlock signal — zero popup text). First progression loop.
2. **Bespoke per-world landmarks** — Firstlight has its six authored
   landmarks; give the other four worlds theirs, themed to their hour
   of light.
3. **Lofi soundtrack & ambience** — the relaxing backbone; soft audio.
4. **Later** — thermals/stamina, save games, gamepad/touch.
