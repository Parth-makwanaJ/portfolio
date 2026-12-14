import { CheckCircle2 } from "lucide-react";
import { listenNotes, processSteps } from "@/content/site";

/**
 * The process, scroll-driven: "Many stacks, one job: software that ships." A stepper of five
 * steps with small 3D icons (rendered once, offline, by scripts/render-icons.mjs), and a stage
 * below that changes per step. On wide screens the motion runtime pins the section and moves
 * through the steps with the scroll (lib/motion/runtime.ts, stacks()): the notes pile up, sort
 * into groups, slide aside; a sketch draws, a scan line sweeps, a pipeline ticks, a panel reports.
 * On phones nothing is pinned: the steps become a list and every stage is shown as it ends.
 * Without JavaScript, or with reduced motion, every stage is in its finished state.
 * All numbers and quotes are samples and the stage says so.
 */

const groups: Record<string, string> = {
  Client: "speed",
  Editors: "admin",
  Ops: "integrations",
  "App team": "api",
  Founder: "ai",
  Finance: "api",
};

export function Stacks() {
  return (
    <section id="process" aria-labelledby="stacks-title" className="pb-(--section-space)">
      <div data-stacks className="container-page">
        <div className="stacks-head flex flex-col items-center gap-4 text-center md:flex-row md:justify-center md:gap-6 md:text-left">
          {/* where the glasses from the hero land: the same picture; the scroll runtime hides it
              until the flying pair arrives (lib/motion/runtime.ts, heroLift()) */}
          <span data-glasses-land aria-hidden="true" className="stacks-glasses">
            {/* eslint-disable-next-line @next/next/no-img-element -- a small local picture */}
            <img src="/images/glasses/glasses-front.webp" srcSet="/images/glasses/glasses-front@2x.webp 2x" alt="" width={480} height={171} loading="lazy" decoding="async" />
          </span>
          <h2 id="stacks-title" data-reveal className="max-w-[16ch] text-h2">
            Many stacks, <span className="dim">one job:</span> software that ships.
          </h2>
        </div>

        <ol data-stacks-steps className="stacks-steps mt-10 md:mt-12" aria-label="The five steps">
          {processSteps.map((s, i) => (
            <li key={s.key} data-step-item={i} className="stacks-step">
              <span className="stacks-pill">
                <span className="stacks-icon" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element -- tiny local renders */}
                  <img src={`/process/${iconFile(s.key)}.webp`} srcSet={iconSrcSet(s.key, "")} alt="" width={48} height={48} loading="lazy" className="stacks-icon-off" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/process/${iconFile(s.key)}-active.webp`} srcSet={iconSrcSet(s.key, "-active")} alt="" width={48} height={48} loading="lazy" className="stacks-icon-on" />
                </span>
                <span className="stacks-name">{s.name}</span>
              </span>
              {i < processSteps.length - 1 && <span aria-hidden="true" className="stacks-link" />}
            </li>
          ))}
        </ol>

        <div data-stacks-stage className="stacks-stage mt-8 md:mt-10">
          <p className="stacks-sample">example · sample numbers</p>

          {/* Listen: the pile of notes (they move on the next steps) */}
          <ul data-notes className="stacks-notes" aria-label="Example asks">
            {listenNotes.map((n, i) => (
              <li key={n.role} data-note={i} data-group={groups[n.role]} className="stacks-note" style={{ "--i": i } as React.CSSProperties}>
                <span className="stacks-note-role">{n.role}</span>
                <span className="stacks-note-quote">“{n.quote}”</span>
              </li>
            ))}
          </ul>

          {/* Think: the architecture sketch */}
          <div data-panel="think" className="stacks-panel stacks-sketch" aria-label="Architecture sketch: app to API to MySQL, with a Redis cache and a queue">
            <svg viewBox="0 0 520 220" className="h-auto w-full" aria-hidden="true">
              <g className="sketch-boxes" fill="var(--bg)" stroke="var(--line)" strokeWidth="2">
                <rect x="14" y="80" width="110" height="56" rx="14" />
                <rect x="205" y="80" width="110" height="56" rx="14" />
                <rect x="396" y="80" width="110" height="56" rx="14" />
                <rect x="205" y="12" width="110" height="44" rx="12" />
                <rect x="205" y="164" width="110" height="44" rx="12" />
              </g>
              <g className="sketch-lines" fill="none" stroke="var(--blue)" strokeWidth="2.5" strokeLinecap="round">
                <path d="M124 108 H205" />
                <path d="M315 108 H396" />
                <path d="M260 80 V56" strokeDasharray="4 6" />
                <path d="M260 136 V164" strokeDasharray="4 6" />
              </g>
              <g className="sketch-text" fontFamily="var(--font-sans)" fontSize="15" fontWeight="500" fill="var(--fg)" textAnchor="middle">
                <text x="69" y="113">App</text>
                <text x="260" y="113">API</text>
                <text x="451" y="113">MySQL</text>
                <text x="260" y="40" fontSize="13">Redis cache</text>
                <text x="260" y="192" fontSize="13">Queue</text>
              </g>
            </svg>
          </div>

          {/* Build: the admin screen and the API code, with a scan line */}
          <div data-panel="build" className="stacks-panel stacks-browser" data-ui>
            <div className="stacks-browser-bar">
              <span /> <span /> <span />
              <span className="stacks-browser-url">admin.example.in/orders</span>
              <span className="stacks-browser-tag">sample</span>
            </div>
            <div className="stacks-browser-body">
              <div className="stacks-admin">
                <p className="stacks-admin-title">Orders · today</p>
                <ul>
                  {[
                    ["#1042", "Rose quartz bracelet × 2", "paid"],
                    ["#1043", "Linen shirt, M", "packed"],
                    ["#1044", "Ceramic mug set", "paid"],
                    ["#1045", "Notebook, dotted", "shipped"],
                  ].map(([id, name, state]) => (
                    <li key={id}>
                      <span className="tabular-nums">{id}</span>
                      <span className="truncate">{name}</span>
                      <span className={`stacks-state stacks-state-${state}`}>{state}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <pre className="stacks-code" aria-label="API code sample">
                <code>{`Route::get('/orders', function (Request $r) {
  return Order::query()
    ->with('items')
    ->whereDate('created_at', today())
    ->latest()
    ->paginate(20);
});`}</code>
              </pre>
            </div>
            <span aria-hidden="true" className="stacks-scan" />
          </div>

          {/* Ship: the pipeline and its log */}
          <div data-panel="ship" className="stacks-panel stacks-ship">
            <ol className="stacks-pipe" aria-label="Deploy pipeline">
              {["git push", "checks", "build", "pm2 reload", "200 OK"].map((step, i) => (
                <li key={step} style={{ "--i": i } as React.CSSProperties}>
                  <CheckCircle2 className="stacks-pipe-check" aria-hidden="true" />
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <pre className="stacks-log" data-ui aria-label="Deploy log, sample">
              <code>
                {[
                  ["$", "git push origin main", ""],
                  ["✓", "checks   lint, 212 tests", "38 s"],
                  ["✓", "build    next build", "1 m 04 s"],
                  ["✓", "deploy   pm2 reload api", "0 downtime"],
                  ["✓", "health   GET /up → 200 OK", "1.9 s"],
                ].map(([mark, text, time], i) => (
                  <span key={text} className="stacks-log-line" style={{ "--i": i } as React.CSSProperties}>
                    <span className={mark === "✓" ? "stacks-log-ok" : "stacks-log-prompt"}>{mark}</span> {text}
                    {time && <span className="stacks-log-time">{time}</span>}
                  </span>
                ))}
              </code>
            </pre>
          </div>

          {/* Measure: the monitoring panel */}
          <div data-panel="measure" className="stacks-panel stacks-metrics" data-ui aria-label="Monitoring panel with sample numbers">
            <Metric label="p95 latency" from="480 ms" to="120 ms" tone="down" path="M0 14 C 40 12, 60 30, 100 32 S 160 44, 220 46" />
            <Metric label="LCP" from="3.8 s" to="1.6 s" tone="down" path="M0 10 C 50 10, 70 26, 120 30 S 190 42, 220 44" />
            <Metric label="Error rate" from="0.3%" to="0.3%" tone="flat" path="M0 38 C 60 36, 120 38, 220 37" />
          </div>

          <ul className="stacks-captions" aria-label="What happens at each step">
            {processSteps.map((s, i) => (
              <li key={s.key} data-caption={i} className="stacks-caption">
                <strong>{s.caption.split(". ")[0]}.</strong> {s.caption.slice(s.caption.indexOf(". ") + 2)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function iconFile(key: string) {
  return { listen: "ear", think: "brain", build: "code", ship: "check", measure: "chart" }[key] ?? key;
}

// the icons made at 1x and 2x (the brain: scripts/think-icon.py); the others are single 192px renders
const AT_2X = new Set(["think"]);
function iconSrcSet(key: string, state: "" | "-active") {
  if (!AT_2X.has(key)) return undefined;
  const f = `/process/${iconFile(key)}${state}`;
  return `${f}.webp 1x, ${f}@2x.webp 2x`;
}

function Metric({ label, from, to, tone, path }: { label: string; from: string; to: string; tone: "down" | "flat"; path: string }) {
  return (
    <div className="stacks-metric">
      <p className="stacks-metric-label">{label}</p>
      <p className="stacks-metric-value">
        <span className="stacks-metric-from">{from}</span>
        <span aria-hidden="true"> → </span>
        <span className={tone === "down" ? "stacks-metric-good" : ""}>{to}</span>
      </p>
      <svg viewBox="0 0 220 56" className="stacks-metric-chart" aria-hidden="true" preserveAspectRatio="none">
        <path d={path} fill="none" stroke={tone === "down" ? "var(--blue)" : "var(--fg-muted)"} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}
