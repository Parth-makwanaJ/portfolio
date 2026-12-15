"use client";

import { useEffect } from "react";

/**
 * The WINSTEEL page's only motion: elements marked [data-reveal] fade up once as they scroll into
 * view (app/winsteel/winsteel.css). They are hidden only while JS runs and motion is allowed
 * (html.ws-js, prefers-reduced-motion: no-preference), so with reduced motion or without JS the
 * page shows at once.
 */
export function Reveal() {
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]"));
    const show = (el: Element) => el.setAttribute("data-in", "");
    if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach(show);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return null;
}
