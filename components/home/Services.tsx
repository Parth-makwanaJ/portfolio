import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SectionHeader } from "@/components/SectionHeader";
import { AiFragment, BackendFragment, CloudFragment, SeoFragment, ShopifyFragment, SpeedFragment } from "@/components/home/fragments";
import { services, type ServiceSlug } from "@/content/site";

/**
 * The six services as cards, each with a small interface fragment drawn in HTML that shows the
 * work itself (an API log, a prompt becoming structured output, a monitoring panel, an order
 * going out, a speed score, an SEO check). The fragments are
 * demos with sample numbers and say so; the words come from content/site.ts.
 */
const fragments: Record<ServiceSlug, { tag: string; Fragment: () => React.ReactNode }> = {
  "backend-api-development": { tag: "Laravel · Node.js", Fragment: BackendFragment },
  "ai-integration": { tag: "LLM · Python", Fragment: AiFragment },
  "cloud-monitoring": { tag: "AWS · Grafana", Fragment: CloudFragment },
  "shopify-development": { tag: "Shopify · Liquid", Fragment: ShopifyFragment },
  "speed-core-web-vitals": { tag: "Core Web Vitals", Fragment: SpeedFragment },
  "seo-audits": { tag: "Technical SEO", Fragment: SeoFragment },
};

export function Services() {
  return (
    <section id="services" aria-labelledby="services-title" className="pb-(--section-space)">
      <SectionHeader
        label="Services"
        id="services-title"
        title="Six services,"
        dim="one job: software that works."
        intro="Backends, AI features, cloud, stores, speed and search. Each one is something I have built and fixed many times, not a menu."
      />
      <ol data-rise className="container-page mt-12 grid gap-4 md:mt-16 md:grid-cols-2 md:gap-5">
        {services.map((s) => {
          const { tag, Fragment } = fragments[s.slug];
          return (
            <li key={s.slug} className="card flex min-w-0 flex-col p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 px-1 pt-1">
                <span className="sticker -rotate-1">{tag}</span>
                <span className="text-[0.75rem] text-fg-muted">demo · sample numbers</span>
              </div>
              <div data-ui className="mt-4 overflow-hidden rounded-[var(--radius-inner)] bg-bg shadow-[inset_0_0_0_1px_var(--rule)]">
                <Fragment />
              </div>
              <div className="flex flex-1 flex-col px-1 pt-6 pb-1 sm:px-2">
                <h3 className="text-h3">{s.name}</h3>
                <p className="mt-2 max-w-[48ch] text-fg-muted">{s.short}</p>
                <Link
                  href={`/services/${s.slug}`}
                  className="group mt-auto inline-flex min-h-11 w-fit items-center gap-2 pt-5 text-small font-medium link-line"
                >
                  What is included
                  <span className="sr-only"> in {s.name}</span>
                  <ArrowRight className="size-4 transition-transform duration-(--dur-fast) ease-brand group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
