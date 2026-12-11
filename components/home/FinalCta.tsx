import { MagneticButton } from "@/components/motion/MagneticButton";
import { contact, profile } from "@/content/site";
import { publicLinks } from "@/lib/env";

/** Closing call to action: a lime card with the question, the button and the other ways in. */
export function FinalCta() {
  return (
    <section id="contact" aria-labelledby="cta-title" className="container-page">
      <div className="rounded-[var(--radius-card)] bg-lime px-6 py-12 text-on-lime sm:px-10 md:px-14 md:py-16">
        <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between md:gap-12">
          <div>
            <p className="sticker w-fit">Contact</p>
            <h2 id="cta-title" data-reveal className="mt-6 max-w-[12ch] text-h1">
              Have a project in mind?
            </h2>
            <p className="mt-5 max-w-[40ch] text-lead">Tell me what you need, and I will reply with questions or a plan.</p>
          </div>
          <div className="flex flex-col gap-4 md:items-end">
            <MagneticButton href="/contact" className="w-fit">
              Start a project
            </MagneticButton>
            <p className="flex flex-wrap items-center gap-x-4 text-small md:justify-end">
              <a href={`mailto:${contact.email}`} className="inline-flex min-h-11 items-center link-line">
                {contact.email}
              </a>
              {publicLinks.whatsapp && (
                <a href={publicLinks.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center link-line">
                  WhatsApp
                </a>
              )}
              {publicLinks.booking && (
                <a href={publicLinks.booking} target="_blank" rel="noopener noreferrer" className="link-line">
                  Book a call
                </a>
              )}
            </p>
            <p className="text-small opacity-80">{profile.availability}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
