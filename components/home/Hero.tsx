import Link from "next/link";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { Portrait } from "@/components/hero/Portrait";
import { profile } from "@/content/site";

/**
 * Hero: the headline, one line of intro, two buttons, then the portrait: a head-and-shoulders
 * bust as an engraving in dots with 3D glasses (WebGL; a still of the same render until it starts). Server-rendered: the
 * headline is the LCP element and paints immediately; nothing here waits for the 3D.
 */
export function Hero() {
  return (
    <section id="hero" aria-labelledby="hero-title" className="container-page pt-6 text-center md:pt-10">
      <h1 id="hero-title" className="mx-auto max-w-[23ch] text-display">
        I build solid backends, <span className="dim">AI tools &amp; fast websites.</span>
      </h1>
      <p className="mx-auto mt-6 max-w-[44ch] text-lead text-fg-muted">
        {profile.jobTitle} in {profile.location.city}, {profile.location.country}. Laravel, Node.js, AI, AWS and Shopify. {profile.availability}.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <MagneticButton href="/contact">Start a project</MagneticButton>
        <Link href="/work" className="btn btn-ghost min-h-14 px-7 text-base">
          See the work
        </Link>
      </div>

      <div className="relative mx-auto mt-10 w-[min(100%,20rem)] md:mt-10 md:w-[22rem]">
        <Portrait />
        <p className="portrait-sticker sticker sticker-lime absolute top-[9%] right-[-2%] rotate-6 text-base [--tilt:6deg] sm:right-[-2%] sm:text-[1.0625rem]">
          Hi, I&apos;m {profile.firstName}
        </p>
        <p className="portrait-sticker sticker absolute bottom-[10%] left-[3%] h-auto max-w-[94%] -rotate-3 text-center whitespace-normal [--tilt:-3deg] [animation-delay:120ms] sm:left-[-6%] sm:max-w-none sm:whitespace-nowrap">
          {profile.name}, <span className="text-fg-muted">if we&apos;re being formal</span>
        </p>
      </div>
    </section>
  );
}
