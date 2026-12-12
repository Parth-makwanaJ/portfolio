import { pageMetadata } from "@/lib/seo";
import { Download } from "lucide-react";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { SectionHeader } from "@/components/SectionHeader";
import { FinalCta } from "@/components/home/FinalCta";
import { JsonLd } from "@/components/site/JsonLd";
import { awards, education, experience, profile, stats, techStack } from "@/content/site";
import { personSchema } from "@/lib/schema";

export const metadata = pageMetadata({
  title: "About Parth Makwana, developer in Ahmedabad",
  absoluteTitle: true,
  description:
    "Parth Makwana is a backend developer and tech lead in Ahmedabad, India. Experience, awards, education and resume: Laravel, Node.js, AI, AWS and Shopify.",
  path: "/about",
  type: "profile",
});

export default function AboutPage() {
  // The story is a TODO in content/site.ts; until it is written, the intro stands in.
  const story = profile.story.length > 0 ? profile.story : [profile.intro];

  return (
    <>
      <Breadcrumbs items={[{ name: "About", href: "/about" }]} />

      <header className="container-page grid-12 gap-y-12 pt-12 md:pt-20">
        <div className="col-span-4 md:col-span-7">
          <p className="sticker w-fit">About</p>
          <h1 className="mt-5 text-h1">{profile.name}</h1>
          <p className="mt-5 text-fg-muted">
            {profile.jobTitle} · {profile.location.city}, {profile.location.country}
          </p>
          <div className="mt-10 max-w-[52ch] space-y-5 text-lead">
            {story.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <a href={profile.resume} download className="btn btn-ghost mt-10 min-h-14 px-7 text-base">
            <Download className="size-4" aria-hidden="true" />
            Download resume (PDF)
          </a>
        </div>
        <div className="col-span-4 md:col-span-4 md:col-start-9">
          <div className="relative mx-auto w-[min(100%,24rem)] md:w-full">
            {/* Built by scripts/about-photo.py from the studio photo: a cut-out on a blue card in the
                site's sticker style. A plain picture element: the image is local, not on the CDN. */}
            <picture>
              <source
                type="image/avif"
                srcSet="/images/about/about-parth-608.avif 608w, /images/about/about-parth.avif 1216w"
                sizes="(min-width: 768px) 30vw, (min-width: 480px) 24rem, 100vw"
              />
              <img
                src="/images/about/about-parth.webp"
                srcSet="/images/about/about-parth-608.webp 608w, /images/about/about-parth.webp 1216w"
                sizes="(min-width: 768px) 30vw, (min-width: 480px) 24rem, 100vw"
                alt="Parth Makwana as a sticker on a blue card: curly hair, a beard, clear glasses and a grey t-shirt"
                width={1216}
                height={1516}
                fetchPriority="high"
                className="h-auto w-full"
              />
            </picture>
            <p className="portrait-sticker sticker sticker-lime absolute top-[4%] right-[-3%] rotate-6 text-base [--tilt:6deg]">
              Hi, I&apos;m {profile.firstName}
            </p>
          </div>
        </div>
      </header>

      <dl className="container-page mt-20 grid grid-cols-3 gap-6 border-t border-rule pt-10 md:mt-28">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col-reverse gap-2">
            <dt className="text-small text-fg-muted">{s.label}</dt>
            <dd className="font-display text-h2 leading-none">
              {s.value}
              {s.suffix}
            </dd>
          </div>
        ))}
      </dl>

      <div className="space-y-(--section-space) py-(--section-space)">
        <section aria-labelledby="experience-title">
          <SectionHeader label="Experience" id="experience-title" title="Where I have worked" />
          <ol className="container-page mt-12">
            {experience.map((r) => (
              <li key={r.company} className="grid-12 gap-y-4 border-t border-rule py-10 last:border-b">
                <p className="col-span-4 text-small tabular-nums text-fg-muted md:col-span-3">
                  {r.start} – {r.end ?? "Present"}
                </p>
                <div className="col-span-4 md:col-span-4">
                  <h3 className="text-h3">{r.company}</h3>
                  <p className="mt-2 text-fg-muted">{r.title}</p>
                </div>
                <div className="col-span-4 md:col-span-5">
                  <ul className="space-y-2">
                    {r.points.map((p) => (
                      <li key={p} className="flex gap-3">
                        <span aria-hidden="true" className="mt-[0.8em] h-px w-3 shrink-0 bg-fg-muted" />
                        {p}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-4 text-small text-fg-muted">{r.stack.join(", ")}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="awards-title">
          <SectionHeader label="Awards" id="awards-title" title="Awards" />
          <ul className="container-page mt-12 grid grid-cols-1 gap-x-(--grid-gap) md:grid-cols-2">
            {awards.map((a) => (
              <li key={a.name} className="border-t border-rule py-8">
                <p className="text-small text-fg-muted">
                  {a.issuer}
                  {a.year ? ` · ${a.year}` : ""}
                </p>
                <h3 className="mt-3 text-h3">{a.name}</h3>
                <p className="mt-2 text-fg-muted">{a.note}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="skills-title">
          <SectionHeader label="Skills" id="skills-title" title="Tools I work with" />
          <dl className="container-page mt-12 space-y-5">
            {techStack.map(({ group, items }) => (
              <div key={group} className="grid gap-2 border-t border-rule pt-5 sm:grid-cols-[10rem_1fr] sm:gap-4">
                <dt className="pt-1 text-small text-fg-muted">{group}</dt>
                <dd className="flex flex-wrap gap-2">
                  {items.map((i) => (
                    <span key={i.name} className="inline-flex h-8 items-center rounded-full bg-bg px-3 text-small font-medium shadow-[inset_0_0_0_1px_var(--rule-strong)]">
                      {i.name}
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="education-title">
          <SectionHeader label="Education" id="education-title" title="Education" />
          <ul className="container-page mt-12 grid grid-cols-1 gap-x-(--grid-gap) md:grid-cols-2">
            {education.map((e) => (
              <li key={e.degree} className="border-t border-rule py-8">
                <p className="text-small text-fg-muted">{e.years}</p>
                <h3 className="mt-3 text-h3">{e.degree}</h3>
                <p className="mt-2 text-fg-muted">{e.institution}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <FinalCta />
      <JsonLd data={personSchema()} />
    </>
  );
}
