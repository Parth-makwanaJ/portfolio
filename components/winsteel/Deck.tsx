"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Turns the WINSTEEL page's <section data-page> elements into full-screen pages that move one at
 * a time, and draws the page numbers at the bottom right.
 *
 * - One move per gesture: a wheel tick, a whole trackpad flick (its inertia included: a burst of
 *   wheel events ends after 180 ms without one, or when the deltas grow again once the move is
 *   over, which is a new flick), a swipe, or a key (arrows, Page Up/Down, Space/Shift+Space,
 *   Home/End). The move is a 700 ms slide; with reduced motion, an instant switch.
 * - A page always rests whole: each page is placed at -100%, 0 or +100% of the screen, so a
 *   resize, rotation or address-bar change cannot leave one half-way.
 * - A page whose content is taller than its screen (only on screens smaller than 360x640) scrolls
 *   its body inside itself first, above the band; the next gesture at its end moves on.
 * - Every move writes #page-N to the address (a history entry each), #page-6 opens on page 6, and
 *   back/forward go between pages.
 * - Left alone: pinch-zoom (ctrl+wheel, two fingers), dragging a seek bar, and video fullscreen.
 *
 * Until this runs (and without JavaScript), html has no ws-deck class and the sections are a
 * plain scrolling page; winsteel.css gives the page mode only under html.ws-deck.
 */
type Props = { pages: string[] };

const MOVE_MS = 700;
const BURST_GAP_MS = 180;
const pad = (n: number) => String(n).padStart(2, "0");

type FsDoc = Document & { webkitFullscreenElement?: Element };

export function Deck({ pages }: Props) {
  const total = pages.length;
  const [cur, setCur] = useState(0);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const curRef = useRef(0);
  const goRef = useRef<(to: number, opts?: { push?: boolean; animate?: boolean }) => void>(() => {});
  const listRef = useRef<HTMLOListElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    const sections = [...document.querySelectorAll<HTMLElement>("[data-page]")];
    if (!sections.length) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let moveTimer = 0;
    let movingUntil = 0;
    let risingUntil = 0; // the arriving page's cards and steps rise in until then (winsteel.css)
    let restOverflow = 0; // how far that page overflows its screen at rest, measured before they rise

    const fromHash = () => {
      const m = /^#page-(\d+)$/.exec(location.hash);
      const n = m ? Number(m[1]) - 1 : -1;
      return n >= 0 && n < sections.length ? n : -1;
    };

    // a page too tall for its screen scrolls its body (above the band) inside itself
    const scroller = (n = curRef.current) => sections[n].querySelector<HTMLElement>(".ws-body") ?? sections[n];

    const place = (to: number, from: number, animate: boolean) => {
      const sc = scroller(to);
      restOverflow = sc.scrollHeight - sc.clientHeight;
      sections.forEach((s, n) => {
        s.dataset.pos = n < to ? "before" : n > to ? "after" : "current";
        if (animate && (n === to || n === from)) s.setAttribute("data-move", "");
        else s.removeAttribute("data-move");
      });
      sections[to].setAttribute("data-seen", "");
      risingUntil = performance.now() + 1000;
      window.clearTimeout(moveTimer);
      if (animate) {
        movingUntil = performance.now() + MOVE_MS;
        moveTimer = window.setTimeout(() => sections.forEach((s) => s.removeAttribute("data-move")), MOVE_MS + 50);
      } else movingUntil = 0;
    };

    const go = (to: number, { push = true, animate = true } = {}) => {
      to = Math.max(0, Math.min(sections.length - 1, to));
      const from = curRef.current;
      if (to === from) return;
      curRef.current = to;
      // a page that scrolls inside itself opens at its top, or at its end when stepping back into it
      const sc = scroller(to);
      sc.scrollTop = to === from - 1 ? sc.scrollHeight : 0;
      place(to, from, animate && !reduce.matches);
      setCur(to);
      setOpen(false);
      setSaid(`Page ${to + 1} of ${sections.length}: ${pages[to]}`);
      if (push) history.pushState(null, "", `#page-${to + 1}`);
      window.dispatchEvent(new CustomEvent("ws:page", { detail: to }));
    };
    goRef.current = go;

    // start: the page in the address, else the one that was on screen (the browser may have
    // scrolled the plain page before this ran)
    let start = fromHash();
    if (start < 0) {
      const mid = window.scrollY + innerHeight / 2;
      start = 0;
      sections.forEach((s, n) => {
        if (s.offsetTop <= mid) start = n;
      });
    }
    history.scrollRestoration = "manual";
    root.classList.add("ws-deck");
    window.scrollTo(0, 0);
    curRef.current = start;
    place(start, start, false);
    const first = requestAnimationFrame(() => {
      setCur(start);
      setReady(true);
    });

    let dragging = false; // a seek bar is being dragged
    const blocked = () => {
      const d = document as FsDoc;
      return !!(d.fullscreenElement || d.webkitFullscreenElement) || dragging;
    };
    // whether the current page is taller than its screen. Cards still rising in can poke a few
    // pixels past its end, so while they do, the overflow measured at rest decides.
    const overflows = (s: HTMLElement) =>
      (performance.now() < risingUntil ? restOverflow : s.scrollHeight - s.clientHeight) >= 2;
    // whether the current page can still scroll inside itself in the direction of travel
    const canScroll = (dir: number) => {
      const s = scroller();
      if (!overflows(s)) return false;
      return dir > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 1 : s.scrollTop > 1;
    };

    // ---- wheel and trackpad: one move per burst
    let lastAt = 0;
    let lastAbs = 0;
    let burstDone = false; // this burst has moved (or belongs to the page's own scroll)
    let burstInner = false;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return; // pinch-zoom on a trackpad
      const now = performance.now();
      let dy = e.deltaY;
      if (e.deltaMode === 1) dy *= 16;
      else if (e.deltaMode === 2) dy *= innerHeight;
      if (Math.abs(dy) < Math.abs(e.deltaX)) return; // sideways
      if (blocked()) {
        e.preventDefault();
        return;
      }
      const abs = Math.abs(dy);
      const newBurst = now - lastAt > BURST_GAP_MS || (now > movingUntil && burstDone && !burstInner && abs > lastAbs * 1.6 + 6);
      lastAt = now;
      lastAbs = abs;
      if (newBurst) {
        burstDone = false;
        burstInner = false;
      }
      if (abs < 0.5) return;
      const dir = dy > 0 ? 1 : -1;
      if (burstInner || (!burstDone && canScroll(dir))) {
        burstInner = true; // the page scrolls itself: natively over its body, by hand elsewhere
        const sc = scroller();
        if (!sc.contains(e.target as Node)) {
          e.preventDefault();
          sc.scrollBy(0, dy);
        }
        return;
      }
      e.preventDefault();
      if (burstDone) return;
      burstDone = true;
      go(curRef.current + dir);
    };

    // ---- touch: one move per swipe
    let t0: { x: number; y: number; at: number; inner: boolean } | null = null;
    const onTouchStart = (e: TouchEvent) => {
      const target = e.target as Element;
      if (e.touches.length !== 1 || blocked() || target.closest(".ws-player-bar, .ws-pager")) {
        t0 = null;
        return;
      }
      const t = e.touches[0];
      const s = scroller();
      t0 = { x: t.clientX, y: t.clientY, at: performance.now(), inner: overflows(s) };
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) t0 = null; // a pinch
    };
    let innerTopAtStart = true;
    let innerBottomAtStart = true;
    const onTouchStartEdges = () => {
      const s = scroller();
      innerTopAtStart = s.scrollTop <= 1;
      innerBottomAtStart = s.scrollTop + s.clientHeight >= s.scrollHeight - 1;
    };
    const onTouchEnd = (e: TouchEvent) => {
      if (!t0 || blocked()) return;
      const t = e.changedTouches[0];
      const dx = t0.x - t.clientX;
      const dy = t0.y - t.clientY;
      const ms = performance.now() - t0.at;
      const inner = t0.inner;
      t0 = null;
      if (Math.abs(dy) < Math.abs(dx) * 1.2) return;
      if (!(Math.abs(dy) > 40 || (Math.abs(dy) > 18 && Math.abs(dy) / ms > 0.35))) return;
      const dir = dy > 0 ? 1 : -1;
      // a page that scrolls inside itself moves on only from its end
      if (inner && (dir > 0 ? !innerBottomAtStart : !innerTopAtStart)) return;
      go(curRef.current + dir);
    };

    // ---- keys
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || blocked()) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable='true']")) return;
      const inPlayer = !!el.closest(".ws-player");
      let dir = 0;
      let to = -1;
      switch (e.key) {
        case "ArrowDown":
        case "PageDown":
          dir = 1;
          break;
        case "ArrowUp":
        case "PageUp":
          dir = -1;
          break;
        case " ":
          if (inPlayer || el.closest("button, a, summary")) return;
          dir = e.shiftKey ? -1 : 1;
          break;
        case "Home":
          if (inPlayer) return;
          to = 0;
          break;
        case "End":
          if (inPlayer) return;
          to = sections.length - 1;
          break;
        default:
          return;
      }
      e.preventDefault();
      if (to >= 0) return go(to);
      if (canScroll(dir)) {
        const s = scroller();
        const step = e.key.startsWith("Arrow") ? 64 : s.clientHeight * 0.85;
        s.scrollBy({ top: dir * step, behavior: reduce.matches ? "auto" : "smooth" });
        return;
      }
      go(curRef.current + dir);
    };

    // ---- the address
    const onHistory = () => {
      const n = fromHash();
      go(n < 0 ? 0 : n, { push: false });
    };

    // ---- a seek bar being dragged
    const onDown = (e: PointerEvent) => {
      if ((e.target as Element).closest?.("input[type='range']")) dragging = true;
    };
    const onUp = () => {
      dragging = false;
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStartEdges, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onHistory);
    window.addEventListener("hashchange", onHistory);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStartEdges);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onHistory);
      window.removeEventListener("hashchange", onHistory);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onUp, true);
      window.clearTimeout(moveTimer);
      cancelAnimationFrame(first);
      root.classList.remove("ws-deck");
    };
  }, [pages]);

  const go = useCallback((n: number) => goRef.current(n), []);

  // the phone list: closes on Escape and on a press outside it
  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector<HTMLButtonElement>("[aria-current='page']")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const onPress = (e: PointerEvent) => {
      if (!(e.target as Element).closest(".ws-pager")) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPress);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPress);
    };
  }, [open]);

  return (
    <>
      <nav className="ws-pager" aria-label="Pages" data-ready={ready ? "" : undefined} data-open={open ? "" : undefined}>
        <button type="button" className="ws-pager-step" aria-label="Previous page" disabled={cur === 0} onClick={() => go(cur - 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 15l6-6 6 6" />
          </svg>
        </button>
        <button
          ref={toggleRef}
          type="button"
          className="ws-pager-toggle"
          aria-expanded={open}
          aria-controls="ws-pager-list"
          aria-label={`Page ${cur + 1} of ${total}: ${pages[cur]}. All pages`}
          onClick={() => setOpen((o) => !o)}
        >
          {pad(cur + 1)} / {pad(total)}
        </button>
        <button type="button" className="ws-pager-step" aria-label="Next page" disabled={cur === total - 1} onClick={() => go(cur + 1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        <ol className="ws-pager-list" id="ws-pager-list" ref={listRef}>
          {pages.map((name, n) => (
            <li key={name}>
              <button
                type="button"
                className="ws-pager-n"
                aria-label={`Go to page ${n + 1}: ${name}`}
                data-tip={`${pad(n + 1)} · ${name}`}
                aria-current={n === cur ? "page" : undefined}
                onClick={() => go(n)}
              >
                <span className="ws-pager-num" aria-hidden="true">
                  {pad(n + 1)}
                </span>
                <span className="ws-pager-name" aria-hidden="true">
                  {name}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <p className="ws-sr" aria-live="polite">
        {said}
      </p>
    </>
  );
}
