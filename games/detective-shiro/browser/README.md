# Detective Shiro — Soramachi

From the repository root, run:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory games/detective-shiro/browser
```

Open **http://127.0.0.1:4173/**. No build, package install, Godot or external asset server is needed. Use HTTP rather than `file://` for ES modules.

- Click or tap the ground to walk, or a person or object to approach and interact.
- WASD / arrows move; Shift runs. E / Space interacts and advances dialogue.
- N opens the notebook and pauses time. Z cycles street, district and island views. The wheel or −/+ also zooms.
- Ask Aoi about the missing ground. Benches advance time; the bakery opens at 07:00 and Judge visits the fountain from 12:00 to 12:40.

This prototype has one case. Time continues across days, but the rest of the week’s story is not implemented. Reloading starts a fresh game. Movement animates the existing directional poses, not a frame-by-frame walk cycle.

`world.mjs` defines the walkable surfaces, object footprints, routes, schedule and clues. `paint.mjs` handles Canvas 2D rendering and the camera. `game.mjs` connects input, time and the notebook. Run `node --test games/detective-shiro/browser/world.test.mjs` from the repository root to check routes and case progression.

`art/` contains local WebP exports from Detective Shiro’s character and town sprites, with scenery and terrain adapted from the project’s Sky Edge, Old Town, Plaza Bridge and Zoom Levels paintings. Kalam is bundled under the SIL Open Font License (see `art/kalam-license.txt`).
