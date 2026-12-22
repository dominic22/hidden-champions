# Downfall — HUD Overlay · rev 3 (Aligned with Windcrag & Three Aerial States)

**Slug:** `downfall-hud`
**Status:** **rev 3 — extends rev 2's locked zero-in-game-controls architecture to support the three aerial states (`Freefall`, `Gliding`, `Jumpsuit`) + `Grounded` and the redesigned `Windcrag` world.**
**Proposed target:** `games/downfall/src/components/game/hud.tsx`, `src/components/game/keymap.ts`, `src/lib/store.ts`.
**Visual source of truth:** `mockup.html` in this directory (and camera frames in `.opencode/design/downfall-world/mockup.html`).

---

## 0. Preserved Rev-2 Locks + Rev-3 Aerial State Additions

| # | Rule | Status |
|---|---|---|
| 1 | **Zero commands visible during gameplay** — across all 4 phases (`falling`, `gliding`, `jumpsuit`, `grounded`). No key hints, no "Press F", no "Hold Shift" anywhere on the playfield. | **Locked (unchanged)** |
| 2 | **Controls live in exactly one surface: the `Esc` pause menu** — uniform `w-32` `<kbd>` chips, zero special key coloring. | **Locked (unchanged)** |
| 3 | **Top-left bare floating-text instrument cluster** (`world name` / `phase chip` / `altitude · speed`) with inherited night-sky contact shadow, no boxes or scrims. | **Locked (unchanged)** |
| 4 | **Three aerial instrument states + Grounded:** Line 2 (`aria-live="polite"`) renders `Freefall` (`falling`), `Gliding` (`gliding`), `Jumpsuit` (`jumpsuit`), or `Grounded` (`grounded`). | **New in rev 3** |
| 5 | **Low-altitude amber (`text-glow` `#ffd98a` below `50 m`)** applies across **all three airborne phases** (`phase !== "grounded" && altitude < 50`) — vital in fast `Freefall` (`-22 m/s`) and `Jumpsuit` (`-13 m/s`) as the "pull glider / brace for touchdown" instrument cue. | **Updated in rev 3** |
| 6 | **5-row uniform controls list in `Esc` menu:** `Shift` bridges ground sprint and hold-in-air Jumpsuit dive; `F` opens & closes the Glider mid-air. | **Updated in rev 3** |

---

## 1. Copy Strings (Sentence-Case Source + CSS `uppercase`)

| Slot | Source String | Rendered |
|---|---|---|
| World name | `Windcrag` (from `store.worldName`) | `WINDCRAG` |
| Phase — regular falling (`"falling"`) | `Freefall` | `FREEFALL` |
| Phase — wooden-spar glider (`"gliding"`) | `Gliding` | `GLIDING` |
| Phase — wingsuit dive (`"jumpsuit"`) | `Jumpsuit` | `JUMPSUIT` |
| Phase — on terrain / sky-island deck (`"grounded"`) | `Grounded` | `GROUNDED` |
| Instruments | `{altitude} m · {speed} m/s` | `338 m · 19 m/s` |
| Menu title | `Paused` | `PAUSED` |
| Keycap 1 / Action 1 | `WASD / arrows` / `Move · steer in the air` | `WASD / ARROWS` |
| Keycap 2 / Action 2 | `Shift` / `Run · hold in air for jumpsuit` | `SHIFT` |
| Keycap 3 / Action 3 | `Space` / `Jump` | `SPACE` |
| Keycap 4 / Action 4 | `F` / `Open & close glider (mid-air)` | `F` |
| Keycap 5 / Action 5 | `Esc` / `Open & close this menu` | `ESC` |
| Primary action | `Resume` | `RESUME` |

---

## 2. Component Blueprint Diff (`src/components/game/hud.tsx`)

Markup, tokens (`globals.css` `@theme`), Tailwind classes, `pointer-events` isolation, focus management, and `Escape` listener remain **100% identical to rev 2** except for the phase label map, the airborne low-altitude condition, and the updated `CONTROLS` copy:

```tsx
import type { GamePhase } from "@/lib/store";

const PHASE_LABEL: Record<GamePhase, string> = {
  falling: "Freefall",
  gliding: "Gliding",
  jumpsuit: "Jumpsuit",
  grounded: "Grounded",
};

const CONTROLS: Array<[label: string, action: string]> = [
  ["WASD / arrows", "Move · steer in the air"],
  ["Shift", "Run · hold in air for jumpsuit"],
  ["Space", "Jump"],
  ["F", "Open & close glider (mid-air)"],
  ["Esc", "Open & close this menu"],
];
```

And inside `Cluster()`:

```tsx
const lowAltitude = phase !== "grounded" && altitude < LOW_ALTITUDE;
// ...
<p
  aria-live="polite"
  className="whitespace-nowrap text-xs font-medium uppercase tracking-widest text-cloud"
>
  {PHASE_LABEL[phase]}
</p>
```

**Zero new keymap entries required** if `Shift` (`run` entry: `["ShiftLeft", "ShiftRight"]`) drives both grounded sprint and hold-in-air Jumpsuit dive — keeping `keymap.ts` minimal and ergonomic.

---

## 3. States & Readability Over Windcrag's Cerulean Sky

| State | Cluster Output | Typical Speed Readout | Backdrop & Contrast |
|---|---|---|---|
| Spawn / Freefall (`≥ 50 m`) | `WINDCRAG / FREEFALL / 338 m · 19 m/s` | `10–24 m/s` (3D speed magnitude or horizontal/total speed) | Deep azure-cerulean `#1b5ca8`–`#3582d0` (**4.3–5.9:1** raw + shadow) |
| Gliding (`≥ 50 m`) | `WINDCRAG / GLIDING / 184 m · 22 m/s` | `22 m/s` | Mid cerulean `#3582d0`–`#66b3ea` |
| Jumpsuit dive (`≥ 50 m`) | `WINDCRAG / JUMPSUIT / 112 m · 38 m/s` | `36–38 m/s` | Canyon slate `#8e8ca6` or cerulean sky |
| Any airborne (`< 50 m`) | Altitude span turns `text-glow` (`#ffd98a`): `38 m · 36 m/s` | `19–38 m/s` | Cool cyan haze `#c4e7f8` / turquoise `#199ab0` — warm `#ffd98a` is hue-opposite to the entire sky & sea palette, plus night-sky contact shadow |
| Grounded | `WINDCRAG / GROUNDED / 4 m · 5 m/s` | `0–8 m/s` | Cove / cliffs; amber never triggers grounded |
| `Esc` Menu open | **unmounted** | frozen | `bg-night-sky/60` scrim + `bg-panel` dialog (`14:1` text contrast) |
