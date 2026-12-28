"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { useRapier } from "@react-three/rapier";
import * as THREE from "three";

import { consumeReset } from "@/lib/checkpoint";
import { useGameStore, type AerialPhase } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { DEEP_WATER, SEA_LEVEL, terrainHeight, WORLD } from "@/lib/terrain";
import { RING } from "@/lib/worlds";
import {
  constrainFlightAgainstSkyWorlds,
  surfaceHeight,
} from "@/lib/sky-islands";
import { constrainFlightInTunnel, isInsideTunnelCutout } from "@/lib/tunnels";
import { FOOT } from "@/lib/contact";
import { Pilot } from "./pilot";
import { Canopy } from "./canopy";
import { Wingsuit } from "./wingsuit";
import { WindLines } from "./wind-lines";

// Flight tuning per aerial state (metres, seconds). Gliding is the
// BotW cruise — slow and floaty; freefall and jumpsuit are the
// committed ways down.
//   forward / sink: the horizontal and vertical speed targets the live
//   values ease toward;
//   forwardEase / sinkEase: per-entry transition rates — k only
//   matters while the live value closes the gap to the phase's target
//   (90% settling = ln(10)/k; initial closing rate = k × gap);
//   turnRate: heading radians per second at full A/D input;
//   bank / pitch: cosmetic attitude targets (never physics). The bank
//   is a lean only — and the prone states (falling, jumpsuit) carry
//   bank 0: their root pitch points the body's own z-axis near
//   vertically, so ANY bank there rolls the body around its length
//   axis — a barrel roll. The visible carve tilt lives on the canopy
//   instead (WING_BANK).
// BotW-paraglider feel: the canopy-open catch and the close tip-over
// are sub-second beats, not 1.4 s settles —
//   gliding sinkEase 4.5: the catch decelerates at ≈83 m/s² from the
//     freefall gap (≈92 at the flare peak target −1.5; real
//     paraglider openings run 3–7 g) and 90%-settles in 0.51 s;
//   falling sinkEase 3.0: closing the canopy tips over at ≈56 m/s²,
//     gravity-like, 90% in 0.77 s;
//   falling forwardEase 0.8: horizontal momentum eases as drag —
//     8 → 10 covers 90% in 2.9 s, so the close picks the drift-dive's
//     cruise up over seconds (the glide is now the slower state —
//     a nose-down pick-up, not a bleed);
//   jumpsuit sinkEase 2.5: the dive builds over ~1 s — a carve, not
//     a snap.
const FLIGHT: Record<
  AerialPhase,
  {
    forward: number;
    sink: number;
    forwardEase: number;
    sinkEase: number;
    turnRate: number;
    bank: number;
    pitch: number;
  }
> = {
  falling: {
    forward: 15,
    sink: -28,
    forwardEase: 1.2,
    sinkEase: 3.0,
    turnRate: 1.4,
    bank: 0,
    pitch: 1.2,
  },
  gliding: {
    forward: 13.5,
    sink: -4.2,
    forwardEase: 3.0,
    sinkEase: 4.5,
    turnRate: 1.05,
    // A real carve lean (A2): the body banks into the turn and the
    // camera shares a fraction of it (camera-rig BANK_ROLL) — the
    // sail keeps its own carve on WING_BANK + the sway spring.
    bank: 0.35,
    pitch: 0.12,
  },
  jumpsuit: {
    forward: 42,
    sink: -21,
    forwardEase: 2.5,
    sinkEase: 2.5,
    turnRate: 1.55,
    bank: 0,
    pitch: 1.34,
  },
};

// The canopy-open catch flare (BotW's opening beat): lift = |sink| - 1.5 = 2.7
// peaks the composed target at -1.5 m/s so altitude never ticks upward.
const FLARE = { lift: 2.7, time: 0.7 };

// The wing's steering tilt: the visible carve amplitude, driven by
// turn input and chased by the canopy sway spring (k 42 / d 8 — the
// shipped lag/overshoot feel). BotW's paraglider puts the carve on the
// sail; the body barely leans (FLIGHT bank) and never rolls.
const WING_BANK = 0.3;

// Canopy deploy animation: the wing folds to a stow point just off the
// backpack (rev-2's "the glider lives on the pack") and unfurls up to
// its flight mount — one eased scalar (the wingsuit §4.5 inflation
// pattern), never a remount pop. Rates: k 10 open (95% in 0.30 s — the
// §4.5 precedent), k 14 close (0.21 s — a quick, confident fold). The
// drift keeps the trapeze crossbar near the pilot's hands throughout
// (it rides the lerp from behind the back), so the gauntlets stay
// gripped from fold to full flight.
const CANOPY_MOUNT = new THREE.Vector3(0, 1.42, 0.22);
const CANOPY_STOW = new THREE.Vector3(0, 0.52, -0.16);
const CANOPY_OPEN_K = 10;
const CANOPY_CLOSE_K = 14;

// A3 · the open beat: while the canopy unfurls, the craft pitches
// up a touch — the wing catching air, so a deploy reads as a catch
// instead of "hover on". Pitch only, never position, and it composes
// with the FLARE sink lift (both fire on the same open). The bell
// rides the deploy scalar itself — 0 folded, 0 fully open, peak at
// half-unfurled — and only while the wing is OPENING: a close (F in
// flight, or the Shift-dive) passes through the same scalar values
// without ever pitching up.
const CANOPY_CATCH = {
  /** Nose-up at the bell's peak (radians). */
  pitch: 0.3,
} as const;

// A3 · the hover brake attitude: hold-S is the stay-still beat, and
// a freeze reads wrong — the craft should read as BRAKING. While
// hovering, the nose eases up a touch and the canopy swings a
// slightly wider, slower pendulum than its idle — a sail paying out
// slack, not a parked umbrella. The blend is a held-key read (the
// DIVE pattern — no edge-detect, no lock), and the sink/float math
// is untouched: attitude only.
const HOVER_ATT = {
  /** Nose-up while hovering (radians). */
  pitch: 0.12,
  /** Extra canopy pendulum amplitude while hovering (radians). */
  pend: 0.045,
  /** Pendulum rate (rad/s) — slower than the 0.55 idle. */
  pendHz: 0.9,
  /** Blend rate (k) — a soft brake-in, ~0.4 s. */
  blendK: 6,
} as const;

// The deploy grace (seconds): right after a grounded→air hand-off the
// landing check stays off while the craft is still rising — a jump's
// ascent cannot be a landing. Without it, F pressed on the way up
// inside the 2 m clearance snaps the mount to the ground mid-rise
// (the pop this slice exists to kill). Descending or level deploys
// land immediately (the "land, don't linger" rule — "hover" now names
// the real S-brake mechanic); after the grace the check is
// unconditional again, so the hop crests, descends into the
// clearance, and lands normally.
const DEPLOY_GRACE = 0.3;

// The landing float (glide-only, metres/seconds): in the last stretch
// of a glide the speed targets ease shallower — a ground-effect skim
// ≈40% shallower on both target axes, which softens the live hand-off
// ≈25% (it arrives at ≈ −2.6 m/s sink and ≈ 6 m/s forward instead of
// −3.5 / 8; the composed targets at the 2 m clearance are −2.5 / 5.7,
// and the live values lag them — the sink from below, the forward
// from above). `u` is continuous in altitude (0 at FLOAT.altitude →
// 1 at touchdown), so there is no step at the boundary; the band
// crossing takes ≈ 2.3 s at the BotW cruise. Freefall and the dive
// keep their committed lines — no float outside gliding.
const FLOAT = { altitude: 11, sink: -2.6, forward: 6.5 };

// The wingsuit's ground-effect upswing (downhill-tracks Task 6): a fast,
// low wingsuit ride sits on a cushion of air — skimming the descending
// track converts the committed dive line into a sustained, climbing
// ride instead of a lawn-dart, and easing off the deck lets the suit
// bite again. Jumpsuit only: the glider's FLOAT skim above is its own,
// and freefall (15 m/s) never crosses the speed gate. The blend lifts
// the sink target toward the climb cap eased by proximity (FLOAT's u),
// composed in the frame BEFORE the dive — a held Space still asks for
// the bottom and wins — and gated off inside the portal aperture (the
// well must stay diveable) and while the world-jump veil owns the
// frame. The surface sample is the float's: terrain, a sky-island
// deck, or a landmark top all cushion the same way.
const GROUND_EFFECT = { altitude: 14, forward: 20, climb: 3.5 };

// Hold-Space dive (every aerial state): Space mid-air is a held boost,
// not a fourth mode — Shift keeps the committed jumpsuit, F the canopy,
// and Space is the "get down now" on top of either. Both effects ride
// one eased blend (blendK 4 — 90% in ~0.58 s, the carve-not-snap rate):
//   sink: subtracted from the float/hover-composed sink target, so an
//     active dive overrides the glide's landing float (the player wants
//     the bottom, not the skim) and composes with the hover's zero
//     forward (S + Space is a straight-down drop). The cap converges
//     every state on one committed dive line — the glide dives at ~5×
//     its cruise, freefall and the jumpsuit steepen past their own
//     lines without outrunning the camera's follow;
//   lean: added to the phase's pitch target, capped — the glide's 0.12
//     nosedives to ~0.44 rad (leaning into the descent under an open
//     canopy), the prone states steepen toward head-down without
//     snapping past vertical.
const DIVE = {
  /** Steeper sink target while held (m/s), scaled by the blend. */
  sink: 22,
  /** The dive floor (m/s): every state converges here at full blend. */
  sinkMax: 60,
  /** Forward lean (radians) added to the phase's pitch target. */
  lean: 0.32,
  /** Pitch ceiling (radians) — the deepest head-down the body reads. */
  pitchMax: 1.5,
  /** Blend ease rate (k; 90% in ln(10)/k ≈ 0.58 s), both directions. */
  blendK: 4,
};

// Touch down when this close to the ground (all three states land the
// same way — falling is travel, never punishment).
const LANDING_CLEARANCE = 2.15;

// The flight fence (dome safety): the chunk streamer follows the
// player anywhere, and the sky dome / sea skirt extend to ±7500 / ±6800.
const BOUND = 5400;

// The airborne controller (glider, wingsuit, freefall) is deliberately
// NOT a physics body: pure transform math per frame, landed via analytic
// terrain sampling (exact height query, no tunneling) — the flight
// should feel authored, not simulated.
export function Airborne() {
  const group = useRef<THREE.Group>(null);
  const phase = useGameStore((s) => s.phase);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const [, getKeys] = useKeyboardControls();
  const { world, rapier } = useRapier();
  const ray = useMemo(
    () => new rapier.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0)),
    [rapier],
  );
  const state = useRef({
    pos: new THREE.Vector3(),
    heading: 0,
    velY: 0,
    forward: 24,
    // Armed: the controller holds live flight state. Armed once when an
    // aerial phase begins (sky spawn or F-redeploy), cleared on landing —
    // mid-air state switches must NEVER re-arm (that would teleport).
    armed: false,
    // After jumpsuit + F opened the glider, Shift is locked out until
    // released — otherwise the still-held key would flicker the dive
    // back on the next frame.
    canopyLock: false,
    // F is edge-detected; the ref also swallows the press that fired
    // deployGlide from the ground (it is still held on the first frame).
    fPressed: false,
    // The catch-flare clock (seconds since the canopy opened);
    // Infinity = idle. Lives in the main frame, so Esc holds it
    // mid-beat.
    flareT: Infinity,
    // Cosmetic attitude, eased toward the phase's pitch/bank targets.
    pitch: 0.12,
    bank: 0,
    // Seconds of deploy grace remaining (0 = none).
    graceT: 0,
    // Hold-Space dive blend (0..1), eased toward the held key in the
    // frame (DIVE). Reset on every arm — never on mid-air switches.
    dive: 0,
    // Hover brake blend (A3, HOVER_ATT) — gliding with S held.
    hover: 0,
    lastHud: { alt: -1, spd: -1 },
  });
  // Canopy sway spring (design §5.6): the wing lags and slightly
  // overshoots the steering tilt (WING_BANK), plus a slow idle
  // pendulum.
  const canopySway = useRef<THREE.Group>(null);
  const canopyDeploy = useRef<THREE.Group>(null);
  const sway = useRef({ roll: 0, vel: 0, t: 0, wing: 0, hover: 0 });
  // Canopy deploy scalar: 0 = folded at the pack, 1 = open at the
  // mount. `open` is the target state (the frame machine sets it from
  // the live phase); the scalar settles toward it in the cosmetic
  // frame — pause-safe, like the wingsuit inflation.
  const deploy = useRef({ s: 0, open: false });

  // Arm on entering an aerial phase unarmed (initial sky spawn and
  // F-redeploy alike) — runs before paint so the pilot never flashes at
  // the origin. Landing (phase grounded) disarms for the next deploy.
  useLayoutEffect(() => {
    const s = state.current;
    if (phase === "grounded") {
      s.armed = false;
      s.canopyLock = false;
      // The wind lines unmount with the aerial group, but the channel
      // never carries a stale blend into a future reader.
      playerTracking.dive = 0;
      return;
    }
    if (s.armed) return;
    const { glideStart, glideHeading, glideVelY } = useGameStore.getState();
    s.pos.copy(glideStart);
    s.heading = glideHeading;
    // One continuous velocity vector across the grounded→air hand-off:
    // the jump's live vertical momentum feeds the catch (the sink ease
    // decelerates it — no reset to 0), and the live run speed carries
    // as the starting forward speed (the run 8 IS the cruise — a
    // seamless hand-off by construction; the camera reads both
    // through playerTracking). The sky spawn starts from 0/0 and
    // builds to cruise over ~0.8 s — the opening beat.
    s.velY = glideVelY;
    s.forward = playerTracking.moveSpeed;
    s.graceT = DEPLOY_GRACE;
    // A fresh mount starts the dive blend from 0 — a Space still held
    // from the air re-eases in over the blend rate (no snap, and a
    // stale blend from the last flight never bleeds into this one).
    s.dive = 0;
    s.hover = 0;
    // Spawn and redeploy are canopy-opens too — play the catch flare.
    if (phase === "gliding") s.flareT = 0;
    s.lastHud.alt = -1;
    s.lastHud.spd = -1;
    // Consume the F press that fired deployGlide (character.tsx
    // edge-detects it) so the still-held key can't read as a fresh
    // canopy-close on the first airborne frame.
    s.fPressed = !!getKeys().glide;
    s.armed = true;
    // A fresh mount always opens from folded — sky spawn and F-redeploy
    // both play the unfurl.
    deploy.current = { s: 0, open: phase === "gliding" };
    if (group.current) {
      // Heading-frame attitude, set once per mount — the group only
      // remounts on this grounded→air transition, and Euler.set below
      // never touches the order: yaw about world-up first (YXZ), pitch
      // inside the heading frame. The default XYZ pitches about the
      // WORLD x-axis, so the prone belly-down read held only near
      // heading 0 — at ±90° the pilot lay belly-sideways, past that
      // face-up. YXZ points the chest down at every heading; at
      // heading 0 it is byte-identical to the shipped XYZ.
      group.current.rotation.order = "YXZ";
      group.current.position.copy(s.pos);
    }
  }, [phase, getKeys]);

  useFrame((_, delta) => {
    if (menuOpen || phase === "grounded" || !group.current) return;
    const s = state.current;
    const dt = Math.min(delta, 1 / 20);
    const input = getKeys();
    const store = useGameStore.getState();

    // World-jump respawn (behind the veil): snap to the spawn column
    // over the next world. Heading, speed and phase carry through —
    // momentum survives the ring (plan Task 5).
    if (store.jump.respawn) {
      s.pos.set(...WORLD.spawnPos);
      s.velY = Math.min(s.velY, -8);
      s.forward = Math.max(s.forward, 11);
      store.consumeRespawn();
    }

    // Deep-water reset (downhill-tracks Task 7): respawnToCheckpoint
    // wrote a fresh arm triple at the trail checkpoint and raised the
    // request — the armed frame consumes it once (the jump.respawn
    // pattern directly above, but this respawn never touches jump.*:
    // no veil; the HUD's water fade covers the beat). Snap to the
    // checkpoint and reset the blends like the arm effect does; the
    // landing check a few lines down touches the craft down on the
    // trail. When the reset fired from the GROUNDED frame the mount
    // armed through the effect instead — this consume is then an
    // idempotent re-write of the same triple.
    if (consumeReset()) {
      s.pos.copy(store.glideStart);
      s.heading = store.glideHeading;
      s.velY = store.glideVelY;
      // A fresh start on the trail, like the sky spawn: forward builds
      // from 0 to the falling cruise over the opening beat — a reset
      // never slings you along the trail.
      s.forward = 0;
      s.dive = 0;
      s.hover = 0;
      s.graceT = 0;
      s.flareT = Infinity;
    }

    // Held-mode state machine. Shift is a held mode (no edge detect):
    // holding it dives, releasing floats back. F toggles the canopy —
    // and wins over a still-held Shift (canopyLock until release).
    // One pass on a local `active` phase: a switch must not cost a
    // frame of motion, so the machine resolves the phase first and
    // the rest of the frame already integrates with the new targets.
    // At most one switch per frame; a Shift switch swallows a
    // coincident F edge to the next frame (s.fPressed is untouched —
    // shipped behavior).
    const shiftHeld = !!input.run;
    if (s.canopyLock && !shiftHeld) s.canopyLock = false;
    let active = phase;
    if (shiftHeld && !s.canopyLock && active !== "jumpsuit") {
      store.setAirPhase("jumpsuit");
      active = "jumpsuit";
    } else if (!shiftHeld && active === "jumpsuit") {
      store.setAirPhase("falling");
      active = "falling";
    } else {
      const pressed = !!input.glide;
      if (pressed && !s.fPressed) {
        if (active === "gliding") {
          store.setAirPhase("falling");
          active = "falling";
        } else {
          // Freefall or dive → canopy catches; live speed and sink ease
          // toward the glider's targets (no snap, no teleport).
          store.setAirPhase("gliding");
          active = "gliding";
          if (phase === "jumpsuit") s.canopyLock = true;
          s.flareT = 0;
        }
      }
      s.fPressed = pressed;
    }
    // The canopy follows the live phase — folded in freefall and the
    // dive, open while gliding; the cosmetic frame eases the scalar.
    deploy.current.open = active === "gliding";
    const tune = FLIGHT[active];

    // Hold-Space dive blend (DIVE): a held-key read like the hover gate
    // (no edge-detect, no lock) — a mid-air state switch keeps the
    // blend and re-composes against the new phase's targets, and Esc
    // freezes it (pause-safe, like every other live value here).
    s.dive +=
      ((input.jump ? 1 : 0) - s.dive) * (1 - Math.exp(-DIVE.blendK * dt));
    // The hover blend (A3, HOVER_ATT): eases in only while gliding
    // with S held — the same held-key read as the dive, so mid-air
    // switches and pauses compose the same way.
    s.hover +=
      ((active === "gliding" && input.backward ? 1 : 0) - s.hover) *
        (1 - Math.exp(-HOVER_ATT.blendK * dt));

    // Steering banks the wing's own left/right — the craft-relative
    // frame, at every camera yaw. A screen-relative mapping would have
    // to flip its sign exactly where the orbit view crosses the
    // craft's beam, and mid-hold that flip reads as the controls
    // reversing; the craft-relative turn is the one frame that can
    // never invert on the player. The trade is the standard
    // third-person free-look one: from a front-on view the veer
    // reads mirrored on screen. In the default chase view the camera
    // sits behind the craft, where the two frames coincide — the
    // shipped "camera-relative" feel. `turn` feeds the bank and wing
    // carve below, so the cosmetics lean into the actual veer.
    const turn = (input.leftward ? 1 : 0) - (input.rightward ? 1 : 0);
    s.heading += turn * tune.turnRate * dt;

    // The landing float samples the ground BEFORE the move (a second
    // surfaceHeight call — pure math, free; the surface is terrain, a
    // sky-island deck, or a world-0 landmark top — the bridge or the
    // bastion courtyard floats the glide the same way a meadow does).
    // The landing check below
    // keeps its own post-integration sample: never reuse this one
    // there (at −22 m/s a stale sample lands up to 1.1 m late).
    let forwardTarget = tune.forward;
    let sinkTarget = tune.sink;
    // The flare is the canopy's catch: it only lifts while the canopy
    // is open. Gated on the live phase, a quick F-close (or a
    // Shift-dive) within the flare window sheds the residual bump at
    // once — a folded wing produces no lift — and a double-tap reopen
    // restarts it fresh (flareT resets on open).
    let flareScale = 0;
    if (active === "gliding") {
      flareScale = 1;
      const above = s.pos.y - surfaceHeight(s.pos.x, s.pos.z, s.pos.y);
      if (above < FLOAT.altitude) {
        const u = 1 - above / FLOAT.altitude;
        forwardTarget = THREE.MathUtils.lerp(tune.forward, FLOAT.forward, u);
        sinkTarget = THREE.MathUtils.lerp(tune.sink, FLOAT.sink, u);
        // Inside the float the flare fades out — the float owns the
        // shallow approach (unscaled, the composed target could touch
        // −0.2 m/s at touchdown — a 0.2 m/s margin, too thin; scaled,
        // the target peaks at −1.5 at the band entry and eases to
        // −2.2 at touchdown, monotonic with ≥ 1.5 m/s of margin).
        flareScale = 1 - u;
      }
      // Hold S to hover — the stay-still beat (BotW's "pick your
      // spot"): the backward key brakes the cruise to a standstill.
      // Horizontal only — the canopy keeps sinking at the live
      // (float-composed) target, so a hover can ride all the way to
      // a soft touchdown. The gate composes AFTER the float so hover
      // wins on forward while the float's sink still applies; FLARE
      // is sink-only and rides along untouched. A held key read per
      // frame — no edge-detect, no lock: a mid-hover F or Shift state
      // switch just leaves this branch and the ease re-targets, and a
      // redeploy under a still-held S re-brakes from the live run
      // speed (no snap). The same forwardEase governs both ways —
      // 8 ↔ 0 in ~0.77 s (90%), a ~2.7 m stop distance — and the
      // heading steering above keeps working at zero speed: turn in
      // place to aim, release to depart on the new heading. The HUD
      // readout is s.forward (it shows the 0), and the camera's
      // speed-scaled smoothing clamps at its k-5 floor.
      if (input.backward) forwardTarget = 0;
    }

    // The wingsuit's ground-effect upswing (GROUND_EFFECT), composed
    // after the glide's float/hover and before the dive — the frame
    // order float → hover → ground effect → dive. Held-frame reads
    // like everything here: no edge-detect, no lock, Esc freezes it,
    // and the veil (store.jump.active) owns the frame while a world
    // jump plays. The speed gate rides the LIVE forward (the eased
    // s.forward, not the target), so the upswing is earned by real
    // speed, and the well's aperture stays diveable.
    if (
      active === "jumpsuit" &&
      s.forward > GROUND_EFFECT.forward &&
      !store.jump.active
    ) {
      const overPortalWell =
        Math.hypot(s.pos.x - RING.x, s.pos.z - RING.z) < RING.aperture;
      if (!overPortalWell) {
        const above = s.pos.y - surfaceHeight(s.pos.x, s.pos.z, s.pos.y);
        if (above < GROUND_EFFECT.altitude) {
          // Eased by proximity (FLOAT's u): 0 at the band's ceiling,
          // 1 at the deck — skimming deeper buys more upswing. The
          // blend toward the climb cap is monotonic in u and can never
          // lift the target past +3.5 m/s; the suit's sinkEase chase
          // (~1 s) smooths the band crossings both ways.
          const u = 1 - above / GROUND_EFFECT.altitude;
          sinkTarget += (GROUND_EFFECT.climb - sinkTarget) * u;
        }
      }
    }

    // The dive composes last (DIVE): an active Space-dive overrides the
    // glide's landing float — the player wants the bottom, not the
    // skim — and leaves the hover's zero forward alone. The cap keeps
    // every state on one committed dive line; the flare (sink-only,
    // ≤ +4) rides along but never outweighs a held dive.
    if (s.dive > 1e-3) {
      sinkTarget = Math.max(sinkTarget - DIVE.sink * s.dive, -DIVE.sinkMax);
    }

    // Authored flight: forward speed and vertical speed both ease
    // toward the current state's float-composed targets — gliding,
    // diving, and freefall feel like one continuous craft with three
    // settings. The sink target rides the catch flare while it is
    // active.
    s.forward +=
      (forwardTarget - s.forward) * Math.min(1, tune.forwardEase * dt);
    if (s.flareT < FLARE.time) s.flareT += dt;
    const flare =
      s.flareT < FLARE.time
        ? FLARE.lift *
          Math.sin((Math.PI * s.flareT) / FLARE.time) *
          flareScale
        : 0;
    s.velY +=
      (sinkTarget + flare - s.velY) * Math.min(1, tune.sinkEase * dt);

    const prevX = s.pos.x;
    const prevY = s.pos.y;
    const prevZ = s.pos.z;
    s.pos.x += Math.sin(s.heading) * s.forward * dt;
    s.pos.z += Math.cos(s.heading) * s.forward * dt;
    s.pos.y += s.velY * dt;

    // 1) Horizontal Bottom Portal Well at the lowest central chasm floor:
    //    diving or gliding down into the horizontal vortex (`y <= RING.y + 2.2`
    //    within `RING.aperture`) triggers the world jump!
    let jumpActive = store.jump.active;
    if (!jumpActive) {
      const distWell = Math.hypot(s.pos.x - RING.x, s.pos.z - RING.z);
      if (
        distWell < RING.aperture &&
        s.pos.y <= RING.y + 2.2 &&
        prevY >= RING.y - 12
      ) {
        store.beginWorldJump();
        jumpActive = true;
      }
    }

    // 2) 3D Rock Tunnel wall & ceiling containment + Sky-World rock hull & Mainland cliff deflection:
    if (!jumpActive) {
      const inTunnel = constrainFlightInTunnel(s.pos, s, dt);
      if (!inTunnel && !isInsideTunnelCutout(s.pos.x, s.pos.y, s.pos.z)) {
        constrainFlightAgainstSkyWorlds(
          s.pos,
          { x: prevX, y: prevY, z: prevZ },
          s,
        );
        const th = terrainHeight(s.pos.x, s.pos.z);
        // If horizontal motion drove sideways into a sheer mountain cliff face
        // (> 3.2 m below the cliff crest with steep >62° rock wall), slide cleanly
        // along the canyon wall instead of clipping into rock or snapping upward!
        if (s.pos.y < th - 3.2) {
          const eps = 2.0;
          const dhx =
            (terrainHeight(s.pos.x + eps, s.pos.z) -
              terrainHeight(s.pos.x - eps, s.pos.z)) /
            (2 * eps);
          const dhz =
            (terrainHeight(s.pos.x, s.pos.z + eps) -
              terrainHeight(s.pos.x, s.pos.z - eps)) /
            (2 * eps);
          const slopeLen = Math.hypot(dhx, dhz);
          if (slopeLen > 1.85) {
            // Outward horizontal normal pointing away from the rock face
            const nx = -dhx / slopeLen;
            const nz = -dhz / slopeLen;
            s.pos.x = prevX + nx * 1.4;
            s.pos.z = prevZ + nz * 1.4;
            const hx = Math.sin(s.heading);
            const hz = Math.cos(s.heading);
            const intoWall = hx * nx + hz * nz;
            if (intoWall < 0) {
              const tx = hx - intoWall * nx;
              const tz = hz - intoWall * nz;
              if (Math.hypot(tx, tz) > 1e-3) {
                const targetHeading = Math.atan2(tx, tz);
                let diff = targetHeading - s.heading;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                s.heading += diff * Math.min(1, 5.5 * dt);
              }
            }
          }
        }
      }
    }

    // Stay inside the rendered world (dome safety).
    // Skipped during a world jump: the veil owns the frame.
    if (!jumpActive) {
      s.pos.x = THREE.MathUtils.clamp(s.pos.x, -BOUND, BOUND);
      s.pos.z = THREE.MathUtils.clamp(s.pos.z, -BOUND, BOUND);
    }

    // Deploy grace countdown (see DEPLOY_GRACE).
    if (s.graceT > 0) s.graceT -= dt;

    // Analytic landing: exact surface query (terrain, 3D tunnel floor,
    // sky-island deck, or world-0 landmark top). Inside the horizontal
    // Bottom Portal Well aperture (`dist < RING.aperture`), skip ground
    // touchdown so the pilot drops straight into the vortex!
    if (!jumpActive) {
      const overPortalWell =
        Math.hypot(s.pos.x - RING.x, s.pos.z - RING.z) < RING.aperture;
      if (!overPortalWell) {
        const analytic = surfaceHeight(s.pos.x, s.pos.z, s.pos.y);
        Object.assign(ray.origin, {
          x: s.pos.x,
          y: s.pos.y + 0.35,
          z: s.pos.z,
        });
        const hit = world.castRay(ray, LANDING_CLEARANCE + 1.2, false);
        const collider = hit ? s.pos.y + 0.35 - hit.timeOfImpact : -Infinity;
        // Prefer the mesh the feet will actually stand on. Analytic is
        // the backup when a collider has not streamed in yet.
        const ground =
          collider > -1e5 && Math.abs(collider - analytic) < 4.5
            ? collider
            : Math.max(analytic, collider > -1e5 ? collider : analytic);
        // Deep-water reset (downhill-tracks Task 7): a splash into
        // deep water — the best available ground below the
        // deep-water threshold with the body at/below the sea
        // surface — re-arms the flight at the last trail checkpoint
        // instead of a seabed landing. The !overPortalWell guard
        // above keeps the well diveable; !jumpActive (this whole
        // block) keeps the veil's own respawn in charge. No
        // checkpoint yet (a boot freefall overshooting the island)
        // returns false — fall through to the shipped ditch-and-wade
        // landing below.
        if (
          ground < DEEP_WATER &&
          s.pos.y <= SEA_LEVEL &&
          store.respawnToCheckpoint()
        ) {
          return;
        }
        if (
          (s.pos.y - ground < LANDING_CLEARANCE || s.pos.y < ground + 0.35) &&
          !(s.graceT > 0 && s.velY > 0)
        ) {
          store.land(
            new THREE.Vector3(s.pos.x, ground + FOOT, s.pos.z),
            s.heading,
            new THREE.Vector3(
              Math.sin(s.heading) * s.forward,
              0,
              Math.cos(s.heading) * s.forward,
            ),
            // The live vertical speed is the impact strength the
            // grounded landing beats scale on (store.landingSink).
            s.velY,
          );
          return;
        }
      }
    }

    // Mirror for the camera rig (and its speed-scaled smoothing); HUD
    // values integer-throttled — the readout is the horizontal speed.
    // The dive blend feeds the wind-line VFX the same way — a
    // per-frame channel, never React state.
    playerTracking.pos.copy(s.pos);
    playerTracking.heading = s.heading;
    playerTracking.moveSpeed = s.forward;
    playerTracking.verticalSpeed = s.velY;
    playerTracking.dive = s.dive;
    // The eased cosmetic bank feeds the camera's roll fraction (A2) —
    // a per-frame channel like every one here, never React state.
    playerTracking.bank = s.bank;
    playerTracking.airborne = true;
    playerTracking.slide = 0;
    playerTracking.slideLean = 0;
    playerTracking.trickYaw = 0;
    playerTracking.trickPitch = 0;
    playerTracking.trickRoll = 0;
    playerTracking.grab = 0;
    const alt = Math.round(s.pos.y);
    const spd = Math.round(s.forward);
    if (alt !== s.lastHud.alt || spd !== s.lastHud.spd) {
      s.lastHud.alt = alt;
      s.lastHud.spd = spd;
      store.setHud(alt, spd);
    }

    group.current.position.copy(s.pos);
    // Cosmetic attitude: pitch and bank ease toward the state's targets
    // (k 8 ≈ 125 ms) — the canopy catch and the dive break read as
    // smooth transitions, never snaps. The dive's forward lean rides
    // the pitch target (DIVE.pitchMax caps the prone states just short
    // of a full head-down). Heading stays direct.
    const ease = 1 - Math.exp(-8 * dt);
    // The open beat (A3, CANOPY_CATCH above): the bell rides the
    // live deploy scalar, so ground redeploys (the arm resets it to
    // 0) and mid-air F-opens play it identically.
    const d = deploy.current;
    const openBeat = d.open ? d.s * (1 - d.s) * 4 : 0;
    const pitchTarget =
      Math.min(tune.pitch + DIVE.lean * s.dive, DIVE.pitchMax) -
      openBeat * CANOPY_CATCH.pitch -
      s.hover * HOVER_ATT.pitch;
    s.pitch += (pitchTarget - s.pitch) * ease;
    s.bank += (-turn * tune.bank - s.bank) * ease;
    // The wing's carve tilt: the same k-8-eased, turn-shaped target the
    // sway spring always chased (it read the body bank before) — the
    // carve keeps its lag/overshoot feel, now on the sail, never on
    // the body.
    sway.current.wing += (-turn * WING_BANK - sway.current.wing) * ease;
    // The hover pendulum rides the canopy spring (A3): the main
    // frame owns the blend, this frame only reads it.
    sway.current.hover = s.hover;
    group.current.rotation.set(s.pitch, s.heading, s.bank);
  });

  // Cosmetic canopy spring + deploy scalar — deliberately NOT gated on
  // menuOpen: while the pause menu is open the steering tilt is frozen
  // and the wing settles against it, then idles (design §5.6), and a
  // mid-fold or mid-open Esc completes the settle against its static
  // target (the wingsuit §4.5 pause rule), so resume never flashes.
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const s = sway.current;
    const d = deploy.current;
    if (!group.current || !canopySway.current || !canopyDeploy.current)
      return;
    // Deploy scalar: eased settle toward open (1) or closed (0). The
    // stow→mount drift carries the wing between the pack and its
    // flight mount while the scale fills it.
    d.s +=
      ((d.open ? 1 : 0) - d.s) *
      (1 - Math.exp(-(d.open ? CANOPY_OPEN_K : CANOPY_CLOSE_K) * dt));
    canopyDeploy.current.scale.setScalar(d.s);
    canopyDeploy.current.position.lerpVectors(CANOPY_STOW, CANOPY_MOUNT, d.s);
    // A plain Object3D flag: folded = zero draws, zero re-renders. The
    // constant JSX `visible={false}` only applies on mount, so it never
    // fights this write.
    canopyDeploy.current.visible = d.s > 0.01;
    s.t += dt;
    // The spring chases the steering tilt (written by the main frame),
    // not the body bank — the body barely leans, the wing carves. The
    // target still tracks turn input while the wing is folded, so an
    // F-reopen mid-carve deploys the sail already tilted into the turn.
    const target = s.wing;
    s.vel += ((target - s.roll) * 42 - s.vel * 8) * dt;
    s.roll += s.vel * dt;
    // A3 · the hover pendulum: while braking the sail swings a
    // little wider and slower than its idle — paying out slack.
    canopySway.current.rotation.z =
      s.roll +
      Math.sin(s.t * 0.55) * 0.02 +
      s.hover * Math.sin(s.t * HOVER_ATT.pendHz) * HOVER_ATT.pend;
    canopySway.current.rotation.x = Math.sin(s.t * 0.4) * 0.015;
  });

  if (phase === "grounded") return null;

  return (
    <group ref={group}>
      {/* The authored pilot: the pose follows the live game phase
          (freefall / gliding / jumpsuit poses inside; character.tsx
          mounts the grounded stride). */}
      <Pilot mode={phase} />
      {/* The wingsuit membranes mount only during the dive, as a sibling
          of the pilot (outside its sway wrapper, by design §1/§4.6);
          unmount destroys the inflation state, so every dive re-inflates. */}
      {phase === "jumpsuit" && <Wingsuit />}
      <WindLines phase={phase} />
      {/* The canopy stays mounted through every aerial phase: F-close
          folds it to the pack (~0.2 s), F-open unfurls it (~0.3 s) —
          one eased scalar, never a remount pop. `visible` starts
          false; the cosmetic frame owns it from the first tick. */}
      <group ref={canopyDeploy} visible={false}>
        <group ref={canopySway}>
          <Canopy />
        </group>
      </group>
    </group>
  );
}
