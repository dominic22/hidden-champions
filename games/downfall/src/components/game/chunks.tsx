"use client";

// The endless-archipelago streaming manager (plan Task 4). lib/chunks
// produces patch builds; this component decides what lives where:
//
//   - `useFrame` tracks playerTracking.pos; crossing a chunk or tile
//     line recenters the desired patch set — tier 0/1 chunks by
//     chebyshev distance, tier 2 tiles out to the fog (minus tiles
//     the chunk ring already covers).
//   - Patches that fell out of range (or changed tier) retire first
//     and free their GPU buffers only after the commit that
//     unmounted their meshes — disposing earlier would pull the
//     buffers out from under a still-rendered mesh.
//   - Missing patches build from a distance-sorted queue under a
//     ~6 ms/frame budget (at least one patch always completes, so
//     the queue can never stall).
//   - A `useLayoutEffect` prime builds the full-detail ring + the
//     mid band around the spawn column synchronously before the
//     first frame; the far tile ring streams in over the first
//     seconds of the freefall. Idempotent under React strict mode
//     (the cleanup disposes everything and the second mount primes
//     from scratch).
//
// Tier-0 patches render the mesh, per-chunk instanced trees/boulders
// and ONE fixed Rapier body per chunk: the exact chord heightfield
// (the same grid the analytic-landing registry shares) plus trunk
// cylinders and boulder cuboids. Mid/far patches are meshes only —
// colliders span solely the uniform tier-0 ring, so there is no
// physics seam.

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CuboidCollider,
  CylinderCollider,
  HeightfieldCollider,
  RigidBody,
} from "@react-three/rapier";
import * as THREE from "three";

import { gradientMap } from "@/lib/palette";
import { playerTracking } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { WORLD } from "@/lib/terrain";
import {
  CHUNK,
  CHUNK_RADIUS,
  STREAM_GEOMETRY,
  TILE,
  TILE_RADIUS,
  TIER_SEGMENTS,
  buildPatch,
  chunkCoords,
  disposePatch,
  streamPropMaterial,
  tileCoords,
  type BoulderInstance,
  type PatchBuild,
  type Tier,
  type TreeInstance,
} from "@/lib/chunks";

/** Per-frame build budget (ms) — keeps the streamer invisible. */
const BUILD_BUDGET_MS = 6;

const CHUNKS_PER_TILE = TILE / CHUNK;

/** One shared terrain material for every streamed patch: vertex colors
 * carry the per-face palette, while a world-space procedural micro-detail
 * shader adds crisp rock fissures/strata on steep cliffs, grass-blade
 * stipple on meadows, pebble grain on trails, and snow-crust sparkle. */
const terrainMaterial = (() => {
  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying float vTerrainUp;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vTerrainWorldPos;
        varying float vTerrainUp;

        float terrainHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float terrainNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(terrainHash(i), terrainHash(i + vec2(1.0, 0.0)), u.x),
            mix(terrainHash(i + vec2(0.0, 1.0)), terrainHash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }`,
      )
      .replace(
        "#include <opaque_fragment>",
        `float steepMask = 1.0 - smoothstep(0.56, 0.72, vTerrainUp);
        // Steep cliffs: horizontal sedimentary bedding + vertical rock fissures + mossy waterline
        float nWarp = terrainNoise(vTerrainWorldPos.xz * 0.22);
        float strataLine = sin(vTerrainWorldPos.y * 2.35 + nWarp * 4.2);
        float fissure = smoothstep(0.78, 0.96, abs(sin((vTerrainWorldPos.x * 0.72 - vTerrainWorldPos.z * 0.68) + nWarp * 3.1)));
        float rockDetail = strataLine * 0.055 - fissure * 0.095;
        float dampMoss = steepMask * (1.0 - smoothstep(2.4, 7.2, vTerrainWorldPos.y)) * terrainNoise(vTerrainWorldPos.xz * 0.65);

        // Flat ground: multi-scale grass blade / gravel / snow-crystal stipple
        float fineGrain = terrainNoise(vTerrainWorldPos.xz * 1.85) - 0.5;
        float patchGrain = terrainNoise(vTerrainWorldPos.xz * 0.42 + 11.7) - 0.5;
        float groundDetail = (fineGrain * 0.075 + patchGrain * 0.05) * (1.0 - steepMask);

        outgoingLight *= (1.0 + rockDetail * steepMask + groundDetail);
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.68, 0.86, 0.70), dampMoss * 0.48);
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => "downfall-terrain-microdetail-v3";
  return mat;
})();

// Instanced-scatter scratch (the props.tsx pattern — zero per-frame
// allocation).
const UP = new THREE.Vector3(0, 1, 0);
const scratch = {
  m: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  p: new THREE.Vector3(),
  s: new THREE.Vector3(),
};

interface Desired {
  /** Registry/render key (unique among live patches). */
  key: string;
  x0: number;
  z0: number;
  size: number;
  tier: Tier;
}

/** Every patch the player's position calls for: the 160 m chunk ring
 * (tier 0 inside d ≤ 2, tier 1 out to d ≤ 4) plus 320 m tier-2 tiles
 * out to the fog. Tiles the chunk ring already covers are skipped;
 * straddling tiles stay — their coarse chords hide under the finer
 * chunks and they seal the ring edge. */
function desiredSet(px: number, pz: number): Desired[] {
  const [pcx, pcz] = chunkCoords(px, pz);
  const [ptx, ptz] = tileCoords(px, pz);

  const out: Desired[] = [];
  for (let dz = -CHUNK_RADIUS[1]; dz <= CHUNK_RADIUS[1]; dz++) {
    for (let dx = -CHUNK_RADIUS[1]; dx <= CHUNK_RADIUS[1]; dx++) {
      const cx = pcx + dx;
      const cz = pcz + dz;
      out.push({
        key: `c${cx},${cz}`,
        x0: cx * CHUNK,
        z0: cz * CHUNK,
        size: CHUNK,
        tier: Math.max(Math.abs(dx), Math.abs(dz)) <= CHUNK_RADIUS[0] ? 0 : 1,
      });
    }
  }

  for (let tz = ptz - TILE_RADIUS; tz <= ptz + TILE_RADIUS; tz++) {
    for (let tx = ptx - TILE_RADIUS; tx <= ptx + TILE_RADIUS; tx++) {
      const cx0 = tx * CHUNKS_PER_TILE;
      const cz0 = tz * CHUNKS_PER_TILE;
      const insideX =
        cx0 >= pcx - CHUNK_RADIUS[1] &&
        cx0 + CHUNKS_PER_TILE - 1 <= pcx + CHUNK_RADIUS[1];
      const insideZ =
        cz0 >= pcz - CHUNK_RADIUS[1] &&
        cz0 + CHUNKS_PER_TILE - 1 <= pcz + CHUNK_RADIUS[1];
      if (insideX && insideZ) continue;
      out.push({
        key: `t${tx},${tz}`,
        x0: tx * TILE,
        z0: tz * TILE,
        size: TILE,
        tier: 2,
      });
    }
  }
  return out;
}

/** The streamed terrain patch mesh of any tier (chunk-local geometry
 * centred on the patch). */
function PatchMesh({ build }: { build: PatchBuild }) {
  return (
    <mesh
      geometry={build.geometry}
      material={terrainMaterial}
      position={[build.x0 + build.size / 2, 0, build.z0 + build.size / 2]}
      castShadow
      receiveShadow
    />
  );
}

function StreamTrees({ instances }: { instances: TreeInstance[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    instances.forEach((t, i) => {
      scratch.p.set(t.x, t.y, t.z);
      scratch.q.setFromAxisAngle(UP, t.rotY);
      scratch.s.setScalar(t.scale);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, t.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [instances]);
  return (
    <instancedMesh
      ref={mesh}
      args={[STREAM_GEOMETRY.tree, streamPropMaterial, instances.length]}
      castShadow
      receiveShadow
    />
  );
}

function StreamBoulders({ instances }: { instances: BoulderInstance[] }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = mesh.current;
    if (!im) return;
    instances.forEach((b, i) => {
      scratch.p.set(b.x, b.y, b.z);
      scratch.q.setFromAxisAngle(UP, b.rotY);
      scratch.s.set(b.sx, b.sy, b.sz);
      scratch.m.compose(scratch.p, scratch.q, scratch.s);
      im.setMatrixAt(i, scratch.m);
      im.setColorAt(i, b.tint);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [instances]);
  return (
    <instancedMesh
      ref={mesh}
      args={[STREAM_GEOMETRY.boulder, streamPropMaterial, instances.length]}
      castShadow
      receiveShadow
    />
  );
}

/** A full-detail chunk: mesh + streamed scatter + the one fixed body
 * per chunk (chord-exact heightfield + trunk/boulder colliders).
 * The heightfield matrix, the rendered mesh and the analytic landing
 * registry all share the same chord grid (lib/terrain.ts's
 * load-bearing convention). */
function FullPatch({ build }: { build: PatchBuild }) {
  const midX = build.x0 + build.size / 2;
  const midZ = build.z0 + build.size / 2;
  const trees = build.trees ?? [];
  const boulders = build.boulders ?? [];
  return (
    <group>
      <PatchMesh build={build} />
      {trees.length > 0 && <StreamTrees instances={trees} />}
      {boulders.length > 0 && <StreamBoulders instances={boulders} />}
      <RigidBody type="fixed" colliders={false} position={[midX, 0, midZ]}>
        <HeightfieldCollider
          args={[
            TIER_SEGMENTS[0],
            TIER_SEGMENTS[0],
            build.heights!,
            { x: build.size, y: 1, z: build.size },
          ]}
        />
        {trees.map((t, i) => (
          <CylinderCollider
            key={`t${i}`}
            args={[t.scale * 0.95, t.scale * 0.22]}
            position={[t.x - midX, t.y + t.scale * 0.95, t.z - midZ]}
          />
        ))}
        {boulders.map((b, i) => (
          <CuboidCollider
            key={`b${i}`}
            args={[b.sx * 0.85, b.sy * 0.85, b.sz * 0.85]}
            position={[b.x - midX, b.y, b.z - midZ]}
          />
        ))}
      </RigidBody>
    </group>
  );
}

export function Chunks() {
  // The active world (plan Task 5): commitWorldJump flips this
  // behind the veil; the prime effect below keys on it and rebuilds
  // the whole patch set over the new world's terrain.
  const worldIndex = useGameStore((s) => s.worldIndex);
  const live = useRef(new Map<string, PatchBuild>());
  const queue = useRef<Desired[]>([]);
  /** Patches removed from `live` last frame — freed once the commit
   *  has actually unmounted their meshes. */
  const retired = useRef<PatchBuild[]>([]);
  /** The (chunkX, chunkZ, tileX, tileZ) the live set is centred on. */
  const anchor = useRef<[number, number, number, number] | null>(null);
  /** True until the first useFrame after the prime — see below. */
  const skipFirstRefresh = useRef(true);
  const [, setVersion] = useState(0);

  /** Recenter the desired set on (px, pz): retire patches that left
   *  range (or changed tier) and re-queue everything missing, tier
   *  first then near-to-far. Touches only refs, so a useCallback
   *  keeps it stable. */
  const recenter = useCallback((px: number, pz: number) => {
    const [pcx, pcz] = chunkCoords(px, pz);
    const [ptx, ptz] = tileCoords(px, pz);
    anchor.current = [pcx, pcz, ptx, ptz];

    const desired = desiredSet(px, pz);
    const wanted = new Map(desired.map((d) => [d.key, d] as const));
    for (const [key, build] of live.current) {
      const w = wanted.get(key);
      if (!w || w.tier !== build.tier) {
        live.current.delete(key);
        retired.current.push(build);
      }
    }
    queue.current = desired
      .filter((d) => !live.current.has(d.key))
      .sort(
        (a, b) =>
          a.tier - b.tier ||
          (a.x0 + a.size / 2 - px) ** 2 +
            (a.z0 + a.size / 2 - pz) ** 2 -
            ((b.x0 + b.size / 2 - px) ** 2 + (b.z0 + b.size / 2 - pz) ** 2),
      );
  }, []);

  // Prime on mount and on every world jump: the tier-0/1 ring around
  // the spawn column builds synchronously before the next frame (the
  // burst-out must land on real chords); the far tile ring streams in
  // over the first seconds. commitWorldJump has already switched the
  // terrain math by the time this re-runs — the prime samples the NEW
  // world. No setState here — the first useFrame lands one frame
  // later and bumps the version before the world is visible in
  // motion.
  useLayoutEffect(() => {
    const liveMap = live.current;
    const retiredList = retired.current;
    anchor.current = null;
    skipFirstRefresh.current = true;
    recenter(WORLD.spawnPos[0], WORLD.spawnPos[2]);
    while (queue.current.length > 0 && queue.current[0].tier <= 1) {
      const d = queue.current.shift()!;
      liveMap.set(d.key, buildPatch(d.key, d.x0, d.z0, d.size, d.tier));
    }
    return () => {
      // Strict-mode remount / unmount: nothing rendered from these
      // builds yet (or the commit unmounts them) — free everything.
      for (const b of liveMap.values()) disposePatch(b);
      liveMap.clear();
      for (const b of retiredList) disposePatch(b);
      retiredList.length = 0;
      queue.current.length = 0;
      anchor.current = null;
    };
  }, [recenter, worldIndex]);

  useFrame(() => {
    // Free last frame's retired patches — their meshes unmounted in
    // the previous commit.
    if (retired.current.length > 0) {
      for (const b of retired.current) disposePatch(b);
      retired.current.length = 0;
    }

    const p = playerTracking.pos;
    if (skipFirstRefresh.current) {
      // The prime anchored on the spawn column, but Airborne mounts
      // after this component and writes playerTracking on ITS first
      // frame — skipping one recenter avoids thrashing the ring on
      // the stale module-default position.
      skipFirstRefresh.current = false;
    } else {
      const [pcx, pcz] = chunkCoords(p.x, p.z);
      const [ptx, ptz] = tileCoords(p.x, p.z);
      const a = anchor.current;
      if (!a || a[0] !== pcx || a[1] !== pcz || a[2] !== ptx || a[3] !== ptz) {
        recenter(p.x, p.z);
        setVersion((v) => v + 1);
      }
    }

    // Build from the queue within the frame budget (nearest tier
    // first); at least one patch always completes so the queue can
    // never stall.
    if (queue.current.length > 0) {
      const start = performance.now();
      let built = 0;
      for (;;) {
        const d = queue.current[0];
        if (!d) break;
        if (built > 0 && performance.now() - start >= BUILD_BUDGET_MS) break;
        queue.current.shift();
        if (live.current.has(d.key)) continue; // superseded mid-queue
        live.current.set(d.key, buildPatch(d.key, d.x0, d.z0, d.size, d.tier));
        built++;
      }
      if (built > 0) setVersion((v) => v + 1);
    }
  });

  const patches = Array.from(live.current.values());
  return (
    <group>
      {patches.map((build) =>
        build.tier === 0 ? (
          <FullPatch key={build.key} build={build} />
        ) : (
          <PatchMesh key={build.key} build={build} />
        ),
      )}
    </group>
  );
}
