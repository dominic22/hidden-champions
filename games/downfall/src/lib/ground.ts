import * as THREE from "three";
import { captureCheckpoint, requestReset } from "./checkpoint";
import { FOOT, STEP, type createProbe } from "./contact";
import { surfaceHeight } from "./sky-islands";
import { steerGround, type Drive } from "./slide";
import { DEEP_WATER, SEA_LEVEL } from "./terrain";
import { findTunnelAt } from "./tunnels";
import { RING } from "./worlds";

// A3 · jump anticipation: a first jump pressed from a near-stand
// LOADS for ~3 frames before the takeoff (the pilot's crouch beat)
// — a stand-still jump reads as a load, never a pop. Everything
// else fires instantly, by design: run-ups (moving), buffered
// landing follow-ups (standT still near 0) and coyote/double jumps
// keep the shipped snappy chain — never slow the player. The
// buffered window (0.14 s) comfortably covers the hold.
const ANTICIP = {
  /** The load window (s) — ~3 frames at 60 fps. */
  time: 0.055,
  /** Only a near-stand loads (m/s horizontal). */
  speed: 2,
  /** Standing this long reads as a stand, not a fresh landing. */
  since: 0.12,
} as const;

// The trick-landing settle: an underdamped spring, not a plain ease.
// A crooked touchdown — a half-spun trickYaw, a kickflip's roll —
// reels through neutral, overshoots a fifth of its amplitude and
// wobbles to rest: the painted squash-and-stretch read of a landed
// trick. Yaw and roll wrap to (−π, π] at the snapshot so a full
// revolution settles the SHORT way (completing the turn), never
// unwinding the whole spin backward; the grab clamps at 0 in the
// settle — a pose blend never reads negative.
const TRICK_SETTLE = {
  /** Amplitude envelope decay (per second) — one visible wobble. */
  zeta: 5.5,
  /** Damped rate (rad/s) — the overshoot's tempo. */
  omega: 11,
} as const;

export function groundState(
  pos: THREE.Vector3,
  heading: number,
  carry: THREE.Vector3,
) {
  const cap = Math.min(1, 24 / Math.max(1, Math.hypot(carry.x, carry.z)));
  return {
    pos: pos.clone(),
    heading,
    vx: carry.x * cap,
    vz: carry.z * cap,
    vy: 0,
    downX: 0,
    downZ: 0,
    riding: false,
    blend: 0,
    lean: 0,
    standing: true,
    jumps: 0,
    coyote: 0.12,
    buffer: 0,
    clearance: 0,
    trickYaw: 0,
    trickPitch: 0,
    trickRoll: 0,
    grab: 0,
    /** A3 · jump-anticipation countdown (s); 0 = no loaded takeoff. */
    anticip: 0,
    /** A3 · seconds stood continuously (the stand vs. fresh-landing gate). */
    standT: 0,
    /** Touchdown impact speed (m/s, ≥ 0) — captured the step a fall
     * sets `standing`, held while it stands. The pilot's landing
     * beat reads it on the airborne→standing edge so a hop (a
     * landing inside the grounded phase) squashes too; the mount's
     * own touchdown arrives through the store's landingSink. */
    impact: 0,
    /** Trick-settle spring clock (s); −1 = rested. */
    springT: -1,
    /** Trick-settle spring amplitudes — each channel wrapped/clamped
     * at touchdown; the underdamped decay reels them to rest. */
    springYaw: 0,
    springPitch: 0,
    springRoll: 0,
    springGrab: 0,
  };
}

export function stepGround(
  s: ReturnType<typeof groundState>,
  probe: ReturnType<typeof createProbe>,
  drive: Drive,
  dt: number,
) {
  const p = s.pos;
  if (s.standing) {
    s.jumps = 0;
    s.coyote = 0.12;
    s.standT += dt;
    probe.floor(p);
    const k = 1 - Math.exp(-10 * dt);
    s.downX += (probe.normal.x - s.downX) * k;
    s.downZ += (probe.normal.z - s.downZ) * k;
    const canSurf =
      p.y > SEA_LEVEL + FOOT && !findTunnelAt(p.x, p.y, p.z, 0.35);
    steerGround(s, drive, s.downX, s.downZ, canSurf, dt);
    // A4 · wading drag: knee-deep water taxes the pace. The walk
    // branch eases back toward its target every frame, so this drag
    // settles at a steady fraction of it (ankle-deep barely
    // notices, wading reads at ~2/3 pace, the seabed is a slog) —
    // measurably slower, never a wall. Surf never reaches here: the
    // waterline band is exactly where `canSurf` turns off above.
    const floorY = p.y - FOOT;
    const depth = THREE.MathUtils.clamp(
      (SEA_LEVEL + 0.15 - floorY) / 0.85,
      0,
      1,
    );
    if (depth > 0) {
      const drag = Math.exp(-5.5 * depth * dt);
      s.vx *= drag;
      s.vz *= drag;
    }

    // Deep-water reset (downhill-tracks Task 7). Capture: any DRY
    // standing spot is the trail checkpoint — the reset returns you
    // to the trail you were on. The gate sits a hair ABOVE the sea
    // clamp's own SEA_LEVEL − 0.55 line: floorY round-trips through
    // p.y = floor + FOOT, and a one-ulp misread of the clamp as dry
    // land would checkpoint the wading spot itself — respawning into
    // the trigger, an endless loop. Trigger: the wader here is held
    // up by contact.ts's clamp (the probe floor reads exactly the
    // clamp line), and the clamp skips the portal aperture (the
    // Bottom Portal Well must stay diveable) — the trigger honours
    // the same skip. When the REAL floor (surfaceHeight: the raw
    // seabed over open water, no clamp) is past the deep-water
    // threshold, this is a swim, not a wade: request the soft reset;
    // the character frame hands it to respawnToCheckpoint(). Shallow
    // shoreline wading keeps the shipped behavior — a real floor
    // above the threshold never requests.
    if (floorY > SEA_LEVEL - 0.5) {
      captureCheckpoint(p, s.heading);
    } else if (
      Math.hypot(p.x - RING.x, p.z - RING.z) > RING.aperture &&
      surfaceHeight(p.x, p.z, p.y) < DEEP_WATER
    ) {
      requestReset();
    }
  } else {
    s.coyote -= dt;
    s.standT = 0;
    // Skate-style air: A/D spin, W grab, S kickflip. A little leftover
    // steer keeps a hop aimable without turning the jump into a walk.
    s.trickYaw += drive.turn * 8.2 * dt;
    s.grab +=
      ((drive.forward > 0 ? 1 : 0) - s.grab) * (1 - Math.exp(-10 * dt));
    if (drive.forward < 0) s.trickRoll += 11 * dt;
    if (drive.turn) {
      const angle = drive.yaw + Math.atan2(drive.turn, 0.35);
      const speed = Math.max(drive.run ? 8 : 4.5, Math.hypot(s.vx, s.vz));
      const k = 1 - Math.exp(-(s.riding ? 0.7 : 2.2) * dt);
      s.vx += (Math.sin(angle) * speed - s.vx) * k;
      s.vz += (Math.cos(angle) * speed - s.vz) * k;
    }
  }

  // The jump itself is untouched — same vy, same chain rules. The
  // only change is WHEN a first-from-stand fires: it waits out the
  // ANTICIP window (the crouch beat the pilot plays), then launches
  // with the identical impulse. Every other path is byte-identical.
  if (s.anticip > 0) {
    s.anticip -= dt;
    if (s.anticip <= 0 && s.buffer > 0) {
      s.jumps = 1;
      s.vy = 7;
      s.standing = false;
      s.buffer = 0;
    }
  } else if (s.buffer > 0 && s.jumps < 2) {
    const first = s.jumps === 0 && s.coyote > 0;
    if (
      first &&
      s.standing &&
      s.standT > ANTICIP.since &&
      Math.hypot(s.vx, s.vz) < ANTICIP.speed
    ) {
      s.anticip = ANTICIP.time;
    } else {
      s.jumps = first ? 1 : 2;
      s.vy = first ? 7 : 6;
      s.standing = false;
      s.buffer = 0;
    }
  }
  s.buffer -= dt;

  const x = p.x;
  const z = p.z;
  const want = Math.hypot(s.vx, s.vz) * dt;
  probe.traverse(p, s.vx * dt, s.vz * dt);
  const movedX = p.x - x;
  const movedZ = p.z - z;
  const distance = Math.hypot(movedX, movedZ);

  // Walls redirect the ride; they never eat the speed. Keep the
  // tangential pace so a graze reads as a carve, not a stop.
  if (s.riding && want > 0.0001 && distance < want * 0.92) {
    const speed = Math.hypot(s.vx, s.vz);
    if (distance > 0.0001) {
      s.vx = (movedX / distance) * speed;
      s.vz = (movedZ / distance) * speed;
    } else {
      s.vx *= 0.35;
      s.vz *= 0.35;
    }
  }

  const travel = Math.hypot(s.vx, s.vz);
  if (travel > 0.8) {
    const facing = Math.atan2(s.vx, s.vz);
    const diff = facing - s.heading;
    s.heading +=
      Math.atan2(Math.sin(diff), Math.cos(diff)) *
      (1 - Math.exp(-(s.riding ? 10 : 16) * dt));
  }

  const floor = probe.floor(p, s.standing ? STEP : 0.18) + FOOT;
  // Follow slopes. A real ledge releases instead of snapping to a
  // lower island hundreds of metres below.
  if (s.standing && p.y - floor > 0.52 + distance * 1.35) s.standing = false;
  if (!s.standing) {
    s.vy -= 16 * dt;
    let rise = s.vy * dt;
    if (rise > 0) {
      const free = probe.headroom(p, rise);
      if (free < rise) s.vy = 0;
      rise = free;
    }
    p.y += rise;
    if (p.y <= floor && s.vy <= 0) {
      s.standing = true;
      // Capture the impact (the landing beats' sink) and arm the
      // trick-settle spring from the channels the air carried. Yaw
      // and roll wrap first — the spring settles the short way.
      s.impact = -s.vy;
      s.springT = 0;
      s.springYaw = Math.atan2(Math.sin(s.trickYaw), Math.cos(s.trickYaw));
      s.springPitch = s.trickPitch;
      s.springRoll = Math.atan2(Math.sin(s.trickRoll), Math.cos(s.trickRoll));
      s.springGrab = s.grab;
      // Lip launch keeps the ride: landing with speed stays surfing.
      if (travel > 6.5) s.riding = true;
    }
  }
  if (s.standing) {
    p.y = floor;
    s.vy = 0;
    // The armed spring spends: each channel decays through neutral,
    // overshoots once (a fifth of its amplitude) and wobbles to
    // rest, snapping clean when the envelope dies.
    if (s.springT >= 0) {
      s.springT += dt;
      const env = Math.exp(-TRICK_SETTLE.zeta * s.springT);
      const osc = Math.cos(TRICK_SETTLE.omega * s.springT);
      s.trickYaw = s.springYaw * env * osc;
      s.trickPitch = s.springPitch * env * osc;
      s.trickRoll = s.springRoll * env * osc;
      s.grab = Math.max(0, s.springGrab * env * osc);
      if (env < 0.04) {
        s.trickYaw = s.trickPitch = s.trickRoll = s.grab = 0;
        s.springT = -1;
      }
    }
  }
  s.clearance = p.y - floor;
}
