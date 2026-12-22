"use client";

import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";
import { terrainHeight } from "@/lib/terrain";

// Three authored landmarks (design §6.5–6.7), exaggerated in vertical scale
// so they read from 300 m. Pure primitives, module-scope materials, no
// colliders, no labels — the world carries no text.

const toon = (hex: string) =>
  new THREE.MeshToonMaterial({ color: hex, gradientMap });

const stoneMat = toon(PALETTE.poi.beaconStone);
const terracottaMat = toon(PALETTE.poi.terracotta);
const lanternMat = new THREE.MeshToonMaterial({
  color: PALETTE.poi.lantern,
  emissive: PALETTE.poi.lantern,
  emissiveIntensity: 0.85,
  gradientMap,
});
const wallMat = toon(PALETTE.poi.cottageWalls);
const doorMat = toon(PALETTE.poi.cottageDoors);
const windowMat = new THREE.MeshToonMaterial({
  color: PALETTE.poi.lantern,
  emissive: PALETTE.poi.lantern,
  emissiveIntensity: 1.0,
  gradientMap,
});
const pierMat = toon(PALETTE.poi.pier);
const trunkMat = toon(PALETTE.props.trunk);
const greatTreeMat = toon(PALETTE.poi.greatTreeCanopy);

// POI 1 — the hilltop beacon on the massif's south-west flank: invisible
// at spawn (behind the player), the reward for turning around. ~8.8 m —
// tall enough to read, below the 37 m summit so it stays a flank landmark.
function Beacon() {
  return (
    <group position={[-34, terrainHeight(-34, -40), -40]}>
      <mesh position={[0, 0.6, 0]} material={stoneMat}>
        <cylinderGeometry args={[1.5, 2.0, 1.2, 7]} />
      </mesh>
      <mesh position={[0, 3.8, 0]} material={stoneMat}>
        <cylinderGeometry args={[0.7, 1.0, 5.2, 7]} />
      </mesh>
      {/* Lit lantern gallery — the warm glow you spot from altitude. */}
      <mesh position={[0, 7.0, 0]} material={lanternMat}>
        <cylinderGeometry args={[0.95, 0.95, 1.3, 7]} />
      </mesh>
      <mesh position={[0, 8.2, 0]} material={terracottaMat}>
        <coneGeometry args={[1.25, 1.1, 7]} />
      </mesh>
    </group>
  );
}

// POI 2 — the shore hamlet: three warm-roofed cottages and a pier, the
// lit-settlement destination cue at 26° right of the spawn glide. Each
// cottage sinks 0.15 m into its own terrain sample.
function Cottage({
  x,
  z,
  rotY,
}: {
  x: number;
  z: number;
  rotY: number;
}) {
  return (
    <group position={[x, terrainHeight(x, z) - 0.15, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.85, 0]} material={wallMat}>
        <boxGeometry args={[2.2, 1.7, 2.0]} />
      </mesh>
      <mesh
        position={[0, 2.3, 0]}
        rotation={[0, Math.PI / 4, 0]}
        material={terracottaMat}
      >
        <coneGeometry args={[1.7, 1.2, 4]} />
      </mesh>
      <mesh position={[0, 0.45, 1.03]} material={doorMat}>
        <boxGeometry args={[0.5, 0.9, 0.06]} />
      </mesh>
      {[-0.65, 0.65].map((wx) => (
        <mesh key={wx} position={[wx, 1.15, 1.03]} material={windowMat}>
          <boxGeometry args={[0.28, 0.34, 0.05]} />
        </mesh>
      ))}
    </group>
  );
}

function Hamlet() {
  return (
    <group>
      <Cottage x={52} z={108} rotY={-0.4} />
      <Cottage x={58} z={116} rotY={0.3} />
      <Cottage x={49} z={119} rotY={0.9} />
      {/* Pier planks and posts over the shallows. */}
      <mesh position={[56, 1.35, 122]} material={pierMat}>
        <boxGeometry args={[1.2, 0.15, 5.0]} />
      </mesh>
      {[120, 124].map((pz) =>
        [-0.5, 0.5].map((dx) => (
          <mesh
            key={`${pz}:${dx}`}
            position={[56 + dx, 0.8, pz]}
            material={pierMat}
          >
            <cylinderGeometry args={[0.08, 0.08, 1.6, 5]} />
          </mesh>
        )),
      )}
    </group>
  );
}

// POI 3 — the great tree on the south-east highland: ~15 m, ≈ 5× the
// surrounding conifers, the single-landmark silhouette inside the right
// frame edge at spawn.
const GREAT_TREE_BLOBS: ReadonlyArray<
  readonly [number, number, number, number]
> = [
  [0, 10.5, 0, 3.2],
  [2.4, 9.6, 1.2, 2.6],
  [-2.2, 9.8, -1.0, 2.8],
  [0.8, 12.0, -1.4, 2.2],
];

function GreatTree() {
  return (
    <group position={[120, terrainHeight(120, 160), 160]}>
      {/* Trunk sunk 0.3 m into the highland shoulder. */}
      <mesh position={[0, 3.2, 0]} material={trunkMat}>
        <cylinderGeometry args={[0.9, 1.4, 7, 7]} />
      </mesh>
      {GREAT_TREE_BLOBS.map(([x, y, z, r], i) => (
        <mesh
          key={i}
          position={[x, y, z]}
          scale={[r, r * 0.8, r]}
          material={greatTreeMat}
        >
          <icosahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

export function Pois() {
  return (
    <group>
      <Beacon />
      <Hamlet />
      <GreatTree />
    </group>
  );
}
