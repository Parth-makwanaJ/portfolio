// Full-screen pages check for /winsteel. At every size the page is designed for, it checks that:
// - each of the 11 pages fits its screen (or, where it cannot, scrolls its body inside itself and
//   moves on only from its end), with nothing wider than the screen and nothing under the page
//   numbers;
// - one wheel tick (deltaY 10) moves exactly one page; a 40-event trackpad burst (tiny steady
//   deltas, and a decaying inertia tail) moves exactly one page; two flicks in one stream move two;
// - one swipe moves one page (touch), and the keys work: arrows, Page Up/Down, Space and
//   Shift+Space, Home, End;
// - after every move the page rests exactly aligned: the current page at 0 and a screen tall, the
//   others off screen and hidden, the document not scrolled;
// - the page numbers go to the right page (round numbers on wider screens; the "03 / 11" list and
//   the previous/next buttons on phones), with aria-current on the current one;
// - the address follows (#page-N), back and forward move between pages, /winsteel#page-6 opens
//   page 6, and a resize keeps the page aligned;
// - nothing moves while a seek bar is dragged, and ctrl+wheel (pinch-zoom) is left alone;
// - on screens that hover, a hovered card, step or year lifts inside its page: it stays clear of
//   its neighbours and the page numbers and never makes the page scroll;
// - without JavaScript it is a plain scrolling page with all 11 sections.
// Usage: node scripts/check-winsteel-pages.mjs [baseUrl]   (default http://localhost:3123)
// Needs Playwright (npm i -D playwright). Uses the installed Chrome when there is one.
import { chromium } from "playwright";

const base = (
  process.argv.slice(2).find((a) => a.startsWith("http")) ??
  "http://localhost:3123"
).replace(/\/$/, "");
const URL_ = `${base}/winsteel`;
const SIZES = [
  [360, 640],
  [390, 844],
  [412, 915],
  [768, 1024],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
  [320, 480], // smaller than any target: exercises the inner-scroll fallback
];
const TOTAL = 11;
const failures = [];
const fail = (where, msg) => {
  failures.push(`${where}: ${msg}`);
  console.log(`  FAIL ${msg}`);
};

let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
} catch {
  browser = await chromium.launch();
}

// the page on screen (1-based), from the sections themselves
const current = (p) =>
  p.evaluate(
    () =>
      [...document.querySelectorAll("[data-page]")].findIndex(
        (s) => s.dataset.pos === "current",
      ) + 1,
  );

// wait for any move to end, then check that the page rests aligned
async function settle(p) {
  await p.waitForTimeout(60);
  await p.waitForFunction(() => !document.querySelector("[data-move]"), null, {
    timeout: 3000,
  });
  // and for the arriving page's cards and steps to finish rising in
  await p.waitForFunction(
    () =>
      document
        .getAnimations()
        .every((a) => a.playState !== "running" || a.effect?.getComputedTiming().iterations === Infinity),
    null,
    { timeout: 3000 },
  );
  await p.waitForTimeout(30);
  return p.evaluate(() => {
    const vh = innerHeight;
    const secs = [...document.querySelectorAll("[data-page]")];
    const bad = [];
    if (window.scrollY !== 0)
      bad.push(`document scrolled by ${window.scrollY}`);
    secs.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      const vis = getComputedStyle(s).visibility;
      if (s.dataset.pos === "current") {
        if (Math.abs(r.top) > 0.5 || Math.abs(r.height - vh) > 1)
          bad.push(
            `page ${i + 1} at ${r.top.toFixed(1)}, ${r.height.toFixed(1)} tall`,
          );
        if (vis !== "visible") bad.push(`page ${i + 1} current but hidden`);
      } else {
        if (r.bottom > 0.5 && r.top < vh - 0.5)
          bad.push(`page ${i + 1} partly on screen (${r.top.toFixed(1)})`);
        if (vis !== "hidden") bad.push(`page ${i + 1} off screen but visible`);
      }
    });
    return bad;
  });
}

async function expectPage(p, where, want, what) {
  const bad = await settle(p);
  const got = await current(p);
  if (got !== want) fail(where, `${what}: on page ${got}, expected ${want}`);
  if (bad.length) fail(where, `${what}: not aligned (${bad.join("; ")})`);
  const hash = await p.evaluate(() => location.hash);
  if (got === want && hash !== `#page-${want}` && !(want === 1 && hash === ""))
    fail(where, `${what}: address says "${hash}"`);
  return got;
}

// jump without animation side effects: through the address, as a deep link would
async function jump(p, n) {
  await p.evaluate((n) => {
    location.hash = `#page-${n}`;
  }, n);
  await settle(p);
}

const centre = (p) => {
  const v = p.viewportSize();
  return { x: Math.round(v.width / 2), y: Math.round(v.height * 0.45) };
};

async function wheel(p, dy, opts = {}) {
  const c = centre(p);
  await p.mouse.move(c.x, c.y);
  await p.mouse.wheel(0, dy);
  if (opts.wait !== false) await p.waitForTimeout(opts.wait ?? 0);
}

// a burst of wheel events about a frame apart, as a trackpad sends them
async function burst(p, deltas) {
  const c = centre(p);
  await p.mouse.move(c.x, c.y);
  for (const d of deltas) {
    await p.mouse.wheel(0, d);
    await p.waitForTimeout(16);
  }
  await p.waitForTimeout(260); // past the gap that ends a burst
}

async function swipe(p, cdp, dir) {
  const v = p.viewportSize();
  const x = Math.round(v.width * 0.3);
  const [y0, y1] =
    dir > 0
      ? [v.height * 0.62, v.height * 0.38]
      : [v.height * 0.38, v.height * 0.62];
  const steps = 6;
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y: Math.round(y0) }],
  });
  for (let i = 1; i <= steps; i++) {
    await p.waitForTimeout(16);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x, y }],
    });
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

for (const [w, h] of SIZES) {
  const where = `${w}x${h}`;
  console.log(where);
  const phone = w < 768;
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: phone,
    deviceScaleFactor: 1,
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  const cdp = await ctx.newCDPSession(p);
  await p.goto(URL_, { waitUntil: "networkidle" });
  await p.waitForFunction(
    () =>
      document.documentElement.classList.contains("ws-deck") &&
      document.querySelector(".ws-pager[data-ready]"),
  );

  // ---- 1. every page fits (or scrolls inside itself), nothing wide, nothing under the numbers
  const inner = [];
  for (let n = 1; n <= TOTAL; n++) {
    await jump(p, n);
    const r = await p.evaluate((n) => {
      const s = document.getElementById(`page-${n}`);
      const body = s.querySelector(".ws-body");
      const doc = document.documentElement;
      const pr = document.querySelector(".ws-pager").getBoundingClientRect();
      const view = body.getBoundingClientRect(); // content outside it is scrolled out of sight
      let hit = "";
      for (const el of s.querySelectorAll(
        "p, h1, h2, h3, li, img, button, a, video, input, .ws-player",
      )) {
        if (el.closest(".ws-foot")) continue;
        const r = el.getBoundingClientRect();
        if (
          !r.width ||
          !r.height ||
          getComputedStyle(el).visibility === "hidden"
        )
          continue;
        const top = Math.max(r.top, view.top);
        const bottom = Math.min(r.bottom, view.bottom);
        if (
          bottom > top &&
          r.right > pr.left &&
          r.left < pr.right &&
          bottom > pr.top &&
          top < pr.bottom
        ) {
          hit = `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}`;
          break;
        }
      }
      // the marker in the band must clear the numbers too
      const mark = s.querySelector(".ws-mark");
      if (mark && !hit) {
        const t = document.createRange();
        t.selectNodeContents(mark);
        for (const r of t.getClientRects())
          if (r.right > pr.left && r.bottom > pr.top && r.top < pr.bottom)
            hit = "the page marker";
      }
      return {
        over: body.scrollHeight - body.clientHeight,
        wide: Math.max(
          doc.scrollWidth - doc.clientWidth,
          body.scrollWidth - body.clientWidth,
        ),
        hit,
      };
    }, n);
    if (r.wide > 1)
      fail(where, `page ${n} is ${r.wide}px wider than the screen`);
    if (r.hit) fail(where, `page ${n}: the page numbers cover ${r.hit}`);
    if (r.over > 1) inner.push(n);
  }
  console.log(
    `  fit: ${inner.length ? `pages ${inner.join(", ")} scroll inside themselves` : "all 11 pages fit"}`,
  );

  // a page that scrolls inside itself: the wheel scrolls it to its end, and only then moves on
  for (const n of inner) {
    await jump(p, n);
    const s = `#page-${n} .ws-body`;
    await p.evaluate((s) => (document.querySelector(s).scrollTop = 0), s);
    let guard = 0;
    while (guard++ < 60) {
      await wheel(p, 120, { wait: 220 });
      if ((await current(p)) !== n) break;
    }
    const left = await p.evaluate((s) => {
      const e = document.querySelector(s);
      return e.scrollHeight - e.clientHeight - e.scrollTop;
    }, s);
    const got = await current(p);
    if (got !== Math.min(n + 1, TOTAL) && n < TOTAL)
      fail(where, `page ${n} (inner scroll): ended on page ${got}`);
    if (left > 2)
      fail(
        where,
        `page ${n} (inner scroll): moved on with ${left}px still to scroll`,
      );
  }

  // where the pages scroll inside themselves (only below the sizes designed for), a tick scrolls
  // the page, so the one-gesture-one-page checks run only where every page fits
  const fits = inner.length === 0;

  // ---- 2. wheel: one tick, a trackpad burst, an inertia tail, two flicks
  if (fits) {
    await jump(p, 3);
    await wheel(p, 10, { wait: 0 });
    await expectPage(p, where, 4, "one wheel tick down");
    await p.waitForTimeout(250);
    await wheel(p, -10, { wait: 0 });
    await expectPage(p, where, 3, "one wheel tick up");
    await p.waitForTimeout(250);
    await burst(p, Array(40).fill(2));
    await expectPage(p, where, 4, "40 tiny trackpad deltas");
    // an inertia flick: a rise, then a long decaying tail that outlasts the move
    const flick = [
      3,
      8,
      18,
      30,
      42,
      50,
      ...Array.from({ length: 34 }, (_, i) =>
        Math.max(1, Math.round(50 * 0.9 ** (i + 1))),
      ),
    ];
    await burst(p, flick);
    await expectPage(p, where, 5, "a trackpad flick with inertia (40 events)");
    await burst(
      p,
      flick.map((d) => -d),
    );
    await expectPage(p, where, 4, "a trackpad flick up");
    // two flicks in one unbroken stream: the second one's rise is a new gesture
    const tail = Array.from({ length: 56 }, (_, i) =>
      Math.max(1, Math.round(40 * 0.93 ** (i + 1))),
    );
    await burst(p, [5, 20, 40, ...tail, 4, 12, 30, 45, ...tail.slice(0, 10)]);
    await expectPage(p, where, 6, "two flicks in one stream");
    // a mouse wheel tick in lines (Firefox-style deltaMode 1 is the browser's business; Chrome sends 100px)
    await wheel(p, 100, { wait: 0 });
    await expectPage(p, where, 7, "a 100px wheel notch");
    await p.waitForTimeout(250);

    // the ends: no move past the first or last page
    await jump(p, TOTAL);
    await wheel(p, 10, { wait: 0 });
    await expectPage(p, where, TOTAL, "wheel down on the last page");
    await p.waitForTimeout(250);
    await jump(p, 1);
    await p.waitForTimeout(250);
    await wheel(p, -10, { wait: 0 });
    await expectPage(p, where, 1, "wheel up on the first page");
    await p.waitForTimeout(250);

    // pinch-zoom (ctrl+wheel) is not a page move
    await p.keyboard.down("Control");
    await wheel(p, 10, { wait: 300 });
    await p.keyboard.up("Control");
    await expectPage(p, where, 1, "ctrl+wheel (pinch)");
    await p.waitForTimeout(250);

    // ---- 3. swipes
    await jump(p, 2);
    await swipe(p, cdp, 1);
    await expectPage(p, where, 3, "one swipe up");
    await swipe(p, cdp, -1);
    await expectPage(p, where, 2, "one swipe down");

    // ---- 4. keys
    await p.evaluate(() => document.activeElement?.blur?.());
    const keys = [
      ["ArrowDown", 3],
      ["PageDown", 4],
      ["Space", 5],
      ["ArrowUp", 4],
      ["PageUp", 3],
      ["Shift+Space", 2],
      ["End", TOTAL],
      ["Home", 1],
    ];
    for (const [k, want] of keys) {
      await p.keyboard.press(k);
      await expectPage(p, where, want, `key ${k}`);
    }
  }

  // ---- 5. the page numbers
  if (phone) {
    await jump(p, 1);
    const toggle = p.locator(".ws-pager-toggle");
    if ((await toggle.textContent())?.replace(/\s/g, "") !== "01/11")
      fail(where, `the toggle reads "${await toggle.textContent()}"`);
    await p.locator(".ws-pager-step[aria-label='Next page']").click();
    await expectPage(p, where, 2, "the next-page button");
    await p.locator(".ws-pager-step[aria-label='Previous page']").click();
    await expectPage(p, where, 1, "the previous-page button");
    for (const n of [3, 9, 6]) {
      await toggle.click();
      if ((await toggle.getAttribute("aria-expanded")) !== "true")
        fail(where, "the toggle does not open the list");
      await p.locator(`.ws-pager-n[aria-label^="Go to page ${n}:"]`).click();
      await expectPage(p, where, n, `the list's page ${n}`);
      if ((await toggle.getAttribute("aria-expanded")) !== "false")
        fail(where, "the list stays open after a choice");
    }
    // Escape closes it
    await toggle.click();
    await p.keyboard.press("Escape");
    if ((await toggle.getAttribute("aria-expanded")) !== "false")
      fail(where, "Escape does not close the list");
  } else {
    for (const n of [3, 11, 6, 1]) {
      await p.locator(`.ws-pager-n[aria-label^="Go to page ${n}:"]`).click();
      await expectPage(p, where, n, `page number ${n}`);
    }
  }
  const aria = await p.evaluate(() => {
    const cur = [
      ...document.querySelectorAll(".ws-pager-n[aria-current='page']"),
    ];
    const labels = [...document.querySelectorAll(".ws-pager-n")].map((b) =>
      b.getAttribute("aria-label"),
    );
    return { cur: cur.map((b) => b.getAttribute("aria-label")), labels };
  });
  if (aria.cur.length !== 1)
    fail(where, `${aria.cur.length} page numbers carry aria-current`);
  if (
    aria.labels.length !== TOTAL ||
    !aria.labels[2]?.startsWith("Go to page 3: ")
  )
    fail(where, `page-number labels: ${aria.labels.join(" | ")}`);

  // ---- 6. the address: back, forward, a deep link
  await jump(p, 1);
  await p
    .locator(
      phone
        ? ".ws-pager-step[aria-label='Next page']"
        : `.ws-pager-n[aria-label^="Go to page 4:"]`,
    )
    .click();
  const afterClick = await expectPage(
    p,
    where,
    phone ? 2 : 4,
    "a page-number click",
  );
  await p
    .locator(
      phone
        ? ".ws-pager-step[aria-label='Next page']"
        : `.ws-pager-n[aria-label^="Go to page 5:"]`,
    )
    .click();
  await expectPage(p, where, phone ? 3 : 5, "a second page-number click");
  await p.goBack();
  await expectPage(p, where, afterClick, "back");
  await p.goForward();
  await expectPage(p, where, afterClick + 1, "forward");
  await p.goto(`${URL_}#page-6`, { waitUntil: "networkidle" });
  await p.waitForFunction(() =>
    document.documentElement.classList.contains("ws-deck"),
  );
  await expectPage(p, where, 6, "the deep link #page-6");

  // ---- 7. a resize (rotation, address bar) keeps the page whole
  await p.setViewportSize({ width: w, height: h - 56 });
  await expectPage(p, where, 6, "a shorter screen (address bar shown)");
  await p.setViewportSize({ width: h, height: w });
  await expectPage(p, where, 6, "rotated");
  await p.setViewportSize({ width: w, height: h });
  await expectPage(p, where, 6, "rotated back");

  // ---- 8. the videos page: the numbers clear the player's controls, and a seek drag holds the page
  await jump(p, 10);
  const vid = await p.evaluate(() => {
    const pr = document.querySelector(".ws-pager").getBoundingClientRect();
    const hits = [];
    const view = document
      .querySelector("#page-10 .ws-body")
      .getBoundingClientRect();
    for (const el of document.querySelectorAll(
      "#page-10 .ws-player, #page-10 .ws-player-bar, #page-10 .ws-thumb",
    )) {
      const r = el.getBoundingClientRect();
      const top = Math.max(r.top, view.top);
      const bottom = Math.min(r.bottom, view.bottom);
      if (
        r.width &&
        bottom > top &&
        r.right > pr.left &&
        r.left < pr.right &&
        bottom > pr.top &&
        top < pr.bottom
      )
        hits.push(el.className);
    }
    return hits;
  });
  if (vid.length)
    fail(where, `on the videos page the page numbers cover ${vid.join(", ")}`);
  // start the player: it shows its controls, which the numbers must clear too
  if (fits) {
    await p.locator("#page-10 .ws-player-big").click();
    const seek = p.locator("#page-10 input[type='range']").first();
    await seek.waitFor({ state: "attached", timeout: 10000 });
    await p.mouse.move(Math.round(w / 2), Math.round(h / 2));
    const barHit = await p.evaluate(() => {
      const pr = document.querySelector(".ws-pager").getBoundingClientRect();
      const r = document
        .querySelector("#page-10 .ws-player-bar")
        .getBoundingClientRect();
      return (
        r.width > 0 &&
        r.right > pr.left &&
        r.left < pr.right &&
        r.bottom > pr.top &&
        r.top < pr.bottom
      );
    });
    if (barHit) fail(where, "the page numbers cover the player's controls");
    // a seek bar being dragged holds the page
    await seek.dispatchEvent("pointerdown", { bubbles: true, pointerId: 1 });
    await wheel(p, 10, { wait: 300 });
    await p.keyboard.press("PageDown");
    await expectPage(
      p,
      where,
      10,
      "wheel and keys while a seek bar is dragged",
    );
    await seek.dispatchEvent("pointerup", { bubbles: true, pointerId: 1 });
    // so does video fullscreen
    await p.locator("#page-10 .ws-player-btn[aria-label='Fullscreen']").click();
    await p
      .waitForFunction(() => !!document.fullscreenElement, null, {
        timeout: 3000,
      })
      .catch(() => {});
    if (await p.evaluate(() => !!document.fullscreenElement)) {
      await wheel(p, 10, { wait: 300 });
      await p.keyboard.press("PageDown");
      await expectPage(p, where, 10, "wheel and keys in video fullscreen");
      await p.evaluate(() => document.exitFullscreen());
      await p.waitForTimeout(300);
    } else fail(where, "the fullscreen button did not enter fullscreen");
    // leaving the page pauses the video
    await jump(p, 9);
    if (
      !(await p.evaluate(() => document.querySelector("#page-10 video").paused))
    )
      fail(where, "the video plays on after leaving its page");
  }

  // last, as it zooms the page: a two-finger pinch is left to the browser and is not a page move
  if (fits) {
    await jump(p, 2);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [
        { x: 100, y: 300, id: 1 },
        { x: 200, y: 400, id: 2 },
      ],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        { x: 80, y: 200, id: 1 },
        { x: 220, y: 500, id: 2 },
      ],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await expectPage(p, where, 2, "a two-finger pinch");
  }
  if (errs.length) fail(where, `console errors: ${errs.join(" | ")}`);
  await ctx.close();
}

// ---- hover: on screens with a mouse, every lifted card, step and year stays inside its page
for (const [w, h] of SIZES.filter(([w]) => w >= 768)) {
  const where = `${w}x${h} hover`;
  console.log(where);
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  await p.goto(URL_, { waitUntil: "networkidle" });
  await p.waitForFunction(() => document.documentElement.classList.contains("ws-deck"));
  if (!(await p.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches))) {
    fail(where, "the browser does not report a hovering pointer");
    await ctx.close();
    continue;
  }
  let hovered = 0;
  for (let n = 2; n <= 9; n++) {
    await jump(p, n);
    const items = await p.locator(`#page-${n} :is(.ws-card, .ws-step, .ws-tl-item)`).count();
    for (let k = 0; k < items; k++) {
      const item = p.locator(`#page-${n} :is(.ws-card, .ws-step, .ws-tl-item)`).nth(k);
      const before = await p.evaluate(
        ([n, k]) => {
          const all = [...document.querySelectorAll(`#page-${n} :is(.ws-card, .ws-step, .ws-tl-item)`)];
          return all.filter((_, j) => j !== k).map((e) => e.getBoundingClientRect().toJSON());
        },
        [n, k],
      );
      await item.hover();
      await p.waitForTimeout(320);
      const r = await p.evaluate(
        ([n, k, others]) => {
          const el = [...document.querySelectorAll(`#page-${n} :is(.ws-card, .ws-step, .ws-tl-item)`)][k];
          const body = document.querySelector(`#page-${n} .ws-body`);
          const a = el.getBoundingClientRect();
          const v = body.getBoundingClientRect();
          const pr = document.querySelector(".ws-pager").getBoundingClientRect();
          const hit = (b) => a.left < b.right - 0.5 && a.right > b.left + 0.5 && a.top < b.bottom - 0.5 && a.bottom > b.top + 0.5;
          return {
            name: el.querySelector("h3, .ws-step-title, .ws-tl-year")?.textContent,
            moved: getComputedStyle(el).transform !== "none",
            over: body.scrollHeight - body.clientHeight,
            outside: a.top < v.top - 0.5 || a.bottom > v.bottom + 0.5 || a.left < v.left - 0.5 || a.right > v.right + 0.5,
            overlaps: others.filter(hit).length,
            pager: hit(pr),
          };
        },
        [n, k, before],
      );
      hovered++;
      const what = `page ${n}, hovering "${r.name}"`;
      if (r.over > 1) fail(where, `${what}: the page now scrolls by ${r.over}px`);
      if (r.outside) fail(where, `${what}: it lifts out of its page`);
      if (r.overlaps) fail(where, `${what}: it overlaps ${r.overlaps} neighbour(s)`);
      if (r.pager) fail(where, `${what}: it runs under the page numbers`);
      if (/ws-card|ws-step/.test(await item.getAttribute("class")) && !r.moved) fail(where, `${what}: no lift`);
    }
  }
  // a page number shows its name
  await p.locator('.ws-pager-n[aria-label^="Go to page 3:"]').hover();
  await p.waitForTimeout(260);
  const tip = await p.evaluate(() => {
    const b = document.querySelector('.ws-pager-n[aria-label^="Go to page 3:"]');
    const cs = getComputedStyle(b, "::after");
    return { text: cs.content, opacity: cs.opacity };
  });
  if (tip.text !== '"03 · What we do"' || tip.opacity !== "1") fail(where, `page 3's tip: ${tip.text} at opacity ${tip.opacity}`);
  console.log(`  hovered ${hovered} cards, steps and years`);
  await ctx.close();
}

// ---- without JavaScript: one plain scrolling page
{
  const where = "no JavaScript (390x844)";
  console.log(where);
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    javaScriptEnabled: false,
  });
  const p = await ctx.newPage();
  await p.goto(URL_, { waitUntil: "load" });
  const r = await p.evaluate(() => {
    const doc = document.documentElement;
    const secs = [...document.querySelectorAll("[data-page]")];
    return {
      deck: doc.classList.contains("ws-deck"),
      n: secs.length,
      tall: doc.scrollHeight,
      wide: doc.scrollWidth - doc.clientWidth,
      hidden: secs.filter(
        (s) =>
          getComputedStyle(s).visibility === "hidden" ||
          s.getBoundingClientRect().height < 100,
      ).length,
      stacked: secs.every(
        (s, i) =>
          i === 0 ||
          s.getBoundingClientRect().top >=
            secs[i - 1].getBoundingClientRect().bottom - 1,
      ),
      pager: document.querySelector(".ws-pager")
        ? getComputedStyle(document.querySelector(".ws-pager")).display
        : "none",
      reveal: [...document.querySelectorAll("[data-reveal]")].filter(
        (e) => getComputedStyle(e).opacity !== "1",
      ).length,
    };
  });
  if (r.deck) fail(where, "the page mode is on");
  if (r.n !== TOTAL) fail(where, `${r.n} sections`);
  if (r.hidden) fail(where, `${r.hidden} sections hidden or empty`);
  if (!r.stacked)
    fail(where, "the sections overlap instead of following each other");
  if (r.tall < 844 * 6) fail(where, `the page is only ${r.tall}px tall`);
  if (r.wide > 1) fail(where, `${r.wide}px wider than the screen`);
  if (r.pager !== "none") fail(where, "the page numbers show");
  if (r.reveal) fail(where, `${r.reveal} parts stay invisible`);
  await ctx.close();
}

await browser.close();
if (failures.length) {
  console.log(`\n${failures.length} failure(s)`);
  process.exit(1);
}
console.log("\nwinsteel pages: all checks passed");
