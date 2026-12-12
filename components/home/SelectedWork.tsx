import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProjectCard } from "@/components/ProjectCard";
import { SectionHeader } from "@/components/SectionHeader";
import { StickerCloud } from "@/components/home/StickerCloud";
import { featuredProjects, projects } from "@/content/site";

/**
 * Selected work: the four featured case studies as cards, then every project as a sticker
 * scattered on a drafting-paper field (each one a link to its case study). The scatter is laid
 * out by StickerCloud so no two stickers overlap at any width.
 */

const tilts = [-6, 5, 3, -4, 4, -7, -2, 2, 7, -3, -5, 6, -1, 5, -6, 3, -4];

export function SelectedWork() {
  const featured = featuredProjects().slice(0, 4);
  return (
    <section id="work" aria-labelledby="work-title" className="pb-(--section-space)">
      <SectionHeader
        label="Work"
        id="work-title"
        title="Selected"
        dim="work."
        intro="Backends, AI tools, SaaS platforms and stores. Open one for what the client needed, what I built and the stack."
      />
      <ul data-rise className="container-page mt-12 grid gap-4 md:mt-16 md:grid-cols-2 md:gap-5">
        {featured.map((p, i) => (
          <li key={p.slug}>
            <ProjectCard project={p} preload={i === 0} sizes="(min-width: 1312px) 600px, (min-width: 768px) 45vw, 100vw" />
          </li>
        ))}
      </ul>

      <div className="container-page mt-5">
        <StickerCloud
          minHeight={416}
          action={
            <Link
              href="/work"
              className="cloud-action sticker sticker-ink z-[3] h-12 gap-2 px-5 text-base transition-transform duration-(--dur-fast) ease-brand"
            >
              All {projects.length} projects
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          }
        >
          {projects.map((p, i) => (
            <li key={p.slug} className="cloud-item" style={{ "--r": `${tilts[i % tilts.length]}deg` } as React.CSSProperties}>
              <Link href={`/work/${p.slug}`} className="sticker h-10 px-4 text-[0.9375rem] font-semibold">
                {p.name}
              </Link>
            </li>
          ))}
        </StickerCloud>
      </div>
    </section>
  );
}
