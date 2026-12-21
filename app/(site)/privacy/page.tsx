import { pageMetadata } from "@/lib/seo";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { contact, imageCdn, site } from "@/content/site";

export const metadata = pageMetadata({
  title: "Privacy policy",
  description:
    "What parthdev.co.in collects and why: the contact form, server logs, images from another server and Google AdSense advertising cookies.",
  path: "/privacy",
});

/** Change this date whenever the policy below changes. */
const UPDATED = { iso: "2026-12-21", label: "21 December 2026" };

const domain = new URL(site.url).host;
const imageHost = new URL(imageCdn.resizer).host;

function A({ href, children }: { href: string; children: React.ReactNode }) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      className="link-line break-words"
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {children}
    </a>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-rule pt-8">
      <h2 id={id} className="font-display text-h3">
        {title}
      </h2>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  const email = <A href={`mailto:${contact.email}`}>{contact.email}</A>;
  return (
    <>
      <Breadcrumbs items={[{ name: "Privacy policy", href: "/privacy" }]} />

      <article className="container-page pt-12 pb-(--section-space) md:pt-20">
        <header className="max-w-[68ch]">
          <p className="sticker w-fit">Privacy</p>
          <h1 className="mt-5 text-h1">Privacy policy</h1>
          <p className="mt-5 text-fg-muted">
            Last updated <time dateTime={UPDATED.iso}>{UPDATED.label}</time>
          </p>
          <p className="mt-8 text-lead">
            This is the personal website of {site.name}, a developer in Ahmedabad, India, at {domain}. This page
            explains what information the site collects, why, and what happens to it. If anything here is unclear,
            email me at {email}.
          </p>
        </header>

        <div className="mt-14 max-w-[68ch] space-y-12 md:mt-20">
          <Section id="collect" title="What I collect">
            <p>
              <strong>When you send the contact form:</strong> your name, your email address, the project type and
              budget you choose, and your message. The form sends them to me as an email, through the email service
              Resend. I use them only to reply to you and to talk about your project. They are not added to a mailing
              list, and I never sell or share them.
            </p>
            <p>
              <strong>When you email me:</strong> your email address and what you write.
            </p>
            <p>
              <strong>Nothing else from you.</strong> The site has no accounts or sign-up, no analytics or tracking
              scripts, sets no cookies of its own and stores nothing in your browser.
            </p>
          </Section>

          <Section id="logs" title="Server logs">
            <p>
              The site is hosted on Amazon Web Services. Like most web servers, it can record standard details of
              each request, such as the IP address, the browser, the page asked for and the time, to keep the site
              running and secure. I do not use these details to identify visitors.
            </p>
          </Section>

          <Section id="third-party" title="Images, videos and fonts">
            <p>
              The project images are loaded from an image service at {imageHost}, and the videos on the WINSTEEL
              client page from epapercdn.sandesh.com. When your browser fetches them, those servers receive your IP
              address and browser details, as any web server does. The fonts are served from this site itself.
            </p>
          </Section>

          <Section id="ads" title="Advertising and cookies (Google AdSense)">
            <p>This site uses Google AdSense to show ads. When ads are shown:</p>
            <ul className="list-disc space-y-3 pl-6">
              <li>
                Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this
                website and to other websites.
              </li>
              <li>
                Google&apos;s use of advertising cookies lets it and its partners serve ads to you based on your
                visits to this site and to other sites on the internet.
              </li>
              <li>
                You can turn off personalised advertising in Google&apos;s{" "}
                <A href="https://adssettings.google.com">Ads Settings</A>, or turn off some third-party vendors&apos;
                cookies for personalised advertising at <A href="https://www.aboutads.info/choices">aboutads.info</A>.
              </li>
            </ul>
            <p>
              Read how Google uses information from sites that use its services in{" "}
              <A href="https://policies.google.com/technologies/partner-sites">
                How Google uses information from sites or apps that use our services
              </A>
              , and how it uses cookies in advertising in{" "}
              <A href="https://policies.google.com/technologies/ads">Advertising</A>.
            </p>
          </Section>

          <Section id="links" title="Links to other sites">
            <p>
              The site links to other websites, such as WhatsApp, LinkedIn, GitHub and the sites of projects I have
              worked on. Those sites have their own privacy policies, which apply once you leave this one.
            </p>
          </Section>

          <Section id="keep" title="How long I keep it">
            <p>
              Messages from the contact form and email stay in my inbox for as long as I need them to reply and to
              keep a record of our conversation. You can ask me to delete them at any time.
            </p>
          </Section>

          <Section id="rights" title="Your choices">
            <p>
              You can ask me what information I have about you, ask me to correct it, or ask me to delete it. Email{" "}
              {email} and I will do it as soon as I can.
            </p>
          </Section>

          <Section id="children" title="Children">
            <p>This site is not aimed at children, and I do not knowingly collect information from them.</p>
          </Section>

          <Section id="changes" title="Changes to this policy">
            <p>
              If this policy changes, the new version will be on this page, with the date at the top updated.
            </p>
          </Section>
        </div>
      </article>
    </>
  );
}
