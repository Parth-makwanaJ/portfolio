"use client";

/**
 * The portrait in dots. A still (public/portrait/portrait-still.webp, the same dots and glasses,
 * drawn offline) is in the HTML, so it is there without JavaScript, without WebGL and before the
 * scene starts. three.js and the stipple load when the start gate opens: on desktop idle after load or the first input; on phones
 * the first touch or scroll. The still fades out once the first live frame is drawn.
 * Reduced motion: the still only.
 */

import { useEffect, useRef } from "react";
import { isPhone, whenInteracted, whenStartAllowed } from "@/lib/motion/start-gate";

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
    (phone ? whenInteracted : whenStartAllowed)(() => {
      void import("@/components/hero/portrait-scene").then(async ({ mountPortrait }) => {
        if (cancelled) return;
        dispose = await mountPortrait(el, { phone, skipIntro: phone, onLive: () => el.setAttribute("data-live", "") });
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
        width={1000}
        height={1332}
        decoding="async"
        fetchPriority="high"
        className="portrait-still absolute inset-0 size-full object-contain"
      />
    </div>
  );
}
