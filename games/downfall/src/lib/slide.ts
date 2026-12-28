// Ground surfing: momentum is the verb. A turn rotates the existing
// velocity; gravity, pumping, friction and braking change its length.
// Walk only on flats, tunnels, standstill and uphill.
//
// `downX/downZ` are the floor normal's XZ components. On a heightfield
// that vector points downhill, so adding it feeds speed on a descent
// and taxes a climb. Hold S/↓ to stop and stay, even on a slope.

export interface Ride {
  vx: number;
  vz: number;
  riding: boolean;
  blend: number;
  lean: number;
}

export interface Drive {
  forward: number;
  turn: number;
  run: boolean;
  yaw: number;
}

const SLOPE_G = 28;
const TOP_SPEED = 26;

export function steerGround(
  ride: Ride,
  input: Drive,
  downX: number,
  downZ: number,
  canSurf: boolean,
  dt: number,
) {
  const grade = Math.hypot(downX, downZ);
  const braking = input.forward < 0;

  ride.lean +=
    ((ride.riding && !braking ? -input.turn : 0) - ride.lean) *
    (1 - Math.exp(-7 * dt));

  // Hold back: scrub to a standstill and pin there. Walking reverse
  // would fight the stop the player asked for.
  if (braking) {
    const k = 1 - Math.exp(-18 * dt);
    ride.vx += (0 - ride.vx) * k;
    ride.vz += (0 - ride.vz) * k;
    if (Math.hypot(ride.vx, ride.vz) < 0.14) {
      ride.vx = 0;
      ride.vz = 0;
    }
    ride.riding = false;
    ride.blend += (0 - ride.blend) * (1 - Math.exp(-10 * dt));
    return;
  }

  let speed = Math.hypot(ride.vx, ride.vz);
  const moving = input.forward > 0 || input.turn !== 0;
  // Gravity only while moving or already riding. A standstill stays
  // planted; the back key is the explicit stop.
  if (ride.riding || moving) {
    ride.vx += downX * SLOPE_G * dt;
    ride.vz += downZ * SLOPE_G * dt;
    speed = Math.hypot(ride.vx, ride.vz);
  }
  const along =
    speed > 0.05
      ? (downX * ride.vx + downZ * ride.vz) / speed
      : grade;

  if (!canSurf || speed < 0.85) ride.riding = false;
  else if ((grade > 0.04 && along > -0.12) || speed > 6.5) {
    ride.riding = true;
  }

  if (ride.riding) {
    const across = (downX * ride.vz - downZ * ride.vx) / Math.max(0.01, speed);
    const carve = -ride.lean * (2.55 - 0.042 * speed);
    const heading =
      Math.atan2(ride.vx, ride.vz) +
      (carve + (across * 11) / Math.max(4.5, speed)) * dt;
    const pump =
      input.forward > 0 && along > 0 ? (input.run ? 4.4 : 2.8) : 0;
    const drag = 0.38 + 0.01 * speed * speed + 0.85 * ride.lean ** 2;
    speed = Math.max(0, Math.min(TOP_SPEED, speed + (pump - drag) * dt));
    ride.vx = Math.sin(heading) * speed;
    ride.vz = Math.cos(heading) * speed;
    if (speed < 2.4 && along < 0.02) ride.riding = false;
  } else {
    const length = Math.hypot(input.forward, input.turn);
    const downhill = Math.max(0, along) * grade;
    const uphill = Math.max(0, -along) * grade;
    const pace =
      Math.max(1.2, (input.run ? 8 : 4.5) + downhill * 7 - uphill * 5.5) /
      Math.max(1, length);
    const sin = Math.sin(input.yaw);
    const cos = Math.cos(input.yaw);
    const k = 1 - Math.exp(-(length ? 11 : 14) * dt);
    ride.vx += ((sin * input.forward + cos * input.turn) * pace - ride.vx) * k;
    ride.vz += ((cos * input.forward - sin * input.turn) * pace - ride.vz) * k;
    const cap = (input.run ? 10.5 : 6.4) + downhill * 10;
    const now = Math.hypot(ride.vx, ride.vz);
    if (now > cap) {
      ride.vx *= cap / now;
      ride.vz *= cap / now;
    }
  }
  ride.blend +=
    (Number(ride.riding) - ride.blend) * (1 - Math.exp(-8 * dt));
}
