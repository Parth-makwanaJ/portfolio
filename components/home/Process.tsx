import { SectionHeader } from "@/components/SectionHeader";
import { process } from "@/content/site";

/**
 * How a project runs: five steps on one line. The motion runtime draws the blue line along it
 * with the scroll and lights each marker as the line reaches it. The line runs across on wide
 * screens and down the side on phones. Without JavaScript, or with reduced motion, it is full.
 */
export function Process() {
  return (
    <section id="process" aria-labelledby="process-title" className="pb-(--section-space)">
      <SectionHeader
        label="Process"
        id="process-title"
        title="From the first call"
        dim="to launch."
        intro="Five steps. You always know what is happening and what comes next."
      />
      <div data-process className="container-page mt-12 md:mt-16">
        <div className="relative">
          {/* the track and the line that draws along it */}
          <span aria-hidden="true" className="absolute top-2 bottom-2 left-[7px] w-0.5 rounded-full bg-rule md:inset-x-2 md:top-[7px] md:bottom-auto md:h-0.5 md:w-auto" />
          <span
            data-process-line
            aria-hidden="true"
            className="process-line absolute top-2 bottom-2 left-[7px] w-0.5 rounded-full bg-blue md:inset-x-2 md:top-[7px] md:bottom-auto md:h-0.5 md:w-auto"
          />
          <ol className="grid gap-8 md:grid-cols-5 md:gap-5">
            {process.map((s) => (
              <li key={s.step} data-process-step className="group relative pl-9 md:pl-0 md:pt-9">
                <span
                  aria-hidden="true"
                  className="process-marker absolute top-0.5 left-0 size-4 rounded-full bg-blue shadow-[0_0_0_4px_var(--bg)] group-data-off:scale-75 group-data-off:bg-rule-strong md:top-0 md:left-0"
                />
                <h3 className="text-h3">{s.step}</h3>
                <p className="mt-2 max-w-[30ch] text-small text-fg-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
