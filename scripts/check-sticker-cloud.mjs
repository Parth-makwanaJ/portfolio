// Checks that no two stickers in the home page's project cloud overlap (at least 12px apart,
// bounding boxes of the rotated stickers), and that none overlaps the "All projects" button,
// at 320, 390, 768, 1440 and 2560px. Exits 1 on the first failure.
// Usage: node scripts/check-sticker-cloud.mjs [baseUrl]   (default http://localhost:3123)
// Needs Chrome, Edge or Chromium on the machine (CHROME env var, or the usual install paths).
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const base = process.argv[2] ?? "http://localhost:3123";
const WIDTHS = [320, 390, 768, 1440, 2560];
const GAP = 12;

const candidates = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].filter((p) => p && existsSync(p));
if (!candidates.length) {
  console.error("No Chrome found. Set CHROME=<path to chrome.exe>.");
  process.exit(2);
}

const chrome = spawn(candidates[0], ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--no-default-browser-check", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((resolve, reject) => {
  let buf = "";
  chrome.stderr.on("data", (d) => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) resolve(m[1]);
  });
  chrome.on("exit", () => reject(new Error("chrome exited")));
  setTimeout(() => reject(new Error("chrome did not start")), 15000);
});

const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  }
};
const send = (method, params = {}, sessionId) =>
  new Promise((resolve, reject) => {
    const mid = ++id;
    pending.set(mid, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
    ws.send(JSON.stringify({ id: mid, method, params, sessionId }));
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const { targetId } = await send("Target.createTarget", { url: "about:blank" });
const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
await send("Page.enable", {}, sessionId);
await send("Runtime.enable", {}, sessionId);

const MEASURE = `(() => {
  const field = document.querySelector('[data-cloud]');
  const rects = [...field.querySelectorAll('.cloud-item > a')].map((a) => { const r = a.getBoundingClientRect(); return { n: a.textContent.trim(), x: r.left, y: r.top, w: r.width, h: r.height }; });
  const b = field.querySelector('.cloud-action').getBoundingClientRect();
  return { scatter: field.hasAttribute('data-scatter'), rects, button: { n: 'button', x: b.left, y: b.top, w: b.width, h: b.height }, field: field.getBoundingClientRect().width };
})()`;

let failed = false;
for (const width of WIDTHS) {
  const mobile = width < 768;
  await send("Emulation.setDeviceMetricsOverride", { width, height: 900, deviceScaleFactor: 1, mobile }, sessionId);
  await send("Page.navigate", { url: base + "/" }, sessionId);
  await sleep(2500);
  const { result } = await send("Runtime.evaluate", { expression: MEASURE, returnByValue: true }, sessionId);
  const { scatter, rects, button } = result.value;
  const all = [...rects, button];
  const problems = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i];
      const b = all[j];
      const apart = a.x + a.w + GAP <= b.x || b.x + b.w + GAP <= a.x || a.y + a.h + GAP <= b.y || b.y + b.h + GAP <= a.y;
      if (!apart) problems.push(`${a.n} / ${b.n}`);
    }
  }
  const status = problems.length ? "FAIL" : "ok";
  if (problems.length) failed = true;
  console.log(`${width}px ${scatter ? "scatter" : "flow"}: ${rects.length} stickers, ${status}${problems.length ? "\n  " + problems.join("\n  ") : ""}`);
}
ws.close();
chrome.kill();
process.exit(failed ? 1 : 0);
