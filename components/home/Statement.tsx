import { experience } from "@/content/site";

/**
 * One sentence on what Parth does, with the three things stuck on it like stickers, then where
 * he works now and worked before (from content/site.ts; nothing invented).
 */
export function Statement() {
  const [now, ...before] = experience;
  return (
    <section aria-labelledby="statement-title" className="container-page section-space text-center">
      <h2 id="statement-title" className="sr-only">
        What I do
      </h2>
      <p data-reveal className="mx-auto max-w-[24ch] font-display text-statement font-extrabold">
        I build <span className="pill-word bg-lime text-on-lime [--tilt:-2deg]">Shopify</span> stores, write{" "}
        <span className="pill-word bg-blue text-on-blue [--tilt:1.5deg]">Laravel &amp; Node.js</span> backends, and make slow
        sites{" "}
        <span className="whitespace-nowrap">
          <span className="pill-word bg-pink text-on-pink [--tilt:-1deg]">fast</span>,
        </span>{" "}
        for businesses that need it done properly.
      </p>
      <p className="mx-auto mt-10 flex max-w-[44ch] flex-wrap items-center justify-center gap-x-2 gap-y-3 text-lead text-fg-muted">
        <span>{now.title}, leading the team at</span>
        <span className="sticker rotate-[-2deg] text-fg">{now.company}</span>
        {before.length > 0 && (
          <>
            <span>· before that,</span>
            {before.map((r) => (
              <span key={r.company} className="sticker rotate-[1.5deg] text-fg">
                {r.company}
              </span>
            ))}
          </>
        )}
      </p>
    </section>
  );
}
