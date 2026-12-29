# Detective Shiro — Game Concept

> One Monday morning, the small town of Soramachi wakes up in the clouds —
> and the only one asking why is ten years old.

*Status: concept draft v1 — grown out of the original German draft notes
(README, Dec 2026). Composition draft:
[`visuals/drafts/sky-city.png`](../visuals/drafts/sky-city.png). Look north
star: [`visuals/03-key-art.png`](../visuals/03-key-art.png).*

## 1. Elevator pitch

A cozy, hand-painted mystery adventure. A Japanese small town wakes up
floating in the sky, and only a ten-year-old detective thinks that's worth
investigating. One in-game week, Monday to Sunday, a ticking clock, and a
notebook full of doodles — full of puzzles that only show up on time.

- **Genre:** cozy mystery / adventure / light puzzle
- **Perspective:** hand-painted 2.5D, zoomable from street view to full island
- **Session feeling:** "one more case before lunch"
- **Closest to:** the *spirit* of Detective Conan, the tone of a Stardew
  Valley, and a point-and-click's nose for details — as an original game.

## 2. Design pillars

1. **Playful, not informative.** The world is presented with wonder and
   jokes, never as a lecture. UI stays hand-drawn, tiny, and diegetic.
2. **Curiosity is the cursor.** No quest arrows, no glowing trails. Players
   are rewarded for looking at things — and for looking *again later*.
3. **The clock is a puzzle piece.** Time of day and day of week are real
   mechanics: doors open, cats wander, bells ring — on schedule.
4. **One notebook, no HUD.** Shiro's notebook is quest log, character sheet,
   clue archive, and map in one. Opening it is a joy, not a chore.
5. **A town worth protecting.** No fail states, no death, no dread. The
   mystery is cozy; the stakes are emotional, not violent.

## 3. Story

### Setting

**Soramachi** (空町, "Sky Town") is a small Japanese hillside town — a
shopping street at the bottom, residential terraces above, a shrine and a
clock tower at the top. The town always had its slightly presumptuous name.
One Monday at 6:58, it grew into it: the whole town, ground included, floated
up into the clouds. Waterfalls now pour off its edges; the sky starts at the
front door.

### The odd part

Life upstairs continues almost eerily normally. Adults treat the situation
like weather — mildly inconvenient, not worth discussing. The bakery opens at
seven. The teacher takes attendance. Whether this is charm, denial, or
*something stranger* is one of the week's quiet mysteries (see §15).

### Arc — one week, seven days

| Day | Town beat | Example case |
|-----|-----------|--------------|
| Mon | The Wake-Up — ground gone, adults shrug | *The Case of the Missing Ground* (tutorial: look, note, deduce) |
| Tue | First "normal" day — shops reopen on schedule | *The Case of the Bread That Rose Too Early* (why is the bakery lit at 4:00 AM?) |
| Wed | Market morning — rumors for sale | *The Case of the Noon Cat* (a stray that only appears at noon, sitting on a clue) |
| Thu | Clouds rise, the Sky Edge closes in fog | *The Case of the Tower's Missing Minute* (the keeper skips his square) |
| Fri | Night blackout — lanterns and whispers | *The Case of the Very Long Night* (the shrine keeper's warning) |
| Sat | Festival preparations everywhere | *The Case of the Locked Door at the Top* (the tower's sealed winding room) |
| Sun | Star Festival — wishes on bamboo, town aglow | *The Case of the Wishes That Got Heavy* (the finale) |

### Proposed truth *(spoiler — the answer the team designs toward)*

- Soramachi was founded on a **fallen star** — the "Star Stone" enshrined at
  the town shrine.
- The clock tower's daily noon winding was never just clockwork: it was the
  town's **anchor ritual** — it kept the stone "fond of the ground."
- Seven years ago, keeper **Mr. Tokita** quietly retired the ritual (the
  tower was "running fine without it"). He has hidden his lapse out of shame,
  not malice.
- Every Tanabata since, the stone "remembered the sky" a little more — until
  this Monday, when the town finally floated home.
- The week's small cases each yield a **Star Fragment** for the BIG CASE
  page. On Sunday, Shiro reassembles the ritual as the whole town's Star
  Festival: the town's written wishes become the new anchor — and the town
  gets to *choose* whether to stay among the stars or come back down.
- **Ending:** dawn, Monday. The town wakes up on the ground. The adults say
  "good morning" as if nothing happened. Shiro keeps a star-shaped pebble
  in his pocket — and Aoi's notebook is full.

## 4. Cast

| Character | Role | Notes |
|-----------|------|-------|
| **Shiro** (白), 10 | player character | White bucket cap, oversized beige trench coat, red sneakers, magnifying glass. Deduces out loud. Runs the one-member agency from the Big Tree's treehouse. |
| **Aoi** (青), 10 | Watson, keeper of the notebook | The organized half of the duo. Turns Shiro's chaos into tidy notes. Delivers hints when the player is stuck — in kid-speak, never in tutorial-speak. |
| **Mr. Tokita** | clock-tower keeper | Grumpy, pathologically punctual — and hiding the one winding he skipped. |
| **Mrs. Hoshi** | shrine keeper | Knows the founding legend; unnervingly calm about the whole sky situation. Maybe she knows more than "calm" suggests. |
| **Ms. Yumi** | baker | A 4 AM riser; first to notice strange mornings. Feeds the agency in exchange for gossip. |
| **"Judge"** | the alley cat | Appears only at noon. Sits on clues. Leads to rooftop shortcuts. Judges silently. |
| Soramachi's adults | ambience & suspects | Everyone has a schedule, a quirk, and exactly one thing they're not saying. |

## 5. Core gameplay loop

```
explore town → notice something odd (a clue, a person, a time)
            → note it in the notebook (auto-doodle + player pins)
            → work the case: observe · talk · wait · revisit at the right time
            → deduce: match clues to people/hypotheses on the deduction page
            → reveal: confront, tiny cutscene, the town reacts
            → earn a Star Fragment for the BIG CASE → new area or time opens
```

A loop is 10–25 minutes. Cases interleave freely; only the BIG CASE gates the
week's days.

## 6. World — districts

One continuous hand-painted island; no loading screens, no scene select.

| District | Role | Flavor |
|----------|------|--------|
| **Shōtengai** (shopping street) | tutorial & social hub | Bakery, tofu shop, arcade; shutters roll up at 7:00 sharp. |
| **Old Town Terraces** | residential maze | Laundry lines, the Big Tree (agency HQ), rooftops to climb. |
| **School Hill** | kid HQ | Classmates, rumors, the club room; the 17:00 gate to the pool. |
| **Shrine & Clock Tower** | mystery core | The Star Stone, Mrs. Hoshi, the sealed winding room at the top. |
| **Plaza & Great Bridge** | crossroads | Fountain, notice board, the arched bridge over the waterfall. |
| **The Sky Edge** | liminal zone | Waterfall roar, drifting fragments nearby, one bench facing the sun. |

Detached **floating fragments** orbit the island late in the week — secret
spots reachable by bridges of clouds, birds, or festival lanterns.

## 7. Time system — the week and the clock

- **Calendar:** Monday → Sunday, one full week is the story.
- **Clock:** each day runs through slots — *Dawn, Morning, Noon, Afternoon,
  Evening, Night*.
- **Flow (proposal):** the clock ticks gently in real time (≈10 real minutes
  per slot) and can be skipped forward at benches, beds, and stakeout spots
  ("wait for it…"). See §15 for the open decision.
- **Curfew, playfully (proposal):** Shiro is ten. Nights are normally for
  sleeping — but an afternoon nap *buys a midnight stakeout*.
- **Weekly events:** market Wednesday & Saturday, bath-house evening Tuesday
  & Friday, shrine bell Sunday at 6:00, festival lanterns Saturday after dark.

Time gating is a first-class puzzle mechanic:

- The bakery's back door is open only 6:00–6:30.
- Judge the cat appears only at noon — and walks off at 12:40.
- The school pool gate unlocks after 17:00.
- The 4:05 AM smell of bread — only on Thursday, only from the tower stairs.

The notebook timestamps every clue, so "come back later" always becomes a
concrete, findable "later."

## 8. Puzzles & case design

### Case anatomy

1. **Notice** — something odd is visible/audible in the world (never marked).
2. **Investigate** — observe, talk, wait, revisit at the right time.
3. **Deduce** — on the notebook's deduction page, drag a clue next to a
   person or hypothesis; a correct link chimes like a music box.
4. **Reveal** — confront, small cutscene, the town reacts, a Star Fragment.

### Puzzle types

| Type | Description | Example |
|------|-------------|---------|
| Environmental | Rooftop routes, weights, levers, festival machines | Build a lantern bridge across a gap. |
| Social | Triangulate gossip; compare schedules with what people said | Two neighbors claim to have seen each other at the market — but the market closed early. |
| Observation | Spot what changed between two visits/times | The laundry is hung *different* on Thursday. |
| Riddle | Wordplay and festival riddles, always diegetic | The notice board's morning riddle. |
| Meta-schedule | Simply being there at the right time | The bell that wasn't rung — hear its absence at noon. |

### Difficulty philosophy

No fail state, no death, no time pressure on the player (the *clock* has
pressure; the player doesn't). Stuck players get help through Aoi, who
glances at the notebook and asks, in kid-speak, "have we checked what the
cat's doing at lunch?" The game never says "objective failed."

## 9. The Notebook — the one UI

Shiro's notebook is the entire interface, styled as pencil, crayon, washi
tape, and star stickers:

- **Cases** — active and solved, titled in Shiro's own words.
- **People** — doodle portraits, quirks, and schedules ("where to find
  Mrs. Hoshi when").
- **Clues** — sketches with automatic timestamps; player-added pins and notes.
- **Map** — the town plan with the player's pins and case locations.
- **BIG CASE** — the "why is the town in the sky?" page, filling with ★ Star
  Fragments across the week.

Deduction (dragging clues next to names) is optional support — the notebook
auto-tracks what's been seen, so it also works as a pure reference.

## 10. Rendering — a painted 2D tile world that feels 3D

Per the draft: a **2D map that appears 3D**, viewed tilted in ¾ perspective —
a painting you can walk around in, like the key art. We build it the classic
top-down way, structured like bubbabba's *Wilderness & Forest* pack (grounds,
cliffs with stairs, animated water, Y-sorted props, 4-direction characters) —
but with our hand-painted HD art instead of 16×16 pixels:

- **Ground** — hand-painted tiles on a large cell grid (~128 px per world
  tile) with painted edges and corners: lanes, plazas, grass, shorelines.
- **Tiers** — the hillside town is built from **painted cliff faces with
  stairs**, exactly like the pack's cliff system. Walking up a tier is a
  painted staircase plus Y-sorting — no 3D geometry needed; occlusion comes
  free from Y-sort by foot position.
- **Props** — every building, lantern, tree, bench, and shop sign is its own
  painted PNG placed as a **Y-sorted** sprite. Like the pack, each prop is
  painted **with and without its floor shadow** — that keeps time-of-day
  tinting (below) clean.
- **Characters** — 4-direction hand-painted sheets (Shiro, Aoi, townsfolk)
  with idle and small action clips; they sort correctly in front of and
  behind props by foot position.
- **Water & waterfalls** — shader-animated painted water (slowly scrolling
  painted caustics) for the koi pond and canals; the falls off the island's
  edge are frame-animated painted props.
- **Time of day, not seasons** — the pack ships four seasonal palettes over
  identical art; we use the same mechanism for our six day slots: light
  gradient layers (dawn → night) tint the *same* painted map (see §7).
- **The sky below** — a parallax **cloud-sea layer** drifts under the
  island; the map's southern edge shows the island's underside and falling
  water.

### Camera zoom — the orientation tool

Three `Camera2D` zoom presets over the one painted map:

- **Street level** — the play view: Shiro-height, puzzles and dialogs.
- **District level** — orientation: where am I, what's open, where's my pin?
- **Island level** — the postcard shot: the whole floating town among the
  clouds, orbiting fragments, birds.

Zooming out is *the* orientation tool the draft asks for — and a recurring
wow moment. Painted HD art downscales gracefully (no pixel shimmer), so the
island postcard is where this approach pays off.

### Where today's assets fit

- [`maps/soramachi-map-scaffold.png`](../maps/soramachi-map-scaffold.png) —
  the one fused painting of the whole island. In the modular approach it
  stays: (1) the art-direction master, (2) the **island-level zoom layer**
  (the postcard shot *is* this painting, with parallax clouds), and
  (3) the source to trace the ground tiles and tier faces from. It is the
  map's "key art", not its walkable layer.
- [`sprites/town/`](../sprites/) sheets + `atlas.json` — already exactly the
  modular prop library this approach needs: isolated redraws without baked-in
  surroundings, each frame its own PNG. These drop straight in as Y-sorted
  props; per-frame cutting is already done.
- [`sprites/characters/`](../sprites/) — 4-direction pose sheets. Known gap:
  **no walk cycle yet** (see `sprites/README.md`).

### Sheet taxonomy — the pack's checklist, translated

*Wilderness & Forest* proves which sheets a living top-down world needs; our
HD equivalent, per Soramachi:

| Pack sheet | Ours |
|------------|------|
| Grounds: grass, paths, shore with edges & corners | Lanes, cobbled & dirt paths, plazas, koi-pond shore |
| Cliffs with stairs | **Tier faces + stairs** (the hillside town's layers) |
| Bridges, fences, docks | The Great Bridge, railings, Sky Edge overlook |
| Buildings | Shōtengai storefronts, machiya, school, shrine, clock tower (interiors as separate rooms later) |
| Street props with/without shadow | Lanterns, noren, notice board, benches, crates, laundry lines |
| Animated water & 12 waterfalls | Pond water, canals, the island-rim waterfalls |
| Ambient animations | Lantern glow, chimney smoke, fireflies, leaves, birds |
| 4-direction characters + actions | Shiro, Aoi, townsfolk, Judge — idle/walk + case actions |

Same taxonomy, one style: hand-painted HD with soft brush texture instead of
16×16 pixels — everything else (Y-sort, foot-point occlusion, with/without
shadow variants) carries over unchanged.

## 11. Art direction

The concept set in [`visuals/`](../visuals/) is the reference. The original
draft ([`visuals/drafts/sky-city.png`](../visuals/drafts/sky-city.png))
still defines composition; [`visuals/03-key-art.png`](../visuals/03-key-art.png)
is the Japanese rebuild:

- **Rendering:** hand-painted 2.5D perspective, soft brush texture, clean
  dark outlines, gentle golden-hour light, painterly shadows.
- **Composition (as in the draft):** tiered hillside town — commercial tier
  below, residential terraces with a big tree mid-slope, towers at the top
  (→ clock tower and shrine), a central plaza with an arched bridge, and
  small floating fragments drifting nearby.
- **Signature look:** waterfalls pouring off the island's edge into the cloud
  sea; cumulus banks partially hiding the town's underside.
- **Life vignettes:** laundry lines, lit storefronts, cats on sills, tiny
  figures on balconies — the town must look inhabited at every zoom level.
- **Japanese translation:** shōtengai storefronts, indigo kawara roof tiles,
  warm woods, matcha greens, paper lanterns — while keeping the draft's warm
  golden palette and cozy Mediterranean light.
- **Characters:** chibi-ish proportions, strong readable silhouettes; Shiro
  (white cap!) recognizable at every zoom level. Sticker-flat charm, never
  fussy detail.

## 12. Tone & UI principles

- Minimal to no HUD; the notebook *is* the interface.
- All progress text in kid-voice ("The case of the noon cat — the cat was
  early. Or we were late.").
- No numbers, percentages, or completion bars — progress is how full the
  BIG CASE page is with stars.
- The surreal is delivered deadpan; humor comes from the town treating the
  impossible as a scheduling problem.

## 13. Audio

- **Music:** warm small-band jazz and music-box themes; one leitmotif per
  weekday, arranged by time of day (music box at dawn, combo at noon,
  tape-slowed keys at night).
- **Signature sound:** the clock tower chime — the town's metronome and a
  story beat.
- **Diegetic layer:** rolling shutters, cicadas, fountain, waterfall roar at
  the Sky Edge, festival drums on Sunday, wind in the clouds.

## 14. Scope & roadmap

| Stage | Scope | Done when |
|-------|-------|-----------|
| 🧩 **Vertical slice** | Shōtengai + Plaza, Mon–Tue, three cases, notebook v1, zoom camera, one time-gated puzzle | A new player can name the tower keeper's secret after 20 minutes — and smiles doing it. |
| ☁️ **Chapter 1** | Full town, full week, all districts, Star Festival finale | The week loops; the BIG CASE closes. |
| ⭐ **1.0** | Post-game free-play week, side cases, collectibles (Star Fragments, 100%) | 100% runs feel like visiting friends. |

## 15. Open questions

1. **Time flow:** gentle real-time tick + skip spots (proposal) vs.
   action-based advancement (time only moves on interaction)?
2. **Engine — decided:** **Godot 4.x, GL Compatibility** (à la wonderland).
   The chosen *Wilderness & Forest*-style painted-tile approach (§10) is
   Godot-native — `TileMapLayer` ground + Y-sorted prop sprites + `Camera2D`
   zoom presets. ~~three.js in the browser (à la downfall)?~~ rejected: it
   would fight the 2D tile/Y-sort architecture and the wonderland toolchain
   (gdformat, headless tests) transfers as-is.
3. **The truth:** star-stone anchor ritual (primary proposal) vs. magic left
   unexplained vs. a gentler sci-fi cause?
4. **Adult calm:** pure cozy denial vs. a hinted reason (a spell? a deal?
   selective memory)?
5. **Art blend:** how far to keep the draft's Mediterranean warmth before
   the Japanese rebuild — or is the blend the identity?
6. **Night access:** nap-for-stakeout trade (proposal) vs. no curfew at all?

## Appendix — draft traceability

| Original draft (German, former README) | Landed in |
|---|---|
| "japanische Kleinstadt … in den Himmel gezaubert, siehe sky-city.png" | §3 setting, §11 art direction |
| "Detective Shiro, ein Kind ähnlich Detective Conan, klärt wieso die Stadt im Himmel ist" | §1 pitch, §3 arc, §4 cast |
| "viele Rätsel, manche treten nur zu bestimmten Tageszeiten ein" | §7 time system, §8 puzzle types |
| "Montag–Sonntag und eine Uhrzeit" | §7 calendar & clock |
| "verspielt dargestellt, nicht zu informativ" | §2 pillars, §12 tone & UI |
| "Notizbuch: aktuelle Quests, Notizen zu Quests/Charakteren" | §9 notebook |
| "2D-Map, die jedoch 3D wirkt; herauszoomen, um zu sehen wo man ist" | §10 camera & rendering |
