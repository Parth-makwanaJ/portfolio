import { CountUp } from "@/components/motion/CountUp";
import { stats, techStack } from "@/content/site";

/** Numbers and tools: quiet and small. The only motion is the count-up. */
export function Numbers() {
  return (
    <section aria-labelledby="facts-title" className="pb-(--section-space)">
      <div className="container-page grid gap-10 md:grid-cols-12 md:gap-(--grid-gap)">
        <h2 id="facts-title" className="sr-only">
          In numbers, and the tools I work with
        </h2>
        <dl className="card grid grid-cols-3 gap-4 self-start p-5 sm:p-7 md:col-span-5">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse gap-2">
              <dt className="text-small text-fg-muted">{s.label}</dt>
              <dd className="font-display text-[clamp(2.25rem,1.6rem+2.4vw,3.75rem)] leading-none font-extrabold">
                <CountUp value={s.value} suffix={s.suffix} />
              </dd>
            </div>
          ))}
        </dl>
        <div className="card p-5 sm:p-7 md:col-span-7">
          <h3 className="font-display text-[1.0625rem] font-bold">Tools I work with</h3>
          <dl className="mt-5 space-y-4">
            {techStack.map(({ group, items }) => (
              <div key={group} className="grid gap-2 sm:grid-cols-[9rem_1fr] sm:gap-4">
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
        </div>
      </div>
    </section>
  );
}
