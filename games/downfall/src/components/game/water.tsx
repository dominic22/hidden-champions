"use client";

import { useMemo } from "react";
import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";
import { terrainHeight } from "@/lib/terrain";

// The calm sea of Windcrag (design §4.1/§2.1): a single oversized toon
// plane at y = 2.4 — the level that floods the S-curved canyon into a
// continuous turquoise river (the riverbed runs 0.4–1.8 m, the lagoon
// shallows hug the cove). The sea has no collider and sits ABOVE the 2 m
// landing clearance over the flooded floor: the glide's analytic
// landing mounts at terrainHeight + 1, so the character wades — by
// design, no fail state. Vertex tints fade deep turquoise water to pale
// shallow turquoise where the ground rises under the surface (§2.1
// `waterDeep` → `waterShallow`), sampled once at build from the same
// terrain function. Static deterministic wave jitter (no PRNG, zero
// per-frame cost); the golden sun picks up the facets as toon glints.
// The 2800 m half-extent (= the sky-dome radius) keeps the plane's edge
// fully behind the 2100 m fog wall from anywhere in bounds, so sea,
// fog, and sky dome melt with no visible seam.
const SEA_LEVEL = 2.4;
const SEA_EXTENT = 5600;
const SEA_SEGMENTS = 192;

// sRGB hexes convert to linear working space once here (design §0):
// color attributes hold linear values.
const DEEP = new THREE.Color(PALETTE.waterDeep);
const SHALLOW = new THREE.Color(PALETTE.waterShallow);

export function Water() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(
      SEA_EXTENT,
      SEA_EXTENT,
      SEA_SEGMENTS,
      SEA_SEGMENTS,
    );
    geo.rotateX(-Math.PI / 2);
    const position = geo.attributes.position;
    const colors = new Float32Array(position.count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(
        i,
        Math.sin(x * 0.05) * Math.sin(z * 0.043) * 0.18 +
          Math.sin(x * 0.021 + z * 0.017) * 0.08,
      );
      // Ground height under this vertex decides deep vs shallow: open
      // sea and the island falloff read deep turquoise; the riverbed,
      // riverbanks and cove lagoon ease into the pale shallow band.
      const ground = terrainHeight(x, z);
      const u = Math.min(1, Math.max(0, (ground + 0.4) / 1.2));
      tint.lerpColors(DEEP, SHALLOW, u);
      colors[i * 3] = tint.r;
      colors[i * 3 + 1] = tint.g;
      colors[i * 3 + 2] = tint.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={geometry} position={[0, SEA_LEVEL, 0]}>
      <meshToonMaterial vertexColors gradientMap={gradientMap} />
    </mesh>
  );
}
