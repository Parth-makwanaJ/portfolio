"use client";

/**
 * The name at the full width of the footer, one letter per tspan. The SVG text is stretched to
 * the viewBox (textLength), so it fits the container at every width, with any font scaling, and
 * before the display face loads. Hovering (or tapping) a letter springs it up and colours it lime
 * or pink, alternating; its neighbours nudge a little; everything settles back. A small spring
 * in requestAnimationFrame, no library.
 *
 * My glasses (the cutout of the real pair) live on the letters: they drop onto the P with a
 * squash and a bounce when the footer scrolls into view, tilt now and then as if settling, hop
 * in an arc to whichever letter is hovered and back to the P when the pointer leaves the name,
 * and flip with a sparkle when clicked. Web Animations, no library. Reduced motion: still, on
 * the P.
 */

import { useEffect, useRef } from "react";

const LIFT = -14; // viewBox units
const COLOURS = ["#b5e61d", "#ef2583"];
const BASE = 116; // the baseline in the viewBox
const SIZE = 156; // the font size in the viewBox
// how far above the baseline each letter's top sits (em): capitals and ascenders, else x-height
const TOPS: Record<string, number> = { P: 0.72, M: 0.72, k: 0.74, h: 0.74, t: 0.66 };

export function FooterName({ name, className }: { name: string; className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const ref = useRef<SVGTextElement>(null);
  const glasses = useRef<SVGGElement>(null);
  const letters = Array.from(name);

  // the glasses
  useEffect(() => {
    const svg = svgRef.current;
    const text = ref.current;
    const g = glasses.current;
    if (!svg || !text || !g) return;
    const img = g.querySelector("image");
    const sparks = Array.from(g.querySelectorAll<SVGElement>("[data-spark]"));
    if (!img) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const spans = Array.from(text.querySelectorAll("tspan"));
    let perches: ({ x: number; y: number } | null)[] = [];
    let w = 0;
    let h = 0;
    const cur = { x: 0, y: 0 }; // the offset from the P to the letter the glasses sit on
    const at = (x: number, y: number) => `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    let busy: Animation | null = null;
    let wanted = 0; // the letter to sit on once the current move ends
    let sitting = 0;
    let idleTimer = 0;
    let cleanup: (() => void) | undefined;

    const place = () => {
      const b0 = spans[0].getBBox();
      w = b0.width * 1.08;
      h = (w * 171) / 480;
      perches = spans.map((s, i) => {
        const b = s.getBBox();
        const ch = letters[i];
        if (!b.width || ch === " ") return null;
        const top = TOPS[ch] ?? 0.54;
        return { x: i === 0 ? b.x - b.width * 0.06 : b.x + (b.width - w) / 2, y: BASE - SIZE * top - h * 0.62 };
      });
      const p0 = perches[0] ?? { x: 0, y: 0 };
      img.setAttribute("width", w.toFixed(1));
      img.setAttribute("height", h.toFixed(1));
      img.setAttribute("x", p0.x.toFixed(1));
      img.setAttribute("y", p0.y.toFixed(1));
      sparks.forEach((s, i) => {
        const a = (i / sparks.length) * Math.PI * 2 - Math.PI / 2;
        s.setAttribute("transform", `translate(${(p0.x + w / 2 + Math.cos(a) * w * 0.62).toFixed(1)} ${(p0.y + h / 2 + Math.sin(a) * h * 0.95).toFixed(1)})`);
      });
    };

    const idle = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        if (!busy && sitting === 0 && document.visibilityState === "visible") {
          const d = Math.random() < 0.5 ? 1 : -1;
          const base = at(cur.x, cur.y);
          busy = g.animate(
            [{ transform: `${base} rotate(0deg)` }, { transform: `${base} rotate(${-4 * d}deg)`, offset: 0.35 }, { transform: `${base} rotate(${2.5 * d}deg)`, offset: 0.7 }, { transform: `${base} rotate(0deg)` }],
            { duration: 750, easing: "ease-in-out" },
          );
          busy.finished.then(done, done);
        } else idle();
      }, 3500 + Math.random() * 3500);
    };
    const done = () => {
      busy = null;
      g.style.transform = at(cur.x, cur.y);
      if (wanted !== sitting) hop(wanted);
      else idle();
    };
    const hop = (i: number) => {
      wanted = i;
      if (busy || reduced) return;
      const p = perches[i] ?? perches[0];
      const p0 = perches[0];
      if (!p || !p0 || i === sitting) return;
      const to = { x: p.x - p0.x, y: p.y - p0.y };
      const dir = Math.sign(to.x - cur.x) || 1;
      const rise = Math.min(cur.y, to.y) - 70;
      busy = g.animate(
        [
          { transform: `${at(cur.x, cur.y)} rotate(0deg)` },
          { transform: `${at((cur.x + to.x) / 2, rise)} rotate(${14 * dir}deg)`, offset: 0.5 },
          { transform: `${at(to.x, to.y)} rotate(${-4 * dir}deg) scale(1.1, 0.86)`, offset: 0.84 },
          { transform: `${at(to.x, to.y)} rotate(0deg) scale(1, 1)` },
        ],
        { duration: 560, easing: "cubic-bezier(0.3, 0.8, 0.35, 1)", fill: "forwards" },
      );
      cur.x = to.x;
      cur.y = to.y;
      sitting = i;
      busy.finished.then(done, done);
    };
    const flip = () => {
      if (busy || reduced) return;
      const base = at(cur.x, cur.y);
      busy = g.animate(
        [{ transform: `${base} scaleX(1)` }, { transform: `${base} scaleX(-1) scaleY(1.08)`, offset: 0.5 }, { transform: `${base} scaleX(1)` }],
        { duration: 640, easing: "cubic-bezier(0.4, 0, 0.3, 1)" },
      );
      busy.finished.then(done, done);
      sparks.forEach((s, i) => {
        const a = (i / sparks.length) * Math.PI * 2 - Math.PI / 2;
        const dx = Math.cos(a) * 34;
        const dy = Math.sin(a) * 28;
        s.animate(
          [
            { transform: "translate(0px, 0px) scale(0)", opacity: 1 },
            { transform: `translate(${(dx * 0.6).toFixed(1)}px, ${(dy * 0.6).toFixed(1)}px) scale(1.2)`, opacity: 1, offset: 0.45 },
            { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.2)`, opacity: 0 },
          ],
          { duration: 650, delay: i * 35, easing: "ease-out" },
        );
      });
    };
    const drop = () => {
      if (reduced) {
        g.style.opacity = "1";
        return;
      }
      g.style.opacity = "1";
      busy = g.animate(
        [
          { transform: "translateY(-170px) rotate(-7deg)", easing: "cubic-bezier(0.5, 0, 1, 0.7)" },
          { transform: "translateY(0px) rotate(0deg) scale(1.14, 0.8)", offset: 0.58, easing: "ease-out" },
          { transform: "translateY(-26px) rotate(2deg) scale(0.96, 1.07)", offset: 0.78, easing: "ease-in" },
          { transform: "translateY(0px) rotate(0deg) scale(1.04, 0.95)", offset: 0.9, easing: "ease-out" },
          { transform: "translateY(0px) rotate(0deg) scale(1, 1)" },
        ],
        { duration: 1150, fill: "forwards" },
      );
      busy.finished.then(
        () => {
          busy?.cancel();
          done();
        },
        () => (busy = null),
      );
    };

    void (document.fonts?.ready ?? Promise.resolve()).then(() => {
      place();
      const io = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          io.disconnect();
          drop();
        },
        { threshold: 0.4 },
      );
      io.observe(svg);
      cleanup = () => io.disconnect();
    });

    const timers = new Map<number, number>();
    const listeners: (() => void)[] = [];
    spans.forEach((s, i) => {
      if (letters[i] === " ") return;
      const enter = () => hop(i);
      const tap = (e: PointerEvent) => {
        if (e.pointerType !== "touch") return;
        hop(i);
        window.clearTimeout(timers.get(i));
        timers.set(i, window.setTimeout(() => hop(0), 1400));
      };
      s.addEventListener("pointerenter", enter);
      s.addEventListener("pointerdown", tap);
      listeners.push(() => {
        s.removeEventListener("pointerenter", enter);
        s.removeEventListener("pointerdown", tap);
      });
    });
    const leave = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      hop(0);
    };
    svg.addEventListener("pointerleave", leave);
    img.addEventListener("click", flip);
    return () => {
      cleanup?.();
      window.clearTimeout(idleTimer);
      timers.forEach((t) => window.clearTimeout(t));
      listeners.forEach((off) => off());
      svg.removeEventListener("pointerleave", leave);
      img.removeEventListener("click", flip);
      busy?.cancel();
    };
  }, [letters]);

  // the letters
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
    <svg ref={svgRef} aria-hidden="true" focusable="false" viewBox="0 0 1000 118" preserveAspectRatio="none" className={className}>
      <text ref={ref} x="0" y="116" fontSize="156" textLength="1000" lengthAdjust="spacingAndGlyphs">
        {letters.map((ch, i) => (
          <tspan key={i} y="116" className="footer-letter">
            {ch === " " ? " " : ch}
          </tspan>
        ))}
      </text>
      <g ref={glasses} className="footer-glasses" style={{ opacity: 0 }}>
        <image href="/images/glasses/glasses-front@2x.webp" x="0" y="0" width="1" height="1" preserveAspectRatio="xMidYMid meet" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} data-spark="" className="footer-spark">
            <path d="M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z" />
          </g>
        ))}
      </g>
    </svg>
  );
}
