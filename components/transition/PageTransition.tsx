"use client";

/**
 * The page transition's switchboard, in the first bundle and kept small: it decides which
 * navigations get the brush stroke and hands them to the stroke runtime (run.ts), which is loaded
 * on its own the first time it is likely to be needed.
 *
 * - Internal links: one click listener on the window, in the capture phase, so it runs before
 *   React. It only prevents the default, so a link's own onClick (closing the phone menu) still
 *   runs and next/link, seeing the default prevented, does not navigate; the runtime does, once the
 *   screen is covered. New tabs, downloads, files, other sites, links to the page itself (or to a
 *   place on it) and modified clicks are left alone. Enter on a focused link is a click too.
 * - Back / forward: the inline script in the layout catches popstate before Next.js does and asks
 *   window.__ptPop; the runtime covers the page (faster), then passes the same event on.
 * - Reduced motion: nothing is intercepted; the template's 150 ms fade is the transition.
 */

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { isPhone, whenInteracted, whenStartAllowed } from "@/lib/motion/start-gate";
import { renderedRoute, routeOf, setRendered } from "@/lib/transition/state";

type Run = typeof import("@/components/transition/run");
let run: Promise<Run> | null = null;
const load = () => (run ??= import("@/components/transition/run"));

declare global {
  interface Window {
    __ptPop?: (state: unknown) => boolean;
  }
}

export function PageTransition() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => setRendered(pathname), [pathname]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const go = (href: string) => {
      router.prefetch(href);
      void load().then((m) => m.navigate({ href, push: () => router.push(href) }));
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || reduced.matches) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement | SVGAElement>("a[href]") : null;
      if (!a || !(a instanceof HTMLAnchorElement)) return;
      if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || /\.[a-z0-9]+$/i.test(url.pathname)) return;
      if (routeOf(url.pathname) === renderedRoute() && url.search === window.location.search) return;
      e.preventDefault();
      go(url.pathname + url.search + url.hash);
    };
    window.addEventListener("click", onClick, true);
    // back / forward, from the layout's early popstate listener: true means "taken"
    window.__ptPop = (state) => {
      if (reduced.matches || routeOf(window.location.pathname) === renderedRoute()) return false;
      void load().then((m) => m.traverse(state));
      return true;
    };
    // fetch the runtime before the first click needs it: when the start gate opens (idle after
    // load on desktop, the first touch on phones), or sooner, at a pointer or focus on any link
    if (!reduced.matches) (isPhone() ? whenInteracted : whenStartAllowed)(() => void load());
    const warm = (e: Event) => {
      if (e.target instanceof Element && e.target.closest("a[href]")) {
        void load();
        window.removeEventListener("pointerover", warm);
        window.removeEventListener("focusin", warm);
      }
    };
    window.addEventListener("pointerover", warm, { passive: true });
    window.addEventListener("focusin", warm);
    return () => {
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("pointerover", warm);
      window.removeEventListener("focusin", warm);
      delete window.__ptPop;
    };
  }, [router]);

  return null;
}
