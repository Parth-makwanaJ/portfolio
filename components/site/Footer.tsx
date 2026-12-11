import Link from "next/link";
import { BackToTop } from "@/components/site/BackToTop";
import { LocalTime } from "@/components/site/LocalTime";
import { contact, profile, socials } from "@/content/site";
import { publicLinks } from "@/lib/env";

/**
 * The close of every page: a full blue field. Where Parth is and what time it is there (live),
 * the ways to reach him as stickers, then the name at the full width of the page.
 */
export function Footer() {
  const year = new Date().getFullYear();
  const sticker =
    "sticker h-11 px-4 transition-transform duration-(--dur-fast) ease-brand hover:-translate-y-0.5 focus-visible:outline-white";
  return (
    <footer className="relative z-10 mt-(--section-space) overflow-hidden rounded-t-[2rem] bg-blue text-on-blue">
      <div className="container-page pt-16 md:pt-24">
        <div className="grid gap-12 md:grid-cols-12 md:items-start">
          <h2 className="font-display text-h2 md:col-span-6">
            Based in {profile.location.city}. <span className="text-white/70">Working on your clock.</span>
          </h2>
          <div className="md:col-span-6 md:pt-2">
            <LocalTime
              city={profile.location.city}
              timeZone="Asia/Kolkata"
              note={profile.availability}
            />
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 md:mt-20">
          <ul className="flex flex-wrap gap-3">
            <li>
              <a href={`mailto:${contact.email}`} className={sticker}>
                Email ↗
              </a>
            </li>
            {publicLinks.whatsapp && (
              <li>
                <a href={publicLinks.whatsapp} target="_blank" rel="noopener noreferrer" className={sticker}>
                  WhatsApp ↗
                </a>
              </li>
            )}
            {socials.map((s) => (
              <li key={s.name}>
                <a href={s.href} target="_blank" rel="noopener noreferrer me" className={sticker}>
                  {s.name} ↗
                </a>
              </li>
            ))}
            <li>
              <a href={profile.resume} download className={sticker}>
                Resume (PDF)
              </a>
            </li>
          </ul>
          <BackToTop className={sticker} />
        </div>

        {/* The name at exactly the container's width: SVG text stretched to the viewBox (textLength),
            so it fits at every width, with any font scaling, and before the display face loads.
            The viewBox ratio is the name's natural width / font size in Bricolage 800 (6.4). */}
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 1000 118"
          preserveAspectRatio="none"
          className="footer-name mt-10 md:mt-14"
        >
          <text x="0" y="116" fontSize="156" textLength="1000" lengthAdjust="spacingAndGlyphs">
            {profile.name}
          </text>
        </svg>
      </div>

      <div className="border-t border-white/25">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-small text-white/80">
          <p className="py-2">
            © {year} {profile.name}
          </p>
          <nav aria-label="Footer">
            <ul className="flex flex-wrap gap-x-5 gap-y-2">
              <li><Link href="/services" className="inline-flex min-h-11 items-center hover:text-white">Services</Link></li>
              <li><Link href="/work" className="inline-flex min-h-11 items-center hover:text-white">Work</Link></li>
              <li><Link href="/about" className="inline-flex min-h-11 items-center hover:text-white">About</Link></li>
              <li><Link href="/contact" className="inline-flex min-h-11 items-center hover:text-white">Contact</Link></li>
            </ul>
          </nav>
          <p>Backend · AI · AWS · Laravel · Node.js · Shopify</p>
        </div>
      </div>
    </footer>
  );
}
