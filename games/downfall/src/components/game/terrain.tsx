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
    // Rapier heightfield convention — verified three ways: against the
    // installed @dimforge/rapier3d-compat 0.19.2 wasm, against the
    // rapier.js rust source (src/geometry/shape.rs), and against the
    // official testbed demo:
    //   heightfield(nzSubdivs, nxSubdivs, heights, scale)
    // builds DMatrix::from_vec(nrows + 1, ncols + 1, heights) — the
    // first two args are SUBDIVISION counts, and heights must hold
    // exactly (nrows + 1)·(ncols + 1) entries (the demo passes
    // nsubdivs = 20 with 21² heights). A "matrix rows" reading of the
    // args is the trap: mismatched sizes abort the wasm
    // (RuntimeError: unreachable), and passing (segments + 1) here
    // would kill collider creation (probed both ways). scale is the
    // full x/z extent; heights are stored column-major with index 0
    // at the negative edge:
    //   heights[j · (nz+1) + i] = height at x = -size/2 + j·cell,
    //   z = -size/2 + i·cell.
    // End-to-end probe with the real terrainHeight: dropped balls
    // rest within ~0.4 m of terrainHeight(x, z) + radius. And
    // terrainHeight is flip/swap invariant, so collider and mesh
    // agree regardless of the row/column axis assignment.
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
