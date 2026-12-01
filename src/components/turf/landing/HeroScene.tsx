"use client";

// Hero scene loader — the crash-proof gate in front of the WebGL TurfScene.
//
// Why this exists: the preview shell runs the app inside a cross-site iframe
// where GPU acceleration / WebGL can be unavailable. react-three-fiber's
// <Canvas> then throws "Error creating WebGL context" during the commit phase
// and React unmounts the entire tree — the user sees nothing but the navy
// body background ("blank screen").
//
// Strategy (hydration-safe, no SSR mismatch):
//   1. Server AND first client render show the CSS stadium fallback.
//   2. After mount we probe WebGL with a throwaway canvas.
//      - supported  -> mount <TurfScene/> (already next/dynamic, ssr:false)
//                      inside its own error boundary, layered OVER the
//                      fallback so the swap is seamless.
//      - unsupported -> keep the CSS stadium. No three.js chunk is even
//                      downloaded, so old browsers can't choke on it either.
//   3. If the Canvas throws anyway (driver crash mid-session), the local
//      boundary swaps back to the fallback instead of killing the page.

import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import SceneFallback from "./SceneFallback";

const TurfScene = dynamic(() => import("./TurfScene"), {
  ssr: false,
  loading: () => null,
});

function hasWebGL(): boolean {
  try {
    if (typeof window === "undefined") return false;
    const canvas = document.createElement("canvas");
    return Boolean(
      (window.WebGL2RenderingContext && canvas.getContext("webgl2")) ||
        (window.WebGLRenderingContext && canvas.getContext("webgl")),
    );
  } catch {
    return false;
  }
}

/** Boundary scoped to the scene only — a scene crash degrades to CSS, never
    to a dead page. */
class SafeScene extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn("[KickOff] 3D hero scene unavailable — using CSS stadium:", error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export default function HeroScene() {
  // "pending" renders the fallback on the server and the first client render —
  // identical output, so hydration can never mismatch.
  const [mode, setMode] = useState<"pending" | "3d">("pending");

  useEffect(() => {
    // intentional: WebGL can only be detected on the client, AFTER hydration —
    // switching here (not in a lazy useState init) keeps SSR/client output
    // identical so hydration can never mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (hasWebGL()) setMode("3d");
  }, []);

  return (
    <>
      {mode === "3d" ? (
        <SafeScene fallback={<SceneFallback />}>
          {/* NO backdrop div here: the canvas is transparent (alpha:true, no
              scene background) so the turf island floats directly on the lime
              hero canvas — the seamless look. Any night-sky backdrop behind
              the canvas reads as a "black sky" rectangle and was removed. */}
          <div className="absolute inset-0">
            <TurfScene />
          </div>
        </SafeScene>
      ) : (
        /* bottom layer: covers loading, no-WebGL and the pre-probe first paint */
        <SceneFallback />
      )}
    </>
  );
}
