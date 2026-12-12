// Checks the hero glasses' scroll path at 1440x900 and 390x844, stepping through the scroll from
// the top of the page to past where "Many stacks, one job" pins:
//   1. one pair: at every step at most one pair of glasses is visible, counting the live 3D
//      glasses (window.__portrait), the hero's picture of them (the flying copy) and the landing
//      slot's picture, each with opacity above 0.05 and on screen. The header mark and the footer
//      glasses are the site's logo, not the pair, and are not counted.
//   2. no cover: neither a visible pair nor the visible bust (dots above 0.05) may intersect any
//      text element (headings, paragraphs, list items, links, buttons, pills, the navigation),
//      except the glasses' own landing slot and the bust's own stickers and note.
// Exits 1 on the first failure. Usage: node scripts/check-glasses-path.mjs [baseUrl]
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
  // the motion runtime and the scene
  await page.waitForFunction(() => !!document.querySelector("[data-hero-glasses]") && !!window.__motionReady, null, { timeout: 20000 }).catch(() => {});
  await page.waitForSelector(".portrait[data-live]", { timeout: 20000 }).catch(() => console.warn(`${width}px: the 3D scene did not start; checking the picture path`));
  await page.waitForTimeout(2500);
  const end = await page.evaluate(() => {
    const r = document.querySelector("[data-stacks]").getBoundingClientRect();
    return Math.round(r.top + window.scrollY - window.innerHeight * 0.12) + Math.round(window.innerHeight * 0.4);
  });
  let checked = 0;
  let maxPairs = 0;
  for (let y = 0; y <= end; y += STEP) {
    await page.evaluate((y) => window.scrollTo(0, y), y);
    await page.waitForTimeout(isMobile ? 50 : 70);
    const res = await page.evaluate(() => {
      // visible on screen: not hidden, and the opacity through all its ancestors above 0.05
      const vis = (el) => {
        let o = 1;
        for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
          const cs = getComputedStyle(n);
          if (cs.visibility === "hidden" || cs.display === "none") return false;
          o *= parseFloat(cs.opacity);
          if (o <= 0.05) return false;
        }
        return true;
      };
      const rect = (el) => el.getBoundingClientRect();
      const inter = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom && a.right - a.left > 0 && b.width > 0;
      const onScreen = (r) => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
      const pairs = [];
      const live = window.__portrait?.glasses?.();
      if (live && live.visible && live.opacity > 0.05 && onScreen(live.rect)) pairs.push(["3D glasses", live.rect]);
      for (const [name, el] of [["hero picture", document.querySelector("[data-hero-glasses]")], ["slot picture", document.querySelector("[data-glasses-land] img")]]) {
        if (!el) continue;
        // the slot's own opacity hides its picture
        const slot = el.closest("[data-glasses-land]");
        const shown = vis(el) && (!slot || parseFloat(getComputedStyle(slot).opacity) > 0.05);
        if (shown && onScreen(rect(el))) pairs.push([name, rect(el)]);
      }
      const subjects = [...pairs];
      const v = document.querySelector("[data-portrait-view]");
      const bustAlpha = window.__portrait?.bust ? window.__portrait.bust() : 1;
      if (v && vis(v) && bustAlpha > 0.05 && onScreen(rect(v))) subjects.push(["bust", rect(v)]);
      const out = [];
      if (pairs.length > 1) out.push(`${pairs.length} pairs visible: ${pairs.map((p) => p[0]).join(", ")}`);
      if (subjects.length) {
        const texts = Array.from(document.querySelectorAll("h1, h2, h3, h4, p, li, a, button, nav, .sticker, .pill-word, label, summary"))
          .filter((el) => !el.closest("[data-glasses-land], [data-portrait-wrap], [aria-hidden='true']") && el.getClientRects().length && vis(el) && onScreen(rect(el)))
          .filter((el) => el.textContent.trim().length > 0);
        for (const [name, r] of subjects) for (const el of texts) if (inter(r, rect(el))) out.push(`${name} over <${el.tagName.toLowerCase()}> "${el.textContent.trim().slice(0, 40)}"`);
      }
      return { out, pairs: pairs.length };
    });
    checked++;
    maxPairs = Math.max(maxPairs, res.pairs);
    if (res.out.length) {
      console.error(`FAIL ${width}px at scroll ${y}: ${[...new Set(res.out)].join("; ")}`);
      failures++;
      break;
    }
  }
  console.log(`${width}px: ${checked} scroll positions checked, at most ${maxPairs} pair visible${failures ? "" : ", ok"}`);
  await ctx.close();
}
await browser.close();
if (failures) {
  console.error(`FAIL: two pairs of glasses, or glasses or the bust over text, at ${failures} width(s)`);
  process.exit(1);
}
console.log("OK: one pair of glasses at a time, never over text, at 1440 and 390");
