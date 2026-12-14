// Draws the site's five cursors (public/cursors/): default arrow, pointer hand, text I-beam, open
// hand (grab) and closed hand (grabbing). Sticker style: a 2px black ink outline around a white
// shape, a small hard black shadow below right, and one brand-blue detail. 32x32, plus PNG
// fallbacks at 32 and 64 px. The hotspots are printed for globals.css (.cursor rules).
// Each cursor is a few simple shapes: all of them stroked 4px black first, then filled white, so
// the outline runs round their union with no lines inside; details go on top.
// Usage: node scripts/cursors.mjs
import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";

const INK = "#0a0a0a";
const BLUE = "#1f3dff";
const OUT = "public/cursors";
mkdirSync(OUT, { recursive: true });

const rect = (x, y, w, h, r, t = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${t ? ` transform="${t}"` : ""}/>`;

const cursors = {
  default: {
    hot: [5, 3],
    shapes: [`<path d="M5 3 L5 23.5 L10.2 18.7 L13.6 26.6 L17.3 25 L14 17.4 L21 17.4 Z" stroke-linejoin="round"/>`],
    detail: `<path d="M10.2 18.7 L13.6 26.6 L17.3 25 L14 17.4 Z" fill="${BLUE}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`,
  },
  pointer: {
    hot: [13, 3],
    shapes: [
      rect(10.6, 2.6, 5, 16, 2.5), // the index finger
      rect(15.2, 11.2, 4.6, 9, 2.3),
      rect(19.4, 12.4, 4.4, 8.5, 2.2),
      rect(23.4, 14, 4, 7.5, 2),
      rect(10.6, 15, 17.2, 14, 5), // the palm
      rect(6.2, 14.6, 4.6, 9.5, 2.3, "rotate(-30 8.5 19)"), // the thumb
    ],
    detail:
      `<path d="M15.3 12 v5.2 M19.5 13.4 v4.4 M23.5 15.2 v3.8" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" fill="none"/>` +
      `<rect x="11.6" y="25" width="15.2" height="3.4" rx="1.2" fill="${BLUE}"/>`,
  },
  text: {
    hot: [16, 16],
    shapes: [rect(10, 3, 12, 3.4, 1.7), rect(14.3, 4, 3.4, 24, 1), rect(10, 25.6, 12, 3.4, 1.7)],
    detail: `<rect x="14.3" y="12.5" width="3.4" height="7" fill="${BLUE}"/>`,
  },
  grab: {
    hot: [16, 15],
    shapes: [
      rect(8.6, 7, 4.2, 12, 2.1),
      rect(12.6, 4.4, 4.2, 14, 2.1),
      rect(16.6, 4.4, 4.2, 14, 2.1),
      rect(20.6, 7, 4.2, 12, 2.1),
      rect(8.6, 14, 16.2, 14.4, 5),
      rect(3.8, 15, 4.4, 10, 2.2, "rotate(-38 6 20)"),
    ],
    detail:
      `<path d="M12.7 15.6 v-7.6 M16.7 15.6 v-10.2 M20.7 15.6 v-7.6" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" fill="none"/>` +
      `<rect x="9.6" y="24.9" width="14.2" height="3.4" rx="1.2" fill="${BLUE}"/>`,
  },
  grabbing: {
    hot: [16, 16],
    shapes: [
      rect(8.6, 10.6, 4.2, 7, 2.1),
      rect(12.6, 9.6, 4.2, 7, 2.1),
      rect(16.6, 9.6, 4.2, 7, 2.1),
      rect(20.6, 10.6, 4.2, 7, 2.1),
      rect(8.2, 13, 17, 15.4, 5),
    ],
    detail:
      `<path d="M12.7 12.4 v3.2 M16.7 11.6 v3.6 M20.7 12.4 v3.2" stroke="${INK}" stroke-width="1.4" stroke-linecap="round" fill="none"/>` +
      `<path d="M9 18.8 h7.8" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>` +
      `<rect x="9.2" y="24.9" width="15" height="3.4" rx="1.2" fill="${BLUE}"/>`,
  },
};

for (const [name, c] of Object.entries(cursors)) {
  const body = c.shapes.join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">` +
    `<g transform="translate(1.5 1.5)" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round">${body}</g>` + // the sticker shadow
    `<g fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round">${body}</g>` + // the ink outline
    `<g fill="#fff">${body}</g>` +
    c.detail +
    `</svg>`;
  writeFileSync(`${OUT}/${name}.svg`, svg + "\n");
  await sharp(Buffer.from(svg), { density: 72 }).png().toFile(`${OUT}/${name}.png`);
  await sharp(Buffer.from(svg), { density: 144 }).resize(64, 64).png().toFile(`${OUT}/${name}@2x.png`);
  console.log(`${name}: hotspot ${c.hot.join(" ")}`);
}
