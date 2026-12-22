import { useMemo } from "react";
import * as THREE from "three";
import { HeightfieldCollider, RigidBody } from "@react-three/rapier";

import { WORLD, terrainColor, terrainHeight } from "@/lib/terrain";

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
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      const y = terrainHeight(x, z);
      position.setY(i, y);
      const [r, g, b] = terrainColor(y);
      colors[i * 3] = r;
      colors[i * 3 + 1] = g;
      colors[i * 3 + 2] = b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  const heights = useMemo(() => {
    // Rapier heightfield convention (probed against the installed
    // @dimforge/rapier3d-compat 0.19.2):
    //   heightfield(nzSubdivs, nxSubdivs, heights[(nz+1)·(nx+1)], scale)
    //   with scale = the full x/z extent and heights stored column-major:
    //   heights[j · (nz+1) + i] = height at x = -size/2 + j·cell,
    //   z = -size/2 + i·cell — index 0 at the negative edge.
    // The first two args are subdivision counts, not matrix rows: a
    // matrix-rows reading would make DMatrix::from_vec panic on this
    // (n+1)² array at collider creation — the game running is the
    // probe. terrainHeight is flip/swap invariant, so collider and
    // mesh agree even if this ordering were ever rebuilt differently.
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

  return (
    <group>
      <mesh geometry={geometry}>
        <meshToonMaterial vertexColors />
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
