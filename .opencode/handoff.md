# Handoff: WebGL app redesign — task loop interrupted at plan gate

Created: 2026-12-26 · Branch: feature/downfall-motion-world-richness

## Goal
User invoked the full task loop (plan → design → implement → review → fix → re-review,
one commit per task) for: "re-design our app using webgl". Triage decided: **plan
required** (multi-step, design decisions, broad UI scope). Done = approved plan,
implemented tasks with per-task commits, reviewer APPROVED rounds, final report.

## Current status
Setup + scoping done, then the plan gate was interrupted before planning started:
- `git fetch origin` ran (remote base is **origin/main** — there is NO origin/master).
- Branch: `feature/downfall-motion-world-richness` (not protected, kept).
- Pre-existing uncommitted change, DO NOT stage/commit: `games/downfall/src/lib/chunks.ts`.
- Clarifying question (which app / depth / branch) was asked via the question tool and
  **dismissed by the user**; user then said "clear" → this handoff.
- No plan file created yet. No commits made for this task.

## Next steps
1. Re-ask the clarifying question (see Key decisions), e.g. via question tool:
   - Target: `web/` (Hidden Champions site, no WebGL yet) vs `games/downfall`
     (already WebGL/react-three-fiber).
   - Depth: signature WebGL layer vs full 3D redesign vs subtle accents.
   - Branch: stay on `feature/downfall-motion-world-richness` vs new
     `feature/web-webgl-redesign` (recommended if target is `web/`).
2. Derive kebab-case slug, launch **planner** subagent → `.opencode/plans/<slug>/plan.md`.
3. **plan-reviewer** subagent pass (plan will likely have >2 tasks).
4. Plan gate: show tasks + commit messages + done-checks + edge cases, ask
   approve/request-changes. No implementation before approval.
5. Then Stages 2–6 of the loop as given in the original task text.

## Files
- `web/` — Next.js 16.4 app "Hidden Champions" (billionaires directory:
  app/{people,holdings,organizations,relationships,assets,avatars}, HeroUI,
  Tailwind 4, NO WebGL). Candidate target for the redesign.
- `web/app/page.tsx` — hero ("Curated roster"), spotlight champions, directory
  section. Server component, async `getChampions()`.
- `games/downfall/` — Next.js wingsuit game, ALREADY WebGL via three +
  @react-three/fiber ^9.8.2 + @react-three/drei ^10.7.9 + @react-three/rapier ^2.2.0
  (see games/downfall/package.json).
- `.opencode/plans/` — existing plans (downfall-*), naming convention to follow.
- `.opencode/design/` — ui-designer artifacts live here (see downfall-worlds/).

## Key decisions
- Plan track (not small-task) — task is multi-step with design decisions; user was
  told and given the chance to override.
- Remote diff base is `origin/main` (origin/master does not exist); loop text's
  `origin/master` should read `origin/main` for this repo.
- Both `web/` and `games/downfall` ship Next.js AGENTS.md warnings: read
  `node_modules/next/dist/docs/` before writing code — this Next.js (16.4.0) may
  differ from training data.
- Not yet decided (user must answer): target app, WebGL depth, branch choice.

## Gotchas & blockers
- Question tool dialog was dismissed once — the three decisions above are still
  open; do not guess, they are genuine product decisions.
- User's uncommitted `games/downfall/src/lib/chunks.ts` must never be committed
  by this task.
- `.opencode/handoff.md` is NOT gitignored (git check-ignore exit 1) — suggest
  adding `.opencode/handoff.md` to .gitignore; do not commit this file.
- web/ has no three/react-three-fiber deps yet — adding them is a real dependency
  decision the planner must cover (React 19 + Next 16 compatibility).
