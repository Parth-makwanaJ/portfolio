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
 * Wide screens: pins "Many stacks, one job." and walks its five steps with the scroll. The CSS
 * draws every state from data-step on the container (and --p on the links between the step pills);
 * this only sets them. Phones, no JavaScript and reduced motion keep the stacked rendering; on
 * phones the sticky step row follows the card in view (data-mstep).
 */
function stacks() {
  const root = document.querySelector<HTMLElement>("[data-stacks]");
  if (!root) return;
  const steps = Array.from(root.querySelectorAll<HTMLElement>("[data-step-item]"));
  const links = Array.from(root.querySelectorAll<HTMLElement>(".stacks-link"));
  const n = steps.length;
  if (!n) return;

  const mm = gsap.matchMedia();
  // Phones: no pin. The stages are stacked cards under a sticky row of the five steps; the step
  // whose card is in view is the active one (data-mstep), starting at Listen. A state, not
  // movement, so reduced motion gets it too.
  mm.add("(max-width: 47.99rem)", () => {
    const caps = Array.from(root.querySelectorAll<HTMLElement>("[data-caption]"));
    let current = -1;
    const setStep = (i: number) => {
      if (i === current) return;
      current = i;
      root.dataset.mstep = String(i);
      steps.forEach((s, k) => {
        if (k === i) s.dataset.mon = "";
        else delete s.dataset.mon;
        if (k < i) s.dataset.mdone = "";
        else delete s.dataset.mdone;
      });
    };
    setStep(0);
    // the header has slid away by here (heroLift); with reduced motion it stays, so the row sits under it
    if (!reduced()) root.style.setProperty("--stick-top", "0.75rem");
    const sts = caps.slice(1).map((c, k) =>
      ScrollTrigger.create({ trigger: c, start: "top 58%", onEnter: () => setStep(k + 1), onLeaveBack: () => setStep(k) }),
    );
    return () => {
      sts.forEach((st) => st.kill());
      delete root.dataset.mstep;
      root.style.removeProperty("--stick-top");
      steps.forEach((s) => {
        delete s.dataset.mon;
        delete s.dataset.mdone;
      });
    };
  });
  if (reduced()) return;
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
 * Two scrubbed scenes, one pair of glasses at every scroll position, and nothing in them ever
 * covers text (scripts/check-glasses-path.mjs).
 *
 * 1. The lift-off: from the moment the bust is fully in view, over 1.1 viewports of scroll (0.8 on
 *    phones). The real 3D glasses rise straight up off the eyes (portrait-bridge; the scene puts
 *    its canvas over the page meanwhile), the shadow on the face shrinks and fades, the headline,
 *    buttons and stickers go before the glasses reach them, the header slides away, the bust fades,
 *    and the glasses leave through the top of the viewport. Without the live scene (no WebGL yet)
 *    the picture of the glasses makes the same move. The hero is pinned only for the first part of
 *    it: the pin ends early enough that the next section's first line arrives while the bust is
 *    still fading, so the screen is never empty (scripts/check-no-blank.mjs).
 * 2. The landing: when "Many stacks, one job" pins, the picture of the glasses enters from the
 *    top of the viewport and descends into its slot by the heading; the handoff happens while
 *    nothing is on screen. Phones: the slot fades in as the heading arrives.
 */
function heroLift() {
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  const wrap = hero?.querySelector<HTMLElement>("[data-portrait-wrap]");
  const view = wrap?.querySelector<HTMLElement>("[data-portrait-view]");
  const glasses = wrap?.querySelector<HTMLElement>("[data-hero-glasses]");
  const shadow = wrap?.querySelector<HTMLElement>("[data-hero-shadow]");
  const slot = document.querySelector<HTMLElement>("[data-glasses-land]");
  const stacks = document.querySelector<HTMLElement>("[data-stacks]");
  const header = document.querySelector<HTMLElement>("body > header, header");
  if (!hero || !wrap || !view || !glasses || !shadow || !slot || !stacks || reduced()) return;
  const stickers = wrap.querySelectorAll<HTMLElement>(".portrait-sticker, .hero-note, .hero-words-phone");
  const copy = Array.from(hero.querySelectorAll<HTMLElement>(":scope > h1, :scope > p, :scope > div:not([data-portrait-wrap])"));
  const words = Array.from(hero.querySelectorAll<HTMLElement>("[data-word]")).map((el) => ({ el, f: Number(el.dataset.drift) || 0 }));

  const clamp = (t: number) => Math.min(1, Math.max(0, t));
  const smooth = (t: number) => {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
  };

  // the picture's place at rest, relative to the hero (the hero is what gets pinned)
  const rest = { x: 0, y: 0, w: 1 };
  const restWidth = glasses.style.width; // its width in the box (a percentage), set by the markup
  const measure = () => {
    delete glasses.dataset.flying;
    gsap.set(glasses, { clearProps: "transform,visibility", width: restWidth });
    const r = glasses.getBoundingClientRect();
    const h = hero.getBoundingClientRect();
    rest.x = r.left - h.left;
    rest.y = r.top - h.top;
    rest.w = r.width;
  };
  const picH = () => (rest.w * 171) / 480;
  const isLive = () => !!wrap.querySelector(".portrait[data-live]");
  // The flying picture is position: fixed, but the pin gives the hero a transform (even an identity
  // one, and translate(0, pinDistance) once the pin is over), which makes the hero its containing
  // block. These convert viewport coordinates into the picture's frame of reference.
  const frame = () => {
    if (getComputedStyle(hero).transform === "none") return { left: 0, top: 0 };
    const r = hero.getBoundingClientRect();
    return { left: r.left, top: r.top };
  };
  const hidePicture = () => {
    delete glasses.dataset.flying;
    gsap.set(glasses, { clearProps: "transform,opacity,visibility", width: restWidth });
  };

  gsap.set(slot, { opacity: 0 });
  let liftQ = 0;
  const lift = (q: number) => {
    liftQ = q;
    if (q <= 0) {
      setLift({ rise: 0, fade: 0 });
      hidePicture();
      gsap.set([view, shadow, ...stickers, ...copy], { clearProps: "opacity,transform,filter" });
      if (header) gsap.set(header, { clearProps: "transform" });
      return;
    }
    const rise = smooth(q / 0.85);
    const fade = smooth((q - 0.45) / 0.3);
    const gone = smooth((q - 0.02) / 0.12); // the headline, text and buttons, before the glasses get there
    const sh = 1 - smooth(q / 0.3);
    gsap.set(copy, { opacity: 1 - gone, y: -24 * gone });
    gsap.set(stickers, { opacity: 1 - smooth((q - 0.02) / 0.15) });
    gsap.set(shadow, { opacity: sh, scale: 0.55 + 0.45 * sh });
    if (header) gsap.set(header, { yPercent: -120 * smooth((q - 0.38) / 0.2) });
    if (isLive()) {
      // the real glasses make the move; the picture stays out of it
      setLift({ rise, fade });
      gsap.set(glasses, { opacity: 0, visibility: "hidden" });
      gsap.set(view, { clearProps: "opacity,filter" });
      return;
    }
    setLift({ rise: 0, fade: 0 });
    const h = hero.getBoundingClientRect();
    const fr = frame();
    const faceY = h.top + rest.y;
    const y = faceY - rise * (faceY + picH() + 48);
    glasses.dataset.flying = "";
    gsap.set(glasses, { width: rest.w, x: h.left + rest.x - fr.left, y: y - fr.top, scale: 1, opacity: 1, visibility: rise < 0.999 ? "visible" : "hidden" });
    gsap.set(view, { opacity: 1 - fade, filter: `blur(${(3 * fade).toFixed(2)}px)` });
  };

  let landed = false;
  /** t below 0: before the landing (nothing shown); 0 at the top edge; 1 in the slot */
  const land = (t: number) => {
    if (t < 0) {
      // not while the lift-off is using the picture
      if (liftQ <= 0 || liftQ >= 0.999 || isLive()) hidePicture();
      if (landed) {
        landed = false;
        gsap.set(slot, { opacity: 0 });
      }
      return;
    }
    const s = slot.getBoundingClientRect();
    const fr = frame();
    const scale = s.width / rest.w;
    const h = picH() * scale;
    const y = -h - 12 + (s.top + h + 12) * smooth(t);
    const now = t >= 0.999;
    glasses.dataset.flying = "";
    gsap.set(glasses, { width: rest.w, x: s.left - fr.left, y: y - fr.top, scale, opacity: 1, visibility: now ? "hidden" : "visible" });
    if (now !== landed) {
      landed = now;
      gsap.set(slot, { opacity: now ? 1 : 0 });
    }
  };

  // The geometry of the lift, read at every refresh. N: the hero's top in the viewport when the
  // lift starts (the moment the bust is fully in view; at the top of the page when it already is).
  // L: the scroll distance of the whole lift. P: how long the hero stays pinned: long enough for
  // the glasses to clear the headline, short enough that the next section's first line arrives
  // (its reveal fires at 88% of the viewport) at 55% of the lift, while the bust is still fading.
  const next = (hero.closest(".pin-spacer") ?? hero).nextElementSibling as HTMLElement | null;
  const nextLine = next?.querySelector<HTMLElement>("[data-reveal], p, h2:not(.sr-only), h3");
  const geom = () => {
    const vh = window.innerHeight;
    const narrow = window.matchMedia("(max-width: 47.99rem)").matches;
    const N = Math.round(hero.getBoundingClientRect().top - Math.max(0, wrap.getBoundingClientRect().bottom + 8 - vh));
    const L = Math.round(vh * (narrow ? 0.8 : 1.1));
    const offset = next && nextLine ? nextLine.getBoundingClientRect().top - next.getBoundingClientRect().top : vh;
    const P = Math.round(Math.min(L, Math.max(0, 0.55 * L - (N + hero.offsetHeight + offset - 0.88 * vh))));
    return { N, L, P };
  };
  let g = geom();
  const pin = ScrollTrigger.create({
    trigger: hero,
    start: () => {
      g = geom();
      return `top ${g.N}px`;
    },
    end: () => `+=${g.P}`,
    pin: true,
    pinSpacing: true,
    anticipatePin: 1,
    invalidateOnRefresh: true,
    // Refresh before everything below it: the pin pushes the rest of the page down by its own
    // distance, and ScrollTrigger measures later triggers in creation order unless told to sort.
    refreshPriority: 2,
  });
  ScrollTrigger.create({
    start: () => pin.start,
    end: () => pin.start + g.L,
    scrub: true,
    invalidateOnRefresh: true,
    refreshPriority: 1,
    onRefresh: (self) => {
      measure();
      lift(self.progress);
    },
    onUpdate: (self) => lift(self.progress),
  });
  const mm = gsap.matchMedia();
  mm.add("(min-width: 48rem)", () => {
    // the descent: over the first stretch of the Stacks pin (stacks() pins the section at 12%)
    const st = ScrollTrigger.create({
      trigger: stacks,
      start: "top 12%",
      end: () => `+=${Math.round(window.innerHeight * 0.3)}`,
      scrub: true,
      invalidateOnRefresh: true,
      onRefresh: (self) => land(self.isActive || self.progress > 0 ? self.progress : -1),
      onUpdate: (self) => land(self.progress),
      onLeaveBack: () => land(-1),
    });
    return () => st.kill();
  });
  mm.add("(max-width: 47.99rem)", () => {
    const st = ScrollTrigger.create({
      trigger: slot,
      start: "top 88%",
      end: "top 70%",
      scrub: true,
      onUpdate: (self) => gsap.set(slot, { opacity: self.progress }),
      onRefresh: (self) => gsap.set(slot, { opacity: self.progress }),
    });
    return () => st.kill();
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
