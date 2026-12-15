// Horizontal overflow check: loads every route of the built site at phone, tablet and landscape
// widths and fails if the document is wider than the viewport. For each failure it prints the
// elements whose right edge goes past the viewport, with how far.
// Usage: node scripts/check-overflow.mjs [baseUrl] [--font-scale 1.3]   (default http://localhost:3123)
// --font-scale simulates a phone's larger system text (Android "Font size"): every rem grows.
// Needs Playwright (npm i -D playwright). Uses the installed Chrome when there is one.
import { chromium } from "playwright";

const args = process.argv.slice(2);
const fsIdx = args.indexOf("--font-scale");
const fontScale = fsIdx >= 0 ? Number(args[fsIdx + 1]) : 1;
const base = (args.find((a) => a.startsWith("http")) ?? "http://localhost:3123").replace(/\/$/, "");
const VIEWPORTS = [320, 360, 375, 390, 412, 430, 768, 1024].map((w) => ({ width: w, height: 900, label: `${w}px` }));
VIEWPORTS.push({ width: 844, height: 390, label: "844x390 landscape" });

async function routes() {
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  const found = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  // /winsteel is not in the sitemap (it is reachable only by its URL), so it is named here
  const set = new Set(["/", "/services", "/work", "/about", "/contact", ...found, "/winsteel", "/this-page-does-not-exist"]);
  return [...set];
}

const MEASURE = `(() => {
  const doc = document.documentElement;
  const vw = doc.clientWidth;
  const over = [];
  const sel = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += '#' + el.id;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).slice(0, 3).join('.') : '';
    if (cls) s += '.' + cls;
    return s;
  };
  // Content inside a container that itself fits the viewport and scrolls sideways (a chart card,
  // a code block) or clips (a stage whose notes slide out of it) cannot widen the page.
  const scrolls = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX;
      if (o !== 'visible' && a.getBoundingClientRect().right + window.scrollX <= vw + 0.5) return true;
    }
    return false;
  };
  for (const el of document.querySelectorAll('body, body *')) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (scrolls(el)) continue;
    const right = r.right + window.scrollX;
    if (right > vw + 0.5) over.push({ sel: sel(el), over: Math.round((right - vw) * 10) / 10, w: Math.round(r.width) });
  }
  over.sort((a, b) => b.over - a.over);
  return { scrollWidth: doc.scrollWidth, clientWidth: vw, bodyScrollWidth: document.body.scrollWidth, over: over.slice(0, 12) };
})()`;

let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
} catch {
  browser = await chromium.launch();
}
const paths = await routes();
let failures = 0;
for (const vp of VIEWPORTS) {
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.width < 768, hasTouch: vp.width < 768, deviceScaleFactor: 1 });
  const page = await context.newPage();
  if (fontScale !== 1) await page.addInitScript((f) => document.addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = `${f * 100}%`)), fontScale);
  for (const path of paths) {
    await page.goto(base + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(400);
    // settle any first-interaction code (the portrait on phones starts on a touch or scroll)
    await page.evaluate(() => window.scrollTo(0, 200));
    await page.waitForTimeout(400);
    await page.evaluate(() => window.scrollTo(0, 0));
    const r = await page.evaluate(MEASURE);
    const wide = r.scrollWidth > r.clientWidth || r.bodyScrollWidth > r.clientWidth;
    if (wide || r.over.length) {
      failures++;
      console.log(`FAIL ${vp.label} ${path}: scrollWidth ${r.scrollWidth} > clientWidth ${r.clientWidth}`);
      for (const o of r.over) console.log(`     +${o.over}px  ${o.sel}  (w ${o.w})`);
    }
  }
  await context.close();
  console.log(`${vp.label}: ${paths.length} routes checked`);
}
await browser.close();
console.log(failures ? `\n${failures} failing page(s)` : `\nOK: no horizontal overflow on ${paths.length} routes at ${VIEWPORTS.length} viewports${fontScale !== 1 ? ` (font scale ${fontScale})` : ""}`);
process.exit(failures ? 1 : 0);
