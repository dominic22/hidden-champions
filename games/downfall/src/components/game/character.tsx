"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { Ecctrl, type EcctrlHandle } from "ecctrl";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { SEA_LEVEL } from "@/lib/terrain";
import { surfaceHeight } from "@/lib/sky-islands";
import { activeSlideTuning } from "@/lib/slide";
import { RING } from "@/lib/worlds";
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

// The horizontal speed (m/s) under which a grounded→air hand-off
// reads as standing: far under the 4.5 walk cruise, over the yaw
// spring's settle jitter — slower than this and a velocity direction
// is noise, not a line to catch.
const HANDOFF_MIN_SPEED = 1;

// Module-scope scratch (the frame loop stays allocation-free by
// convention); the hand-off fires once per jump-off, never per frame.
const handoffEuler = new THREE.Euler();

// The heading (radians) every grounded→air hand-off deploys along: the
// live horizontal velocity's direction — the arc the wing actually
// catches — with the body's facing as the standing fallback. The body
// yaw is the wrong default in motion: ecctrl only springs it toward the
// move direction (autoBalanceSpringOnY, a lagging torque spring, ~0.25 s
// per radian), so a hand-off inside the spring's catch-up — mid-turn, or
// the first steps of a run — captured a stale yaw and the canopy opened
// veering off the line the character was already moving along (the
// "opens to the left instead of straight forward" report). atan2(v.x,
// v.z) is the flight convention's own mapping (heading 0 → +z, π/2 →
// +x), so the handed-off speed, sink, and heading are one continuous
// velocity vector.
function handoffHeading(handle: EcctrlHandle): number {
  const v = handle.currLinVel;
  if (Math.hypot(v.x, v.z) < HANDOFF_MIN_SPEED)
    return handoffEuler.setFromQuaternion(handle.currQuat).y;
  return Math.atan2(v.x, v.z);
}

// Wrap an angle to (−π, π] — the slide's heading chases the fall
// line and the pilot-facing offset by the short way around (the
// airborne controller's own while-loop pattern).
function wrapAngle(a: number) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// The slope slide (plan .opencode/plans/downfall-slope-slide/): an
// authored sub-state INSIDE the grounded phase — no fifth store
// phase, no key, no stance. Steepness plus downhill momentum ease
// the stride into a carving slide (the Journey sand-surf feel: the
// terrain is the invitation, the movement just continues).
interface SlideState {
  /** 0..1 eased in/out by `blendIn`/`blendOut` — the lerp weight of
   *  the velocity assert, so the transition IS the blend: nothing
   *  ever snaps (if you can see the moment it starts, it's wrong). */
  blend: number;
  /** The slide's travel heading (radians, the flight convention:
   *  0 → +z, π/2 → +x), chased toward the fall line + carve. */
  heading: number;
  /** Eased horizontal speed target (m/s), terrain-scaled. */
  speed: number;
  /** Eased carve bank (−1..1, into-the-turn sign, glide convention). */
  lean: number;
  /** The eased yaw offset on the `visual` group — the pilot's carve
   *  facing, returned to 0 as the slide fades. */
  face: number;
}

// Module-scope scratch (the frame loop stays allocation-free by
// convention — Rapier's `linvel()` return is the one per-frame
// allocation while sliding, accepted).
const DOWNHILL = new THREE.Vector3();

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
  const landingHeading = useGameStore((s) => s.landingHeading);
  const [, getKeys] = useKeyboardControls();
  const glidePressed = useRef(false);
  const lastHud = useRef({ alt: -1, spd: -1 });
  // Armed on every grounded mount, consumed on the first frame: the
  // landing's carried momentum applies once per mount. It cannot
  // apply in the phase effect itself — r3f-rapier creates the rigid
  // body in a passive effect, after every layout effect, so the
  // body only exists by the first useFrame (ecctrl's own loop
  // guards on the same fact, line 901 of its dist).
  const carryPending = useRef(false);
  const slide = useRef<SlideState>({
    blend: 0,
    heading: 0,
    speed: 0,
    lean: 0,
    face: 0,
  });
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
    carryPending.current = true;
    // Slide reset: every grounded mount starts as a walk — a
    // portal-well dive taken mid-slide must not mount the next
    // world asserting a stale heading/speed (the exact lurch the
    // blend detector forbids). The channels are module-scope, so
    // they zero here too; the `visual` group is fresh per mount.
    slide.current.blend = 0;
    slide.current.heading = 0;
    slide.current.speed = 0;
    slide.current.lean = 0;
    slide.current.face = 0;
    playerTracking.slide = 0;
    playerTracking.slideLean = 0;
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

    // The landing's momentum carry, one shot per mount (see
    // carryPending): the flight's horizontal velocity at touchdown
    // continues into the grounded body instead of stopping dead —
    // clamped to the world's slide top speed so no carry can outrun
    // the land (the dive's cruise is far past it). y stays 0: the
    // fresh body has taken no physics step yet, so this preserves
    // its live (zero) vertical velocity and the mount's short fall
    // to the surface.
    if (carryPending.current) {
      carryPending.current = false;
      const vel = useGameStore.getState().landingVel;
      const len = Math.hypot(vel.x, vel.z);
      if (len > 0) {
        const clamp = Math.min(1, activeSlideTuning().topSpeed / len);
        handle.body.setLinvel(
          { x: vel.x * clamp, y: 0, z: vel.z * clamp },
          true,
        );
      }
    }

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
    // Mid-slide (blend past half) the move bits read as zero: ecctrl's
    // camera-relative walk impulses would fight the carve, and its yaw
    // target stays continuous through the swap (lastInputDir holds the
    // last real input direction). One frame of lag on the threshold —
    // invisible, like the rest of the blend.
    const sliding = slide.current.blend > 0.5;
    const m = movement.current;
    m.forward = !sliding && !!keys.forward;
    m.backward = !sliding && !!keys.backward;
    m.leftward = !sliding && !!keys.leftward;
    m.rightward = !sliding && !!keys.rightward;
    m.run = !sliding && !!keys.run;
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

    // --- The slope slide (see SlideState above) ---------------------
    // Sampled from the PHYSICS contact (standNormal /
    // actualSlopeAngle — the true facet normal under the capsule),
    // never a finite difference of the analytic surface: cuboid
    // deck/POI tops read flat, so no slide and no flicker at rect
    // edges. The assert below reads the LIVE body velocity
    // (post-impulse): its y carries the float spring, gravity, and
    // every JUMP write — never substitute handle.currLinVel here
    // (ecctrl captures that at its own frame start; the stale y
    // would cancel all of the vertical work).
    const tune = activeSlideTuning();
    const sl = slide.current;
    const lv = handle.body.linvel();
    const hSpeed = Math.hypot(lv.x, lv.z);
    const steep = handle.actualSlopeAngle;
    DOWNHILL.set(handle.standNormal.x, 0, handle.standNormal.z);
    const downOk = DOWNHILL.lengthSq() > 1e-6;
    if (downOk) DOWNHILL.normalize();
    // Entry: steep terrain plus momentum pointed downhill — a
    // standstill on a steep slope never slides, and a
    // backward-uphill walk never triggers. Exit: hysteresis below
    // exitAngle (the 5° band absorbs the terrain chords' facet
    // flips), momentum faded, off the ground ray, or at the
    // waterline — the slide eases into the existing waist-deep
    // wading. Between the gates (still standing, momentum held) the
    // slide keeps what it has: sticky by design.
    const entry =
      standing &&
      downOk &&
      steep > tune.enterAngle &&
      hSpeed > tune.minSpeed &&
      lv.x * DOWNHILL.x + lv.z * DOWNHILL.z > 0;
    const exit =
      !standing ||
      !downOk ||
      steep < tune.exitAngle ||
      hSpeed < tune.exitSpeed ||
      handle.currPos.y < SEA_LEVEL + 0.5;
    const target = exit ? 0 : entry || sl.blend > 0.01 ? 1 : 0;
    if (target === 1 && sl.blend < 0.02) {
      // Fresh entry seeds heading and speed from the live motion:
      // the ease-in fades from EXACTLY where the walk is, never a
      // direction yank.
      sl.heading = Math.atan2(lv.x, lv.z);
      sl.speed = hSpeed;
    }
    sl.blend +=
      (target - sl.blend) *
      (1 - Math.exp(-(target ? tune.blendIn : tune.blendOut) * dt));
    if (sl.blend > 0.0001) {
      // The carve: A/D steer the slide's own left/right (the glide's
      // craft-relative convention — it can never invert at a camera
      // yaw), the fall line pulls the heading back downhill while
      // standing (off a lip the heading keeps the momentum line —
      // the stale normal must not steer), and speed answers
      // steepness. Carving past the fall line's beam bleeds
      // momentum (the downhill dot, floored at 0.15): momentum, not
      // direction — an over-carve slows into the exit blend-out, it
      // never reverses or stops. S is a mild check (target ~65% of
      // the terrain's speed), never a brake.
      const turn = (keys.leftward ? 1 : 0) - (keys.rightward ? 1 : 0);
      if (standing) {
        const fall = Math.atan2(DOWNHILL.x, DOWNHILL.z);
        sl.heading +=
          wrapAngle(fall - sl.heading) * Math.min(1, tune.alignRate * dt);
      }
      sl.heading += turn * tune.carveRate * dt;
      const steepFactor = THREE.MathUtils.clamp(
        (steep - tune.exitAngle) / (tune.fullAngle - tune.exitAngle),
        0,
        1,
      );
      const downhill = Math.max(
        0.15,
        Math.sin(sl.heading) * DOWNHILL.x + Math.cos(sl.heading) * DOWNHILL.z,
      );
      let speedTarget = tune.topSpeed * steepFactor * downhill;
      if (keys.backward) speedTarget *= 1 - tune.checkFactor;
      sl.speed += (speedTarget - sl.speed) * (1 - Math.exp(-tune.accelK * dt));
      // The assert: horizontal lerped toward the slide velocity by
      // the blend, live y preserved — at blend → 0 it converges to
      // the live walk velocity, at blend → 1 to the slide, so the
      // ease IS the transition; nothing snaps. Jump frames need no
      // special casing: takeoff/cut/ecctrl's impulse own the
      // vertical, and the horizontal is preserved on both sides of
      // every one of their writes.
      const sx = Math.sin(sl.heading) * sl.speed;
      const sz = Math.cos(sl.heading) * sl.speed;
      const bx = lv.x + (sx - lv.x) * sl.blend;
      const bz = lv.z + (sz - lv.z) * sl.blend;
      handle.body.setLinvel({ x: bx, y: lv.y, z: bz }, true);
      sl.lean += (-turn - sl.lean) * (1 - Math.exp(-10 * dt));
      // Channels: the pilot's pose blend, the carve bank, and the
      // true slide speed for the camera and the pilot (the mirror's
      // handle.moveSpeed above is one frame stale — and the
      // airborne re-arm seeds its forward speed from moveSpeed, so
      // a lip hand-off keeps the slide's pace).
      playerTracking.slide = sl.blend;
      playerTracking.slideLean = sl.lean;
      if (sl.blend > 0.01) playerTracking.moveSpeed = Math.hypot(bx, bz);
    } else if (playerTracking.slide !== 0 || playerTracking.slideLean !== 0) {
      playerTracking.slide = 0;
      playerTracking.slideLean = 0;
    }
    // Facing: the pilot carves — an eased yaw offset on the visual
    // group (the camera reads its POSITION, never its rotation; the
    // physics yaw stays autoBalance's). Fades back to 0 after the
    // slide ends.
    if (visual.current && (sl.blend > 0.0001 || Math.abs(sl.face) > 1e-4)) {
      const bodyYaw = handoffEuler.setFromQuaternion(handle.currQuat).y;
      const wantFace =
        sl.blend > 0.01 ? wrapAngle(sl.heading - bodyYaw) : 0;
      sl.face += wrapAngle(wantFace - sl.face) * (1 - Math.exp(-8 * dt));
      visual.current.rotation.y = sl.face;
    }

    // Grounded entry into the Horizontal Bottom Portal Well:
    // walking or jumping off the Bottom Sanctuary rim into the glowing
    // ground vortex immediately hands off to air and triggers the world jump!
    const liveStore = useGameStore.getState();
    if (
      !liveStore.jump.active &&
      Math.hypot(handle.currPos.x - RING.x, handle.currPos.z - RING.z) <
        RING.aperture - 0.6 &&
      handle.currPos.y <= RING.y + 2.4
    ) {
      liveStore.enterAir(
        "falling",
        handle.currPos,
        handoffHeading(handle),
        Math.min(handle.currLinVel.y, -4),
      );
      liveStore.beginWorldJump();
      return;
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
    //   (The slide's slope-following descents keep `standing` true
    //   and `above` at the float spring's height, so neither gate
    //   fires mid-slope — only a genuine lip reads the air these
    //   rules want.)
    if (!standing) {
      const ground = surfaceHeight(
        handle.currPos.x,
        handle.currPos.z,
        handle.currPos.y,
      );
      const above = handle.currPos.y - ground;
      if (above > 3.5 && keys.run) {
        useGameStore
          .getState()
          .enterAir(
            "jumpsuit",
            handle.currPos,
            handoffHeading(handle),
            handle.currLinVel.y,
          );
      } else if (above > 6 && handle.verticalSpeed < -6) {
        useGameStore
          .getState()
          .enterAir(
            "falling",
            handle.currPos,
            handoffHeading(handle),
            handle.currLinVel.y,
          );
      }
    }

    // F while airborne re-opens the canopy (edge-detected). "Airborne"
    // is the same standing definition: rising through the ground ray
    // after a jump counts, so jump + F deploys the canopy at once. The
    // live position and velocity ride along — the wing catches the arc
    // the character is already in, heading included (handoffHeading:
    // the velocity's own direction, so the canopy opens straight down
    // the line, never off to the side of it; no height offset, no
    // snap; the store clones the position).
    const pressed = !!keys.glide;
    if (pressed && !glidePressed.current && !standing) {
      useGameStore
        .getState()
        .deployGlide(
          handle.currPos,
          handoffHeading(handle),
          handle.currLinVel.y,
        );
    }
    glidePressed.current = pressed;
  });

  if (phase !== "grounded") return null;

  return (
    <Ecctrl
      ref={ecctrl}
      position={[landingPoint.x, landingPoint.y, landingPoint.z]}
      // The mount carries the flight's heading (store.land wrote it):
      // the component returns null unless grounded, so every landing
      // builds a FRESH rigid body — and a fresh body mounts at
      // identity, facing world +z, up to 180° off the line the camera
      // still looks along. That reset both popped the pilot's facing
      // at touchdown and left handoffHeading's standing fallback (the
      // body yaw) pointing sideways for a quick jump+F redeploy — the
      // canopy then opened off at an angle instead of straight down
      // the line.
      rotation={[0, landingHeading, 0]}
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
