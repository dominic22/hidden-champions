import { createAvatar } from "@dicebear/core";
import { initials, notionists } from "@dicebear/collection";

/**
 * Avatars are generated locally with DiceBear (https://www.dicebear.com).
 * Styles: "notionists" for people, "initials" for organizations.
 * DiceBear styles are licensed CC BY 4.0 — attribution is given in the site
 * footer and kept here for reference.
 */

export type AvatarKind = "person" | "org";

export const AVATAR_SIZE = 160;

/** Theme palette (see globals.css) used for deterministic avatar backgrounds. */
const AVATAR_COLORS = [
  "14241c",
  "1f3d2f",
  "2f5a43",
  "5c6f63",
  "b08d3e",
  "d4b56a",
] as const;

function pickColor(seed: string): string {
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) + hash + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]!;
}

export function personAvatar(seed: string): string {
  return createAvatar(notionists, {
    seed,
    size: AVATAR_SIZE,
    backgroundColor: [pickColor(seed)],
  }).toString();
}

export function organizationAvatar(seed: string, monogram: string): string {
  const initialsText = monogram.slice(0, 3);
  return createAvatar(initials, {
    // The initials style derives its text from the seed; pass the monogram
    // through so both stay under our control.
    seed: initialsText,
    chars: initialsText.length,
    size: AVATAR_SIZE,
    fontSize: initialsText.length >= 3 ? 34 : 42,
    backgroundColor: [pickColor(seed)],
  }).toString();
}

const ORG_NAME_STOP_WORDS = new Set([
  "the",
  "inc",
  "llc",
  "ltd",
  "plc",
  "gmbh",
  "ag",
  "sa",
  "nv",
  "bv",
  "pty",
  "corp",
  "corporation",
  "co",
  "company",
  "group",
  "holdings",
  "holding",
  "trust",
  "foundation",
  "fund",
  "partners",
  "associates",
]);

/** Monogram for an organization name, e.g. "Tesla, Inc." → "TE". */
export function organizationMonogram(name: string): string {
  const words = name
    .split(/\s+/)
    .map((word) => word.replace(/[^a-zA-Z0-9]/g, ""))
    .filter(
      (word) =>
        word.length > 0 && !ORG_NAME_STOP_WORDS.has(word.toLowerCase()),
    );

  if (words.length === 0) return "HC";

  if (words.length === 1) {
    return words[0]!.slice(0, 2).toUpperCase();
  }

  return `${words[0]![0] ?? ""}${words[1]![0] ?? ""}`.toUpperCase();
}
