/**
 * The page transition's brush stroke (loaded on demand by PageTransition.tsx).
 *
 * A navigation: a very thick blue stroke with round caps draws itself across the screen in one of
 * four looping shapes (lib/transition/paths.ts, a different one from last time) until it covers
 * everything (450 ms); only then does the router change the page. Once the new route has rendered
 * (and the pictures on its first screen are ready, up to a moment), the stroke draws itself away
 * from its start, uncovering the new page (550 ms), and the new page's headline, stickers and
 * pictures pop in one after another (400 ms in all). A slow route holds the cover with the glasses
 * bobbing in the middle until it is ready. Back / forward: the same, faster.
 *
 * Focus moves to the new page's main heading; Next.js's route announcer reads the new title.
 * The stroke is an SVG path the size of the viewport, drawn with stroke-dashoffset (pathLength 1).
 */

import { GLASSES_MARK } from "@/components/transition/glasses-mark";
import { SHAPES, STROKE, shapePath } from "@/lib/transition/paths";
import { renderedRoute, routeOf, transition, whenRendered } from "@/lib/transition/state";

const EASE_IN = "cubic-bezier(0.6, 0, 0.35, 1)";
const EASE_OUT = "cubic-bezier(0.55, 0, 0.25, 1)";
const TIMES = { push: { cover: 450, reveal: 550 }, pop: { cover: 260, reveal: 340 } };
const HOLD_LOADER = 180; // ms covered without the new page before the glasses show
const GIVE_UP = 10000; // ms without the new page: load it the old way
const POP_TOTAL = 400; // the pop-in, from the first item starting to the last one done

let el: HTMLDivElement | null = null;
let path: SVGPathElement | null = null;
let svg: SVGSVGElement | null = null;
let last = -1;
let busy = false;
let pendingPop: { state: unknown } | null = null;
// where each page was scrolled to when it was left, for back / forward
const scrolls = new Map<string, number>();

function overlay() {
  if (el) return el;
  el = document.createElement("div");
  el.className = "pt";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg"><path pathLength="1" /></svg>' +
    `<span class="pt-loader"><svg viewBox="${GLASSES_MARK.viewBox}"><path d="${GLASSES_MARK.d}" stroke-width="${GLASSES_MARK.strokeWidth}" /></svg></span>`;
  document.body.append(el);
  svg = el.querySelector("svg");
  path = el.querySelector("path");
  return el;
}

/** A fresh stroke for this viewport, in a different shape from the last one. */
function prepare() {
  overlay();
  const w = window.innerWidth;
  const h = window.innerHeight;
  let k = Math.floor(Math.random() * SHAPES);
  if (k === last) k = (k + 1 + Math.floor(Math.random() * (SHAPES - 1))) % SHAPES;
  last = k;
  svg!.setAttribute("viewBox", `0 0 ${w} ${h}`);
  path!.setAttribute("d", shapePath(k, w, h));
  path!.setAttribute("stroke-width", String(Math.round(Math.min(w, h) * STROKE)));
}

const stroke = (from: number, to: number, duration: number, easing: string) =>
  path!.animate([{ strokeDashoffset: String(from) }, { strokeDashoffset: String(to) }], { duration, easing, fill: "forwards" }).finished;

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** The pictures on the new page's first screen, loaded and decoded, or the time is up. */
function firstScreenReady(limit: number) {
  const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("main img")).filter((img) => {
    const r = img.getBoundingClientRect();
    return r.width > 0 && r.top < window.innerHeight && r.bottom > 0;
  });
  const ready = Promise.all(
    imgs.map((img) =>
      img.complete ? img.decode().catch(() => {}) : new Promise<void>((r) => img.addEventListener("load", () => r(), { once: true })).then(() => img.decode().catch(() => {})),
    ),
  );
  return Promise.race([ready, wait(limit)]);
}

/** The new page's headline, stickers and pictures on screen: hidden now, popping in from `delay`. */
function popIn(delay: number) {
  const vh = window.innerHeight;
  const items = Array.from(document.querySelectorAll<HTMLElement>("main h1, main .sticker, main img, main video"))
    .filter((n) => {
      if (n.closest("[data-portrait-wrap], .pt")) return false; // the bust, its glasses and its stickers have their own entrance
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.top < vh && r.bottom > 0;
    })
    // the headline first, then down the page
    .sort((a, b) => (a.tagName === "H1" ? -1 : b.tagName === "H1" ? 1 : a.getBoundingClientRect().top - b.getBoundingClientRect().top))
    .slice(0, 12);
  if (!items.length) return;
  const dur = 260;
  const gap = items.length > 1 ? Math.min(45, (POP_TOTAL - dur) / (items.length - 1)) : 0;
  items.forEach((n, i) => {
    const head = n.tagName === "H1";
    // scale and translate are their own properties, so a sticker keeps its tilt (rotate)
    n.animate(
      head
        ? [{ opacity: 0, translate: "0 18px" }, { opacity: 1, translate: "0 0" }]
        : [{ opacity: 0, scale: "0.82" }, { opacity: 1, scale: "1.04", offset: 0.7 }, { opacity: 1, scale: "1" }],
      { duration: dur, delay: delay + i * gap, easing: head ? "cubic-bezier(0.2, 0.8, 0.2, 1)" : "cubic-bezier(0.3, 0.7, 0.4, 1)", fill: "backwards" },
    );
  });
}

function focusHeading() {
  const h1 = document.querySelector<HTMLElement>("main h1") ?? document.querySelector<HTMLElement>("main");
  if (!h1) return;
  if (!h1.hasAttribute("tabindex")) h1.setAttribute("tabindex", "-1");
  h1.focus({ preventScroll: true });
}

async function run(kind: "push" | "pop", target: string, change: () => void) {
  const t = TIMES[kind];
  busy = true;
  transition.active = true;
  scrolls.set(renderedRoute(), window.scrollY); // the page being left (on back / forward the address has already changed)
  prepare();
  // the page under the cover is about to go: anything drawing every frame (the hero's 3D scene)
  // can stop now and leave the frames to the stroke
  window.dispatchEvent(new Event("pt:cover"));
  // the load's own pop-in (globals.css) is over by now; the page this brings in pops in from here
  document.documentElement.classList.add("pt-popped");
  el!.dataset.on = "";
  await stroke(1.002, 0, t.cover, EASE_IN);

  // covered: change the page
  const rendered = whenRendered(target);
  change();
  const loader = setTimeout(() => el!.setAttribute("data-wait", ""), HOLD_LOADER);
  const ok = await Promise.race([rendered.then(() => true), wait(GIVE_UP).then(() => false)]);
  if (!ok) {
    window.location.assign(target);
    return;
  }
  if (kind === "pop") window.scrollTo(0, scrolls.get(routeOf(target)) ?? 0);
  await frame();
  await firstScreenReady(kind === "pop" ? 250 : 600);
  await frame();
  clearTimeout(loader);
  el!.removeAttribute("data-wait");
  focusHeading();

  // uncover
  popIn(t.reveal * 0.55);
  await stroke(0, -1.002, t.reveal, EASE_OUT);
  delete el!.dataset.on;
  transition.active = false;
  busy = false;
  if (pendingPop) {
    const p = pendingPop;
    pendingPop = null;
    if (routeOf(window.location.pathname) !== routeOf(target)) traverse(p.state);
  }
}

/** A link click: cover, then `push`, then reveal. */
export function navigate({ href, push }: { href: string; push: () => void }) {
  if (busy) return;
  const target = new URL(href, window.location.href).pathname;
  void run("push", target, push);
}

/** Back / forward: the browser is already on the new address; Next.js gets the event once covered. */
export function traverse(state: unknown) {
  if (busy) {
    pendingPop = { state }; // the newest step wins; handled once this transition is done
    return;
  }
  void run("pop", window.location.pathname, () => {
    const e = new PopStateEvent("popstate", { state });
    Object.assign(e, { __ptPass: true });
    window.dispatchEvent(e);
  });
}
