"use client";

import { useSyncExternalStore } from "react";
import dynamic from "next/dynamic";

import { Hud } from "./hud";

// three 0.186 requires a WebGL2 context; without one the mount fails
// blank with console errors. One throwaway canvas probe, memoized —
// the snapshot getter runs on renders, and a fresh probe would open
// a new WebGL2 context every call.
let webgl2Support: boolean | null = null;

function getWebGL2Support(): boolean {
  if (webgl2Support === null) {
    try {
      webgl2Support =
        document.createElement("canvas").getContext("webgl2") !== null;
    } catch {
      webgl2Support = false;
    }
  }
  return webgl2Support;
}

const Scene = dynamic(() => import("./scene"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 flex items-center justify-center text-sm text-muted">
      Loading world…
    </div>
  ),
});

// The browser's WebGL2 support is external state, read through
// useSyncExternalStore: the server snapshot stays null (this route
// prerenders statically), hydration renders that same null, and React
// re-checks the client snapshot right after mount — a render-time
// probe would mismatch the server HTML, and a setState-in-effect
// trips the cascading-render lint rule.
const subscribe = () => () => {};
const getServerSnapshot = () => null;

export function GameMount() {
  const webgl2 = useSyncExternalStore<boolean | null>(
    subscribe,
    getWebGL2Support,
    getServerSnapshot,
  );

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-night-sky">
      {/* null = probe pending: one blank night-sky tick, imperceptible. */}
      {webgl2 === true && (
        <>
          <Scene />
          <Hud />
        </>
      )}
      {webgl2 === false && <WebGL2Fallback />}
    </div>
  );
}

// No scene, no HUD: this panel replaces the whole app surface, not just the canvas.
function WebGL2Fallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center px-4">
      <div
        aria-labelledby="df-webgl2-title"
        className="relative w-full max-w-sm rounded-2xl border border-line bg-panel px-6 py-6 shadow-2xl"
      >
        <h2
          id="df-webgl2-title"
          className="text-base font-semibold uppercase tracking-widest text-cloud"
        >
          No WebGL 2
        </h2>

        <p className="mt-5 text-sm text-muted">
          Downfall needs WebGL 2 to draw its worlds. This browser has it
          disabled, or its GPU is blocklisted.
        </p>
        <p className="mt-3 text-sm text-muted">
          Enable WebGL 2 or update the browser, then reload the page.
        </p>
      </div>
    </div>
  );
}
