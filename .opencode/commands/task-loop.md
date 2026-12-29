---
description: Triage small task vs. plan required (ask me when unclear), then implement — per-task commits, visual design gate, gameplay + game review, fix findings, edge cases, re-review
agent: build
---

Run the task loop: plan → design → implement → review → fix → re-review, one commit per task. Task: $ARGUMENTS

If no task text was provided, ask me what to implement before doing anything else.

## The two games

- **wonderland** — `games/wonderland/`, Godot 4.8 / GDScript 2D puzzle-platformer. Typed GDScript, signals + autoloads (`GameState`, `Audio`), polled input, `_physics_process`, code-drawn `_draw()` visuals, headless `SceneTree` test suites in `tests/`, `gdformat` formatting. Deterministic by house rule.
- **downfall** — `games/downfall/`, Next.js 16 + three.js / react-three-fiber wingsuit game. Uses **npm** (not pnpm): `npm run lint`, `npm run typecheck`, `npm run build`. Its `AGENTS.md` warns this is NOT the Next.js you know — read `node_modules/next/dist/docs/` before framework code.

Identify the target game from the task before triage; when the task spans both or is ambiguous, ask me.

## Size triage — small task or plan required?

Decide the track before doing anything else. When you decide without asking me, say so in one line so I can override:

- **Clearly small** — one trivial fix with an obvious root cause, no game-design decisions, one or two files → **small-task track**: no plan file, no plan gate. State the done-check in one line (see Stage 2), go straight to direct implementation, then Stages 3–6 as usual.
- **Plan required** — multi-step work, new mechanics or systems, visual/gamefeel decisions, or a solution whose shape is not obvious from the task text → **plan track**: run Stage 1 as written.
- **Not clear which?** Ask me with the question tool before doing anything else: **small task — implement directly** or **plan required — run the plan stage**. My answer decides the track.
- The task text already contains a plan of mine or points to an existing plan file → plan track, no question.
- A small task that grows while implementing it — beyond a trivial fix, a game-design decision appears, or it sprawls past a couple of files → stop and ask me again; promote to the plan track on my word.

## Setup

1. `git fetch origin`. The diff base is **`origin/main`** (this repo has no origin/master), or the active epic branch when this work targets one.
2. If HEAD is on `main` (or another protected branch), create a feature branch first — `feature/`, `fix/`, `refactor/`, etc., kebab-case, game name when scoped (`feature/wonderland-…`, `feature/downfall-…`).
3. Snapshot `git status --porcelain`. Those are my pre-existing changes: never stage or commit a file you did not change for the loop. If a task must edit a file I already modified, tell me before committing that file.

## Stage 1 — Plan: create, review, adjust, approve

1. Derive a short kebab-case slug for the task. Plans live in the game's existing convention: wonderland plans in `games/wonderland/.opencode/plans/`, downfall plans in the repo-root `.opencode/plans/` — follow whichever the task targets.
2. **Starting plan.** If the task text already contains a plan of mine or points to an existing plan file, use it as the starting plan — write mine into the plans directory unchanged; use the referenced file directly otherwise. When there is no plan, launch the **planner** subagent with the task text, my constraints, and the slug — it verifies the game code and writes the plan file.
3. Launch the **plan-reviewer** subagent with the task text and the plan path. It verifies the plan against the actual game code, recommends edge cases, and adjusts the plan file directly. **Small-plan exception:** skip the plan-reviewer when the plan has at most 2 tasks, all within one game, and no `visual-substantial` task — a second opinion on a plan that small is not worth a full subagent run; the plan gate still shows me the plan.
4. **Plan gate.** Show me the adjusted plan — one line per task with its commit message and done-check, the edge cases added, the open questions — and ask with the question tool: **approve** or **request changes**. Apply my changes to the plan file and re-ask until I approve. When my changes are substantial, run one more plan-reviewer pass before re-asking. Do not start implementing before I approve the plan.

## Stage 2 — Implement, task by task, committing each

Work through the approved plan's tasks in order — on the small-task track, the whole task is that one task. Each task carries a classification (`gameplay`, `visual-substantial`, `visual-trivial`, `edge case`); classify any task that lacks one now:

- **visual-substantial** — a new or materially changed visual/gamefeel language (world look, HUD, character/level visuals) → run the **design cycle**, then the game-implementer.
- **visual-trivial** — a tweak or bug fix within the established visual language → direct implementation.
- **gameplay** and non-visual **edge case** tasks → direct implementation.

Visual edge-case tasks follow the same substantial/trivial split as any other visual work. When unsure whether a visual task is substantial, ask me.

**Done-checks.** Every task carries a **done-check** — a machine-verifiable finish line, not "it works": a headless suite passes at `--fixed-fps 60`, `npm run typecheck` is clean, the smoke run boots. On the plan track it comes from the plan; on the small-task track you state it in one line before you start. A task is done when its done-check passes, not when its code is written — run it before committing. A done-check that cannot pass means the plan is wrong: stop and tell me, never weaken or reinterpret the check to make it pass.

### Design cycle (substantial visual tasks)

1. Launch the **game-designer** subagent: give it the task, its context (which game, which scene/level/HUD), and a short kebab-case slug. It writes `.opencode/design/<slug>/design.md` and `mockup.html` and reports back with rationale and open questions.
2. **Design gate.** Tell me the mockup path so I can open it in a browser (it may need internet for the Tailwind CDN), then ask me with the question tool: **approve**, or **request changes**. Send my feedback back to the game-designer to update the design. At most 2 feedback rounds — then proceed with the best version and say so. If I answer "skip the design gate", implement the remaining substantial visual tasks directly, without designs, unless I reopen the gate.
3. Launch the **game-implementer** subagent: give it the task and the design directory. It implements from the design 1:1, verifies, and commits the task itself with a conventional message.
4. Sanity-check its commit (`git show --stat HEAD`): only expected files, none of my pre-existing changes, no new `visuals/` PNGs, nothing from `games/*/review/`. Then continue with the next task.

### Direct implementation (gameplay and trivial visual tasks)

1. Implement at the root cause. Ground in the game's own patterns: wonderland → `games/wonderland/README.md`, `docs/`, sibling scripts/scenes, `tests/` harness style; downfall → `games/downfall/AGENTS.md` (read the Next.js local docs before framework code), sibling systems in `src/lib/` and components in `src/components/`.
2. Verify before committing:
   - **wonderland** — `gdformat` the changed files; `godot --headless --path games/wonderland --import`; run the affected suites: `godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/<suite>.gd` (the full suite when a shared mechanic changed).
   - **downfall** — `npm run lint` and `npm run typecheck` in `games/downfall/`; `npm run build` only when the task warrants it — say which runs you skipped as too slow.
   - Never commit a broken state — if verification fails, fix first, commit after.
3. Commit only the files this task touched: `git add <paths>` then `git commit`. Never `git add -A`, never push, never commit secrets or `.env` files, never stage `games/*/review/` or user-gated `visuals/` PNGs.
4. Commit message: Conventional Commits, brief, crafted from the actual diff — `feat(wonderland): brambling patrol and stomp bounce`, `fix(downfall): chunk seam popping on world switch`. Scope: `wonderland` or `downfall`. Summarize the why, not the what.
5. Report progress after each commit: task, commit hash, message.

## Stage 3 — Review round 1

Collect the changed file set for the branch (`git diff --name-only origin/main...HEAD`, `git diff --name-only`, untracked from `git status --porcelain`), then launch reviewers in parallel, each with fresh context, covering the full branch scope (merge base `origin/main`):

- **code-reviewer** when any changed file is gameplay logic or tests: `games/wonderland/scripts/`, `games/wonderland/tests/`, `games/downfall/src/{lib,app}/`.
- **game-reviewer** when any changed file is visual: `games/wonderland/scenes/`, `games/downfall/src/components/` — and always for `visual-substantial` tasks, including code-drawn visual scripts under `scripts/`.

## Stage 4 — Implement the findings

- Fix every **must fix** and **should fix** at the root cause. Never weaken code to silence a finding: no loosened types, no suppressions, no deleting or skipping tests. A test changes only when the behavior it asserts is genuinely wrong — say so explicitly.
- **Nits**: apply only when they are one-liners matching conventions; otherwise note them as skipped.
- A finding you believe is wrong: do not implement it. Reject it in the report with your reason.
- Visual findings follow the same substantial/trivial split as Stage 2: a materially visual change gets a design update from the game-designer plus my approval of the updated mockup, then the game-implementer; trivial fixes go straight in.
- Verify (format, headless suites / lint, typecheck) and commit the fixes with brief conventional messages — one commit per finding when they touch different areas, otherwise grouped.

## Stage 5 — Open questions and edge cases

Edge cases from the plan (planner and, when it ran, plan-reviewer) were tasks in Stage 2 — on the small-task track there are no plan edge cases, so this audit is the whole list. Audit now for what the implementation itself uncovered:

- Ambiguities in the task or plan that you resolved with an assumption.
- Respawn/checkpoint state and death flow, completion idempotency, delta-scaling and frame-rate independence, physics tunneling, input buffering and simultaneous inputs, pause and focus loss, performance (per-frame allocations, instancing), save/persistence, web-export constraints.
- Edge cases the plan did not cover.

Split what you find:

- **Genuine game-design decisions** → ask me with the question tool, batched, with concrete options. Do not guess.
- **Pure edge cases with one obvious correct answer** → implement them directly.

Implement my answers and the edge cases, verify, and commit each with a brief conventional message. Visual edge-case work follows the same substantial/trivial split. Record which assumption from the plan you had baked in and how my answer changed it.

## Stage 6 — Re-review

Skip this stage when nothing beyond nits changed since round 1 — every reviewer reported APPROVED, or Stages 4 and 5 applied only nits and rejected findings. Go straight to the final report; a re-review there re-reads an effectively unchanged diff, a full reviewer run for nothing.

When must-fix or should-fix findings or edge cases were implemented, launch the reviewers again with fresh context, this time scoped to everything since review round 1 — list the fix and edge-case commit ranges explicitly and include any uncommitted work. Fix any new must-fix or should-fix findings, verify, commit.

At most 3 review rounds total (round 1, this re-review, and one final check). Run the final check only when the re-review itself surfaced must-fix findings that you then fixed. If findings remain open after that, stop and report them.

## Stop conditions

- All reviewers report `APPROVED` in the latest round — done.
- 3 review rounds completed — stop and report what is left.
- I interrupt you — stop immediately and report the state.

## Final report

- The plan artifact: path, plan-reviewer adjustments, my approval — or the small-task triage decision when planning was skipped.
- The task list with each task's commit (hash + message) and its done-check result — the commit trail is the analysis log, keep it accurate.
- Design artifacts: per substantial visual task — the design path, my approval status, and any deviations the game-implementer reported.
- Review verdicts per round, per reviewer.
- Findings implemented, rejected (with reasons), and skipped nits.
- Open questions asked with my answers, edge cases implemented.
- What remains for me: push, PR, and merge are always mine.
