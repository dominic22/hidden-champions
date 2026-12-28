import * as THREE from "three";

// The deep-water reset's trail checkpoint (downhill-tracks plan
// Task 7) — module state outside React, the player.ts pattern: plain
// mutable fields, single writers, per-frame reads, no re-renders.
// `lastGround` is the most recent DRY standing spot (stepGround
// captures it whenever the floor under the character is real ground,
// not the sea clamp), so a deep-water reset returns you to the trail
// you were on. `resetPending` is the consume-once reset request (the
// store's consumeRespawn pattern): stepGround's deep-wading trigger
// raises it for the character frame to hand to the store, and
// respawnToCheckpoint() raises it again for the armed airborne
// frame, which re-arms on it the same way the ring's own respawn
// does.
export const trailCheckpoint = {
  /** Last dry standing spot (character origin height: ground + FOOT). */
  lastGround: new THREE.Vector3(),
  /** Heading (radians) at the capture — the respawn faces the trail. */
  heading: 0,
  /** False until the first dry standing frame. A boot freefall that
   *  ditches into the sea before touching land leaves it false, and
   *  the reset falls through to the shipped wading — never respawn a
   *  player who has stood nowhere. */
  set: false,
  /** The consume-once reset request (see the header). */
  resetPending: false,
};

/** Record a dry standing spot (stepGround's standing branch — the
 *  floor is real terrain, above the wading clamp). */
export function captureCheckpoint(pos: THREE.Vector3, heading: number): void {
  trailCheckpoint.lastGround.copy(pos);
  trailCheckpoint.heading = heading;
  trailCheckpoint.set = true;
}

/** Point the checkpoint at a fresh spawn (commitWorldJump): a new
 *  world starts fresh — its checkpoint is the new spawn column, so a
 *  pre-stand ditch redeploys from the sky, never back to the previous
 *  world's trail. Any stale request dies with it: the ring's own
 *  respawn owns that beat. */
export function resetCheckpoint(pos: THREE.Vector3, heading: number): void {
  captureCheckpoint(pos, heading);
  trailCheckpoint.resetPending = false;
}

/** A deep-water touch requested the soft reset. No-ops without a
 *  checkpoint — the shipped wading stands. */
export function requestReset(): void {
  if (trailCheckpoint.set) trailCheckpoint.resetPending = true;
}

/** Consume the reset request once (true = it was pending). */
export function consumeReset(): boolean {
  if (!trailCheckpoint.resetPending) return false;
  trailCheckpoint.resetPending = false;
  return true;
}

/** The checkpoint for the store's respawnToCheckpoint() — a
 *  defensive clone (the caller writes its own drop offset). Null
 *  when no dry land has been touched yet. */
export function takeCheckpoint(): {
  pos: THREE.Vector3;
  heading: number;
} | null {
  if (!trailCheckpoint.set) return null;
  return {
    pos: trailCheckpoint.lastGround.clone(),
    heading: trailCheckpoint.heading,
  };
}
