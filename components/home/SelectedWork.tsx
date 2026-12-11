import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ProjectCard } from "@/components/ProjectCard";
import { SectionHeader } from "@/components/SectionHeader";
import { featuredProjects, projects } from "@/content/site";

/**
 * Selected work: the four featured case studies as cards, then every project as a sticker
 * scattered on a drafting-paper field (each one a link to its case study).
 */

// Fixed positions (percent) and tilts for the sticker cloud, so the layout is the same on every visit.
const spots = [
  { x: 14, y: 22, r: -6 },
  { x: 84, y: 20, r: 5 },
  { x: 30, y: 50, r: 3 },
  { x: 70, y: 52, r: -4 },
  { x: 12, y: 78, r: 4 },
  { x: 88, y: 80, r: -7 },
  { x: 50, y: 22, r: -2 },
  { x: 50, y: 80, r: 2 },
  { x: 25, y: 35, r: 7 },
  { x: 78, y: 36, r: -3 },
  { x: 40, y: 66, r: -5 },
  { x: 62, y: 68, r: 6 },
];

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
            <ProjectCard project={p} preload={i === 0} sizes="(min-width: 768px) 45vw, 100vw" />
          </li>
        ))}
      </ul>

      <div className="container-page mt-5">
        <div className="card-outline dots-field relative h-[22rem] overflow-hidden md:h-[26rem]">
          <ul aria-label="All projects">
            {projects.map((p, i) => {
              const s = spots[i % spots.length];
              return (
                <li
                  key={p.slug}
                  className="cloud-item absolute"
                  style={{ "--x": `${s.x}%`, "--y": `${s.y}%`, "--r": `${s.r}deg` } as React.CSSProperties}
                >
                  <Link href={`/work/${p.slug}`} className="sticker h-10 px-4 text-[0.9375rem] font-semibold">
                    {p.name}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            href="/work"
            className="sticker sticker-ink absolute top-1/2 left-1/2 z-[3] h-12 -translate-x-1/2 -translate-y-1/2 gap-2 px-5 text-base transition-transform duration-(--dur-fast) ease-brand hover:-translate-y-[calc(50%+2px)]"
          >
            All {projects.length} projects
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
