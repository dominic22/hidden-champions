"use client";

// 3 km Guided Airways & 3D Bored Rock Tunnels (`src/lib/tunnels.ts`):
// - Renders the 5 chiseled low-poly stone cavern tubes boring through the
//   3,165 m massif (inward-facing vaulted rock walls, flat 11 m stone
//   walkways, structural stone ribs, glowing crystal clusters, and flanged
//   voussoir portal collars with tall rune obelisks sealing into the cliff
//   cutouts).
// - Mounts a single fixed Rapier `TrimeshCollider` over all 5 tunnel bores so
//   grounded `<Ecctrl>` walking/running works seamlessly through every cave.
// - Renders 3D low-poly Stone-and-Rune Guide Rings & directional chevrons
//   along Ways A, B, and C from y = 2,960 m down to the Bottom Portal Basin.

import { useEffect, useMemo } from "react";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial } from "@/lib/palette";
import { useGameStore } from "@/lib/store";
import {
  GUIDED_WAYS,
  TUNNELS,
  type GuidedWayDef,
  type TunnelDef,
  type Vec3Tuple,
} from "@/lib/tunnels";
import { resolveWorld, type ResolvedWorld } from "@/lib/worlds";

const UP = new THREE.Vector3(0, 1, 0);

function hashInt(a: number, b: number): number {
  let n = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function addPart(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  color: THREE.Color,
  matrix: THREE.Matrix4,
): void {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  if (flat !== geo) geo.dispose();
  flat.deleteAttribute("uv");
  flat.applyMatrix4(matrix);
  flat.computeVertexNormals();
  const n = flat.attributes.position.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    cols[i * 3] = color.r;
    cols[i * 3 + 1] = color.g;
    cols[i * 3 + 2] = color.b;
  }
  flat.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  bucket.push(flat);
}

/** Sample a polyline at normalized arc-length `u` (may extrapolate slightly
 *  outside `[0, 1]` for clean portal collars). */
function samplePolyline(
  pts: readonly Vec3Tuple[],
  u: number,
): { pos: THREE.Vector3; tan: THREE.Vector3 } {
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = Math.hypot(
      pts[i + 1][0] - pts[i][0],
      pts[i + 1][1] - pts[i][1],
      pts[i + 1][2] - pts[i][2],
    );
    segLens.push(d);
    total += d;
  }
  const target = u * total;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (target <= acc + len || i === segLens.length - 1) {
      const localT = len > 1e-4 ? (target - acc) / len : 0;
      const [ax, ay, az] = pts[i];
      const [bx, by, bz] = pts[i + 1];
      const pos = new THREE.Vector3(
        ax + (bx - ax) * localT,
        ay + (by - ay) * localT,
        az + (bz - az) * localT,
      );
      const tan = new THREE.Vector3(bx - ax, by - ay, bz - az).normalize();
      return { pos, tan };
    }
    acc += len;
  }
  return {
    pos: new THREE.Vector3(...pts[0]),
    tan: new THREE.Vector3(0, -1, 0),
  };
}

/** Build one 3D chiseled rock tunnel tube + flanged portal archways + interior
 *  glowing crystals + collider triangles. */
function buildSingleTunnel(
  def: TunnelDef,
  tIdx: number,
  stoneCol: THREE.Color,
  stoneDarkCol: THREE.Color,
  stoneLightCol: THREE.Color,
  stoneBuckets: THREE.BufferGeometry[],
  litCaveBuckets: THREE.BufferGeometry[],
  glowBuckets: THREE.BufferGeometry[],
  colVerts: number[],
  colIndices: number[],
): void {
  const RINGS = 26;
  const PROF = 10; // 0..9 closed loop: 0 & 9 form the flat stone walkway floor!
  const r = def.radius;
  const drop = def.floorDrop;
  const accentCol = new THREE.Color(def.accent);
  const floorCol = stoneLightCol.clone().lerp(accentCol, 0.14);
  const wallTint = stoneDarkCol.clone().lerp(accentCol, 0.12);

  // Cross-section local (lx, ly) angles around the vaulted arch:
  // v0 = (-halfFloor, -drop), v1..v8 = arch from -145° over top (+90°) to -35°, v9 = (+halfFloor, -drop)
  const halfFloor = Math.min(r * 0.62, Math.sqrt(Math.max(9, r * r - drop * drop)) * 0.82);
  const baseAngles = [
    Math.PI + 0.36,
    Math.PI - 0.08,
    Math.PI * 0.76,
    Math.PI * 0.58,
    Math.PI * 0.42,
    Math.PI * 0.24,
    0.08,
    -0.36,
  ];

  const ringVerts: THREE.Vector3[][] = [];
  const ringFrames: { pos: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; tan: THREE.Vector3 }[] = [];

  for (let k = 0; k <= RINGS; k++) {
    // Extend slightly (-0.035 .. 1.035) so flanged stone portals protrude cleanly from cliff walls
    const u = -0.035 + (k / RINGS) * 1.07;
    const { pos, tan } = samplePolyline(def.points, u);
    const right = new THREE.Vector3().crossVectors(UP, tan).normalize();
    if (right.lengthSq() < 0.01) right.set(1, 0, 0);
    // Keep horizontal walkway floor level in roll (`horizRight` has y = 0!)
    const horizRight = new THREE.Vector3(tan.z, 0, -tan.x).normalize();
    const archUp = new THREE.Vector3().crossVectors(tan, horizRight).normalize();
    if (archUp.y < 0) archUp.negate();

    ringFrames.push({ pos, right: horizRight, up: archUp, tan });

    const endFade = Math.min(k / 3, (RINGS - k) / 3, 1);
    const pts: THREE.Vector3[] = [];

    // v0: left floor edge
    pts.push(
      pos
        .clone()
        .addScaledVector(horizRight, -halfFloor)
        .add(new THREE.Vector3(0, -drop, 0)),
    );

    // v1..v8: chiseled rock vault
    for (let p = 0; p < 8; p++) {
      const ang = baseAngles[p];
      const jitter = (hashInt(tIdx * 97 + k * 13 + p, p * 31 + k) - 0.5) * 1.6 * endFade;
      const rad = r + jitter;
      const lx = Math.cos(ang) * rad;
      const ly = Math.sin(ang) * rad;
      const v = pos
        .clone()
        .addScaledVector(horizRight, lx)
        .add(new THREE.Vector3(0, Math.max(-drop + 1.4, ly), 0));
      pts.push(v);
    }

    // v9: right floor edge
    pts.push(
      pos
        .clone()
        .addScaledVector(horizRight, halfFloor)
        .add(new THREE.Vector3(0, -drop, 0)),
    );

    ringVerts.push(pts);
  }

  // Emit inward-facing tunnel tube triangles + collider mesh
  const baseColVertex = colVerts.length / 3;
  for (let k = 0; k <= RINGS; k++) {
    for (let p = 0; p < PROF; p++) {
      const v = ringVerts[k][p];
      colVerts.push(v.x, v.y, v.z);
    }
  }

  const wallPos: number[] = [];
  const wallCols: number[] = [];
  const pushTri = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    col: THREE.Color,
  ) => {
    wallPos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let n = 0; n < 3; n++) wallCols.push(col.r, col.g, col.b);
  };

  for (let k = 0; k < RINGS; k++) {
    for (let p = 0; p < PROF; p++) {
      const pn = (p + 1) % PROF;
      const a = ringVerts[k][p];
      const b = ringVerts[k][pn];
      const c = ringVerts[k + 1][p];
      const d = ringVerts[k + 1][pn];

      const isFloor = p === PROF - 1; // segment connecting v9 -> v0 is the flat stone walkway!
      const shade = 0.9 + hashInt(k * 17 + p, tIdx * 43) * 0.2;
      const triCol = (isFloor ? floorCol : wallTint).clone().multiplyScalar(shade);

      // Inward-facing winding (normals point INTO the tunnel bore; floor points +Y UP!)
      pushTri(a, c, b, triCol);
      pushTri(b, c, d, triCol);

      const ia = baseColVertex + k * PROF + p;
      const ib = baseColVertex + k * PROF + pn;
      const ic = baseColVertex + (k + 1) * PROF + p;
      const id = baseColVertex + (k + 1) * PROF + pn;
      colIndices.push(ia, ic, ib, ib, ic, id);
    }
  }

  const tubeGeo = new THREE.BufferGeometry();
  tubeGeo.setAttribute("position", new THREE.Float32BufferAttribute(wallPos, 3));
  tubeGeo.setAttribute("color", new THREE.Float32BufferAttribute(wallCols, 3));
  tubeGeo.computeVertexNormals();
  litCaveBuckets.push(tubeGeo);

  // Monumental flanged stone portal collars + twin glowing Rune Obelisks at both mouths!
  const m4 = new THREE.Matrix4();
  const qRot = new THREE.Quaternion();
  const scaleV = new THREE.Vector3();

  for (const endIdx of [1, RINGS - 1]) {
    const f = ringFrames[endIdx];
    const basis = new THREE.Matrix4().makeBasis(f.right, UP, f.tan);
    qRot.setFromRotationMatrix(basis);

    // Wide stone flange collar sealing the terrain cutout (`r - 1` out to `r + 8.5 m`)
    const VOUSSOIRS = 13;
    for (let v = 0; v < VOUSSOIRS; v++) {
      const theta = -0.28 + (v / (VOUSSOIRS - 1)) * (Math.PI + 0.56);
      const rad = r + 2.4;
      const lx = Math.cos(theta) * rad;
      const ly = Math.max(-drop + 0.5, Math.sin(theta) * rad);
      const worldP = f.pos
        .clone()
        .addScaledVector(f.right, lx)
        .add(new THREE.Vector3(0, ly, 0));

      const blockQ = qRot
        .clone()
        .multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1),
            theta - Math.PI * 0.5,
          ),
        );
      scaleV.set(v === 6 ? 7.2 : 6.4, 8.2, 7.6);
      m4.compose(worldP, blockQ, scaleV);
      addPart(
        stoneBuckets,
        new THREE.BoxGeometry(1, 1, 1),
        v % 2 === 0 ? stoneLightCol : stoneCol,
        m4,
      );

      // Glowing rune stud on the inner portal arch
      if (v % 2 === 1) {
        const runeP = f.pos
          .clone()
          .addScaledVector(f.right, Math.cos(theta) * (r - 0.3))
          .add(new THREE.Vector3(0, Math.max(-drop + 1.2, Math.sin(theta) * (r - 0.3)), 0));
        scaleV.set(1.3, 1.9, 1.3);
        m4.compose(runeP, blockQ, scaleV);
        addPart(glowBuckets, new THREE.OctahedronGeometry(1, 0), accentCol, m4);
      }
    }

    // Twin 16 m tall Beacon Obelisks flanking the mouth apron so divers spot tunnels from afar!
    const outDir = endIdx === 1 ? -1 : 1;
    for (const side of [-1, 1]) {
      const obeliskBase = f.pos
        .clone()
        .addScaledVector(f.right, side * (r + 5.5))
        .addScaledVector(f.tan, outDir * 5.5)
        .setY(f.pos.y - drop);

      scaleV.set(2.8, 13.5, 2.8);
      m4.compose(
        obeliskBase.clone().add(new THREE.Vector3(0, 6.75, 0)),
        new THREE.Quaternion(),
        scaleV,
      );
      addPart(stoneBuckets, new THREE.CylinderGeometry(0.65, 1.0, 1, 6), stoneLightCol, m4);

      scaleV.set(1.8, 3.2, 1.8);
      m4.compose(
        obeliskBase.clone().add(new THREE.Vector3(0, 15.2, 0)),
        new THREE.Quaternion(),
        scaleV,
      );
      addPart(glowBuckets, new THREE.OctahedronGeometry(1, 0), accentCol, m4);
    }
  }

  // Interior glowing crystal clusters & overhead rune strips every 3 rings
  for (let k = 3; k <= RINGS - 3; k += 3) {
    const f = ringFrames[k];
    for (const side of [-1, 1]) {
      const crysPos = f.pos
        .clone()
        .addScaledVector(f.right, side * (halfFloor - 0.6))
        .add(new THREE.Vector3(0, -drop + 1.4, 0));
      qRot.setFromEuler(new THREE.Euler(0.2 * side, k * 0.7, -0.32 * side));
      scaleV.set(1.1, 2.8, 1.1);
      m4.compose(crysPos, qRot, scaleV);
      addPart(glowBuckets, new THREE.OctahedronGeometry(1, 0), accentCol, m4);
    }
    // Overhead luminous ceiling keystone
    const ceilPos = f.pos.clone().add(new THREE.Vector3(0, r - 0.9, 0));
    scaleV.set(2.2, 0.65, 3.4);
    qRot.setFromUnitVectors(new THREE.Vector3(0, 0, 1), f.tan);
    m4.compose(ceilPos, qRot, scaleV);
    addPart(glowBuckets, new THREE.OctahedronGeometry(1, 0), accentCol, m4);
  }
}

/** Build sculpted Stone-and-Rune Guide Rings & directional chevrons along a
 *  Guided Way from 3,000 m down to the Bottom Portal Basin! */
function buildGuidedWayRings(
  way: GuidedWayDef,
  ringCount: number,
  stoneCol: THREE.Color,
  stoneLightCol: THREE.Color,
  stoneBuckets: THREE.BufferGeometry[],
  glowBuckets: THREE.BufferGeometry[],
): void {
  const accentCol = new THREE.Color(way.accent);
  const RING_R = 13.5;
  const SEGMENTS = 8;
  const m4 = new THREE.Matrix4();
  const qRot = new THREE.Quaternion();
  const scaleV = new THREE.Vector3();

  for (let i = 0; i < ringCount; i++) {
    const u = 0.03 + (i / Math.max(1, ringCount - 1)) * 0.91;
    const { pos, tan } = samplePolyline(way.points, u);
    // Float ring in the sweet-spot aerial chute lane (~24 m above the carved floor)
    const center = pos.clone().add(new THREE.Vector3(0, 24, 0));

    const right = new THREE.Vector3(tan.z, 0, -tan.x).normalize();
    if (right.lengthSq() < 0.01) right.set(1, 0, 0);
    const localUp = new THREE.Vector3().crossVectors(tan, right).normalize();
    if (localUp.y < 0) localUp.negate();
    const basis = new THREE.Matrix4().makeBasis(right, localUp, tan);
    qRot.setFromRotationMatrix(basis);

    const chord = (2 * Math.PI * RING_R) / SEGMENTS;
    for (let s = 0; s < SEGMENTS; s++) {
      const a = (s / SEGMENTS) * Math.PI * 2 + Math.PI / SEGMENTS;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const segPos = center
        .clone()
        .addScaledVector(right, ca * RING_R)
        .addScaledVector(localUp, sa * RING_R);
      const segQ = qRot
        .clone()
        .multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 0, 1),
            a + Math.PI * 0.5,
          ),
        );

      // Outer chiseled stone segment
      scaleV.set(chord * 0.92, 1.85, 2.1);
      m4.compose(segPos, segQ, scaleV);
      addPart(
        stoneBuckets,
        new THREE.BoxGeometry(1, 1, 1),
        s % 2 === 0 ? stoneLightCol : stoneCol,
        m4,
      );

      // Inner luminous guide rim
      const innerPos = center
        .clone()
        .addScaledVector(right, ca * (RING_R - 1.25))
        .addScaledVector(localUp, sa * (RING_R - 1.25));
      scaleV.set(chord * 0.78, 0.55, 0.9);
      m4.compose(innerPos, segQ, scaleV);
      addPart(glowBuckets, new THREE.BoxGeometry(1, 1, 1), accentCol, m4);
    }

    // Center directional wind-chevron diamond pointing downhill along `tan`
    const chevPos = center.clone().addScaledVector(localUp, -RING_R + 3.2);
    scaleV.set(1.4, 1.4, 4.2);
    m4.compose(chevPos, qRot, scaleV);
    addPart(glowBuckets, new THREE.OctahedronGeometry(1, 0), accentCol, m4);
  }
}

function buildAllTunnelsAndWays(world: ResolvedWorld) {
  const stoneBuckets: THREE.BufferGeometry[] = [];
  const litCaveBuckets: THREE.BufferGeometry[] = [];
  const glowBuckets: THREE.BufferGeometry[] = [];
  const colVerts: number[] = [];
  const colIndices: number[] = [];

  const stoneCol = new THREE.Color(world.palette.terrain.cliffSlate);
  const stoneLightCol = new THREE.Color(world.palette.terrain.cliffHigh);
  const stoneDarkCol = new THREE.Color(world.palette.terrain.cliffDeep);

  TUNNELS.forEach((def, idx) => {
    buildSingleTunnel(
      def,
      idx,
      stoneCol,
      stoneDarkCol,
      stoneLightCol,
      stoneBuckets,
      litCaveBuckets,
      glowBuckets,
      colVerts,
      colIndices,
    );
  });

  const ringCounts = [16, 10, 10];
  GUIDED_WAYS.forEach((way, idx) => {
    buildGuidedWayRings(
      way,
      ringCounts[idx] ?? 10,
      stoneCol,
      stoneLightCol,
      stoneBuckets,
      glowBuckets,
    );
  });

  const merge = (arr: THREE.BufferGeometry[]) => {
    const out = mergeGeometries(arr);
    if (!out) throw new Error("tunnels geometry failed to merge");
    return out;
  };

  return {
    stone: merge(stoneBuckets),
    litCave: merge(litCaveBuckets),
    glow: merge(glowBuckets),
    colliderVertices: new Float32Array(colVerts),
    colliderIndices: new Uint32Array(colIndices),
  };
}

const stoneMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.88,
  metalness: 0.02,
});

// Subtle crystal-bounce emissive on interior tunnel walls so caves are
// richly readable while flying/walking deep inside the 3 km mountain!
const caveInteriorMat = createLowPolyMaterial({
  vertexColors: true,
  roughness: 0.9,
  metalness: 0.02,
  emissive: "#4c5270",
  emissiveIntensity: 0.42,
});

const glowMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  fog: false,
});

export function Tunnels() {
  const worldIndex = useGameStore((s) => s.worldIndex);
  const world = resolveWorld(worldIndex);
  const built = useMemo(() => buildAllTunnelsAndWays(world), [world]);

  // The memo rebuilds three large merged geometries on every world
  // jump — r3f never disposes geometries handed in as props, so the
  // cleanup releases the PREVIOUS world's GPU buffers on each swap
  // (the chunk streamer's disposePatch pattern; the core loop is
  // endless world jumps, so without it VRAM grows unboundedly).
  // Dispose is idempotent and non-destructive — the strict-mode
  // double-mount's early cleanup only costs one re-upload.
  useEffect(
    () => () => {
      built.stone.dispose();
      built.litCave.dispose();
      built.glow.dispose();
    },
    [built],
  );

  return (
    <group>
      <mesh geometry={built.stone} material={stoneMat} castShadow receiveShadow />
      <mesh geometry={built.litCave} material={caveInteriorMat} receiveShadow />
      <mesh geometry={built.glow} material={glowMat} />
      <RigidBody type="fixed" colliders={false}>
        <TrimeshCollider args={[built.colliderVertices, built.colliderIndices]} />
      </RigidBody>
    </group>
  );
}
