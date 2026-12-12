"use client";

/**
 * The play board: a dotted field of draggable objects (the apps I use, and things I like once
 * their photos are in). Scrolling it into view tidies it into rows with Figma-style spacing
 * badges and mono labels; dragging makes a mess and switches auto layout off; clicking an object
 * bounces it and shows a sticker with its line. Phones get a tidy grid with tap surprises and no
 * free drag. Reduced motion: no movement at all. Loaded only when the board is on screen.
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

type Pos = { x: number; y: number; r: number };

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function tidy(n: number, width: number): Pos[] {
  const cols = Math.max(1, Math.floor((width - PAD * 2 + GAP) / (SIZE + GAP)));
  const rowW = Math.min(n, cols) * (SIZE + GAP) - GAP;
  const left = Math.max(PAD, (width - rowW) / 2);
  return Array.from({ length: n }, (_, i) => ({
    x: left + (i % cols) * (SIZE + GAP),
    y: PAD + 12 + Math.floor(i / cols) * (SIZE + LABEL + GAP),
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
  const burst = useRef<BurstLayer | null>(null);
  useEffect(() => () => burst.current?.destroy(), []);
  const things = tab === "apps" ? apps : items;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mq = window.matchMedia("(pointer: fine) and (min-width: 48rem)");
    const onMq = () => setFree(mq.matches);
    onMq();
    mq.addEventListener("change", onMq);
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => {
      mq.removeEventListener("change", onMq);
      ro.disconnect();
    };
  }, []);

  const rows = useMemo(() => Math.ceil(things.length / Math.max(1, Math.floor((size.w - PAD * 2 + GAP) / (SIZE + GAP)))), [things.length, size.w]);
  const height = Math.max(320, PAD * 2 + 12 + rows * (SIZE + LABEL + GAP) - GAP);
  const base = useMemo(
    () => (auto || !free ? tidy(things.length, size.w) : messy(things.length, size.w, height, tab === "apps" ? 11 : 23)),
    [auto, free, things.length, size.w, height, tab],
  );
  const pos = (i: number, slug: string) => (!auto && drag[slug]) || base[i];
  const cols = Math.max(1, Math.floor((size.w - PAD * 2 + GAP) / (SIZE + GAP)));

  // ---- drag (fine pointers only): a press that barely moves is a click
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
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    if (!d.moved) {
      d.moved = true;
      setAuto(false); // a drag makes a mess
      setHint(false);
    }
    const x = Math.min(Math.max(d.ox + dx, 0), size.w - SIZE);
    const y = Math.min(Math.max(d.oy + dy, 0), height - SIZE);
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
    window.setTimeout(() => setBounce((b) => (b === slug ? null : b)), 700);
    // the burst (not with reduced motion: the sticker alone is the surprise)
    const thing = things[i];
    const field = ref.current;
    if (reduced || !thing?.burst || !field) return;
    const p = pos(i, slug);
    const origin = { x: p.x + SIZE / 2, y: p.y + SIZE / 2 };
    const mobile = !free;
    void import("@/components/home/play-burst").then(({ createBurstLayer }) => {
      if (!burst.current) {
        burst.current = createBurstLayer(field, { mobile });
        burst.current.onChange(setPile);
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
    <div className="play" data-auto={auto ? "" : undefined} data-free={free ? "" : undefined} data-reduced={reduced ? "" : undefined}>
      <div className="play-bar">
        <div className="sticker p-1" role={items.length ? "tablist" : undefined} aria-label={items.length ? "What is on the board" : undefined}>
          {(items.length ? (["items", "apps"] as const) : (["apps"] as const)).map((t) => (
            <button
              key={t}
              role={items.length ? "tab" : undefined}
              type="button"
              aria-selected={items.length ? tab === t : undefined}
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
        {pile > 0 && (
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
