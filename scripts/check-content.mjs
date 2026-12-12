// Content check on the built site: loads every route (from the sitemap, plus the 404 page) and
// fails if the text a visitor can read contains "TODO", "lorem", "null"/"undefined" as words, or
// "sample" anywhere outside the labelled demo blocks (interface fragments marked data-ui, the
// process stage, the conversion chart, and the "demo · sample numbers" labels themselves), or if
// a project page has an empty "The need", "What I built" or "The result" section.
// Usage: node scripts/check-content.mjs [baseUrl]   (default http://localhost:3123)
import { chromium } from "playwright";

const base = (process.argv[2] ?? "http://localhost:3123").replace(/\/$/, "");
const xml = await (await fetch(`${base}/sitemap.xml`)).text();
const found = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const routes = [...new Set(["/", "/services", "/work", "/about", "/contact", ...found, "/this-page-does-not-exist"])];

const DEMO = "[data-ui], [data-stacks-stage], [data-growth], .growth-sample, .stacks-sample";
const LABELS = [/^demo · sample numbers$/i, /^example · sample numbers$/i, /^sample journey · sample numbers$/i];

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
let failures = 0;
for (const route of routes) {
  const res = await page.goto(base + route, { waitUntil: "networkidle" });
  const status = res?.status();
  const problems = await page.evaluate(
    ({ DEMO, LABELS }) => {
      const out = [];
      const body = document.body.cloneNode(true);
      body.querySelectorAll("script, style, noscript, template").forEach((n) => n.remove());
      // the full text first (TODO and lorem are never allowed, labelled demo or not)
      const all = body.textContent || "";
      for (const re of [/\bTODO\b/, /lorem/i, /\bnull\b/, /\bundefined\b/]) {
        const m = all.match(re);
        if (m) out.push(`"${m[0]}" in the page text: …${all.slice(Math.max(0, m.index - 40), m.index + 40).replace(/\s+/g, " ")}…`);
      }
      // "sample" only inside the labelled demo blocks
      body.querySelectorAll(DEMO).forEach((n) => n.remove());
      body.querySelectorAll("*").forEach((n) => {
        const t = (n.textContent || "").trim();
        if (n.children.length === 0 && LABELS.some((re) => new RegExp(re.source, re.flags).test(t))) n.remove();
      });
      const rest = body.textContent || "";
      const m = rest.match(/\bsample\b/i);
      if (m) out.push(`"sample" outside a demo block: …${rest.slice(Math.max(0, m.index - 50), m.index + 50).replace(/\s+/g, " ")}…`);
      // project pages: the named sections carry text
      document.querySelectorAll("section[aria-labelledby]").forEach((s) => {
        const h = s.querySelector("h2")?.textContent?.trim();
        if (!h || !["What the client needed", "What I built", "The result"].includes(h)) return;
        const text = Array.from(s.querySelectorAll("p, li")).map((n) => n.textContent?.trim() ?? "").join("").trim();
        if (!text) out.push(`empty section "${h}"`);
      });
      return out;
    },
    { DEMO, LABELS: LABELS.map((re) => ({ source: re.source, flags: re.flags })) },
  );
  if (problems.length) {
    failures++;
    console.error(`FAIL ${route} (${status}):\n  ${problems.join("\n  ")}`);
  }
}
await browser.close();
if (failures) {
  console.error(`\n${failures} page(s) show unfinished content`);
  process.exit(1);
}
console.log(`OK: no TODO, lorem, stray "sample" or empty project section on ${routes.length} routes`);
