# Detective Shiro — Soramachi

From the repository root, run:

```sh
cd games/detective-shiro/browser
npm ci
npm start
```

Open **http://127.0.0.1:4173/**. This uses Node.js/npm to install Three.js and Python 3 to serve the game over HTTP. No build or Godot installation is needed. WebGL 2 enables the 3D outdoors. If WebGL 2 or Three.js is unavailable, the game falls back to the Canvas town.

- Click or tap the ground to walk, or a person or object to approach and interact.
- WASD / arrows move; Shift runs; Space jumps. E interacts. E or Space advances open dialogue.
- Press F to focus sunlight straight ahead, or right-click to aim and fire without walking. From 06:00 to 18:00, the first object in range catches the beam. Leaves burn, wood scorches, flowers wilt, the fountain steams, and stone just glints. Marks and wilted plants reset each day, and leaves return. You can also tap a leaf pile or use **Burn** with E.
- N opens the notebook and pauses time. Z cycles street, district and island views. The wheel or −/+ also zooms.
- Take the stairs west of the tea shop to Old Town, or select **Walk to Old Town** in the notebook. Lantern Bridge connects the upper terrace to Shrine Hill.
- Walk east past the school to East Market, Cloudwatch Tower and the Sky Garden. Market Steps between the kite shop and tea room lead up to Shrine Hill. Press N and select **Walk to Cloudwatch Tower** to go straight to its entrance.
- Inside Cloudwatch, click the wooden stairs or press E at their base to climb. Explore the map archive, signal room, observatory and rooftop. Use the **Downstairs** mat to descend one floor, or **Leave** / Escape to return directly to the street.
- Tap a building or press E at its entrance. Inside, inspect the room’s object, then use the **Outside** mat, **Leave** button or Escape to return. The bakery opens from 07:00 to 18:00; tap Yumi herself to talk.
- Ask Aoi about the missing ground. Townspeople follow looping routes and wait when you tap them or come within talking distance. Benches advance time; the bakery opens at 07:00 and Judge visits the fountain from 12:00 to 12:40.

Five puzzles are available from the start. Open the notebook with N and select a destination to walk straight to the puzzle, or find it by exploring:

- **The Travelling Satchel** — use three witness statements at the notice board to reconstruct a delivery route.
- **The Fountain’s Secret** — measure an exact amount with two different jugs at the plaza fountain.
- **The Borrowed Sun** — inspect the magnifying glass in Shiro’s Detective Agency and rotate mirrors to guide the beam to a star.
- **Nine Little Wishes** — inspect the Star Shrine’s stone lantern and light a grid of nine lanterns by flipping neighbouring lights together.
- **The Torn Postcard** — inspect the school’s notice board and slide the picture pieces back into place.

Each puzzle pauses the clock and offers Hint, Undo and Start over. Leave with Escape or × and return to resume. Solved cases earn a star in the notebook. Reloading starts a fresh game. Time continues across days, but the rest of the week’s story is not implemented.

`world.mjs` defines the walkable surfaces, rooms, object footprints, routes, schedule and clues. `terrain.mjs` maps between the walk grid and the elevated view so clicks, prompts and characters stay aligned. `landscape.mjs` builds the terraces, stairs, bridges, vegetation and flowing water. `outdoors.mjs` renders them with an orthographic Three.js camera, daylight, shadows and painted cutouts for characters and buildings.

`paint.mjs` handles camera tracking, sprite animation, effects and the Canvas fallback. `interior.mjs` paints the cutaway rooms. `game.mjs` connects input, time and the notebook. `puzzles.mjs` contains the rules and `puzzle-ui.mjs` handles the controls. Run `npm test` from this directory to check terrain projection, routes, room transitions, case progression and puzzle solutions.

Edit `walker()` calls in `world.mjs` to change NPC routes. Each takes an ID, sprite, width, speed in walking units per second and a loop of `[x, y, pauseSeconds]` stops. The first stop is the spawn point. Keep straight segments between stops clear of obstacles, including the return leg.

`art/shiro-steps.webp` is a 16-column sprite sheet built from Shiro’s directional poses. Each 240×400 frame belongs to one of four rows: side, front, back and side sprint. Horizontal movement mirrors the side views. Distance travelled drives the frame index.

`art/` contains local WebP exports from Detective Shiro’s character and town sprites, with scenery and terrain adapted from the project’s Sky Edge, Old Town, Plaza Bridge and Zoom Levels paintings. Kalam is bundled under the SIL Open Font License (see `art/kalam-license.txt`).
