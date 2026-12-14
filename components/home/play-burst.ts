/**
 * The play board's bursts. A click on a tile throws out a handful of themed pieces (small shapes
 * in the thing's colour and one-line stickers in the site's mono pill style) with velocity and
 * spin; they fall under light gravity, bounce once or twice and pile up along the bottom of the
 * board (a height map, so later pieces land on earlier ones).
 *
 * The pile is capped at MAX pieces. A burst that would go over it marks the oldest pieces to make
 * room, and they fade out one after another; when one is gone the height map is rebuilt from the
 * pieces still resting, and any piece left in the air falls onto what is under it. So bursts always
 * work, however many clicks, and the pile never clears by itself: only the sweeper (a small robot
 * vacuum, public/images/play/sweeper.webp, "Click to clean up") takes the whole pile away.
 * Off screen the animation stops and whatever was on its way out is removed. Plain DOM and
 * requestAnimationFrame; loaded with the board on the first click, never in the initial bundle.
 */

import type { AppBurst, BurstShape } from "@/content/site";

export type BurstLayer = {
  fire: (burst: AppBurst, origin: { x: number; y: number }) => void;
  sweep: () => void;
  /** the pieces in the pile (never more than MAX), how many of them have come to rest, and the
   *  pile's highest point (px from the field's top) */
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
  /** 0: in the pile; else when its fade starts (marked to make room, or swept) */
  fading: number;
};

export const MAX = 60;
/** the most pieces in the page at once, fading ones included: past it, the oldest marked pieces
 *  go at once, without their fade (only when clicks come faster than pieces can fade out) */
export const HARD = 90;
const FADE = 450; // ms
const STAGGER = 70; // ms between the oldest pieces' fades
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
  let nextFade = 0; // when the next marked piece may start to fade
  let visible = true;
  let changed: ((n: number, settled: number, top: number) => void) | null = null;
  const sweeperW = opts.mobile ? M_SWEEPER : SWEEPER;
  const sweeperSpeed = opts.mobile ? 400 : 620;
  let sweeper: { el: HTMLElement; x: number } | null = null;

  const size = () => ({ w: field.clientWidth, h: field.clientHeight });
  const cols = (p: Piece) => [Math.max(0, Math.floor(p.x / COL)), Math.min(heights.length - 1, Math.floor((p.x + p.w) / COL))];
  const floorAt = (p: Piece) => {
    const [c0, c1] = cols(p);
    let f = size().h - 6;
    for (let c = c0; c <= c1; c++) f = Math.min(f, heights[c] ?? f);
    return f;
  };
  const rest = (p: Piece) => {
    const [c0, c1] = cols(p);
    // a settled piece raises the floor under it (a little less than its full height: they overlap)
    for (let c = c0; c <= c1; c++) heights[c] = Math.min(heights[c], p.y + p.h * 0.35);
  };
  const resetHeights = () => {
    const { w, h } = size();
    heights = Array.from({ length: Math.ceil(w / COL) + 1 }, () => h - 6);
  };
  // after a piece has gone: the floor from the resting pieces, lowest first; a piece with nothing
  // under it any more wakes up and falls
  const rebuild = () => {
    resetHeights();
    const resting = pieces.filter((p) => p.asleep && !p.swept).sort((a, b) => b.y + b.h - (a.y + a.h));
    for (const p of resting) {
      if (p.y + p.h < floorAt(p) - 3) {
        p.asleep = false;
        p.vy = 0;
      } else rest(p);
    }
  };
  resetHeights();

  const inPile = () => pieces.filter((p) => !p.fading && !p.swept);
  const announce = () => {
    const live = inPile();
    field.dataset.pieces = String(live.length);
    field.dataset.dom = String(pieces.length + (sweeper ? 1 : 0));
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
  const finishSweep = () => {
    if (!sweeper) return;
    sweeper.el.remove();
    sweeper = null;
    for (const p of pieces.filter((q) => q.swept)) remove(p);
    resetHeights();
  };

  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    const { w } = size();
    let active = false;
    let gone = false;
    for (const p of pieces.slice()) {
      if (p.fading && now >= p.fading) {
        const k = (now - p.fading) / FADE;
        p.el.style.opacity = String(Math.max(0, 1 - k));
        if (p.swept) {
          p.vy += GRAVITY * 0.6 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.a += p.va * dt;
          draw(p);
        }
        if (k >= 1) {
          if (!p.swept && p.asleep) gone = true;
          remove(p);
        }
        active = true;
        continue;
      }
      if (p.fading) active = true; // marked, its fade is still to come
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
            p.a = Math.round(p.a / 90) * 90 + (Math.random() - 0.5) * 14;
            rest(p);
            announce();
          }
        }
      }
      draw(p);
    }
    if (gone) {
      rebuild();
      announce();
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
        finishSweep();
        announce();
      }
    }
    raf = active && visible ? requestAnimationFrame(tick) : 0;
  };
  const run = () => {
    if (!raf && visible) {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };

  // off screen: stop, and drop what was on its way out; on screen again: carry on
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) return run();
    cancelAnimationFrame(raf);
    raf = 0;
    finishSweep();
    let dropped = false;
    for (const p of pieces.filter((q) => q.fading)) {
      dropped ||= p.asleep;
      remove(p);
    }
    nextFade = 0;
    if (dropped) rebuild();
    announce();
  });
  io.observe(field);

  const fire = (burst: AppBurst, origin: { x: number; y: number }) => {
    const n = opts.mobile ? 5 : 10;
    const tags = opts.mobile ? 2 : 4;
    // make room first: the oldest pieces in the pile fade out one by one
    const now = performance.now();
    const live = inPile();
    const over = live.length + n - MAX;
    nextFade = Math.max(nextFade, now);
    for (let i = 0; i < over; i++) {
      // a long backlog (very fast clicking) fades at once, so the board never holds more than
      // about MAX + 2 bursts of pieces
      const backlog = pieces.filter((p) => p.fading > now).length;
      live[i].fading = backlog > n * 2 ? now : nextFade;
      nextFade = live[i].fading + STAGGER;
    }
    let dropped = false;
    while (pieces.length + n > HARD) {
      const old = pieces.find((p) => p.fading);
      if (!old) break;
      dropped ||= old.asleep && !old.swept;
      remove(old);
    }
    if (dropped) rebuild();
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
      io.disconnect();
      cancelAnimationFrame(raf);
      raf = 0;
      pieces.length = 0;
      sweeper = null;
      layer.remove();
      delete field.dataset.pieces;
      delete field.dataset.dom;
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
    note: i % 2
      ? `<path d="M9 18.5V5.5l11-2.5v13" fill="none" stroke="${colour}" stroke-width="2.4" stroke-linejoin="round"/><circle cx="6" cy="18.5" r="3.2" fill="${colour}"/><circle cx="17" cy="16" r="3.2" fill="${colour}"/>`
      : `<path d="M14 18V3.5c1.5 2.8 5 3.6 5 7.5" fill="none" stroke="${colour}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10.5" cy="18" r="3.6" fill="${colour}"/>`,
    wave: `<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4" stroke="${colour}" stroke-width="2.8" stroke-linecap="round"/>`,
    lens: `<circle cx="10" cy="10" r="6.5" fill="${alt}" fill-opacity=".14" stroke="${alt}" stroke-width="3"/><path d="M15 15l6 6" stroke="${alt}" stroke-width="3.4" stroke-linecap="round"/>`,
    key: `<rect x="2.5" y="2.5" width="19" height="19" rx="4.5" fill="${alt}"/><rect x="5" y="4.5" width="14" height="13" rx="3" fill="#fff" opacity=".16"/>`,
  }[shape];
  el.append(svg);
  return el;
}
