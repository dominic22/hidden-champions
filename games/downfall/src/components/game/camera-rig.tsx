"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import {
  cameraOrbit,
  orbitOffset,
  MOUSE_SENS,
  PITCH_MIN,
  PITCH_MAX,
} from "@/lib/camera";

// Base follow smoothing as a time constant (≈ 0.08 per frame at 60 Hz),
// so the feel is frame-rate independent; a large tab-resume delta snaps
// the camera back instead of sweeping. Scaled up with speed (up to
// 1.6× at jumpsuit's 36 m/s) so faster flight doesn't leave the pilot
// drifting toward the frame edge — gliding and grounded are identical
// to a fixed k of 5.
const SMOOTHING = 5;
const SMOOTHING_MAX = 1.6;
// Module-scope scratch — no per-frame allocation.
const target = new THREE.Vector3();

// Smoothed follow camera for the active controller (character or
// flight). The mouse orbits it around the player (state and math in
// lib/camera.ts): yaw swings the view around, pitch tilts it from a
// horizon read to near top-down; the follow smoothing and look-at are
// the shipped ones, and an untouched mouse keeps the shipped chase
// view exactly. Movement input is camera-relative (ecctrl reads the
// camera's world direction), so the orbit yaw re-frames grounded WASD
// by itself; the flight controller (airborne.tsx) banks the craft's
// own left/right instead, so no orbit angle can invert a held turn.
export function CameraRig() {
  const gl = useThree((s) => s.gl);
  const menuOpen = useGameStore((s) => s.menuOpen);
  // Pointer-capture bookkeeping — refs, never state: pointer events and
  // the lock-change callback must not re-render the canvas.
  const locked = useRef(false);
  const dragging = useRef(false);
  const wasLocked = useRef(false);

  // Mouse-look input: click the world to capture the pointer; captured,
  // every mouse movement orbits the camera and Esc releases it — Esc
  // also opens the pause menu (hud.tsx), so the cursor comes free
  // exactly when the menu needs one. Where pointer lock is denied
  // (post-Esc cooldown, sandboxed iframes) the same delta path serves a
  // drag fallback: hold the left button and drag. A denied capture
  // rejects its promise — that is the fallback's cue, never an error
  // to surface.
  useEffect(() => {
    const canvas = gl.domElement;

    const look = (e: MouseEvent) => {
      if (useGameStore.getState().menuOpen) return;
      cameraOrbit.yaw += e.movementX * MOUSE_SENS;
      cameraOrbit.pitch = THREE.MathUtils.clamp(
        cameraOrbit.pitch + e.movementY * MOUSE_SENS,
        PITCH_MIN,
        PITCH_MAX,
      );
    };
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging.current = true;
      if (!locked.current) canvas.requestPointerLock().catch(() => {});
    };
    const onMove = (e: MouseEvent) => {
      if (locked.current || dragging.current) look(e);
    };
    const onUp = () => {
      dragging.current = false;
    };
    const onLockChange = () => {
      if (document.pointerLockElement === canvas) {
        locked.current = true;
        return;
      }
      // An unlock while the menu is open is the Esc that opened it —
      // remember the capture so Resume can re-request it.
      if (useGameStore.getState().menuOpen) wasLocked.current = true;
      locked.current = false;
    };

    canvas.addEventListener("pointerdown", onDown);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("pointerup", onUp);
    document.addEventListener("pointerlockchange", onLockChange);
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerlockchange", onLockChange);
    };
  }, [gl]);

  // Pause-menu lifecycle: Resume re-captures the pointer only if the
  // menu opened over a captured one. The request rides the Resume
  // click's user activation — a bare Esc-to-close grants none (Escape
  // is excluded from activation events), so that request may reject;
  // the caught rejection just leaves the cursor free until the next
  // world click.
  useEffect(() => {
    if (menuOpen || !wasLocked.current) return;
    wasLocked.current = false;
    gl.domElement.requestPointerLock().catch(() => {});
  }, [menuOpen, gl]);

  useFrame(({ camera }, delta) => {
    const k =
      SMOOTHING *
      THREE.MathUtils.clamp(playerTracking.moveSpeed / 24, 1, SMOOTHING_MAX);
    orbitOffset(target).add(playerTracking.pos);
    camera.position.lerp(target, 1 - Math.exp(-k * delta));
    camera.lookAt(playerTracking.pos);
  });

  return null;
}
