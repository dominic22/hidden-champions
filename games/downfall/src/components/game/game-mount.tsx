"use client";

import dynamic from "next/dynamic";

import { Hud } from "./hud";

const Scene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">
      Loading world…
    </div>
  ),
});

export function GameMount() {
  return (
    <div className="relative h-dvh w-full overflow-hidden bg-night-sky">
      <Scene />
      <Hud />
    </div>
  );
}
