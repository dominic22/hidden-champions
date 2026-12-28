"use client";

// 3D Bored Cave Tunnels for the Sky Worlds & Mainland (`src/lib/tunnels.ts`):
// - Zero guide rings!
// - Per-tunnel frustum-culled meshes & per-tunnel `<RigidBody><TrimeshCollider>`
//   so Rapier and Three.js skip off-screen / out-of-band tunnels in O(1)!
// - Adaptive shroud flare: any ring whose bore grazes a carved-open surface
//   swells +0.9 m so the shell always blankets the cutout hole edge — zero
//   see-through slits where bores graze mountainsides & island flanks.
// - Full-footprint masonry landing plinths floor every Sky-World mouth (the
//   hull/deck cutout is far wider than a walkway apron), and every boulder,
//   post & mine-rib is baked into the trimesh — nothing left to clip through.

import { useEffect, useMemo } from "react";
import { RigidBody, TrimeshCollider } from "@react-three/rapier";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { createLowPolyMaterial } from "@/lib/palette";
import {
  COMPILED_SKY_WORLDS,
  sampleSkyDeck,
  sampleSkyWorldSurface,
} from "@/lib/sky-islands";
import { useGameStore } from "@/lib/store";
import { terrainSurface } from "@/lib/terrain";
import { TUNNELS, type TunnelDef, type Vec3Tuple } from "@/lib/tunnels";
import { resolveWorld } from "@/lib/worlds";
import { pushShaft, SHAFT_SUN_DRIFT, shaftMaterial } from "./light-shafts";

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

/** Solid decor variant: renders the part AND bakes its triangles into the
 * tunnel's trimesh collider so the character can never clip through portal
 * boulders, lantern posts, or mine ribs. */
function addSolidPart(
  bucket: THREE.BufferGeometry[],
  geo: THREE.BufferGeometry,
  color: THREE.Color,
  matrix: THREE.Matrix4,
  colVerts: number[],
  colIndices: number[],
): void {
  addPart(bucket, geo, color, matrix);
  const flat = bucket[bucket.length - 1];
  const pos = flat.attributes.position;
  const base = colVerts.length / 3;
  for (let i = 0; i < pos.count; i++) {
    colVerts.push(pos.getX(i), pos.getY(i), pos.getZ(i));
  }
  for (let i = 0; i + 2 < pos.count; i += 3) {
    colIndices.push(base + i, base + i + 1, base + i + 2);
  }
}

/** True when any same-layer rock/deck surface above the tunnel's floor plane
 * comes within `trigger` of the bore spine — i.e. the triangle cutout carves
 * that surface open right against the shell. Rings that trip this flare
 * outward so the shell blankets the carved hole edge (see `surfaceNearBore`
 * callers). Same-layer filter keeps overhead Sanctuary surfaces out of the
 * readings for lower Sky-World layers. */
function surfaceNearBore(
  isSky: boolean,
  pos: THREE.Vector3,
  floorPlane: number,
  trigger: number,
): boolean {
  const layerWorlds = isSky
    ? COMPILED_SKY_WORLDS.filter((c) => Math.abs(c.def.baseY - pos.y) < 160)
    : [];
  for (let a = 0; a < 8; a++) {
    const dx = Math.cos((a * Math.PI) / 4);
    const dz = Math.sin((a * Math.PI) / 4);
    for (let rad = 2; rad <= 44; rad += 2) {
      const x = pos.x + dx * rad;
      const z = pos.z + dz * rad;
      let h: number | null = null;
      if (isSky) {
        for (const csw of layerWorlds) {
          const top = sampleSkyWorldSurface(csw, x, z);
          if (top !== null && (h === null || top > h)) h = top;
          for (const deck of csw.decks) {
            const d = sampleSkyDeck(deck, x, z);
            if (d !== null && (h === null || d > h)) h = d;
          }
        }
      } else {
        h = terrainSurface(x, z);
      }
      if (h === null || !Number.isFinite(h) || h < floorPlane) break;
      if (Math.hypot(rad, h - pos.y) <= trigger) return true;
    }
  }
  return false;
}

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
    tan: new THREE.Vector3(0, 0, 1),
  };
}

interface BuiltTunnelItem {
  id: string;
  stoneGeo: THREE.BufferGeometry;
  caveGeo: THREE.BufferGeometry;
  glowGeo: THREE.BufferGeometry;
  /** W1 · the bore's painted god-ray bars (light-shafts.ts) — one
   *  merged additive draw, no colliders, no shadows. */
  shaftGeo: THREE.BufferGeometry;
  colliderVertices: Float32Array;
  colliderIndices: Uint32Array;
}

function buildSingleTunnelItem(
  def: TunnelDef,
  tIdx: number,
  earthDarkCol: THREE.Color,
  earthMidCol: THREE.Color,
  stoneFloorCol: THREE.Color,
  timberCol: THREE.Color,
  accentCol: THREE.Color,
): BuiltTunnelItem {
  const stoneBuckets: THREE.BufferGeometry[] = [];
  const glowBuckets: THREE.BufferGeometry[] = [];
  const shaftBuckets: THREE.BufferGeometry[] = [];
  const colVerts: number[] = [];
  const colIndices: number[] = [];

  const RINGS = 18;
  const PROF = 10;
  const r = def.radius;
  const drop = def.floorDrop;
  const floorCol = stoneFloorCol.clone().lerp(accentCol, 0.1);
  const wallTint = earthDarkCol.clone().lerp(accentCol, 0.16);

  const halfFloor = Math.min(
    r * 0.66,
    Math.sqrt(Math.max(8, r * r - drop * drop)) * 0.88,
  );
  const profileAngles: number[] = [];
  for (let p = 1; p <= 8; p++) {
    const frac = (p - 1) / 7;
    profileAngles.push(Math.PI * 1.05 - frac * Math.PI * 1.1);
  }

  const ringFrames: Array<{
    pos: THREE.Vector3;
    right: THREE.Vector3;
    tan: THREE.Vector3;
    verts: THREE.Vector3[];
  }> = [];

  // Rock-shroud flare (metres added onto the arc radius r):
  //  - Mouth rings swell +2.5 m, tapering over 3 rings, so the shell MEETS the
  //    pulled-back portal collar stones: the masonry reads as embedded in the
  //    rock swell and no sight-line can slip through the gaps between boulders
  //    (that gap ring was the "see-through slits with lanterns behind them").
  //  - Interior rings swell where a carved surface (cliff flank, hull side,
  //    rim) crosses within r+1.7 of the spine — the swell blankets the carved
  //    hole edge so no mid-run slit can open where the bore grazes open rock.
  const isSky = def.points.some(([, y]) => y >= 180);
  const flareM = new Array<number>(RINGS + 1).fill(0);
  for (let k = 0; k <= RINGS; k++) {
    const ringFade = Math.min(k / 3, (RINGS - k) / 3, 1);
    const { pos } = samplePolyline(def.points, k / RINGS);
    const cond =
      surfaceNearBore(isSky, pos, pos.y - drop + 0.95, r + 1.7) ? 1.7 : 0;
    flareM[k] = Math.max(2.5 * (1 - ringFade), cond);
  }

  for (let k = 0; k <= RINGS; k++) {
    const u = k / RINGS;
    const { pos, tan } = samplePolyline(def.points, u);
    const horizRight = new THREE.Vector3(tan.z, 0, -tan.x);
    if (horizRight.lengthSq() < 1e-4) horizRight.set(1, 0, 0);
    horizRight.normalize();

    const verts: THREE.Vector3[] = [];
    const endFade = Math.min(k / 3, (RINGS - k) / 3, 1);

    verts.push(
      pos
        .clone()
        .addScaledVector(horizRight, -halfFloor)
        .add(new THREE.Vector3(0, -drop, 0)),
    );

    for (let p = 0; p < 8; p++) {
      const ang = profileAngles[p];
      // Jitter only ever GROWS the shell (>= r + flare): a shrunken
      // ringlet would dip inside the carved cutout edge and open
      // see-through slits at the mouth rings.
      const jitter =
        1 +
        flareM[k] / r +
        Math.abs(hashInt(k * 17 + tIdx * 31, p * 13 + 5) - 0.5) *
          0.14 *
          endFade;
      const lx = Math.cos(ang) * r * jitter;
      const ly = Math.max(-drop + 1.25, Math.sin(ang) * r * jitter);
      verts.push(
        pos
          .clone()
          .addScaledVector(horizRight, lx)
          .add(new THREE.Vector3(0, ly, 0)),
      );
    }

    verts.push(
      pos
        .clone()
        .addScaledVector(horizRight, halfFloor)
        .add(new THREE.Vector3(0, -drop, 0)),
    );

    ringFrames.push({ pos, right: horizRight, tan, verts });
  }

  const tubePos: number[] = [];
  const tubeCol: number[] = [];

  for (let k = 0; k <= RINGS; k++) {
    for (let p = 0; p < PROF; p++) {
      const v = ringFrames[k].verts[p];
      colVerts.push(v.x, v.y, v.z);
    }
  }

  const emitTri = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    col: THREE.Color,
  ) => {
    tubePos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let i = 0; i < 3; i++) tubeCol.push(col.r, col.g, col.b);
  };

  /** Visual + collidable quad (used by mouth facades & landing plinths). */
  const addQuad = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
    col: THREE.Color,
  ) => {
    emitTri(a, b, c, col);
    emitTri(a, c, d, col.clone().multiplyScalar(0.96));
    const base = colVerts.length / 3;
    for (const v of [a, b, c, d]) colVerts.push(v.x, v.y, v.z);
    colIndices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  for (let k = 0; k < RINGS; k++) {
    for (let p = 0; p < PROF; p++) {
      const pn = (p + 1) % PROF;
      const a = ringFrames[k].verts[p];
      const b = ringFrames[k].verts[pn];
      const c = ringFrames[k + 1].verts[p];
      const d = ringFrames[k + 1].verts[pn];

      const isFloor = p === PROF - 1;
      const shade = 0.86 + hashInt(k + tIdx * 19, p * 7) * 0.26;
      const triCol = (isFloor ? floorCol : wallTint)
        .clone()
        .multiplyScalar(shade);

      emitTri(a, c, b, triCol);
      emitTri(b, c, d, triCol.clone().multiplyScalar(0.96));

      const ia = k * PROF + p;
      const ib = k * PROF + pn;
      const ic = (k + 1) * PROF + p;
      const id = (k + 1) * PROF + pn;
      colIndices.push(ia, ic, ib, ib, ic, id);
    }
  }

  // Mouth thresholds. Mainland tunnels keep the proven 6.5 m walkway aprons —
  // the analytic terrain aprons already flatten solid ground across the cut.
  // Sky-World mouths get FULL masonry landing plinths instead: the hull & deck
  // cutout carves every triangle within (r + 0.55) of the bore — far wider than
  // a walkway apron — so without a full-footprint landing the disc's outer
  // cells had no mesh at all (ghost floors on decks, and outright
  // fall-throughs wherever the disc overhangs open air past a small terrace).
  for (const isEnd of [false, true]) {
    const f = ringFrames[isEnd ? RINGS : 0];
    const hTan = new THREE.Vector3(f.tan.x, 0, f.tan.z);
    if (hTan.lengthSq() < 1e-4) hTan.set(0, 0, 1);
    hTan.normalize().multiplyScalar(isEnd ? 1 : -1);

    // Portal facade: a flat stone threshold wall in the mouth plane, filling
    // the band between the bore's sloped skirt and the outer radius. Seals the
    // low wedge under the skirt (sight-lines could sail over the landing
    // through the carved hole and out between the portal boulders — the
    // "slits with lanterns behind them") and blankets the Mainland carve's
    // jagged quad-quantized hole edge.
    const floorY = f.pos.y - drop;
    const Rd = isSky ? r + 2.7 : r + 3.6;
    const facadeCol = earthMidCol.clone().lerp(floorCol, 0.35);
    const Q = (lat: number, y: number) =>
      f.pos.clone().addScaledVector(f.right, lat).setY(y);
    for (const S of [-1, 1]) {
      const it = f.verts[S < 0 ? 1 : PROF - 2]; // skirt-top arc point
      const ib = Q(S * halfFloor, floorY);
      const ob = Q(S * Rd, floorY - 0.25);
      const ot = Q(S * Rd, it.y + 0.25);
      addQuad(ib, ob, ot, it, facadeCol);
    }

    if (!isSky) {
      hTan.multiplyScalar(6.5);
      const innerL = f.verts[0];
      const innerR = f.verts[PROF - 1];
      const outerL = innerL.clone().add(hTan).add(new THREE.Vector3(0, -0.08, 0));
      const outerR = innerR.clone().add(hTan).add(new THREE.Vector3(0, -0.08, 0));

      const apronBase = colVerts.length / 3;
      colVerts.push(
        innerL.x,
        innerL.y,
        innerL.z,
        innerR.x,
        innerR.y,
        innerR.z,
        outerL.x,
        outerL.y,
        outerL.z,
        outerR.x,
        outerR.y,
        outerR.z,
      );
      if (isEnd) {
        emitTri(innerR, outerR, innerL, floorCol.clone().multiplyScalar(0.96));
        emitTri(innerL, outerR, outerL, floorCol.clone().multiplyScalar(0.96));
        colIndices.push(
          apronBase + 1,
          apronBase + 3,
          apronBase + 0,
          apronBase + 0,
          apronBase + 3,
          apronBase + 2,
        );
      } else {
        emitTri(outerR, innerR, outerL, floorCol.clone().multiplyScalar(0.96));
        emitTri(outerL, innerR, innerL, floorCol.clone().multiplyScalar(0.96));
        colIndices.push(
          apronBase + 3,
          apronBase + 1,
          apronBase + 2,
          apronBase + 2,
          apronBase + 1,
          apronBase + 0,
        );
      }
      continue;
    }

    // --- Sky mouth: collidable stone landing plinth over the whole cut ---
    // The triangle cutout clamps its spine projection 14% past the last
    // control point, so the carved footprint reaches that far out plus the
    // (r + 0.55) cut radius; the plinth covers it all, with margin.
    const pts = def.points;
    const mouth = pts[isEnd ? pts.length - 1 : 0];
    const inward = pts[isEnd ? pts.length - 2 : 1];
    const depth =
      0.14 * Math.hypot(mouth[0] - inward[0], mouth[2] - inward[2]) +
      r +
      0.9;
    const halfW = r + 0.85;
    // 5 cm proud of the tube floor: a flush threshold (no lip either way)
    // that never z-fights the deck or tube floor it overlaps.
    const topY = f.pos.y - drop + 0.05;
    const botY = topY - 1.15;
    const P = (lat: number, along: number, y: number) =>
      f.pos
        .clone()
        .addScaledVector(f.right, lat)
        .addScaledVector(hTan, along)
        .setY(y);
    const tA = P(-halfW, 0, topY);
    const tB = P(halfW, 0, topY);
    const tC = P(halfW, depth, topY);
    const tD = P(-halfW, depth, topY);
    const bA = P(-halfW, 0, botY);
    const bB = P(halfW, 0, botY);
    const bC = P(halfW, depth, botY);
    const bD = P(-halfW, depth, botY);
    const padCol = floorCol.clone().multiplyScalar(0.99);
    // Rock-toned skirts: the landing reads as a hewn stone ledge growing out
    // of the hillside, not a pale concrete box ("white boulder" reading).
    const rockSideCol = earthMidCol.clone().lerp(floorCol, 0.28);
    addQuad(tA, tB, tC, tD, padCol); // walk surface
    addQuad(bA, bD, bC, bB, rockSideCol.clone().multiplyScalar(0.8)); // underside
    addQuad(tA, bA, bB, tB, rockSideCol); // inner face
    addQuad(tB, bB, bC, tC, rockSideCol.clone().multiplyScalar(0.94)); // right skirt
    addQuad(tC, bC, bD, tD, rockSideCol); // outer face
    addQuad(tD, bD, bA, tA, rockSideCol.clone().multiplyScalar(0.94)); // left skirt
  }

  // =========================================================================
  // W1 · PAINTED GOD-RAY BARS (light-shafts.ts): the sun never enters
  // the rock in this game's math — but it must READ as if it does.
  // Per mouth, two additive shafts slant in under the bore's crown
  // and feather out onto the roadway deeper in, leaning with the
  // world's one sun (SHAFT_SUN_DRIFT); every tunnel also gets one
  // mid-bore ceiling-gap beam (all nine run past 45 m). Static
  // geometry, deterministic per tunnel index, no colliders — a glide
  // or sprint through crosses bright and dark bars, the light the
  // arch lets in. The hour's tint + strength ride the shared
  // material (Firstlight peach, Vesper ember, Moonwake moonbeams).
  // =========================================================================
  for (const endIdx of [0, RINGS]) {
    const f = ringFrames[endIdx];
    const inwardSign = endIdx === 0 ? 1 : -1;
    for (let j = 0; j < 2; j++) {
      const h1 = hashInt(tIdx * 7 + endIdx * 3 + j * 11, 91);
      const h2 = hashInt(tIdx * 13 + endIdx * 5 + j * 17, 37);
      const lat = (j === 0 ? -1 : 1) * r * (0.3 + h1 * 0.25);
      const crownY = r * 0.7 - 0.8;
      // Top: just inside the mouth plane, under the crown, off to one
      // bore wall's side; bottom: 9–16 m deeper in, feathered onto the
      // roadway — the beam crosses the flying line at a slant.
      const top = f.pos
        .clone()
        .addScaledVector(f.tan, inwardSign * (2 + h2 * 1.5))
        .addScaledVector(f.right, lat)
        .add(new THREE.Vector3(0, crownY, 0));
      const fallM = crownY + drop - 0.45;
      const bottom = f.pos
        .clone()
        .addScaledVector(f.tan, inwardSign * (9 + h1 * 7))
        .addScaledVector(f.right, lat * 0.35)
        .add(
          new THREE.Vector3(
            SHAFT_SUN_DRIFT.x * fallM,
            -drop + 0.45,
            SHAFT_SUN_DRIFT.z * fallM,
          ),
        );
      pushShaft(shaftBuckets, top, bottom, r * 0.3, r * 0.48, 0.3);
    }
  }
  // The mid-bore ceiling-gap beam: light finding one crack in the
  // rock, slanting through to the floor along the spine's own axis.
  {
    const uMid = 0.4 + hashInt(tIdx * 3, 77) * 0.2;
    const { pos, tan } = samplePolyline(def.points, uMid);
    const right = new THREE.Vector3(tan.z, 0, -tan.x);
    if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
    right.normalize();
    const alongSign = hashInt(tIdx, 33) > 0.5 ? 1 : -1;
    const lat = (hashInt(tIdx * 5, 51) > 0.5 ? 1 : -1) * r * 0.32;
    const top = pos
      .clone()
      .addScaledVector(right, lat * 0.6)
      .add(new THREE.Vector3(0, r * 0.55, 0));
    const fallM = r * 0.55 + drop - 0.3;
    const bottom = pos
      .clone()
      .addScaledVector(tan, alongSign * (3 + hashInt(tIdx * 9, 13) * 3))
      .add(
        new THREE.Vector3(
          SHAFT_SUN_DRIFT.x * fallM,
          -drop + 0.3,
          SHAFT_SUN_DRIFT.z * fallM,
        ),
      );
    pushShaft(shaftBuckets, top, bottom, r * 0.26, r * 0.4, 0.26);
  }

  const caveGeo = new THREE.BufferGeometry();
  caveGeo.setAttribute("position", new THREE.Float32BufferAttribute(tubePos, 3));
  caveGeo.setAttribute("color", new THREE.Float32BufferAttribute(tubeCol, 3));
  caveGeo.computeVertexNormals();
  caveGeo.computeBoundingSphere();

  const m4 = new THREE.Matrix4();
  const qRot = new THREE.Quaternion();
  const scaleV = new THREE.Vector3();

  // Collidable boulder-masonry portal collars at both ends: pulled back so
  // their faces land just past the shroud flare (the arched throat stays
  // 100% open — no more choked-looking mouths), and every stone is baked
  // into the trimesh so the character never clips through the masonry.
  for (const endIdx of [0, RINGS]) {
    const f = ringFrames[endIdx];
    const basis = new THREE.Matrix4().makeBasis(f.right, UP, f.tan);
    qRot.setFromRotationMatrix(basis);

    for (let layer = 0; layer < 2; layer++) {
      // Inner ring packs 17 stones so adjacent boulders OVERLAP (13 left
      // ~0.5-1 m see-through gaps between them); the outer ring stays 13.
      const STONES = layer === 0 ? 17 : 13;
      for (let v = 0; v < STONES; v++) {
        // The arc sweeps PAST horizontal on both ends (and the ends clamp to
        // floor+0.3) so the lowest stones REST on the ground/landing instead
        // of hovering beside the mouth.
        const theta = -0.55 + (v / (STONES - 1)) * (Math.PI + 1.1);
        const rad = r + 2.75 + layer * 2.3;
        const lx = Math.cos(theta) * rad;
        const ly = Math.max(-drop + 0.3, Math.sin(theta) * rad);
        const zShift = (endIdx === 0 ? 1.2 : -1.2) * layer;
        const worldP = f.pos
          .clone()
          .addScaledVector(f.right, lx)
          .addScaledVector(f.tan, zShift)
          .add(new THREE.Vector3(0, ly, 0));

        const blockQ = qRot
          .clone()
          .multiply(
            new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(0, 0, 1),
              theta - Math.PI / 2,
            ),
          );
        scaleV.set(
          2.0 + layer * 1.1 + hashInt(v, tIdx * 11 + layer) * 0.7,
          1.9 + layer * 1.0,
          3.1 + layer * 1.5,
        );
        m4.compose(worldP, blockQ, scaleV);
        addSolidPart(
          stoneBuckets,
          new THREE.DodecahedronGeometry(0.68, 0),
          (v + layer) % 2 === 0 ? earthMidCol : earthDarkCol,
          m4,
          colVerts,
          colIndices,
        );
      }
    }

    // Warm wooden lantern posts flanking both sides of each tunnel mouth,
    // planted INSIDE the floor edge so they always stand on solid slab
    // (tube floor, apron, or landing plinth — never over a carved gap).
    for (const side of [-1, 1]) {
      const postX = side * (halfFloor - 0.55);
      const outSign = endIdx === 0 ? -1.8 : 1.8;
      const baseP = f.pos
        .clone()
        .addScaledVector(f.right, postX)
        .addScaledVector(f.tan, outSign)
        .add(new THREE.Vector3(0, -drop, 0));

      m4.compose(
        baseP.clone().add(new THREE.Vector3(0, 1.8, 0)),
        qRot,
        scaleV.set(0.3, 3.6, 0.3),
      );
      addSolidPart(
        stoneBuckets,
        new THREE.BoxGeometry(1, 1, 1),
        timberCol,
        m4,
        colVerts,
        colIndices,
      );

      m4.compose(
        baseP.clone().add(new THREE.Vector3(0, 3.85, 0)),
        qRot,
        scaleV.set(0.58, 0.78, 0.58),
      );
      addPart(glowBuckets, new THREE.OctahedronGeometry(1, 0), accentCol, m4);
    }
  }

  // Interior timber mine-ribs & glowing wall crystal lanterns guiding the eye
  // all the way through the tunnel!
  for (let k = 2; k <= RINGS - 2; k += 3) {
    const f = ringFrames[k];
    const basis = new THREE.Matrix4().makeBasis(f.right, UP, f.tan);
    qRot.setFromRotationMatrix(basis);

    // Timber wall posts + overhead beam, standing ON the roadway edge (the
    // floor slab only spans ±halfFloor — posts out at r would hover in
    // mid-air beside it, poking through the wall slits!).
    for (const side of [-1, 1]) {
      const postP = f.pos
        .clone()
        .addScaledVector(f.right, side * (halfFloor - 0.5))
        .add(new THREE.Vector3(0, -drop + 2.4, 0));
      m4.compose(postP, qRot, scaleV.set(0.36, 4.8, 0.42));
      addSolidPart(
        stoneBuckets,
        new THREE.BoxGeometry(1, 1, 1),
        timberCol,
        m4,
        colVerts,
        colIndices,
      );

      // Glowing lantern crystal on BOTH walls so the whole bore glows warmly!
      const crystalP = f.pos
        .clone()
        .addScaledVector(f.right, side * (halfFloor - 0.9))
        .add(new THREE.Vector3(0, -drop + 3.2, 0));
      m4.compose(crystalP, qRot, scaleV.set(0.45, 0.72, 0.45));
      addPart(glowBuckets, new THREE.OctahedronGeometry(1, 0), accentCol, m4);
    }
  }

  const mergeClean = (arr: THREE.BufferGeometry[]) => {
    const out = mergeGeometries(arr, false);
    for (const g of arr) g.dispose();
    if (!out) throw new Error("tunnel geometry failed to merge");
    out.computeBoundingSphere();
    return out;
  };

  return {
    id: def.id,
    stoneGeo: mergeClean(stoneBuckets),
    caveGeo,
    glowGeo: mergeClean(glowBuckets),
    shaftGeo: mergeClean(shaftBuckets),
    colliderVertices: new Float32Array(colVerts),
    colliderIndices: new Uint32Array(colIndices),
  };
}

const stoneMat = createLowPolyMaterial({
  vertexColors: true,
});

const caveInteriorMat = createLowPolyMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
});

const glowMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  fog: false,
});

export function Tunnels() {
  const worldIndex = useGameStore((s) => s.worldIndex);
  const world = resolveWorld(worldIndex);

  const items = useMemo(() => {
    // §8 8b palette truth: the bore reads cliffSlate → cliffDeep
    // strata, its trail floor terrain.trail, its timber trailEdge,
    // and the lantern glow the world's trees.accent — the one warm
    // tone that keeps the enclosed space readable in every hour.
    const { terrain, trees } = world.palette;
    const earthDarkCol = new THREE.Color(terrain.cliffDeep);
    const earthMidCol = new THREE.Color(terrain.cliffSlate);
    const stoneFloorCol = new THREE.Color(terrain.trail);
    const timberCol = new THREE.Color(terrain.trailEdge);
    const accentCol = new THREE.Color(trees.accent);

    return TUNNELS.map((t, idx) =>
      buildSingleTunnelItem(
        t,
        idx,
        earthDarkCol,
        earthMidCol,
        stoneFloorCol,
        timberCol,
        accentCol,
      ),
    );
  }, [world]);

  useEffect(() => {
    return () => {
      for (const item of items) {
        item.stoneGeo.dispose();
        item.caveGeo.dispose();
        item.glowGeo.dispose();
        item.shaftGeo.dispose();
      }
    };
  }, [items]);

  return (
    <group>
      {items.map((item) => (
        <group key={item.id}>
          <mesh
            geometry={item.stoneGeo}
            material={stoneMat}
            castShadow
            receiveShadow
          />
          <mesh geometry={item.caveGeo} material={caveInteriorMat} />
          <mesh geometry={item.glowGeo} material={glowMat} />
          {/* W1 · the bore's painted god-ray bars — additive, so a
              glide through crosses light, dark, light. */}
          <mesh geometry={item.shaftGeo} material={shaftMaterial} />
          <RigidBody type="fixed" colliders={false}>
            <TrimeshCollider
              args={[item.colliderVertices, item.colliderIndices]}
            />
          </RigidBody>
        </group>
      ))}
    </group>
  );
}
