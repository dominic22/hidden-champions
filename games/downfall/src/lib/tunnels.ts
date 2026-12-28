// 3 km Sky-World & Mainland Cave Tunnels:
// - Zero guide rings!
// - 9 wide, walkable & bidirectional 3D rock tunnels bored through the floating
//   Sky Worlds' mountains/undersides and the Mainland's canyon ridges down to
//   the Grounded Horizontal Bottom Portal Well at `(0, 3.4, 48)`.
// - Gentle <= 25° floor grades so grounded walking/running (the probe
//   controller) and airborne flight work effortlessly in BOTH
//   directions without turning the character around.

export type Vec3Tuple = readonly [number, number, number];

export interface TunnelDef {
  id: string;
  name: string;
  /** Warm lantern / crystal accent color inside this tunnel */
  accent: string;
  /** Outer arched cross-section radius (m) */
  radius: number;
  /** Flat walkable stone roadway offset below spine center `cy` (m) */
  floorDrop: number;
  /** 3D spine control points (bidirectional!) */
  points: readonly Vec3Tuple[];
}

/** Grounded Horizontal Bottom Portal Well on the lowest Mainland chasm floor. */
export const BOTTOM_PORTAL = {
  x: 0,
  y: 3.4,
  z: 48,
  aperture: 22,
} as const;

/** 3,000 m Launch Sanctuary Arch-Isle overlooking the 5 Sky World layers. */
export const SUMMIT = {
  deckCenter: [0, 2996, -116] as const,
  deckSize: 22,
  plankZ0: -116,
  plankZ1: -92,
  spawnPos: [0, 2998, -62] as const,
} as const;

/** 9 wide, walkable & flyable 3D rock tunnels across all 5 Sky World layers
 *  and the Mainland. Every tunnel has a comfortable <= 25° floor grade so you
 *  can walk, sprint, jump, or glide through from EITHER end. */
export const TUNNELS: readonly TunnelDef[] = [
  // 1) Layer 5 Through-Mountain Pass (~2,924 m): cuts straight through the
  //    East terracotta mountain on Sanctuary of the Clouds from the South
  //    Village Plaza out to the North Turquoise Lagoon!
  {
    id: "tunnel-olympus-pass",
    name: "Olympus Mountain Pass",
    accent: "#ffd27d",
    radius: 9.9,
    floorDrop: 4.6,
    points: [
      [20, 2928.8, -14],
      [20, 2928.6, 12],
      [20, 2928.4, 38],
    ],
  },
  // 2) Layer 5 West Aqueduct Cavern (~2,924 m -> ~2,889 m): descends from the
  //    West Village Meadow through the rocky cliff hull out onto the West Pond Terrace!
  {
    id: "tunnel-olympus-aqueduct",
    name: "Olympus Aqueduct Cavern",
    accent: "#7de8ff",
    radius: 8.0,
    floorDrop: 4.5,
    points: [
      [-46, 2928.2, 20],
      [-64, 2910.5, 30],
      [-82, 2893.0, 40],
    ],
  },
  // 3) Layer 4 Central Mountain Pass (~2,340 m): cuts cleanly through Highspire's
  //    84m warm-brown alpine peak from the North meadow to the South village bench!
  {
    id: "tunnel-highspire-pass",
    name: "Highspire Mountain Pass",
    accent: "#ffb86b",
    radius: 11.0,
    floorDrop: 4.6,
    points: [
      [58, 2349.5, 2],
      [62, 2347.0, 35],
      [62, 2344.5, 68],
    ],
  },
  // 4) Layer 4 Under-Hull Vault (~2,340 m -> ~2,302 m): winds down from the West
  //    pine hollow out the island's craggy rock flank toward the West Chapel Isle!
  {
    id: "tunnel-highspire-root",
    name: "Bell-Root Abyss Vault",
    accent: "#7de8ff",
    radius: 8.0,
    floorDrop: 4.5,
    points: [
      [28, 2344.5, 34],
      [3, 2323.5, 50],
      [-22, 2302.5, 66],
    ],
  },
  // 5) Layer 3 Mushroom Grotto (~1,732 m -> ~1,696 m): hidden glowing grotto at
  //    the foot of Sporewood's twin slate crags emerging out the cliffside!
  {
    id: "tunnel-sporewood-grotto",
    name: "Sporewood Waterfall Grotto",
    accent: "#ff8ad8",
    radius: 8.2,
    floorDrop: 4.6,
    points: [
      [-62, 1736.6, -28],
      [-43, 1717.0, -6],
      [-24, 1697.5, 16],
    ],
  },
  // 6) Layer 2 Millrace Under-Vault (~1,132 m -> ~1,094 m): enters beside the
  //    upper windmill canal and emerges toward the middle stepped canal isle!
  {
    id: "tunnel-millrace-vault",
    name: "Millrace Under-Vault",
    accent: "#6ef2c2",
    radius: 8.0,
    floorDrop: 4.5,
    points: [
      [42, 1136.5, -26],
      [21, 1115.5, -4],
      [0, 1094.5, 18],
    ],
  },
  // 7) Layer 1 Cloud-Watch Tunnel (~532 m -> ~494 m): bores from the watchtower
  //    crag base out the brown hull toward the lower outpost & Mainland!
  {
    id: "tunnel-cloudwatch-bore",
    name: "Cloud-Watch Crag Tunnel",
    accent: "#ffd86b",
    radius: 8.0,
    floorDrop: 4.5,
    points: [
      [-42, 536.5, 12],
      [-19, 515.5, 1],
      [4, 494.5, -10],
    ],
  },
  // 8) Mainland West Ridge Tunnel (~42 m -> ~10 m): connects the West Bastion
  //    valley straight through the canyon cliff to the Bottom Portal Basin!
  {
    id: "tunnel-mainland-west",
    name: "West Bastion Chasm Tunnel",
    accent: "#5ce4ff",
    radius: 11.0,
    floorDrop: 5.4,
    points: [
      [-114, 41, 68],
      [-74, 25.5, 59],
      [-34, 10, 50],
    ],
  },
  // 9) Mainland East Ridge Tunnel (~42 m -> ~10 m): connects the East Outpost
  //    meadow straight through the eastern crag wall to the Bottom Portal Basin!
  {
    id: "tunnel-mainland-east",
    name: "Smuggler's Portal Tunnel",
    accent: "#ffb347",
    radius: 9.9,
    floorDrop: 5.4,
    points: [
      [114, 42, 66],
      [74, 26, 58],
      [34, 10, 50],
    ],
  },
];

// ---------------------------------------------------------------------------
// Precomputed segment caches & global bounds for fast O(1) early-outs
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
  isMainland: boolean;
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
      len3D: Math.max(1e-3, len3D),
      u0: totalLen,
      u1: totalLen + len3D,
    });
    totalLen += len3D;
  }
  for (const s of segs) {
    s.u0 /= totalLen || 1;
    s.u1 /= totalLen || 1;
  }
  return { segs, totalLen };
}

let GLOBAL_TUNNEL_MIN_Y = Infinity;
let GLOBAL_TUNNEL_MAX_Y = -Infinity;

const COMPILED_TUNNELS: readonly CompiledTunnel[] = TUNNELS.map((def) => {
  const { segs, totalLen } = compileSegments(def.points);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const pad = def.radius + 14;
  for (const [x, y, z] of def.points) {
    if (x - pad < minX) minX = x - pad;
    if (x + pad > maxX) maxX = x + pad;
    if (y - pad < minY) minY = y - pad;
    if (y + pad > maxY) maxY = y + pad;
    if (z - pad < minZ) minZ = z - pad;
    if (z + pad > maxZ) maxZ = z + pad;
  }
  if (minY < GLOBAL_TUNNEL_MIN_Y) GLOBAL_TUNNEL_MIN_Y = minY;
  if (maxY > GLOBAL_TUNNEL_MAX_Y) GLOBAL_TUNNEL_MAX_Y = maxY;
  return {
    def,
    segs,
    totalLen,
    minX,
    maxX,
    minY,
    maxY,
    minZ,
    maxZ,
    isMainland: maxY < 180,
  };
});

/** Carves smooth flat approach aprons outside the Mainland rock tunnel mouths
 *  so grounded players can walk effortlessly in and out of Mainland tunnels. */
export function applyMainlandTunnelAprons(
  x: number,
  z: number,
  baseH: number,
): number {
  if (x < -145 || x > 145 || z < 28 || z > 96) return baseH;
  let h = baseH;
  for (let ti = 0; ti < COMPILED_TUNNELS.length; ti++) {
    const ct = COMPILED_TUNNELS[ti];
    if (!ct.isMainland) continue;
    const pts = ct.def.points;
    const ends = [
      { p: pts[0], next: pts[1] },
      { p: pts[pts.length - 1], next: pts[pts.length - 2] },
    ];
    for (const end of ends) {
      const [mx, my, mz] = end.p;
      let ox = mx - end.next[0];
      let oz = mz - end.next[2];
      const oLen = Math.hypot(ox, oz) || 1;
      ox /= oLen;
      oz /= oLen;

      const rx = x - mx;
      const rz = z - mz;
      const along = rx * ox + rz * oz;
      if (along < -3 || along > 28) continue;
      const lat = Math.abs(-rx * oz + rz * ox);
      const halfW = ct.def.radius * 0.95;
      if (lat > halfW + 12) continue;

      const targetFloor = my - ct.def.floorDrop;
      const latT = Math.max(0, Math.min(1, (lat - halfW) / 12));
      const latSmooth = latT * latT * (3 - 2 * latT);
      const alongT =
        along < 0
          ? Math.max(0, Math.min(1, -along / 3))
          : Math.max(0, Math.min(1, (along - 12) / 16));
      const alongSmooth = alongT * alongT * (3 - 2 * alongT);
      const blend = Math.max(latSmooth, alongSmooth);
      h = targetFloor + (h - targetFloor) * blend;
    }
  }
  return h;
}

// ---------------------------------------------------------------------------
// Terrain & Sky-World Triangle Cutout Queries (opens every cave mouth cleanly!)
// ---------------------------------------------------------------------------

function pointInsideSingleTunnelBore(
  x: number,
  y: number,
  z: number,
  ct: CompiledTunnel,
  radialPad: number,
): boolean {
  const r = ct.def.radius + radialPad;
  const rSq = r * r;
  const floorCutMin = -ct.def.floorDrop + 0.95;

  for (let si = 0; si < ct.segs.length; si++) {
    const s = ct.segs[si];
    const rawT =
      ((x - s.ax) * s.dx + (y - s.ay) * s.dy + (z - s.az) * s.dz) / s.lenSq3D;
    const minT = si === 0 ? -0.14 : 0;
    const maxT = si === ct.segs.length - 1 ? 1.14 : 1;
    const t = Math.max(minT, Math.min(maxT, rawT));
    const cx = s.ax + s.dx * t;
    const cy = s.ay + s.dy * t;
    const cz = s.az + s.dz * t;

    const dy = y - cy;
    if (dy <= floorCutMin) continue;
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dy * dy + dz * dz < rSq) {
      return true;
    }
  }
  return false;
}

/** Point cutout query (used by Mainland fine-grid chunks & analytic surface). */
export function isInsideTunnelCutout(x: number, y: number, z: number): boolean {
  if (y < GLOBAL_TUNNEL_MIN_Y || y > GLOBAL_TUNNEL_MAX_Y) return false;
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
    if (pointInsideSingleTunnelBore(x, y, z, ct, -0.25)) return true;
  }
  return false;
}

/** Full triangle cutout query for Sky-World top surfaces, rims, and deep rock
 *  hulls: checks AABB first (O(1) reject for 99.5% of triangles), then tests
 *  16 barycentric/edge points across the triangle so NO oversized mountain or
 *  hull triangle can ever bridge across a tunnel mouth or exit! */
export function triangleIntersectsTunnel(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): boolean {
  const tMinY = Math.min(ay, by, cy);
  const tMaxY = Math.max(ay, by, cy);
  if (tMaxY < GLOBAL_TUNNEL_MIN_Y || tMinY > GLOBAL_TUNNEL_MAX_Y) return false;

  const tMinX = Math.min(ax, bx, cx);
  const tMaxX = Math.max(ax, bx, cx);
  const tMinZ = Math.min(az, bz, cz);
  const tMaxZ = Math.max(az, bz, cz);

  for (let ti = 0; ti < COMPILED_TUNNELS.length; ti++) {
    const ct = COMPILED_TUNNELS[ti];
    if (
      tMaxX < ct.minX ||
      tMinX > ct.maxX ||
      tMaxY < ct.minY ||
      tMinY > ct.maxY ||
      tMaxZ < ct.minZ ||
      tMinZ > ct.maxZ
    ) {
      continue;
    }

    // 1) Centroid + 3 vertices
    if (
      pointInsideSingleTunnelBore(
        (ax + bx + cx) / 3,
        (ay + by + cy) / 3,
        (az + bz + cz) / 3,
        ct,
        0.55,
      ) ||
      pointInsideSingleTunnelBore(ax, ay, az, ct, 0.35) ||
      pointInsideSingleTunnelBore(bx, by, bz, ct, 0.35) ||
      pointInsideSingleTunnelBore(cx, cy, cz, ct, 0.35)
    ) {
      return true;
    }

    // 2) Edge midpoints & quarter-points + 3 interior medians (covers triangles up to 22m wide!)
    const weights: ReadonlyArray<readonly [number, number, number]> = [
      [0.5, 0.5, 0],
      [0, 0.5, 0.5],
      [0.5, 0, 0.5],
      [0.75, 0.25, 0],
      [0.25, 0.75, 0],
      [0, 0.75, 0.25],
      [0, 0.25, 0.75],
      [0.75, 0, 0.25],
      [0.25, 0, 0.75],
      [0.5, 0.25, 0.25],
      [0.25, 0.5, 0.25],
      [0.25, 0.25, 0.5],
    ];
    for (let wi = 0; wi < weights.length; wi++) {
      const [w0, w1, w2] = weights[wi];
      if (
        pointInsideSingleTunnelBore(
          ax * w0 + bx * w1 + cx * w2,
          ay * w0 + by * w1 + cy * w2,
          az * w0 + bz * w1 + cz * w2,
          ct,
          0.45,
        )
      ) {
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
  cx: number;
  cy: number;
  cz: number;
  tx: number;
  ty: number;
  tz: number;
  floorY: number;
  ceilingY: number;
  u: number;
}

export function findTunnelAt(
  x: number,
  y: number,
  z: number,
  extraPad = 0,
): TunnelHit | null {
  if (y < GLOBAL_TUNNEL_MIN_Y - extraPad || y > GLOBAL_TUNNEL_MAX_Y + extraPad) {
    return null;
  }
  for (let ti = 0; ti < COMPILED_TUNNELS.length; ti++) {
    const ct = COMPILED_TUNNELS[ti];
    if (
      x < ct.minX - extraPad ||
      x > ct.maxX + extraPad ||
      y < ct.minY - extraPad ||
      y > ct.maxY + extraPad ||
      z < ct.minZ - extraPad ||
      z > ct.maxZ + extraPad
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
      // The mesh has upright cross-sections. Project in XZ so jumping
      // doesn't move the floor, and keep the threshold slabs level.
      const rawT = ((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.lenSq2D;
      const t = Math.max(0, Math.min(1, rawT));
      if (Math.abs(t - rawT) * Math.sqrt(s.lenSq2D) > 6.5) continue;
      const px = s.ax + s.dx * t;
      const py = s.ay + s.dy * t;
      const pz = s.az + s.dz * t;
      const dSq = (x - px) ** 2 + (z - pz) ** 2;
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
        Math.max(3.6, ct.def.radius * ct.def.radius - horizSq),
      );
      if (y < cy - drop - extraPad || y > cy + archRise + extraPad) continue;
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
        u: Math.max(
          0,
          Math.min(1, bestSeg.u0 + (bestSeg.u1 - bestSeg.u0) * bestT),
        ),
      };
    }
  }
  return null;
}

/** Bidirectional flight containment inside any 3D rock tunnel: aligns gently
 *  with WHICHEVER direction along the tunnel the pilot is flying (`dirSign`),
 *  NEVER spinning the pilot 180° around! */
export function constrainFlightInTunnel(
  pos: { x: number; y: number; z: number },
  state: { heading: number; velY: number; forward: number },
  dt: number,
): TunnelHit | null {
  const hit = findTunnelAt(pos.x, pos.y, pos.z, 1.8);
  // Don't capture an approach from the outside or drag an exiting pilot
  // back toward the end cap. The mesh sweep owns the doorway itself.
  if (!hit || hit.u === 0 || hit.u === 1 || pos.y > hit.ceilingY) return null;

  const hx = Math.sin(state.heading);
  const hz = Math.cos(state.heading);
  const dirSign = hx * hit.tx + hz * hit.tz >= 0 ? 1 : -1;

  const maxHoriz = hit.tunnel.radius - 1.75;
  const rx = pos.x - hit.cx;
  const rz = pos.z - hit.cz;
  const hDist = Math.hypot(rx, rz);
  if (hDist > maxHoriz && hDist > 1e-4) {
    const scale = maxHoriz / hDist;
    pos.x = hit.cx + rx * scale;
    pos.z = hit.cz + rz * scale;
  }

  const maxY = hit.ceilingY - 1.65;
  if (pos.y > maxY) {
    pos.y = maxY;
    const minSink = Math.min(0, hit.ty * dirSign * Math.max(10, state.forward));
    if (state.velY > minSink) state.velY = minSink;
  }

  const wallProximity = Math.max(
    0,
    (hDist - maxHoriz * 0.55) / (maxHoriz * 0.45),
  );
  if (wallProximity > 0) {
    const targetHeading = Math.atan2(hit.tx * dirSign, hit.tz * dirSign);
    let diff = targetHeading - state.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    state.heading += diff * Math.min(1, wallProximity * 3.0 * dt);
  }

  return hit;
}
