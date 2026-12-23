"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { Ecctrl, type EcctrlHandle } from "ecctrl";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { surfaceHeight } from "@/lib/sky-islands";
import { Pilot } from "./pilot";

// Jump-'n'-run feel (seconds, m/s). ecctrl owns walking and running;
// every jump is authored here so the whole arc — takeoff, double jump,
// landing — is one coherent state machine with the forgiveness players
// expect from the genre:
//   coyote:  a press this soon after leaving the ground still counts
//            as a grounded takeoff (walking off a ledge forgives);
//   buffer:  a press this soon before touchdown fires the moment the
//            character stands, instead of vanishing mid-air;
//   cut*:    releasing Space while still rising cuts the ascent short —
//            a tap hops, holding soars (variable jump height).
const JUMP = {
  /** Takeoff velocity — also ecctrl's jumpVel: while the takeoff is
   * still inside the ground ray, ecctrl re-asserts it every frame. */
  vel: 7,
  /** The mid-air (double) jump, slightly softer than the takeoff —
   * except when pressed while still inside the ground ray, where
   * ecctrl re-asserts the takeoff velocity instead (an ultra-fast
   * double-tap reads a touch stronger; accepted). */
  doubleVel: 6,
  coyote: 0.12,
  buffer: 0.12,
  cutVel: 2.5,
  cutFactor: 0.45,
  cutWindow: 0.35,
} as const;
const MAX_JUMPS = 2;
/** Upward speed (m/s) that still counts as standing on the ground ray —
 * reached by slope-following motion and settled landings. Jumps are
 * excluded by the jumpActive window, not by this threshold. */
const STAND_VEL = 0.5;
/** ecctrl's jumpActive window per jump pulse: it suspends the float
 * spring's damping while the takeoff clears the ground ray (~0.1 s at
 * 7 m/s) and re-asserts the takeoff velocity until it does. */
const JUMP_PULSE_WINDOW = 0.2;

interface JumpState {
  /** Controller-local clock — advances only while unpaused. */
  t: number;
  /** Jumps spent since last standing (ground/coyote = 1, air = 2). */
  used: number;
  lastGroundedAt: number;
  lastJumpAt: number;
  /** Time of a press made while out of jumps — replayed on touchdown. */
  bufferedAt: number;
  cut: boolean;
  /** Last raw Space state, for press-edge detection. */
  prevKey: boolean;
  /** One-frame `jump` pulse fed to ecctrl (see JUMP_PULSE_WINDOW). */
  pulse: boolean;
}

// Applies a jump: takes off at `vel`, preserving horizontal momentum,
// and pulses ecctrl's jump input so its jumpActive window covers the
// trip through the ground ray.
function takeoff(handle: EcctrlHandle, s: JumpState, vel: number) {
  s.lastJumpAt = s.t;
  s.cut = false;
  s.bufferedAt = -1;
  const v = handle.currLinVel;
  handle.body.setLinvel({ x: v.x, y: vel, z: v.z }, true);
  s.pulse = true;
}

export function Character() {
  const ecctrl = useRef<EcctrlHandle>(null);
  // Camera follow reads this zero-offset group, not handle.currPos:
  // r3f-rapier interpolates the RENDERED body transform between the
  // fixed 1/60 physics steps, so the camera pans at full frame rate.
  // Raw currPos stair-steps at 60 Hz — and the unfiltered lookAt turned
  // each step into a visible camera twitch, smearing the whole world
  // while walking on displays faster than 60 Hz.
  const visual = useRef<THREE.Group>(null);
  const phase = useGameStore((s) => s.phase);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const landingPoint = useGameStore((s) => s.landingPoint);
  const [, getKeys] = useKeyboardControls();
  const glidePressed = useRef(false);
  const lastHud = useRef({ alt: -1, spd: -1 });
  const jump = useRef<JumpState>({
    t: 0,
    used: 0,
    lastGroundedAt: 0,
    lastJumpAt: -1,
    bufferedAt: -1,
    cut: false,
    prevKey: false,
    pulse: false,
  });
  // ecctrl v2 reads no keyboard of its own — input reaches the
  // controller only through setMovement. One scratch object, reused:
  // setMovement copies the fields, so the frame loop stays
  // allocation-free.
  const movement = useRef({
    forward: false,
    backward: false,
    leftward: false,
    rightward: false,
    run: false,
    jump: false,
  });

  // Fresh jump budget on every grounded mount (landing from a glide) —
  // and swallow a Space still held from the air, so it can't read as a
  // fresh press on the first frame.
  useLayoutEffect(() => {
    if (phase !== "grounded") return;
    const s = jump.current;
    s.t = 0;
    s.used = 0;
    s.lastGroundedAt = 0;
    s.lastJumpAt = -1;
    s.bufferedAt = -1;
    s.cut = false;
    s.pulse = false;
    s.prevKey = !!getKeys().jump;
  }, [phase, getKeys]);

  useFrame((_, delta) => {
    const handle = ecctrl.current;
    if (menuOpen) {
      // The edge detector stays synced while paused: keys pressed or
      // released during the menu must never read as a fresh press (or
      // a swallowed one) on the first frame back.
      jump.current.prevKey = !!getKeys().jump;
      return;
    }
    if (phase !== "grounded" || !handle) return;
    const dt = Math.min(delta, 1 / 20);
    const s = jump.current;
    s.t += dt;
    const keys = getKeys();

    // Standing = ground ray hit and not rising through it. A descending
    // character inside the ray zone already counts, so the budget
    // returns a hair before touchdown — exactly when a buffered press
    // wants to fire. Climbing counts too (its upward speed follows the
    // terrain, it is not a jump): the only ascent that blocks standing
    // is one of our own takeoffs, which is exactly what ecctrl's
    // jumpActive window marks.
    const standing =
      handle.isOnGround &&
      (handle.verticalSpeed <= STAND_VEL || !handle.jumpActive);
    if (standing) {
      s.used = 0;
      s.lastGroundedAt = s.t;
    }

    const edge = !!keys.jump && !s.prevKey;
    if (edge) {
      if (standing || (s.used === 0 && s.t - s.lastGroundedAt <= JUMP.coyote)) {
        // Grounded takeoff — coyote covers the just-left-the-ledge case.
        s.used = 1;
        takeoff(handle, s, JUMP.vel);
      } else if (s.used < MAX_JUMPS) {
        // The double jump. A fall counts too: off a ledge without a
        // jump, the first mid-air press is the air jump.
        s.used = MAX_JUMPS;
        takeoff(handle, s, JUMP.doubleVel);
      } else {
        // Out of jumps — buffer the press for touchdown.
        s.bufferedAt = s.t;
      }
    } else if (
      standing &&
      s.bufferedAt >= 0 &&
      s.t - s.bufferedAt <= JUMP.buffer
    ) {
      // The buffered press replays as a grounded takeoff.
      s.bufferedAt = -1;
      s.used = 1;
      takeoff(handle, s, JUMP.vel);
    }

    // Variable jump height: release while rising cuts the ascent (once
    // per jump, only while it was this jump that lifted the character).
    if (
      !keys.jump &&
      s.prevKey &&
      !s.cut &&
      handle.verticalSpeed > JUMP.cutVel &&
      s.t - s.lastJumpAt <= JUMP.cutWindow
    ) {
      s.cut = true;
      const v = handle.currLinVel;
      handle.body.setLinvel(
        { x: v.x, y: v.y * JUMP.cutFactor, z: v.z },
        true,
      );
    }
    s.prevKey = !!keys.jump;

    // Bridge the keyboard into ecctrl: movement bits straight from the
    // keymap, the jump bit as the takeoff pulse (never the held key —
    // every jump, including the buffered one, is exactly one edge).
    const m = movement.current;
    m.forward = !!keys.forward;
    m.backward = !!keys.backward;
    m.leftward = !!keys.leftward;
    m.rightward = !!keys.rightward;
    m.run = !!keys.run;
    m.jump = s.pulse;
    s.pulse = false;
    handle.setMovement(m);

    // Mirror the live position into the shared tracking object for the
    // camera rig and the pilot's pose blend — the RENDERED (interpolated)
    // body transform, so the follow pans without the physics stair-step.
    if (visual.current) visual.current.getWorldPosition(playerTracking.pos);
    else playerTracking.pos.copy(handle.currPos);
    playerTracking.moveSpeed = handle.moveSpeed;
    playerTracking.verticalSpeed = handle.verticalSpeed;
    playerTracking.airborne = !standing;

    // HUD values, integer-throttled (no per-frame renders).
    const alt = Math.round(handle.currPos.y);
    const spd = Math.round(handle.moveSpeed);
    if (alt !== lastHud.current.alt || spd !== lastHud.current.spd) {
      lastHud.current.alt = alt;
      lastHud.current.spd = spd;
      useGameStore.getState().setHud(alt, spd);
    }

    // Grounded → air rules (design §3.1): leaving the ground without a
    // glide deploy picks the aerial state from how you left. The
    // analytic surface is the same one the airborne landing check
    // samples — terrain, a sky-island deck, or a world-0 landmark
    // top — so a deck edge or a bridge abutment behaves exactly like
    // a cliff edge, and a hop on the bridge deck reads the few
    // metres of air it really is, not the chasm below it. Ordered
    // jumpsuit-first: a Shift-held
    // exit dives, it does not freefall. The F check below runs last,
    // so a coincident F press still wins the frame (deploy beats both
    // rules — final precedence, shipped semantics).
    //   Shift held + > 3.5 m of air: the suit is the committed way
    //     down (a flat single jump apexes at ≈ 2.5 m — never; a flat
    //     double jump apexes at ≈ 4.3 m — it engages, spec-conformant);
    //   > 6 m of air and sinking faster than −6 m/s: auto-fall. The
    //     vertical-speed gate keeps the rule off walkable slopes (a
    //     standing character never sinks) and lets the coyote/air
    //     jump rescue a step-off for its whole 0.12 s window — the
    //     fall only commits after ~0.6 s, ≈ 1.8 m into the drop.
    if (!standing) {
      const ground = surfaceHeight(
        handle.currPos.x,
        handle.currPos.z,
        handle.currPos.y,
      );
      const above = handle.currPos.y - ground;
      if (above > 3.5 && keys.run) {
        const euler = new THREE.Euler().setFromQuaternion(handle.currQuat);
        useGameStore
          .getState()
          .enterAir("jumpsuit", handle.currPos, euler.y, handle.currLinVel.y);
      } else if (above > 6 && handle.verticalSpeed < -6) {
        const euler = new THREE.Euler().setFromQuaternion(handle.currQuat);
        useGameStore
          .getState()
          .enterAir("falling", handle.currPos, euler.y, handle.currLinVel.y);
      }
    }

    // F while airborne re-opens the canopy (edge-detected). "Airborne"
    // is the same standing definition: rising through the ground ray
    // after a jump counts, so jump + F deploys the canopy at once. The
    // live position and velocity ride along — the wing catches the arc
    // the character is already in (no height offset, no snap; the
    // store clones the position).
    const pressed = !!keys.glide;
    if (pressed && !glidePressed.current && !standing) {
      const euler = new THREE.Euler().setFromQuaternion(handle.currQuat);
      useGameStore
        .getState()
        .deployGlide(handle.currPos, euler.y, handle.currLinVel.y);
    }
    glidePressed.current = pressed;
  });

  if (phase !== "grounded") return null;

  return (
    <Ecctrl
      ref={ecctrl}
      position={[landingPoint.x, landingPoint.y, landingPoint.z]}
      maxWalkVel={4.5}
      maxRunVel={8}
      jumpVel={JUMP.vel}
      // The jumpActive window per takeoff pulse (see JUMP_PULSE_WINDOW).
      jumpDuration={JUMP_PULSE_WINDOW}
      // Air steering authority, as a fraction of ground acceleration —
      // the default 0.1 reads sluggish mid-jump; 0.35 steers like a
      // jump-'n'-run while falls keep their momentum.
      airDragFactor={0.35}
      enableToggleRun={false}
      enable={!menuOpen}
    >
      {/* The authored pilot: faces +z — ecctrl's autoBalance yaws the
          body's +z along movement and children inherit it. The identity
          wrapper is the camera's follow source: its world transform is
          r3f-rapier's interpolated body transform. */}
      <group ref={visual}>
        <Pilot mode="grounded" />
      </group>
    </Ecctrl>
  );
}
