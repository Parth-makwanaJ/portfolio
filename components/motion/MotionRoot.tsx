"use client";

/**
 * Loads the motion runtime (Lenis, GSAP, ScrollTrigger, SplitText) as its own chunk
 * when the start gate opens (idle after load, or the first scroll or pointer move), so none of it is
 * in the JavaScript needed for first paint. Every page's content is complete and visible without it.
 * After each navigation it sets up that page's scroll effects again.
 */

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { markRuntimeSet } from "@/lib/motion/portrait-bridge";
import { afterFirstCover, isPhone, whenInteracted, whenStartAllowed } from "@/lib/motion/start-gate";

type Runtime = typeof import("@/lib/motion/runtime");

let runtime: Promise<Runtime> | null = null;
const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
// Evaluating the chunk, starting Lenis and setting up the page each get their own task.
const load = () =>
  (runtime ??= import("@/lib/motion/runtime").then(async (m) => {
    await nextTask();
    m.start();
    await nextTask();
    return m;
  }));

export function MotionRoot() {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    let cleanup: (() => void) | undefined;
    const go = () =>
      void load().then((m) => {
        if (!cancelled) cleanup = m.initPage();
        markRuntimeSet();
      });
    if (runtime) go();
    // Phones: the first screen needs nothing from GSAP (the hero is never animated and there is no
    // smooth scrolling), so it all starts on the first touch or scroll. Never during the load cover
    // or the pop-in after it: the hero's pin moves the hero in the DOM, which would restart them.
    else (isPhone() ? whenInteracted : whenStartAllowed)(() => afterFirstCover(go));
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [pathname]);

  return null;
}
