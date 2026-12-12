// No blank screens: steps through the home page's whole scroll at 1440x900 and 390x844 (touch)
// and fails if any position shows nothing meaningful in the viewport. Meaningful: visible text,
// or an image, SVG, video or canvas of at least 40x40 px, with an effective opacity (through all
// ancestors) above 0.1 and at least 16 px of it inside the viewport. The hero's 3D canvas counts
// only while its bust or glasses are drawn (window.__portrait). Not counted: the fixed header,
// the custom cursor, and anything aria-hidden except pictures.
// Usage: node scripts/check-no-blank.mjs [baseUrl]
import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
let failed = 0;
for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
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
    const seen = await page.evaluate(() => {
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
      const skip = (el) => !!el.closest("header, .cursor");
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
    });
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
