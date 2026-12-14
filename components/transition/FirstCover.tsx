import { GLASSES_MARK } from "@/components/transition/glasses-mark";
import { FIRST_COVERS } from "@/lib/transition/first-cover";

/**
 * The load cover: every full page load (a reload, a direct visit to any URL) starts under the blue
 * brush stroke, which draws itself away to reveal the page, whose headline, stickers and images
 * then pop in (globals.css, .pt-first and .pt-pop). Plain HTML and CSS in the first paint, no
 * script to wait for; only shown with JS on (html.js) and never with reduced motion. Client
 * navigations use the page transition instead (run.ts). One stroke for wide screens, one for
 * tall ones, each sliced to the viewport (scaled to cover it, never squashed). It is position:
 * fixed and never takes pointer events, so it moves nothing and blocks nothing. Its CSS is inlined
 * in the head (lib/transition/cover-css.ts), so the first paint is already blue. My glasses (the real
 * frame's silhouette as inline SVG, scripts/glasses-icon.py, so they are there in the first paint)
 * sit on a white sticker in the middle while the page loads, and again over the page being left
 * when a reload or a full navigation starts (html.pt-leaving).
 */
export function FirstCover() {
  return (
    <div className="pt-first" aria-hidden="true">
      {(["wide", "tall"] as const).map((k) => {
        const c = FIRST_COVERS[k];
        return (
          <svg key={k} className={`pt-first-${k}`} viewBox={`0 0 ${c.w} ${c.h}`} preserveAspectRatio="xMidYMid slice">
            <path d={c.d} pathLength={1} strokeWidth={c.stroke} />
          </svg>
        );
      })}
      <span className="pt-loader">
        <svg viewBox={GLASSES_MARK.viewBox}>
          <path d={GLASSES_MARK.d} fillRule="evenodd" />
        </svg>
      </span>
    </div>
  );
}
