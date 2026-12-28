# Handoff: .opencode agent pipeline restructured to game-development specialists

Created: 2026-12-28 · Branch: `add-wonderland`

## Goal
Convert the Agentverse-derived OpenCode agent pipeline (`.opencode/agents/`, `task-loop.md`)
into game-development specialists for this repo's two games: wonderland (Godot 4.8/GDScript)
and downfall (three.js/R3F). Includes the model-cost split (asi1-ultra vs asi1). Done =
restructure committed; nothing else pending.

## Current status
**All work complete, uncommitted.** The full `.opencode/` restructure was applied in this
session; `git status --porcelain -- .opencode/` shows exactly:

- `D  .opencode/agents/check-deployment.md` (+ its command + `notes/check-deployment.md`)
- `D  .opencode/commands/{execute-plan,init,issue,lesson-learned,plan,release}.md`
  (were broken symlinks → nonexistent `.cursor/commands/`)
- `RM ui-designer.md → game-designer.md`, `ui-implementer.md → game-implementer.md`,
  `ui-reviewer.md → game-reviewer.md` (git mv)
- ` M planner.md, plan-reviewer.md, code-reviewer.md, task-loop.md` (rewritten)

Final model map: **asi1-ultra** → planner, plan-reviewer, game-implementer;
**asi1** → game-designer, code-reviewer, game-reviewer.

User was asked "Want me to commit the restructure?" and answered "clear" — commit decision
still open.

## Next steps
1. Ask user to confirm (or just proceed, they leaned yes earlier in session): stage + commit
   the whole `.opencode/` restructure as one chore commit, e.g.
   `chore(opencode): restructure agent pipeline for game development (wonderland/downfall)`.
   Do NOT include the user's wonderland work-in-progress files (below).
2. No other pending tasks from this session.

## Files
- `.opencode/agents/planner.md` — rewritten: dual-stack grounding (wonderland GDScript
  house rules, downfall npm/Next.js-16 warning), headless-test baselines, classifications
  `gameplay`/`visual-substantial`/`visual-trivial`/`edge case`, plan-location convention
  (wonderland → `games/wonderland/.opencode/plans/`, downfall → root `.opencode/plans/`).
- `.opencode/agents/plan-reviewer.md` — rewritten: game edge-case list (respawn state,
  determinism, delta-scaling, tunneling, input buffering, pause/focus, perf, web export).
- `.opencode/agents/code-reviewer.md` — gameplay/logic reviewer: determinism house rule,
  GDScript/TS conventions, test discipline, per-frame perf. Diff base `origin/main`.
- `.opencode/agents/game-designer.md` — visual/gamefeel designer (was ui-designer): grounded
  in `palette.gd`/`palette.ts`, README art direction, docs contracts.
- `.opencode/agents/game-implementer.md` — (was ui-implementer): edits only `games/**`,
  verify per stack (gdformat + headless suites / npm lint + typecheck), commits itself,
  never stages `visuals/` PNGs or `games/*/review/`.
- `.opencode/agents/game-reviewer.md` — (was ui-reviewer): visual/gamefeel fit, design
  fidelity vs `.opencode/design/`, palette discipline. Diff base `origin/main`.
- `.opencode/commands/task-loop.md` — rewritten around the two games: origin/main base,
  game-scoped branches, per-stack verification commands, npm-not-pnpm, renamed agent
  references, Stage 3 routing (code-reviewer=logic, game-reviewer=visual).
- Deleted: `.opencode/agents/check-deployment.md`, `.opencode/commands/check-deployment.md`
  + 6 broken symlinks, `.opencode/notes/check-deployment.md` (all Agentverse staging/k8s;
  recoverable from git history).

## Key decisions
- Model split: ultra for planning + code-writing (planner, plan-reviewer,
  game-implementer); asi1 for design + review — token savings vs quality tradeoff,
  explicitly chosen by user (they even upgraded game-implementer back to ultra).
- check-deployment deleted (no staging/k8s for games) — user approved.
- Agents renamed ui-* → game-* — user approved; all references updated in task-loop.md.
- wonderland house rules encoded: polled input, `_physics_process`, no per-frame
  randomness, code-drawn `_draw()` visuals, `SceneTree` headless suites at
  `--fixed-fps 60`, `gdformat`, `visuals/` PNGs user-gated, `review/` never staged.
- downfall corrections: **npm not pnpm** (package-lock.json), scripts
  build/lint/typecheck, zustand store `src/lib/store.ts`, palette `src/lib/palette.ts`,
  R3F per-frame discipline, honor `games/downfall/AGENTS.md` Next.js-16 warning.
- Diff base is `origin/main` (NO origin/master in this repo) — old agents were wrong.

## Gotchas & blockers
- **User's pre-existing uncommitted wonderland work — never stage/commit it:**
  `games/wonderland/scenes/levels/level_01.tscn`, `scripts/audio.gd`, `scripts/level.gd`,
  `tests/test_level_flow.gd` (modified); untracked `scenes/props/`,
  `scripts/checkpoint_lantern.gd` (+.uid), `tests/test_checkpoints.gd` (+.uid).
  These belong to wonderland round-3 work, NOT to this restructure.
- `.opencode/handoff.md` is NOT gitignored (`git check-ignore` exit 1) — consider adding
  it to `.gitignore`; do not commit this file.
- This handoff overwrote the 2026-12-26 WebGL-redesign handoff; that task's state lives in
  `.opencode/plans/downfall-webgl-redesign/` and `.opencode/design/` if ever needed.
- Config hot-reloads (no restart needed); new agent names live immediately.
- Historical artifacts intentionally untouched: old plans, `.opencode/design/*`,
  wonderland `games/wonderland/.opencode/plans/*`.
