/**
 * The play board's bursts. A click on an app's tile throws out a handful of themed pieces (small
 * shapes in the app's colour and one-line stickers in the site's mono pill style) with velocity
 * and spin; they fall under light gravity, bounce once or twice and pile up along the bottom of
 * the board (a height map, so later pieces land on earlier ones). The pile is capped: the oldest
 * fade out. The sweeper (a small robot vacuum, public/images/play/sweeper.webp) drives across the
 * floor and flings the pile away. Plain DOM and requestAnimationFrame; loaded with the board on
 * the first click, never in the initial bundle.
 */

import type { AppBurst, BurstShape } from "@/content/site";

export type BurstLayer = {
  fire: (burst: AppBurst, origin: { x: number; y: number }) => void;
  sweep: () => void;
  /** the pieces on the board, how many of them have come to rest in the pile, and the pile's
   *  highest point (px from the field's top) */
  onChange: (fn: (count: number, settled: number, top: number) => void) => void;
  destroy: () => void;
};

type Piece = {
  el: HTMLElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  va: number;
  w: number;
  h: number;
  asleep: boolean;
  swept: boolean;
  fading: number; // 0 live, else the time the fade started
};

const MAX = 60;
const GRAVITY = 2100; // px/s²
const COL = 20; // the height map's column width
const SWEEPER = 104; // its drawn width
// phones: fewer, larger pieces that read on a small screen, and a larger, slower sweeper
const M_SWEEPER = 124;

export function createBurstLayer(field: HTMLElement, opts: { mobile: boolean }): BurstLayer {
  const layer = document.createElement("div");
  layer.className = "burst-layer";
  field.append(layer);
  const pieces: Piece[] = [];
  let heights: number[] = [];
  let raf = 0;
  let last = 0;
  let changed: ((n: number, settled: number, top: number) => void) | null = null;
  const sweeperW = opts.mobile ? M_SWEEPER : SWEEPER;
  const sweeperSpeed = opts.mobile ? 400 : 620;
  let sweeper: { el: HTMLElement; x: number } | null = null;

  const size = () => ({ w: field.clientWidth, h: field.clientHeight });
  const floorAt = (p: Piece) => {
    const { h } = size();
    const c0 = Math.max(0, Math.floor(p.x / COL));
    const c1 = Math.min(heights.length - 1, Math.floor((p.x + p.w) / COL));
    let f = h - 6;
    for (let c = c0; c <= c1; c++) f = Math.min(f, heights[c] ?? f);
    return f;
  };
  const rest = (p: Piece) => {
    const c0 = Math.max(0, Math.floor(p.x / COL));
    const c1 = Math.min(heights.length - 1, Math.floor((p.x + p.w) / COL));
    // a settled piece raises the floor under it (a little less than its full height: they overlap)
    for (let c = c0; c <= c1; c++) heights[c] = Math.min(heights[c], p.y + p.h * 0.35);
  };
  const resetHeights = () => {
    const { w, h } = size();
    heights = Array.from({ length: Math.ceil(w / COL) + 1 }, () => h - 6);
  };
  resetHeights();

  const announce = () => {
    const live = pieces.filter((p) => !p.fading && !p.swept);
    changed?.(live.length, live.filter((p) => p.asleep).length, Math.min(...heights, size().h));
  };
  const draw = (p: Piece) => {
    p.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.a.toFixed(1)}deg)`;
  };
  const remove = (p: Piece) => {
    p.el.remove();
    const i = pieces.indexOf(p);
    if (i >= 0) pieces.splice(i, 1);
  };

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const { w } = size();
    let active = false;
    for (const p of pieces.slice()) {
      if (p.fading) {
        const k = (now - p.fading) / 450;
        p.el.style.opacity = String(Math.max(0, 1 - k));
        if (p.swept) {
          p.vy += GRAVITY * 0.6 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.a += p.va * dt;
          draw(p);
        }
        if (k >= 1) remove(p);
        active = true;
        continue;
      }
      if (p.asleep) continue;
      active = true;
      p.vy += GRAVITY * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.a += p.va * dt;
      if (p.x < 0) {
        p.x = 0;
        p.vx = Math.abs(p.vx) * 0.5;
      } else if (p.x + p.w > w) {
        p.x = w - p.w;
        p.vx = -Math.abs(p.vx) * 0.5;
      }
      const floor = floorAt(p);
      if (p.y + p.h > floor) {
        p.y = floor - p.h;
        if (p.vy > 90) {
          p.vy = -p.vy * 0.32;
          p.vx *= 0.72;
          p.va *= 0.5;
        } else {
          p.vy = 0;
          p.vx *= 0.6;
          p.va *= 0.4;
          if (Math.abs(p.vx) < 12) {
            p.asleep = true;
            p.vx = 0;
            p.va = 0;
            // settle flat-ish
            p.a = Math.round(p.a / 90) * 90 + (((p.a % 90) + 90) % 90 > 45 ? 0 : 0) + (Math.random() - 0.5) * 14;
            rest(p);
            announce();
          }
        }
      }
      draw(p);
    }
    if (sweeper) {
      active = true;
      const { h } = size();
      sweeper.x += sweeperSpeed * dt;
      sweeper.el.style.transform = `translate(${sweeper.x.toFixed(1)}px, ${(h - 6).toFixed(1)}px) translateY(-100%)`;
      for (const p of pieces) {
        if (!p.swept && p.x < sweeper.x + sweeperW * 0.7) {
          p.swept = true;
          p.asleep = false;
          p.fading = now;
          p.vx = 700 + Math.random() * 500;
          p.vy = -(300 + Math.random() * 500);
          p.va = (Math.random() - 0.5) * 900;
        }
      }
      if (sweeper.x > w + sweeperW) {
        sweeper.el.remove();
        sweeper = null;
        resetHeights();
        announce();
      }
    }
    raf = active ? requestAnimationFrame(tick) : 0;
  };
  const run = () => {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };

  const fire = (burst: AppBurst, origin: { x: number; y: number }) => {
    const n = opts.mobile ? 5 : 10;
    const tags = opts.mobile ? 2 : 4;
    for (let i = 0; i < n; i++) {
      const el = i < tags ? makeTag(burst.lines[(i + Math.floor(Math.random() * burst.lines.length)) % burst.lines.length]) : makeShape(burst.shape, burst.colour, burst.colour2, i, opts.mobile);
      el.className = (i < tags ? "burst-tag" : "burst-shape") + (opts.mobile && i < tags ? " burst-tag-lg" : "") + " burst-piece";
      layer.append(el);
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const ang = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
      const speed = (opts.mobile ? 380 : 480) + Math.random() * (opts.mobile ? 320 : 460);
      const p: Piece = {
        el,
        x: origin.x - w / 2 + (Math.random() - 0.5) * 20,
        y: origin.y - h / 2,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        a: (Math.random() - 0.5) * 40,
        va: (Math.random() - 0.5) * 720,
        w,
        h,
        asleep: false,
        swept: false,
        fading: 0,
      };
      draw(p);
      pieces.push(p);
    }
    const live = pieces.filter((p) => !p.fading);
    for (let i = 0; i < live.length - MAX; i++) live[i].fading = performance.now();
    announce();
    run();
  };

  const sweep = () => {
    if (sweeper) return;
    const el = document.createElement("img");
    el.src = "/images/play/sweeper.webp";
    el.alt = "";
    el.width = sweeperW;
    el.height = Math.round(sweeperW * 0.62);
    el.className = "burst-sweeper";
    layer.append(el);
    sweeper = { el, x: -sweeperW - 20 };
    run();
  };

  return {
    fire,
    sweep,
    onChange: (fn) => (changed = fn),
    destroy: () => {
      cancelAnimationFrame(raf);
      layer.remove();
    },
  };
}

function makeTag(text: string) {
  const el = document.createElement("span");
  el.textContent = text;
  return el;
}

const NS = "http://www.w3.org/2000/svg";
function makeShape(shape: BurstShape, colour: string, colour2: string | undefined, i: number, large: boolean) {
  const el = document.createElement("span");
  const s = (large ? 22 : 16) + Math.round(Math.random() * 10);
  el.style.width = `${s}px`;
  el.style.height = `${s}px`;
  const c2 = colour2 ?? colour;
  const alt = i % 2 ? c2 : colour;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = {
    asterisk: `<path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1" stroke="${colour}" stroke-width="3.2" stroke-linecap="round"/>`,
    square: `<rect x="3" y="3" width="18" height="18" rx="4" fill="${colour}"/>`,
    cloud: `<path d="M7 18a4 4 0 0 1-.6-7.95A6 6 0 0 1 18 9.5a3.75 3.75 0 0 1 0 7.5H7z" fill="${colour}"/>`,
    sparkline: `<path d="M2 17l5-6 4 3 5-8 6 5" fill="none" stroke="${colour}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
    bag: `<path d="M5 8h14l-1 13H6L5 8z" fill="${colour}"/><path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" fill="none" stroke="${colour}" stroke-width="2"/>`,
    spark: `<path d="M12 1l2.6 7.4L22 12l-7.4 2.6L12 23l-2.6-8.4L2 12l7.4-3.6z" fill="${colour}"/>`,
    hexagon: `<path d="M12 2l8.7 5v10L12 22l-8.7-5V7z" fill="${colour}"/>`,
    dots: `<circle cx="12" cy="12" r="9" fill="${alt}"/>`,
    lines: `<path d="M2 7h20M6 12h16M10 17h12" stroke="${colour}" stroke-width="3.2" stroke-linecap="round"/>`,
    cube: `<path d="M12 2l9 5v10l-9 5-9-5V7z" fill="${colour}"/><path d="M12 12l9-5v10l-9 5z" fill="#000" opacity=".22"/><path d="M12 12L3 7v10l9 5z" fill="#fff" opacity=".22"/>`,
    row: `<rect x="2" y="7" width="20" height="10" rx="2" fill="${colour}"/><path d="M8 7v10M15 7v10" stroke="#fff" stroke-width="1.5" opacity=".7"/>`,
    dot: `<circle cx="12" cy="12" r="10" fill="${alt}"/><circle cx="12" cy="12" r="4.5" fill="#fff"/>`,
  }[shape];
  el.append(svg);
  return el;
}
