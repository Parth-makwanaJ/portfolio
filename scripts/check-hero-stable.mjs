// Checks that the hero bust holds still, at 390x844 (touch) and 1440x900 (with a real scrollbar
// and the pointer off-centre, so the turn is on):
//   1. load: the portrait's box does not move between first paint and the scene being ready (late
//      fonts or images above it). Phones (at a phone's 3x pixel ratio): the still and the first
//      live frame match: the dots' rendered bounds within 1 px, and the same tone (a blurred diff
//      outside the glasses, which change from the picture to the 3D pair as they cross-fade).
//   2. scroll: in small steps from the top until the bust starts to fade (through the start of
//      the lift-off), the dots' box on screen (the scene's projection mapped onto the canvas's real
//      CSS box) and their rendered bounds (from screenshots) keep their x, width and height
//      within 1 px; only y moves.
//   3. back to the top: the same box and bounds as at load within 1 px, and with the turn and the
//      breathing held, a pixel diff of the bust area near zero.
//   4. phones: the toolbar showing and hiding (viewport height 844 -> 760 -> 844, same width), at
//      the top and mid lift-off: the bust's box does not change and the scene does not refit.
// Exits 1 on any failure. Usage: node scripts/check-hero-stable.mjs [baseUrl]
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3123";
const TOL = 1; // px
const MEAN = 2; // the bust area's mean absolute difference (0-255) for "the same picture"
const TONE = 6; // the still against the live frame, both blurred (the stipple is resampled)
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"], ignoreDefaultArgs: ["--hide-scrollbars"] });
// the bust alone: the stickers, the note and the code words animate on their own
const QUIET = ".portrait-sticker,.hero-note,.hero-words,.hero-words-phone,.hero-glasses-shadow,.cursor{visibility:hidden!important}";
let failures = 0;
const fail = (msg) => {
  console.error(`FAIL ${msg}`);
  failures++;
};
const r1 = (v) => Math.round(v * 10) / 10;

/** The bust area, in viewport px: the portrait's box, cut to the viewport. */
async function area(page) {
  return page.evaluate(() => {
    const r = document.querySelector(".portrait").getBoundingClientRect();
    const top = Math.max(0, Math.floor(r.top)), bottom = Math.min(innerHeight, Math.ceil(r.bottom));
    return { x: Math.floor(r.left), y: top, width: Math.ceil(r.width), height: Math.max(0, bottom - top), box: { x: r.left, y: r.top, w: r.width, h: r.height } };
  });
}
/** The dots' rendered bounds in a band of the box (56-80% of its height: under the glasses, which
 *  rise out of the frame) from a screenshot: ink is any pixel darker than 110. */
async function ink(page) {
  const a = await area(page);
  const y0 = Math.max(0, Math.round(a.box.y + a.box.h * 0.56));
  const y1 = Math.min(page.viewportSize().height, Math.round(a.box.y + a.box.h * 0.8));
  if (y1 - y0 < 20) return null;
  const clip = { x: Math.max(0, Math.floor(a.box.x) - 24), y: y0, width: Math.ceil(a.box.w) + 48, height: y1 - y0 };
  clip.width = Math.min(clip.width, page.viewportSize().width - clip.x);
  const { data, info } = await sharp(await page.screenshot({ clip })).raw().toBuffer({ resolveWithObject: true });
  const k = info.width / clip.width; // device px per css px
  // each row's first and last ink, then the median over the rows: a real shift moves every row,
  // while one dot landing a pixel lower on the shoulder's slanted edge moved a plain min/max by 2 px
  const lefts = [], rights = [];
  for (let y = 0; y < info.height; y++) {
    let x0 = -1, x1 = -1;
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * info.channels;
      if ((data[i] + data[i + 1] + data[i + 2]) / 3 < 110) {
        if (x0 < 0) x0 = x;
        x1 = x;
      }
    }
    if (x0 >= 0) {
      lefts.push(x0);
      rights.push(x1);
    }
  }
  if (!lefts.length) return null;
  const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  const x0 = med(lefts), x1 = med(rights);
  return { x: r1(clip.x + x0 / k), w: r1((x1 - x0 + 1) / k) };
}
/** Mean absolute difference (0-255) of two screenshots of the same clip; blur: both blurred first;
 *  skip: [from, to] rows (fractions of the height) left out. */
async function diff(a, b, { blur = 0, skip = null } = {}) {
  const prep = (x) => (blur ? sharp(x).removeAlpha().blur(blur) : sharp(x).removeAlpha()).raw().toBuffer({ resolveWithObject: true });
  const [A, B] = await Promise.all([a, b].map(prep));
  const row = A.info.width * A.info.channels;
  let sum = 0, n = 0;
  for (let i = 0; i < A.data.length; i++) {
    const y = Math.floor(i / row) / A.info.height;
    if (skip && y >= skip[0] && y <= skip[1]) continue;
    sum += Math.abs(A.data[i] - B.data[i]);
    n++;
  }
  return sum / n;
}
const shot = async (page, a) => page.screenshot({ clip: { x: a.x, y: a.y, width: a.width, height: a.height } });
const frames = (page, n = 2) => page.evaluate((n) => new Promise((r) => { const f = (k) => (k ? requestAnimationFrame(() => f(k - 1)) : r()); f(n); }), n);
const scene = (page) => page.evaluate(() => {
  const c = document.querySelector(".portrait canvas") ?? document.querySelector("body > canvas");
  const r = c?.getBoundingClientRect();
  return { bust: window.__portrait.bustRect(), fits: window.__portrait.fits(), fade: 1 - window.__portrait.bust(), canvas: r && { w: r.width, h: r.height, bw: c.width, bh: c.height, ratio: window.__portrait.renderer.getPixelRatio() } };
});
const same = (what, a, b, keys) => {
  const bad = keys.filter((k) => Math.abs(a[k] - b[k]) > TOL);
  if (bad.length) fail(`${what}: ${bad.map((k) => `${k} ${r1(a[k])} -> ${r1(b[k])}`).join(", ")}`);
};

for (const [width, height, isMobile] of [[390, 844, true], [1440, 900, false]]) {
  const tag = `${width}px`;
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile, deviceScaleFactor: isMobile ? 3 : 1 });
  const page = await ctx.newPage();
  // the portrait's box at first paint
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => requestAnimationFrame(() => {
      const r = document.querySelector(".portrait")?.getBoundingClientRect();
      window.__firstBox = r && { x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
    }));
  });
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.addStyleTag({ content: QUIET });
  let stillShot, stillInk, a0;
  if (isMobile) {
    // the still, before the first touch starts the scene
    await page.waitForTimeout(600);
    a0 = await area(page);
    stillShot = await shot(page, a0);
    stillInk = await ink(page);
    await page.touchscreen.tap(width / 2, 40);
  } else {
    await page.mouse.move(width * 0.82, height * 0.3);
  }
  await page.waitForSelector(".portrait[data-live]", { timeout: 20000 });
  await page.waitForFunction(() => !!window.__portrait?.bustRect && !document.querySelector("body > canvas"), null, { timeout: 20000 });
  await page.waitForTimeout(1500); // the still's fade, the turn settling
  const first = await page.evaluate(() => window.__firstBox);
  const now = await area(page);
  same(`${tag} load: the portrait's box moved after first paint`, { x: first.x, y: first.y, w: first.w, h: first.h }, { x: now.box.x, y: now.box.y + (await page.evaluate(() => scrollY)), w: now.box.w, h: now.box.h }, ["x", "y", "w", "h"]);
  const load = await scene(page);
  await page.evaluate(() => window.__portrait.hold(true, true)); // breathing held: the dots at rest
  await frames(page, 3);
  const loadInk = await ink(page);
  if (load.canvas && (Math.abs(load.canvas.w * load.canvas.ratio - load.canvas.bw) > 1.5 || Math.abs(load.canvas.h * load.canvas.ratio - load.canvas.bh) > 1.5))
    fail(`${tag} load: the canvas draws at ${load.canvas.bw}x${load.canvas.bh} but is shown at ${r1(load.canvas.w)}x${r1(load.canvas.h)} css px`);
  if (isMobile) {
    // the handoff: the still and the first live frame (the glasses' rows left out: see above)
    await page.evaluate(() => window.__portrait.hold(true));
    await frames(page);
    const liveShot = await shot(page, a0);
    const d = await diff(stillShot, liveShot, { blur: 3, skip: [0.36, 0.56] });
    console.log(`${tag} handoff: still ink x ${stillInk?.x} w ${stillInk?.w}, live ink x ${loadInk?.x} w ${loadInk?.w}, tone diff ${d.toFixed(2)}`);
    if (!stillInk || !loadInk) fail(`${tag} handoff: no ink measured`);
    else same(`${tag} handoff: still -> live`, stillInk, loadInk, ["x", "w"]);
    if (d > TONE) fail(`${tag} handoff: the bust's tone differs by ${d.toFixed(2)} on average`);
    await page.evaluate(() => window.__portrait.hold(true, true));
  }
  // the rest frame for the back-to-top comparison (turn and breathing held)
  await page.evaluate(() => window.__portrait.hold(true));
  await frames(page);
  const aTop = await area(page);
  const topShot = await shot(page, aTop);
  await page.evaluate(() => window.__portrait.hold(true, true)); // breathing held, turn back on
  await page.waitForTimeout(1200);

  // scroll in small steps until the bust starts to fade
  let steps = 0;
  let maxDx = 0;
  for (let y = 8; y < 3000; y += 8) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await frames(page, 3);
    const s = await scene(page);
    if (s.fade > 0.02) break;
    steps++;
    const b = s.bust;
    maxDx = Math.max(maxDx, Math.abs(b.left - load.bust.left));
    const before = failures;
    same(`${tag} scroll ${y}: the bust's box`, { x: load.bust.left, w: load.bust.width, h: load.bust.height }, { x: b.left, w: b.width, h: b.height }, ["x", "w", "h"]);
    if (s.canvas && (Math.abs(s.canvas.w * s.canvas.ratio - s.canvas.bw) > 1.5 || Math.abs(s.canvas.h * s.canvas.ratio - s.canvas.bh) > 1.5))
      fail(`${tag} scroll ${y}: the canvas draws at ${s.canvas.bw}x${s.canvas.bh} but is shown at ${r1(s.canvas.w)}x${r1(s.canvas.h)} css px`);
    if (y % 48 === 0) {
      const i = await ink(page);
      if (i && loadInk) same(`${tag} scroll ${y}: the dots' rendered bounds`, loadInk, i, ["x", "w"]);
    }
    if (failures > before) break;
  }
  console.log(`${tag} scroll: ${steps} steps of 8 px before the fade, bust x moved at most ${r1(maxDx)} px`);
  if (steps < 5) fail(`${tag} scroll: only ${steps} steps before the bust faded`);

  // back to the top
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__portrait.hold(true, true));
  await frames(page, 3);
  const back = await scene(page);
  same(`${tag} back at the top: the bust's box`, { x: load.bust.left, y: load.bust.top, w: load.bust.width, h: load.bust.height }, { x: back.bust.left, y: back.bust.top, w: back.bust.width, h: back.bust.height }, ["x", "y", "w", "h"]);
  const backInk = await ink(page);
  if (backInk && loadInk) same(`${tag} back at the top: the dots' rendered bounds`, loadInk, backInk, ["x", "w"]);
  await page.evaluate(() => window.__portrait.hold(true));
  await frames(page, 3);
  const dTop = await diff(topShot, await shot(page, aTop));
  console.log(`${tag} back at the top: mean diff ${dTop.toFixed(2)} of the bust area`);
  if (dTop > MEAN) fail(`${tag} back at the top: the bust area differs by ${dTop.toFixed(2)} on average`);
  await page.evaluate(() => window.__portrait.hold(false));

  if (isMobile) {
    // the toolbar: a height-only resize, at the top and in the lift-off
    for (const y of [0, 64]) {
      await page.evaluate((y) => window.scrollTo(0, y), y);
      await page.waitForTimeout(400);
      const s0 = await scene(page);
      for (const h of [760, 844]) {
        await page.setViewportSize({ width, height: h });
        await page.waitForTimeout(500);
        const s = await scene(page);
        same(`${tag} toolbar at scroll ${y}, height ${h}: the bust's box`, { x: s0.bust.left, y: s0.bust.top, w: s0.bust.width, h: s0.bust.height }, { x: s.bust.left, y: s.bust.top, w: s.bust.width, h: s.bust.height }, ["x", "y", "w", "h"]);
        if (s.fits !== s0.fits) fail(`${tag} toolbar at scroll ${y}, height ${h}: the scene refitted (${s.fits - s0.fits}x)`);
      }
    }
    console.log(`${tag} toolbar: 844 -> 760 -> 844 at the top and in the lift-off`);
  }
  await ctx.close();
}
await browser.close();
if (failures) {
  console.error(`check-hero-stable: ${failures} failure(s)`);
  process.exit(1);
}
console.log("check-hero-stable: OK");
