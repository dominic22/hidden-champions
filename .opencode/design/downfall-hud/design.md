# Downfall — HUD overlay (dev slice) · rev 2 — FINAL

**Slug:** `downfall-hud`
**Status:** **rev 2 — final, user-directed: no visible controls during gameplay; controls live only in the Esc menu.**
**Proposed target:** `games/downfall/src/components/game/hud.tsx` (new file) plus five small edits (§10). Mounted as a DOM sibling of `<Scene />` inside the existing `relative h-dvh w-full overflow-hidden bg-night-sky` container in `game-mount.tsx`.
**Visual source of truth:** `mockup.html` in this directory — same tokens, same utility classes.
**Visual language:** in gameplay, bare floating text over the world — inherited text-shadow, no boxes, no borders, no buttons, **zero commands**. Exactly one chrome surface exists in the entire game: the Esc pause menu (scrim + panel), the only place controls are ever visible.

---

## 0. Decision log — rev-2 gate (user-locked)

| # | Decision | Source |
|---|---|---|
| 1 | **Zero commands visible during gameplay** — gliding *and* grounded. The rev-1 transient hint subsystem is deleted outright, not redesigned. | User: *"no commands should be visible during flight mode only in the menu"* |
| 2 | **Controls live in exactly one place: a new Esc pause menu** — the smallest surface that satisfies the rule: controls list + Resume. No settings, no map, no other sections. | User: *"no controls visible only on menu"* |
| 3 | **No key is special in controls copy.** The amber `F` accent is gone; one uniform keycap treatment for every key. | User: *"no controls!"* |
| 4 | The floating-text **cluster stays** — instruments only (world name, glider state, altitude · speed). Instruments are not commands. | Rev-1 direction, unchanged |
| 5 | The **amber low-altitude tint stays** (altitude < 50 m while gliding) — an instrument state, not a command. | Rev-1 direction, unchanged |
| 6 | **The menu pauses the game:** the glider holds position, character input is disabled; sky/light/camera keep rendering. | Recommended shape, accepted |
| 7 | **The cluster hides while the menu is open** (§6). | Design call, justified below |
| 8 | **The menu does not auto-open at load.** The game keeps its shipped entry behavior: spawn at 300 m, canopy open, gliding immediately. | Accepted trade-off (§13) |

Consequences: the amber `glow` token now appears in exactly one place — the altitude instrument below 50 m. It never appears in any controls copy, per decision 3.

## 1. Goal and user flow

The player wants two things from this HUD: **read the glide** (altitude to pick a landing spot, canopy state) and **consult the controls without breaking the vibe**. The flow:

1. **Load.** The scene streams in behind the existing dynamic-import placeholder (`Loading world…`). The player spawns at 300 m, canopy open, gliding immediately — the shipped behavior, untouched. The cluster reads `TEST WORLD / GLIDER OPEN / 300 m · 0 m/s`. No hints, no commands, nothing to click.
2. **Glide.** The cluster ticks (tabular digits, no reflow). Below 50 m the altitude turns amber — brace for landing. Steering is learned by doing, as in BotW: the movement keys the player already knows are the steering keys.
3. **Land.** The chip announces `GLIDER CLOSED`; the numbers become terrain height and walking speed.
4. **Esc, any time, either phase.** The world freezes, the cluster hides, and the menu floats over a scrim: `PAUSED`, the full controls list — the only place commands exist — and `RESUME`.
5. **Close.** Escape, the Resume button, or a click on the scrim. Back to exactly where you were, same frame.
6. **Re-glide.** Jump, press `F` (learned from the menu or the README) — `GLIDER OPEN` again.

## 2. Layout zones

**Gameplay (both phases).** One cluster, top-left (`left-4 top-4`, `sm:left-6 sm:top-6`), three tight lines. Top-left is chosen because the bright fog band rides the mid/lower frame — the upper sky behind the top-left corner is the darker, kindest backdrop the scene offers. Nothing else exists on screen: no bottom hint, no center element, no right side, no edges.

**Menu.** A full-screen overlay: `night-sky/60` scrim, one centered panel (`max-w-sm`), nothing else. The panel is vertically centered so it reads as "the game is set aside," not as a HUD element.

**Breakpoints.** This is a desktop-first, keyboard-only game. The cluster's mobile position is `left-4 top-4` (16 px); `sm:` lifts it to 24 px alongside the desktop game. The menu is fluid: `px-4` gutter on small screens, `max-w-sm` cap. No tablet-specific layout.

## 3. Components and markup blueprint

Plain markup, no component library — matching every existing component in `games/downfall/src/components/game/`. The whole overlay is one file, one always-mounted root, two conditionally rendered subtrees. Elements used: `div`, `p`, `span`, `h2`, `ul`, `li`, `kbd`, `button`. The menu's Resume is the game's **first and only interactive DOM element**.

Blueprint (the design, not committed code):

```tsx
"use client";

import { useEffect, useRef, type RefObject } from "react";

import { keymap } from "./keymap";
import { useGameStore } from "@/lib/store";

// Readability over any world light: a night-sky contact shadow plus a soft
// halo. Declared once on the cluster root; all children inherit it.
const HUD_SHADOW =
  "[text-shadow:0_1px_3px_rgba(11,21,36,0.65),0_0_12px_rgba(11,21,36,0.4)]";

// README: "Altitude turns amber below 50 m — brace for landing."
const LOW_ALTITUDE = 50;

// The menu key lives in the shared keymap (single source of truth). The DOM
// overlay cannot call drei's useKeyboardControls — that context is inside
// the Canvas — so it derives the codes from the plain module. (Rev 1 used
// the same technique for its hint.)
const MENU_CODES =
  keymap.find((entry) => entry.name === "menu")?.keys ?? ["Escape"];

// Menu copy: one uniform keycap column; no key is styled special.
const CONTROLS: Array<[label: string, action: string]> = [
  ["WASD / arrows", "Move · steer the glider"],
  ["Shift", "Run"],
  ["Space", "Jump"],
  ["F", "Deploy glider (mid-air)"],
  ["Esc", "Open & close this menu"],
];

export function Hud() {
  const menuOpen = useGameStore((s) => s.menuOpen);
  const resumeRef = useRef<HTMLButtonElement>(null);

  // Escape opens and closes the menu — window-level passive listener,
  // always mounted, both phases. Repeats ignored so a held Esc can't
  // flicker the menu. No preventDefault: Escape's default actions
  // (fullscreen exit etc.) can't be cancelled anyway.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !MENU_CODES.includes(e.code)) return;
      useGameStore.getState().toggleMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Focus lands on the menu's single action the moment it opens.
  useEffect(() => {
    if (menuOpen) resumeRef.current?.focus();
  }, [menuOpen]);

  return (
    // Gameplay: zero interactive descendants, every pixel reaches the
    // canvas. Menu open: the PauseMenu subtree is the ONLY pointer-events-
    // auto surface in the game.
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      {!menuOpen && <Cluster />}
      {menuOpen && <PauseMenu resumeRef={resumeRef} />}
    </div>
  );
}

function Cluster() {
  // Individual selectors: the controllers already integer-throttle the
  // writes, so each of these re-renders only when its own value changes.
  const worldName = useGameStore((s) => s.worldName);
  const phase = useGameStore((s) => s.phase);
  const altitude = useGameStore((s) => s.altitude);
  const speed = useGameStore((s) => s.speed);
  const lowAltitude = phase === "gliding" && altitude < LOW_ALTITUDE;

  return (
    <div
      className={`absolute left-4 top-4 flex flex-col gap-0.5 sm:left-6 sm:top-6 ${HUD_SHADOW}`}
    >
      <p className="whitespace-nowrap text-xs font-medium uppercase tracking-widest text-cloud/85">
        {worldName}
      </p>
      <p
        aria-live="polite"
        className="whitespace-nowrap text-xs font-medium uppercase tracking-widest text-cloud"
      >
        {phase === "gliding" ? "Glider open" : "Glider closed"}
      </p>
      <p className="whitespace-nowrap text-sm font-medium tabular-nums text-cloud">
        <span className={lowAltitude ? "text-glow" : undefined}>
          {altitude} m
        </span>
        <span className="text-cloud/60"> · </span>
        <span>{speed} m/s</span>
      </p>
    </div>
  );
}

function PauseMenu({ resumeRef }: { resumeRef: RefObject<HTMLButtonElement | null> }) {
  const close = () => useGameStore.getState().setMenuOpen(false);

  return (
    <div className="pointer-events-auto absolute inset-0 z-20 flex items-center justify-center px-4">
      {/* Scrim. Clicking it resumes — same action as the button. */}
      <div
        aria-hidden="true"
        onClick={close}
        className="absolute inset-0 bg-night-sky/60"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="df-pause-title"
        onKeyDown={(e) => {
          // Exactly one focusable element: pin Tab inside the dialog.
          if (e.key === "Tab") e.preventDefault();
        }}
        className="relative w-full max-w-sm rounded-2xl border border-line bg-panel px-6 py-6 shadow-2xl"
      >
        <h2
          id="df-pause-title"
          className="text-base font-semibold uppercase tracking-widest text-cloud"
        >
          Paused
        </h2>

        <ul role="list" className="mt-5 flex flex-col gap-2.5">
          {CONTROLS.map(([keyLabel, action]) => (
            <li key={keyLabel} className="flex items-center gap-3 text-sm">
              <kbd className="inline-flex w-32 items-center justify-center rounded-md border border-line bg-ink px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-cloud">
                {keyLabel}
              </kbd>
              <span className="text-muted">{action}</span>
            </li>
          ))}
        </ul>

        <button
          ref={resumeRef}
          type="button"
          onClick={close}
          className="mt-6 w-full rounded-lg border border-line bg-ink px-4 py-2.5 text-sm font-semibold uppercase tracking-widest text-cloud transition-colors hover:border-sky/70 hover:text-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky/80"
        >
          Resume
        </button>
      </div>
    </div>
  );
}
```

Mount in `game-mount.tsx` (static import — the HUD renders immediately, beside the loading placeholder, with correct spawn values):

```tsx
import { Hud } from "./hud";

export function GameMount() {
  return (
    <div className="relative h-dvh w-full overflow-hidden bg-night-sky">
      <Scene />
      <Hud />
    </div>
  );
}
```

Notes on the blueprint: `kbd` keeps Tailwind's preflight mono stack in both the app (v4) and the mockup (CDN v3) — keys read as keys; no font-family class is needed or wanted. The `role="list"` preserves list semantics that Tailwind's unlisting would otherwise strip for some screen readers.

## 4. Styling

Every color is an existing `@theme` token from `globals.css`. In gameplay there is no chrome at all — the inherited text-shadow is the readability mechanism, exactly as in rev 1. The menu is the one surface allowed chrome; it uses the tokens the earlier rounds reserved for exactly this ("ink / panel / line / muted — reserved for future menus").

| Element | Classes |
|---|---|
| Overlay root (always mounted) | `pointer-events-none absolute inset-0 z-10 select-none` |
| Cluster root | `absolute left-4 top-4 flex flex-col gap-0.5 sm:left-6 sm:top-6` + `[text-shadow:0_1px_3px_rgba(11,21,36,0.65),0_0_12px_rgba(11,21,36,0.4)]` |
| World name | `whitespace-nowrap text-xs font-medium uppercase tracking-widest text-cloud/85` |
| Phase chip (`aria-live`) | `whitespace-nowrap text-xs font-medium uppercase tracking-widest text-cloud` |
| Instrument line | `whitespace-nowrap text-sm font-medium tabular-nums text-cloud` |
| Altitude, low | add `text-glow` to the altitude `<span>` only |
| Separator | `text-cloud/60` |
| Menu container (the only `pointer-events-auto`) | `pointer-events-auto absolute inset-0 z-20 flex items-center justify-center px-4` |
| Scrim | `absolute inset-0 bg-night-sky/60` |
| Panel | `relative w-full max-w-sm rounded-2xl border border-line bg-panel px-6 py-6 shadow-2xl` |
| Menu title | `text-base font-semibold uppercase tracking-widest text-cloud` |
| Controls list | `mt-5 flex flex-col gap-2.5` + `role="list"` |
| Row | `flex items-center gap-3 text-sm` |
| Keycap (`kbd`) — **identical for every key** | `inline-flex w-32 items-center justify-center rounded-md border border-line bg-ink px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-cloud` |
| Action text | `text-muted` |
| Resume | `mt-6 w-full rounded-lg border border-line bg-ink px-4 py-2.5 text-sm font-semibold uppercase tracking-widest text-cloud transition-colors hover:border-sky/70 hover:text-sky focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky/80` |

**Token semantics (final):** `cloud` = primary text and keycaps · `cloud/85` = world name · `cloud/60` = separator · `glow` = altitude below 50 m only — **never controls copy** · `sky` = focus/hover affordance · `muted` = menu action text (6.2:1 on panel — reserved token, now used) · `panel`/`ink`/`line` = menu chrome · `night-sky` = scrim and shadow color.

The root keeps `select-none` in both modes: nothing in a game HUD or pause menu needs to be selectable, and it kills accidental selection flashes when the scrim is double-clicked.

## 5. Copy strings (exact, English, sentence-case source + CSS uppercase)

| Slot | Source string | Rendered |
|---|---|---|
| World name | `Test World` (from the store) | `TEST WORLD` |
| Phase, gliding | `Glider open` | `GLIDER OPEN` |
| Phase, grounded | `Glider closed` | `GLIDER CLOSED` |
| Instruments | `{altitude} m · {speed} m/s` | `247 m · 24 m/s` |
| Menu title | `Paused` | `PAUSED` |
| Keycap 1 | `WASD / arrows` | `WASD / ARROWS` |
| Action 1 | `Move · steer the glider` | — |
| Keycap 2 / Action 2 | `Shift` / `Run` | `SHIFT` |
| Keycap 3 / Action 3 | `Space` / `Jump` | `SPACE` |
| Keycap 4 / Action 4 | `F` / `Deploy glider (mid-air)` | `F` |
| Keycap 5 / Action 5 | `Esc` / `Open & close this menu` | `ESC` |
| Resume | `Resume` | `RESUME` |

Units deliberately mirror the store (metres, m/s — the controllers write `Math.round` of exactly these). A km/h conversion is a future copy decision, out of scope.

## 6. Interaction spec — menu open / close / pause

**Open.** `Escape` keydown → the always-mounted window listener in `Hud` calls `toggleMenu()`. Works in both phases, at any altitude, and during scene loading. `e.repeat` is ignored (a held Escape cannot flicker the menu).

**Pause semantics.** `menuOpen` *is* the pause flag — every gameplay system reads it from the store:
- *Glider* (`glider.tsx`): `useFrame` early-returns → the glider holds position and heading mid-air. No sink, no turn, no `setHud` writes (the store values hold). The existing `Math.min(delta, 1/20)` clamp means there is no lurch on resume.
- *Character* (`character.tsx`): input disabled (`enable={!menuOpen}` — the installed ecctrl exposes `enable?: boolean` and its per-frame controller early-returns when falsy; see §10) **and** the `F`-redeploy edge-detect is gated on `!menuOpen`. No walk, no run, no jump, no redeploy while paused.
- *World*: `<Sky>`, lights, and the camera rig keep running — the camera eases to rest against a static target. Rendering continues; player agency is what's suspended.

**Cluster while the menu is open.** It unmounts (`{!menuOpen && <Cluster />}`). The menu is the only text on screen. Why hide rather than scrim: the instruments describe a live world, and a frozen world makes them stale noise; hiding gives the menu a clean stage, avoids double text behind the scrim, and removes the `aria-live` chip from behind a modal (no announcements competing with the dialog). On close, the cluster remounts with the live store values — nothing to re-sync.

**Close.** Three equivalent paths, all → `setMenuOpen(false)`: `Escape` (the same listener — toggle), the **Resume** button (click, or Enter/Space while focused), and a click on the scrim (a stray click resumes rather than reaching the canvas). Focus returns to `document.body` when the dialog unmounts — the canvas has no focusable UI, same end-state as rev 1.

**Pointer events.** Gameplay: the root is `pointer-events-none` with zero interactive descendants — every pixel passes to the R3F canvas, the strongest guarantee available. Menu open: the menu container is the only `pointer-events-auto` subtree in the game, scoped strictly to the menu surface (scrim + panel).

**Keyboard nuance (honest).** Keys held while the menu is open still register in drei's `KeyboardControls` state; because gameplay is gated on `menuOpen`, they act the instant the menu closes — which is the desirable "held keys work at resume" behavior. `Space`/`Enter` on the focused Resume button closes the menu; a still-held `Space` may then produce a jump on the next frame. Cosmetic, accepted.

## 7. Motion

**None, by decision.** The menu appears and disappears in the same frame the store flips — a pause is a switch, not a transition, and instant response means there is no `prefers-reduced-motion` branch to maintain. The only "motion" in the design is integer text updates (`tabular-nums` keeps the line width stable) and the Resume button's `transition-colors` hover/focus (150 ms). The in-game cluster was already motionless in rev 1 and stays so.

## 8. Accessibility

- **In-game cluster** is real DOM text over the canvas, in reading order: world → phase → instruments. The phase chip is `aria-live="polite"` (announces `Glider open` / `Glider closed` on landing and redeploy). The amber low-altitude tint is color-only *emphasis* — the altitude number itself carries the information, so WCAG 1.4.1 is satisfied by content, and no `aria-live` is added for it (the number changing is not an announcement-worthy event in a relaxing game).
- **Menu is a proper dialog**: `role="dialog"`, `aria-modal="true"`, `aria-labelledby="df-pause-title"` → "Paused". On open, focus moves to **Resume** (programmatic focus after the Escape keypress renders `:focus-visible`, so keyboard users see the `sky/80` ring). `Tab` is pinned to Resume — with exactly one focusable element, the pin *is* the focus trap; no utility needed. `Escape` closes. On close, focus falls to `body` (the canvas has no focusable UI).
- **Controls list**: `<ul role="list">` keeps list semantics under Tailwind's unlisting; each row is `<kbd>` + action and reads linearly, e.g. "Shift, Run". No key is visually or semantically privileged — uniform `kbd` elements.
- **Contrast — menu (the only chrome):** on `panel` #13233b, `cloud` ≈ 14:1, `muted` ≈ 6.2:1, keycap text on `ink` ≈ 15:1 — all pass AA with room.
- **Contrast — cluster (in-game), recorded:** against the worst-case bright sky (fog #bfd6ec directly behind the text) raw composites fail WCAG (~1.3:1 cloud, ~1.1:1 amber); the night-sky contact text-shadow is the load-bearing readability mechanism, as in rev 1. The mockup's proof frame demonstrates this with and without the shadow. If strict WCAG-in-game is ever required, the fix is a local scrim behind the cluster — chrome in-game is banned, so it stays out (§13).
- **No dark/light variants:** the game has no theme toggle; the palette is the game.

## 9. States

| State | Cluster | Menu | World |
|---|---|---|---|
| Gliding, ≥ 50 m | `TEST WORLD / GLIDER OPEN / 247 m · 24 m/s` (white altitude) | closed | live glide |
| Gliding, < 50 m | altitude span `text-glow` → `42 m · 24 m/s` | closed | live glide, brace for landing |
| Grounded (walk / jump) | `TEST WORLD / GLIDER CLOSED / 12 m · 4 m/s` — speed 0–8 m/s, altitude = terrain height | closed | live; amber never applies grounded (gliding-only condition) |
| Menu over gliding | **unmounted** | open: scrim + `PAUSED` + controls + `RESUME` | glider frozen mid-air; sky renders |
| Menu over grounded | **unmounted** | open (identical markup) | character input-dead; may settle under gravity |
| Menu over low-altitude glide | unmounted (amber reapplies on close) | open | frozen at ~40 m |
| Scene loading (dynamic import) | renders beside the placeholder with spawn values — `300 m · 0 m/s`, `GLIDER OPEN` — all true at spawn | closed | `Loading world…` (existing, unchanged) |
| Error | n/a — no async UI in this slice | n/a | n/a |

The menu needs no phase awareness: it renders the same over both phases, and the pause is what makes the phases irrelevant while it's open.

## 10. Store & scene wiring for the implementer

Footprint: 1 new file, 5 edits. All store consumers keep their existing `phase` string gates.

| File | Change |
|---|---|
| `src/lib/store.ts` | add `menuOpen`, `toggleMenu`, `setMenuOpen` |
| `src/components/game/keymap.ts` | add the `menu` entry |
| `src/components/game/hud.tsx` | **new** — the blueprint in §3 |
| `src/components/game/game-mount.tsx` | render `<Hud />` after `<Scene />` |
| `src/components/game/glider.tsx` | gate `useFrame` on `menuOpen` |
| `src/components/game/character.tsx` | gate `useFrame` on `menuOpen`; pass `enable={!menuOpen}` to `<Ecctrl>` |

**Store** — `menuOpen` is a boolean, *not* a phase, because the menu is orthogonal to the game loop: it must open over both `gliding` and `grounded` and restore the same phase on close. A phase would fork the state machine the controllers already gate on. `menuOpen` doubles as the single "paused" read:

```ts
interface GameState {
  // …existing fields…
  /** Esc pause menu: also the game's pause flag. */
  menuOpen: boolean;
  toggleMenu: () => void;
  setMenuOpen: (open: boolean) => void;
}

// initial state:
menuOpen: false,
toggleMenu: () => set((s) => ({ menuOpen: !s.menuOpen })),
setMenuOpen: (open) => set({ menuOpen: open }),
```

**Keymap** — add the menu key (drei will also track Escape in its own state; nothing in-canvas binds to it, that's harmless — and the entry keeps the keymap the single source of truth the overlay reads):

```ts
{ name: "menu", keys: ["Escape"] },
```

**Glider** (`glider.tsx`) — subscribe and extend the frame guard:

```ts
const menuOpen = useGameStore((s) => s.menuOpen);
// …
useFrame((_, delta) => {
  if (menuOpen || phase !== "gliding" || !group.current || !state.current) return;
```

**Character** (`character.tsx`) — same selector; gate the frame body (which also makes the `F` edge-detect inert) and disable the controller's input:

```ts
const menuOpen = useGameStore((s) => s.menuOpen);
// …
useFrame(() => {
  const handle = ecctrl.current;
  if (menuOpen || phase !== "grounded" || !handle) return;
  // …
});
// …
<Ecctrl ref={ecctrl} enable={!menuOpen} …>
```

`enable` is specified as *behavior* — "the character ignores all keyboard input while the menu is open; the body remains in the physics world and simply stands" — with the installed API as the expected vehicle: the bundled ecctrl declares `enable?: boolean` (`EcctrlProps`) and its per-frame controller early-returns when falsy. Verify against the running game (pause mid-walk, mid-jump). Fallback if it proves unsuitable: `<Physics paused={menuOpen}>` in `scene.tsx` (the prop exists in `@react-three/rapier`) freezes all physics — acceptable, slightly blunter (a character mid-jump freezes mid-air until resume).

**Camera rig** (`camera-rig.tsx`) — unchanged: it lerps toward a now-static `playerTracking.pos` and settles. **Scene** (`scene.tsx`) — unchanged (unless the `Physics paused` fallback is taken).

## 11. What changed, rev 1 → rev 2

**Removed (user-directed, binding):**
- The **entire transient controls hint**: the armed → fading → dismissed state machine, its timers and cleanup, per-phase re-arm on landing/redeploy, the keymap-derived hint logic in the overlay, and the `Press F to deploy glider` discoverability copy. No replacement exists during gameplay — there is nothing to fade, arm, or dismiss anymore.
- The **amber `F`** in controls copy ("no controls!").

**Kept (rev-1 direction, unchanged):** the bare floating-text cluster (world / glider state / altitude · speed), the inherited text-shadow technique, `tabular-nums`, integer-throttled writes with individual zustand selectors, the `aria-live` phase chip, the amber low-altitude altitude tint (an instrument state), `pointer-events-none` on the in-game HUD root with zero interactive elements during gameplay, sentence-case source text with CSS uppercase, and the token palette.

**Added:** the Esc pause menu (scrim + panel + controls + Resume), pause semantics across glider and character, `menuOpen`/`toggleMenu`/`setMenuOpen` in the store, the `menu` keymap entry, and the game's first focus-management code (§8).

**Explicitly not added:** a start screen or auto-opened menu — the game keeps its shipped "spawn gliding" entry (decision 8), and controls discoverability moves to the menu + README (§13).

## 12. Out of scope (deliberate)

Settings (graphics/audio), world map, save/load, menu sections beyond controls + Resume, touch controls (when touch arrives, the menu will need an on-screen affordance — Escape is keyboard-only), gamepad, i18n, idle/AFK behavior, animated menu transitions, a start screen, km/h conversion, README edits (implementer follow-up when building this: update the HUD-philosophy paragraph — "transient controls hint" → "controls in the Esc menu" — and add an `Esc` row to the README's Controls table).

## 13. Honest trade-offs (accepted with this design)

1. **`F` discoverability.** A first-time player who never opens the menu never sees that `F` redeploys the glider. The consequence is missed joy, not a fail state — landing is safe and the world is walkable. Accepted per the user's direction; the README's Controls table (already shipped) is the second discovery path.
2. **`Esc` discoverability.** Nothing on screen advertises the menu — by the same rule. It rides on the near-universal PC convention that Escape pauses, plus the README once updated. If the owner ever wants an on-ramp, the sanctioned crack in the door is a one-line `Esc — menu` element in the cluster; it is *not* included because it is a control visible during gameplay.
3. **Amber over the brightest sky.** Raw WCAG math fails on the fog-color composite; the contact text-shadow is the mechanism (proof frame in the mockup). Kept because it is an instrument state the user explicitly left in place.
4. **Physics keeps stepping while paused.** The grounded character stands with input dead; a jump initiated the frame before pausing may finish settling. Cosmetic; the `Physics paused` fallback trades it for frozen-mid-air.
5. **Focus trap is a pin, not a utility.** One focusable element makes the simple version correct; a multi-control menu later will need a real trap.

## 14. Defaults chosen (final — nothing blocking)

- Menu title **`Paused`** (names the state the world is in); swap to `Menu` only if the owner prefers naming the surface.
- Keycaps: **uniform `w-32` chips** (`kbd` on `ink`/`line`, `cloud` text, preflight mono) — every key identical, amber nowhere in controls copy, per "no controls!".
- **Units mirror the store** (m, m/s) — no conversion layer.
- **Menu does not auto-open**; no start screen; the shipped spawn-glide entry stays.
- The scrim is `night-sky/60` — the same strength the earlier rounds' analysis settled on; over the worst-case bright sky it composites to ≈ `#536274`, behind a panel that needs no contrast help.
