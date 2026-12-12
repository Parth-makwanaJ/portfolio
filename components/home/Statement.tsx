import { experience } from "@/content/site";

/**
 * One sentence on what Parth does, with the three things stuck on it like stickers, then where
 * he works (from content/site.ts; nothing invented).
 */
export function Statement() {
  const current = experience.filter((r) => r.end === null);
  const past = experience.filter((r) => r.end !== null);
  return (
    <section aria-labelledby="statement-title" className="container-page section-space text-center">
      <h2 id="statement-title" className="sr-only">
        What I do
      </h2>
      <p data-reveal className="mx-auto max-w-[24ch] font-display text-statement font-extrabold">
        I write <span className="pill-word bg-blue text-on-blue [--tilt:1.5deg]">Laravel</span> &amp;{" "}
        <span className="pill-word bg-blue text-on-blue [--tilt:-1.5deg]">Node.js</span> backends, put{" "}
        <span className="pill-word bg-lime text-on-lime [--tilt:-2deg]">AI</span> to work inside real products, run them on AWS, and
        build Shopify stores that are{" "}
        <span className="whitespace-nowrap">
          <span className="pill-word bg-pink text-on-pink [--tilt:-1deg]">fast</span>.
        </span>
      </p>
      <p className="mx-auto mt-10 flex max-w-[44ch] flex-wrap items-center justify-center gap-x-2 gap-y-3 text-lead text-fg-muted">
        <span>Backend developer and team lead at</span>
        {current.map((r, i) => (
          <span key={r.company} className={i % 2 ? "sticker rotate-[1.5deg] text-fg" : "sticker rotate-[-2deg] text-fg"}>
            {r.company}
          </span>
        ))}
        {past.length > 0 && (
          <>
            <span>· before that,</span>
            {past.map((r) => (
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
