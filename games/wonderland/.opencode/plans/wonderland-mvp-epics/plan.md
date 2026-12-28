# Wonderland — EPICS.md: epics tracker for the level-01 MVP slice

## Goal

Create `games/wonderland/EPICS.md` — a living product-owner tracker that defines the
first MVP (a polished vertical slice of `scenes/levels/level_01.tscn` with painterly
storybook graphics matching `visuals/` — including a small Wonder of Embers area per
the user's plan-gate answer) — AND `games/wonderland/docs/level-01-design.md`, a
detailed level design with puzzles for level 01 (zone-by-zone layout, puzzle specs,
placements, completion criteria) that the epics' game-dev items reference as their
spec. The tracker breaks the path there into epics E1–E7 with
stable IDs, status, an owning senior role per work item, acceptance criteria tied to
level 01, and a "definition of done for MVP" section. Plus a one-line pointer from
the README Roadmap so the tracker is discoverable.

## Non-goals

- No implementation of any epic — this plan ships markdown artifacts only
  (EPICS.md tracker + level-01 design doc). The design doc specifies, it does not
  edit scenes/scripts.
- No binary assets, no changes to `visuals/`, no touching `project.godot`
  (it carries a pre-existing uncommitted editor modification that must stay unstaged).
- No ticking of README roadmap checkboxes (that happens when items actually complete).
- No product decisions made unilaterally: art asset policy, MVP loop gates, Embers
  scope, and music production were asked at the plan gate and are settled (Decisions).

## Context (verified)

- Only doc today: `games/wonderland/README.md`. Its Roadmap (lines 58–66): prototype
  movement → Strength puzzle → Embers → art pass → lofi audio → vertical slice →
  demo. "Vertical slice: one complete, polished level" is the MVP this tracker
  formalizes; the README's Embers step now lands inside that slice (user decision
  at the plan gate) — Frost/Breeze stay post-MVP.
- Implemented and committed on `add-wonderland` (all verified by reading the code):
  `scripts/player.gd` (CharacterBody2D, gamefeel tunables, squash & stretch, rigid-body
  push with/without Strength), `scripts/lumi_visual.gd` + `scripts/palette.gd`
  (code-drawn chibi Lumi, concept colors), `scripts/terrain_visual.gd` (flat
  earth+grass rects), `scenes/levels/level_01.tscn` (gradient sky, 2 parallax hill
  layers, 3200px ground, 3 platforms, 3 vinyl records, 1 Strength flower, Garden
  Gatekeeper puzzle at x≈2150, KILL_Y respawn in `scripts/level.gd`),
  `scripts/game_state.gd` (records, active wonder + timer, 3 signals),
  `scripts/hud.gd` (record counter + wonder countdown), `scripts/audio.gd`
  (two procedural PCM chimes), puzzle scripts `boulder/plinth/gate/garden_gatekeeper.gd`.
- Tests: `tests/test_{player_movement,level,collectibles,wonder,strength_puzzle}.gd`
  — headless SceneTree scripts, PASS-line + exit-code convention; headless godot
  exits 0 even on script errors → always grep output for `SCRIPT ERROR`/`ERROR:`.
- Missing today (the MVP gap): real painted art (everything code-drawn), Lumi
  animation set (only squash/stretch now), world ambience motion, music loop,
  ambience, movement/puzzle SFX, level-completion state, title/pause, HUD styling,
  and the entire Embers wonder (flower pickup, fireball projectile, torch/burn
  interaction — new in MVP per gate answer).
- `visuals/` (concept refs, `.gdignore`d, never imported): `01-gameplay.png`
  (painterly level vista — layered hills, waterfall, spiral flowers), `02-hero.png`
  (Lumi: mustard beret #E6B800, olive cloak #5C7A41, cream tunic, brown boots,
  wooden staff), `03-key-art.png`, `04-wonders.png` (four wonder flowers),
  `05-puzzle-strength.png` (Garden Gatekeeper), `06-puzzle-embers.png` (Embers
  torch/vine puzzle — MVP per gate answer), `09-night-lofi.png` (audio mood),
  plus `pass-1-storybook/` (12 PNGs incl. `03-gameplay.png`, `05-world.png`,
  `11-puzzle-strength.png`) and `rejects/`.
  visual reference of the current placeholder look (user-supplied screenshot at the
  plan gate: flat code-drawn shapes, hard-edged parallax polygons, plain sky
  gradient, unstyled HUD text) — E2/E3 items enumerate the concrete improvements
  against it.
- No markdown linter anywhere (no `.markdownlint*`, no md tooling in root
  `package.json` — verified) → structural grep checks serve as the gate.
- No EPICS.md or docs/ folder exists; commit convention is Conventional Commits with
  scope `wonderland` (prior plans: `feat(wonderland): …`, `chore(wonderland): …`);
  README tone: one emoji in the H1 title, plain short H2 headings, italics, friendly.

## Proposed epic skeleton (the product content — for gate review)

Statuses: `todo / in-progress / review / done`. Roles: **senior graphic designer**
(static art), **senior motion designer** (animation/feel/motion), **senior game
developer** (gameplay/systems/levels), **senior acoustic designer** (music/SFX).
Every MVP work item gets exactly one owner; review items may name extra reviewers.

- **E1 Level 01 playable flow** — *senior game developer*: implement the final level
  layout per `docs/level-01-design.md` (intro meadow → platform grove → Strength
  flower → Gatekeeper → gate → Embers torch passage → end zone), a
  level-completion state, collectible/wonder/puzzle placement on that layout,
  playtest tuning. Maps to README "Vertical slice".
- **E2 Painterly hero & world art pass** — *senior graphic designer*: closes the
  concrete gap between today's flat placeholders (screenshot, plan gate: flat
  brown/grass rects, hard-edge triangle hills, flat gradient sky, black-dot eyes,
  bare text HUD) and `visuals/`: Lumi painted character sheet (per `02-hero.png`),
  painterly terrain tileset (organic grass edges, tufts, moss — per
  `01-gameplay.png`), parallax/sky kit (rolling haze-tinted hills, drifting clouds,
  soft light — per `pass-1-storybook/05-world.png`), painted puzzle & pickup props
  (boulder, plinth, gate, wonder flowers, vinyl records with painted shine), rounded
  friendly HUD skin. Painted PNGs allowed under `assets/` (gate answer 1).
  Maps to README "Art pass".
- **E3 Motion & juice pass** — *senior motion designer*: Lumi animation state
  machine (idle/run/jump/fall/land/push on the existing `jumped`/`landed` signal
  seams), squash & stretch refinement + dust/sparkle feedback, ambient world motion
  (swaying grass/flowers, drifting clouds, floating petals — the "world that's
  alive" from the README), camera feel & parallax tuning. Maps to README "Art pass"
  + gamefeel ethos.
- **E4 Lofi audio & soundscape** — *senior acoustic designer*: procedural lofi
  music loop first (dusty piano, soft drums, vinyl crackle per README Audio),
  ambience layer (wind/birdsong/brook), movement SFX (footsteps/jump/land), puzzle
  & diegetic cue polish (boulder rumble, rune chime, gate creak, pickup flourishes,
  Embers whoosh/torch crackle), mix pass, then swap in the produced lofi loop
  before MVP sign-off (gate answer 4; produced audio binaries allowed like PNGs).
  Mood ref `09-night-lofi.png`. Maps to README "Lofi soundtrack loop + ambient layer".
- **E5 MVP loop gates** — *senior game developer*; settled at gate (answer 2):
  level-completion overlay + restart action are MVP (`mvp: in`); title screen +
  pause are post-MVP (`mvp: out`). No README bullet yet.
- **E6 Wonder of Embers area in level 01** — cross-role epic, per-item owners: the
  Embers wonder flower pickup + fireball projectile + torch/burn interaction
  (mechanics per the prior `wonderland-embers` plan; spec =
  `docs/level-01-design.md`; the fireball item adds a `shoot` input action —
  that one future item deliberately stages the dirty `project.godot`, the one
  sanctioned exception to this plan's never-stage rule) (*senior game developer*), painted Embers props — flower, fireball, torches,
  burnable thorny vines (*senior graphic designer*), fire motion & particle polish
  (*senior motion designer*), fireball/ignite SFX (*senior acoustic designer*).
  Art refs `06-puzzle-embers.png`, `pass-1-storybook/06-puzzle-embers.png`.
  Maps to README "Embers + fireball/torch puzzles" — pulled into the MVP slice
  per the user's gate answer 3.
- **E7 MVP review & sign-off** — *senior game developer* lead, all four roles review:
  full headless-suite green + zero-error smoke + stable-fps check, style-consistency
  review vs `visuals/` with four-role sign-off, playtest checklist + README roadmap
  checkbox ticks. Maps to README "Vertical slice".

MVP definition of done (goes in the file, summarized): level 01 completable
start→end in ~3–5 min with all records findable, both puzzles teachable (Strength
Gatekeeper + the small Embers torch passage) and both wonder flowers used; zero
flat placeholder rects left in level 01 — painterly style matching `visuals/`
reviewed side-by-side; full Lumi animation set with squash & stretch; lofi loop
(produced version swapped in) + ambience + diegetic cues mixed; all headless
tests pass with clean logs; stable 60 fps (gl_compatibility, web path preserved);
four-role sign-off recorded.

## Decisions (settled at the plan gate + by user answers)

- **Artifacts & locations**: `games/wonderland/EPICS.md` (tracker, sibling of
  `README.md` — ALL-CAPS doc convention, discoverable) AND
  `games/wonderland/docs/level-01-design.md` (detailed level design with puzzles —
  a `docs/` folder is now justified with a second, deeper document).
- **README change**: exactly one pointer line under `## Roadmap` (link to
  EPICS.md); checkboxes untouched.
- **Gate answer 1 — art assets**: painted PNGs allowed under `games/wonderland/assets/`
  (sprites, tilesets, props); paint sources stay outside the repo; `visuals/`
  untouched. Produced audio binaries follow the same policy when swapped in (E4).
- **Gate answer 2 — MVP loop gates**: level-completion overlay + restart action are
  MVP (`mvp: in`); title screen + pause are post-MVP (`mvp: out`). Level-completion
  state is MVP in every option.
- **Gate answer 3 — Embers**: a small Wonder of Embers area is IN level 01 for the
  MVP (torch/fireball puzzle passage), pulled forward from the README roadmap order;
  Frost/Breeze stay post-MVP.
- **Gate answer 4 — music**: procedural lofi loop + ambience now; swap in the
  produced loop before MVP sign-off.
- **Scope addition (user)**: the tracker must explicitly cover graphic improvements
  so the game fits `visuals/` (current placeholder look: flat code-drawn shapes —
  screenshot reviewed at the gate), and a detailed level-01 design with puzzles is
  a second deliverable that E1 items implement.
- **Tracker format**: H2 sections — Status legend & roles, MVP definition of done,
  Where we are today (shipped state), E1–E7 (each: goal, README mapping, epic-level
  acceptance criteria, work items), Post-MVP backlog, epic→roadmap traceability.
  Epic sections are H2 headings of the exact shape `## E1 Level 01 playable flow` …
  `## E7 MVP review & sign-off` (ID, space, title — the section done-checks grep
  `^## E<n> ` and the E5 `mvp:` gate slices the `## E5 `…`## E6 ` range).
  MVP work items are single bold checkbox lines carrying everything on that one
  line: `· owner: senior <role>` and `· status: <todo|in-progress|review|done>`;
  E5 items add `· mvp: in|out`; each
  item has a Scope line and an Acceptance line (machine check = exact headless
  command or grep; else "Reviewer check:" naming what to look at, citing the
  art-direction ref PNG). The legend documents this format with placeholder
  tokens (`owner: <role>`, `status: <state>`, `mvp: <in|out>`) so its template
  lines can never match the integrity greps. Target ≤ ~400 lines.
- **Design doc format** (`docs/level-01-design.md`): H1 starting exactly
  `# Level 01` (the done-check greps `'^# Level 01'`), then H2 sections —
  Overview (intent, target playtime, how it's tested), Zone map (table: zone,
  x-range, purpose), one H3 per zone with layout/beats/placements, Puzzle specs
  (Gatekeeper + Embers: setup, teach, solve, soft-reset, acceptance), Wonder
  flower & collectible placements, Completion criteria, Art & audio direction
  refs, Build notes (exists today vs to-build). Grounded in the current
  `level_01.tscn` (ground spans x −100…3100, top y=500; platforms at x
  400/620/850; Gatekeeper at x≈2150, its ground 2100…2800, gate ≈2550) and
  extended eastward for the Embers passage + end zone: the Zone map states
  explicitly whether zones 4–5 fit on the existing 3200px ground (~2600…3100
  east of the gate) or E1 extends it east, and the end zone sits ON ground (a
  fall past the east edge hits `KILL_Y` → respawn at spawn). Completion criteria
  state the fall/respawn policy (today one fall = walk back from `Spawn` x=150 —
  tension with the README's "no fail-state pressure" ethos; soft checkpoints are
  either explicit E1 scope or declared out). Embers mechanics follow the prior
  `.opencode/plans/wonderland-embers/plan.md` spec (straight-flying Area2D
  fireball, lightable torch stands, burnable thorn-vine gate; keep its
  "Bloomstone Path" puzzle name or rename deliberately in the doc) so the two
  specs don't fork. Target ≤ ~350 lines.
- **Path honesty**: only existing files may be referenced by concrete
  `*.png|*.gd|*.tscn` paths; not-yet-existing assets are referenced only as
  directory-level "(planned)" paths (e.g. `assets/lumi/`), keeping the path gate
  mechanical. Same rule for acceptance lines: a future test or script is written
  with an angle-bracket placeholder (e.g. `-s res://tests/test_<topic>.gd`) or a
  prose name — never a concrete-looking path like `tests/test_embers.gd`, which
  the real-paths gate would false-fail.
  `docs/level-01-design.md` is written in Task 1 so EPICS.md (Task 2)
  references an existing file.
- **MVP boundary**: Strength + Embers wonders in level 01, Frost/Breeze post-MVP,
  level 01 only, boots straight into the level, title/pause post-MVP, no save
  system, no web export build.
- No markdown linter exists → grep-based structural verification (below).

## Task breakdown

### Task 1 — write `docs/level-01-design.md` (detailed level design with puzzles)
- Steps: write `games/wonderland/docs/level-01-design.md` per the Decisions format:
  Overview (a ~3–5 min vertical slice, one Strength puzzle + one small Embers
  puzzle, 3+ vinyl records, tested headless + by eye against `visuals/`); a Zone
  map table over the level's x-axis (Zone 1 intro meadow on the existing ground →
  Zone 2 platform grove reusing the existing platforms → Zone 3 Strength flower +
  Garden Gatekeeper at x≈2150 reusing `scenes/puzzle/garden_gatekeeper.tscn`
  mechanics → Zone 4 Embers torch passage (new, east of the gate) → Zone 5 end
  zone with the level-complete trigger); per-zone layout beats and placements;
  Puzzle specs (Gatekeeper: boulder→plinth→gate as implemented, plus teach
  moment + soft-reset; Embers: Embers flower pickup → fireballs burn open a thorn-vine barrier → light
  light torch stands beyond it — the mechanics the prior `wonderland-embers`
   plan settled, sized small per gate answer 3);
  wonder flower & record placements; Completion criteria (enter end zone →
  completion overlay, records found optional-but-tracked); Art & audio direction
  refs per zone (`visuals/01-gameplay.png`, `02-hero.png`, `05-puzzle-strength.png`,
  `06-puzzle-embers.png`, `pass-1-storybook/05-world.png`, `09-night-lofi.png`);
  Build notes: what exists today (real paths) vs what E1/E6 build (planned nodes
  described by role, e.g. a `TorchWall` StaticBody2D — no fake file paths).
- Files: `games/wonderland/docs/level-01-design.md` (new)
- Classification: `backend` — pure markdown spec, no UI design cycle (it *describes*
  future UI work; it doesn't build it).
- Done-check (all from repo root):
  - `test -f games/wonderland/docs/level-01-design.md` exits 0.
  - Section gates: `grep -q '^# Level 01' …`; `grep -q '^## Overview' …`;
    `grep -q '^## Zone map' …`; `grep -qi 'gatekeeper' …` and `grep -qi 'embers' …`
    (both puzzle specs present); `grep -q '^## Completion criteria' …`;
    `grep -q '^## Build notes' …`.
  - Grounding: `grep -q 'level_01.tscn' …` and `grep -q 'garden_gatekeeper.tscn' …`
    (spec references the real level + puzzle scene).
  - Real-paths gate (same as EPICS.md): `grep -oE '(visuals|scripts|scenes|tests)/[A-Za-z0-9_/.-]+\.(png|gd|tscn)' games/wonderland/docs/level-01-design.md | sort -u | while read -r p; do test -e "games/wonderland/$p" || echo "MISSING: $p"; done` prints nothing.
  - Leanness: `wc -l < games/wonderland/docs/level-01-design.md` ≤ 400.
  - `git show --stat HEAD` lists exactly this one file (project.godot stays unstaged).
- Commit: `docs(wonderland): add detailed level 01 design with puzzles`

### Task 2 — write `EPICS.md` (+ one-line README pointer)
- Steps: write `games/wonderland/EPICS.md` per Decisions and the approved skeleton:
  status legend + four roles with one-line remits; MVP definition of done (the
  checklist above); "Where we are today" summarizing the shipped prototype (player
  gamefeel, code-drawn Lumi/terrain — explicitly noting the placeholder look vs
  `visuals/` per the user's screenshot, level 01 contents, records/wonder/puzzle,
  HUD, 2 chimes, 5 headless tests — all real paths); epics E1–E7 with ~3–5 small
  work items each (one future commit-ish), each with owner, status `todo`, scope,
  acceptance (machine-verifiable where possible: named test file + PASS line,
  headless command, grep — future files named with `<placeholder>` tokens, per Path honesty) and art-direction refs (`visuals/…`); E1 items implement
  `docs/level-01-design.md` (reference it); E5 items tagged `mvp: in` (completion
  overlay, restart) or `mvp: out` (title screen, pause) per gate answer 2 — these out-items are the single source for that work, the backlog references them; Post-MVP
  backlog (Frost/Breeze, demo levels, save system, title screen + pause, web export
  build, night-zone audio mood); traceability table epic → README roadmap bullet (E5's row: `—`, it has no roadmap bullet).
  Then add one pointer line under `## Roadmap` in `games/wonderland/README.md`
  (e.g. `> Epics for the level-01 MVP slice are tracked in EPICS.md.`).
- Files: `games/wonderland/EPICS.md`, `games/wonderland/README.md` (one line added)
- Classification: `backend` — pure markdown product artifact, no UI design cycle.
- Done-check (all from repo root):
  - `test -f games/wonderland/EPICS.md` exits 0.
  - Section gates: `grep -q '^# Wonderland' games/wonderland/EPICS.md`;
    `grep -q '^## Status legend' …`; `grep -q '^## MVP definition of done' …`;
    `grep -q '^## Where we are today' …`; `grep -q '^## Post-MVP backlog' …`;
    `for e in E1 E2 E3 E4 E5 E6 E7; do grep -q "^## $e " games/wonderland/EPICS.md; done`.
  - Design-doc link: `grep -q 'docs/level-01-design.md' games/wonderland/EPICS.md`
    (E1 references its spec, which exists since Task 1).
  - Item/owner integrity (anchored to item lines so the legend's format template
    can't break the counts): `grep -cE '^- \[ \] \*\*' games/wonderland/EPICS.md`
    equals both `grep -cE '^- \[ \] \*\*.*owner: senior ' games/wonderland/EPICS.md`
    and `grep -cE '^- \[ \] \*\*.*status: (todo|in-progress|review|done)'
    games/wonderland/EPICS.md` (every MVP work item has exactly one owner and a
    valid status); `grep -cE 'owner: senior .*owner: senior '
    games/wonderland/EPICS.md` prints 0 (no double-owner line);
    `grep -E '^- \[ \] \*\*' games/wonderland/EPICS.md | grep 'status: ' |
    grep -vcE 'status: (todo|in-progress|review|done)'` prints 0.
  - E5 `mvp:` tags (the settled gate answer, now mechanically gated):
    `sed -n '/^## E5 /,/^## E6 /p' games/wonderland/EPICS.md | grep -E '^- \[ \] \*\*' |
    grep -vcE '· mvp: (in|out)'` prints 0 (every E5 item tagged), and in that
    range both `· mvp: in` and `· mvp: out` appear ≥1× (expected: 2 in, 2 out).
  - Real-paths gate: `grep -oE '(visuals|scripts|scenes|tests)/[A-Za-z0-9_/.-]+\.(png|gd|tscn)' games/wonderland/EPICS.md | sort -u | while read -r p; do test -e "games/wonderland/$p" || echo "MISSING: $p"; done` prints nothing.
  - Leanness: `wc -l < games/wonderland/EPICS.md` ≤ 400.
  - README pointer, nothing else changed:
    `sed -n '/^## Roadmap/,/^## Tech Stack/p' games/wonderland/README.md | grep -c 'EPICS.md'`
    is ≥ 1 (pointer lands inside the Roadmap section); `git diff HEAD~1 HEAD -- games/wonderland/README.md`
    shows only added pointer line(s) and no `- [ ]`→`- [x]` flips; `git show --stat HEAD`
    lists exactly the two files above (project.godot's pre-existing modification NOT staged).
- Commit: `docs(wonderland): add EPICS.md tracker for the level 01 MVP`

## Edge cases already baked in

- **Pre-existing dirty `project.godot`** (editor rewrote input mappings, dropped a
  header comment + stretch/aspect): stage explicitly per task
  (`git add games/wonderland/docs/level-01-design.md`, then
  `git add games/wonderland/EPICS.md games/wonderland/README.md`), never
  `git add -A`; each done-check verifies its commit's file list.
- **No markdown linter** (verified) → the structural greps above are the gate.
- **Future-path honesty**: concrete file paths must exist today; planned assets and
  planned scene nodes are described by role/name only → the real-paths gate can't
  false-fail, and readers can't mistake a planned node for an existing file.
- **README consistency**: no roadmap claim contradictions — every epic maps to an
  existing roadmap bullet in the traceability table, except E5 (`—`, it has no
  roadmap bullet); no checkbox ticks. Embers is
  the one intentional re-order (README lists it before the art pass; we pull its
  level-01 area into the MVP slice per gate answer 3) — called out in EPICS.md
  prose, not silently.
- **Tracker self-collision**: the tracker's own legend/template lines must not
  satisfy the integrity greps — work-item checks are anchored to
  `^- \[ \] \*\*` item lines and the legend uses placeholder tokens
  (`<todo|in-progress|review|done>`), so template prose can't pollute the counts.
- **Gate answers recorded, not re-litigated**: E5 items carry settled `mvp:` tags
  (not `pending`); E2 notes the PNG policy; E4 records the procedural→produced
  swap. Frost/Breeze appear only in Post-MVP backlog.
- **Design doc vs implementation drift**: the Embers passage and end zone do not
  exist yet — the doc marks them clearly (Build notes) so nobody greps for missing
  nodes; E1's acceptance lines will reference the doc sections they implement.
- **Embers puzzle sizing**: kept small (torch wall + burnable vines, one flower
  pickup) so it can't dominate level 01 — the Strength Gatekeeper stays the main
  puzzle; the doc's zone table bounds the passage to a short x-range.
- **Headless-test convention** referenced in acceptance lines: PASS-line greps +
  `SCRIPT ERROR`/`ERROR:` exclusion (headless exits 0 even on script errors).
- Style matches README: emoji/short headings, italics, no tab characters.

## Gate decisions (user answers, recorded)

1. Art asset policy → **PNGs allowed** under `games/wonderland/assets/`; paint
   sources outside the repo; `visuals/` untouched.
2. MVP loop gates → **completion overlay + restart in MVP**; title screen + pause
   post-MVP.
3. Embers scope → **small Embers area in level 01**, inside the MVP slice.
4. Music production → **procedural now, produced loop swapped in before sign-off**.
5. (Scope additions at the gate) → tracker must explicitly cover **graphic
   improvements toward `visuals/`** (today's placeholder look reviewed via
   screenshot), and a **detailed level-01 design with puzzles** is a second
   deliverable (`docs/level-01-design.md`).

## Verification plan

- Task 1 gate (design doc): existence, section greps, grounding greps
  (`level_01.tscn`, `garden_gatekeeper.tscn`), real-paths loop prints nothing,
  ≤400 lines, single-file commit stat.
- Task 2 gate (EPICS.md): existence, all section greps incl. `## E1 `–`## E7 `,
  design-doc link present, item-line-anchored owner/status integrity counts
  (incl. no-double-owner), the sed-scoped E5 `mvp: in|out` range gate
  (all E5 items tagged, both values present), real-paths loop prints nothing,
  ≤400 lines, sed-scoped README pointer check + pointer-only diff, two-file
  commit stat.
- No godot/gdformat commands apply (no `.gd`, no scenes touched — intentionally
  not running `--import` to avoid any chance of engine file churn in this docs task).

## Risks

- **Tracker drift**: EPICS.md goes stale as work lands — mitigated by the README
  pointer (the file is the orchestrator's backlog source) and statuses being
  updated in the same commits that complete items.
- **Spec drift**: `docs/level-01-design.md` is the E1 spec; if implementation
  diverges, either the doc updates in the same commit or the item isn't done —
  E1 acceptance lines cite doc sections, making the divergence visible in review.
- **Embers scope creep**: fireballs invite combat/systems sprawl — the doc bounds
  it to one small passage; `GameState` already supports any wonder name, so no
  engine-risk beyond content.
- **Commit hygiene**: the pre-existing project.godot modification must not leak
  into either commit — explicit path staging + commit-stat checks in both
  done-checks.
