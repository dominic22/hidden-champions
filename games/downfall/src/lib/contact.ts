import type { useRapier } from "@react-three/rapier";
import * as THREE from "three";

import { surfaceHeight } from "./sky-islands";
import { SEA_LEVEL } from "./terrain";
import { RING } from "./worlds";

export const FOOT = 0.6;
export const STEP = 0.54;

export function atWell(p: THREE.Vector3) {
  return (
    p.y <= RING.y + 2.4 &&
    Math.hypot(p.x - RING.x, p.z - RING.z) < RING.aperture
  );
}

export function createProbe({
  world,
  rapier,
}: Pick<ReturnType<typeof useRapier>, "world" | "rapier">) {
  const ray = new rapier.Ray(new THREE.Vector3(), new THREE.Vector3());
  const normal = new THREE.Vector3();

  function floor(p: THREE.Vector3, lift = STEP) {
    const top = p.y - FOOT + lift;
    Object.assign(ray.origin, { x: p.x, y: top, z: p.z });
    Object.assign(ray.dir, { x: 0, y: -1, z: 0 });
    const hit = world.castRayAndGetNormal(ray, 8, false);
    normal.set(0, 1, 0);
    let height = -Infinity;
    if (hit) {
      height = top - hit.timeOfImpact;
      normal.copy(hit.normal);
    } else {
      // Only accept an analytic floor that is actually under the feet.
      // A miss must never snap the walker onto a lower island.
      const fallback = surfaceHeight(p.x, p.z, p.y);
      if (fallback <= top && top - fallback < 3.6) height = fallback;
    }
    if (
      height < SEA_LEVEL - 0.55 &&
      Math.hypot(p.x - RING.x, p.z - RING.z) > RING.aperture
    ) {
      height = SEA_LEVEL - 0.55;
      normal.set(0, 1, 0);
    }
    return height;
  }

  function traverse(p: THREE.Vector3, dx: number, dz: number) {
    for (let pass = 0; pass < 3; pass++) {
      const distance = Math.hypot(dx, dz);
      if (distance < 1e-7) break;
      Object.assign(ray.origin, { x: p.x, y: p.y + 0.12, z: p.z });
      Object.assign(ray.dir, { x: dx / distance, y: 0, z: dz / distance });
      const hit = world.castRayAndGetNormal(ray, distance + 0.28, false);
      // Walkable slopes and shallow lips are ground, not walls.
      if (!hit || hit.normal.y > 0.42) {
        p.x += dx;
        p.z += dz;
        break;
      }
      const fraction = Math.max(0, hit.timeOfImpact - 0.26) / distance;
      p.x += dx * fraction;
      p.z += dz * fraction;
      const { x, z } = hit.normal;
      const into = (dx * x + dz * z) / Math.max(1e-6, x * x + z * z);
      dx = (dx - x * into) * (1 - fraction);
      dz = (dz - z * into) * (1 - fraction);
    }
  }

  function headroom(p: THREE.Vector3, rise: number) {
    Object.assign(ray.origin, p);
    Object.assign(ray.dir, { x: 0, y: 1, z: 0 });
    const hit = world.castRay(ray, rise + 0.64, false);
    return hit ? Math.max(0, hit.timeOfImpact - 0.64) : rise;
  }

  return { normal, floor, traverse, headroom };
}
