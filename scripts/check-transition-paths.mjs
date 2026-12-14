// The page transition's brush stroke must cover the whole screen when fully drawn. Renders each
// shape (lib/transition/paths.ts) at common viewports with its real stroke width and round caps
// and counts the pixels it leaves uncovered: must be 0. Also checks the two fixed first-load covers
// (FirstCover.tsx) at the viewports they are sliced to.
// Usage: node scripts/check-transition-paths.mjs [--preview <dir>]
import sharp from "sharp";
import { mkdirSync } from "node:fs";
import { COVER_BOXES, SHAPES, STROKE, coverFor, shapePath } from "../lib/transition/paths.ts";

const VIEWPORTS = [
  [1440, 900], [1920, 1080], [1280, 720], [1024, 768], [2560, 1440], [3440, 1440],
  [768, 1024], [390, 844], [375, 667], [320, 568], [430, 932], [360, 800], [600, 600],
];
const previewAt = process.argv.indexOf("--preview");
const preview = previewAt > 0 ? process.argv[previewAt + 1] : null;
if (preview) mkdirSync(preview, { recursive: true });

const uncovered = async (svg, w, h) => {
  const { data } = await sharp(Buffer.from(svg), { density: 72 }).resize(w, h).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0;
  for (let i = 0; i < data.length; i += 3) if (data[i] > 128) n++; // white ground showing (the stroke is blue)
  return n;
};
const svgFor = (d, w, h, sw, vb = `0 0 ${w} ${h}`, par = "none") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${vb}" preserveAspectRatio="${par}"><rect x="-99999" y="-99999" width="999999" height="999999" fill="#fff"/><path d="${d}" fill="none" stroke="#2440ff" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

let fail = 0;
for (const [w, h] of VIEWPORTS) {
  const row = [];
  for (let k = 0; k < SHAPES; k++) {
    const svg = svgFor(shapePath(k, w, h), w, h, Math.min(w, h) * STROKE);
    const n = await uncovered(svg, w, h);
    row.push(`${k}:${n}`);
    if (n) fail++;
    if (preview && (w === 1440 || w === 390)) {
      const d = shapePath(k, w, h);
      const half = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="none" stroke="#2440ff" stroke-opacity="0.55" stroke-width="${Math.min(w, h) * STROKE}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#000" stroke-width="2"/></svg>`;
      await sharp(Buffer.from(half)).png().toFile(`${preview}/shape-${k}-${w}.png`);
    }
  }
  // the first-load cover for this viewport's orientation, sliced as the page slices it
  const fc = coverFor(...COVER_BOXES[w >= h ? "wide" : "tall"]);
  const n = await uncovered(svgFor(fc.d, w, h, fc.stroke, `0 0 ${fc.w} ${fc.h}`, "xMidYMid slice"), w, h);
  if (n) fail++;
  console.log(`${w}x${h}: uncovered px per shape ${row.join(" ")}; first-load cover ${n}`);
}
console.log(fail ? `FAIL: ${fail} renders leave the page showing` : "OK: every shape covers every viewport");
process.exit(fail ? 1 : 0);
