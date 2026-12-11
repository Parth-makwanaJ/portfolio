import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ProjectFrame } from "@/components/ProjectFrame";
import type { Project } from "@/content/site";
import { cx } from "@/lib/cx";

/**
 * Project card: a rounded card with the framed screenshot, the category as a sticker, the name
 * and one line. Hover / focus: the card lifts, the screenshot scales a touch, the arrow turns blue.
 * The whole card is one link with a descriptive name; the custom cursor reads "View" over it.
 */
export function ProjectCard({
  project,
  sizes,
  headingLevel = "h3",
  preload = false,
  className,
}: {
  project: Project;
  sizes: string;
  headingLevel?: "h2" | "h3";
  /** Load the screenshot first (only for a card that is visible on load). */
  preload?: boolean;
  className?: string;
}) {
  const Heading = headingLevel;
  const host = project.live ? new URL(project.live).hostname.replace(/^www\./, "") : null;
  return (
    <Link
      href={`/work/${project.slug}`}
      data-cursor="view"
      className={cx(
        "group card block p-3 transition-transform duration-(--dur-base) ease-brand hover:-translate-y-1 motion-reduce:transform-none sm:p-4",
        className,
      )}
    >
      <ProjectFrame
        image={project.image}
        title={project.name}
        stack={project.stack}
        host={host}
        sizes={sizes}
        preload={preload}
        imageClassName="transition-transform duration-(--dur-base) ease-brand group-hover:scale-[1.02] group-focus-visible:scale-[1.02] motion-reduce:transform-none"
      />
      <div className="flex items-start justify-between gap-4 px-1 pt-5 pb-1 sm:px-2">
        <div>
          <span className="sticker h-7 px-2.5 text-[0.75rem]">{project.category}</span>
          <Heading className="mt-3 text-h3">{project.name}</Heading>
          <p className="mt-2 max-w-[48ch] text-small text-fg-muted">{project.summary}</p>
          {project.result && <p className="mt-2 text-small font-medium">{project.result}</p>}
        </div>
        <ArrowUpRight
          className="mt-1 size-5 shrink-0 text-fg-muted transition-[color,transform] duration-(--dur-fast) ease-brand group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-blue"
          aria-hidden="true"
        />
      </div>
    </Link>
  );
}
