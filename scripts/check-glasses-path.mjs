// Checks the hero glasses' scroll path: stepping through the scroll from the top of the page to
// where "Many stacks, one job" pins, at 1440x900 and 390x844, neither the flying glasses nor the
// visible bust (opacity above 0.05) may intersect any text element (headings, paragraphs, list
// items, links, buttons, pills, the navigation), except the glasses' own landing slot and the
// bust's own stickers and note (they sit on the bust by design). Exits 1 on the first failure.
// Usage: node scripts/check-glasses-path.mjs [baseUrl]   (default http://localhost:3123)
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:3123";
const STEP = 24;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
let failures = 0;
for (const [width, height, isMobile] of [[1440, 900, false], [390, 844, true]]) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile, hasTouch: isMobile });
  const page = await ctx.newPage();
  await page.goto(base + "/", { waitUntil: "networkidle" });
  if (isMobile) await page.touchscreen.tap(width / 2, 100);
  else await page.mouse.move(width / 2, height * 0.6);
  // the motion runtime and (where it can) the scene
  await page.waitForFunction(() => !!document.querySelector("[data-hero-glasses]") && !!window.__motionReady, null, { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const end = await page.evaluate(() => {
    const r = document.querySelector("[data-stacks]").getBoundingClientRect();
    return Math.round(r.top + window.scrollY - window.innerHeight * 0.12) + 200;
  });
  let checked = 0;
  for (let y = 0; y <= end; y += STEP) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(isMobile ? 40 : 60);
    const hits = await page.evaluate(() => {
      const vis = (el) => {
        const cs = getComputedStyle(el);
        return cs.visibility !== "hidden" && cs.display !== "none" && parseFloat(cs.opacity) > 0.05;
      };
      const rect = (el) => el.getBoundingClientRect();
      const inter = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom && a.width > 0 && b.width > 0;
      const onScreen = (r) => r.bottom > 0 && r.top < innerHeight;
      const subjects = [];
      const g = document.querySelector("[data-hero-glasses]");
      if (g && vis(g) && onScreen(rect(g))) subjects.push(["glasses", rect(g)]);
      const v = document.querySelector("[data-portrait-view]");
      if (v && vis(v) && onScreen(rect(v))) subjects.push(["bust", rect(v)]);
      if (!subjects.length) return [];
      const texts = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, li, a, button, nav, .sticker, .pill-word, label, summary"))
        .filter((el) => !el.closest("[data-glasses-land], [data-portrait-wrap], [aria-hidden='true']") && el.getClientRects().length && vis(el) && onScreen(rect(el)))
        .filter((el) => el.textContent.trim().length > 0);
      const out = [];
      for (const [name, r] of subjects) for (const el of texts) if (inter(r, rect(el))) out.push(`${name} over <${el.tagName.toLowerCase()}> "${el.textContent.trim().slice(0, 40)}"`);
      return out;
    });
    checked++;
    if (hits.length) {
      console.error(`FAIL ${width}px at scroll ${y}: ${[...new Set(hits)].join("; ")}`);
      failures++;
      break;
    }
  }
  console.log(`${width}px: ${checked} scroll positions checked${failures ? "" : ", ok"}`);
  await ctx.close();
}
await browser.close();
if (failures) {
  console.error(`FAIL: the glasses or the bust cover text at ${failures} width(s)`);
  process.exit(1);
}
console.log("OK: the glasses and the bust never cover text at 1440 and 390");
