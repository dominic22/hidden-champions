"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

import { useGameStore } from "@/lib/store";
import { playerTracking } from "@/lib/player";
import { SEA_LEVEL } from "@/lib/terrain";
import { findTunnelAt } from "@/lib/tunnels";
import {
  CAMERA_CLEARANCE,
  cameraFloorAt,
  cameraOrbit,
  occludeBoom,
  orbitOffset,
  MOUSE_SENS,
  PITCH_MIN,
  PITCH_MAX,
  PHASE_HOME,
  setPhaseHome,
} from "@/lib/camera";

// Base follow smoothing as a time constant (≈ 0.08 per frame at 60 Hz),
// so the feel is frame-rate independent; a large tab-resume delta snaps
// the camera back instead of sweeping. Scaled up with speed (up to
// 1.6× at jumpsuit's 36 m/s) so faster flight doesn't leave the pilot
// drifting toward the frame edge — gliding and grounded are identical
// to a fixed k of 5.
const SMOOTHING = 5;
const SMOOTHING_MAX = 1.6;
// §3.2 framing ease: the look bias and FOV sweep to the phase's home
// over ~0.77 s (90% at k 3) — a gentle re-frame on state switches,
// never a snap. The follow POSITION needs no such ease: its k-5 lerp
// already absorbs the home swap.
const FRAMING_K = 3;
// Module-scope scratch — no per-frame allocation.
const target = new THREE.Vector3();
const lookTarget = new THREE.Vector3();
const viewDir = new THREE.Vector3();

// Smoothed follow camera for the active controller (character or
// flight). The mouse orbits it around the player (state and math in
// lib/camera.ts): yaw swings the view around, pitch tilts it from a
// skyward below-the-horizon read to near top-down; the follow
// smoothing is the shipped one, and an untouched mouse keeps each
// phase's §3.2 home framing. The boom collides with the world
// (lib/camera.ts occludeBoom + the per-frame cameraFloorAt clamp
// below): orbiting next to a hill rides its wall instead of showing
// the hollow inside, and pitching skyward while low parks just above
// the surface. Movement input is camera-relative (ecctrl reads the
// camera's world direction), so the orbit yaw re-frames grounded
// WASD by itself; the flight controller (airborne.tsx) banks the
// craft's own left/right instead, so no orbit angle can invert a
// held turn.
export function CameraRig() {
  const gl = useThree((s) => s.gl);
  const phase = useGameStore((s) => s.phase);
  const menuOpen = useGameStore((s) => s.menuOpen);
  // Pointer-capture bookkeeping — refs, never state: pointer events and
  // the lock-change callback must not re-render the canvas.
  const locked = useRef(false);
  const dragging = useRef(false);
  const wasLocked = useRef(false);
  // Eased §3.2 look bias and FOV — initialized to the boot phase's
  // home so the first frame is already framed (no boot sweep).
  const framing = useRef({
    y: PHASE_HOME[phase].lookY,
    z: PHASE_HOME[phase].lookZ,
    fov: PHASE_HOME[phase].fov,
  });

  // Phase switches re-base the orbit home (lib/camera.ts preserves
  // the mouse's offset-from-home; idempotent under strict-mode
  // double effects).
  useEffect(() => {
    setPhaseHome(phase);
  }, [phase]);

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
    // The Canvas always creates a perspective camera; the type union is
    // r3f's default — narrow once per frame (free) instead of casting.
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const k =
      SMOOTHING *
      THREE.MathUtils.clamp(playerTracking.moveSpeed / 24, 1, SMOOTHING_MAX);
    // The boom: the phase's home offset, pulled in against the world
    // before the smoothing (lib/camera.ts occludeBoom) — the camera
    // never enters a hill, and terrain rising behind it keeps the
    // §3.2 framing on the player. `sea`: the one-sided sea plane
    // joins the floor only while the player rides above it — a
    // submerged camera keeps the shipped see-through wading read.
    const sea = playerTracking.pos.y >= SEA_LEVEL;
    orbitOffset(target).add(playerTracking.pos);
    occludeBoom(playerTracking.pos, target, target, sea);
    camera.position.lerp(target, 1 - Math.exp(-k * delta));
    // The hard floor: the follow lerp's chord can cut through a hill
    // between two clear targets (a fast yaw swing) — this catches it
    // every frame, and lifts the floor-crowded boom points (pitching
    // skyward while standing) to just above the surface. The deck
    // reference is the player's height (cameraFloorAt): the clamp
    // holds above the deck the player stands on, whatever the
    // smoothed camera's own height.
    const floorY =
      cameraFloorAt(
        camera.position.x,
        camera.position.z,
        playerTracking.pos.y,
        sea,
      ) + CAMERA_CLEARANCE;
    if (camera.position.y < floorY) camera.position.y = floorY;

    // Hard ceiling & radial clamp when inside a 3D rock tunnel so fast follow
    // lerps never poke outside the vaulted stone cave roof!
    const playerTunnel = findTunnelAt(
      playerTracking.pos.x,
      playerTracking.pos.y,
      playerTracking.pos.z,
      1.0,
    );
    if (playerTunnel) {
      const camTunnel =
        findTunnelAt(camera.position.x, camera.position.y, camera.position.z, 6.0) ??
        playerTunnel;
      const maxR = camTunnel.tunnel.radius - 1.3;
      const rx = camera.position.x - camTunnel.cx;
      const rz = camera.position.z - camTunnel.cz;
      const rDist = Math.hypot(rx, rz);
      if (rDist > maxR && rDist > 1e-4) {
        camera.position.x = camTunnel.cx + (rx * maxR) / rDist;
        camera.position.z = camTunnel.cz + (rz * maxR) / rDist;
      }
      if (camera.position.y > camTunnel.ceilingY - 1.3) {
        camera.position.y = camTunnel.ceilingY - 1.3;
      }
    }

    // §3.2 look bias + FOV, eased toward the phase's home. The bias
    // projects on the camera's live horizontal view direction, so it
    // always reads "past the player along the view" — the design's
    // default framing at rest, bias intact through every orbit angle.
    // updateProjectionMatrix is not free: it runs only when the eased
    // FOV actually moved (≥ 0.01°).
    const home = PHASE_HOME[phase];
    const f = framing.current;
    const e = 1 - Math.exp(-FRAMING_K * delta);
    f.y += (home.lookY - f.y) * e;
    f.z += (home.lookZ - f.z) * e;
    viewDir.copy(playerTracking.pos).sub(camera.position);
    viewDir.y = 0;
    if (viewDir.lengthSq() < 1e-6) viewDir.set(0, 0, 1);
    viewDir.normalize();
    lookTarget.copy(playerTracking.pos).addScaledVector(viewDir, f.z);
    lookTarget.y += f.y;
    camera.lookAt(lookTarget);

    const nextFov = f.fov + (home.fov - f.fov) * e;
    if (Math.abs(nextFov - camera.fov) > 0.01) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
    f.fov = nextFov;
  });

  return null;
}
