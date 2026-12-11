import { ArrowDown, Check, Search } from "lucide-react";

/**
 * Interface fragments for the service cards: small pieces of the product itself, drawn in HTML
 * (no screenshots, no icons in boxes). Every number is a sample and the card says so.
 * They are decorative for assistive tech: the card's heading and text carry the meaning.
 */

const chip = "inline-flex h-6 items-center gap-1 rounded-full px-2 text-[0.6875rem] font-medium leading-none";

/** An order moving through the store: paid, labelled through Shiprocket, on its way. */
export function ShopifyFragment() {
  const steps = [
    { name: "Payment captured", at: "10:42", done: true },
    { name: "Shiprocket label created", at: "10:43", done: true },
    { name: "Picked up by courier", at: "14:10", done: true },
    { name: "Out for delivery", at: "tomorrow", done: false },
  ];
  return (
    <div aria-hidden="true" className="dots-field p-4 sm:p-5">
      <div className="mx-auto max-w-[22rem] rounded-xl bg-bg p-4 shadow-[inset_0_0_0_1px_var(--rule)]">
        <div className="flex items-center justify-between">
          <p className="text-[0.8125rem] font-medium">Order #1042</p>
          <span className={`${chip} bg-lime text-on-lime`}>
            <Check className="size-3" strokeWidth={3} /> paid
          </span>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <span className="size-11 shrink-0 rounded-lg bg-surface-2" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] font-medium">Rose quartz bracelet × 2</p>
            <p className="text-[0.75rem] text-fg-muted">₹1,998 · UPI</p>
          </div>
        </div>
        <ol className="mt-4 space-y-2">
          {steps.map((s) => (
            <li key={s.name} className="flex items-center gap-2.5 text-[0.75rem]">
              <span
                className={
                  s.done ? "grid size-4 place-items-center rounded-full bg-fg text-bg" : "size-4 rounded-full shadow-[inset_0_0_0_1.5px_var(--rule-strong)]"
                }
              >
                {s.done && <Check className="size-2.5" strokeWidth={3.5} />}
              </span>
              <span className={s.done ? "" : "text-fg-muted"}>{s.name}</span>
              <span className="ml-auto text-fg-muted tabular-nums">{s.at}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** An API log with cache hits: what a tuned backend looks like from the inside. */
export function BackendFragment() {
  const rows = [
    { m: "GET", path: "/api/articles?page=1", code: 200, ms: 38, cache: "HIT" },
    { m: "POST", path: "/api/payments", code: 201, ms: 112, cache: null },
    { m: "GET", path: "/api/stories/8812", code: 200, ms: 21, cache: "HIT" },
    { m: "GET", path: "/api/search?q=vases", code: 200, ms: 64, cache: "MISS" },
  ];
  return (
    <div aria-hidden="true" className="dots-field p-4 sm:p-5">
      <div className="mx-auto max-w-[22rem] overflow-hidden rounded-xl bg-fg text-bg shadow-[inset_0_0_0_1px_var(--rule)]">
        <div className="flex items-center justify-between px-4 py-2.5 text-[0.75rem] text-white/60">
          <span>api · production</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-lime" /> live
          </span>
        </div>
        <ul className="space-y-1.5 px-4 pb-4 font-mono text-[0.6875rem] leading-5 sm:text-[0.75rem]">
          {rows.map((r) => (
            <li key={r.path} className="flex min-w-0 items-center gap-2 whitespace-nowrap">
              <span className={r.m === "GET" ? "text-lime" : "text-pink"}>{r.m}</span>
              <span className="min-w-0 flex-1 truncate text-white/85">{r.path}</span>
              <span className="ml-auto shrink-0 text-white/60">{r.code}</span>
              <span className="shrink-0 text-white/85 tabular-nums">{r.ms} ms</span>
              {r.cache ? (
                <span className={`${chip} h-5 shrink-0 ${r.cache === "HIT" ? "bg-lime text-on-lime" : "bg-white/15 text-white"}`}>redis {r.cache}</span>
              ) : (
                <span className={`${chip} h-5 shrink-0 bg-white/15 text-white`}>mysql</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Gauge({ value, tone }: { value: number; tone: "pink" | "lime" }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const color = tone === "pink" ? "var(--pink)" : "var(--lime)";
  return (
    <div className="relative size-[4.5rem]">
      <svg viewBox="0 0 64 64" className="size-full -rotate-90">
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="6" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} />
      </svg>
      <span className="absolute inset-0 grid place-items-center font-display text-[1.25rem] font-extrabold tabular-nums">{value}</span>
    </div>
  );
}

/** Lighthouse-style score before and after, with the three vitals. */
export function SpeedFragment() {
  const vitals = [
    { k: "LCP", before: "4.9 s", after: "1.8 s" },
    { k: "INP", before: "410 ms", after: "120 ms" },
    { k: "CLS", before: "0.24", after: "0.01" },
  ];
  return (
    <div aria-hidden="true" className="dots-field p-4 sm:p-5">
      <div className="mx-auto flex max-w-[22rem] flex-wrap items-center justify-center gap-3 rounded-xl sm:flex-nowrap sm:justify-between bg-bg p-4 shadow-[inset_0_0_0_1px_var(--rule)]">
        <div className="flex flex-col items-center gap-1.5">
          <Gauge value={48} tone="pink" />
          <span className="text-[0.75rem] text-fg-muted">before</span>
        </div>
        <ul className="flex-1 space-y-1.5 text-[0.75rem]">
          {vitals.map((v) => (
            <li key={v.k} className="flex items-center gap-2">
              <span className="w-8 font-medium">{v.k}</span>
              <span className="text-fg-muted line-through decoration-pink">{v.before}</span>
              <span className="ml-auto rounded-full bg-lime px-2 py-0.5 font-medium text-on-lime tabular-nums">{v.after}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col items-center gap-1.5">
          <Gauge value={97} tone="lime" />
          <span className="text-[0.75rem] text-fg-muted">after</span>
        </div>
      </div>
    </div>
  );
}

/** What a search engine sees: the checks, and the snippet it ends up showing. */
export function SeoFragment() {
  const checks = [
    { name: "robots.txt and sitemap", ok: true },
    { name: "Canonical tags", ok: true },
    { name: "JSON-LD structured data", ok: true },
    { name: "Thin product pages", ok: false },
  ];
  return (
    <div aria-hidden="true" className="dots-field p-4 sm:p-5">
      <div className="mx-auto max-w-[22rem] space-y-3">
        <div className="rounded-xl bg-bg p-4 shadow-[inset_0_0_0_1px_var(--rule)]">
          <div className="flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[0.75rem] text-fg-muted">
            <Search className="size-3.5" />
            ceramic vases ahmedabad
          </div>
          <p className="mt-3 text-[0.6875rem] text-fg-muted">duali.co › collections › vases</p>
          <p className="text-[0.875rem] font-medium text-blue">Handmade ceramic vases · Duali</p>
          <p className="text-[0.75rem] text-fg-muted">Floral stoneware vases, made in small batches. Free shipping over…</p>
        </div>
        <ul className="rounded-xl bg-bg p-3 shadow-[inset_0_0_0_1px_var(--rule)]">
          {checks.map((c) => (
            <li key={c.name} className="flex items-center gap-2.5 px-1 py-1 text-[0.75rem]">
              <span className={c.ok ? "grid size-4 place-items-center rounded-full bg-lime" : "grid size-4 place-items-center rounded-full bg-pink text-on-pink"}>
                {c.ok ? <Check className="size-2.5" strokeWidth={3.5} /> : <span className="text-[0.625rem] leading-none font-bold">!</span>}
              </span>
              {c.name}
              {!c.ok && <span className="ml-auto text-fg-muted">fix #1</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A prompt going in and structured output coming back: an LLM feature from the inside. */
export function AiFragment() {
  const fields = [
    { k: "title", v: "\"Monsoon arrives early in Saurashtra\"" },
    { k: "category", v: "\"weather\"" },
    { k: "keywords", v: "[\"monsoon\", \"Saurashtra\", \"rainfall\"]" },
    { k: "sentiment", v: "\"neutral\"" },
  ];
  return (
    <div aria-hidden="true" className="dots-field p-4 sm:p-5">
      <div className="mx-auto max-w-[22rem] space-y-2">
        <div className="rounded-xl bg-bg p-3.5 shadow-[inset_0_0_0_1px_var(--rule)]">
          <div className="flex items-center justify-between gap-2">
            <span className={`${chip} bg-surface text-fg-muted`}>prompt</span>
            <span className="text-[0.6875rem] text-fg-muted tabular-nums">1,240 tokens</span>
          </div>
          <p className="mt-2 text-[0.75rem] leading-relaxed">
            Read the article and return the title, category, up to five keywords and the sentiment as JSON.
          </p>
        </div>
        <div className="flex justify-center text-fg-muted">
          <ArrowDown className="size-4" />
        </div>
        <div className="rounded-xl bg-fg p-3.5 text-bg">
          <div className="flex items-center justify-between gap-2">
            <span className={`${chip} bg-lime text-on-lime`}>
              <Check className="size-3" strokeWidth={3} /> valid JSON
            </span>
            <span className="text-[0.6875rem] text-bg/60 tabular-nums">0.9 s</span>
          </div>
          <dl className="mt-2.5 space-y-1 text-[0.75rem]">
            {fields.map((f) => (
              <div key={f.k} className="flex gap-2">
                <dt className="w-[5.5rem] shrink-0 text-bg/60">{f.k}</dt>
                <dd className="min-w-0 truncate text-lime">{f.v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
}

/** A small monitoring panel: uptime, response time and errors over the last day. */
export function CloudFragment() {
  // one day of sample response times, minutes
  const series = [38, 41, 36, 44, 52, 47, 39, 35, 61, 58, 42, 37, 34, 40, 45, 39, 36, 43, 48, 41, 37, 35, 39, 42];
  const max = 80;
  const w = 280;
  const h = 56;
  const pts = series.map((v, i) => `${(i / (series.length - 1)) * w},${h - (v / max) * h}`).join(" ");
  const stats = [
    { k: "Uptime 30d", v: "99.98%" },
    { k: "p95 response", v: "61 ms" },
    { k: "Errors 24h", v: "0.02%" },
  ];
  return (
    <div aria-hidden="true" className="dots-field p-4 sm:p-5">
      <div className="mx-auto max-w-[22rem] rounded-xl bg-bg p-4 shadow-[inset_0_0_0_1px_var(--rule)]">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[0.8125rem] font-medium">api.example.in · AWS Mumbai</p>
          <span className={`${chip} bg-lime text-on-lime`}>
            <span className="size-1.5 rounded-full bg-on-lime" /> up
          </span>
        </div>
        <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 h-14 w-full overflow-visible" preserveAspectRatio="none">
          <polyline points={`0,${h} ${pts} ${w},${h}`} fill="var(--surface-2)" stroke="none" />
          <polyline points={pts} fill="none" stroke="var(--blue)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="mt-1 flex justify-between text-[0.625rem] text-fg-muted tabular-nums">
          <span>00:00</span>
          <span>12:00</span>
          <span>now</span>
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.k} className="rounded-lg bg-surface px-2.5 py-2">
              <dt className="text-[0.625rem] text-fg-muted">{s.k}</dt>
              <dd className="mt-0.5 font-display text-[1rem] font-bold tabular-nums">{s.v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
