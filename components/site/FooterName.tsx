"use client";

/**
 * The name at the full width of the footer, one letter per tspan. The SVG text is stretched to
 * the viewBox (textLength), so it fits the container at every width, with any font scaling, and
 * before the display face loads. Hovering (or tapping) a letter springs it up and colours it lime
 * or pink, alternating; its neighbours nudge a little; everything settles back. A small spring
 * in requestAnimationFrame, no library. Reduced motion: colour only.
 * My glasses (the cutout of the real pair) perch on the first letter, placed from its measured box.
 */

import { useEffect, useRef } from "react";

const LIFT = -14; // viewBox units
const COLOURS = ["#b5e61d", "#ef2583"];

export function FooterName({ name, className }: { name: string; className?: string }) {
  const ref = useRef<SVGTextElement>(null);
  const glasses = useRef<SVGImageElement>(null);
  const letters = Array.from(name);

  // the glasses on the first letter: measured once the display face is in
  useEffect(() => {
    const text = ref.current;
    const img = glasses.current;
    if (!text || !img) return;
    const place = () => {
      const first = text.querySelector("tspan");
      if (!first) return;
      const b = first.getBBox();
      const w = b.width * 1.08;
      const h = (w * 171) / 480;
      img.setAttribute("width", w.toFixed(1));
      img.setAttribute("height", h.toFixed(1));
      img.setAttribute("x", (b.x - b.width * 0.06).toFixed(1));
      // the ascender top is about 0.72 em above the baseline (116); the lenses hang over it a little
      img.setAttribute("y", (116 - 156 * 0.72 - h * 0.62).toFixed(1));
      img.removeAttribute("opacity");
    };
    void (document.fonts?.ready ?? Promise.resolve()).then(place);
  }, []);

  useEffect(() => {
    const text = ref.current;
    if (!text) return;
    const spans = Array.from(text.querySelectorAll("tspan"));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const n = spans.length;
    const y = new Float32Array(n);
    const v = new Float32Array(n);
    const target = new Float32Array(n);
    let raf = 0;
    const BASE = 116;
    const tick = () => {
      let moving = false;
      for (let i = 0; i < n; i++) {
        // a stiff, lightly damped spring
        v[i] += (target[i] - y[i]) * 0.18;
        v[i] *= 0.72;
        y[i] += v[i];
        if (Math.abs(v[i]) > 0.01 || Math.abs(target[i] - y[i]) > 0.01) moving = true;
        spans[i].setAttribute("y", (BASE + y[i]).toFixed(2));
      }
      raf = moving ? requestAnimationFrame(tick) : 0;
    };
    const lift = (i: number) => {
      if (reduced) return;
      target.fill(0);
      target[i] = LIFT;
      if (i > 0) target[i - 1] = LIFT * 0.3;
      if (i < n - 1) target[i + 1] = LIFT * 0.3;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const settle = () => {
      target.fill(0);
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const timers = new Map<number, number>();
    spans.forEach((s, i) => {
      const colour = COLOURS[i % 2];
      const on = () => {
        s.setAttribute("fill", colour);
        lift(i);
      };
      const off = () => {
        s.removeAttribute("fill");
        settle();
      };
      s.addEventListener("pointerenter", on);
      s.addEventListener("pointerleave", off);
      // a tap on touch: the same, then back after a moment
      s.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "touch") return;
        on();
        window.clearTimeout(timers.get(i));
        timers.set(i, window.setTimeout(off, 600));
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 1000 118" preserveAspectRatio="none" className={className}>
      <text ref={ref} x="0" y="116" fontSize="156" textLength="1000" lengthAdjust="spacingAndGlyphs">
        {letters.map((ch, i) => (
          <tspan key={i} y="116" className="footer-letter">
            {ch === " " ? " " : ch}
          </tspan>
        ))}
      </text>
      <image ref={glasses} href="/images/glasses/glasses-front@2x.webp" opacity="0" x="0" y="0" width="1" height="1" preserveAspectRatio="xMidYMid meet" />
    </svg>
  );
}
