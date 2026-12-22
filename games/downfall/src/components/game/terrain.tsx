import { useMemo } from "react";
import * as THREE from "three";
import { HeightfieldCollider, RigidBody } from "@react-three/rapier";

import { WORLD, faceColor, terrainHeight, trailDistance } from "@/lib/terrain";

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

    // Non-indexed so every triangle owns its vertices flat-shaded: §2.2
    // colors each FACE (centroid height + face slope + trail distance),
    // and computeVertexNormals on a non-indexed geometry yields one
    // normal per face — the crisp faceted read (three r186's
    // MeshToonMaterial has no flatShading switch).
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
      const [r, g, b] = faceColor(y, nor.getY(v), trailDistance(x, z));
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
    // rest within ~0.4 m of terrainHeight(x, z) + radius. Rev 2 made
    // terrainHeight ASYMMETRIC in x/z (the S-curve canyon), so the
    // flip/swap invariance that used to make this ordering safe is
    // gone — the column-major order below (j -> x, i -> z) is now
    // load-bearing. Re-probed after rev 2: downward ray casts against
    // the built 161² heightfield match the visible mesh EXACTLY
    // (0.00 m worst deviation over 4,007 samples island-wide; the
    // landmark shelves agree to ~0.1 m), while a row/column swap
    // displaces hits by 33–153 m at the asymmetric sample points.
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
