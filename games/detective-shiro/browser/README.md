# Detective Shiro — Soramachi

From the repository root, run:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory games/detective-shiro/browser
```

Open **http://127.0.0.1:4173/**. No build, package install, Godot or external asset server is needed. Use HTTP rather than `file://` for ES modules.

- Click or tap the ground to walk, or a person or object to approach and interact.
- WASD / arrows move; Shift runs; Space jumps. E interacts. E or Space advances open dialogue.
- Press F to focus sunlight straight ahead, or right-click to aim and fire without walking. From 06:00 to 18:00, the first object in range catches the beam. Leaves burn, wood scorches, flowers wilt, the fountain steams, and stone just glints. Marks and wilted plants reset each day, and leaves return. You can also tap a leaf pile or use **Burn** with E.
- N opens the notebook and pauses time. Z cycles street, district and island views. The wheel or −/+ also zooms.
- Take the stairs west of the tea shop to Old Town, or select **Walk to Old Town** in the notebook. Lantern Bridge connects the upper terrace to Shrine Hill.
- Tap a building or press E at its entrance. Inside, inspect the room’s object, then use the **Outside** mat, **Leave** button or Escape to return. The bakery opens from 07:00 to 18:00; tap Yumi herself to talk.
- Ask Aoi about the missing ground. Townspeople follow looping routes and wait when you tap them or come within talking distance. Benches advance time; the bakery opens at 07:00 and Judge visits the fountain from 12:00 to 12:40.

Two puzzles are available from the start. Open the notebook and select a destination to walk there, or interact with it in town:

- **The Travelling Satchel** — use three witness statements at the notice board to reconstruct a delivery route.
- **The Fountain’s Secret** — measure an exact amount with two different jugs at the plaza fountain.

Each puzzle pauses the clock and offers Hint, Undo and Start over. Leave with Escape or × and return to resume. Solved cases earn a star in the notebook. Reloading starts a fresh game. Time continues across days, but the rest of the week’s story is not implemented.

`world.mjs` defines the walkable surfaces, rooms, object footprints, routes, schedule and clues. `paint.mjs` handles Canvas 2D rendering and the camera. `interior.mjs` paints the cutaway rooms. `game.mjs` connects input, time and the notebook. `puzzles.mjs` contains the rules and `puzzle-ui.mjs` handles the controls. Run `node --test games/detective-shiro/browser/world.test.mjs` from the repository root to check routes, room transitions, case progression and puzzle solutions.

Edit `walker()` calls in `world.mjs` to change NPC routes. Each takes an ID, sprite, width, speed in walking units per second and a loop of `[x, y, pauseSeconds]` stops. The first stop is the spawn point. Keep straight segments between stops clear of obstacles, including the return leg.

`art/shiro-steps.webp` is a 16-column sprite sheet built from Shiro’s directional poses. Each 240×400 frame belongs to one of four rows: side, front, back and side sprint. Horizontal movement mirrors the side views. Distance travelled drives the frame index.

`art/` contains local WebP exports from Detective Shiro’s character and town sprites, with scenery and terrain adapted from the project’s Sky Edge, Old Town, Plaza Bridge and Zoom Levels paintings. Kalam is bundled under the SIL Open Font License (see `art/kalam-license.txt`).
