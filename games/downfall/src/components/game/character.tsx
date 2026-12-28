"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { useRapier } from "@react-three/rapier";
import * as THREE from "three";

import { cameraOrbit } from "@/lib/camera";
import { consumeReset } from "@/lib/checkpoint";
import { atWell, createProbe } from "@/lib/contact";
import { groundState, stepGround } from "@/lib/ground";
import { playerTracking } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { LandPuff } from "./land-puff";
import { Pilot } from "./pilot";
import { SurfWake } from "./surf-wake";
import { WadeRipples } from "./wade-ripples";

export function Character() {
  const phase = useGameStore((s) => s.phase);
  const { world, rapier } = useRapier();
  const probe = useMemo(() => createProbe({ world, rapier }), [world, rapier]);
  const [, getKeys] = useKeyboardControls();
  const visual = useRef<THREE.Group>(null);
  const motion = useRef<ReturnType<typeof groundState> | null>(null);
  const held = useRef({ jump: false, glide: false });

  useLayoutEffect(() => {
    if (phase !== "grounded" || !visual.current) return;
    const { landingPoint, landingHeading, landingVel } = useGameStore.getState();
    motion.current = groundState(landingPoint, landingHeading, landingVel);
    held.current = { jump: !!getKeys().jump, glide: !!getKeys().glide };
    visual.current.position.copy(landingPoint);
    visual.current.rotation.y = landingHeading;
    playerTracking.pos.copy(landingPoint);
    playerTracking.slide = playerTracking.slideLean = 0;
    playerTracking.trickYaw = playerTracking.trickPitch = 0;
    playerTracking.trickRoll = playerTracking.grab = 0;
    playerTracking.bank = 0;
    playerTracking.load = 0;
    playerTracking.impact = 0;
    playerTracking.airborne = false;
  }, [phase, getKeys]);

  useFrame((_, delta) => {
    const s = motion.current;
    const model = visual.current;
    const store = useGameStore.getState();
    if (!s || !model || store.phase !== "grounded") return;
    const keys = getKeys();
    const jump = keys.jump && !held.current.jump;
    const cut = !keys.jump && held.current.jump;
    const glide = keys.glide && !held.current.glide;
    held.current.jump = !!keys.jump;
    held.current.glide = !!keys.glide;
    if (store.menuOpen) return;

    if (jump) s.buffer = 0.14;
    if (cut && s.vy > 2.5) s.vy *= 0.45;
    const drive = {
      forward: Number(!!keys.forward) - Number(!!keys.backward),
      turn: Number(!!keys.leftward) - Number(!!keys.rightward),
      run: !!keys.run,
      yaw: -cameraOrbit.yaw,
    };

    const dt = Math.min(delta, 0.1);
    const steps = Math.ceil(dt * 90);
    for (let i = 0; i < steps; i++) {
      stepGround(s, probe, drive, dt / steps);
      if (atWell(s.pos)) break;
    }

    const speed = Math.hypot(s.vx, s.vz);
    const heading = speed > 0.8 ? Math.atan2(s.vx, s.vz) : s.heading;
    model.position.copy(s.pos);
    model.rotation.y = s.heading + s.trickYaw;
    model.rotation.x = s.trickPitch;
    playerTracking.pos.copy(s.pos);
    playerTracking.heading = heading;
    playerTracking.moveSpeed = speed;
    playerTracking.verticalSpeed = s.vy;
    playerTracking.impact = s.standing ? s.impact : 0;
    playerTracking.airborne = !s.standing;
    playerTracking.slide = s.blend;
    playerTracking.slideLean = s.lean;
    playerTracking.trickYaw = s.trickYaw;
    playerTracking.trickPitch = s.trickPitch;
    playerTracking.trickRoll = s.trickRoll;
    playerTracking.grab = s.grab;
    playerTracking.load = s.anticip > 0 ? 1 : 0;
    playerTracking.groundNx = probe.normal.x;
    playerTracking.groundNy = probe.normal.y;
    playerTracking.groundNz = probe.normal.z;

    if (atWell(s.pos)) {
      store.enterAir("falling", s.pos, heading, -4);
      store.beginWorldJump();
      return;
    }
    // Deep-water reset (downhill-tracks Task 7): stepGround requested
    // the soft reset (wading past the deep-water threshold) — hand it
    // to the store, which re-arms the flight at the last trail
    // checkpoint. AFTER the atWell gate above: the portal pit's world
    // jump always wins. The consume clears the request even under
    // the veil (the ring's own respawn owns that beat), and with no
    // checkpoint yet requestReset never fires — the shipped wade
    // stands.
    if (consumeReset() && !store.jump.active) {
      store.respawnToCheckpoint();
    }
    if (!s.standing) {
      if (glide) store.deployGlide(s.pos, heading, s.vy);
      else if (keys.run && s.clearance > 3.5 && s.coyote <= 0)
        store.enterAir("jumpsuit", s.pos, heading, s.vy);
      else if (s.clearance > 7.5 && s.vy < -7)
        store.enterAir("falling", s.pos, heading, s.vy);
    }
    const alt = Math.round(s.pos.y);
    const spd = Math.round(speed);
    if (alt !== store.altitude || spd !== store.speed) store.setHud(alt, spd);
  });

  if (phase !== "grounded") return null;
  return (
    <>
      <group ref={visual}>
        <Pilot mode="grounded" />
      </group>
      <SurfWake />
      <LandPuff />
      <WadeRipples />
    </>
  );
}
