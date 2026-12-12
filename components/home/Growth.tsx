import { journeyStages } from "@/content/site";

/**
 * Conversion, end to end: a line chart over the six stages of a buying journey. The blue line is
 * a store with speed, trust and a working checkout; the dashed grey one leaks at every step and
 * drops hard at checkout. The lines draw and the pill pops as the chart scrolls into view
 * (lib/motion/runtime.ts, growth()); without JavaScript they are complete. On phones the chart
 * scrolls sideways inside its card. The numbers are a sample journey and the chart says so.
 */

const W = 1000;
const H = 360;
const PAD_X = 60;
const TOP = 36;
const BOTTOM = 300;

function x(i: number) {
  return PAD_X + (i * (W - PAD_X * 2)) / (journeyStages.length - 1);
}
function y(v: number) {
  return TOP + ((100 - v) / 100) * (BOTTOM - TOP);
}
/** A smooth line through the points (Catmull-Rom as cubic Béziers). */
function smooth(pts: [number, number][]) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)}, ${c2[0].toFixed(1)} ${c2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

export function Growth() {
  const fixed = journeyStages.map((s, i) => [x(i), y(s.fixed)] as [number, number]);
  const leaky = journeyStages.map((s, i) => [x(i), y(s.leaky)] as [number, number]);
  const fixedPath = smooth(fixed);
  const leakyPath = smooth(leaky);
  const area = `${fixedPath} L${fixed[fixed.length - 1][0]} ${BOTTOM} L${fixed[0][0]} ${BOTTOM} Z`;
  const drop = leaky[4]; // the checkout stage

  return (
    <section id="growth" aria-labelledby="growth-title" className="pb-(--section-space)">
      <div className="container-page grid gap-6 md:grid-cols-12 md:items-end md:gap-(--grid-gap)">
        <div className="md:col-span-7">
          <p className="sticker w-fit">Growth</p>
          <h2 id="growth-title" data-reveal className="mt-6 max-w-[14ch] text-h2">
            Conversion, <span className="dim">end to end.</span>
          </h2>
        </div>
        <p className="max-w-[40ch] text-lead text-fg-muted md:col-span-5 md:justify-self-end">
          Speed, trust and a checkout that just works decide who buys. Most stores lose people one stage at a time, and a slow checkout loses the most.
        </p>
      </div>

      <div data-growth className="container-page mt-10 md:mt-14">
        <div className="card relative overflow-hidden">
          <div className="growth-scroll">
            <div className="growth-inner">
              <svg viewBox={`0 0 ${W} ${H}`} className="growth-chart" role="img" aria-labelledby="growth-chart-title growth-chart-desc">
                <title id="growth-chart-title">Share of visitors still in the journey at each stage, sample numbers</title>
                <desc id="growth-chart-desc">
                  A fixed store keeps {journeyStages[5].fixed}% of visitors to delivery. A leaky store drops to {journeyStages[5].leaky}%, with the steepest fall at checkout.
                </desc>
                <defs>
                  <linearGradient id="growth-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor="var(--blue)" stopOpacity="0.22" />
                    <stop offset="1" stopColor="var(--blue)" stopOpacity="0" />
                  </linearGradient>
                  <clipPath id="growth-clip">
                    <rect data-clip x="0" y="0" width={W} height={H} />
                  </clipPath>
                </defs>
                {journeyStages.map((s, i) => (
                  <line key={s.n} x1={x(i)} x2={x(i)} y1={TOP - 10} y2={BOTTOM} stroke="var(--rule)" strokeWidth="1" />
                ))}
                <g clipPath="url(#growth-clip)">
                  <path data-area d={area} fill="url(#growth-fill)" />
                  <path data-line="leaky" d={leakyPath} fill="none" stroke="var(--fg-muted)" strokeWidth="3" strokeLinecap="round" strokeDasharray="10 12" />
                  <path data-line="fixed" d={fixedPath} fill="none" stroke="var(--blue)" strokeWidth="4" strokeLinecap="round" />
                </g>
                {fixed.map(([cx, cy], i) => (
                  <circle key={journeyStages[i].n} data-dot cx={cx} cy={cy} r="6" fill="var(--bg)" stroke="var(--blue)" strokeWidth="3" />
                ))}
                <circle data-dot cx={drop[0]} cy={drop[1]} r="7" fill="var(--pink)" />
                {/* the leader from the pill to the drop */}
                <path data-leader d={`M${drop[0] - 150} ${drop[1] - 92} C ${drop[0] - 90} ${drop[1] - 92}, ${drop[0] - 40} ${drop[1] - 60}, ${drop[0] - 8} ${drop[1] - 10}`} fill="none" stroke="var(--pink)" strokeWidth="2" strokeDasharray="5 6" />
                <text x={x(0) + 12} y={y(journeyStages[0].fixed) - 14} fontFamily="var(--font-sans)" fontSize="15" fontWeight="500" fill="var(--blue)">
                  fixed
                </text>
                <text x={x(1) + 12} y={y(journeyStages[1].leaky) + 26} fontFamily="var(--font-sans)" fontSize="15" fontWeight="500" fill="var(--fg-muted)">
                  leaky
                </text>
              </svg>
              <span data-pop className="growth-pill sticker sticker-pink" style={{ left: `${((drop[0] - 150) / W) * 100}%`, top: `${((drop[1] - 92) / H) * 100}%` }}>
                slow checkout loses them here
              </span>
              <ol className="growth-stages" aria-label="Stages">
                {journeyStages.map((s) => (
                  <li key={s.n}>
                    <span className="growth-stage-n">
                      {s.n} · {s.name}
                    </span>
                    <span className="growth-stage-q">“{s.question}”</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
          <p className="growth-sample">sample journey · sample numbers</p>
        </div>
      </div>
    </section>
  );
}
