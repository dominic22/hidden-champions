# Downfall

A 3D web game, playable in the browser: paraglide and wingsuit down into
multiple worlds, Zelda BotW-style. Currently a scaffold — the playable slice
(test world, character, paraglider) lands step by step.

## Run

```sh
npm install
npm run dev
```

from this directory, or `npm run dev --prefix games/downfall` from the repo
root. `next dev` starts on port 3000 and auto-increments if taken.

## Stack

Next.js (App Router) + TypeScript + Tailwind CSS; three.js via React Three
Fiber, Rapier physics, ecctrl character controller.
