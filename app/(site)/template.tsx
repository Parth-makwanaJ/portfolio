"use client";

import { useEffect } from "react";
import { transition } from "@/lib/transition/state";

// Set after the first client render. Never true on the server, so the first page load
// (and its headline) is never animated; only client-side navigations get the transition.
let hydrated = false;

/**
 * The entering page's own fade (and 12px rise), when the brush stroke is not running: with reduced
 * motion this 150 ms fade is the whole transition (see .page-enter). Under the stroke the page
 * pops in as the stroke uncovers it instead (components/transition/run.ts).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  const animate = typeof window !== "undefined" && hydrated && !transition.active;

  useEffect(() => {
    hydrated = true;
  }, []);

  return <div className={animate ? "page-enter" : undefined}>{children}</div>;
}
