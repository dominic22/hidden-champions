"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import * as THREE from "three";

import { cameraOrbit, followHeading, orbitBy, PHASE_HOME } from "@/lib/camera";
import { playerTracking as pilot } from "@/lib/player";
import { surfaceHeight } from "@/lib/sky-islands";
import { useGameStore, type GamePhase } from "@/lib/store";
import { SEA_LEVEL } from "@/lib/terrain";

// A1 · the touchdown camera dip — the second half of the landing
// beat (the pilot's LAND crouch is the first). The airborne →
// grounded edge fires a one-shot damped-spring impulse on the
// camera anchor, scaled by the sink speed `land()` captured: the
// same 18 m/s full-impact scale as the pilot's LAND block, so the
// squash and the dip always agree on how hard the touchdown was.
// The spring is slightly under-damped — the view dips, settles and
// gives back a whisper of rebound — and it is fully zeroed while
// the mouse free-look is live, so orbiting stays exactly as usable
// as before. Pause needs no handling: the frame early-outs on the
// menu, which freezes the spring mid-decay (the wingsuit rule).
const LAND_DIP = {
  /** Sink (m/s) that reads as a full dip — matches pilot LAND.full. */
  full: 18,
  /** Anchor velocity kick at full impact (m/s) — a ~0.2 m dip. */
  kick: 5,
  /** Spring stiffness (ω², 1/s²) — the dip-and-recover rate. */
  k: 150,
  /** Damping ratio — just under 1, for the hint of rebound. */
  zeta: 0.62,
} as const;

// The look pass · the hit-stop settle: a ~70 ms "catch" on real
// impacts — hard touchdowns, ditching into the sea, punching through
// the portal aperture. NOT a global time-scale dip (the physics must
// never stall and the world must keep reading): the dip spring is
// HELD at its deepest for the hold window, so the frame reads as
// absorbing the impact, then releases and rebounds. Only real
// impacts — the sink gate leaves soft glides untouched.
const HIT_STOP = {
  /** Hold at the dip's deepest (s) — the painted freeze. */
  hold: 0.07,
  /** Sink (m/s) that reads as a real impact (below: no hold). */
  sink: 11,
  /** The ditch beat's share of a full kick (the sea splash). */
  ditch: 0.8,
  /** The aperture crossing's share (a punch-through, not a slam). */
  aperture: 0.4,
} as const;

// The look pass · the dive-entry FOV swell: crossing into the
// committed dive kicks the lens a few degrees wider for a beat — the
// speed reads as a push into the fall, then the SPEED_STRETCH terms
// own the steady state. Armed one-shot on the blend's way down; the
// release eases back through the same values with no kick.
const DIVE_KICK = {
  /** Blend level that arms the kick (mid-ease of airborne's blendK 4). */
  at: 0.35,
  /** Peak kick (degrees), decayed exponentially. */
  fov: 5,
  /** Decay rate (k) — spent in ~0.25 s. */
  k: 9,
} as const;

// A2 · the bank-coupled camera roll: the lens shares a fraction of
// the craft's live bank (the eased lean `playerTracking.bank`
// carries out of the airborne controller) so the horizon tilts into
// the carve with the wing — BotW/Journey language, subtle by
// design. Eased at the same k as the craft's own bank so the two
// never fight, and zeroed while the mouse free-look is live: the
// orbit stays exactly as usable as before, and any live roll bleeds
// out instead of snapping back when the look recentres.
const BANK_ROLL = {
  /** Fraction of the craft's bank the lens shares (0.22 = 22%). */
  fraction: 0.22,
  /** Ease/bleed rate (k) — settles with the craft's own bank ease. */
  k: 8,
} as const;

// A2 · the speed-scaled camera: the boom and FOV breathe with the
// flight's speed — nothing at the 13.5 m/s glide cruise, +3 m of
// boom and +8° of FOV at the 42+ m/s committed dive — so speed
// reads in the frame. Eased with the same k every other target
// uses, never a pop. Flight-only: the grounded surf keeps its own
// tuned stretch (the `surf * 2.1` / `surf * 7` terms below).
const SPEED_STRETCH = {
  /** Speed (m/s) where the stretch starts — the glide cruise. */
  from: 13.5,
  /** Speed (m/s) where it maxes — the committed dive line. */
  to: 42,
  /** Boom stretch at full speed (metres). */
  boom: 3,
  /** FOV stretch at full speed (degrees). */
  fov: 8,
} as const;

// A2 · the dive buffet: a few cm of high-frequency jitter on the
// camera anchor — the Space-dive blend gates it in the open states,
// and the jumpsuit's committed line carries it at full strength (the
// speed term below ramps the shudder in as the suit eases 15 → 42
// m/s, so the line BUILDS into the shudder instead of snapping into
// it). Amplitude ∝ commit × (speed/42)²: the glide's slow dive
// barely breathes; the wingsuit's line shudders. Applied at the
// anchor so the whole frame shakes with it, and zeroed while the
// free-look is live (the dip/roll/buffet rule).
const BUFFET = {
  /** Peak jitter amplitude at the 42 m/s dive (metres). */
  amp: 0.032,
  /** Flutter rates (rad/s) — incommensurate, so it never loops. */
  hzX: 13,
  hzY: 21,
} as const;

// A2 · velocity look-ahead: the lens aims up to a couple of metres
// ahead of the craft along its horizontal velocity, speed-scaled
// (nothing at a hover/backpedal, ~0.6 m at the glide cruise, the
// full lead at the 42 m/s dive) and eased — the world leads the
// craft instead of the camera chasing a dot. The AIM leads, never
// the anchor: the boom and its collision cast stay exactly on the
// craft. Flight-only, like the speed stretch (the ground keeps its
// tuned framing).
const LOOK_AHEAD = {
  /** Lead at the 42 m/s dive (metres). */
  max: 2,
  /** Ease rate (k) on the lead magnitude. */
  k: 6,
} as const;

const anchor = new THREE.Vector3();
const direction = new THREE.Vector3();
const aim = new THREE.Vector3();
const swept = new THREE.Vector3();
const identity = new THREE.Quaternion();

function capture(canvas: HTMLCanvasElement) {
  // A denied lock (e.g. embedded preview) still allows left-drag.
  canvas.requestPointerLock?.()?.catch(() => {});
}

export function CameraRig() {
  const canvas = useThree((s) => s.gl.domElement);
  const { world, rapier } = useRapier();
  const ball = useMemo(() => new rapier.Ball(0.26), [rapier]);
  const menu = useGameStore((s) => s.menuOpen);
  const recapture = useRef(false);
  const rig = useRef({
    ...PHASE_HOME.falling,
    boom: PHASE_HOME.falling.distance,
    y: NaN,
    world: -1,
    homePitch: PHASE_HOME.falling.pitch,
    // The touchdown dip's spring state, plus the phase edge tracker
    // that arms the impulse (below).
    dip: 0,
    dipV: 0,
    // The hit-stop settle (HIT_STOP): frames of spring hold left,
    // plus the impact edges it arms on (ditch / aperture / dive).
    hold: 0,
    prevRespawn: false,
    prevJump: false,
    prevDive: 0,
    // The dive-entry FOV swell (DIVE_KICK), 1 → 0.
    fovKick: 0,
    prev: "falling" as GamePhase,
    // The bank-coupled roll currently on the lens (radians).
    roll: 0,
    // The velocity look-ahead currently on the aim (metres).
    lead: 0,
  });

  useEffect(() => {
    let dragging = false;
    function down(e: PointerEvent) {
      if (e.button !== 0 || useGameStore.getState().menuOpen) return;
      dragging = true;
      if (document.pointerLockElement !== canvas) capture(canvas);
    }
    function move(e: MouseEvent) {
      if (useGameStore.getState().menuOpen) return;
      if (document.pointerLockElement === canvas || dragging) orbitBy(e.movementX, e.movementY);
    }
    function release() { dragging = false; }
    function lockChanged() {
      if (document.pointerLockElement !== canvas) {
        release();
        recapture.current = useGameStore.getState().menuOpen;
      }
    }
    canvas.addEventListener("pointerdown", down);
    window.addEventListener("mousemove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("blur", release);
    document.addEventListener("pointerlockchange", lockChanged);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("blur", release);
      document.removeEventListener("pointerlockchange", lockChanged);
    };
  }, [canvas]);

  useEffect(() => {
    if (!menu && recapture.current) {
      recapture.current = false;
      capture(canvas);
    }
  }, [canvas, menu]);

  useFrame(({ camera, clock }, delta) => {
    if (menu || !(camera instanceof THREE.PerspectiveCamera)) return;
    const { phase, worldIndex, jump, landingSink, respawning } =
      useGameStore.getState();
    const f = rig.current;
    const dt = Math.min(delta, 0.1);
    const ground = phase === "grounded";
    // One non-finite physics frame must never void the view: NaN
    // survives every lerp and defeats every comparison below, so the
    // channels the rig reads are dropped (not adopted) when bad.
    const fin = (v: number, fallback = 0) =>
      Number.isFinite(v) ? v : fallback;
    const surf = ground && !pilot.airborne ? fin(pilot.slide) : 0;
    const dive = fin(pilot.dive);
    const speed = fin(pilot.moveSpeed);
    const home = PHASE_HOME[phase];
    // Snap only under the cloud cover, after the pilot has moved. Never
    // interpolate camera coordinates through three kilometres of scenery.
    const reset = f.world !== worldIndex && !jump.respawn;
    if (reset) {
      f.world = worldIndex;
      cameraOrbit.yaw = -pilot.heading;
      cameraOrbit.pitch = cameraOrbit.freeLook = 0;
      f.boom = home.distance;
      f.homePitch = home.pitch;
    }
    // A1 · the touchdown dip: fire once on the airborne → grounded
    // edge — `landingSink` rides the same snapshot (one set() wrote
    // both, so the impulse always belongs to THIS landing, never a
    // stale one). While free-look is live the dip is zeroed: mouse
    // orbit stays exact, and any live spring bleeds out fast instead
    // of snapping back when the look recentres. The look pass adds
    // the hit-stop hold: a real impact (HIT_STOP.sink and harder)
    // catches the frame for ~70 ms before the spring releases.
    if (f.prev !== "grounded" && phase === "grounded") {
      const impact = fin(THREE.MathUtils.clamp(-landingSink / LAND_DIP.full, 0, 1));
      f.dipV -= impact * LAND_DIP.kick;
      if (-fin(landingSink) >= HIT_STOP.sink) f.hold = HIT_STOP.hold;
    }
    // The look pass's other impact edges, same spring: ditching
    // into the sea (the deep-water reset beat fires while the sink
    // is still live on the tracking channel) and punching through
    // the portal aperture (the veil closes over the next half
    // second — the catch reads before it).
    if (!f.prevRespawn && respawning) {
      const splash = fin(
        THREE.MathUtils.clamp(-pilot.verticalSpeed / LAND_DIP.full, 0, 1),
      );
      f.dipV -= splash * LAND_DIP.kick * HIT_STOP.ditch;
      if (splash > 0.25) f.hold = HIT_STOP.hold * 0.85;
    }
    if (!f.prevJump && jump.active) {
      f.dipV -= LAND_DIP.kick * HIT_STOP.aperture;
      f.hold = HIT_STOP.hold * 0.8;
    }
    f.prevRespawn = respawning;
    f.prevJump = jump.active;
    f.prev = phase;
    if (f.hold > 0) {
      // The hit-stop: the dip holds where the impact put it — the
      // frame catches, then releases.
      f.hold -= dt;
    } else if (cameraOrbit.freeLook > 0) {
      const kf = 1 - Math.exp(-12 * dt);
      f.dip *= 1 - kf;
      f.dipV *= 1 - kf;
    } else {
      // Semi-implicit spring step — symplectic, so it stays stable
      // at the clamped dt (ω·dt ≤ 1.3).
      const c = 2 * LAND_DIP.zeta * Math.sqrt(LAND_DIP.k);
      f.dipV += (-LAND_DIP.k * f.dip - c * f.dipV) * dt;
      f.dip += f.dipV * dt;
    }
    followHeading(pilot.heading, dt, ground ? surf : 1);
    const k = reset ? 1 : 1 - Math.exp(-6 * dt);
    const plunge = jump.active && jump.veil && worldIndex !== jump.toWorld;
    const homePitch = plunge ? 1.32 : home.pitch + surf * 0.12 + dive * 0.23;
    f.homePitch += (homePitch - f.homePitch) * k;
    // Mouse pitch is live. Only the phase home eases, so looking around
    // never lags behind the pointer.
    const pitch = THREE.MathUtils.clamp(f.homePitch + cameraOrbit.pitch, -0.9, 1.45);
    cameraOrbit.pitch = pitch - f.homePitch;
    f.pitch = pitch;
    // A2 · the flight-speed stretch (0 at cruise, 1 at the dive):
    // see SPEED_STRETCH. Grounded reads zero — the surf's own boom
    // and FOV terms below carry the ground feel. The look pass adds
    // the dive-entry swell (DIVE_KICK): armed one-shot as the blend
    // crosses into the committed dive (and on the jumpsuit commit
    // edge), spent over ~0.25 s on top of the stretch.
    const stretch = ground
      ? 0
      : THREE.MathUtils.clamp(
          (speed - SPEED_STRETCH.from) /
            (SPEED_STRETCH.to - SPEED_STRETCH.from),
          0,
          1,
        );
    if (f.prevDive < DIVE_KICK.at && dive >= DIVE_KICK.at) f.fovKick = 1;
    if (f.prev !== "jumpsuit" && phase === "jumpsuit") f.fovKick = 1;
    f.prevDive = dive;
    f.fovKick *= Math.exp(-DIVE_KICK.k * dt);
    f.distance +=
      (home.distance + surf * 2.1 + stretch * SPEED_STRETCH.boom - f.distance) *
      k;
    f.lift += (home.lift - f.lift) * k;
    f.fov +=
      (home.fov +
        surf * 7 +
        dive * 4 +
        stretch * SPEED_STRETCH.fov +
        f.fovKick * DIVE_KICK.fov +
        (plunge ? 12 : 0) -
        f.fov) *
      k;

    // Follow horizontal motion exactly; damp small vertical stair steps
    // only. A non-finite pilot column drops the frame (the lens holds
    // the last good one) — a bad pilot Y drops the sample, never the
    // damp state: NaN survives `damp` and defeats the clamp, and would
    // own f.y until the next airborne re-seed.
    const p = pilot.pos;
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z)) return;
    if (!Number.isFinite(f.y)) f.y = 0;
    if (Number.isFinite(p.y)) {
      f.y = ground && !reset && !pilot.airborne
        ? THREE.MathUtils.clamp(
            THREE.MathUtils.damp(f.y, p.y, 17, dt),
            p.y - 0.26,
            p.y + 0.26,
          )
        : p.y;
    }
    anchor.set(p.x, f.y + 0.36 + f.dip, p.z);
    // A2 · the dive buffet (see BUFFET): the Space-dive blend gates
    // the open states; the jumpsuit runs at full commit — and zeroed
    // while free-look is live.
    if (cameraOrbit.freeLook <= 0) {
      const commit = phase === "jumpsuit" ? 1 : dive;
      const shake =
        BUFFET.amp *
        commit *
        Math.pow(Math.min(speed / SPEED_STRETCH.to, 1), 2);
      if (shake > 1e-4) {
        const t = clock.elapsedTime;
        anchor.x += Math.sin(t * BUFFET.hzX) * shake;
        anchor.y += Math.sin(t * BUFFET.hzY + 1.7) * shake * 0.8;
      }
    }
    const yaw = cameraOrbit.yaw;
    const flat = Math.cos(f.pitch);
    direction.set(Math.sin(yaw) * flat, Math.sin(f.pitch), -Math.cos(yaw) * flat);

    // Sweep a ball the size of the near plane down the *current* boom.
    // Contract immediately at a wall; ease out as the doorway clears.
    // The 1.15 m boom floor applies only to the UNOBSTRUCTED boom: a
    // wall contact closer than that wins — flooring a contact past it
    // would punch the lens through the very rock the sweep just found,
    // and gliding within arm's reach of a cliff is normal flight.
    const hit = world.castShape(anchor, identity, direction, ball, 0.04, f.distance, false);
    let limit = hit ? hit.time_of_impact : Math.max(1.15, f.distance);
    if (direction.y < 0 && anchor.y > SEA_LEVEL && !plunge) {
      limit = Math.min(limit, (anchor.y - SEA_LEVEL - 0.12) / -direction.y);
    }
    f.boom = Math.min(limit, THREE.MathUtils.damp(f.boom, limit, 5, dt));
    camera.position.copy(anchor).addScaledVector(direction, f.boom);
    // Keep the lens above the surface under the camera. A fixed height
    // over the player locked the view overhead and ate pitch input.
    if (!plunge) {
      swept.copy(camera.position);
      const floor = surfaceHeight(camera.position.x, camera.position.z, p.y);
      const sea = p.y >= SEA_LEVEL ? SEA_LEVEL : floor;
      const minY = Math.max(floor, sea) + 1.05;
      // The lift moves in Y only, and the analytic chords run metres
      // under the jittered mesh on steep faces — on a mountainside it
      // can drive the lens straight through the rock the sweep just
      // avoided (the "empty, see-through" wall view). Ask the exact
      // trimesh (the same vertices the renderer draws): a lifted lens
      // that lands inside terrain reverts to the swept position.
      if (Number.isFinite(minY) && camera.position.y < minY) {
        camera.position.y = minY;
        let inside = false;
        world.intersectionsWithShape(
          { x: camera.position.x, y: camera.position.y, z: camera.position.z },
          identity,
          ball,
          () => {
            inside = true;
            return false;
          },
        );
        if (inside) camera.position.copy(swept);
      }
    }
    aim.copy(anchor);
    // A2 · velocity look-ahead (see LOOK_AHEAD): the aim leads along
    // the live heading by the eased, speed-scaled lead. A hover or
    // backpedal reads zero speed and leads nothing; a landing eases
    // the lead out with the same k.
    f.lead +=
      ((ground
        ? 0
        : LOOK_AHEAD.max * Math.min(speed / SPEED_STRETCH.to, 1)) -
        f.lead) *
        (1 - Math.exp(-LOOK_AHEAD.k * dt));
    if (f.lead > 1e-3) {
      aim.x += Math.sin(pilot.heading) * f.lead;
      aim.z += Math.cos(pilot.heading) * f.lead;
    }
    aim.y += (f.lift - 0.36) * Math.min(1, f.boom / 3);
    camera.lookAt(aim);
    // A2 · bank-coupled roll, applied AFTER lookAt every frame — the
    // lookAt rebuilds the orientation, so the rotateZ never
    // accumulates. The sign rolls the lens WITH the craft (a left
    // bank dips the same world side for both), so the horizon reads
    // as tilting into the turn.
    if (cameraOrbit.freeLook > 0) {
      f.roll *= Math.exp(-BANK_ROLL.k * dt);
    } else {
      f.roll +=
        (-fin(pilot.bank) * BANK_ROLL.fraction - f.roll) *
        (1 - Math.exp(-BANK_ROLL.k * dt));
    }
    if (Math.abs(f.roll) > 1e-4) camera.rotateZ(f.roll);
    if (Math.abs(camera.fov - f.fov) > 0.01) {
      camera.fov = f.fov;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}
