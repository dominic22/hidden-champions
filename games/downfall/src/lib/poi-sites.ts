// Streamed-world landmark site truth (Tasks 26–29's `poiSiteSearch`, the
// shared search every streamed landmark builder consumes). Extracted from
// components/game/pois.tsx so the far-field prop scatter (lib/chunks.ts)
// and the waterline foam can guard the SAME site the landmark occupies —
// one deterministic search, three consumers, no drift.

import { SEA_LEVEL, terrainHeight } from "@/lib/terrain";
import { BOTTOM_PORTAL } from "@/lib/tunnels";
import { getActiveIndex, resolveWorld, type ResolvedWorld } from "@/lib/worlds";

/** The repo's seeded 2-int hash (pois.tsx's poiHash, moved here — lib
 *  modules must not import component files). */
export function poiHash(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** A streamed landmark's placement tuning — the shared site search's
 *  per-world dials (all in metres). */
export interface SiteTuning {
  /** Ring-search radius band around the island's heart. */
  ringFrom: number;
  ringTo: number;
  /** Acceptable ground-height band. */
  heightFrom: number;
  heightTo: number;
  /** The gentlest-shelf early-out slope (over the quadrant probes). */
  slopeMax: number;
  /** The soft-bias ideal height — commanding shelves, not shoreline. */
  idealHeight: number;
}

/** Deterministic POI site search shared by the streamed landmark
 *  builders: the gentlest shelf on a poiHash ring around the island's
 *  heart, inside the height band, and clear of the 3 km descent
 *  column, its cardinal ray bands (the walks are axis-aligned!), and
 *  the Bottom Portal sanctuary basin. Returns the site plus the
 *  buried base datum the foundation skirts settle against. */
export function poiSiteSearch(
  world: ResolvedWorld,
  opts: SiteTuning,
): {
  x: number;
  z: number;
  base: number;
} {
  let bestX = opts.ringFrom;
  let bestZ = 0;
  let bestScore = Infinity;
  let settled = false;
  for (let k = 0; k < 28 && !settled; k++) {
    const bearing = poiHash(world.seed, k) * Math.PI * 2;
    const radius =
      opts.ringFrom + poiHash(world.seed, k + 64) * (opts.ringTo - opts.ringFrom);
    const x = Math.cos(bearing) * radius;
    const z = Math.sin(bearing) * radius;
    // The 3 km spawn column at (0, −62): the falling player must meet
    // open air all the way down. The walks stride along the site's
    // cardinal rays, so the ray BANDS (|x| or |z| within ~10 m of the
    // column) are excluded too — no deck or avenue ever crosses the
    // drop.
    if (Math.hypot(x, z + 62) < 62) continue;
    if (Math.abs(x) < 10) continue;
    if (Math.abs(z + 62) < 10) continue;
    // The Bottom Portal sanctuary plaza: its 52 m basin blend flattens
    // the very ground a terraced landmark wants to stand on.
    if (Math.hypot(x - BOTTOM_PORTAL.x, z - BOTTOM_PORTAL.z) < 64) continue;
    const h = terrainHeight(x, z);
    if (h < opts.heightFrom || h > opts.heightTo) continue;
    const slope = Math.max(
      Math.abs(terrainHeight(x + 7.5, z) - h),
      Math.abs(terrainHeight(x - 7.5, z) - h),
      Math.abs(terrainHeight(x, z + 7.5) - h),
      Math.abs(terrainHeight(x, z - 7.5) - h),
    );
    // Gentlest shelf wins, with a soft bias toward commanding
    // mid-island heights rather than the shoreline.
    const score = slope + Math.abs(h - opts.idealHeight) * 0.12;
    if (score < bestScore) {
      bestScore = score;
      bestX = x;
      bestZ = z;
      settled = slope <= opts.slopeMax;
    }
  }
  // Base datum: the lowest of the centre and quadrant samples, sunk
  // 0.3 m — the uphill foundation walls bury into the shelf (the
  // cliff foundation look) while the skirt walls carry the downhill
  // side.
  const base =
    Math.min(
      terrainHeight(bestX, bestZ),
      terrainHeight(bestX + 7.5, bestZ),
      terrainHeight(bestX - 7.5, bestZ),
      terrainHeight(bestX, bestZ + 7.5),
      terrainHeight(bestX, bestZ - 7.5),
    ) - 0.3;
  return { x: bestX, z: bestZ, base };
}

/** The four streamed slots' tunings — the exact dials the landmark
 *  builders pass (single truth: the builders and the scatter guards
 *  below can never drift apart). Slot 0 (Windcrag) has no streamed
 *  landmark — its authored island guards itself via lib/props'
 *  LANDMARKS clearance. */
export const STREAMED_SITE_TUNING: Record<number, SiteTuning> = {
  // 1 · Canopyreach — jungle temple, a gentle mid-island shelf.
  1: { ringFrom: 118, ringTo: 192, heightFrom: 12, heightTo: 62, slopeMax: 3.6, idealHeight: 34 },
  // 2 · Sunspire — obelisk avenue, a commanding desert shelf (the
  //     bazaar pads its slope with a deep skirt, the obelisks each
  //     ground themselves).
  2: { ringFrom: 112, ringTo: 185, heightFrom: 16, heightTo: 72, slopeMax: 4.2, idealHeight: 40 },
  // 3 · Frostfjord — lagoon village, a shore-shelf site near the
  //     waterline (stilts don't care about slope, so the early-out
  //     accepts the first site in the band and the scoring pulls
  //     toward sea level).
  3: { ringFrom: 150, ringTo: 330, heightFrom: -2, heightTo: 8, slopeMax: 12, idealHeight: SEA_LEVEL },
  // 4 · Starfall — twilight caldera shrine, a commanding mid-island
  //     shelf.
  4: { ringFrom: 112, ringTo: 190, heightFrom: 12, heightTo: 58, slopeMax: 4.5, idealHeight: 34 },
};

/** The clear radius each slot's WHOLE composition needs around its
 *  site — measured off the builders' own reaches: Canopyreach's rope
 *  bridges stride to satellite platforms 54–74 m out; Sunspire's
 *  obelisk avenue runs ~93 m along its chosen ray; Frostfjord's
 *  boardwalks and net racks stay within 48 m; Starfall's satellite
 *  shard-walks reach 46–62 m. Far-field props and foam use this so
 *  nothing grows through a streamed landmark. */
export const STREAMED_SITE_CLEARANCE: Record<number, number> = {
  1: 80,
  2: 96,
  3: 48,
  4: 66,
};

/** One streamed world's final landmark placement — the ring search,
 * then Frostfjord's shoreward fallback walk when this cycle's island
 * holds no lagoon band at the searched ring (the shelf starts
 * steeper): walk the site outward along its bearing until it reaches
 * the waterline, stopping short of the descent column's ray bands
 * and the portal sanctuary, exactly like the search's own guards. */
export function streamedPlacement(
  world: ResolvedWorld,
  slot: number,
): { x: number; z: number; base: number } {
  const spot = poiSiteSearch(world, STREAMED_SITE_TUNING[slot]);
  if (slot !== 3) return spot;
  let guardSteps = 0;
  while (terrainHeight(spot.x, spot.z) > SEA_LEVEL + 5 && guardSteps < 40) {
    const r = Math.hypot(spot.x, spot.z);
    const nx = (spot.x / r) * (r + 6);
    const nz = (spot.z / r) * (r + 6);
    if (
      Math.hypot(nx, nz + 62) < 34 ||
      Math.abs(nx) < 10 ||
      Math.abs(nz + 62) < 10 ||
      Math.hypot(nx - BOTTOM_PORTAL.x, nz - BOTTOM_PORTAL.z) < 58
    ) {
      break;
    }
    spot.x = nx;
    spot.z = nz;
    guardSteps++;
  }
  return spot;
}

/** The ACTIVE world's streamed landmark site + clear radius, memoized
 *  per ABSOLUTE world index (each roster cycle re-rolls the site — a
 *  cycle's slot-1 site differs from the next cycle's). Null on
 *  world 0 and for unknown slots. Callers run on the active world
 *  (patch builds, per-world mounts — the swap ordering guarantees
 *  terrain math matches `getActiveIndex()`). */
export function streamedLandmarkSite(): {
  x: number;
  z: number;
  clear: number;
} | null {
  const index = getActiveIndex();
  const cached = SITE_MEMO.get(index);
  if (cached !== undefined) return cached;
  const slot = ((index % 5) + 5) % 5;
  let site: { x: number; z: number; clear: number } | null = null;
  // Slot 0 is the authored Windcrag island: never a streamed site —
  // the explicit `slot !== 0` documents that invariant even though the
  // sparse tuning table would already return undefined there.
  if (slot !== 0 && STREAMED_SITE_TUNING[slot]) {
    const spot = streamedPlacement(resolveWorld(index), slot);
    site = { x: spot.x, z: spot.z, clear: STREAMED_SITE_CLEARANCE[slot] };
  }
  if (SITE_MEMO.size > 64) SITE_MEMO.clear();
  SITE_MEMO.set(index, site);
  return site;
}
const SITE_MEMO = new Map<number, { x: number; z: number; clear: number } | null>();
