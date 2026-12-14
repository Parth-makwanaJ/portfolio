// The load cover is the very first thing painted: records every frame Chrome produces while home,
// /work and /about are reloaded, at 1440x900 and 390x844 (touch, 3x), and fails if, from the moment
// the reload starts (the new page's performance.timeOrigin) until the new page's own cover is up,
// any frame shows page content: the page being left must turn blue at once (html.pt-leaving), and
// the new page's first paint must be blue. Counted from beforeunload, the first moment a page's
// script can act, plus two frames (34 ms: one may already be on its way to the screen) for the
// cover to be painted; what is on screen before that is the page as it was when the reload was
// asked for. A frame is "cover" once most of it is the brand blue, "blank"
// while it is (nearly) one flat colour (nothing painted yet), and "content" otherwise. Frames come
// from the compositor (CDP screencast), so this sees what a visitor would, not what the DOM says.
// Also checks that the glasses are visible on the blue: some cover frame has the white sticker in
// its middle. Usage: node scripts/check-load-cover.mjs [baseUrl]
import { chromium } from "playwright";
import sharp from "sharp";

const base = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const BLUE = [31, 61, 255];
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
let failed = 0;

async function classify(jpeg) {
  const { data, info } = await sharp(jpeg).resize(96, null, { kernel: "nearest" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  let blue = 0;
  const first = [data[0], data[1], data[2]];
  let flat = 0;
  let white = 0;
  let mid = 0;
  for (let i = 0, k = 0; i < data.length; i += 3, k++) {
    const d = Math.hypot(data[i] - BLUE[0], data[i + 1] - BLUE[1], data[i + 2] - BLUE[2]);
    if (d < 70) blue++;
    if (Math.hypot(data[i] - first[0], data[i + 1] - first[1], data[i + 2] - first[2]) < 12) flat++;
    const x = (k % info.width) / info.width;
    const y = Math.floor(k / info.width) / info.height;
    if (x > 0.3 && x < 0.7 && y > 0.35 && y < 0.6) {
      mid++;
      if (data[i] > 225 && data[i + 1] > 225 && data[i + 2] > 225) white++;
    }
  }
  // the glasses sticker: white in the middle of a blue frame
  const sticker = blue / n > 0.6 && white / mid > 0.03;
  if (blue / n > 0.6) return { kind: "cover", sticker };
  if (flat / n > 0.995) return { kind: "blank", sticker };
  return { kind: "content", sticker };
}

for (const [w, h, mobile] of [
  [1440, 900, false],
  [390, 844, true],
]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mobile ? 3 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const path of ["/", "/work", "/about"]) {
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    const cdp = await ctx.newCDPSession(page);
    const frames = [];
    let reloaded = false;
    cdp.on("Page.screencastFrame", async (f) => {
      if (reloaded) frames.push({ t: f.metadata.timestamp, data: Buffer.from(f.data, "base64") });
      cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
    });
    await cdp.send("Page.startScreencast", { format: "jpeg", quality: 70, everyNthFrame: 1, maxWidth: w, maxHeight: h });
    await page.waitForTimeout(300);
    reloaded = true;
    await page.evaluate(() => addEventListener("beforeunload", () => sessionStorage.setItem("bu", String(performance.timeOrigin + performance.now()))));
    await page.reload({ waitUntil: "commit" });
    await page.waitForTimeout(1500);
    // when the reload started, and when the new page first painted (epoch ms)
    const { origin, painted } = await page.evaluate(() => ({
      origin: Number(sessionStorage.getItem("bu")) + 34,
      painted: performance.timeOrigin + (performance.getEntriesByName("first-paint")[0]?.startTime ?? 0),
    }));
    await cdp.send("Page.stopScreencast");
    await cdp.detach();
    const kinds = [];
    let seen = false;
    // from the reload's start; the window to check ends at the new page's first cover frame
    const after = frames.filter((f) => f.t * 1000 >= origin).sort((a, b) => a.t - b.t);
    for (const f of after) {
      const c = await classify(f.data);
      kinds.push(c.kind);
      seen ||= c.sticker;
    }
    const newCover = after.findIndex((f, i) => f.t * 1000 >= painted - 1 && kinds[i] === "cover");
    const firstCover = newCover;
    const early = (firstCover < 0 ? kinds : kinds.slice(0, firstCover)).filter((k) => k === "content").length;
    const label = `${w}x${h} ${path}`;
    if (firstCover < 0) {
      console.log(`FAIL ${label}: the new page never showed its cover (${kinds.length} frames: ${kinds.slice(0, 12).join(" ")})`);
      failed++;
    } else if (early) {
      console.log(`FAIL ${label}: ${early} frame(s) of page content before the cover (${kinds.slice(0, firstCover + 1).join(" ")})`);
      failed++;
    } else console.log(`ok   ${label}: ${kinds.slice(0, firstCover + 1).join(" ")} (then ${kinds.length - firstCover - 1} more frames)`);
    if (!seen) {
      console.log(`FAIL ${label}: the glasses sticker never showed on the blue`);
      failed++;
    }
  }
  if (errors.length) {
    console.log(`FAIL ${w}x${h}: page errors: ${errors.join(" | ")}`);
    failed++;
  }
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} problem(s)` : "load cover: first paint is the cover on every reload");
process.exit(failed ? 1 : 0);
