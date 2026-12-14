/**
 * The covers' own CSS, inlined in the head by app/layout.tsx as a plain <style> (not part of the
 * stylesheet, so it never waits for it): the very first paint of every full load is already the
 * blue stroke. Server only. Literal colours on purpose: it must not depend on the stylesheet's
 * custom properties having arrived.
 *
 * - .pt: the page transition's stroke (components/transition/run.ts), shown while it runs.
 * - .pt-first: the load cover (components/transition/FirstCover.tsx). Painted covered, the stroke
 *   draws itself away at once (120 ms in, 520 ms long: gone 640 ms after its style is first worked
 *   out, at or a little before the first paint), no script involved; it never takes clicks, and the
 *   whole cover is hidden at the end. Without JS there is no html.js (no cover); reduced motion: no
 *   cover.
 * - html.pt-leaving: a reload or a full navigation away has started (the layout's script, on
 *   beforeunload): the page being left is covered at once, so what shows between the old page and
 *   the new one's first paint is the cover, never the old page. A flat blue there, not the stroke:
 *   it looks the same (the stroke fully drawn covers the screen) and paints in one cheap frame.
 * - html.js:not(.pt-popped) is blue under the page (the body paints white over it), so a frame
 *   drawn before the body exists is blue too, not white.
 * - .pt-loader: the glasses on a small white sticker, bobbing in the middle of the blue while a
 *   load is under way (on the load cover until the stroke starts to move away). Every animation
 *   in the load cover must end: afterFirstCover (lib/motion/start-gate.ts) waits for all of them.
 *
 * The stroke is a path the size of the screen, pathLength 1 and dashed "1 1": dashoffset 1 draws
 * nothing, 0 the whole stroke, -1 nothing again (the stroke drawn away from its start).
 */
export const COVER_CSS = `
.pt,.pt-first{position:fixed;inset:0;z-index:400;display:none;overflow:hidden}
:is(.pt,.pt-first) svg{position:absolute;inset:0;width:100%;height:100%}
:is(.pt,.pt-first) path{fill:none;stroke:#1f3dff;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 1;stroke-dashoffset:1.002}
.pt[data-on]{display:block}
.pt-first-tall{display:none}
@media (max-aspect-ratio:999/1000){.pt-first-wide{display:none}.pt-first-tall{display:block}}
.pt-loader{position:absolute;top:50%;left:50%;display:flex;align-items:center;justify-content:center;width:clamp(6.75rem,17vmin,9rem);aspect-ratio:2.1;margin:-1.75rem 0 0;padding:0 1rem;box-sizing:border-box;border-radius:999px;background:#fff;box-shadow:0 .75rem 1.75rem rgb(6 14 80/.35),0 .125rem .25rem rgb(6 14 80/.25);translate:-50% -50%;rotate:-4deg;opacity:0;transition:opacity 150ms cubic-bezier(.2,.8,.2,1)}
:is(.pt,.pt-first) .pt-loader svg{position:static;display:block;width:100%;height:auto;overflow:visible}
:is(.pt,.pt-first) .pt-loader path{fill:none;stroke:#161616;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none;stroke-dashoffset:0;animation:none}
.pt[data-wait] .pt-loader{opacity:1;animation:pt-bob 900ms ease-in-out infinite alternate}
@keyframes pt-bob{from{transform:translateY(-6px) rotate(-3deg)}to{transform:translateY(6px) rotate(3deg)}}
@keyframes pt-away{to{stroke-dashoffset:-1.002}}
@keyframes pt-gone{to{visibility:hidden}}
@keyframes pt-out{to{opacity:0}}
@media (prefers-reduced-motion:no-preference){
html.js:not(.pt-popped){background:#1f3dff}
html.js .pt-first{display:block;pointer-events:none;animation:pt-gone 0s linear 640ms forwards}
.pt-first path{stroke-dashoffset:0;animation:pt-away 520ms cubic-bezier(.55,0,.25,1) 120ms forwards}
.pt-first .pt-loader{opacity:1;transition:none;animation:pt-bob 450ms ease-in-out,pt-out 140ms ease-in 120ms forwards}
html.pt-leaving .pt-first{display:block;visibility:visible;animation:none;background:#1f3dff}
html.pt-leaving .pt-first>svg{display:none}
html.pt-leaving .pt-first .pt-loader{opacity:1;animation:pt-bob 900ms ease-in-out infinite alternate}
}
`.replace(/\n/g, "");
