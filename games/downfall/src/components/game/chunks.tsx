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
//   - Missing patches build from a queue under a ~6 ms/frame budget
//     — sliced: builds advance batch-by-batch across frames
//     (startPatch/step/finish, plan Task 2), so the budget is real
//     and no single patch can blow a frame. The queue can never
//     stall — every frame gets a fresh budget and makes progress.
//     Pops are priority-ordered (plan Task 4): tier first, tier 0
//     near-first, tiers 1/2 in-camera-cone-first — popNext scans the
//     whole queue at pop time, so its array order never matters.
//   - A `useLayoutEffect` primes nothing synchronously (plan Task 3):
//     it recenters the desired set on the spawn column and the drain
//     assembles the whole ring over the first seconds of the freefall
//     (tier-first, near-first) — no cold-start freeze, no world-jump
//     freeze behind the veil. Landing is safe: the freefall lasts tens
//     of seconds and the queue is near-first, so the collider ring
//     leads the player; terrainSurface falls back to the smooth curve
//     over any not-yet-built chunk.
//
// Tier-0 patches render the mesh, per-chunk instanced trees/boulders
// and ONE fixed Rapier body per chunk: the exact chord heightfield
// (the same grid the analytic-landing registry shares) plus trunk
// cylinders and boulder cuboids. Mid/far patches are meshes only —
// colliders span solely the uniform tier-0 ring, so there is no
// physics seam.

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  CuboidCollider,
  CylinderCollider,
  RigidBody,
  TrimeshCollider,
} from "@react-three/rapier";
import * as THREE from "three";

import { createLowPolyMaterial } from "@/lib/palette";
import { playerTracking } from "@/lib/player";
import { useGameStore } from "@/lib/store";
import { getActiveIndex } from "@/lib/worlds";
import { WORLD } from "@/lib/terrain";
import { uWindTime } from "./props";
import {
  CHUNK,
  CHUNK_RADIUS,
  SPECIES_COLLIDER,
  STREAM_GEOMETRY,
  STREAM_SHORE_GEOMETRY,
  TILE,
  TILE_RADIUS,
  chunkCoords,
  disposePatch,
  startPatch,
  streamPropMaterial,
  tileCoords,
  type BoulderInstance,
  type PatchBuild,
  type PatchBuilder,
  type Tier,
  type TreeInstance,
  type TreeSpecies,
} from "@/lib/chunks";

/** Per-frame build budget (ms) — keeps the streamer invisible. */
const BUILD_BUDGET_MS = 6;

const CHUNKS_PER_TILE = TILE / CHUNK;

/** PAINTED DAY §4 — the streamed terrain material is matte paper:
 * roughness 1.0, metalness 0 (createLowPolyMaterial's defaults, no
 * override here), flat shading kept — the facet is the brushstroke. */
// B2 · cloud shadows: soft drifting shade patches over the terrain
// — the ground answer to the sky's weather. A world-space
// three-sinusoid noise in the fragment shader (three sin taps —
// cheaper than a texture, smooth by construction) is stepped into
// sparse patches with feathered edges, so ~10% of the ground sits
// under open cloud at any moment. The patches drift on the SHARED
// wind clock (props.tsx's uWindTime — the same weather that sways
// the grass and the canopy), and the darkening lands on
// `diffuseColor` after the vertex colors, at a low strength — a
// shade, never a stain. The varying is derived through modelMatrix
// (patch geometry is authored in world coordinates at identity
// transforms, but the hook stays correct under any parent).
const CLOUD_SHADE = {
  /** Peak darkening under a patch (fraction). */
  strength: 0.2,
  /** Noise level where the shade starts / reaches full (sum of the
   *  three sines, range −3..3). */
  from: 1.15,
  to: 2.6,
} as const;

const terrainMaterial = (() => {
  const mat = createLowPolyMaterial({
    vertexColors: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uWindTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vCloudXZ;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vCloudXZ = (modelMatrix * vec4(transformed, 1.0)).xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec2 vCloudXZ;
        uniform float uWindTime;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          // ~600–900 m patches, drifting with the weather.
          float cn = sin(vCloudXZ.x * 0.011 + uWindTime * 0.05)
                   + sin(vCloudXZ.y * 0.013 - uWindTime * 0.038)
                   + sin((vCloudXZ.x + vCloudXZ.y) * 0.0067 + uWindTime * 0.021);
          float cloudShade = smoothstep(${CLOUD_SHADE.from}, ${CLOUD_SHADE.to}, cn);
          diffuseColor.rgb *= 1.0 - cloudShade * ${CLOUD_SHADE.strength};
        }`,
      );
  };
  mat.customProgramCacheKey = () => "stream-terrain-cloudshade-v1";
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

// Pop-priority scratch (plan Task 4): the camera-cone visibility test —
// CONE_DOT ≈ cos(66°) is a deliberately generous half-angle: it covers
// the on-screen frame (~42° horizontal half-fov) plus a swing margin, so
// fast mouse orbits find their world already building.
const CONE_DOT = 0.4;
const scratchCamDir = new THREE.Vector3();
const scratchToPatch = new THREE.Vector3();

/** Is the point (x, z) inside the camera's view cone? (y≈0 patch
 *  centers; the camera's own altitude is part of the vector.) */
function inCameraCone(
  camera: THREE.Camera,
  camDir: THREE.Vector3,
  x: number,
  z: number,
): boolean {
  scratchToPatch.set(x - camera.position.x, -camera.position.y, z - camera.position.z);
  const len = scratchToPatch.length();
  if (len < 1) return true; // inside the camera — trivially in view
  scratchToPatch.divideScalar(len);
  return scratchToPatch.dot(camDir) > CONE_DOT;
}

interface Desired {
  /** Registry/render key (unique among live patches). */
  key: string;
  x0: number;
  z0: number;
  size: number;
  tier: Tier;
}

/** Every patch the player's position calls for: the 160 m chunk ring
 * (tier 0 inside d ≤ 2, tier 1 out to d ≤ 3) plus 320 m tier-2 tiles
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
 * centred on the patch). Only tier 0 casts shadows (plan Task 5):
 * the far field's huge bounding spheres defeat the shadow-pass
 * frustum cull, so tier 1/2 cost ~170 always-submitted draws for
 * rare long golden-hour spire shadows; the near ring keeps them. */
function PatchMesh({ build }: { build: PatchBuild }) {
  return (
    <mesh
      geometry={build.geometry}
      material={terrainMaterial}
      position={[build.x0 + build.size / 2, 0, build.z0 + build.size / 2]}
      castShadow={build.tier === 0}
      receiveShadow
    />
  );
}

function StreamTrees({
  instances,
  geometry = STREAM_GEOMETRY.tree,
  castShadow = true,
}: {
  instances: TreeInstance[];
  /** The tier-1 ring passes the simplified silhouette tree (B1). */
  geometry?: THREE.BufferGeometry;
  castShadow?: boolean;
}) {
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
    im.computeBoundingSphere();
  }, [instances]);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, streamPropMaterial, instances.length]}
      castShadow={castShadow}
      receiveShadow
    />
  );
}

// B3 · per-species instanced geometries — one mesh per species (an
// instancedMesh renders exactly one geometry), keyed by TreeSpecies.
const SPECIES_GEOMETRY: Record<TreeSpecies, THREE.BufferGeometry> = {
  broadleaf: STREAM_GEOMETRY.tree,
  conifer: STREAM_GEOMETRY.treeConifer,
  palm: STREAM_GEOMETRY.treePalm,
  cactus: STREAM_GEOMETRY.treeCactus,
};
const SPECIES_SILHOUETTE: Record<TreeSpecies, THREE.BufferGeometry> = {
  broadleaf: STREAM_GEOMETRY.treeSilhouette,
  conifer: STREAM_GEOMETRY.treeSilhouetteConifer,
  palm: STREAM_GEOMETRY.treeSilhouettePalm,
  cactus: STREAM_GEOMETRY.treeSilhouetteCactus,
};

/** B3 · a species-mixed tree list rendered as one instanced mesh per
 *  species (the geometry split above). The grouping memoizes on the
 *  instance list — stable for a patch's whole lifetime, so the split
 *  runs once per build and survives re-renders untouched. */
function StreamForest({
  instances,
  silhouette = false,
  castShadow = true,
}: {
  instances: TreeInstance[];
  /** The tier-1/2 ring passes the simplified per-species silhouettes. */
  silhouette?: boolean;
  castShadow?: boolean;
}) {
  const grouped = useMemo(() => {
    const by = new Map<TreeSpecies, TreeInstance[]>();
    for (const t of instances) {
      const key = t.species ?? "broadleaf";
      const list = by.get(key);
      if (list) list.push(t);
      else by.set(key, [t]);
    }
    return by;
  }, [instances]);
  const table = silhouette ? SPECIES_SILHOUETTE : SPECIES_GEOMETRY;
  return (
    <>
      {[...grouped].map(([species, list]) => (
        <StreamTrees
          key={species}
          instances={list}
          geometry={table[species]}
          castShadow={castShadow}
        />
      ))}
    </>
  );
}

function StreamBoulders({
  instances,
  geometry = STREAM_GEOMETRY.boulder,
  castShadow = true,
}: {
  instances: BoulderInstance[];
  /** The tier-0 shore band passes its biome cluster (B1). */
  geometry?: THREE.BufferGeometry;
  castShadow?: boolean;
}) {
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
    im.computeBoundingSphere();
  }, [instances]);
  return (
    <instancedMesh
      ref={mesh}
      args={[geometry, streamPropMaterial, instances.length]}
      castShadow={castShadow}
      receiveShadow
    />
  );
}

/** Far-field crags render through this too — the tier-1/2 path passes
 *  `castShadow={false}` (plan Task 5). */
function StreamCrags({
  instances,
  castShadow = true,
}: {
  instances: BoulderInstance[];
  castShadow?: boolean;
}) {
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
    im.computeBoundingSphere();
  }, [instances]);
  return (
    <instancedMesh
      ref={mesh}
      args={[STREAM_GEOMETRY.crag, streamPropMaterial, instances.length]}
      castShadow={castShadow}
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
  const shore = build.shore ?? [];
  const crags = build.crags ?? [];
  // The shore biome geometry (B1): roster-keyed, and every live
  // patch belongs to the active world (the worldIndex effect
  // discards the ring on a swap), so the render-time lookup always
  // matches the build-time scatter.
  const n = STREAM_SHORE_GEOMETRY.length;
  const shoreGeo =
    STREAM_SHORE_GEOMETRY[((getActiveIndex() % n) + n) % n];
  return (
    <group>
      <PatchMesh build={build} />
      {trees.length > 0 && <StreamForest instances={trees} />}
      {boulders.length > 0 && <StreamBoulders instances={boulders} />}
      {shore.length > 0 && (
        <StreamBoulders
          instances={shore}
          geometry={shoreGeo}
          castShadow={false}
        />
      )}
      {crags.length > 0 && <StreamCrags instances={crags} />}
      <RigidBody type="fixed" colliders={false} position={[midX, 0, midZ]}>
        {build.colliderIndices && build.colliderIndices.length > 0 && (
          <TrimeshCollider
            args={[build.colliderVertices!, build.colliderIndices]}
          />
        )}
        {/* B3 · species-aware trunk colliders: each species has its
            own believable half-height and radius (SPECIES_COLLIDER) —
            a saguaro blocks nearly to its cap, a conifer spire is
            slimmer than the broadleaf's thick trunk, a palm's base is
            wide enough to catch its lean. */}
        {trees.map((t, i) => {
          const c = SPECIES_COLLIDER[t.species ?? "broadleaf"];
          const half = t.scale * c.half;
          return (
            <CylinderCollider
              key={`t${i}`}
              args={[half, t.scale * c.radius]}
              position={[t.x - midX, t.y + half, t.z - midZ]}
            />
          );
        })}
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
  // The active world: commitWorldJump flips this behind the veil; the
  // worldIndex effect below discards every build and re-anchors on
  // the new spawn, and the drain rebuilds the ring over the new
  // terrain.
  const worldIndex = useGameStore((s) => s.worldIndex);
  const live = useRef(new Map<string, PatchBuild>());
  const queue = useRef<Desired[]>([]);
  /** Patches removed from `live` last frame — freed once the commit
   *  has actually unmounted their meshes. */
  const retired = useRef<PatchBuild[]>([]);
  /** The patch build mid-construction (sliced across frames, plan
   *  Task 2). At most one at a time; it survives pure ring shifts —
   *  only desire loss, a world swap, or unmount kills it. */
  const inFlight = useRef<PatchBuilder | null>(null);
  /** The (chunkX, chunkZ, tileX, tileZ) the live set is centred on. */
  const anchor = useRef<[number, number, number, number] | null>(null);
  /** True until the first useFrame after the mount recenter — see
   *  below. */
  const skipFirstRefresh = useRef(true);
  /** The committed patch list for render — a state mirror of the live
   *  map (the map stays the authority outside render; committing the
   *  array is what the old version-counter bump used to force). */
  const [patches, setPatches] = useState<PatchBuild[]>([]);

  /** Recenter the desired set on (px, pz): retire patches that left
   *  range (or changed tier) and re-queue everything missing. Touches
   *  only refs, so a useCallback keeps it stable; pop order is decided
   *  at pop time (popNext), not here. */
  const recenter = useCallback((px: number, pz: number) => {
    const [pcx, pcz] = chunkCoords(px, pz);
    const [ptx, ptz] = tileCoords(px, pz);
    anchor.current = [pcx, pcz, ptx, ptz];

    const desired = desiredSet(px, pz);
    const wanted = new Map(desired.map((d) => [d.key, d] as const));

    // A mid-build patch survives a pure ring shift (plan Task 4's
    // hysteresis: started builds are never cancelled or restarted).
    // Killing it on every recenter would throw away every slice it
    // has already spent — and a player oscillating across a chunk seam
    // faster than a tier-0 build would restart the chunk under them
    // indefinitely, its collider never landing. Desire loss is the only
    // discard: a key the new ring no longer wants, or a tier change. A
    // world swap is NOT a recenter — the worldIndex effect cleanup owns
    // that discard, before re-anchoring on the new spawn.
    if (inFlight.current) {
      const w = wanted.get(inFlight.current.key);
      if (!w || w.tier !== inFlight.current.tier) {
        inFlight.current.discard();
        inFlight.current = null;
      }
    }

    for (const [key, build] of live.current) {
      const w = wanted.get(key);
      if (!w || w.tier !== build.tier) {
        live.current.delete(key);
        retired.current.push(build);
      }
    }
    // The queue holds only not-yet-started patches: exclude the live
    // set AND any builder still in flight — a surviving builder's key
    // is wanted, it lands in `live` when it finishes, and re-queueing
    // it would start a duplicate build of the same patch.
    queue.current = desired.filter(
      (d) => !live.current.has(d.key) && d.key !== inFlight.current?.key,
    );
  }, []);

  /** Pop the highest-priority queued patch (plan Task 4): tier first;
   *  within tier 0 pure near-to-far — the collider ring is the landing
   *  zone and must never wait behind in-cone far-field glamour when
   *  the camera pitches at the horizon mid-glide (terrainSurface's
   *  smooth fallback is up to ~26 m off on sheer terraces). Within
   *  tiers 1/2, in-camera-cone before out-of-cone, then near-to-far —
   *  the player watches what they see assemble first, and off-screen
   *  patches build when the queue's visible head drains. Hysteresis is
   *  structural: started builds are never reordered, only the
   *  not-yet-started tail, so camera swings can't thrash. */
  const popNext = useCallback(
    (camera: THREE.Camera, px: number, pz: number): Desired | null => {
      const q = queue.current;
      if (q.length === 0) return null;
      camera.getWorldDirection(scratchCamDir);
      let bestIdx = -1;
      let bestTier = 3;
      let bestConeRank = 2;
      let bestDist = Infinity;
      for (let i = 0; i < q.length; i++) {
        const d = q[i];
        const distSq =
          (d.x0 + d.size / 2 - px) ** 2 + (d.z0 + d.size / 2 - pz) ** 2;
        // Tier 0 is exempt from the visibility comparison (coneRank 0).
        const coneRank =
          d.tier === 0 || inCameraCone(camera, scratchCamDir, d.x0 + d.size / 2, d.z0 + d.size / 2)
            ? 0
            : 1;
        if (
          d.tier < bestTier ||
          (d.tier === bestTier &&
            (coneRank < bestConeRank ||
              (coneRank === bestConeRank && distSq < bestDist)))
        ) {
          bestTier = d.tier;
          bestConeRank = coneRank;
          bestDist = distSq;
          bestIdx = i;
        }
      }
      return bestIdx < 0 ? null : q.splice(bestIdx, 1)[0];
    },
    [],
  );

  // Recenter on mount and on every world jump (plan Task 3): the spawn
  // ring QUEUES here and the useFrame drain assembles it under the real
  // budget over the first seconds of the freefall — the synchronous
  // prime (and its multi-second freeze on load and behind every jump
  // veil) is gone. commitWorldJump has already switched the terrain
  // math by the time this re-runs, so the queued chunks sample the NEW
  // world. No setState here — the first useFrame lands one frame later
  // and commits whatever exists.
  useLayoutEffect(() => {
    const liveMap = live.current;
    const retiredList = retired.current;
    anchor.current = null;
    skipFirstRefresh.current = true;
    recenter(WORLD.spawnPos[0], WORLD.spawnPos[2]);
    return () => {
      // Strict-mode remount / unmount: nothing rendered from these
      // builds yet (or the commit unmounts them) — free everything.
      if (inFlight.current) {
        inFlight.current.discard();
        inFlight.current = null;
      }
      for (const b of liveMap.values()) disposePatch(b);
      liveMap.clear();
      for (const b of retiredList) disposePatch(b);
      retiredList.length = 0;
      queue.current.length = 0;
      anchor.current = null;
    };
  }, [recenter, worldIndex]);

  useFrame((state) => {
    // Free last frame's retired patches — their meshes unmounted in
    // the previous commit.
    if (retired.current.length > 0) {
      for (const b of retired.current) disposePatch(b);
      retired.current.length = 0;
    }

    const p = playerTracking.pos;
    if (skipFirstRefresh.current) {
      // The recenter on mount anchored on the spawn column, but Airborne
      // mounts after this component and writes playerTracking on ITS
      // first frame — skipping one recenter avoids thrashing the ring on
      // the stale module-default position, while still committing
      // whatever the drain has produced to React immediately (on a cold
      // start that may be nothing yet — the ring assembles over the
      // first seconds of the freefall).
      skipFirstRefresh.current = false;
      setPatches(Array.from(live.current.values()));
    } else {
      const [pcx, pcz] = chunkCoords(p.x, p.z);
      const [ptx, ptz] = tileCoords(p.x, p.z);
      const a = anchor.current;
      if (!a || a[0] !== pcx || a[1] !== pcz || a[2] !== ptx || a[3] !== ptz) {
        recenter(p.x, p.z);
        setPatches(Array.from(live.current.values()));
      }
    }

    // Build under a REAL frame budget (plan Task 2): the in-flight patch
    // advances first, then new patches start while budget remains — the
    // builder checks its deadline per batch, so no single patch can blow
    // the frame. recenter only discards a builder that lost desire, so
    // the one stepped here was wanted at the last recenter and its
    // finished build lands in `live` unconditionally.
    const drainStart = performance.now();
    let built = false;
    if (inFlight.current) {
      const builder = inFlight.current;
      if (builder.step(BUILD_BUDGET_MS)) {
        inFlight.current = null;
        live.current.set(builder.key, builder.finish());
        built = true;
      }
    }
    while (!inFlight.current && queue.current.length > 0) {
      const remaining = BUILD_BUDGET_MS - (performance.now() - drainStart);
      if (remaining <= 0) break;
      // Pop by priority (plan Task 4): tier first, tier 0 near-first,
      // tiers 1/2 in-view-first — not the queue's distance order.
      const d = popNext(state.camera, p.x, p.z);
      if (!d) break;
      if (live.current.has(d.key)) continue; // superseded mid-queue
      const builder = startPatch(d.key, d.x0, d.z0, d.size, d.tier);
      if (builder.step(remaining)) {
        live.current.set(d.key, builder.finish());
        built = true;
      } else {
        inFlight.current = builder;
      }
    }
    if (built) setPatches(Array.from(live.current.values()));
  });

  return (
    <group>
      {patches.map((build) =>
        build.tier === 0 ? (
          <FullPatch key={build.key} build={build} />
        ) : (
          <group key={build.key}>
            <PatchMesh build={build} />
            {build.trees && build.trees.length > 0 && (
              <StreamForest
                instances={build.trees}
                silhouette
                castShadow={false}
              />
            )}
            {/* A3 · tier-2 far-field archipelago boulders (shore shards
                + steep crags on the distant islets, `low-poly.png`)
                ride the tile build; no shadows this far out. Tier 1
                carries none, so the guard leaves it untouched. */}
            {build.boulders && build.boulders.length > 0 && (
              <StreamBoulders instances={build.boulders} castShadow={false} />
            )}
            {build.crags && build.crags.length > 0 && (
              <StreamCrags instances={build.crags} castShadow={false} />
            )}
          </group>
        ),
      )}
    </group>
  );
}
