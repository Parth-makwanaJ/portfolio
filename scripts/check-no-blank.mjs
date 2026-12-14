// No blank screens: steps through the home page's whole scroll at 1440x900 and 390x844 (touch)
// and fails if any position shows nothing meaningful in the viewport. Meaningful: visible text,
// or an image, SVG, video or canvas of at least 40x40 px, with an effective opacity (through all
// ancestors) above 0.1 and at least 16 px of it inside the viewport. The hero's 3D canvas counts
// only while its bust or glasses are drawn (window.__portrait). The page transition's blue brush
// stroke (components/transition/) counts while it is on screen: a blue cover frame is content.
// Not counted: the fixed header, and anything aria-hidden except pictures.
// Also samples every 50 ms through a full load of home (under its cover), a navigation from home to
// /work, and reloads of /work and /about (every full load is covered), so no frame between the
// cover and the page is empty.
// Usage: node scripts/check-no-blank.mjs [baseUrl]
import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
let failed = 0;
// what is on screen that counts, or null: run in the page
const SEEN = () => {
  const vh = innerHeight;
  const vw = innerWidth;
  const opacity = (el) => {
    let o = 1;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return 0;
      o *= parseFloat(cs.opacity);
      if (o <= 0.1) return 0;
    }
    return o;
  };
  const inView = (r) => Math.min(r.bottom, vh) - Math.max(r.top, 0) >= 16 && r.right > 0 && r.left < vw && r.width > 0;
  const skip = (el) => !!el.closest("header, .pt, .pt-first");
  // the brush stroke of the page transition, while it is drawn
  for (const cover of document.querySelectorAll(".pt[data-on], .pt-first")) {
    const cs = getComputedStyle(cover);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const path = [...cover.querySelectorAll("path")].find((p) => getComputedStyle(p.closest("svg")).display !== "none");
    const off = path ? Math.abs(parseFloat(getComputedStyle(path).strokeDashoffset)) : 1;
    if (off < 0.999) return "the blue transition cover";
  }
  // pictures first (cheap): the hero canvas by what it draws, the rest by their box
  const p = window.__portrait;
  if (p && ((p.bust?.() ?? 0) > 0.1 || p.glasses?.().visible)) {
    const c = document.querySelector(".portrait canvas, body > canvas");
    if (c && inView(c.getBoundingClientRect())) return "the hero bust or glasses";
  }
  for (const el of document.querySelectorAll("img, svg, video, canvas")) {
    if (skip(el) || el.closest(".portrait") || (el.tagName === "CANVAS" && el.parentElement === document.body)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40 || !inView(r)) continue;
    if (opacity(el) > 0.1) return `<${el.tagName.toLowerCase()}> ${el.getAttribute("alt") ?? el.getAttribute("class") ?? ""}`.slice(0, 60);
  }
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement;
    if (!el || skip(el) || el.closest("[aria-hidden='true'], script, style, noscript, .sr-only")) continue;
    range.selectNodeContents(t);
    const r = range.getBoundingClientRect();
    if (!inView(r)) continue;
    if (opacity(el) > 0.1) return `text "${t.textContent.trim().slice(0, 40)}"`;
  }
  return null;
};
for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  // the first load and one navigation, sampled every 50 ms
  const sample = async (label, ms) => {
    const empty = [];
    for (let t = 0; t < ms; t += 50) {
      const seen = await page.evaluate(SEEN).catch(() => "navigating");
      if (!seen) empty.push(t);
      await page.waitForTimeout(50);
    }
    if (empty.length) {
      failed++;
      console.error(`FAIL ${width}px ${label}: blank at ${empty.length} samples (${empty.slice(0, 5).join(", ")} ms ...)`);
    } else console.log(`${width}px ${label}: no blank frame`);
  };
  await page.goto(base + "/", { waitUntil: "commit" });
  await sample("first load", 1500);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  await page.locator("header a[href='/work']").first().click({ force: true }).catch(async () => {
    // phones: the header links are in the menu
    await page.getByRole("button", { name: /menu/i }).click();
    await page.getByRole("dialog").getByRole("link", { name: /^work$/i }).click();
  });
  await sample("navigation to /work", 2000);
  for (const path of ["/work", "/about"]) {
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.reload({ waitUntil: "commit" });
    await sample(`reload of ${path}`, 1500);
  }
  await page.goto(base + "/", { waitUntil: "networkidle" });
  if (mobile) await page.touchscreen.tap(width / 2, 120);
  else await page.mouse.move(width / 2, height * 0.6);
  await page.waitForFunction(() => !!window.__motionReady, null, { timeout: 20000 }).catch(() => {});
  await page.waitForSelector(".portrait[data-live]", { timeout: 20000 }).catch(() => console.warn(`${width}px: the 3D scene did not start`));
  await page.waitForTimeout(2000);
  const total = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const step = Math.round(height / 8);
  const blanks = [];
  let n = 0;
  for (let y = 0; y <= total + step; y += step) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.min(y, total));
    await page.waitForTimeout(160);
    n++;
    const seen = await page.evaluate(SEEN);
    if (!seen) blanks.push(Math.min(y, total));
  }
  if (blanks.length) {
    failed++;
    console.error(`FAIL ${width}px: nothing meaningful on screen at scroll ${blanks.join(", ")} (of ${n} positions)`);
  } else console.log(`${width}px: ${n} scroll positions, something meaningful on screen at each, ok`);
  await ctx.close();
}
await browser.close();
if (failed) process.exit(1);
console.log("OK: no blank screen at 1440 or 390");
