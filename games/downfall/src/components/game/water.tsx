"use client";

import { useMemo } from "react";
import * as THREE from "three";

import { gradientMap, PALETTE } from "@/lib/palette";

// The calm sea of Larkfell (design §3.4): a single oversized toon plane at
// y = 1.2 — below the 2 m landing clearance, so the glide's analytic landing
// and the heightfield collider are untouched; the character wades at most.
// Static deterministic wave jitter (no PRNG, zero per-frame cost); the low
// sun picks up the facets as toon glints. The 2100 m half-extent keeps the
// plane's edge beyond the fog wall from anywhere in bounds, so sea, fog,
// and sky dome melt with no visible seam.
const SEA_LEVEL = 1.2;

export function Water() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(4200, 4200, 96, 96);
    geo.rotateX(-Math.PI / 2);
    const position = geo.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      const z = position.getZ(i);
      position.setY(
        i,
        Math.sin(x * 0.05) * Math.sin(z * 0.043) * 0.18 +
          Math.sin(x * 0.021 + z * 0.017) * 0.08,
      );
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  return (
    <mesh geometry={geometry} position={[0, SEA_LEVEL, 0]}>
      <meshToonMaterial color={PALETTE.sea} gradientMap={gradientMap} />
    </mesh>
  );
}
