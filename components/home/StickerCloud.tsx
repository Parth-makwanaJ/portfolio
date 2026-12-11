"use client";

/**
 * Every project as a sticker on a drafting-paper field. The server renders them as a wrapped
 * flow of tilted stickers (what phones and no-JS visitors see). From 640px up, this measures
 * each sticker and scatters them with a layout that cannot overlap: stickers are packed into
 * rows (shelves) with at least GAP px between any two rotated bounding boxes and around the
 * button in the centre, then the slack in each row and between rows is spread as random gaps
 * so the result looks scattered. A seeded generator keeps the layout the same on every visit.
 */

import { useLayoutEffect, useRef, type ReactNode } from "react";

const GAP = 12;
const PAD = 16;
const TILTS = [-6, 5, 3, -4, 4, -7, -2, 2, 7, -3, -5, 6, -1, 5, -6, 3, -4, 6, -3, 2];

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Box = { el: HTMLElement; w: number; h: number };
type Placed = { x: number; y: number; w: number; h: number; b?: Box };

type Row = { y: number; h: number; items: { b: Box; x: number }[]; segs: [number, number][] };

/** Packs the boxes into rows inside width W. Each row is a band of the field; `bands` gives the
 *  final band for each row when known (so the zone check uses the row's real position), else the
 *  bands follow one another from the top. Returns null when the boxes do not fit into H. */
function pack(boxes: Box[], W: number, H: number, zone: Placed, bands: { y: number; h: number }[] | null): Row[] | null {
  const rows: Row[] = [];
  let y = PAD;
  let i = 0;
  while (i < boxes.length) {
    const nominal = Math.max(...boxes.slice(i, i + 8).map((b) => b.h));
    const band = bands?.[rows.length] ?? { y, h: nominal };
    const h = Math.max(band.h, nominal);
    y = band.y;
    if (y + h > H - PAD + 0.5) return null;
    // free x-ranges of this band: the full width, minus the zone if the band crosses it
    const crosses = y < zone.y + zone.h + GAP && y + h > zone.y - GAP;
    const segs: [number, number][] = crosses
      ? [
          [PAD, zone.x - GAP],
          [zone.x + zone.w + GAP, W - PAD],
        ]
      : [[PAD, W - PAD]];
    const items: { b: Box; x: number }[] = [];
    for (const [s0, s1] of segs) {
      let x = s0;
      while (i < boxes.length && x + boxes[i].w <= s1) {
        items.push({ b: boxes[i], x });
        x += boxes[i].w + GAP;
        i++;
      }
    }
    if (items.length === 0) return null; // nothing fits on this band (a very narrow field)
    rows.push({ y, h, items, segs });
    y += h + GAP;
  }
  return rows;
}

/** Spreads the rows' bands over the height H: the spare height goes between them, unevenly. */
function spread(rows: Row[], H: number, rand: () => number) {
  const used = rows.reduce((a, r) => a + r.h, 0) + GAP * (rows.length - 1);
  const spare = Math.max(0, H - 2 * PAD - used);
  const parts = rows.map(() => 0.5 + rand());
  const sum = parts.reduce((a, b) => a + b, 0);
  let y = PAD;
  return rows.map((r, k) => {
    // half the share above the row (so the first row is not pinned to the top), half below
    const share = (spare * parts[k]) / sum;
    const band = { y: y + share / 2, h: r.h };
    y += r.h + GAP + share;
    return band;
  });
}

/** Lays the boxes out: rows packed, then spread over H, then packed again against the zone
 *  with the rows where they will really be. Returns the placements (top-left corners). */
function layoutBoxes(boxes: Box[], W: number, H: number, zone: Placed, rand: () => number): Placed[] | null {
  let rows = pack(boxes, W, H, zone, null);
  if (!rows) return null;
  for (let pass = 0; pass < 4; pass++) {
    const bands = spread(rows, H, rng(29 + pass));
    const next = pack(boxes, W, H, zone, bands);
    if (!next) return null;
    const same = next.length === rows.length;
    rows = next;
    if (same) break;
  }
  const out: Placed[] = [];
  for (const row of rows) {
    // spread the leftover width inside each segment as random gaps between its items
    for (const [s0, s1] of row.segs) {
      const its = row.items.filter((it) => it.x >= s0 && it.x < s1);
      if (!its.length) continue;
      const used = its.reduce((a, it) => a + it.b.w, 0) + GAP * (its.length - 1);
      const slack = Math.max(0, s1 - s0 - used);
      const gaps = its.map(() => rand());
      const sum = gaps.reduce((a, b) => a + b, 0) + rand();
      let x = s0;
      its.forEach((it, k) => {
        x += (slack * gaps[k]) / sum;
        const jitter = (row.h - it.b.h) * rand();
        out.push({ x, y: row.y + jitter, w: it.b.w, h: it.b.h, b: it.b });
        x += it.b.w + GAP;
      });
    }
  }
  return out;
}

export function StickerCloud({ children, action, minHeight }: { children: ReactNode; action: ReactNode; minHeight: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    const layout = () => {
      const W = field.clientWidth;
      const items = Array.from(field.querySelectorAll<HTMLElement>(".cloud-item"));
      const button = field.querySelector<HTMLElement>(".cloud-action");
      if (W < 640 || !button) {
        field.removeAttribute("data-scatter");
        field.style.height = "";
        items.forEach((el) => el.style.cssText = "");
        return;
      }
      field.setAttribute("data-scatter", "");
      items.forEach((el) => (el.style.cssText = ""));
      const rand = rng(17);
      const boxes: Box[] = items.map((el, k) => {
        const a = el.firstElementChild as HTMLElement;
        const r = (TILTS[k % TILTS.length] * Math.PI) / 180;
        const w = a.offsetWidth;
        const h = a.offsetHeight;
        return { el, w: Math.ceil(w * Math.abs(Math.cos(r)) + h * Math.abs(Math.sin(r))), h: Math.ceil(w * Math.abs(Math.sin(r)) + h * Math.abs(Math.cos(r))) };
      });
      const order = [...boxes].sort(() => rand() - 0.5);
      const bw = button.offsetWidth;
      const bh = button.offsetHeight;
      let H = minHeight;
      let placed: Placed[] | null = null;
      for (let tries = 0; tries < 30 && !placed; tries++) {
        const zone = { x: W / 2 - bw / 2, y: H / 2 - bh / 2, w: bw, h: bh };
        placed = layoutBoxes(order, W, H, zone, rng(17 + tries));
        if (!placed) H += 48;
      }
      if (!placed) return;
      field.style.height = `${H}px`;
      placed.forEach((p) => {
        const el = p.b!.el;
        const idx = items.indexOf(el);
        el.style.setProperty("--x", `${p.x + p.w / 2}px`);
        el.style.setProperty("--y", `${p.y + p.h / 2}px`);
        el.style.setProperty("--r", `${TILTS[idx % TILTS.length]}deg`);
      });
    };
    layout();
    const ro = new ResizeObserver(() => layout());
    ro.observe(field);
    return () => ro.disconnect();
  }, [minHeight]);

  return (
    <div ref={ref} data-cloud className="cloud-field card-outline dots-field relative overflow-hidden" style={{ minHeight }}>
      <ul aria-label="All projects" className="cloud-list">
        {children}
      </ul>
      {action}
    </div>
  );
}
