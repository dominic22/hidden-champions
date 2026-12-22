# check-deployment session memory (shared)

Persistent notes for the OpenCode `check-deployment` agent.
The agent reads this at session start and updates it when it learns something durable and true for **every** user of this repo.
Do not put transient “cluster is red right now” here without a date — re-check live instead.

**Never store information specific to one PR** (PR numbers, commit SHAs, branch names, one-off failure traces, “this PR broke X”).
Store **only reusable** facts that apply to **any** PR in this project: commands, namespaces, prefs, skills, procedures, and practical steps.

## Local companion file (untracked)

Dated **Gotchas / lessons** and **Last verified** live in `.opencode/notes/check-deployment.local.md` — a git-ignored file **local to each git user** (see `.gitignore`: `.opencode/notes/*.local.md`).
Those sections churn on every session, so each user accumulates their own copy instead of merging it through git.
If that file is missing, create it from the template in `.opencode/agents/check-deployment.md` (“Persistent memory”).

## Preferences

- Fix only issues caused by the PR under investigation; note unrelated staging issues at the end.
- Never write to the user’s currently checked-out branch; use a new worktree from latest `master`.
- Test only in Docker (no host package installs / app runs).
- Attribution: commits → `agentverse-cursor-agent[bot]` via `gh-ai amend` + `gh-ai push` (never `git push`). PR → user’s main account via `gh pr create`. Never merge; never delete remote branches.
- Capture durable learnings **along the way** into the memory files (stable facts here, dated gotchas / Last verified in the local companion file); wrap-up is only a final pass + local worktree cleanup (`git worktree remove`), not remote branch delete.
- Prefer GitHub PR comments as the source of truth when the user replies there.

## Cluster

- Target namespaces: `hosting-staging`, `mailbox-staging`
- Staging app: `https://staging.agentverse.ai` (Cloudflare Turnstile challenge: click the checkbox in the challenges.cloudflare.com iframe; `curl` gets 403). Chat app: `chat-staging.agentverse.ai` (CORS-blocked from the main app's pages).
- Useful selectors: fayer STS pods `-l app.kubernetes.io/name=hosting-fayer`; deployment envs read via `kubectl get deploy X -o jsonpath`.
- Deploy mechanism: deploy-staging.yml builds image → `repository_dispatch` to `fetchai/infra-sandbox-london-b-deployment` → ArgoCD updates the cluster. STS/deploy image tags lag the GHA "success" by a few minutes; `kubectl rollout status sts/hosting-fayer -n hosting-staging` to wait.
- Known pre-existing (out of scope unless PR-related): `exchequer-agent` CrashLoopBackOff (bad entrypoint in image); `scylla-manager` 1/2 ready; occasional Scylla CAS `WriteTimeout` flakes in fayer logs.

## Common operations

- Watch staging deploy: `gh-ai run list` / `gh-ai run watch` / `gh-ai run view <id> --log-failed`  
  Workflow: `.github/workflows/deploy-staging.yml` in `fetchai/agentverse-core`
- Pod health: `kubectl get/describe/logs … -n hosting-staging|mailbox-staging`
- Fix PR: worktree → branch → Docker test → `git commit` → `gh-ai amend` → `gh-ai push` → `gh pr create` (human PR, bot commits) → watch CI + comments → wrap-up: memory pass + `git worktree remove` for worktrees this agent created

## How to run UI

- Primary app: `cd ui/agentverse-app && pnpm install && pnpm dev` _(confirm if outdated)_
- Other UI apps: _(fill as needed)_

## Skills / procedures / practical steps

- **E2E verified actions (hosted agent)**: create via `POST /v2/hosting` (cookie/bearer from page `/api/session` in browser `evaluate`), enable VA via `PUT /v2/hosting/{addr}/settings` `{"verified_actions": true}`, code upload `PUT .../code` **requires agent stopped** (`stop` → wait `running:false` → upload → `start`), start/stop via `POST .../start|/stop`. Hub name record needs an identity challenge (422 otherwise) — let the user create the agent in the UI if a hub listing is needed; the **Testing tab works without it**.
- Manual test: agent details page → `/testing` → `#chat-direct-test` ("Manual Test") → textarea `placeholder="Ask anything"` (React: use native value setter + `input` event, then Enter keydown). Action kinds readable from DOM: `data-testid="action-type-icon-{web|llm|...}"`; llm row expand → Model/Tokens/Reference.
- Page `evaluate`: browser tool awaits IIFE `((async () => ...)())`, NOT `async () => ...`; page's a11y tree is often empty (SPA) — use `evaluate` DOM queries + screenshots, not snapshots.
