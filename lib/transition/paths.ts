/**
 * The brush stroke of the page transition: one very thick line with round caps that loops across
 * the screen until it covers all of it. Each path is built for the real viewport (w x h, in px), so
 * the stroke keeps its width and the loops their shape at every size; the stroke is STROKE of the
 * shorter side. Four shapes, one picked at random per navigation:
 *
 *   0  looping passes from the top left: the line runs along the long side, writing big cursive
 *      loops as it goes, turns round off screen and comes back a band lower
 *   1  the same from the bottom right, loops the other way and spaced differently
 *   2  a spiral from the edges inwards
 *   3  looping passes from the bottom left, more loops in the middle bands
 *
 * Every point of the screen is within half a stroke of the line (scripts/check-transition-paths.mjs
 * measures it at the usual viewports), so a fully drawn stroke always covers the page.
 * Used by the transition runtime (lazy) and, at two fixed sizes, by the first-load cover in the
 * HTML (FirstCover.tsx).
 */

export const STROKE = 0.36;
export const SHAPES = 4;

type Pt = [number, number];

/**
 * Passes along the long side, one per band, turning round off screen. Each pass is nearly straight
 * (the bands alone cover the screen: the stroke is 1.44 bands wide) and throws big round loops on
 * the way, like a pen scribbling: `loops[k]` per band, toward the middle of the screen. Written as
 * SVG curves and arcs (a few dozen commands): the first-load cover is in the HTML twice (the markup
 * and the React payload), so every byte counts.
 */
function passesPath(w: number, h: number, loops: number[], flipX: boolean, flipY: boolean, wave: number): string {
  const wide = w >= h;
  const L = wide ? w : h;
  const S = wide ? h : w;
  const s = S * STROKE;
  const n = loops.length;
  const gap = S / n;
  const m = s * 0.7; // how far each pass runs past the screen edge before it turns
  const R = gap * 1.45; // loop radius: an open hole shows inside while the stroke draws
  const drift = R * 0.6; // each loop comes out a little ahead of where it went in
  // (u along the long side, v across it) to screen x y
  const P = (u: number, v: number) => {
    const a = Math.round(flipX ? L - u : u);
    const b = Math.round(flipY ? S - v : v);
    return wide ? `${a} ${b}` : `${b} ${a}`;
  };
  // a mirrored or transposed drawing turns its arcs the other way
  const mirrored = (Number(flipX) + Number(flipY) + Number(!wide)) % 2 === 1;
  const sweep = (positive: boolean) => (positive !== mirrored ? 1 : 0);
  const r = (x: number) => Math.round(x);
  const turnR = wide ? `${r(gap * 0.7)} ${r(gap / 2)}` : `${r(gap / 2)} ${r(gap * 0.7)}`;
  let d = "";
  for (let k = 0; k < n; k++) {
    const dir = k % 2 === 0 ? 1 : -1;
    const v0 = gap * (k + 0.5);
    const up = k < n / 2 ? 1 : -1; // loops lean toward the middle (down in the top bands)
    const start = dir > 0 ? -m : L + m;
    const end = dir > 0 ? L + m : -m;
    if (k === 0) d += `M${P(start, v0)}`;
    const stops = Array.from({ length: loops[k] }, (_, i) => (L * (i + 0.5 + (k % 2 ? 0.18 : -0.12))) / loops[k]).map((a) => (dir > 0 ? a : L - a));
    let cur = start;
    let bow = 1;
    for (const lu of stops) {
      d += `Q${P((cur + lu) / 2, v0 + gap * wave * bow)} ${P(lu, v0)}`;
      bow = -bow;
      const sw = sweep(dir * up > 0);
      d += `A${r(R)} ${r(R)} 0 0 ${sw} ${P(lu + (dir * drift) / 2, v0 + up * 2 * R)}A${r(R)} ${r(R)} 0 0 ${sw} ${P(lu + dir * drift, v0)}`;
      cur = lu + dir * drift;
    }
    d += `Q${P((cur + end) / 2, v0 + gap * wave * bow)} ${P(end, v0)}`;
    // turn round off screen, to the next band
    if (k < n - 1) d += `A${turnR} 0 0 ${sweep(dir > 0)} ${P(end, v0 + gap)}`;
  }
  return d;
}

/** A spiral from past the corners to the middle, in rounded-rectangle turns, then across the middle. */
function spiral(L: number, S: number): Pt[] {
  const s = S * STROKE;
  const step = s * 0.75; // the turns overlap: the inside of each turn meets the outside of the next
  const out: Pt[] = [];
  const cu = L / 2;
  const cv = S / 2;
  const pow = 4; // a superellipse: straight sides, round corners
  const f = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 2 / pow);
  const corner = Math.pow(Math.SQRT1_2, 2 / pow); // where the turn passes the diagonal
  // the first turn passes outside the corners, still at the last one it reaches (bottom left, after
  // seven eighths of the turn), so it starts that much further out
  let hu = L / 2 / corner + s * 0.1 + step * 0.9;
  let hv = S / 2 / corner + s * 0.1 + step * 0.9;
  const n = 240;
  while (hv > step * 0.5) {
    for (let i = 0; i < n; i++) {
      const t = Math.PI + (i / n) * Math.PI * 2; // from the left, over the top
      const g = i / n; // closing in steadily, one step per turn
      out.push([cu + (hu - step * g) * f(Math.cos(t)), cv + (hv - step * g) * f(Math.sin(t))]);
    }
    hu -= step;
    hv -= step;
  }
  // and straight through the middle, so nothing is left inside the last turn
  out.push([cu - hu, cv], [cu + hu + s * 0.2, cv]);
  return out;
}

/** The spiral's points in screen px (x right, y down). */
function spiralPoints(w: number, h: number): Pt[] {
  const wide = w >= h;
  const pts = spiral(wide ? w : h, wide ? h : w);
  return wide ? pts : pts.map(([u, v]) => [v, u]);
}

/** Drops the points a line can do without (Ramer-Douglas-Peucker), to within `tol` px. */
function simplify(pts: Pt[], tol: number): Pt[] {
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    const [ax, ay] = pts[i];
    const [bx, by] = pts[j];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let far = -1;
    let at = -1;
    for (let k = i + 1; k < j; k++) {
      const d = Math.abs((pts[k][0] - ax) * dy - (pts[k][1] - ay) * dx) / len;
      if (d > far) {
        far = d;
        at = k;
      }
    }
    if (far > tol) {
      keep[at] = 1;
      stack.push([i, at], [at, j]);
    }
  }
  return pts.filter((_, k) => keep[k]);
}

/** The shape as an SVG path in screen px. */
export function shapePath(shape: number, w: number, h: number): string {
  switch (shape % SHAPES) {
    case 0:
      return passesPath(w, h, [2, 1, 2, 1], false, false, 0.06);
    case 1:
      return passesPath(w, h, [1, 2, 1, 2], true, true, 0.08);
    case 2: {
      // the spiral as a line through its points, simplified to within 1.5 px (nothing next to a
      // stroke this wide)
      const pts = simplify(spiralPoints(w, h), 1.5);
      return "M" + pts.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join("L");
    }
    default:
      return passesPath(w, h, [1, 2, 2, 1], false, true, 0.05);
  }
}

/** A fixed-size stroke for the first-load cover (FirstCover.tsx), sliced to the viewport by CSS. */
export function coverFor(w: number, h: number) {
  return { w, h, stroke: Math.round(Math.min(w, h) * STROKE), d: shapePath(0, w, h) };
}

/** The first-load cover's two boxes: wide screens and tall ones. */
export const COVER_BOXES = { wide: [1600, 1000], tall: [1000, 2000] } as const;
