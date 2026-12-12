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
 * arrow that draws itself, and faint code words drifting behind everything (desktop only; the
 * motion runtime moves them with the scroll).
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

export function Hero() {
  return (
    <section id="hero" data-hero aria-labelledby="hero-title" className="container-page relative pt-6 text-center md:pt-10">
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

      <h1 id="hero-title" className="relative mx-auto max-w-[23ch] text-display">
        I build solid backends, <span className="dim">AI tools &amp; fast websites.</span>
      </h1>
      <p className="relative mx-auto mt-6 max-w-[44ch] text-lead text-fg-muted">
        {profile.jobTitle} in {profile.location.city}, {profile.location.country}. Laravel, Node.js, AI, AWS and Shopify. {profile.availability}.
      </p>
      <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <MagneticButton href="/contact">Start a project</MagneticButton>
        <Link href="/work" className="btn btn-ghost min-h-14 px-7 text-base">
          See the work
        </Link>
      </div>

      <div data-portrait-wrap className="portrait-wrap relative mx-auto mt-10 w-[min(100%,20rem)] md:mt-10 md:w-[22rem]">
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
  );
}
