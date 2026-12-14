"use client";

/**
 * The portrait in dots. A still (public/portrait/portrait-still.webp: the scene's own rest frame,
 * rendered by scripts/render-still.mjs; the glasses are the picture over it, see Hero.tsx) is in
 * the HTML, so it is there without JavaScript, without WebGL and before the scene starts. The still
 * and the canvas fill the same 3:4 box, so the handoff does not move a pixel. three.js and the
 * stipple load when the start gate opens: on desktop idle after load or the first input; on phones
 * the first touch or scroll. The still fades out once the first live frame is drawn.
 * Reduced motion: the still only.
 */

import { useEffect, useRef } from "react";
import { afterFirstCover, isPhone, whenInteracted, whenStartAllowed } from "@/lib/motion/start-gate";

export function Portrait() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.WebGL2RenderingContext) return;
    let dispose: (() => void) | undefined;
    let cancelled = false;
    const phone = isPhone();
    // ?portrait=glasses | face: still review views for checking the glasses model; still: the
    // rest frame for the page's still (scripts/render-still.mjs)
    const dbg = new URLSearchParams(window.location.search).get("portrait");
    const debug = dbg === "glasses" || dbg === "face" || dbg === "still" ? dbg : undefined;
    const turn = Number(new URLSearchParams(window.location.search).get("turn") ?? 0) || 0;
    (phone && !debug ? whenInteracted : whenStartAllowed)(() => {
      void import("@/components/hero/portrait-scene").then(async ({ mountPortrait }) => {
        if (cancelled) return;
        // the fly-in waits for the first-load cover to be gone (loading the scene does not)
        await new Promise<void>((r) => afterFirstCover(r));
        if (cancelled) return;
        dispose = await mountPortrait(el, { phone, skipIntro: phone || !!debug, debug, turn, onLive: () => el.setAttribute("data-live", "") });
        if (cancelled) dispose?.();
      });
    });
    return () => {
      cancelled = true;
      dispose?.();
      el.removeAttribute("data-live");
    };
  }, []);

  return (
    <div ref={ref} className="portrait relative aspect-[3/4] w-full">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local still; the custom loader is for the CDN */}
      <img
        src="/portrait/portrait-still.webp"
        alt="Parth Makwana as an engraving in dots: thick dark hair, a beard, a wide smile and clear-framed glasses"
        width={960}
        height={1280}
        decoding="async"
        fetchPriority="high"
        className="portrait-still absolute inset-0 size-full"
      />
    </div>
  );
}
