"use client";

/**
 * The play board: a dotted field of draggable objects (the apps I use, and things I like once
 * their photos are in). Scrolling it into view tidies it into rows with Figma-style spacing
 * badges and mono labels; dragging makes a mess and switches auto layout off; clicking an object
 * bounces it and shows a sticker with its line. Phones get a tidy grid with tap surprises and no
 * free drag: four smaller tiles to a row and a board about three quarters of the screen tall, so the
 * pile of burst pieces along its floor stays in sight while tapping, with the clean-up pill right
 * above the pile. Reduced motion: no movement at all. Loaded only when the board is on screen.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { useReducedMotion } from "@/lib/hooks";
import { PlayObject, type PlayThing } from "@/components/home/PlayObject";
import type { BurstLayer } from "@/components/home/play-burst";

const SIZE = 96; // object box
const GAP = 32; // the auto-layout spacing, shown on the badges
const PAD = 24;
const LABEL = 26; // room for the mono label under each object
// phones (a board narrower than this): four tiles to a row, sized to the width
const COMPACT = 560;
const C_GAP = 12;
const C_PAD = 12;
const C_LABEL = 20;

type Grid = { size: number; gap: number; pad: number; label: number; cols: number };
function grid(width: number): Grid {
  if (width > 0 && width < COMPACT) {
    const size = Math.max(60, Math.min(76, Math.floor((width - C_PAD * 2 - C_GAP * 3) / 4)));
    return { size, gap: C_GAP, pad: C_PAD, label: C_LABEL, cols: 4 };
  }
  return { size: SIZE, gap: GAP, pad: PAD, label: LABEL, cols: Math.max(1, Math.floor((width - PAD * 2 + GAP) / (SIZE + GAP))) };
}

type Pos = { x: number; y: number; r: number };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tidy(n: number, width: number, g: Grid): Pos[] {
  const { size, gap, pad, label, cols } = g;
  const rowW = Math.min(n, cols) * (size + gap) - gap;
  const left = Math.max(pad, (width - rowW) / 2);
  return Array.from({ length: n }, (_, i) => ({
    x: left + (i % cols) * (size + gap),
    y: pad + 12 + Math.floor(i / cols) * (size + label + gap),
    r: 0,
  }));
}

function messy(n: number, width: number, height: number, seed: number): Pos[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => ({
    x: PAD + r() * Math.max(1, width - PAD * 2 - SIZE),
    y: PAD + r() * Math.max(1, height - PAD * 2 - SIZE - LABEL),
    r: (r() - 0.5) * 24,
  }));
}

export function PlayBoard({ apps, items }: { apps: PlayThing[]; items: PlayThing[] }) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"items" | "apps">("apps");
  const [auto, setAuto] = useState(true);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [free, setFree] = useState(false); // free drag: fine pointer and a wide screen
  const [drag, setDrag] = useState<Record<string, Pos>>({});
  const [bounce, setBounce] = useState<string | null>(null);
  const [held, setHeld] = useState<string | null>(null); // the object being dragged
  const [open, setOpen] = useState<string | null>(null);
  const [hint, setHint] = useState(true);
  const [pile, setPile] = useState(0); // pieces on the board from the bursts
  const [settled, setSettled] = useState(0); // of those, at rest on the floor
  const [pileTop, setPileTop] = useState(0); // the pile's highest point, in the field
  const [vh, setVh] = useState(0);
  const burst = useRef<BurstLayer | null>(null);
  const timers = useRef(new Set<number>());
  useEffect(() => {
    const t = timers.current;
    return () => {
      burst.current?.destroy();
      burst.current = null;
      t.forEach((id) => window.clearTimeout(id));
      t.clear();
    };
  }, []);
  const things = tab === "apps" ? apps : items;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mq = window.matchMedia("(pointer: fine) and (min-width: 48rem)");
    const onMq = () => setFree(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    setVh(window.innerHeight);
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => {
      mq.removeEventListener("change", onMq);
      ro.disconnect();
    };
  }, []);

  const g = useMemo(() => grid(size.w), [size.w]);
  const compact = g.cols === 4 && g.size !== SIZE;
  const tile = g.size;
  const cols = g.cols;
  const rows = Math.ceil(things.length / cols);
  const content = g.pad * 2 + 12 + rows * (g.size + g.label + g.gap) - g.gap;
  // phones: room under the tiles for the pile, the board about three quarters of the screen
  const height = compact ? Math.max(content + 150, Math.round(vh * 0.75)) : Math.max(320, content);
  const base = useMemo(
    () => (auto || !free ? tidy(things.length, size.w, g) : messy(things.length, size.w, height, tab === "apps" ? 11 : 23)),
    [auto, free, things.length, size.w, g, height, tab],
  );
  const pos = (i: number, slug: string) => (!auto && drag[slug]) || base[i];

  // ---- drag (fine pointers only): a press that moves less than DRAG_FROM px is a click, and a
  // click never touches the layout
  const DRAG_FROM = 6;
  const dragging = useRef<{ slug: string; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const onDown = (e: React.PointerEvent, slug: string, i: number) => {
    if (!free || e.pointerType === "touch") return;
    const p = pos(i, slug);
    dragging.current = { slug, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y, moved: false };
    setHeld(slug);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const d = dragging.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_FROM) return;
    if (!d.moved) {
      d.moved = true;
      setAuto(false); // a drag makes a mess
      setHint(false);
    }
    const x = Math.min(Math.max(d.ox + dx, 0), size.w - tile);
    const y = Math.min(Math.max(d.oy + dy, 0), height - tile);
    setDrag((prev) => ({ ...prev, [d.slug]: { x, y, r: (prev[d.slug]?.r ?? 0) + dx * 0.002 } }));
  };
  const onUp = (e: React.PointerEvent, slug: string, i: number) => {
    const d = dragging.current;
    dragging.current = null;
    setHeld(null);
    if (d && d.moved) return;
    if (e.pointerType === "touch" && e.type === "pointerup") return; // the click event follows
    surprise(slug, i);
  };
  const surprise = (slug: string, i: number) => {
    setHint(false);
    setOpen((o) => (o === slug ? null : slug));
    setBounce(slug);
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      setBounce((b) => (b === slug ? null : b));
    }, 700);
    timers.current.add(id);
    // the burst (not with reduced motion: the sticker alone is the surprise)
    const thing = things[i];
    const field = ref.current;
    if (reduced || !thing?.burst || !field) return;
    const p = pos(i, slug);
    const origin = { x: p.x + tile / 2, y: p.y + tile / 2 };
    const mobile = !free;
    void import("@/components/home/play-burst").then(({ createBurstLayer }) => {
      if (!burst.current) {
        burst.current = createBurstLayer(field, { mobile });
        burst.current.onChange((n, rested, top) => {
          setPile(n);
          setSettled(rested);
          setPileTop(top);
        });
      }
      burst.current.fire(thing.burst!, origin);
    });
  };

  const badges: { x: number; y: number }[] = [];
  if (auto && free) {
    things.forEach((_, i) => {
      if ((i + 1) % cols !== 0 && i + 1 < things.length) badges.push({ x: base[i].x + SIZE + GAP / 2, y: base[i].y + SIZE / 2 });
    });
  }

  return (
    <div
      className="play"
      data-auto={auto ? "" : undefined}
      data-free={free ? "" : undefined}
      data-reduced={reduced ? "" : undefined}
      data-compact={compact ? "" : undefined}
      style={compact ? ({ "--tile": `${tile}px` } as React.CSSProperties) : undefined}
    >
      <div className="play-bar">
        {items.length === 0 ? (
          // one list only: a label, not a switch with one option
          <p className="play-only sticker p-1">
            <span className="play-tab play-tab-on">Apps</span>
          </p>
        ) : (
        <div className="sticker p-1" role="tablist" aria-label="What is on the board">
          {(["items", "apps"] as const).map((t) => (
            <button
              key={t}
              role="tab"
              type="button"
              aria-selected={tab === t}
              className={cx("play-tab", tab === t && "play-tab-on")}
              onClick={() => {
                setTab(t);
                setOpen(null);
                setDrag({});
              }}
            >
              {t === "items" ? "Items" : "Apps"}
            </button>
          ))}
        </div>
        )}
        {pile > 0 && !compact && (
          <button type="button" className="play-clean sticker sticker-pink" onClick={() => burst.current?.sweep()}>
            Click to clean up
          </button>
        )}
        <label className="sticker play-switch">
          <span className="play-switch-icon" aria-hidden="true" />
          Auto layout
          <input
            type="checkbox"
            role="switch"
            checked={auto}
            onChange={(e) => {
              setAuto(e.target.checked);
              if (e.target.checked) setDrag({}); // tidying forgets the dragged positions
            }}
            className="sr-only"
            aria-label="Auto layout"
          />
          <span className="play-toggle" aria-hidden="true" />
        </label>
      </div>

      <div ref={ref} className="play-field dots-field" style={{ height }} onPointerMove={onMove}>
        {settled > 0 && compact && (
          // phones: right above the pile
          <button type="button" className="play-clean play-clean-field sticker sticker-pink" style={{ top: Math.max(8, pileTop - 52) }} onClick={() => burst.current?.sweep()}>
            Click to clean up
          </button>
        )}
        {badges.map((b, i) => (
          <span key={i} aria-hidden="true" className="play-badge" style={{ left: b.x, top: b.y }}>
            {GAP}
          </span>
        ))}
        <ul className="play-list" aria-label={tab === "apps" ? "Apps I use" : "Things I like"}>
          {things.map((t, i) => {
            const p = pos(i, t.slug);
            return (
              <li
                key={t.slug}
                className={cx("play-item", bounce === t.slug && "play-bounce", open === t.slug && "play-open")}
                data-edge={compact ? (i % cols === 0 ? "l" : i % cols === cols - 1 ? "r" : undefined) : undefined}
                data-dragging={held === t.slug ? "" : undefined}
                style={{ transform: `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg)`, zIndex: open === t.slug || held === t.slug ? 5 : 1 }}
              >
                <button
                  type="button"
                  className="play-obj"
                  aria-label={t.name}
                  aria-expanded={open === t.slug}
                  onPointerDown={(e) => onDown(e, t.slug, i)}
                  onPointerUp={(e) => onUp(e, t.slug, i)}
                  onClick={() => {
                    if (!free) surprise(t.slug, i);
                  }}
                >
                  <PlayObject thing={t} />
                </button>
                <span className="play-label" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")} {t.slug}
                </span>
                {open === t.slug && (
                  <span role="status" className="play-sticker sticker">
                    {t.line ?? t.name}
                  </span>
                )}
                {hint && i === 0 && (
                  <span aria-hidden="true" className="play-hint sticker sticker-pink">
                    Click me
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
