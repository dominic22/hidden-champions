# Downfall — In-air character visuals: Freefall pose · Jumpsuit dive · Wingsuit membranes

**Slug:** `downfall-aerial`
**Status:** rev 1 — the implementation contract for plan `downfall-aerial-modes` **Task 6** (pilot poses) and **Task 7** (wingsuit membranes + `PALETTE.wingsuit`).
**Targets:** `games/downfall/src/components/game/pilot.tsx` (poses), new `games/downfall/src/components/game/wingsuit.tsx`, `games/downfall/src/lib/palette.ts` (new `PALETTE.wingsuit` group), `games/downfall/src/components/game/airborne.tsx` (mount).
**Visual source of truth:** `mockup.html` in this directory.
**Out of scope (deliberately not designed):** HUD (rev 3 `.opencode/design/downfall-hud/design.md` is the contract), world palette/terrain/sky (shipped Larkfell stays), camera work, wind-streak VFX, the gliding pose and canopy (frozen, shipped), any pilot remesh beyond the membranes and the one sanctioned accent (§5).

---

## 0 · Binding constraints (restated)

- Procedural geometry only: primitives / custom `BufferGeometry` + `MeshToonMaterial` (module scope, the shared 4-step ramp). No textures, models, new deps, shadows, postprocessing.
- Zero per-frame cost beyond eased scalars: no per-frame vertex writes, no closures. Membranes render **only in jumpsuit**, inflating via one eased scale scalar; geometry/materials are module-scope (the `canopy.tsx` pattern).
- The root's pitch/bank are **controller-owned** (`airborne.tsx`, eased k 8: falling `{pitch 1.2, bank 0}`, gliding `{pitch 0.12, bank 0.10}`, jumpsuit `{pitch 1.34, bank 0}` — iteration 2 killed the body roll: at prone pitch any bank spins the body around its own length axis, so the visible carve lives on the canopy, driven by `WING_BANK` 0.30 through the sway spring). This design specifies **limb-local targets only** — they compose with, never fight, the root.
- Pause-safe: pose targets are mode-static; flutter rides the existing cosmetic clock `a.t` (which keeps running while `menuOpen`), so the base pose holds while the flutter idles — exactly the shipped cosmetic-clock rule.
- No new bones, no new pivots. Every pose is `rotation.x` / `rotation.z` targets on the existing limb groups, plus the existing `rootBob` / torso-scale accents and the existing sway wrapper.

---

## 1 · Pilot recap — the rig this designs against

`pilot.tsx` is the living spec (the old design doc is gone from disk). Facts, in body space (origin = body origin, faces `+z`, total height 1.2 m, feet at `y ≈ −0.6`):

| Part | Geometry | Position / pivot | Material |
|---|---|---|---|
| Torso | box 0.28 × 0.34 × 0.2 | `(0, 0.21, 0)` | jacket `#2e4a62` |
| Head | sphere r 0.13 | `(0, 0.46, 0)` | skin `#edb98a` |
| Cap | half-sphere r 0.135 + brim box 0.11 × 0.025 × 0.07 | `(0, 0.465, 0)` / brim `(0, 0.455, 0.135)` | cap `#e89b4f` |
| Backpack | box 0.24 × 0.3 × 0.13 | `(0, 0.22, −0.165)` | backpack `#b0562f` |
| Bedroll | cylinder r 0.05, len 0.26, `rotZ 90°` | `(0, 0.4, −0.165)` | bedroll `#7a5c40` |
| armL group | sleeve box 0.08 × 0.36 × 0.08 at `(0, −0.18, 0)` + hand sphere r 0.045 at `(0, −0.38, 0.01)` | pivot `(−0.18, 0.34, 0)` | jacket / boots |
| armR group | same | pivot `(+0.18, 0.34, 0)` | jacket / boots |
| legL group | leg box 0.1 × 0.5 × 0.1 at `(0, −0.25, 0)` + boot box 0.11 × 0.09 × 0.15 at `(0, −0.5, 0.03)` | pivot `(−0.09, −0.05, 0)` | pants / boots |
| legR group | same | pivot `(+0.09, −0.05, 0)` | pants / boots |

**Sign conventions (critical — the whole spec depends on them):**

- Limb `rotation.x`: limbs point down (`−y`). **Negative swings the tip toward `+z` (forward, the face direction); positive swings it toward `−z` (backward, toward the backpack).** The shipped hang pose's `−2.35` raises the arms overhead-forward; its legs `−0.30 / −0.22` tip the knees forward.
- Limb `rotation.z`: the tip moves toward `+x` by `sin(θ)·L`. For the `−x` limbs (armL, legL) **negative = outward**; for the `+x` limbs (armR, legR) **positive = outward**. Mirrored pairs: spread = `(L: −, R: +)·angle`; squeeze = `(L: +, R: −)·angle` (the shipped gliding leg targets `z +0.05 / −0.05` are a slight squeeze).
- Root pitch (`airborne.tsx` `rotation.x`, positive): nose-down / chest-forward. At `+1.34` the pilot is prone — face and belly point down-world, the **back (backpack + bedroll) faces the trailing camera**, feet trail.

**Machinery reused unchanged:**

- `reachLimb(limb, targetX, targetZ, k)` — exponential approach, `k = 1 − exp(−8·dt)` (the shipped gliding k). Flutter is fed **through the target** (`target = base + flutter(a.t)`), so `reachLimb` itself is untouched and pause-safe by construction.
- Sway wrapper: today mounted only for gliding. **Task 6 must mount it for all three aerial modes with one tree shape** — `return mode === "grounded" ? body : <group ref={sway}>{body}</group>;` — so aerial↔aerial transitions never remount the limbs (this is the no-snap guarantee; grounded↔aerial remounts are shipped behavior and masked by the same ease).
- Cosmetic clock `a.t` (advances during pause), `rootBob` group (whole-body y bob), torso mesh scale `(s, 1, s)`.

**Mount context:** `<Pilot mode={phase} />` renders inside the airborne root group; children inherit the root's per-frame rotation. `<Wingsuit />` mounts as a **sibling of `<Pilot>` inside the same root group** (pilot body space) — it pitches/banks with the body automatically. It is outside the sway wrapper by design; §4.6 sizes the sway so that never opens a gap.

---

## 2 · Falling — the freefall pose (`mode="falling"`)

**Read:** unassisted skyfall, **belly-down** — the classic spread-eagle arch against the ground, arms near-lateral and slightly swept, legs spread in a trailing X with the feet tipped up, everything gently wind-milled by the ~1 Hz air buffet. Retuned in iteration 2 for the prone root (pitch 1.2 — the original standing-tilt targets would point the hands at the ground); rev-2 §3.4's pose language and buffet frequencies kept, amplitudes adjusted; the scarf whip and folded spars refused — no bones for them (§7).

**Targets** (all through `reachLimb`, `k = 1 − exp(−8·dt)`; `a.t` is the cosmetic clock):

```ts
// falling — base pose + buffet flutter fed through the reach target
const fx = Math.cos(a.t * 5.8);        // arm pump, opposed (windmill)
const fz = Math.sin(a.t * 6.5);        // wing flap, symmetric
const fl = Math.sin(a.t * 6.0);        // leg step, opposed
reachLimb(armL.current, 0.12 + fx * 0.09, -1.05 + fz * 0.08, k);
reachLimb(armR.current, 0.12 - fx * 0.09,  1.05 + fz * 0.08, k);
reachLimb(legL.current, 0.15 + fl * 0.11, -0.28, k);
reachLimb(legR.current, 0.15 - fl * 0.11,  0.28, k);
rootBob.current.position.y = fz * 0.008;                    // buffet bob
const s = 1 + Math.sin(a.t * 6.5 + 0.9) * 0.012;            // chest puff
torso.current.scale.set(s, 1, s);
// sway wrapper (aerial sway, slightly larger than gliding — unstable air):
sway.current.rotation.x = Math.sin(a.t * 0.7)  * 0.045;
sway.current.rotation.z = Math.sin(a.t * 0.53) * 0.055;
```

| Element | Base | Flutter (target-space) | Screen read at k 8 |
|---|---|---|---|
| armL x | +0.12 (near-lateral, hands just above the shoulder plane) | `cos(t·5.8)·0.09` opposed | ±0.073 |
| armR x | +0.12 | `cos(t·5.8 + π)·0.09` | ±0.073 |
| armL z | −1.05 (spread ~60° each side) | `sin(t·6.5)·0.08` symmetric | ±0.062 |
| armR z | +1.05 | `sin(t·6.5)·0.08` | ±0.062 |
| legL x | +0.15 (feet trail slightly up) | `sin(t·6.0)·0.11` | ±0.088 |
| legR x | +0.15 | `−sin(t·6.0)·0.11` (opposed) | ±0.088 |
| legL/R z | ∓0.28 / ±0.28 (X against the ground) | none (static) | — |
| rootBob y | 0 | `sin(t·6.5)·0.008` | 8 mm bob |
| torso scale | 1 | `sin(t·6.5 + 0.9)·0.012` | chest puff |
| sway x / z | 0 | `sin(t·0.7)·0.045` / `sin(t·0.53)·0.055` | slow chaotic drift |

Clock periods ≈ 1.08 / 0.97 / 1.05 s — mutually detuned so the combined motion doesn't loop. The k 8 filter attenuates target-space flutter to ~0.78–0.81× on screen (§5 table in the mockup); the spec values are chosen so the **screen** read is the design intent.

**How it reads against the root (pitch 1.2, bank 0):** the 69° prone pitch lays the whole X flat — the trailing camera looks down at the back (backpack + bedroll face up), arms out either side, legs trailing behind with the feet tipped up: the classic belly-down skydiver, never standing in the air. bank 0 keeps the horizon level through every freefall second (the no-roll rule); the ±0.055 sway z composes around the near-vertical body axis as a slow heading wobble, not roll — the limb flutter (±0.06–0.09 visible) is the dominant life.

---

## 3 · Jumpsuit — the swept dive pose (`mode="jumpsuit"`)

**Read:** a taut, swept delta — arms angled out ~64° from the body line and slightly back (the wing's frame), legs together-ish in a trailing V-tail, no flailing: the airframe is rigid, only a fine high-frequency buzz says "36 m/s". Transposed from rev-2 §3.4 State 3.

**Head attitude: refused** — there is no head pivot and the rig is frozen; the "goggles locked on" beat is carried by the static goggle accent (§5), which is the sanctioned single addition.

**Targets** (`k = 1 − exp(−8·dt)`, same family — this is what makes every transition a sweep, never a snap):

```ts
// jumpsuit — swept delta + fine airframe buzz
const bz = Math.sin(a.t * 9.0);
const bx = Math.sin(a.t * 7.5 + 1.3);
reachLimb(armL.current, 0.22 + bx * 0.04, -1.12 + bz * 0.03, k);
reachLimb(armR.current, 0.22 + bx * 0.04,  1.12 + bz * 0.03, k);
reachLimb(legL.current, 0.18, -0.32, k);   // legs static — the suit's tail is taut
reachLimb(legR.current, 0.18,  0.32, k);
rootBob.current.position.y = bz * 0.004;                   // buzz bob
const s = 1 + bz * 0.004;                                  // whisper of buzz
torso.current.scale.set(s, 1, s);
// sway wrapper — rigid airframe, an order tighter than freefall:
sway.current.rotation.x = Math.sin(a.t * 1.6) * 0.010;
sway.current.rotation.z = Math.sin(a.t * 1.1) * 0.012;
```

| Element | Base | Flutter | Note |
|---|---|---|---|
| armL/R z | ∓1.12 / ±1.12 (≈64° out — the delta frame) | `sin(t·9.0)·0.03` symmetric | ±0.020 on screen — a taut buzz, not a flap |
| armL/R x | +0.22 (swept back along the flank) | `sin(t·7.5 + 1.3)·0.04` symmetric | ±0.029 on screen |
| legL/R z | ∓0.32 / ±0.32 (V-tail) | **none** | static — §4.6 depends on it |
| legL/R x | +0.18 (trailing back-sweep) | **none** | substitutes for the knee flex (no knee bone — §7) |
| rootBob y | 0 | `sin(t·9.0)·0.004` | 4 mm buzz |
| torso scale | 1 | `sin(t·9.0)·0.004` | the suit is taut |
| sway x / z | 0 | `sin(t·1.6)·0.010` / `sin(t·1.1)·0.012` | sized so the sibling-mounted membranes never shear visibly (§4.6) |

**How it reads against the root (pitch 1.34, bank 0):** prone — the trailing camera looks down the spine at the backpack and bedroll, cream deltas to the sides, V-tail and teal web trailing behind. Arm x `+0.22` is the important subtlety: at the prone pitch it lifts the **hands toward the camera** (world z of the settled hand ≈ 0.17 vs shoulder ≈ 0.33), giving the wings a slight camera-side dihedral — the follow camera sees the wing **area**, not its edge. Legs x `+0.18` tips the boots slightly up toward the camera, so the V-tail and its web read from behind. The pose is laterally symmetric; iteration 2 removed the ±0.72 roll (at prone pitch it spun the body around its own length axis — a barrel roll) — the dive carves by yaw only, the membranes carrying the silhouette.

**Transitions never snap:** falling↔jumpsuit↔gliding all change only the reach targets; `reachLimb` sweeps from the live rotation values at k 8 (overhead −2.35 → delta +0.22 settles in ~0.4 s — it reads as throwing the arms down into the wing). The sway wrapper must stay mounted across all three (§1), or the limbs remount and the continuity is lost.

---

## 4 · Wingsuit membranes (`wingsuit.tsx`, `PALETTE.wingsuit`)

### 4.1 Architecture

Per side: **one arm wing** — a quad strip from an arm rail (hugging the sleeve, from shoulder to past the glove) to a torso rail (embedded down the jacket flank to the hip), with a chordwise brass **spar row** (the arm-side 30% of the chord) and spanwise cream/teal/cream **bands**; **three scallop triangles** sawtooth off the wing's outer boundary (wrist→hip). Plus **one leg web** — a teal quad-strip sail from the crotch to the ankles with a rust trailing notch. Same construction language as the canopy: non-indexed quads, constant vertex color per quad, `computeVertexNormals` for flat facets, hexes through `new THREE.Color`.

- **Meshes:** 2 — `armWings` (both sides, mirrored; one geometry) and `legWeb`. **Material:** 1, shared — `new MeshToonMaterial({ vertexColors: true, gradientMap, side: THREE.DoubleSide })` (the canopy `sailMat` pattern; DoubleSide because the prone camera sees the back faces).
- **Triangles:** 30 (arm wings) + 10 (web) = 40. Geometry built once per mount (`useMemo`, `canopy.tsx` pattern); zero per-frame vertex writes.
- **Left side:** negate every `x`; DoubleSide makes winding order irrelevant.

### 4.2 Arm wing anchors — body space, at the settled dive pose (§3)

Arm rail `A` — **on the sleeve axis** (embedded: the sleeve, half-width 0.04, occludes the attachment; this is the 40 mm wobble tolerance). Stations along the shoulder→hand vector:

| Station | f | x | y | z |
|---|---|---|---|---|
| A0 shoulder | 0.08 | 0.207 | 0.327 | −0.002 |
| A1 forearm | 0.50 | 0.351 | 0.258 | −0.014 |
| A2 near-wrist | 0.80 | 0.454 | 0.209 | −0.021 |
| A3 past-glove | 1.04 | 0.535 | 0.169 | −0.027 |

Torso rail `B` — **embedded in the jacket flank / thigh top** (torso half-width 0.14):

| Station | x | y | z |
|---|---|---|---|
| B0 shoulder flank | 0.135 | 0.335 | +0.008 |
| B1 rib | 0.132 | 0.190 | +0.006 |
| B2 waist | 0.126 | 0.045 | +0.004 |
| B3 hip (inside thigh top) | 0.108 | −0.045 | 0.000 |

Spar split rail `C_i = lerp(A_i, B_i, 0.30)`: `C0 (0.185, 0.329)`, `C1 (0.285, 0.238)`, `C2 (0.349, 0.160)`, `C3 (0.407, 0.105)`; z lerped likewise (`+0.001, −0.008, −0.014, −0.019`).

**Ram-air bow:** the mid stations bow toward the camera-side (belly-up when prone — physically the ram-air bulge, and it faces the trailing camera): push `A1/B1/C1` by `z −0.012` and `A2/B2/C2` by `z −0.018` (embedded ends stay put).

### 4.3 Arm wing quads + colors

Per side (non-indexed, 2 triangles per quad, flat normals, constant color per quad — the canopy cell-color pattern):

| Quad | Vertices | Color key |
|---|---|---|
| spar 0–2 | `A_i A_{i+1} C_{i+1} C_i` (3 quads) | `wingsuit.spar` (brass) |
| band 0 | `C0 C1 B1 B0` | `wingsuit.membrane` (cream) |
| band 1 | `C1 C2 B2 B1` | `wingsuit.chevron` (teal) — the mid chevron |
| band 2 | `C2 C3 B3 B2` | `wingsuit.membrane` (cream) |

**Scallops** on the outer boundary `A3→B3`: with `P_u = lerp(A3, B3, u)` and `n̂ = normalize(0.45, −0.89, −0.30)` (outward-down, camera-side):

| Triangle | Vertices | Color |
|---|---|---|
| sc 1 | `P_0.15, P_0.50, lerp(A3,B3,0.325) + n̂·0.055` | `wingsuit.scallop` (rust) |
| sc 2 | `P_0.50, P_0.85, lerp(A3,B3,0.675) + n̂·0.055` | `wingsuit.chevron` (teal) |
| sc 3 | `P_0.85, B3, B3 + n̂·0.030` | `wingsuit.scallop` (rust) |

Wingspan check: wrist-to-wrist ≈ 1.07 m (+ gloves ≈ 1.16 m) on a 1.2 m pilot — correct wingsuit proportions.

### 4.4 Leg web

Quad strip, 3 stations × (L edge, M bow ridge, R edge), body space:

| Station | L | M | R |
|---|---|---|---|
| st0 crotch (leading edge) | (−0.065, −0.115, +0.030) | (0, −0.135, +0.008) | (+0.065, −0.115, +0.030) |
| st1 mid-calf | (−0.160, −0.330, −0.012) | (0, −0.360, −0.045) | (+0.160, −0.330, −0.012) |
| st2 ankle | (−0.235, −0.545, −0.070) | (0, −0.575, −0.105) | (+0.235, −0.545, −0.070) |

Quads (all `wingsuit.web` teal): `st0.L–st1.L–st1.M–st0.M`, `st0.M–st1.M–st1.R–st0.R`, `st1.L–st2.L–st2.M–st1.M`, `st1.M–st2.M–st2.R–st1.R` (8 tris). Trailing notch (rust `wingsuit.webNotch`, 2 tris): `(st2.L, st2.M, (−0.130, −0.600, −0.160))` and `(st2.M, st2.R, (+0.130, −0.600, −0.160))`. The M ridge carries the ram-air bow (`z` pushed 22–33 mm camera-side vs the edges). Tail span ≈ 0.53 m ≈ half the arm span — correct.

### 4.5 Inflation

- **One eased scalar** `s: 0 → 1`, `k = 1 − exp(−10·dt)` — the same exponential family as the pose reach, tightened so **95% lands at 0.30 s** (the pose reach k 8 is at 91% by then — membrane and limbs converge on the same timescale; that convergence is the anti-detach argument).
- Two static pivot groups, both driven by `s`: `<group position={[0, 0.21, 0]}>` (arm wings — torso center) and `<group position={[0, -0.12, 0.01]}>` (leg web — crotch). `scale.set(s, s, s)`: the suit *fills* from the body outward. Geometry coordinates are the body-space anchors minus the pivot.
- **Mount:** on jumpsuit entry (`s` starts 0 — unmount destroys state, so every entry re-inflates). **Unmount:** instantly on exit — symmetric with the sanctioned canopy pop, and strictly better than a deflate: the limbs immediately begin sweeping away from the settled anchors, so a shrinking membrane would detach mid-deflate while a pop is motion-masked.
- **Pause:** inflation keeps settling toward 1 while `menuOpen` (it is a settle against a static target, like the pose reach — not a clock).

### 4.6 Anti-detach + z-fighting ledger

| Interface | Strategy | Worst relative motion | Margin |
|---|---|---|---|
| Arm rail ↔ sleeve | rail **on the axis**, sleeve occludes the exit | arm buzz ±0.023 rad → hand wanders ≤ 12 mm | 40 mm embed |
| Torso rail ↔ jacket/thigh | B rail 5–35 mm inside the boxes; panel tilts in z vs the x-constant flank faces — angled intersections, never coplanar | sway ±0.012 rad at r ≈ 0.2 m → 2.4 mm | ≥ 5 mm embed |
| Hip anchor B3 ↔ thigh top | 35 mm inside the thigh mass (legs static in jumpsuit) | sway at r ≈ 0.57 m → ≤ 7 mm | 35 mm |
| Web edges ↔ thighs/calves/boots | st0 22 mm, st1 35 mm, st2 27 mm inside the boxes | sway ≤ 7 mm | ≥ 22 mm |
| Spar row ↔ sleeve | chordwise 30% split — no separate strip geometry, no face parallel to the sleeve | — | by construction |
| Membranes ↔ backpack/bedroll | membranes live at `z ≥ −0.045`; backpack front face `z = −0.10` | — | ≥ 55 mm clear |
| Membranes ↔ sway wrapper | `<Wingsuit>` is a sibling (outside the wrapper by design) — §3's jumpsuit sway is sized to ≤ 0.012 rad so the shear never exceeds the embeds | ≤ 7 mm at the extremes | covered |

Worst transition (gliding → jumpsuit: arms sweep overhead → delta): at t = 0.15 s the membrane is at 78% scale while the hand is ~70% through its rotation sweep — a ≤ 16 cm transient gap at 7.9 m camera distance (~1.2°), closing to zero by 0.3 s; it reads as the wing snapping taut as the arms slam down. The plan blesses the scale-in approach; this is its honest worst case, motion-masked.

### 4.7 `PALETTE.wingsuit` — the hex table

Added to `palette.ts`. Implementation: duplicate the literals with `// = canopy.cream` style comments (a `PALETTE`-internal reference would force a refactor of the frozen literal; the comment carries the intent and diffs cleanly).

| Key | Hex | Reuse / new | Why it harmonizes with Larkfell |
|---|---|---|---|
| `membrane` | `#f2e2c4` | = `canopy.cream` | The suit is sewn from the same sailcloth as the glider — **one flight kit**. Lightest value in the pilot's colorway (L 0.77): the wing pops against the jacket navy and every terrain band below (grass 0.41, forest 0.14, sea 0.23, rock 0.19). |
| `spar` | `#d19b3e` | **NEW** | Brass-amber, squarely in Larkfell's warm register — between cap `#e89b4f` (L 0.41) and lantern `#ffb545`, clearly deeper and more orange than the HUD glow `#ffd98a` (the world-amber rule: the HUD stays the only pale butter-yellow on screen). Reads as the sunlit stiffened leading edge — the dive's one speed accent, which the canopy deliberately does not own. |
| `chevron` | `#1d5f5c` | = `canopy.tip` | The canopy's tip teal — shared banding language; its dark value (L 0.09) splits the cream field into readable panels. |
| `scallop` | `#c9552e` | = `canopy.sail` | The canopy's rust; alternating with the teal on the trailing sawtooth = exactly the canopy's cream/rust/teal trio, so the whole silhouette reads as one fabric family. |
| `web` | `#1d5f5c` | = `canopy.tip` | The tail reads as its own dark surface, framed by the darker boots (L 0.03) and the rust notch. |
| `webNotch` | `#c9552e` | = `canopy.sail` | Trailing-edge accent, same rust. |

Value ladder of the suit against the body: cream 0.77 · spar 0.37 · sail 0.19 · tip 0.09 · jacket 0.06 · boots 0.03 — every adjacent pair separates in value as well as hue (altitude + colorblind safe, same rule as the terrain bands).

---

## 5 · The one accent — flight goggles (justified call)

**Include (default):** two tiny static meshes on the shipped head — a strap `CylinderGeometry(0.132, 0.132, 0.035, 12)` at `(0, 0.452, 0)` in `PALETTE.pilot.boots` (`#3a2e26` — leather, zero new hexes), and a lens bar `BoxGeometry(0.15, 0.035, 0.02)` at `(0, 0.452, 0.125)` in `PALETTE.canopy.cream` (`#f2e2c4` — glass catching the golden light), both module-scope toon materials. Worn in **all** modes (no state gating, no animation, no pivot).

**Justification:** rev-2 §3.4's strongest character beat in the dive is "goggles locked on" — without it the prone state risks reading as just a body tilt on a distant 1.2 m pilot. The rig has no head pivot (head attitude is refused, §3), so the *permanently worn* goggle band is the only way to carry that beat within the one-accent sanction. It sits just under the cap line (strap r 0.132 pokes 2 mm past the head sphere; the lens pokes ~5 mm off the face), reads at any camera distance as a dark band on the warm cap, and costs two static meshes with zero per-frame work. It is also the only part of rev-2's Skyfarer kit that survives the transpose — a deliberate single thread to the future model.

---

## 6 · Pose state table

| Phase | armL x / z | armR x / z | legL x / z | legR x / z | rootBob y | torso | sway x / z | Wingsuit | Clocks running |
|---|---|---|---|---|---|---|---|---|---|
| `grounded` | shipped stride (absolute set) | shipped | shipped | shipped | stride bob | breath scale | — | unmounted | stride `a.phase` (holds on pause), breath |
| `gliding` | `−2.35 / −0.12` | `−2.35 / +0.12` | `−0.30 / +0.05` | `−0.22 / −0.05` | — | — | `sin(t·0.9)·0.035 / sin(t·0.62)·0.045` | unmounted | shipped pendulum — **frozen, untouched** |
| `falling` | `0.12 + fx·0.09 / −1.05 + fz·0.08` | `0.12 − fx·0.09 / +1.05 + fz·0.08` | `0.15 + fl·0.11 / −0.28` | `0.15 − fl·0.11 / +0.28` | `fz·0.008` | `1 + sin(t·6.5+0.9)·0.012` | `sin(t·0.7)·0.045 / sin(t·0.53)·0.055` | unmounted | `fx = cos(t·5.8)`, `fz = sin(t·6.5)`, `fl = sin(t·6.0)` |
| `jumpsuit` | `0.22 + bx·0.04 / −1.12 + bz·0.03` | `0.22 + bx·0.04 / +1.12 + bz·0.03` | `0.18 / −0.32` (static) | `0.18 / +0.32` (static) | `bz·0.004` | `1 + bz·0.004` | `sin(t·1.6)·0.010 / sin(t·1.1)·0.012` | mounted, `s → 1` at k 10 | `bz = sin(t·9.0)`, `bx = sin(t·7.5+1.3)` |

`fx, fz, fl, bx, bz` as defined in §2–§3; pose reach k 8 everywhere. All flutter rides `a.t` (the cosmetic clock — keeps idling during pause; the mode-static base targets hold mid-pose). Grounded↔aerial remounts the limbs (shipped behavior — the pose settles from identity under the same ease); aerial↔aerial must not (§1).

---

## 7 · Audit trail — the transpose log (rev 2 §3.3–3.4 → shipped rig)

**Took (transposed onto the shipped pivots and Larkfell palette):**

- The freefall pose language: spread arch (arms ∓0.95 z, −0.55 x), asymmetric leg step (−0.48 / −0.18), the ~1 Hz buffet frequencies (6.5 / 5.8 / 6.0 rad/s) — amplitudes trimmed ~10–25% for the lofi register; the flutter layered as symmetric flap + opposed pump + opposed step. (Iteration 2 re-tuned the settled targets for the prone root: arm x +0.12, z ∓1.05, legs +0.15 / ∓0.28 — buffet frequencies unchanged.)
- The dive pose numbers: arm z ∓1.12, arm x +0.22 back-sweep, leg z ∓0.32 V-tail, leg x +0.18 trailing.
- The membrane architecture: arm-to-torso panels + leg web, mid chevron band, scalloped alternating trailing edge, ram-air bow, "wings span ≈ pilot height".
- The "back faces the camera" prone read; the goggles beat (as a static accent, §5).

**Refused, and why:**

- **The Skyfarer model (§3.3)** — hood cone, scarf tail, tinker pack, cylinder tunic: new meshes and pivots; the shipped 1.2 m pilot is frozen for this slice.
- **Scarf whip + folded spars (State 1)** and **head pitch −0.88 (State 3)** — no bones/pivots for them; the goggles carry the head beat.
- **Knee flex in the dive** — no knee joint; leg x +0.18 back-sweep substitutes and keeps the web taut.
- **Wind-streak needles / speed streaks** — VFX, explicitly out of this slice's scope.
- **Brass shoulder stabilizer fins + 4 fluttering wind-tassels** — extra meshes plus per-frame transform/vertex work; the buzz + sway carry the life within the zero-cost budget.
- **Goggles snap-down animation** — would need a state-gated mesh swap or pivot; the permanently-worn band is the one-accent-compliant form.
- **Turn-coupled wing flex (`±turn·0.14`)** — a cross-component dependency (pilot reading controller input); the refusal stands (the carve tilt is controller-local, same component): the canopy sway spring (`WING_BANK`) carries the carve in gliding, the dive carves by yaw only.
- **Rev-2's gliding numbers (−2.62 arms, 22/−6.5 flight)** — the shipped pose and flight are frozen; only its new-state numbers were mined.
- **Rev-2's future-world hexes** (`#f2e5cb`, `#1f6670`, `#c84b39`) — mapped onto the shipped canopy trio (`#f2e2c4`, `#1d5f5c`, `#c9552e`); brass `#d19b3e` kept as the single new hex because it lands inside Larkfell's amber register and outside the HUD glow.
- **1:1 reference shapes** — the scallop/spar/band architecture re-expressed as canopy-style quad strips at the shipped pilot's scale; no IP silhouettes, no copied costume cut.

---

## 8 · Open questions (defaults auto-applied — nothing blocks)

1. **Goggle accent** — default: **include** (§5: static strap + lens, worn always, zero per-frame cost, carries the dive's "locked on" beat). Alternative: skip entirely (the suit reads through membranes alone).
2. **Arm spread in the dive** — default: **∓1.12** (rev-2's readability-tuned 64°; the wider frame sells the delta from the trailing camera). Alternative: ∓1.05 (tighter, marginally more committed — slightly less wing area on screen).
3. **Spar hex** — default: **new `#d19b3e`** (brass-amber; distinct from the cap orange, safely deeper than the HUD glow). Alternative: reuse `PALETTE.pilot.cap` `#e89b4f` (zero new hexes, but the leading edge then matches the cap and reads slightly costume-y rather than hardware).
4. **Falling sway amplitudes** — default: **0.045 / 0.055** (a touch wider than gliding's shipped 0.035 / 0.045 — freefall is the unstable state; jumpsuit gets the tight 0.010 / 0.012 rigid-airframe sway). Alternative: keep the shipped gliding amplitudes in falling too (marginally calmer; loses the state contrast).
