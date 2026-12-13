// Renders the hero's still (public/portrait/portrait-still.webp) from the live 3D scene: its rest
// frame (no breathing, no turn) without the glasses, at 960x1280 (3:4, the box's shape), on a
// transparent ground. The page puts the glasses picture over it, as it does over the live scene, so
// the still and the first live frame are the same picture. Run after scripts/portrait.py, against a
// running build. Usage: node scripts/render-still.mjs [baseUrl]
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3123";
const browser = await chromium.launch({ channel: "chrome", args: ["--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.emulateMedia({ reducedMotion: "no-preference" });
await page.goto(base + "/?portrait=still", { waitUntil: "networkidle" });
await page.mouse.move(10, 10); // opens the start gate
await page.waitForFunction(() => typeof window.__portraitStill === "function", null, { timeout: 20000 });
await page.waitForTimeout(500);
const url = await page.evaluate(() => window.__portraitStill());
await browser.close();
const png = Buffer.from(url.split(",")[1], "base64");
const meta = await sharp(png).metadata();
if (meta.width !== 960 || meta.height !== 1280) throw new Error(`unexpected still size ${meta.width}x${meta.height}`);
const info = await sharp(png).webp({ quality: 72, alphaQuality: 70, effort: 6 }).toFile("public/portrait/portrait-still.webp");
console.log(`public/portrait/portrait-still.webp ${info.width}x${info.height}, ${(info.size / 1024).toFixed(1)} KB`);
