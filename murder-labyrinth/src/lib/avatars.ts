import { createAvatar } from "@dicebear/core";
import * as micah from "@dicebear/micah";

// ─────────────────────────────────────────────────────────────────────────────
// DiceBear avatars (https://www.dicebear.com) — style "Micah"
// (design "Avatar Illustration System" by Micah Lanier, CC BY 4.0 — code MIT,
// attribution in the start page footer). One deterministic face per person id:
// same seed, same face, on every device and in every night. The game is fully
// client-side, so avatars are generated in the browser and cached per seed.
// ─────────────────────────────────────────────────────────────────────────────

/** Dark panel tones from the game palette — the colorful faces stay visible. */
const AVATAR_BACKGROUND_COLORS = [
  "151b27", // panel
  "0d1320",
  "1b2231", // panel-hoch
  "10161f",
] as const;

const cache = new Map<string, string>();

function pickColor(seed: string): string {
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) + hash + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_BACKGROUND_COLORS[hash % AVATAR_BACKGROUND_COLORS.length]!;
}

/** Deterministic avatar for a person id (suspect or witness). */
export function avatarDataUri(seed: string): string {
  const cached = cache.get(seed);
  if (cached) return cached;
  const uri = createAvatar(micah, {
    seed,
    size: 96,
    backgroundColor: [pickColor(seed)],
    backgroundType: ["solid"],
  }).toDataUri();
  cache.set(seed, uri);
  return uri;
}
