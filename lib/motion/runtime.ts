/**
 * The motion runtime: the site's one scroll system. Loaded after first paint by MotionRoot.
 *
 * - Lenis smooth scrolling on desktop (pointer: fine), driven by GSAP's ticker and synced to
 *   ScrollTrigger. Touch devices keep native scrolling. Lenis works on the real window scroll,
 *   so keyboard scrolling, anchor links, back/forward and the native scrollbar keep working.
 * - Section headings ([data-reveal]) rise line by line from a mask as they enter.
 * - Card rows ([data-rise]) come in one card after another as they enter.
 * - The process line draws itself with the scroll (across on wide screens, down on phones); each
 *   step's marker lights as the line reaches it.
 * - A custom cursor on desktop, reading "View" over projects ([data-cursor="view"]).
 *
 * Reduced motion: no Lenis, no cursor, no movement; headings fade in (150 ms) and the line is full.
 * Elements already on screen when this runs are never hidden, so nothing visible ever flickers.
 */

import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { setScroller } from "@/lib/motion/scroll";
import { setLift } from "@/lib/motion/portrait-bridge";

gsap.registerPlugin(ScrollTrigger, SplitText);
// Phones resize the viewport as the address bar hides and shows: do not re-measure (and jump) for that.
ScrollTrigger.config({ ignoreMobileResize: true });

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = () => window.matchMedia("(pointer: fine)").matches;

let lenis: Lenis | null = null;

export function start() {
  if (!reduced() && fine()) {
    lenis = new Lenis({ lerp: 0.11, anchors: true, autoRaf: false, stopInertiaOnNavigate: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add((time) => lenis?.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    setScroller(lenis);
    setTimeout(startCursor, 0); // its own task
  }
  void document.fonts?.ready.then(() => ScrollTrigger.refresh());
  // The page height changes as fonts and images arrive, or when the services switch between pinned
  // and stacked: measure the triggers again once it settles.
  let t = 0;
  new ResizeObserver(() => {
    window.clearTimeout(t);
    t = window.setTimeout(() => ScrollTrigger.refresh(), 200);
  }).observe(document.body);
}

/** Sets up the current page's scroll effects. Returns the cleanup for the next navigation. */
export function initPage() {
  // After a client-side navigation the router has already moved the window; Lenis follows it.
  requestAnimationFrame(() => lenis?.scrollTo(window.scrollY, { immediate: true, force: true }));

  const ctx = gsap.context(() => {
    reveals();
    rises();
    processLine();
    stacks();
    growth();
    heroLift();
  });
  // The page-enter transition moves content by 12px for 300 ms; measure again once it is done.
  const t = window.setTimeout(() => ScrollTrigger.refresh(), 360);
  Object.assign(window, { __motionReady: true });
  return () => {
    window.clearTimeout(t);
    ctx.revert();
  };
}

/* ------------------------------------------------------------------ heading reveals */

function reveals() {
  const vh = window.innerHeight;
  document.querySelectorAll<HTMLElement>("[data-reveal]").forEach((el) => {
    // Already on screen: leave it exactly as it is.
    if (el.getBoundingClientRect().top < vh * 0.9) return;
    // Hidden until it arrives; split into lines only then (splitting every heading up front is a
    // long task on slow phones). ScrollTrigger also catches a jump past the heading.
    gsap.set(el, { opacity: 0 });
    ScrollTrigger.create({ trigger: el, start: "top 88%", once: true, onEnter: () => reveal(el) });
  });
}

function reveal(el: HTMLElement) {
  if (reduced()) {
    gsap.to(el, { opacity: 1, duration: 0.15, ease: "none" });
    return;
  }
  const split = SplitText.create(el, { type: "lines", mask: "lines", linesClass: "rl" });
  gsap.set(el, { opacity: 1 });
  gsap.from(split.lines, {
    yPercent: 112,
    duration: 0.6,
    ease: "power3.out",
    stagger: 0.07,
    // Back to the original markup: no masks left to clip descenders, nothing to re-split on resize.
    onComplete: () => split.revert(),
  });
}

/* ------------------------------------------------------------------ process line */

function processLine() {
  const list = document.querySelector<HTMLElement>("[data-process]");
  const line = list?.querySelector<HTMLElement>("[data-process-line]");
  if (!list || !line || reduced()) return;

  const mm = gsap.matchMedia();
  mm.add({ wide: "(min-width: 48rem)", narrow: "(max-width: 47.99rem)" }, (ctx) => {
    const wide = ctx.conditions?.wide;
    gsap.fromTo(
      line,
      wide ? { scaleX: 0, scaleY: 1 } : { scaleY: 0, scaleX: 1 },
      {
        ...(wide ? { scaleX: 1 } : { scaleY: 1 }),
        ease: "none",
        scrollTrigger: { trigger: list, start: "top 72%", end: wide ? "top 35%" : "bottom 62%", scrub: true },
      },
    );
    const steps = list.querySelectorAll<HTMLElement>("[data-process-step]");
    steps.forEach((step, i) => {
      step.dataset.off = "";
      // Across: the markers light in turn as the line passes them (the whole row shares one trigger).
      // Down: each step lights as it reaches the line's progress.
      const t = wide ? list : step;
      const start = wide ? `top ${72 - (37 * (i + 0.5)) / steps.length}%` : "top 66%";
      ScrollTrigger.create({
        trigger: t,
        start,
        onEnter: () => delete step.dataset.off,
        onLeaveBack: () => (step.dataset.off = ""),
      });
    });
  });
}

/* ------------------------------------------------------------------ stacks (the process) */

/**
 * Wide screens only: pins "Many stacks, one job." and walks its five steps with the scroll. The
 * CSS draws every state from data-step on the container (and --p on the links between the step
 * pills); this only sets them. Phones, no JavaScript and reduced motion keep the stacked rendering.
 */
function stacks() {
  const root = document.querySelector<HTMLElement>("[data-stacks]");
  if (!root || reduced()) return;
  const steps = Array.from(root.querySelectorAll<HTMLElement>("[data-step-item]"));
  const links = Array.from(root.querySelectorAll<HTMLElement>(".stacks-link"));
  const n = steps.length;
  if (!n) return;

  const mm = gsap.matchMedia();
  mm.add("(min-width: 48rem)", () => {
    let current = -1;
    const setStep = (i: number) => {
      if (i === current) return;
      current = i;
      root.dataset.step = String(i);
      steps.forEach((s, k) => (k === i ? (s.dataset.on = "") : delete s.dataset.on));
    };
    setStep(0);
    const browser = root.querySelector<HTMLElement>('[data-panel="build"]');
    if (browser) browser.style.setProperty("--scan-h", `${browser.offsetHeight}px`);

    const st = ScrollTrigger.create({
      trigger: root,
      start: "top 12%",
      end: () => `+=${Math.round(window.innerHeight * 0.55 * n)}`,
      pin: true,
      pinSpacing: true,
      anticipatePin: 1,
      onUpdate: (self) => {
        const t = self.progress * n;
        setStep(Math.min(n - 1, Math.floor(t)));
        links.forEach((l, k) => l.style.setProperty("--p", String(Math.min(1, Math.max(0, t - k - 0.15)))));
      },
    });
    return () => {
      st.kill();
      delete root.dataset.step;
      steps.forEach((s) => delete s.dataset.on);
      links.forEach((l) => l.style.removeProperty("--p"));
    };
  });
}

/* ------------------------------------------------------------------ hero: the glasses lift off */

/**
 * Two scrubbed scenes, and nothing in them ever covers text (scripts/check-glasses-path.mjs).
 *
 * 1. The lift-off, inside the hero's own scroll: once the bust is fully in view the hero is
 *    pinned for 90% of a viewport. The live scene fades its glasses out in place while the
 *    picture of them fades in (portrait-bridge; a cross-fade, never a jump), the picture lifts
 *    off the face with a shadow growing under it, the bust blurs and fades away, the stickers
 *    go, then the glasses rise a little and fade out, never higher than the buttons above the bust. The pin ends with nothing
 *    left to see, before the next section's text can enter.
 * 2. The landing: when "Many stacks, one job" comes on screen the glasses fade in just above
 *    their slot, in the empty space between the sections, and settle into it as the section
 *    pins; then the slot's own picture shows and the flying one is hidden.
 *
 * The code words behind the hero drift with the scroll at their own rates.
 */
function heroLift() {
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  const wrap = hero?.querySelector<HTMLElement>("[data-portrait-wrap]");
  const view = wrap?.querySelector<HTMLElement>("[data-portrait-view]");
  const glasses = wrap?.querySelector<HTMLElement>("[data-hero-glasses]");
  const shadow = wrap?.querySelector<HTMLElement>("[data-hero-shadow]");
  const slot = document.querySelector<HTMLElement>("[data-glasses-land]");
  const stacks = document.querySelector<HTMLElement>("[data-stacks]");
  if (!hero || !wrap || !view || !glasses || !shadow || !slot || !stacks || reduced()) return;
  const stickers = wrap.querySelectorAll<HTMLElement>(".portrait-sticker, .hero-note");
  const words = Array.from(hero.querySelectorAll<HTMLElement>("[data-word]")).map((el) => ({ el, f: Number(el.dataset.drift) || 0 }));

  const clamp = (t: number) => Math.min(1, Math.max(0, t));
  const smooth = (t: number) => {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
  };

  // the picture's place at rest, relative to the hero (the hero is what gets pinned)
  const rest = { x: 0, y: 0, w: 1, copy: 0 };
  const restWidth = glasses.style.width; // its width in the box (a percentage), set by the markup
  const measure = () => {
    delete glasses.dataset.flying;
    gsap.set(glasses, { clearProps: "transform,visibility", width: restWidth });
    const r = glasses.getBoundingClientRect();
    const h = hero.getBoundingClientRect();
    rest.x = r.left - h.left;
    rest.y = r.top - h.top;
    rest.w = r.width;
    // the lowest text above the bust (the buttons): the glasses never rise over it
    rest.copy = Math.max(...Array.from(hero.querySelectorAll<HTMLElement>("h1, p, a")).filter((el) => !wrap.contains(el)).map((el) => el.getBoundingClientRect().bottom - h.top));
  };
  const isLive = () => !!wrap.querySelector(".portrait[data-live]");
  // The flying picture is position: fixed, but the pin gives the hero a transform (even an identity
  // one, and translate(0, pinDistance) once the pin is over), which makes the hero its containing
  // block. These convert viewport coordinates into the picture's frame of reference.
  const frame = () => {
    if (getComputedStyle(hero).transform === "none") return { left: 0, top: 0 };
    const r = hero.getBoundingClientRect();
    return { left: r.left, top: r.top };
  };

  gsap.set(slot, { opacity: 0 });
  let liftQ = 0;
  const lift = (q: number) => {
    liftQ = q;
    if (q <= 0) {
      setLift(0);
      delete glasses.dataset.flying;
      gsap.set(glasses, { clearProps: "transform,opacity,visibility", width: restWidth });
      gsap.set([view, shadow, ...stickers], { clearProps: "opacity,transform,filter" });
      return;
    }
    const vh = window.innerHeight;
    const h = hero.getBoundingClientRect();
    const faceY = h.top + rest.y; // where the glasses sit on the face (viewport)
    const k = Math.min(1, q / 0.08);
    setLift(k);
    const hold = smooth(q / 0.4);
    const rise = smooth((q - 0.5) / 0.3);
    const fadeOut = smooth((q - 0.5) / 0.22);
    const limit = h.top + rest.copy + 12; // no higher than this: the buttons sit just above
    const yHold = Math.max(limit, faceY - vh * 0.22);
    const y = Math.max(limit, yHold - rise * vh * 0.25);
    const opacity = (isLive() ? k : 1) * (1 - fadeOut);
    const fr = frame();
    glasses.dataset.flying = "";
    gsap.set(glasses, { width: rest.w, x: h.left + rest.x - fr.left, y: y - fr.top, scale: 1, opacity, visibility: opacity > 0.01 ? "visible" : "hidden" });
    const f = smooth((q - 0.05) / 0.3);
    const gone = smooth((q - 0.3) / 0.22);
    gsap.set(view, { opacity: (1 - 0.6 * f) * (1 - gone), filter: `blur(${(3 * f).toFixed(2)}px)` });
    gsap.set(stickers, { opacity: 1 - smooth((q - 0.02) / 0.2) });
    const sh = hold * (1 - smooth((q - 0.25) / 0.2));
    gsap.set(shadow, { opacity: sh, scale: 1 + 0.35 * hold });
  };

  let landed = false;
  const land = (t: number) => {
    if (t <= 0) {
      if (liftQ >= 0.999) gsap.set(glasses, { visibility: "hidden", opacity: 0 });
      if (landed) {
        landed = false;
        gsap.set(slot, { opacity: 0 });
      }
      return;
    }
    const s = slot.getBoundingClientRect();
    // the empty space above the heading: the previous section's bottom padding
    const prev = stacks.closest("section")?.previousElementSibling;
    const gap = Math.max(40, (prev ? parseFloat(getComputedStyle(prev).paddingBottom) : 100) - 12);
    const scale = s.width / rest.w;
    const picH = (rest.w * 171) / 480;
    const drop = smooth(t);
    const y = s.top - (gap - picH * scale) * (1 - drop);
    const now = t >= 0.999;
    const fr = frame();
    glasses.dataset.flying = "";
    gsap.set(glasses, { width: rest.w, x: s.left - fr.left, y: y - fr.top, scale, opacity: smooth(t / 0.3), visibility: now ? "hidden" : "visible" });
    if (now !== landed) {
      landed = now;
      gsap.set(slot, { opacity: now ? 1 : 0 });
    }
  };

  ScrollTrigger.create({
    trigger: hero,
    // from the moment the bust is fully in view (at the top of the page on a desktop)
    start: () => `top ${Math.round(hero.getBoundingClientRect().top - Math.max(0, wrap.getBoundingClientRect().bottom + 8 - window.innerHeight))}px`,
    end: () => `+=${Math.round(window.innerHeight * 0.9)}`,
    pin: true,
    pinSpacing: true,
    anticipatePin: 1,
    scrub: true,
    invalidateOnRefresh: true,
    // Refresh before everything below it: the pin pushes the rest of the page down by its own
    // distance, and ScrollTrigger measures later triggers in creation order unless told to sort.
    refreshPriority: 1,
    onRefresh: (self) => {
      measure();
      lift(self.progress);
    },
    onUpdate: (self) => lift(self.progress),
  });
  ScrollTrigger.create({
    trigger: stacks,
    start: "top bottom",
    end: "top 12%",
    scrub: true,
    invalidateOnRefresh: true,
    onRefresh: (self) => land(self.progress),
    onUpdate: (self) => land(self.progress),
  });
  ScrollTrigger.create({
    trigger: hero,
    start: 0,
    end: "max",
    onUpdate: (self) => words.forEach((w) => gsap.set(w.el, { y: -self.scroll() * w.f })),
  });
}

/* ------------------------------------------------------------------ growth (the journey chart) */

/** The two lines draw from left to right as the chart arrives; the pill pops once they have. */
function growth() {
  const root = document.querySelector<HTMLElement>("[data-growth]");
  if (!root || reduced()) return;
  const clip = root.querySelector<SVGRectElement>("[data-clip]");
  const pill = root.querySelector<HTMLElement>("[data-pop]");
  const leader = root.querySelector<SVGPathElement>("[data-leader]");
  const dots = root.querySelectorAll<SVGCircleElement>("[data-dot]");
  if (!clip) return;
  const full = Number(clip.getAttribute("width"));
  if (root.getBoundingClientRect().top < window.innerHeight * 0.85) return; // already on screen: leave it

  gsap.set(clip, { attr: { width: 0 } });
  gsap.set(dots, { scale: 0, transformOrigin: "50% 50%" });
  if (pill) gsap.set(pill, { opacity: 0, scale: 0.6 });
  if (leader) gsap.set(leader, { opacity: 0 });
  ScrollTrigger.create({
    trigger: root,
    start: "top 78%",
    once: true,
    onEnter: () => {
      const tl = gsap.timeline();
      tl.to(clip, { attr: { width: full }, duration: 1.6, ease: "power2.inOut" });
      tl.to(dots, { scale: 1, duration: 0.4, ease: "back.out(2)", stagger: 0.22 }, 0.25);
      if (leader) tl.to(leader, { opacity: 1, duration: 0.3 }, 1.3);
      if (pill) tl.to(pill, { opacity: 1, scale: 1, duration: 0.5, ease: "back.out(2.5)", clearProps: "scale" }, 1.4);
    },
  });
}

/* ------------------------------------------------------------------ card entrances */

function rises() {
  const vh = window.innerHeight;
  document.querySelectorAll<HTMLElement>("[data-rise]").forEach((list) => {
    const items = Array.from(list.children) as HTMLElement[];
    if (!items.length || list.getBoundingClientRect().top < vh * 0.85) return;
    if (reduced()) return;
    gsap.set(items, { opacity: 0, y: 28 });
    ScrollTrigger.create({
      trigger: list,
      start: "top 85%",
      once: true,
      onEnter: () => gsap.to(items, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.08, clearProps: "all" }),
    });
  });
}

/* ------------------------------------------------------------------ cursor */

function startCursor() {
  const ring = document.createElement("div");
  ring.className = "cursor cursor-ring";
  ring.setAttribute("aria-hidden", "true");
  ring.innerHTML = "<span>View</span>";
  const dot = document.createElement("div");
  dot.className = "cursor cursor-dot";
  dot.setAttribute("aria-hidden", "true");
  const els = [ring, dot];
  els.forEach((el) => {
    el.dataset.state = "hidden";
    document.body.append(el);
  });

  const ringX = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3.out" });
  const ringY = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3.out" });
  let state = "hidden";
  const setState = (s: string) => {
    if (s === state) return;
    state = s;
    els.forEach((el) => (el.dataset.state = s));
  };

  const stateFor = (target: EventTarget | null) => {
    const el = target instanceof Element ? target : null;
    if (!el) return "default";
    if (el.closest("input, textarea, select")) return "hidden";
    if (el.closest('[data-cursor="view"]')) return "view";
    if (el.closest("a, button, [role='button'], summary, label")) return "link";
    return "default";
  };

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return setState("hidden");
      document.documentElement.classList.add("has-cursor");
      gsap.set(dot, { x: e.clientX, y: e.clientY });
      if (state === "hidden") gsap.set(ring, { x: e.clientX, y: e.clientY });
      ringX(e.clientX);
      ringY(e.clientY);
      setState(stateFor(e.target));
    },
    { passive: true },
  );
  document.documentElement.addEventListener("pointerleave", () => setState("hidden"));
  // Moving into something under a still pointer (scrolling) updates the state too.
  window.addEventListener(
    "scroll",
    () => {
      if (state === "hidden") return;
      const x = gsap.getProperty(dot, "x") as number;
      const y = gsap.getProperty(dot, "y") as number;
      setState(stateFor(document.elementFromPoint(x, y)));
    },
    { passive: true },
  );
}
