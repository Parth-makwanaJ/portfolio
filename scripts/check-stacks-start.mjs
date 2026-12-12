// "Many stacks, one job" on phones (390x844, touch): the step row is one line (no wrapping) and
// sticky, the active step is Listen when the section's top reaches the viewport and while its
// heading is in view (never "all done" on arrival), and it moves on as the cards scroll by,
// ending at Measure. Usage: node scripts/check-stacks-start.mjs [baseUrl]
import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const page = await ctx.newPage();
await page.goto(base + "/", { waitUntil: "networkidle" });
await page.touchscreen.tap(195, 120);
await page.waitForFunction(() => !!window.__motionReady, null, { timeout: 20000 });
const fail = [];
const top = await page.evaluate(() => document.querySelector("#process").getBoundingClientRect().top + scrollY);
// scroll down to it the way a visitor does, in steps
for (let y = 0; y < top - 844; y += 120) {
  await page.evaluate((y) => scrollTo(0, y), y);
  await page.waitForTimeout(30);
}
const state = () =>
  page.evaluate(() => {
    const root = document.querySelector("[data-stacks]");
    const steps = [...root.querySelectorAll("[data-step-item]")];
    const on = steps.filter((s) => s.hasAttribute("data-mon"));
    const pills = steps.map((s) => s.querySelector(".stacks-pill").getBoundingClientRect());
    const row = root.querySelector(".stacks-steps").getBoundingClientRect();
    return {
      mstep: root.dataset.mstep,
      active: on.map((s) => s.querySelector(".stacks-name").textContent.trim()),
      label: on[0] ? getComputedStyle(on[0].querySelector(".stacks-name")).display !== "none" : false,
      done: steps.filter((s) => s.hasAttribute("data-mdone")).length,
      oneRow: pills.every((p) => Math.abs(p.top - pills[0].top) < 2),
      rowTop: Math.round(row.top),
      rowH: Math.round(row.height),
      fits: row.left >= 0 && row.right <= innerWidth,
    };
  });
for (const [name, y] of [["section top at the bottom of the viewport", top - 843], ["section top at the top of the viewport", top]]) {
  await page.evaluate((y) => scrollTo(0, y), y);
  await page.waitForTimeout(250);
  const s = await state();
  if (s.active.join() !== "Listen" || !s.label || s.done !== 0) fail.push(`${name}: active step ${JSON.stringify(s.active)}, ${s.done} done (expected Listen, none done)`);
  if (!s.oneRow || !s.fits || s.rowH > 56) fail.push(`${name}: the step row wraps or overflows (${JSON.stringify(s)})`);
}
// down through the cards: the active step only moves forward, and ends at Measure
const end = await page.evaluate(() => { const r = document.querySelector("[data-stacks]").getBoundingClientRect(); return r.bottom + scrollY - innerHeight * 0.6; });
const seen = [];
let stuck = null;
// the row sticks once it has scrolled up to the top (it starts under the heading)
const stickAt = top + (await page.evaluate(() => {
  const root = document.querySelector("[data-stacks]");
  return root.querySelector(".stacks-steps").getBoundingClientRect().top - root.getBoundingClientRect().top;
}));
for (let y = top; y <= end; y += 90) {
  await page.evaluate((y) => scrollTo(0, y), y);
  await page.waitForTimeout(60);
  const s = await state();
  if (seen.at(-1) !== s.active[0]) seen.push(s.active[0]);
  if (y > stickAt && (s.rowTop < 0 || s.rowTop > 120)) stuck = `the step row is not stuck to the top at scroll ${y} (top ${s.rowTop})`;
}
if (stuck) fail.push(stuck);
if (seen.join(" > ") !== "Listen > Think > Build > Ship > Measure") fail.push(`steps while scrolling: ${seen.join(" > ")}`);
await browser.close();
if (fail.length) {
  console.error("FAIL:\n  " + fail.join("\n  "));
  process.exit(1);
}
console.log(`OK: at 390 the steps start at Listen, sit in one sticky row, and walk ${seen.join(" > ")}`);
