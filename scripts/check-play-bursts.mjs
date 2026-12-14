// The play board's bursts keep working however much it is clicked (components/home/play-burst.ts).
// At 1440x900 (mouse) and 390x844 (touch): clicks the app tiles 200 times as fast as it can, then
// checks that
//   - the pile never held more than the cap (60) pieces (data-pieces, sampled on every change), and
//     the page never more than 90 at once, fading ones included,
//   - the pile did not clear itself (it is still near the cap a moment later),
//   - a new click still throws out a burst (new pieces appear and fly),
//   - every tile is still where auto layout put it (clicks never drag), auto layout still on,
//   - "Click to clean up" empties it: no pieces, no sweeper left in the page,
//   - and the page logged no errors.
// Usage: node scripts/check-play-bursts.mjs [baseUrl]
import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const CAP = 60;
const HARD = 90; // pieces in the page at once, fading ones included (play-burst.ts)
const CLICKS = 200;
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
let failed = 0;
const fail = (label, msg) => {
  console.log(`FAIL ${label}: ${msg}`);
  failed++;
};

for (const [w, h, touch] of [
  [1440, 900, false],
  [390, 844, true],
]) {
  const label = `${w}x${h}`;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: touch ? 3 : 1, isMobile: touch, hasTouch: touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(base + "/", { waitUntil: "load" });
  await page.waitForTimeout(1200);
  // to the board, and wait for the interactive one (it replaces the static grid near the screen)
  await page.evaluate(() => document.querySelector("#play")?.scrollIntoView({ block: "center" }));
  await page.waitForSelector("#play .play-field .play-obj", { timeout: 15000 });
  await page.evaluate(() => document.querySelector("#play .play-field")?.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(1500); // the tidy-up transition
  const layout = () =>
    page.evaluate(() => ({
      auto: document.querySelector("#play .play")?.hasAttribute("data-auto"),
      tiles: [...document.querySelectorAll("#play .play-item")].map((li) => li.style.transform),
    }));
  const before = await layout();
  // watch the pile's count on every change
  await page.evaluate(() => {
    const field = document.querySelector("#play .play-field");
    window.__pile = { max: 0, maxDom: 0 };
    new MutationObserver(() => {
      const n = Number(field.dataset.pieces ?? 0);
      window.__pile.max = Math.max(window.__pile.max, n);
      window.__pile.maxDom = Math.max(window.__pile.maxDom, field.querySelectorAll(".burst-piece").length);
    }).observe(field, { attributes: true, attributeFilter: ["data-pieces"], childList: true, subtree: true });
  });
  const tiles = await page.$$eval("#play .play-field .play-obj", (els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }),
  );
  if (!tiles.length) fail(label, "no tiles on the board");
  for (let i = 0; i < CLICKS; i++) {
    const t = tiles[i % tiles.length];
    if (touch) await page.touchscreen.tap(t.x, t.y);
    else await page.mouse.click(t.x, t.y);
  }
  await page.waitForTimeout(400);
  const mid = await page.evaluate(() => ({ ...window.__pile, now: Number(document.querySelector("#play .play-field").dataset.pieces ?? 0) }));
  if (mid.max > CAP) fail(label, `the pile held ${mid.max} pieces (cap ${CAP})`);
  if (mid.maxDom > HARD) fail(label, `${mid.maxDom} pieces in the page at once (at most ${HARD}, fading ones included)`);
  // left alone, the pile stays (it never clears itself)
  await page.waitForTimeout(2500);
  const rested = await page.evaluate(() => ({
    pieces: Number(document.querySelector("#play .play-field").dataset.pieces ?? 0),
    dom: document.querySelectorAll("#play .burst-piece").length,
  }));
  if (rested.pieces < CAP * 0.6) fail(label, `the pile cleared itself: ${rested.pieces} pieces left after ${CLICKS} clicks`);
  if (rested.dom !== rested.pieces) fail(label, `${rested.dom} pieces in the page but ${rested.pieces} in the pile (leftovers)`);
  // a new click still bursts: new pieces, in the air, near the tile
  const t0 = tiles[0];
  await page.evaluate(() => document.querySelectorAll("#play .burst-piece").forEach((p) => (p.dataset.old = "")));
  if (touch) await page.touchscreen.tap(t0.x, t0.y);
  else await page.mouse.click(t0.x, t0.y);
  // a piece counts once it has been on the board at any frame in the next 1.5 s: a tile in the top
  // row throws some pieces above the board first, and they fall back in
  const fresh = await page.evaluate(() => new Promise((done) => {
    const seen = new Set();
    const all = new Set();
    const t0 = performance.now();
    const look = () => {
      const field = document.querySelector("#play .play-field").getBoundingClientRect();
      for (const p of document.querySelectorAll("#play .burst-piece:not([data-old])")) {
        all.add(p);
        const r = p.getBoundingClientRect();
        if (r.bottom > field.top && r.top < field.bottom && r.width > 4) seen.add(p);
      }
      if (performance.now() - t0 < 1500) requestAnimationFrame(look);
      else done({ n: all.size, visible: seen.size });
    };
    requestAnimationFrame(look);
  }));
  if (fresh.n === 0) fail(label, "a click after the pile filled up threw out nothing");
  else if (fresh.visible < fresh.n / 2) fail(label, `a new burst's pieces are not on the board (${fresh.visible} of ${fresh.n} visible)`);
  const after = await layout();
  if (!after.auto) fail(label, "auto layout was switched off by clicking");
  const moved = after.tiles.filter((t, i) => t !== before.tiles[i]).length;
  if (moved) fail(label, `${moved} tile(s) left the auto layout`);
  // clean-up empties the pile and leaves nothing behind
  const clean = page.locator("#play .play-clean").first();
  await clean.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
  if (await clean.isVisible()) {
    await clean.click();
    await page.waitForTimeout(3500);
    const left = await page.evaluate(() => ({ pieces: document.querySelectorAll("#play .burst-piece").length, sweeper: document.querySelectorAll("#play .burst-sweeper").length }));
    if (left.pieces || left.sweeper) fail(label, `after the clean-up: ${left.pieces} pieces, ${left.sweeper} sweeper left`);
  } else fail(label, "no clean-up button");
  if (errors.length) fail(label, `page errors: ${errors.slice(0, 3).join(" | ")}`);
  console.log(`${label}: ${CLICKS} clicks, pile max ${mid.max} (in the page at most ${mid.maxDom}), ${rested.pieces} at rest, a new click threw ${fresh.n}, ${moved} tiles moved`);
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} problem(s)` : "play bursts: always work, capped, tiles stay put, clean-up clears");
process.exit(failed ? 1 : 0);
