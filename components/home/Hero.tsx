import Link from "next/link";
import { Hand } from "lucide-react";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { Portrait } from "@/components/hero/Portrait";
import { GLASSES_SPRITE as G } from "@/components/hero/glasses-sprite";
import { profile } from "@/content/site";

/**
 * Hero: the headline, one line of intro, two buttons, then the portrait: a head-and-shoulders
 * bust as an engraving in dots wearing my glasses in 3D (WebGL; a still of the same dots until
 * it starts). Server-rendered: the headline is the LCP element and paints immediately; nothing
 * here waits for the 3D.
 *
 * Around the bust: the "Hi, I'm Parth" sticker with a waving hand, a handwritten note with an
 * arrow that draws itself, and faint code words drifting behind everything (the motion runtime
 * moves them with the scroll). Phones get their own, tighter composition: a smaller headline and
 * subline, the buttons side by side, a larger bust that starts in the first screen, the sticker and
 * the note above the head, and five smaller code words in the free space beside the face.
 *
 * The text's measures are in em, not ch: ch is the width of the font's zero, so with the fallback
 * font (before the web fonts arrive) a ch-wide box changes width and the text rewraps, moving the
 * bust. In em the box is the same in both, and the fallback faces (globals.css) are tuned to wrap
 * like the web fonts.
 *
 * The glasses are also in the page as a picture (public/images/glasses/glasses-front.webp, the
 * cutout of the real pair, the same picture the 3D frame wears), placed exactly over the live ones. It is what lifts off the face
 * as the page scrolls and lands next to the "Many stacks" heading (lib/motion/runtime.ts,
 * heroLift()); while the 3D scene is live and the page is at the top, the scene draws the glasses
 * and the picture is hidden. Without WebGL the picture is the glasses.
 */

const words: [string, number, number, number, number][] = [
  // text, x %, y %, size rem, drift factor (parallax)
  ["php artisan", 6, 58, 1.1, 0.12],
  ["git push", 14, 82, 0.9, 0.2],
  ["SELECT *", 86, 54, 1.05, 0.16],
  ["redis hit", 76, 90, 0.85, 0.26],
  ["p95 120ms", 3, 72, 0.8, 0.3],
  ["200 OK", 90, 74, 0.95, 0.1],
  ["pm2 reload", 22, 64, 0.8, 0.22],
  ["#2440ff", 72, 66, 0.85, 0.18],
];

/** Phones: placed in the portrait's box (x %, y % of the box), beside the face and never on it. */
const phoneWords: [string, number, number][] = [
  ["SELECT *", -3, 31],
  ["git push", -2, 52],
  ["redis hit", -1, 70],
  ["pm2 reload", 82, 47],
  ["200 OK", 86, 63],
];

export function Hero() {
  // the scroll runtime pins the hero inside this, its own spacer (runtime.ts heroLift), so the hero
  // never moves in the DOM: moving it would restart its entrances and the load pop-in
  return (
    <div data-hero-spacer>
      <section id="hero" data-hero aria-labelledby="hero-title" className="hero container-page relative pt-2 text-center sm:pt-6 md:pt-10">
        <ul aria-hidden="true" className="hero-words">
          {words.map(([text, x, y, size, drift], i) => (
            <li
              key={text}
              data-word
              data-drift={drift}
              style={{ "--x": `${x}%`, "--y": `${y}%`, "--s": `${size}rem`, "--i": i } as React.CSSProperties}
            >
              {text}
            </li>
          ))}
        </ul>

        <h1 id="hero-title" className="hero-title relative mx-auto max-w-[13.662em] text-display">
          I build solid backends, <span className="dim">AI tools &amp; fast websites.</span>
        </h1>
        <p className="hero-lead relative mx-auto mt-3 max-w-[29.172em] text-lead text-fg-muted sm:mt-6">
          {profile.jobTitle} in {profile.location.city}, {profile.location.country}.<span className="hero-stack"> Laravel, Node.js, AI, AWS and Shopify.</span>{" "}
          {profile.availability}.
        </p>
        <div className="hero-ctas relative mt-5 flex flex-row flex-wrap items-center justify-center gap-3 sm:mt-8">
          <MagneticButton href="/contact">Start a project</MagneticButton>
          <Link href="/work" className="btn btn-ghost min-h-14 px-7 text-base">
            See the work
          </Link>
        </div>

        <div data-portrait-wrap className="portrait-wrap relative mx-auto mt-2 w-[min(100%,23rem)] sm:mt-10 sm:w-[min(100%,20rem)] md:w-[22rem]">
          {/* phones: a few code words in the free space beside the face (the runtime fades them with the stickers) */}
          <ul aria-hidden="true" className="hero-words-phone">
            {phoneWords.map(([text, x, y], i) => (
              <li key={text} style={{ "--x": `${x}%`, "--y": `${y}%`, "--i": i } as React.CSSProperties}>
                {text}
              </li>
            ))}
          </ul>
          <div data-portrait-view className="portrait-view">
            <Portrait />
          </div>

          {/* the shadow the glasses cast on the face as they lift (the runtime fades it in) */}
          <span data-hero-shadow aria-hidden="true" className="hero-glasses-shadow" style={{ left: `${G.x * 100}%`, top: `${(G.y + G.h * 0.2) * 100}%`, width: `${G.w * 100}%` }} />
          {/* eslint-disable-next-line @next/next/no-img-element -- a local still; the custom loader is for the CDN */}
          <img
            data-hero-glasses
            src="/images/glasses/glasses-front.webp"
            srcSet="/images/glasses/glasses-front@2x.webp 2x"
            alt=""
            width={480}
            height={G.px[1]}
            decoding="async"
            className="hero-glasses"
            style={{ left: `${G.x * 100}%`, top: `${G.y * 100}%`, width: `${G.w * 100}%` }}
          />

          <p className="portrait-sticker sticker sticker-lime absolute top-[9%] right-[-2%] rotate-6 gap-2 pr-2.5 text-base [--tilt:6deg] sm:right-[-4%] sm:text-[1.0625rem]">
            Hi, I&apos;m {profile.firstName}
            <Hand aria-hidden="true" className="hero-hand size-6 text-blue" strokeWidth={2.25} />
          </p>

          {/* the handwritten note, with an arrow that draws itself after the stickers have landed */}
          <p className="hero-note absolute top-[54%] left-[-4%] w-[8.25rem] text-left md:top-[46%] md:left-[-50%] md:w-[13.5rem]">
            <span className="block">{profile.name},</span>
            <span className="block pl-[1.2em]">for the paperwork</span>
            <svg aria-hidden="true" viewBox="0 0 120 60" className="hero-arrow">
              <path className="hero-arrow-line" pathLength={1} d="M6 6 C 22 44, 60 58, 112 30" />
              <path className="hero-arrow-head" pathLength={1} d="M98 18 L113 30 L97 40" />
            </svg>
          </p>
        </div>
      </section>
    </div>
  );
}
