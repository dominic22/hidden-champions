"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { WORLD, terrainHeight } from "@/lib/terrain";
import { Pilot } from "./pilot";
import { Canopy } from "./canopy";

// Glide tuning (metres, seconds).
const GLIDE = {
  forwardSpeed: 24,
  terminalVel: -8,
  // How quickly the vertical speed eases toward terminal velocity.
  verticalEase: 1.6,
  turnRate: 1.1,
  // Touch down when this close to the ground.
  landingClearance: 2,
} as const;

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
    lastHud: { alt: -1, spd: -1 },
  });
  // Canopy sway spring (design §5.6): the wing lags and slightly
  // overshoots the body bank, plus a slow idle pendulum.
  const canopySway = useRef<THREE.Group>(null);
  const sway = useRef({ roll: 0, vel: 0, t: 0 });

  // Re-arm on every deploy (initial sky spawn and F-redeploy alike). Runs
  // before paint so the glider never flashes at the origin.
  useLayoutEffect(() => {
    if (phase !== "gliding") return;
    const s = state.current;
    const { glideStart, glideHeading } = useGameStore.getState();
    s.pos.copy(glideStart);
    s.heading = glideHeading;
    s.velY = 0;
    s.lastHud.alt = -1;
    s.lastHud.spd = -1;
    if (group.current) group.current.position.copy(s.pos);
  }, [phase]);

  useFrame((_, delta) => {
    if (menuOpen || phase !== "gliding" || !group.current) return;
    const s = state.current;
    const dt = Math.min(delta, 1 / 20);
    const input = getKeys();

    // Steering is camera-relative: the camera trails the glider, so turning
    // left/right rotates the heading within the view.
    const turn = (input.leftward ? 1 : 0) - (input.rightward ? 1 : 0);
    s.heading += turn * GLIDE.turnRate * dt;

    // Damped gravity: vertical speed eases toward terminal velocity — a
    // glide, never a free fall.
    s.velY += (GLIDE.terminalVel - s.velY) * Math.min(1, GLIDE.verticalEase * dt);

    // Constant forward momentum along the heading.
    s.pos.x += Math.sin(s.heading) * GLIDE.forwardSpeed * dt;
    s.pos.z += Math.cos(s.heading) * GLIDE.forwardSpeed * dt;
    s.pos.y += s.velY * dt;

    // Stay inside the collidable world — the heightfield collider only
    // spans WORLD.size; landing outside would drop the character into
    // the void.
    const bound = WORLD.size / 2 - 20;
    s.pos.x = THREE.MathUtils.clamp(s.pos.x, -bound, bound);
    s.pos.z = THREE.MathUtils.clamp(s.pos.z, -bound, bound);

    // Analytic landing: exact terrain query, no tunneling through slopes.
    const ground = terrainHeight(s.pos.x, s.pos.z);
    if (s.pos.y - ground < GLIDE.landingClearance) {
      useGameStore
        .getState()
        .land(new THREE.Vector3(s.pos.x, ground + 1, s.pos.z));
      return;
    }

    // Mirror for the camera rig; HUD values integer-throttled.
    playerTracking.pos.copy(s.pos);
    const alt = Math.round(s.pos.y);
    const spd = Math.round(GLIDE.forwardSpeed);
    if (alt !== s.lastHud.alt || spd !== s.lastHud.spd) {
      s.lastHud.alt = alt;
      s.lastHud.spd = spd;
      useGameStore.getState().setHud(alt, spd);
    }

    group.current.position.copy(s.pos);
    // Slight nose-down pitch; bank into the turn.
    group.current.rotation.set(0.12, s.heading, -turn * 0.3);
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

  if (phase !== "gliding") return null;

  return (
    <group ref={group}>
      {/* The authored pilot hangs here in its gliding pose; its pendulum
          sway lives inside the Pilot component, in a child group of this
          root (the root's rotation is overwritten every frame above). */}
      <Pilot mode="gliding" />
      {/* The authored canopy: arc wing, cells, lines. The sway group is a
          child of this root (the root's rotation is overwritten every
          frame above); the spring in the frame loop lags the body bank. */}
      <group ref={canopySway} position={[0, 1.35, 0.3]}>
        <Canopy />
      </group>
    </group>
  );
}
