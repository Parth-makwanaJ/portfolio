# Design decisions

Light, bold, playful and precise: a white page, near-black ink, a heavy grotesque for headlines, and "sticker" chrome (pills and cards with a hard black outline and a 2px offset shadow). The home page opens with the portrait drawn in dots, a WebGL point cloud with real depth that turns towards the pointer. Decided December 2026 (redesign v3, modelled on deckerj.com, replacing the dark particle direction of v2). Change a decision here before changing it in code.

## Product

- **Audience:** business owners and startup founders deciding whether to hire Parth. Not recruiters.
- **Mode:** persuade. One action: start a project.
- **Voice:** plain, specific, short sentences. No buzzwords. No invented facts (see `content/site.ts`). Interface fragments on the service cards are demos with sample numbers and say so.

## Tokens (all in `app/globals.css`)

| Decision | Value | Why |
|---|---|---|
| Theme | Light only | The reference look is white paper with stickers on it |
| Background | `#FFFFFF`, card fill `#F4F4F1`, inset `#E9E9E5` | Surfaces step by tone, never by shadow |
| Text | `#141414` (17.4:1); muted `#6E6E69` (5.1:1) | Both pass WCAG AA on white and on the card fill |
| Outline | `#141414` at 1.5px, plus a `2px 2px 0` hard shadow | The sticker: the one ornament the site has. Cards use a quiet `#E2E2DD` outline instead |
| Accents | Blue `#1F3DFF` (primary action, focus, the glasses, the footer), lime `#AADF37` (done / good, the closing card), pink `#EF2583` (attention) | One job each. `--signal` maps to blue |
| Type | Bricolage Grotesque 800 for display and headings (variable instance cut to 600–800, display optical size); Geist 400/500 for text | Heavy, characterful headlines over a clean text face. Self-hosted in `public/fonts`, subset to the characters the site uses, woff2 only, `font-display: swap`; only Bricolage is preloaded |
| Display size | Up to 84px, line height 1.0, tracking -0.035em; the second phrase of a headline is often muted (`.dim`) | |
| Shape | 999px pills; 24px cards; 14px inner frames | |
| Motion | Hover 100ms, UI 200ms, page 300ms, heading reveal 600ms with a 70ms stagger per line, card entrances 700ms with an 80ms stagger; ease-out `cubic-bezier(.22,1,.36,1)`, a small spring for stickers | Transform and opacity only |

## The portrait (`components/hero`)

- Source: `public/portrait/portrait.bin` and `portrait.json`, built offline from a photograph by `scripts/portrait.py` (MediaPipe segmentation and face landmarks, Depth Anything V2 for the depth, a contrast-tuned greyscale dithered into about 32k dots; 6 bytes a point, 172 KB gzipped). The bust is cropped head-and-shoulders, the far shoulder mirrored where the hand was, and it dissolves into scattered dots at the bottom. `portrait-still.webp` is the same dots and the glasses drawn as an image, in the HTML, so the hero is complete without JavaScript, without WebGL and before the scene starts.
- The scene is plain three.js in its own lazy chunk (`portrait-scene.ts`), loaded by the start gate (desktop: idle after load or the first input; phones: the first touch or scroll). One `Points` draw call for the dots (size and ink from each dot's tone) plus the glasses: frame, rivets and lenses built procedurally to the real pair's measurements (52 mm lenses, 18 mm bridge, keyhole bridge, hinge rivets), scaled by the pupillary distance and anchored on the nose bridge at the head's pose from the landmarks. Clear acetate is a transmissive physical material lit by a room environment (a standard material on phones); the lenses carry a light brand-blue tint whose strength is the `LENS_TINT` constant (0 turns it off). Six draw calls on desktop, five on phones.
- Motion: the dots fly in from a cloud over the whole page (1.7 s, skipped on phones), then the glasses grow out of the nose bridge; the bust turns towards the pointer anywhere on the page (±12° yaw, ±6° pitch, damped) and breathes a little while idle. Reduced motion or no WebGL 2: the still only.
- Budget: pixel ratio capped at 2 (1.5 on phones); the loop runs only while the portrait is on screen and the tab is visible; the renderer is disposed on navigation.

## Motion system (`lib/motion/runtime.ts`)

- One scroll system: Lenis (desktop, `pointer: fine`) driven by GSAP's ticker and synced to ScrollTrigger. Touch devices keep native scrolling.
- Section h2s carry `data-reveal`: SplitText masks the lines and they rise as the heading enters. Card rows carry `data-rise`: the cards come in one after another. Elements already on screen are never hidden.
- The process line draws itself along the five steps (across on screens from 768px, down on phones) and lights each marker as it passes.
- Custom cursor on desktop only: a dot plus a ring that grows into a blue "View" over projects (`data-cursor="view"`).
- Reduced motion: no Lenis, no cursor, no movement; headings fade in over 150ms.

## Components

- Header: three floating stickers (mark, navigation, email with a Copy button). Nothing behind them. On phones: mark and a Menu sticker.
- Project screenshots always sit in `ProjectFrame`: a small browser window (three dots, the site's address) at 2:1, image at its own ratio.
- Service cards carry an interface fragment (`components/home/fragments.tsx`, `data-ui`): an order going out, an API log, a speed score, an SEO check. Sample data, labelled as such.
- The work section ends with every project as a sticker on a dotted field, each a link to its case study.
- Footer: a full blue field with a live clock for Ahmedabad and one for the visitor (the one live, personal thing on the page), the contact stickers and the name at the full page width.
- Page titles (h1) are never animated; they are often the LCP element.

## Performance rules

- Home JavaScript before first paint under 150 KB gzipped (142 KB after v3, polyfills excluded as they are `nomodule`). The portrait scene and the motion runtime are separate lazy chunks.
- Client components never import `content/site.ts` (pass data as props) and never use `cn()` (use `cx()`), to keep content and tailwind-merge out of the browser bundle.
- CSS is inlined. next/font is not used: with this build its font manifest came out empty, so it never emitted preloads.
