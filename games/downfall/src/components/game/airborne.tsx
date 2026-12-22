"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";

import { useGameStore, type AerialPhase } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { WORLD, terrainHeight } from "@/lib/terrain";
import { Pilot } from "./pilot";
import { Canopy } from "./canopy";
import { Wingsuit } from "./wingsuit";

// Flight tuning per aerial state (metres, seconds). Gliding keeps the
// shipped feel exactly; freefall and jumpsuit are new authored states.
//   forward / sink: the horizontal and vertical speed targets the live
//   values ease toward (min(1, k·dt) — never a snap);
//   turnRate: heading radians per second at full A/D input;
//   bank / pitch: cosmetic attitude targets (never physics).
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
    forward: 10,
    sink: -22,
    forwardEase: 1.2,
    sinkEase: 1.5,
    turnRate: 1.3,
    bank: 0.18,
    pitch: 0.28,
  },
  gliding: {
    forward: 24,
    sink: -8,
    forwardEase: 3.0,
    sinkEase: 1.6,
    turnRate: 1.1,
    bank: 0.30,
    pitch: 0.12,
  },
  jumpsuit: {
    forward: 36,
    sink: -13,
    forwardEase: 2.5,
    sinkEase: 2.0,
    turnRate: 1.45,
    bank: 0.72,
    pitch: 1.34,
  },
};

// Touch down when this close to the ground (all three states land the
// same way — falling is travel, never punishment).
const LANDING_CLEARANCE = 2;

// The airborne controller (glider, wingsuit, freefall) is deliberately
// NOT a physics body: pure transform math per frame, landed via analytic
// terrain sampling (exact height query, no tunneling) — the flight
// should feel authored, not simulated.
export function Airborne() {
  const group = useRef<THREE.Group>(null);
  const phase = useGameStore((s) => s.phase);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const [, getKeys] = useKeyboardControls();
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
    // Cosmetic attitude, eased toward the phase's pitch/bank targets.
    pitch: 0.12,
    bank: 0,
    lastHud: { alt: -1, spd: -1 },
  });
  // Canopy sway spring (design §5.6): the wing lags and slightly
  // overshoots the body bank, plus a slow idle pendulum.
  const canopySway = useRef<THREE.Group>(null);
  const sway = useRef({ roll: 0, vel: 0, t: 0 });

  // Arm on entering an aerial phase unarmed (initial sky spawn and
  // F-redeploy alike) — runs before paint so the pilot never flashes at
  // the origin. Landing (phase grounded) disarms for the next deploy.
  useLayoutEffect(() => {
    const s = state.current;
    if (phase === "grounded") {
      s.armed = false;
      s.canopyLock = false;
      return;
    }
    if (s.armed) return;
    const { glideStart, glideHeading } = useGameStore.getState();
    s.pos.copy(glideStart);
    s.heading = glideHeading;
    s.velY = 0;
    s.forward = FLIGHT[phase].forward;
    s.lastHud.alt = -1;
    s.lastHud.spd = -1;
    // Consume the F press that fired deployGlide (character.tsx
    // edge-detects it) so the still-held key can't read as a fresh
    // canopy-close on the first airborne frame.
    s.fPressed = !!getKeys().glide;
    s.armed = true;
    if (group.current) group.current.position.copy(s.pos);
  }, [phase, getKeys]);

  useFrame((_, delta) => {
    if (menuOpen || phase === "grounded" || !group.current) return;
    const s = state.current;
    const dt = Math.min(delta, 1 / 20);
    const input = getKeys();
    const store = useGameStore.getState();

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
        }
      }
      s.fPressed = pressed;
    }
    const tune = FLIGHT[active];

    // Steering is camera-relative: the camera trails the pilot, so
    // turning left/right rotates the heading within the view.
    const turn = (input.leftward ? 1 : 0) - (input.rightward ? 1 : 0);
    s.heading += turn * tune.turnRate * dt;

    // Authored flight: forward speed and vertical speed both ease
    // toward the current state's targets — gliding, diving, and
    // freefall feel like one continuous craft with three settings.
    s.forward += (tune.forward - s.forward) * Math.min(1, tune.forwardEase * dt);
    s.velY += (tune.sink - s.velY) * Math.min(1, tune.sinkEase * dt);

    s.pos.x += Math.sin(s.heading) * s.forward * dt;
    s.pos.z += Math.cos(s.heading) * s.forward * dt;
    s.pos.y += s.velY * dt;

    // Stay inside the collidable world — the heightfield collider only
    // spans WORLD.size; landing outside would drop the character into
    // the void.
    const bound = WORLD.size / 2 - 20;
    s.pos.x = THREE.MathUtils.clamp(s.pos.x, -bound, bound);
    s.pos.z = THREE.MathUtils.clamp(s.pos.z, -bound, bound);

    // Analytic landing: exact terrain query, no tunneling through
    // slopes — at the dt clamp even a −22 m/s freefall steps ≤ 1.1 m,
    // inside the 2 m clearance.
    const ground = terrainHeight(s.pos.x, s.pos.z);
    if (s.pos.y - ground < LANDING_CLEARANCE) {
      store.land(new THREE.Vector3(s.pos.x, ground + 1, s.pos.z));
      return;
    }

    // Mirror for the camera rig (and its speed-scaled smoothing); HUD
    // values integer-throttled — the readout is the horizontal speed.
    playerTracking.pos.copy(s.pos);
    playerTracking.moveSpeed = s.forward;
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
    // smooth transitions, never snaps. Heading stays direct.
    const ease = 1 - Math.exp(-8 * dt);
    s.pitch += (tune.pitch - s.pitch) * ease;
    s.bank += (-turn * tune.bank - s.bank) * ease;
    group.current.rotation.set(s.pitch, s.heading, s.bank);
  });

  // Cosmetic canopy spring — deliberately NOT gated on menuOpen: while
  // the pause menu is open the body bank is frozen and the wing settles
  // against it, then idles (design §5.6).
  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const s = sway.current;
    if (!group.current || !canopySway.current) return;
    s.t += dt;
    const target = group.current.rotation.z;
    s.vel += ((target - s.roll) * 42 - s.vel * 8) * dt;
    s.roll += s.vel * dt;
    canopySway.current.rotation.z = s.roll + Math.sin(s.t * 0.55) * 0.02;
    canopySway.current.rotation.x = Math.sin(s.t * 0.4) * 0.015;
  });

  if (phase === "grounded") return null;

  return (
    <group ref={group}>
      {/* The authored pilot: the pose follows the live game phase
          (freefall / gliding / jumpsuit poses inside, grounded stride
          when mounted under Ecctrl). */}
      <Pilot mode={phase} />
      {/* The wingsuit membranes mount only during the dive, as a sibling
          of the pilot (outside its sway wrapper, by design §1/§4.6);
          unmount destroys the inflation state, so every dive re-inflates. */}
      {phase === "jumpsuit" && <Wingsuit />}
      {/* The canopy mounts only while the glider is open — F-close
          unmounts it, F-open mounts it fresh (same pop as redeploy). */}
      {phase === "gliding" && (
        <group ref={canopySway} position={[0, 1.35, 0.3]}>
          <Canopy />
        </group>
      )}
    </group>
  );
}
