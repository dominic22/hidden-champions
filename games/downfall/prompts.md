## improve style

> **Prompt — Downfall: the "hour feels real" look pass.**
> Paste to a coding agent working in `games/downfall/`.

Read the README first — especially the **PAINTED DAY** art-direction section — and look at the reference images in `visuals/`. Then do a professional-grade look pass over the rendered world: someone who renders for a living should see, within seconds, that the hours of light, the water, the air and the landings are authored by someone who understands real-time rendering — while the game still reads as a painting, not a photograph.

**The one rule that governs every choice:** every technique below is *translated into paint, never imported as photorealism*. If a keyword pulls toward PBR realism, find its painted equivalent; if it can't be painted, cut it. Terrain keeps `roughness 1.0 / metalness 0`; no photoreal normal-mapped surfaces, no SSAO pass, no camera-space motion blur that smears readability, no HDRI photo sky replacing the authored gradient dome. The HUD philosophy stays untouched: the world is the UI — no new HUD chrome.

Work through these, worst-reading first. Each names the keyword, its painted translation, and where it lands:

### light & air — the hour should be legible in every shadow

- **hdri sky / image based lighting** → the authored dome *is* the environment light: sample its per-world stops to drive hemi/bounce light and fog tint, so shadow faces and distant air share the hour's exact sky. No world where distance reads gray — Firstlight's far isles blush rose, Moonwake's go silver-blue. (`scene.tsx` light rig, `lib/worlds.ts` fog keys)
- **soft shadows** → per-hour shadow character: long cool shadows at dawn, short at noon, long warm at dusk, a soft moon shadow at night; distance-faded blur so contacts read crisp and ranges dissolve. (`scene.tsx`)
- **volumetric light** → painted shafts, not raymarching: dawn shafts through the Sky-Arch, mist curtains at the canyon waterfalls, light through the cloud veil during the world jump. A handful of authored billboard/cone shafts keyed to the hour. (`pois.tsx`, `world-jump.tsx`)
- **atmospheric perspective** → fog as paint strata: distance tints *toward each world's sky color*, layered per altitude, so the 3 km glide descends through readable strata instead of a flat wall. (`worlds.ts`, `scene.tsx`)

### the mirror — the sea is the hour's mirror; make it true

- **planar reflection** → a painted mirror: water faces key to the dome's horizon color plus an authored sun/moon glint path stretched toward the camera — Vesper must read as the ink mirror its name promises. Cheap and deliberate; no real-time reflection pass. (`water.tsx`)
- **normal maps / roughness map** → only the water gets optical response: a gentle ripple perturbation for the glint path, and a per-hour sheen (glassy dawn → mirror dusk). Everything else stays matte gouache. (`water.tsx`, `worlds.ts` swell)

### weight & speed — the fall should feel like a body, not a cursor

- **motion blur** → speed *feel* without smear: wingsuit dives kick the FOV and lengthen the existing wind-streak needles; spray already streaks at speed — tune it to sell 36 m/s. Never smear the terrain read. (`camera-rig.tsx`, `wind-lines.tsx`)
- **squash and stretch** → weight on the pilot: an authored landing squash (knees fold, board slap), a stretch off the launch plank, anticipation-overshoot on spin/grab/kickflip landings. The canopy's spring lag is the template. (`pilot.tsx`, `character.tsx`)
- **procedural wind** → one authored gust field everything obeys: canopy sail flutter tied to airspeed, tree sway and meadow shimmer in the same gusts, surf spray direction and wind-needle density modulated by it. The whole world leans in one wind. (`canopy.tsx`, `chunks.ts` props, `surf-wake.tsx`)
- **hit stop** → a 60–90 ms time-scale dip plus a small camera settle, only on real impacts: hard touchdown, ditching into the sea, carving through a pond at speed, crossing the portal aperture. Never on soft glides — this is a chill game; the stop makes the rare impacts land. (`airborne.tsx`, `contact.ts`, `world-jump.tsx`)

### particles — one paint-fleck family per hour

- **particles (when surfing & everywhere)** → unify the existing systems (surf wake, land puff, splashes, fireflies, butterflies) into a per-world grammar of soft matte paint flecks: pollen motes in Firstlight, honey motes in Honeylight, green spores in Terramar, dusk embers in Vesper, bio-foam sparks in Moonwake. Add surf foam persistence on waterline rides and a leaf/dust kick on meadow carves. No glowy additive dots. (`surf-wake.tsx`, `fireflies.tsx`, per-world keys in `worlds.ts`)
- **subsurface scattering** → painted translucency: the canopy sail glows amber when backlit by the low sun; foliage gets a rim of the hour's light through it at dawn and dusk. Fake it with tinted rim/additive — no shader SSS. (`canopy.tsx`, tree materials)

### grounding & depth — nothing floats, everything sits

- **ambient occlusion** → painted contact darkening: crease/cavity tint baked into vertex colors where props meet terrain, cliff overhangs, bridge beams — plus a soft blob shade under the pilot. Paint, not an AO pass. (`chunks.ts` face colors, `props.tsx`)
- **parallax layers** → authored depth strata: drifting cloud bands at several altitudes that slide at different rates against the camera, sky-islands and fog tiers between them — visible layers you fall *through*. (`props.tsx` clouds, `sky-islands.tsx`)
- **procedural noise** → brushwork variation: more gouache-level hue/jitter variation in terrain face colors and cloud shapes, so no two patches read stamped. (`chunks.ts`, `terrain.ts`)

### budgets & conventions (from the README — they are the style, not a compromise)

Procedural only — no texture or model assets. Instanced, single-draw-call props. The `dpr={[1.25, 1.75]}` clamp stands. Everything must survive the `?dfx=low` degradation tier, and `?dfx=off` must still read. Tuning goes in named constant blocks next to what they tune. `npm run lint`, `npm run typecheck` and `npm run build` must pass.

### how to work

Take your time; make the creative calls yourself. Rough pass end to end first, then spend most of the effort on what *looks* worst. Render back-to-back frames during a glide at each hour of the cycle and hunt flicker and strange motion. Play every mode like a player would — spawn freefall, canopy glide, wingsuit dive, surf carve, walk, a full portal jump through the veil — and fix the worst thing, then look again. Small lies show: one fake-looking tree or wrong water in the background breaks the record sleeve, and it is fine to throw something out and rebuild it if a few tweaks don't fix it. When you think you're done, treat that as draft one: have fresh eyes critique the frames like a picky expert, then take another full pass. Leave enough time for a sharp final render, review it too, and report what is still weak or what you couldn't check.

## utils

wicked engine - raytracing in echtzeit
jolt physics - damit man dinge hat die herunterfallen und dadurch was kaputt machen
effekseer - effekte wie zauber
terrain 3d - landschaften
voxel tools - spiel wird zerstoerbar
material maker - echt effekt
recast navigation - gibt gegnern gehirn

## words

procedural noise
normal maps
roughness map
ambient occlusion
hdri sky
soft shadows
planar reflection
subsurface scattering
particles
volumetric light
motion blur so it feels fast
parallax layers - multiple layers depth
atmosperic perspective
squash and stretch - gives character weight
procedural wind - effect when surfing / gliding etc
particels - when surfing
hit stop - when falling into the water, crashing, going to another level

--
greebles - panel vents real engines
pbr materials - becomes worns material
displacement - makes balls into real looking asteroids or whatever
volumentric nebula - fills sky
image based lighting - light effect
gpu instancing

hdr bloom - bright parts glow
motion blur - feels fast
color grade - turns game into a film

##

I want this to be at the level of quality where someone who does this for a living would be impressed. You have as many hours as you need and I'd like you to take your time. I won't be around to answer questions so make the creative calls yourself.

Start by studying references of the real thing and get a rough version working end to end. Then spend most of your time looking at what you made and improving it. Render it, zoom in, and compare it to your references. Check back-to-back frames for flicker and strange motion. If it's interactive, play with it like I would. Fix whatever looks worst and then look again.

I'll notice small details like if one tree or the water in the background looks fake. If something still looks off after a few tweaks, it's fine to throw it out and rebuild it.

When you think you're done, treat that as your first draft. Have a fresh subagent critique the frames like a picky expert would and then take another full pass.

Use quick previews while you work and leave enough time for a really sharp final render. Look over that final version too and tell me what's still weak or what you couldn't check
