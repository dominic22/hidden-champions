// 3 km vertical route network for Downfall:
// - Three carved open-air Guided Ways (Way A Central S-Chute, Way B West
//   Glacial Ravine, Way C East Sunspire Gorge) descending from y = 3,000 m
//   down to the Horizontal Bottom Portal Well at (0, 3.4, 48).
// - Five 3D bored rock Tunnels cutting through the solid mountain spurs to
//   branch between Ways A, B, and C — both flyable and walkable.
// - Pure math module (no Three.js / React imports) so terrain.ts, chunks.ts,
//   sky-islands.ts, camera.ts, airborne.tsx, and tunnels.tsx share a single
//   source of truth with zero circular dependencies.

export type Vec3Tuple = readonly [number, number, number];

export interface GuidedWayDef {
  id: string;
  name: string;
  /** Glow accent color for this route's stone guide rings. */
  accent: string;
  /** Chute floor half-width (m) carved into the 3 km massif. */
  floorHalfWidth: number;
  /** Additional horizontal wall run (m) for the V-canyon walls. */
  wallRun: number;
  /** 3D spine control points [x, y, z] from high to low. */
  points: readonly Vec3Tuple[];
}

export interface TunnelDef {
  id: string;
  name: string;
  /** Interior crystal / rune light color. */
  accent: string;
  /** Outer radius of the arched tunnel bore (m). */
  radius: number;
  /** Flat floor offset below spine center `y` (`floorY = centerY - floorDrop`). */
  floorDrop: number;
  /** 3D spine control points [x, y, z] from upper intake to lower outlet. */
  points: readonly Vec3Tuple[];
}

/** Bottom Horizontal Portal Well coordinates (shared with worlds.ts RING). */
export const BOTTOM_PORTAL = {
  x: 0,
  y: 3.4,
  z: 48,
  aperture: 22,
} as const;

/** Summit spawn & launch sanctuary at 3,000 m (3 km). */
export const SUMMIT = {
  deckCenter: [0, 3000, -308] as const,
  deckSize: 22,
  plankZ0: -308,
  plankZ1: -286,
  spawnPos: [0, 3002, -283.5] as const,
} as const;

/** Three open-air guided canyon chutes carved down the 3 km massif. */
export const GUIDED_WAYS: readonly GuidedWayDef[] = [
  {
    id: "way-central",
    name: "Sunward Spiral Chute",
    accent: "#ffd97d",
    floorHalfWidth: 22,
    wallRun: 38,
    points: [
      [0, 2985, -276],
      [92, 2620, -215],
      [196, 2140, -110],
      [218, 1580, 18],
      [156, 1020, 114],
      [44, 480, 148],
      [14, 95, 98],
      [0, 4.6, 48],
    ],
  },
  {
    id: "way-west",
    name: "West Glacial Ravine",
    accent: "#63e6ff",
    floorHalfWidth: 22,
    wallRun: 38,
    points: [
      [-14, 2955, -270],
      [-104, 2560, -206],
      [-202, 2040, -96],
      [-216, 1460, 24],
      [-154, 880, 112],
      [-68, 340, 134],
      [-24, 65, 84],
      [0, 4.6, 48],
    ],
  },
  {
    id: "way-east",
    name: "Heartspire South Gorge",
    accent: "#6ef2a8",
    floorHalfWidth: 22,
    wallRun: 38,
    points: [
      [0, 2130, 44],
      [-62, 1620, 36],
      [56, 1080, 38],
      [-40, 540, 28],
      [0, 4.6, 48],
    ],
  },
];

/** Five 3D rock tunnels bored through the solid mountain spurs, connecting
 *  and branching between Ways A, B, and C down to the bottom portal. */
export const TUNNELS: readonly TunnelDef[] = [
  {
    id: "tunnel-frostbore",
    name: "Heartspire Core Bore",
    accent: "#ffb347",
    radius: 17.5,
    floorDrop: 9.5,
    points: [
      [0, 2786, -208],
      [8, 2565, -122],
      [-6, 2350, -38],
      [0, 2140, 44],
    ],
  },
  {
    id: "tunnel-sunforge",
    name: "Frostbore Cross-Cavern",
    accent: "#5ce4ff",
    radius: 15,
    floorDrop: 9.5,
    points: [
      [188, 2150, -114],
      [118, 1975, -72],
      [44, 1800, -24],
      [-52, 1630, 28],
    ],
  },
  {
    id: "tunnel-echo",
    name: "Echo Spire Vault",
    accent: "#c58cff",
    radius: 15,
    floorDrop: 9.5,
    points: [
      [-208, 1475, 20],
      [-132, 1340, 26],
      [-48, 1210, 32],
      [48, 1089.5, 36],
    ],
  },
  {
    id: "tunnel-emerald",
    name: "Emerald Root Tunnel",
    accent: "#5cf29b",
    radius: 15,
    floorDrop: 9.0,
    points: [
      [154, 1028, 110],
      [98, 865, 84],
      [38, 705, 56],
      [-36, 549, 28],
    ],
  },
  {
    id: "tunnel-abyss-root",
    name: "Abyss Sanctuary Cavern",
    accent: "#ffd86b",
    radius: 14.5,
    floorDrop: 9.0,
    points: [
      [-68, 349, 132],
      [-104, 235, 98],
      [-80, 122, 68],
      [-32, 16, 48],
    ],
  },
];

// ---------------------------------------------------------------------------
// Precomputed segment caches for fast zero-allocation queries
// ---------------------------------------------------------------------------

interface PolySeg {
  ax: number;
  ay: number;
  az: number;
  dx: number;
  dy: number;
  dz: number;
  lenSq2D: number;
  lenSq3D: number;
  len3D: number;
  u0: number;
  u1: number;
}

interface CompiledTunnel {
  def: TunnelDef;
  segs: PolySeg[];
  totalLen: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

interface CompiledWay {
  def: GuidedWayDef;
  segs: PolySeg[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

function compileSegments(pts: readonly Vec3Tuple[]): {
  segs: PolySeg[];
  totalLen: number;
} {
  const segs: PolySeg[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay, az] = pts[i];
    const [bx, by, bz] = pts[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const lenSq3D = dx * dx + dy * dy + dz * dz;
    const len3D = Math.sqrt(lenSq3D);
    segs.push({
      ax,
      ay,
      az,
      dx,
      dy,
      dz,
      lenSq2D: Math.max(1e-4, dx * dx + dz * dz),
      lenSq3D: Math.max(1e-4, lenSq3D),
      len3D,
      u0: totalLen,
      u1: totalLen + len3D,
    });
    totalLen += len3D;
  }
  for (const s of segs) {
    s.u0 /= totalLen;
    s.u1 /= totalLen;
  }
  return { segs, totalLen };
}

const COMPILED_TUNNELS: readonly CompiledTunnel[] = TUNNELS.map((def) => {
  const { segs, totalLen } = compileSegments(def.points);
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  const pad = def.radius + 28;
  for (const [x, y, z] of def.points) {
    if (x - pad < minX) minX = x - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y - pad < minY) minY = y - pad;
    if (y + pad > maxY) maxY = y + pad;
    if (z - pad < minZ) minZ = z - pad;
    if (z + pad > maxZ) maxZ = z + pad;
  }
  return { def, segs, totalLen, minX, maxX, minY, maxY, minZ, maxZ };
});

const COMPILED_WAYS: readonly CompiledWay[] = GUIDED_WAYS.map((def) => {
  const { segs } = compileSegments(def.points);
  const pad = def.floorHalfWidth + def.wallRun + 16;
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const [x, , z] of def.points) {
    if (x - pad < minX) minX = x - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (z - pad < minZ) minZ = z - pad;
    if (z + pad > maxZ) maxZ = z + pad;
  }
  return { def, segs, minX, maxX, minZ, maxZ };
});

// ---------------------------------------------------------------------------
// Chute & Tunnel Mouth Threshold Carving for `terrainHeight(x, z)`
// ---------------------------------------------------------------------------

/** Evaluates open-air guided chute carving at `(x, z)` against `baseH`.
 *  Returns the carved elevation `<= baseH`. */
export function applyGuidedChutes(x: number, z: number, baseH: number): number {
  let h = baseH;

  for (let w = 0; w < COMPILED_WAYS.length; w++) {
    const cw = COMPILED_WAYS[w];
    if (x < cw.minX || x > cw.maxX || z < cw.minZ || z > cw.maxZ) continue;

    let bestDist = Infinity;
    let bestY = h;
    for (let i = 0; i < cw.segs.length; i++) {
      const s = cw.segs[i];
      const t = Math.max(
        0,
        Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq2D),
      );
      const px = s.ax + s.dx * t;
      const pz = s.az + s.dz * t;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestDist) {
        bestDist = d;
        bestY = s.ay + s.dy * t;
      }
    }

    const fw = cw.def.floorHalfWidth;
    const outer = fw + cw.def.wallRun;
    if (bestDist < outer && bestY < h) {
      // Crisp flat-bottomed V-gorge: flat floor inside `fw`, linear wall rise across `wallRun`
      const wallT = Math.max(0, Math.min(1, (bestDist - fw) / cw.def.wallRun));
      const carved = bestY + (h - bestY) * wallT;
      if (carved < h) h = carved;
    }
  }

  // Carve flat approach thresholds immediately outside each tunnel entrance &
  // exit mouth so players can walk or fly cleanly through every portal arch!
  for (let ti = 0; ti < COMPILED_TUNNELS.length; ti++) {
    const ct = COMPILED_TUNNELS[ti];
    const pts = ct.def.points;
    const r = ct.def.radius;
    const drop = ct.def.floorDrop;

    for (let end = 0; end < 2; end++) {
      const pMouth = end === 0 ? pts[0] : pts[pts.length - 1];
      const pInner = end === 0 ? pts[1] : pts[pts.length - 2];
      // Outward horizontal unit vector pointing out of the tunnel mouth
      let ox = pMouth[0] - pInner[0];
      let oz = pMouth[2] - pInner[2];
      const oLen = Math.hypot(ox, oz) || 1;
      ox /= oLen;
      oz /= oLen;

      const rx = x - pMouth[0];
      const rz = z - pMouth[2];
      const along = rx * ox + rz * oz; // > 0 is outside the mouth, < 0 is inside rock
      if (along < -4 || along > 34) continue;
      const lat = Math.abs(-rx * oz + rz * ox);
      if (lat > r + 14) continue;

      const mouthFloor = pMouth[1] - drop;
      const latBlend = Math.max(0, Math.min(1, (lat - (r - 2)) / 16));
      const alongBlend =
        along < 0
          ? Math.max(0, Math.min(1, (-along) / 4))
          : Math.max(0, Math.min(1, (along - 18) / 16));
      const blend = Math.max(latBlend, alongBlend);
      const apronH = mouthFloor + (h - mouthFloor) * blend;
      if (apronH < h) h = apronH;
    }
  }

  return h;
}

// ---------------------------------------------------------------------------
// Terrain Triangle Cutout Query (opens cave mouths cleanly in `chunks.ts`)
// ---------------------------------------------------------------------------

/** Returns true when a terrain surface triangle with centroid `(x, y, z)` lies
 *  inside a tunnel's 3D bore near its entrance/exit portal and must be omitted
 *  so the cave opening is physically & visually open! */
export function isInsideTunnelCutout(x: number, y: number, z: number): boolean {
  for (let ti = 0; ti < COMPILED_TUNNELS.length; ti++) {
    const ct = COMPILED_TUNNELS[ti];
    if (
      x < ct.minX ||
      x > ct.maxX ||
      y < ct.minY ||
      y > ct.maxY ||
      z < ct.minZ ||
      z > ct.maxZ
    ) {
      continue;
    }
    const r = ct.def.radius;
    const floorDrop = ct.def.floorDrop;
    for (let si = 0; si < ct.segs.length; si++) {
      const s = ct.segs[si];
      // Extend cutout slightly (-0.06..1.06) past mouths so terrain curtains never hang over arches
      const rawT =
        ((x - s.ax) * s.dx + (y - s.ay) * s.dy + (z - s.az) * s.dz) / s.lenSq3D;
      const minT = si === 0 ? -0.14 : 0;
      const maxT = si === ct.segs.length - 1 ? 1.14 : 1;
      const t = Math.max(minT, Math.min(maxT, rawT));
      const cx = s.ax + s.dx * t;
      const cy = s.ay + s.dy * t;
      const cz = s.az + s.dz * t;

      const dx = x - cx;
      const dy = y - cy;
      const dz = z - cz;
      // Cut out terrain surface triangles above the tunnel floor and inside the stone arch collar
      if (dy > -floorDrop + 0.6 && dx * dx + dy * dy + dz * dz < (r - 0.6) * (r - 0.6)) {
        return true;
      }
    }
  }
  return false;
}

// ---------------------------------------------------------------------------
// 3D Tunnel Containment & Analytic Floor/Ceiling Queries (Flight, Walk, Camera)
// ---------------------------------------------------------------------------

export interface TunnelHit {
  tunnel: TunnelDef;
  /** Closest spine center point */
  cx: number;
  cy: number;
  cz: number;
  /** Unit tangent pointing downhill from intake to outlet */
  tx: number;
  ty: number;
  tz: number;
  /** Walkable flat stone floor height at this tunnel cross-section */
  floorY: number;
  /** Arched ceiling height above `(x, z)` at this cross-section */
  ceilingY: number;
  /** Normalized progress [0, 1] along tunnel */
  u: number;
}

/** Finds the active tunnel containing `(x, y, z)` (including a short capture
 *  funnel at each mouth), or `null` when outside all tunnels. */
export function findTunnelAt(
  x: number,
  y: number,
  z: number,
  extraPad = 0,
): TunnelHit | null {
  for (let ti = 0; ti < COMPILED_TUNNELS.length; ti++) {
    const ct = COMPILED_TUNNELS[ti];
    if (
      x < ct.minX ||
      x > ct.maxX ||
      y < ct.minY ||
      y > ct.maxY ||
      z < ct.minZ ||
      z > ct.maxZ
    ) {
      continue;
    }

    const r = ct.def.radius + extraPad;
    const drop = ct.def.floorDrop;

    let bestDistSq = Infinity;
    let bestSeg: PolySeg | null = null;
    let bestT = 0;

    for (let si = 0; si < ct.segs.length; si++) {
      const s = ct.segs[si];
      const rawT =
        ((x - s.ax) * s.dx + (y - s.ay) * s.dy + (z - s.az) * s.dz) / s.lenSq3D;
      const minT = si === 0 ? -0.08 : 0;
      const maxT = si === ct.segs.length - 1 ? 1.08 : 1;
      const t = Math.max(minT, Math.min(maxT, rawT));
      const px = s.ax + s.dx * t;
      const py = s.ay + s.dy * t;
      const pz = s.az + s.dz * t;
      const dSq = (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSeg = s;
        bestT = t;
      }
    }

    if (bestSeg && bestDistSq <= r * r) {
      const cx = bestSeg.ax + bestSeg.dx * bestT;
      const cy = bestSeg.ay + bestSeg.dy * bestT;
      const cz = bestSeg.az + bestSeg.dz * bestT;
      const horizSq = (x - cx) ** 2 + (z - cz) ** 2;
      const archRise = Math.sqrt(
        Math.max(4, ct.def.radius * ct.def.radius - horizSq),
      );
      return {
        tunnel: ct.def,
        cx,
        cy,
        cz,
        tx: bestSeg.dx / bestSeg.len3D,
        ty: bestSeg.dy / bestSeg.len3D,
        tz: bestSeg.dz / bestSeg.len3D,
        floorY: cy - drop,
        ceilingY: cy + archRise,
        u: Math.max(0, Math.min(1, bestSeg.u0 + (bestSeg.u1 - bestSeg.u0) * bestT)),
      };
    }
  }
  return null;
}

/** Smoothly guides & constrains an airborne pilot inside a 3D rock tunnel so
 *  wingsuiting, freefalling, or gliding through tunnels never clips out through
 *  the curved ceiling or side walls! Returns `true` if inside a tunnel. */
export function constrainFlightInTunnel(
  pos: { x: number; y: number; z: number },
  state: { heading: number; velY: number; forward: number },
  dt: number,
): TunnelHit | null {
  const hit = findTunnelAt(pos.x, pos.y, pos.z, 2.5);
  if (!hit) return null;

  const maxHoriz = hit.tunnel.radius - 2.4;
  const rx = pos.x - hit.cx;
  const rz = pos.z - hit.cz;
  const hDist = Math.hypot(rx, rz);
  if (hDist > maxHoriz && hDist > 1e-4) {
    const scale = maxHoriz / hDist;
    pos.x = hit.cx + rx * scale;
    pos.z = hit.cz + rz * scale;
  }

  // Keep pilot below the arched rock ceiling (landing on `floorY` is handled
  // normally by `surfaceHeight` so players can land & walk inside tunnels!)
  const maxY = hit.ceilingY - 2.0;
  if (pos.y > maxY) {
    pos.y = maxY;
    const minSink = hit.ty * Math.max(14, state.forward);
    if (state.velY > minSink) state.velY = minSink;
  }

  // Gentle slipstream alignment toward the tunnel's downhill tangent when near walls
  const wallProximity = Math.max(0, (hDist - maxHoriz * 0.45) / (maxHoriz * 0.55));
  if (wallProximity > 0) {
    const targetHeading = Math.atan2(hit.tx, hit.tz);
    let diff = targetHeading - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += diff * Math.min(1, wallProximity * 3.8 * dt);
  }

  return hit;
}
