import { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { HeightfieldCollider, RigidBody } from "@react-three/rapier";

import { gradientMap } from "@/lib/palette";
import {
  WORLD,
  faceColor,
  registerSurface,
  terrainHeight,
  trailDistance,
  unregisterSurface,
} from "@/lib/terrain";

export function Terrain() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(
      WORLD.size,
      WORLD.size,
      WORLD.segments,
      WORLD.segments,
    );
    geo.rotateX(-Math.PI / 2);
    const position = geo.attributes.position;
    for (let i = 0; i < position.count; i++) {
      position.setY(i, terrainHeight(position.getX(i), position.getZ(i)));
    }

    // Non-indexed so every 2.5 m triangle owns crisp per-face normals and
    // individual geological / botanical facet colours.
    const flat = geo.toNonIndexed();
    geo.dispose();
    flat.computeVertexNormals();

    const pos = flat.attributes.position;
    const nor = flat.attributes.normal;
    const colors = new Float32Array(pos.count * 3);
    for (let v = 0; v < pos.count; v += 3) {
      const x = (pos.getX(v) + pos.getX(v + 1) + pos.getX(v + 2)) / 3;
      const y = (pos.getY(v) + pos.getY(v + 1) + pos.getY(v + 2)) / 3;
      const z = (pos.getZ(v) + pos.getZ(v + 1) + pos.getZ(v + 2)) / 3;
      const [r, g, b] = faceColor(x, y, z, nor.getY(v), trailDistance(x, z));
      for (let k = 0; k < 3; k++) {
        colors[(v + k) * 3] = r;
        colors[(v + k) * 3 + 1] = g;
        colors[(v + k) * 3 + 2] = b;
      }
    }
    flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return flat;
  }, []);

  const heights = useMemo(() => {
    // Column-major heightfield matrix (j -> x, i -> z) matching
    // PlaneGeometry & terrainSurface 1:1.
    const n = WORLD.segments + 1;
    const cell = WORLD.size / WORLD.segments;
    const half = WORLD.size / 2;
    const out = new Array<number>(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        out[j * n + i] = terrainHeight(-half + j * cell, -half + i * cell);
      }
    }
    return out;
  }, []);

  // Publish the same chord grid the collider builds to the analytic
  // landing registry — the mesh, the collider and landings stay in
  // exact agreement (the load-bearing convention, now pluggable).
  useLayoutEffect(() => {
    const n = WORLD.segments + 1;
    registerSurface("windcrag-mesh", {
      x0: -WORLD.size / 2,
      z0: -WORLD.size / 2,
      cell: WORLD.size / WORLD.segments,
      n,
      heights: Float64Array.from(heights),
    });
    return () => unregisterSurface("windcrag-mesh");
  }, [heights]);

  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshToonMaterial vertexColors gradientMap={gradientMap} />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <HeightfieldCollider
          args={[
            WORLD.segments,
            WORLD.segments,
            heights,
            { x: WORLD.size, y: 1, z: WORLD.size },
          ]}
        />
      </RigidBody>
    </group>
  );
}
