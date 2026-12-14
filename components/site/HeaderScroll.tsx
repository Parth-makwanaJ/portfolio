"use client";

/**
 * Hides the header while the page scrolls down and brings it back on any small scroll up, by
 * setting html[data-header-away]; the CSS slides it (globals.css, .site-header). Always shown in
 * the first TOP px, and (CSS) while the mobile menu is open or something in it has keyboard focus.
 *
 * Steady on phones: the scroll position is clamped to the page (momentum overscroll past either
 * end is ignored), a change of the viewport's height (the address bar showing or hiding) only
 * resets the reference point, and a direction has to carry on for a few px (hysteresis) before the
 * header moves. It moves nothing else, so the hero's pin and the lift-off are untouched.
 */

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const TOP = 80; // px: always shown above this
const UP = 8; // px of scrolling up that bring it back
const DOWN = 12; // px of scrolling down that send it away

export function HeaderScroll() {
  const pathname = usePathname();

  useEffect(() => {
    const html = document.documentElement;
    let away = false;
    let raf = 0;
    let vh = window.innerHeight;
    const pos = () => {
      const max = Math.max(0, html.scrollHeight - window.innerHeight);
      return Math.min(Math.max(window.scrollY, 0), max);
    };
    let anchor = pos(); // where the current run of scrolling started
    const set = (v: boolean) => {
      if (v === away) return;
      away = v;
      if (v) html.setAttribute("data-header-away", "");
      else html.removeAttribute("data-header-away");
    };
    const update = () => {
      raf = 0;
      const y = pos();
      if (window.innerHeight !== vh) {
        // the address bar moved: the page did not scroll
        vh = window.innerHeight;
        anchor = y;
        return;
      }
      if (y <= TOP) {
        set(false);
        anchor = y;
        return;
      }
      if (away) {
        if (y > anchor) anchor = y;
        else if (anchor - y >= UP) {
          set(false);
          anchor = y;
        }
      } else if (y < anchor) anchor = y;
      else if (y - anchor >= DOWN) {
        set(true);
        anchor = y;
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
      html.removeAttribute("data-header-away"); // a new page starts with the header shown
    };
  }, [pathname]);

  return null;
}
