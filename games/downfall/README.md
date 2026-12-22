# Downfall

> **Glide down into new worlds.** A 3D web game about leaving the sky —
> paraglider open, worlds below.

Downfall is a relaxing, Breath of the Wild–inspired 3D game that runs
in a browser tab — no install, no launcher, no gaming rig. The core
idea: **you glide or swing down mountains into new worlds.** You spawn
300 m high with the canopy already open, and the descent is the first
playable minute: read the terrain from altitude, bank toward a landing
spot, touch down where you choose.

Current state: a playable vertical slice — Windcrag, one procedural
island with an authored low-poly look: sky spawn, three aerial modes
(glider, wingsuit dive, freefall), and a third-person character on the
ground.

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
   performance budget (single-draw-call terrain, no shadows yet) — and
   those constraints are the style, not a compromise.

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
landing. Nothing else is visible during gameplay: no hints, no buttons.
Controls live in exactly one place — the `Esc` pause menu.

**Locked decisions for the slice:** English-first UI · toon-shaded
procedural art (no model or texture assets) · no glide resource model
(stamina/thermals later) · minimal dark "open sky" HUD language
(shipped; design in `.opencode/design/downfall-hud/`).

## What's playable today

- **Windcrag** — a 512 m procedural island: rolling hills, a central
  massif, corner highlands; height bands from shore through grass,
  forest, and rock to a single snowcap, toon-shaded with vertex colors
  in a warm late-afternoon palette, ringed by a calm sea under a
  golden-haze sky.
- **Sky spawn & glide** — you start at 300 m, canopy open. Camera-relative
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
- **Props & landmarks** — 590 seeded, instanced props (conifers,
  boulders, drifting clouds) and three POIs worth gliding toward: a
  hilltop beacon, a shore hamlet with lit windows, and the great tree.
- **Analytic landing** — exact terrain-height queries (no tunneling
  through slopes); touching down seamlessly mounts the ground character
  at the landing point.
- **Third-person character** — walk, run, jump and double jump via the
  ecctrl controller on Rapier physics (heightfield collider for the
  terrain), with jump-'n'-run feel: coyote time, a jump buffer, variable
  jump height, and mid-air steering. The camera follows the interpolated
  physics transform, so walking pans smoothly on any refresh rate.
- **Redeploy** — press `F` while airborne (e.g. after a jump) and the
  canopy opens again. Glide → land → explore → jump → glide, repeatable.
- **HUD & pause menu** — during play the screen shows only a small
  floating-text cluster (world name, flight state, altitude · speed).
  `Esc` opens a pause menu that lists the controls and pauses the game.
- **State** — the game is a four-phase loop (`falling` / `gliding` /
  `jumpsuit` / `grounded`) in a zustand store; mid-air switches keep the
  live position and speed. HUD values (altitude, speed) already flow,
  integer-throttled against per-frame re-renders.

## Controls

| Input                    | Action                                                     |
| ------------------------ | ---------------------------------------------------------- |
| `W A S D` / arrow keys   | Move · steer in the air                                     |
| `Shift` (hold)           | Run · hold in air for jumpsuit                             |
| `Space`                  | Jump · press again mid-air (double jump)                   |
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
  (heightfield collider)
- **ecctrl** — third-person character controller
- **zustand** — phase & HUD state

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
    app/                layout + full-viewport page
    components/game/
      game-mount.tsx     client-only mount (dynamic scene import)
      scene.tsx          Canvas: gradient dome, fog, lights, Physics
      terrain.tsx        displaced plane + heightfield collider
      water.tsx          calm sea plane at y 1.2 (no collider)
      character.tsx      ecctrl character + jump state machine (grounded phase)
      pilot.tsx          low-poly pilot: stride + one pose per aerial phase
      airborne.tsx       flight controller: freefall, glider, jumpsuit
      canopy.tsx         arc-cell wing, suspension lines (vertex colors)
      wingsuit.tsx       membrane wings + leg web (jumpsuit only)
      props.tsx          instanced conifers, boulders, drifting clouds
      pois.tsx           beacon, shore hamlet, great tree
      camera-rig.tsx     mouse-orbit follow camera: pointer capture, speed-scaled
      keymap.ts          KeyboardControls map
    lib/
      terrain.ts         WORLD constants, deterministic terrainHeight/terrainColor
      palette.ts         Windcrag palette, band thresholds, shared toon ramp
      props.ts           seeded deterministic prop placement
      store.ts           zustand phase state + HUD values
      player.ts          per-frame player tracking (outside React state)
      camera.ts          mouse-look orbit state + offset math (outside React state)
  visuals/               concept-art references (local, untracked)
```

## Next steps

1. **Windcrag world art redesign** — the drafted follow-up
   (`.opencode/design/downfall-world/` rev 2): cerulean sky palette,
   faceted canyon terrain, floating sky islands, the new Skyfarer
   model and wooden-spar glider, per-state camera/FOV, wind VFX, and
   spawning straight into freefall.
2. **Coins & world unlock** — collectible coins; enough coins opens the
   next world. First progression loop.
3. **Second world, unique scene** — prove the "new world" promise: a
   distinct landscape, palette, and mood, entered from the sky.
4. **Lofi soundtrack & ambience** — the relaxing backbone; soft audio,
   gentle day-night light.
5. **Later** — thermals/stamina, save games, gamepad/touch, shadows &
   postprocessing.
