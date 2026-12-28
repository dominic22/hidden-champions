# Downfall — World Design · rev 5

**Slug:** `downfall-world`
**Status:** rev 5.4 — the rider is a street skater. Grey baseball cap, painted face, oversized warm-grey sweatshirt, baggy dark pants, dark skate shoes. No helmet, no glasses, no scarf. Falling is still travel: each world is a broad land you arrive in from the sky, explore on foot and by downhill ride, then leave by diving the cloud floor.
**Companion mockup:** `mockup.html` in this directory.
**Visual frames:** `01-dayfarer-turnaround.png` · `02-dayboard.png` · `03-surf.png` · `04-walk.png` · `05-gliding.png` · `06-jumpsuit.png` · `07-freefall.png`

**The idea:** the best minute in a glide is the minute the world spreads out beneath you. Downfall makes that the front door of every world. You do not walk into a new place. You fall into it, choose a landing, and stay because the land is worth staying in.

Companion specs: `.opencode/design/downfall-hud/design.md` · `.opencode/design/downfall-aerial/design.md` · `.opencode/design/downfall-worlds/`

---

## 0. Pillars

1. **Crisp sculpted low-poly.** Native resolution, flat-faceted shading, readable from altitude. Diorama detail: villages, bridges, waterfalls, groves, clouds, birds.
2. **A 3 km descent into a wide land.** Spawn stays near 3,000 m. The mainland is no longer a compact ±250 m diorama: Windcrag’s authored canyon core sits inside a ~450 m shore, with outer headlands and an endless archipelago beyond.
3. **Landable layers, then a real destination.** Five sky-world layers still break the fall. Between them, long surf meadows and an outer constellation give the glide a route. The mainland is a place to spend time, not a postage stamp under the stack.
4. **No guide rings.** Waterfalls, ridges, tunnels, and landmarks point the way down.
5. **Walkable and flyable tunnels.** Open mouths, gentle grades, no spin-around.
6. **The next world is entered by falling through cloud.** The portal well stays grounded at the bottom of the chasm. Diving it is a plunge through cloud, then a burst-out already falling over the next landscape.
7. **60 FPS in a browser tab.** Per-island meshes and colliders, chunk-streamed mainland, frame-budgeted builds.

---

## 1. What a world is

A world is a vertical journey with a horizontal life:

```
  2,998 m   Launch plank — freefall, canopy folded until F
     │
  ~2,900    Olympus sanctuary + outer chapels and dawn isles
     │      long surf meadows between the high country
  ~2,300    Highspire village, chapels pushed to the rim
     │
  ~1,700    Sporewood lagoon and outer spore isles
     │
  ~1,100    Canal terraces and amber crofts
     │
    ~500    Cloud-watch havens above the mainland
     │
    0–200   Wide Windcrag: canyon, cove, bastion, headlands
            Grounded well at (0, 3.4, 48) → cloud passage
```

The mountain you leave is never the mountain you land on. After the well, the next world’s sky opens under you and the fall begins again.

---

## 2. Ground surfing

Sliding is surfing on the ground, on a board.

- Downhill is the invitation. No button.
- Momentum carries. A carve rotates the ride; it does not snap the heading.
- Downhill feeds speed. Uphill taxes it. `W` pumps. Hold `S` to stop and stay. `A`/`D` carve.
- A jump takes minor skate tricks: spin, grab, kickflip. The board hides in flight.
- A lip launch keeps the ride. Touchdown from a glide hands speed into the surf.
- Walls redirect; they do not eat the speed.
- Walking keeps flats, tunnels, standstill, and uphill.
- The camera pulls back, follows the ride, and widens the lens.

---

## 3. Movement contract

- Walking and surfing query the same Rapier meshes the player sees. Analytic height is a short-range backup, never a snap onto a lower island.
- Flight lands on the collider when it is present, otherwise on the analytic surface. A frame that sinks through the floor still lands.
- The camera booms against scenery, eases its look, and follows heading in the air and while surfing. Walking stays camera-relative.

---

## 4. World jump

1. Dive, glide, or walk into the grounded well.
2. Camera plunges. Cloud banks rush past and close.
3. Behind the cover the world swaps.
4. The cover parts on the next world’s high sky. You are already falling. Heading and speed carry.

No loading screen. The HUD name cross-fades. Controls stay in `Esc`.

---

## 5. The downhill rider

The Windcrag Skyfarer — peaked hood, goggles, teal tunic, lantern — belonged to a candy canyon. The PAINTED DAY rider is a **street skater**: grey cap, painted face, oversized warm-grey sweatshirt, baggy dark pants, dark skate shoes. No helmet. No glasses. No scarf.

The head stays one painted skull. A baseball cap sits on the crown; hair shows at the nape. A small nose and two ears keep the profile readable.

| Part | Hex | Read |
|---|---|---|
| sweatshirt | `#8d847c` | oversized warm-grey sweatshirt |
| sweatDark | `#6f6862` | collar, cuffs, hem rib |
| cap | `#6a635c` | grey baseball cap |
| pants | `#2a2c31` | baggy charcoal pants |
| hair | `#2c3040` | short hair under the cap |
| canvas | `#efe3cc` | shoe soles, canopy |
| shoes | `#1a1c20` | dark skate shoes |
| skin | `#e8b08e` | open face, hands |
| jacket | `#46506a` | canopy outer cells |
| trucks | `#c8a45c` | brass trucks |
| suit | `#4a5470` | wingsuit membrane |

Kit, denser than the shipped 7–8 ring pilot, still procedural and matte (`roughness 1`, `metalness 0`, flat facets):

- Painted skull under a grey baseball cap. Hair at the nape. Small nose and ears.
- Oversized warm-grey sweatshirt, rib collar, rib hem, long sleeves, hood resting at the back of the neck.
- Baggy charcoal pants that break over the shoes. Dark skate shoes with cream soles.
- Height stays **1.25 m**. Poses stay the shipped set: walk, downhill crouch, hang-glide, prone wingsuit, freefall arch. Downhill uses a low carve with arms out.

Pixel density matches the live game: renderer DPR clamp **[1.25, 1.75]**, `flatShading`, character rings **12–16** (was 7–8), board `curveSegments` **16**. Facets stay readable; the mesh is denser, not smoother.

---

## 6. The downhill deck

The old board read as a short brown oval with box fins. The new deck is a wheeled downhill longboard.

- Length about **1.02 m**. Kicktail, slight rocker, beveled rails, wide standing platform.
- **Top:** charcoal grip tape `#2a2e3a` with bolt holes. The stance reads as a skate deck, not a printed poster.
- **Bottom:** scenic graphic after the painted-deck reference — peach nose and pale moon, umber peaks, cream clouds, olive yucca at the tail. Different from the grip top.
- Slate rails. Brass trucks `#c8a45c`. Cream wheels `#efe3cc`.
- Kicktail so `S` kickflip reads.
- **Under the feet while riding or hopping a trick. Carried by the nose while walking. Hidden in every flight state.** The canopy and wingsuit own the air silhouette.

---

## 7. Canopy & wingsuit (re-dress, same poses)

- Canopy: paper-canvas `#efe3cc` cells, slate outer cells `#46506a`, slate seams `#74869e`. Span stays 3.8 m.
- Wingsuit: slate-indigo upper `#4a5470`, paper leading edge `#efe3cc`, slate leg web. No feather plumage.
