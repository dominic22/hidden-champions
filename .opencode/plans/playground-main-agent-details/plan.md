# Playground as the main agent details (owners), public profile for everyone else

## Task

Remove the internal-user flag from the agent details so the **Playground**
becomes the main agent details experience for **every agent owner** (not just
internal employees). Non-owners always land on the public flat profile page
and cannot navigate into the playground, insights, or other owner views.

## User decisions (plan gates)

1. **Public profile links stay as before** — marketplace rows, marketing
   curated-agent cards, growth similar-agents links, "view profile"
   actions, and share/OG links keep pointing at
   `/agents/details/<address>/profile` (unchanged code).
2. **Ownership divides the experience** — owners always come to the agent
   playground (default tab: chat); non-owners always come to the public
   profile, from which they cannot navigate to the playground, the insights,
   or anything else owner-only. The internal-employee special access to
   other people's playground is removed.
3. **Default = playground chat for all default entries** — builder launch,
   My Agents rows, pending-transfer rows, and the launch success page.

## Context (verified in the code)

- The "internal flag" is `isInternalUser(user)` in
  `ui/agentverse-app/src/core/feature-flags.ts` (lines 11–14). It is
  frontend-only. Agent-details usages:
  1. `src/app/agents/details/[details]/const.tsx` — `resolveDetailPageRedirect`
     (lines 77–122): internal non-owners may stay on public playground pages
     and are exempt from the non-hosted code-page rule.
  2. `src/app/agents/details/[details]/client-content.tsx` (line 309) —
     passes `isInternalViewer: isInternalUser(user)` into the resolver.
  3. `src/components/layouts/app-sidebar.tsx` (line 640) — new-view nav
     section shows on new-view routes or for internal viewers.
  4. `src/app/agents/launch/launch-hosted-agents.ts` (lines 35–38) —
     internal users land on the playground chat, everyone else on the old
     profile.
- `isInternalUser` also gates the unreleased
  `src/app/(marketing-pages)/connect-a2a/layout.tsx` marketing page — that
  use stays, so the function and
  `src/core/__tests__/feature-flags.test.ts` stay.
- Today's **non-internal** behavior is already the target behavior for
  everyone: a non-owner on any page other than `profile` is redirected to
  `profile` (`!isInternalViewer` makes the first redirect branch fire). The
  change is therefore *removing the internal special-casing*, not building a
  new gate.
- `navigateToProfile` (client-content.tsx lines 185–189) replaces the URL
  with `${DETAILS_BASE_URL}/${address}/profile` (`defaultPage = "profile"`).
- Route builders in `src/constants/routes.tsx`:
  `AGENT_PLAYGROUND_CHAT_URL` (line 71), `AGENT_PLAYGROUND_PROFILE_URL`
  (line 77). Bare `/playground` already redirects to `/playground/chat`.
- Ownership check: `isAgentOwnedByUser` = `agent.isOwner || agent.owner ===
  userId` (helper.ts lines 19–23). A **pending incoming transfer** means the
  recipient is not the owner yet (`agent_transfer_pending` table keeps the
  source as owner until acceptance); an **outgoing** transfer means the user
  still owns the agent (`pending-transfer-agent-row.tsx` receives
  `direction: "incoming" | "outgoing"`).
- **Ownership resolves at first paint, no revalidation wait**: server-side
  `queryAgentDetails` runs its ownership probes authenticated —
  `getAccessToken()` (core/api/utilts.ts) resolves the access token from
  the iron session when `window` is undefined, so `hostingLookupAgent` /
  `lookupPrivateHubAgent` succeed for the signed-in owner during SSR and
  `agent.isOwner` is correct in `initialAgent`. `UserInfoProvider` seeds
  the store's `user` before the details page effects run, so the
  `agent.owner === user.id` term also holds at first effect pass.
- `OWNER_ONLY_AGENT_DETAIL_PAGES` (const.tsx) is referenced only by
  `const.test.ts`; it documents owner-only pages and stays.
- Old sidebar nav (`agentDetailsNavItems`) already shows only "Profile" for
  non-owners and gates the rest on `isDetailsOwner`.
- No analytics events gate on the internal flag; no app-sidebar tests
  exist; `PlaygroundShell` already handles owner-gating internally (agent
  switcher, context menu); `isNewAgentViewPath` matches all playground
  routes.

## Tasks (one commit each, in dependency order)

### Task 1 — Gate the playground on ownership, not internal status
Classification: **backend-style edge case** (UI-trivial — pure redirect
logic + tests)

Must land first: it defines who may be on playground routes; every later
task's links depend on it.

Files:
- `src/app/agents/details/[details]/const.tsx`
  - Remove the `isInternalViewer` option from `resolveDetailPageRedirect`.
  - First redirect branch becomes: `!isLoading && !isOwner &&
    currentPage !== "profile"` → `{ target: "profile",
    highlightMarketplaceNav: true }` — extends today's non-internal behavior
    to internal users. The `currentPage !== "profile"` guard is an
    intentional small deviation: today non-internal non-owners on `profile`
    get a redundant same-URL `router.replace` plus a `currentNavbarLink`
    write; the guard skips that no-op (the navbar-link change is currently
    invisible anyway — `Navbar` is never rendered and the sidebar forces
    `isActive = false` on main links when on a details page). The
    `isOwnerOnlyPage` local (lines 90–92) becomes dead — delete it.
    The `playground-traces`/`playground-code` → `playground-chat`
    intermediate target is removed (a non-owner bounced to `playground-chat`
    would immediately bounce again; send them straight to `profile`).
  - Non-hosted code-page rule (lines 107–119): drop `!options.isInternalViewer`
    — any viewer on `editor`/`playground-code` of a non-hosted agent goes back
    to the view default (`editor` → `profile`, `playground-code` →
    `playground-chat`). Only owners reach this branch now.
  - Update doc comments (lines 60–76) to the ownership rule.
- `src/app/agents/details/[details]/client-content.tsx`
  - Drop `isInternalViewer: isInternalUser(user)` (line 309), the
    `isInternalUser` import (line 55), and `user` from the redirect effect's
    dependency array (~line 325).
- `src/app/agents/details/[details]/const.test.ts`
  - Remove `isInternalViewer` from `baseOptions` (line 8).
  - Non-owner cases: redirect to `profile` from every non-`profile` page —
    including `playground-chat`, `playground-profile`, `playground-traces`,
    `playground-code` (the `.each` over `OWNER_ONLY_AGENT_DETAIL_PAGES` plus
    explicit public-playground cases) — plus "keeps the non-owner in place
    on `profile`" (the new no-op guard).
  - Delete the internal-specific tests (lines 45–74 internal variants,
    lines 101–110 "lets internal users open code pages of non-hosted
    agents") — the exemption they assert is exactly what this task removes.
  - Keep: not-found → profile, loading → stay, owner stays everywhere,
    non-hosted code-page redirects.

Verify: `pnpm exec jest src/app/agents/details/\[details\]/const.test.ts` +
`pnpm lint` in `ui/agentverse-app`.
Commit: `feat(ui): gate playground details on ownership`

### Task 2 — Sidebar new-view section for every agent owner
Classification: **UI-trivial**

Files:
- `src/components/layouts/app-sidebar.tsx`
  - Line 640: `(isNewAgentViewRoute || isInternalViewer)` → `isDetailsOwner`.
    Owners see the Playground/Testing/Insights section on **all** detail
    routes (the path from the old profile into the playground);
    non-owners — who can only be on the public profile — never see it.
    `isNewAgentViewRoute` stays (line 643 still uses it).
  - Inside `newAgentViewNavSection` (lines 404–437): the
    `...(isDetailsOwner ? [Testing, Insights] : [])` spread becomes
    always-true once the section is owner-gated — inline Testing/Insights
    unconditionally and drop the dead conditional.
  - Remove the `isInternalViewer` const (line 271) and the `isInternalUser`
    import (line 56).
  - Update the comment (lines 399–403).
  - Known minor behavior: the section appears once `currentAgent` loads
    (`isDetailsOwner` is false while loading) — same as the existing
    owner-gated old-nav items.

Verify: `pnpm lint` (no app-sidebar tests exist).
Commit: `feat(ui): show playground nav to all agent owners`

### Task 3 — Launch lands everyone on the playground chat
Classification: **UI-trivial**

Files:
- `src/app/agents/launch/launch-hosted-agents.ts`
  - `agentLaunchLandingUrl` always returns `AGENT_PLAYGROUND_CHAT_URL`;
    delete the `isInternalUser` call and now-unused imports
    (`isInternalUser`, `AGENT_PROFILE_URL`, `getUser` from `@/store` if
    nothing else in the file uses them).
  - Update the doc comments (lines 29–34 and 40–45). The launcher owns the
    created agent, so the landing is valid for everyone.
- `src/app/agents/launch/launch-hosted-agents.test.ts`
  - All `AGENT_PROFILE_URL` assertions (lines 102–110, 129, 149, 165, 175)
    flip to `AGENT_PLAYGROUND_CHAT_URL`; update the file-header comment
    (lines 2–9); delete the now-meaningless "treats a signed-out viewer as
    external" case; remove now-unused `getUser`/`mockUser`/`auth.user` mocks.
- `src/app/agents/launch/prompt/page.tsx` (lines 234–236): update the
  comment that explains the landing behavior ("Internal users land in the
  playground chat … everyone else lands on the agent's profile page") — the
  builder comment at lines 226–229 stays valid as written.

Verify: `pnpm exec jest src/app/agents/launch/launch-hosted-agents.test.ts` +
`pnpm lint`.
Commit: `feat(ui): land launched agents on playground chat`

### Task 4 — Owned-agent default entries open the playground chat
Classification: **edge case** (UI-trivial)

Files:
- `src/components/agents/hosting-agent-row.tsx` (line 129): My Agents rows →
  `AGENT_PLAYGROUND_CHAT_URL` (the user owns these agents).
- `src/components/agents/pending-transfer-agent-row.tsx` (line 80):
  direction-based — `outgoing` transfers (user still owns the agent) →
  `AGENT_PLAYGROUND_CHAT_URL`; `incoming` transfers (recipient is not the
  owner yet — a chat landing would bounce straight back) → keep
  `AGENT_PROFILE_URL`.
- `src/app/agents/launch/success/page.tsx` (lines 76, 126): the
  `choose/keywords` and `script` launch flows →
  `AGENT_PLAYGROUND_CHAT_URL` (the user just created/owns the agent).

Unchanged by user decision (public profile links): marketplace rows
(`src/components/explorer/infinite-almanac-list.tsx`,
`src/components/explorer/almanac-table.tsx`), marketing curated-agent cards
(`src/components/marketing-components/agents-discovery.tsx`), growth
similar-agents links (`growth-page.tsx`, incl. `returnUrl`), "view profile"
actions (`search-visibility-dashboard.tsx`, `growth/constants.tsx`), share
links / OG (`src/utils/agent-profile-share.ts`).

Verify: `pnpm lint` + affected tests.
Commit: `feat(ui): open owned agents on playground chat`

### Task 5 — Server-side ownership guard for the new detail views
Classification: **edge case** (UI-trivial — no new design language; adds a
server redirect before render)

User request: make the playground detail pages evaluate ownership on the
server and redirect non-owners. Four iterations:

1. **First version** — guard in `playground/profile/page.tsx`. User report:
   the sub navigation (tab bar) still flashed — it lives in
   `playground/layout.tsx`, which wraps the page, so a page-level guard
   runs too late.
2. **Second version** — guard hoisted into `playground/layout.tsx`
   (async server layout, before the tab bar renders). User report: the tab
   bar was gone, but the **base agent row still flashed** — because
   `client-content.tsx` (the shared details shell, a client component)
   renders `PlaygroundShell` — which contains the agent identity
   `BaseAgentRow` — for playground pathnames during server rendering, and
   Next.js streams that outer shell to the browser before the nested
   layout's async guard resolves and redirects.
3. **Third version** — guard hoisted into the details layout
   (`[details]/layout.tsx`). User report: **the profile stays black once
   redirected**. Root cause (verified with curl + Playwright): this app
   flushes the 200 response before the async details layout resolves, so
   the `redirect()` is serialized into the RSC stream as
   `NEXT_REDIRECT;replace;…;307`; the client router navigates to the
   profile but then re-requests `GET /profile?_rsc=<hash>` hundreds of
   times — each response is a valid payload, none ever committed — and
   renders nothing (black page).
4. **Final design** — the guard lives in the **root layout**
   (`src/app/layout.tsx`): the only server component whose `redirect()`
   throws before the first byte is streamed, producing a real 307 the
   browser follows cleanly (verified live: signed-out deep link → 307 →
   profile renders, no loop). The guard logic itself lives in
   `owner-only-guard.ts` under the details route, called from the root
   layout with the (possibly token-refreshed) session user id.

Mechanics (verified):
- `getIronSessionClient()` (src/app/actions/auth.ts) exposes the session
  user server-side; the root layout already resolves it before the guard.
- Server-side `queryAgentDetails` resolves ownership correctly:
  `getAccessToken()` reads the access token from the iron session during
  SSR, so the authenticated hosting/hub probes succeed for the owner.
- Layouts do not receive the pathname; the proxy (src/proxy.ts) sets the
  `x-current-path` request header on every request (the root layout
  already reads it), so the guard matches the path against
  `${DETAILS_BASE_URL}/${address}/<segment>` prefixes.
- Prefetch and server-action requests are excluded by the proxy matcher,
  so `x-current-path` is absent there and the guard skips — correct: the
  client-side redirect (Task 1) covers those navigations.

Files:
- `src/app/agents/details/[details]/owner-only-guard.ts` (new)
  - `guardOwnerOnlyDetailView(pathname, userId)`: parse the details
    address and the new-view segment from the pathname; resolve the agent
    with `cachedQueryAgentDetails`; `redirect(AGENT_PROFILE_URL(address))`
    via `isAgentOwnedByUser` for non-owners (signed-out included).
    Unknown agents fall through — the details layout renders the
    not-found page on every route.
- `src/app/layout.tsx`
  - Calls `guardOwnerOnlyDetailView(pathname, session.user?.id)` after the
    token refresh block, before any markup returns.
- `src/app/agents/details/[details]/layout.tsx`
  - Reverted to the pre-guard shape (agent lookup + not-found +
    ClientContent), now via `cachedQueryAgentDetails` so the root-layout
    guard and this lookup share one per-request execution (React
    `cache()`; pattern reintroduced from commit `09ad785a5`).
- `src/app/agents/details/[details]/const.tsx`
  - Single source of truth for the path helpers: exported
    `NEW_DETAIL_VIEW_SEGMENTS`, `parseAgentDetailsAddress` (from
    app-sidebar), and `getNewDetailViewSegment` (derived; also the
    round-3 dedup nit: client-content's `newDetailView` and the sidebar's
    route check now derive from the same list).
- `src/components/layouts/app-sidebar.tsx`
  - Drops its local `parseAgentDetailsAddress` /
    `isNewAgentViewPath` copies in favor of the shared exports.
- `src/app/agents/details/[details]/owner-only-guard.test.tsx` (new)
  - The ownership matrix from the old layout tests, moved to the guard:
    owner and owner-id-match pass; non-owner (each segment) and
    signed-out viewer redirect to the flat profile; flat pages and
    non-details paths do not even resolve the agent; unknown agents are
    not redirected (not-found handling elsewhere).
- `src/app/agents/details/[details]/layout.test.tsx`
  - Slimmed to the layout's own behavior: shell renders when the agent is
  found; not-found page otherwise.

Behavior notes:
- The client-side redirect (Task 1) stays: it covers the flat owner-only
  pages and client-side navigations, and remains the fallback if the
  server guard is ever bypassed.
- A non-owner hitting bare `/playground` goes straight to the public
  profile (previously bounced through the chat tab).
- Signed-out visitors deep-linking new-view paths also redirect to the
  public profile instead of an auth wall.
- Round-3 nits resolved with the same change: the no-op `.catch`
  passthrough disappeared with the removed redirect tests, and the
  duplicated segment lists are now one export.

Verify: `pnpm exec jest "src/app/agents/details"
"src/components/agent-details" "src/app/agents/launch"` + `pnpm lint` +
`pnpm exec prettier --check` on touched files + live Playwright repro
(signed-out deep link → 307 → profile renders, no `_rsc` loop).
Commit: `fix(ui): redirect non-owners before the app shell streams`

### Task 6 — Owner landing on the flat profile + old nav entries removed
Classification: **edge case** (UI-trivial — mirrors the Task 5 guard and
removes sidebar entries)

User request (two parts):
1. An **owner** opening the flat profile
   (`/agents/details/<address>/profile`) is redirected to
   `/playground/profile` — the mirror of the Task 5 guard: the playground
   is the owner's main agent details experience, so the flat profile is
   the non-owner surface.
2. The old flat detail navigation entries (Build, Testing, Events,
   Discovery, Growth, Geolocation, Verifications) are removed from the
   sidebar; only **Profile** remains displayed. (The flat pages stay
   reachable by URL; only the entries are hidden.)

Design:
- **Server**: the Task 5 guard is renamed to `detail-redirect-guard.ts`
  exporting `enforceDetailPageRedirects(pathname, userId)` and now
  enforces both directions from the root layout (same pre-stream 307
  mechanics — see Task 5's black-page findings):
  - new view segment + non-owner → redirect to the flat profile
  - flat profile path + owner → redirect to `AGENT_PLAYGROUND_PROFILE_URL`
  Unknown agents still fall through to the details layout's not-found
  page. Ownership resolution is shared with the details layout via
  `cachedQueryAgentDetails`, so the flat profile route performs no extra
  upstream lookups.
- **Client**: `resolveDetailPageRedirect` gains the mirror rule —
  `isOwner && currentPage === "profile"` → target
  `"playground-profile"`. Needed because prefetch requests (sidebar
  `Link`) skip the proxy/guard, so a client navigation can render the
  flat profile without a server round-trip; the client rule then sends
  the owner to the playground profile. No loop: the playground profile
  sets `currentPage` to `"playground-profile"`, which stops the rule.
- **Sidebar** (`app-sidebar.tsx`): the old-entries section renders a
  single Profile link (same href — the guard routes owners); the
  per-entry visibility switch and the onboarding/discovery nav-highlight
  machinery whose only consumer was that section are removed (dead
  code). The shared hook `useAgentOnboardingHighlight` stays — other
  components use it. Non-owner view of the flat profile still shows just
  "Profile".

Behavior notes:
- Marketplace, share, and SEO links keep pointing at the flat profile
  (user decision): non-owners and crawlers are unaffected (200);
  owners bounce to the playground profile — exactly the requested
  behavior.
- The OG route (`/profile/og`) and prefetch requests never run the guard
  (proxy matcher excludes them) — no `x-current-path`, guard skips.
- Redirect cycle safety: owner on profile → playground/profile (owner →
  no further redirect); non-owner on new views → profile (non-owner on
  profile → stays).

Files:
- `src/app/agents/details/[details]/detail-redirect-guard.ts` (renamed
  from `owner-only-guard.ts`): both redirect directions.
- `src/app/layout.tsx`: import/call renamed guard.
- `src/app/agents/details/[details]/const.tsx`:
  `DetailPageRedirectTarget` adds `"playground-profile"`; the owner
  profile rule in `resolveDetailPageRedirect`.
- `src/app/agents/details/[details]/client-content.tsx`:
  `navigateToPlaygroundProfile` + effect branch for the new target.
- `src/components/layouts/app-sidebar.tsx`: Profile-only old-entries
  section; dead highlight machinery removed.
- Tests: `detail-redirect-guard.test.tsx` (renamed; owner-on-profile →
  playground profile; non-owner/signed-out on profile stay, lookup now
  runs), `const.test.ts` (owner flat-profile → playground-profile;
  owner stays on playground-profile).

Verify: targeted jest + `pnpm lint` + prettier + live signed-out curls
(`/profile` → 200; `/playground/profile` → 307 → `/profile`; owner
branch covered by unit tests — no owner session available for live
checks).
Commit: `feat(ui): route owners from profile to playground`

**Completion note**: the original branch (`remove-internal-flag-for-
updates`) was squash-merged into master as #6702 (`308f86850`), including
Tasks 1–5. Task 6 was implemented on the follow-up branch
`redirect-owner-to-playground` and committed by the user as `8200478a0`
("remove obsolete navigations, redirect owner from profile to
playground"); the review round's dead-code fixes followed as `d27ed1551`
("refactor(ui): remove dead code from retired detail navigation"):
SidebarNavLink's disabled/highlighted props, navHighlightIdForPage, and
AGENT_DETAILS_BASE_FIELDS' icon fields. All verification green: 45
suites / 380 tests, eslint+tsc, prettier, live signed-out curl checks.

## Edge cases handled

- **Task ordering**: Task 1 defines the access rule all later links rely on.
- **Ownership-confirmation timing**: the server-side fallback always reports
  `isOwner: false` (unauthenticated probes), so ownership at first paint
  comes from the marketplace `owner` field via `isAgentOwnedByUser`. Verified
  live: the staging search API returns `owner`, and the session user is
  seeded into the store before the details page effects run. A
  "wait-for-revalidation" guard was considered and **rejected**: it would
  delay every genuine non-owner's bounce (showing them the playground
  briefly) to protect an edge (a search record missing `owner`) that every
  existing owner-gated page already accepts today.
- **Non-owner deep links** to any playground page (chat, profile, traces,
  code), testing-v2, insights, editor, events → redirected to the public
  profile in one hop (no playground-chat intermediate).
- **Internal users lose non-owner playground access** — intended; the flag
  and its special-casing are the thing being removed.
- **Pending incoming transfers**: recipient is not the owner → row keeps
  the public profile link (a chat landing would bounce).
- **Non-hosted agents on code pages**: everyone (owners included) bounces
  from `editor`/`playground-code` to the view default — the internal-only
  preview exemption is removed.
- **Legacy flat public pages** (`discovery`, `growth`, `location`,
  `verifications`) remain owner-landing pages; non-owners deep-linking them
  redirect to `profile` — identical to today's non-internal behavior.
- **Agent not found** → `profile` redirect unchanged (only page that renders
  without owner APIs).
- **Bare `/playground`** already redirects to `/playground/chat`; owners
  keep it, non-owners bounce to profile from there.
- **Mobile**: the small-screen `playground-code` → `playground-chat` fallback
  in `client-content.tsx` (owner context) is untouched.
- **"Chat with Agent" buttons** (old profile/growth pages, My Agents context
  menu) link to the external ASI1 app — out of scope.
- **`connect-a2a` marketing gate** keeps `isInternalUser`; the function and
  `feature-flags.test.ts` remain.
- **Analytics**: no Mixpanel events are keyed on the internal flag;
  `CREATE_HOSTED_AGENT_SUCCESS` fires regardless of landing page.
- **SEO/OG**: the flat profile page remains the SSR/OG surface; share links
  keep unfurls.

## Open questions

None — all resolved at the plan gates.
