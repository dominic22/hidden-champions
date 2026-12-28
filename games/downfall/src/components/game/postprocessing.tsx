"use client";

import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  EffectComposer,
  Bloom,
  Vignette,
  Noise,
} from "@react-three/postprocessing";
import { BlendFunction } from "postprocessing";

// PAINTED DAY §10 — the varnish: the finishing pass over the
// painted world — bloom, vignette, grain, one composer, in that
// order. The palettes are authored to read at ZERO effects — the
// varnish is enhancement, not load-bearing — so the ladder below
// protects the frame budget, never the look: a GPU that misses
// the budget drops to cheap fragment passes, and ?dfx=off proves
// the world still reads without any of it.

// Hand force (null = auto): pins the tier for the whole session,
// so the degradation path is repeatable on any machine, not only
// on a weak GPU. Precedence: this constant beats the ?dfx=high /
// low / off query param, which beats the adaptive probe. A forced
// tier also pins the probe — no adaptive change under a forced
// ladder.
const FORCED_TIER: "high" | "low" | "off" | null = null;

// The adaptive probe: rolling windows of WINDOW_FRAMES frames; a
// window whose average frame time exceeds BAD_WINDOW_MS (17.5 —
// the ~60 fps budget slipping on an integrated GPU) is bad, and
// BAD_WINDOWS_TO_DROP consecutive bad windows latch the session
// to low. One-way by construction — the latch only ever sets,
// never clears, so the tier moves at most once mid-flight (no
// re-probe thrash while gliding).
const WINDOW_FRAMES = 120;
const BAD_WINDOW_MS = 17.5;
const BAD_WINDOWS_TO_DROP = 2;
// A delta above this is a tab restore, not a frame — skipped
// whole so it never poisons the window it lands in.
const TAB_RESTORE_S = 0.25;

type Tier = "high" | "low" | "off";

export function Postprocessing() {
  // The one-way latch: high → low, never back.
  const [sessionLow, setSessionLow] = useState(false);
  // FORCED_TIER beats ?dfx=, ?dfx= beats the probe. scene.tsx
  // loads client-only (next/dynamic ssr:false in game-mount.tsx)
  // — the window guard is insurance, not a requirement.
  const forcedTier = useMemo<Tier | null>(() => {
    if (FORCED_TIER) return FORCED_TIER;
    if (typeof window === "undefined") return null;
    const dfx = new URLSearchParams(window.location.search).get("dfx");
    return dfx === "high" || dfx === "low" || dfx === "off" ? dfx : null;
  }, []);
  const probe = useRef({ frames: 0, ms: 0, bad: 0 });

  // The probe is a measurement, not a cosmetic clock, so it
  // deliberately breaks the two cosmetic conventions: no menuOpen
  // gate (the pause menu keeps rendering frames, and those frames
  // cost what they cost) and no Math.min(delta, 1/20) clamp —
  // clamping would flatten the very spikes the window exists to
  // catch. Tab restores are filtered by magnitude instead.
  useFrame((_, delta) => {
    // Pinned while a tier is forced; done once latched — nothing
    // left to measure for in either case.
    if (forcedTier || sessionLow) return;
    if (delta > TAB_RESTORE_S) return;
    const p = probe.current;
    p.ms += delta * 1000;
    p.frames += 1;
    if (p.frames < WINDOW_FRAMES) return;
    const avgMs = p.ms / p.frames;
    p.frames = 0;
    p.ms = 0;
    if (avgMs <= BAD_WINDOW_MS) {
      p.bad = 0;
      return;
    }
    p.bad += 1;
    if (p.bad >= BAD_WINDOWS_TO_DROP) setSessionLow(true);
  });

  const tier: Tier = forcedTier ?? (sessionLow ? "low" : "high");

  // off — no composer at all: the palettes carry the hour alone.
  if (tier === "off") return null;

  // Keyed by tier: the latch moves at most once per session, and
  // the key turns that flip into a clean unmount + rebuild — the
  // composer swaps its whole pass chain (the MSAA resolve target
  // and Bloom's mipmap pyramid go with it).
  return (
    <EffectComposer
      key={tier}
      // PAINTED DAY §10 — MSAA 4 on the high tier restores the AA
      // the composer otherwise disables (it renders into its own
      // targets, not the canvas's context-MSAA framebuffer). The
      // low tier drops it together with Bloom — the resolve and
      // the half-res bloom chain are where the fill rate went.
      multisampling={tier === "high" ? 4 : 0}
    >
      {/* PAINTED DAY §10 — luminance-gated bloom: the 0.80
          threshold admits only what should glow (sun/moon discs,
          Moonwake's bio-foam and moon caps, the portal's marigold
          ribbon); day haze sits at 0.69–0.75 and stays under — no
          sky washout, and the veil plunge stays a cloud burst, not
          a white-out. */}
      {tier === "high" && (
        <Bloom
          mipmapBlur
          intensity={0.55}
          luminanceThreshold={0.8}
          luminanceSmoothing={0.25}
          radius={0.72}
        />
      )}
      {/* The record-sleeve edge: a gentle darkened frame. It never
          touches the HUD — that is a DOM overlay above the
          canvas. */}
      <Vignette offset={0.32} darkness={0.28} />
      {/* Paper grain — the last 3% that makes the matte paint read
          as a medium, not a shader. The design's "BLEND" is the
          library's BlendFunction.NORMAL — plain alpha blending
          (the enum has no BLEND member; the Noise default SCREEN
          would additive-wash the grain instead of laying it on). */}
      <Noise
        opacity={0.03}
        premultiply={false}
        blendFunction={BlendFunction.NORMAL}
      />
    </EffectComposer>
  );
}
