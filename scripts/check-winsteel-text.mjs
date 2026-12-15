// Text check for /winsteel: every line of the WINSTEEL company-introduction PDF must appear on the
// built page character for character (spelling, capitals, punctuation, dashes, apostrophes), with
// only whitespace normalised and the client's approved changes (APPROVED) allowed. Prints each PDF
// line with ✓ or ✗, then the text the page adds that the PDF does not have (the Videos section,
// its captions), so the two can be compared at a glance.
// Needs pdftotext (poppler) on the PATH and the PDF, which lives in the gitignored reference/.
// Usage: node scripts/check-winsteel-text.mjs [baseUrl] [pdfPath]   (default http://localhost:3123)
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const pdf = process.argv[3] ?? "reference/winsteel/pdf/WINSTEEL_ Company_Introduction_54_Years.pdf";
if (!existsSync(pdf)) {
  console.error(`winsteel-text: PDF not found at ${pdf}`);
  process.exit(1);
}

const norm = (s) => s.replace(/\s+/g, " ").trim();
// lines the client has changed on purpose: PDF line -> what the page shows instead
const APPROVED = {
  "2020s": "2020", // the milestone year, changed by the client (15 Dec 2026)
};

let raw;
try {
  raw = execFileSync("pdftotext", ["-enc", "UTF-8", pdf, "-"], { encoding: "utf8" });
} catch {
  console.error("winsteel-text: pdftotext is not available (install poppler)");
  process.exit(1);
}
// one entry per slide (pdftotext separates pages with a form feed), one item per non-empty line
const slides = raw.split("\f").map((p) => p.split("\n").map(norm).filter(Boolean)).filter((l) => l.length);
const pdfAll = norm(slides.flat().join(" "));

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const res = await page.goto(`${base}/winsteel`, { waitUntil: "networkidle" });
// the text as written in the markup (textContent, not innerText, so CSS text-transform cannot
// hide a wrong capital), one entry per text node
const nodes = await page.evaluate(() => {
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement?.closest("script, style, noscript, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = walk.nextNode(); n; n = walk.nextNode()) out.push(n.textContent ?? "");
  return out;
});
await browser.close();

const pageAll = norm(nodes.join(" "));
let missing = 0;
console.log(`winsteel-text: ${base}/winsteel (HTTP ${res?.status()}) against ${pdf}\n`);
slides.forEach((lines, i) => {
  console.log(`slide ${String(i + 1).padStart(2, "0")}`);
  for (const line of lines) {
    const want = APPROVED[line] ?? line;
    const ok = pageAll.includes(want);
    if (!ok) missing++;
    console.log(`  ${ok ? "✓" : "✗"} ${line}${want !== line ? ` -> ${want} (approved change)` : ""}`);
  }
});

const added = [...new Set(nodes.map(norm).filter(Boolean))].filter((t) => !pdfAll.includes(t));
console.log(`\nOn the page, not in the PDF (${added.length}):`);
for (const t of added) console.log(`  + ${t}`);

const total = slides.flat().length;
if (res?.status() !== 200 || missing) {
  console.error(`\nwinsteel-text: FAIL, ${missing} of ${total} PDF lines are not on the page`);
  process.exit(1);
}
console.log(`\nwinsteel-text: all ${total} PDF lines are on the page unchanged`);
