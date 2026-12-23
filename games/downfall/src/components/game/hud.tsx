"use client";

import { useEffect, useRef, type RefObject } from "react";

import { keymap } from "./keymap";
import { useGameStore, type GamePhase } from "@/lib/store";
import { resolveWorld } from "@/lib/worlds";

// Readability over any world light: a night-sky contact shadow plus a soft
// halo. Declared once on the cluster root; all children inherit it.
const HUD_SHADOW =
  "[text-shadow:0_1px_3px_rgba(11,21,36,0.65),0_0_12px_rgba(11,21,36,0.4)]";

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
  ["F", "Open & close glider (mid-air)"],
  ["S / ↓", "Brake to a hover while gliding"],
  ["Mouse", "Look around · click to capture"],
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
    // auto surface in the game. The CloudVeil curtain mounts first so the
    // HUD cluster (and the pause menu's z-20) stack above it.
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <CloudVeil />
      {!menuOpen && <Cluster />}
      {menuOpen && <PauseMenu resumeRef={resumeRef} />}
    </div>
  );
}

// The Cloud-Abyss world-jump curtain (plan Task 6, mockup
// #cloud-veil 1:1): the TARGET world's radial gradient + the
// rushing faceted cloud shards and golden slipstream needles, faded
// in and out by the jump beat's veil flag (420 ms — the world swap
// at t 0.55 s lands fully behind the curtain; the t 1.35 s reveal
// dissolves it). The gradient div stays mounted so the CSS
// transition animates from the very first jump; the animated SVG
// exists only mid-jump, like the portal's swirls.
function CloudVeil() {
  const veil = useGameStore((s) => s.jump.veil);
  const active = useGameStore((s) => s.jump.active);
  const toWorld = useGameStore((s) => s.jump.toWorld);
  const [inner, mid, outer] = resolveWorld(toWorld).palette.veil;

  return (
    <div
      aria-hidden="true"
      className={`df-cloud-veil pointer-events-none absolute inset-0 overflow-hidden${
        veil ? " df-cloud-veil-active" : ""
      }`}
      style={{
        background: `radial-gradient(circle at 50% 55%, ${inner} 0%, ${mid} 48%, ${outer} 100%)`,
      }}
    >
      {active && (
        <svg
          viewBox="0 0 1280 720"
          preserveAspectRatio="xMidYMid slice"
          className="df-cloud-rush h-full w-full"
        >
          {/* Faceted low-poly cloud shards & golden slipstream
              needles (mockup, verbatim). */}
          <polygon points="0,120 290,40 520,170 210,260" fill="#ffffff" opacity="0.82" />
          <polygon points="820,60 1280,20 1280,250 940,210" fill="#f7fbff" opacity="0.85" />
          <polygon points="140,460 510,360 690,540 260,660" fill="#ffffff" opacity="0.88" />
          <polygon points="720,420 1140,350 1280,590 840,670" fill="#eef7fe" opacity="0.86" />
          <polygon points="430,190 790,140 880,340 490,390" fill="#fff4d6" opacity="0.78" />
          <g stroke="#ffd98a" strokeWidth="3" strokeLinecap="round" opacity="0.85">
            <line x1="640" y1="80" x2="640" y2="260" />
            <line x1="510" y1="180" x2="470" y2="390" />
            <line x1="770" y1="160" x2="810" y2="380" />
          </g>
          <g stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.9">
            <line x1="220" y1="90" x2="180" y2="330" />
            <line x1="1060" y1="110" x2="1100" y2="350" />
            <line x1="360" y1="420" x2="330" y2="670" />
            <line x1="940" y1="410" x2="970" y2="660" />
          </g>
        </svg>
      )}
    </div>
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
        className="whitespace-nowrap text-xs font-medium uppercase tracking-widest text-cloud"
      >
        {PHASE_LABEL[phase]}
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

// Line 1: the world name, cross-fading across the world jump
// (mockup #stage-hud-world). The rising veil dips the old name out;
// the new world's name — swapped behind the opaque curtain — fades
// back in as the reveal dissolves it. Both flags come from the
// store, so the name line and the curtain stay in lockstep with no
// timers of their own.
function WorldNameLine() {
  const worldName = useGameStore((s) => s.worldName);
  const veil = useGameStore((s) => s.jump.veil);

  return (
    <p
      className={`df-world-name whitespace-nowrap text-xs font-medium uppercase tracking-widest text-cloud/85${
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
