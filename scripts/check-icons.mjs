// Checks that every icon file is 32-bit RGBA: Turbopack's ICO decoder rejects an ICO whose PNG
// entries are not RGBA ("The PNG is not in RGBA format!"), and the other icons are held to the same.
//   - public/favicon.ico: each entry is a PNG with colour type 6 (RGBA) and 8 bits a channel, or a
//     32-bit BMP; its size matches the directory entry
//   - public/icon.png, public/apple-icon.png, public/icons/*.png and the WINSTEEL page's
//     public/winsteel/icon.png, apple-icon.png: PNG colour type 6, 8 bits a channel
// Every icon lives in public/ and is linked from metadata: Next.js links icon files in app/ from
// every route, which would put the portfolio's icons on /winsteel (and the other way round).
// Every file is also decoded in full (sharp) to prove it is not just the header that is right.
// Exits 1 on any failure. Usage: node scripts/check-icons.mjs
import sharp from "sharp";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../", import.meta.url);
const PNG_SIG = "89504e470d0a1a0a";
let failures = 0;
const fail = (m) => {
  failures++;
  console.error(`FAIL ${m}`);
};

/** colour type and bit depth from a PNG's IHDR, or null if it is not a PNG */
function ihdr(buf) {
  if (buf.subarray(0, 8).toString("hex") !== PNG_SIG || buf.subarray(12, 16).toString() !== "IHDR") return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), depth: buf[24], type: buf[25] };
}

async function checkPng(name, buf, want) {
  const h = ihdr(buf);
  if (!h) return fail(`${name}: not a PNG`);
  if (h.type !== 6 || h.depth !== 8) return fail(`${name}: PNG colour type ${h.type}, ${h.depth} bit (want 6: RGBA, 8 bit)`);
  if (want && (h.w !== want || h.h !== want)) return fail(`${name}: ${h.w}x${h.h}, the directory says ${want}x${want}`);
  const { info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  if (info.channels !== 4) return fail(`${name}: decodes to ${info.channels} channels`);
  console.log(`ok   ${name}: ${h.w}x${h.h} RGBA`);
}

async function checkIco(file) {
  const buf = readFileSync(new URL(file, root));
  if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return fail(`${file}: not an ICO`);
  const n = buf.readUInt16LE(4);
  if (!n) return fail(`${file}: no entries`);
  for (let i = 0; i < n; i++) {
    const e = 6 + 16 * i;
    const size = buf[e] || 256;
    const bpp = buf.readUInt16LE(e + 6);
    const len = buf.readUInt32LE(e + 8);
    const off = buf.readUInt32LE(e + 12);
    if (off + len > buf.length) {
      fail(`${file} entry ${i}: runs past the end of the file`);
      continue;
    }
    const body = buf.subarray(off, off + len);
    if (ihdr(body)) {
      if (bpp && bpp !== 32) fail(`${file} entry ${i}: the directory says ${bpp} bit`);
      await checkPng(`${file} ${size}px`, body, size);
    } else {
      // a BMP entry: BITMAPINFOHEADER, then the bit count at byte 14
      const bits = body.readUInt16LE(14);
      if (bits !== 32) fail(`${file} ${size}px: BMP entry of ${bits} bit (want 32)`);
      else console.log(`ok   ${file} ${size}px: 32-bit BMP`);
    }
  }
}

await checkIco("public/favicon.ico");
const pngs = ["public/icon.png", "public/apple-icon.png", "public/winsteel/icon.png", "public/winsteel/apple-icon.png", ...readdirSync(new URL("public/icons/", root)).filter((f) => f.endsWith(".png")).map((f) => `public/icons/${f}`)];
for (const f of pngs) await checkPng(f, readFileSync(new URL(f, root)));

console.log(failures ? `${failures} problem(s)` : "icons: every icon is RGBA");
process.exit(failures ? 1 : 0);
