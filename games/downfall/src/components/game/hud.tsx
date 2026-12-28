"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { keymap } from "./keymap";
import { useGameStore, type GamePhase } from "@/lib/store";
import { resolveWorld } from "@/lib/worlds";

// Readability over any world light: a night-sky contact shadow plus a soft
// halo. Declared once on the cluster root; all children inherit it.
const HUD_SHADOW =
  "[text-shadow:0_1px_3px_rgba(22,18,31,0.7),0_0_14px_rgba(22,18,31,0.5)]";

// README: "Altitude turns amber below 50 m — brace for landing."
const LOW_ALTITUDE = 50;

// The menu key lives in the shared keymap (single source of truth). The DOM
// overlay cannot call drei's useKeyboardControls — that context is inside
// the Canvas — so it derives the codes from the plain module.
const MENU_CODES =
  keymap.find((entry) => entry.name === "menu")?.keys ?? ["Escape"];

// Rev 3: one label per game phase, rendered uppercase by the cluster.
const PHASE_LABEL: Record<GamePhase, string> = {
  falling: "Freefall",
  gliding: "Gliding",
  jumpsuit: "Jumpsuit",
  grounded: "Grounded",
};

// Menu copy: one uniform keycap column; no key is styled special.
const CONTROLS: Array<[label: string, action: string]> = [
  ["WASD / arrows", "Move · steer in the air"],
  ["Shift", "Run · hold in air for jumpsuit"],
  ["Space", "Jump · press again mid-air · hold in air to dive faster"],
  ["A/D in a jump", "Spin"],
  ["W in a jump", "Grab"],
  ["S in a jump", "Kickflip"],
  ["F", "Open & close glider (mid-air)"],
  ["S / ↓", "Stop and stay · hover while gliding"],
  ["Mouse", "Look around · click to capture"],
  ["Esc", "Open & close this menu"],
  // One behavior line (downhill-tracks Task 8): deep water is now the
  // soft reset, not an endless slog — the menu is the one place the
  // game explains itself.
  ["Deep water", "Carries you back to the trail you stood on"],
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
    // auto surface in the game. The jump cover lives in the canvas so the
    // cluster can stay readable without hiding the plunge.
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <RespawnFade />
      {!menuOpen && <Cluster />}
      {menuOpen && <PauseMenu resumeRef={resumeRef} />}
    </div>
  );
}

// The deep-water reset's water-tint wash (downhill-tracks Task 8):
// the reset beat reads as a soft dunk and return, never a teleport
// snap. The flag is a short pulse (respawnToCheckpoint → the trail
// touchdown a frame later — land() clears it), far shorter than the
// fade, so the rising edge latches a mount key via the official
// prev-value pattern (state adjusted during render — the effect-free
// way to react to a changed value; the lint rules rightly ban the
// setState-in-effect form). The CSS animation owns its clock — a few
// hundred ms in and out, in the current world's water tone — and
// onAnimationEnd unmounts. Rendered before the cluster so the readout
// stays readable over the wash (the veil precedent); independent of
// the world-jump cover (that one lives in the canvas, keyed on
// jump.veil); pointer-events-transparent with the HUD root.
function RespawnFade() {
  const respawning = useGameStore((s) => s.respawning);
  const worldIndex = useGameStore((s) => s.worldIndex);
  const [prev, setPrev] = useState(respawning);
  const [fade, setFade] = useState(0);
  if (respawning !== prev) {
    setPrev(respawning);
    if (respawning) setFade((key) => key + 1);
  }
  if (!fade) return null;
  return (
    <div
      key={fade}
      aria-hidden="true"
      className="df-respawn-fade"
      style={{ background: resolveWorld(worldIndex).palette.water.mid }}
      onAnimationEnd={() => setFade(0)}
    />
  );
}

function Cluster() {
  // Individual selectors: the controllers already integer-throttle the
  // writes, so each of these re-renders only when its own value changes.
  const phase = useGameStore((s) => s.phase);
  const altitude = useGameStore((s) => s.altitude);
  const speed = useGameStore((s) => s.speed);
  const lowAltitude = phase !== "grounded" && altitude < LOW_ALTITUDE;

  return (
    <div
      className={`absolute left-4 top-4 flex flex-col gap-0.5 sm:left-6 sm:top-6 ${HUD_SHADOW}`}
    >
      <WorldNameLine />
      <p
        aria-live="polite"
        className="whitespace-nowrap text-xs font-medium uppercase tracking-[0.2em] text-cloud"
      >
        {PHASE_LABEL[phase]}
      </p>
      <p className="whitespace-nowrap text-sm font-medium tabular-nums text-cloud">
        <span className={lowAltitude ? "text-glow df-glow-low" : undefined}>
          {altitude} m
        </span>
        <span className="text-cloud/55"> · </span>
        <span>{speed} m/s</span>
      </p>
    </div>
  );
}

// Line 1: the world name, cross-fading across the world jump.
// The veil flag dips the old name out; the new world's name — swapped
// while the canvas cover is closed — fades back in on reveal.
function WorldNameLine() {
  const worldName = useGameStore((s) => s.worldName);
  const veil = useGameStore((s) => s.jump.veil);

  return (
    <p
      className={`df-world-name whitespace-nowrap text-xs font-medium uppercase tracking-[0.2em] text-cloud/90${
        veil ? " df-world-name-hidden" : ""
      }`}
    >
      {worldName}
    </p>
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
