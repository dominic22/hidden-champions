"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { Ecctrl, type EcctrlHandle } from "ecctrl";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { Pilot } from "./pilot";

export function Character() {
  const ecctrl = useRef<EcctrlHandle>(null);
  const phase = useGameStore((s) => s.phase);
  const menuOpen = useGameStore((s) => s.menuOpen);
  const landingPoint = useGameStore((s) => s.landingPoint);
  const [, getKeys] = useKeyboardControls();
  const glidePressed = useRef(false);
  const lastHud = useRef({ alt: -1, spd: -1 });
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

  useFrame(() => {
    const handle = ecctrl.current;
    if (menuOpen || phase !== "grounded" || !handle) return;
    const keys = getKeys();

    // Bridge the keyboard (drei keymap names) into the controller.
    const m = movement.current;
    m.forward = !!keys.forward;
    m.backward = !!keys.backward;
    m.leftward = !!keys.leftward;
    m.rightward = !!keys.rightward;
    m.run = !!keys.run;
    m.jump = !!keys.jump;
    handle.setMovement(m);

    // Mirror the live position into the shared tracking object for the
    // camera rig — reading the handle avoids re-rendering per frame.
    playerTracking.pos.copy(handle.currPos);
    playerTracking.moveSpeed = handle.moveSpeed;

    // HUD values, integer-throttled (no per-frame renders).
    const alt = Math.round(handle.currPos.y);
    const spd = Math.round(handle.moveSpeed);
    if (alt !== lastHud.current.alt || spd !== lastHud.current.spd) {
      lastHud.current.alt = alt;
      lastHud.current.spd = spd;
      useGameStore.getState().setHud(alt, spd);
    }

    // F while airborne re-opens the canopy (edge-detected).
    const pressed = !!keys.glide;
    if (pressed && !glidePressed.current && !handle.isOnGround) {
      const euler = new THREE.Euler().setFromQuaternion(handle.currQuat);
      useGameStore
        .getState()
        .deployGlide(
          handle.currPos.clone().add(new THREE.Vector3(0, 2, 0)),
          euler.y,
        );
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
      jumpVel={7}
      enableToggleRun={false}
      enable={!menuOpen}
    >
      {/* The authored pilot: faces +z — ecctrl's autoBalance yaws the
          body's +z along movement and children inherit it. */}
      <Pilot mode="grounded" />
    </Ecctrl>
  );
}
