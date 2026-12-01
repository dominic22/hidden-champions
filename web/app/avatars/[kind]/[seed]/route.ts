import type { NextRequest } from "next/server";

import { organizationAvatar, personAvatar } from "@/lib/avatars";

const SEED_PATTERN = /^[a-z0-9][a-z0-9-]{0,63}$/;

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/avatars/[kind]/[seed]">,
) {
  const { kind, seed: rawSeed } = await ctx.params;
  const seed = rawSeed.replace(/\.svg$/, "");
  const monogram = request.nextUrl.searchParams.get("i") ?? "";

  if (!SEED_PATTERN.test(seed) || monogram.length > 3) {
    return new Response("Not found", { status: 404 });
  }

  const svg =
    kind === "person"
      ? personAvatar(seed)
      : kind === "org"
        ? organizationAvatar(seed, monogram || "HC")
        : null;

  if (svg == null) {
    return new Response("Not found", { status: 404 });
  }

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      // Avatars are deterministic for a given seed, so they never change.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
