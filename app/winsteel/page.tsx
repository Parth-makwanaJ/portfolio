/* eslint-disable @next/next/no-img-element -- plain images: the portfolio's image loader (a remote resizer) is not for this page */
import {
  brand,
  capabilities,
  closing,
  commitment,
  execution,
  hero,
  milestones,
  overview,
  projects,
  videos,
  videosHeading,
  type WinsteelCard,
} from "@/content/winsteel";
import { Deck } from "@/components/winsteel/Deck";
import { VideoStage } from "@/components/winsteel/VideoStage";

/*
 * /winsteel: the WINSTEEL company introduction as eleven full-screen pages, like the PDF's
 * slides (plus a page of videos), with the slides' words unchanged (content/winsteel.ts) and the
 * logo image from the PDF itself (public/winsteel/winsteel-54-years.jpg, the PDF's JPEG byte for
 * byte). Each <section data-page> is one page; components/winsteel/Deck.tsx turns them into
 * pages that move one at a time and adds the page numbers. Without JavaScript they are a plain
 * scrolling page, a screen-tall section each.
 */

const LOGO_ALT = "Winsteel® Engineering Works Pvt. Ltd. 54 Years, Five Decades of Excellence (Since 1972 to 2026)";
const logoSrcSet = "/winsteel/winsteel-54-years-480.webp 480w, /winsteel/winsteel-54-years-720.webp 720w, /winsteel/winsteel-54-years.jpg 1231w";

/** the page names, for the page numbers (Go to page 3: What we do) */
const PAGES = [
  "Home",
  "Company overview",
  "What we do",
  "Integrated project execution",
  "Our commitment",
  "MAHSR",
  "MPSB",
  "MABP",
  "Milestones",
  "Videos",
  "Thank You",
];

/** the slides' footer, at the foot of each page; the page numbers sit at its right */
function Foot({ page }: { page?: string }) {
  return (
    <div className="ws-foot">
      <div className="ws-wrap ws-foot-inner">
        {page && (
          <p className="ws-mark">
            <span>{brand.footer[0]}</span> <span className="ws-mark-sep">|</span> <span>{brand.footer[1]}</span>
            <span className="ws-mark-n">{page}</span>
          </p>
        )}
      </div>
    </div>
  );
}

function SectionHead({ id, label, heading, small }: { id: string; label: string; heading: string; small?: boolean }) {
  return (
    <div className="ws-head" data-reveal>
      <p className="ws-label">{label}</p>
      <h2 id={`${id}-title`} className={small ? "ws-h2 ws-h2--small" : "ws-h2"}>
        {heading}
      </h2>
    </div>
  );
}

/** cards with the slides' coloured left borders, alternating from the slide's first colour */
function Cards({ cards, start, kind = "three" }: { cards: WinsteelCard[]; start: "gold" | "blue"; kind?: "three" | "six" }) {
  return (
    <ul className={`ws-cards ws-cards--${kind}`} data-reveal>
      {cards.map((c, i) => (
        <li key={c.title} className="ws-card" data-accent={(i % 2 === 0) === (start === "gold") ? "gold" : "blue"}>
          <h3 className="ws-card-title">{c.title}</h3>
          <p className="ws-card-text">{c.text}</p>
        </li>
      ))}
    </ul>
  );
}

export default function WinsteelPage() {
  return (
    <>
      <header className="ws-top">
        <div className="ws-wrap ws-top-inner">
          <p className="ws-top-brand">
            <span className="ws-top-name">{brand.name}</span> <span className="ws-top-sub">{brand.sub}</span>
          </p>
          <img className="ws-top-logo" src="/winsteel/logo/winsteel-logo-355.png" alt="" width={355} height={203} />
        </div>
      </header>

      <main id="main" className="ws-pages">
        {/* 1: the cover */}
        <section className="ws-page ws-page--hero" id="page-1" data-page aria-labelledby="hero-title">
          <div className="ws-body ws-hero">
            <div className="ws-wrap ws-hero-inner">
              <h1 id="hero-title" className="ws-hero-logo" data-reveal>
                <img
                  src="/winsteel/winsteel-54-years.jpg"
                  srcSet={logoSrcSet}
                  sizes="(min-width: 960px) 460px, (min-width: 600px) 50vw, 70vw"
                  alt={LOGO_ALT}
                  width={1231}
                  height={1043}
                  fetchPriority="high"
                />
              </h1>
              <p className="ws-hero-tagline" data-reveal>
                <span>{hero.tagline[0]}</span> <span>{hero.tagline[1]}</span>
              </p>
            </div>
            <div className="ws-hero-band">
              <div className="ws-wrap ws-hero-band-inner">
                <p className="ws-hero-excellence">{hero.excellence}</p>
                <p className="ws-hero-years">{hero.years}</p>
                <p className="ws-hero-forming">{hero.forming}</p>
              </div>
            </div>
          </div>
          <Foot />
        </section>

        {/* 2: company overview */}
        <section className="ws-page" id="page-2" data-page aria-labelledby="overview-title">
          <div className="ws-body">
            <div className="ws-wrap">
              <SectionHead id="overview" label={overview.label} heading={overview.heading} />
              <p className="ws-intro" data-reveal>
                {overview.intro}
              </p>
              <Cards cards={overview.cards} start="gold" />
            </div>
          </div>
          <Foot page={overview.page} />
        </section>

        {/* 3: what we do */}
        <section className="ws-page ws-page--tint" id="page-3" data-page aria-labelledby="capabilities-title">
          <div className="ws-body">
            <div className="ws-wrap">
              <SectionHead id="capabilities" label={capabilities.label} heading={capabilities.heading} />
              <Cards cards={capabilities.cards} start="gold" kind="six" />
            </div>
          </div>
          <Foot page={capabilities.page} />
        </section>

        {/* 4: integrated project execution */}
        <section className="ws-page" id="page-4" data-page aria-labelledby="execution-title">
          <div className="ws-body">
            <div className="ws-wrap">
              <SectionHead id="execution" label={execution.label} heading={execution.heading} />
              <ol className="ws-steps" data-reveal>
                {execution.steps.map((s) => (
                  <li key={s.n} className="ws-step">
                    <span className="ws-step-n">{s.n}</span>
                    <h3 className="ws-step-title">{s.title}</h3>
                    <p className="ws-step-text">{s.text}</p>
                  </li>
                ))}
              </ol>
              <p className="ws-closing-line" data-reveal>
                {execution.closing}
              </p>
            </div>
          </div>
          <Foot page={execution.page} />
        </section>

        {/* 5: our commitment */}
        <section className="ws-page ws-page--tint" id="page-5" data-page aria-labelledby="commitment-title">
          <div className="ws-body">
            <div className="ws-wrap">
              <SectionHead id="commitment" label={commitment.label} heading={commitment.heading} />
              <p className="ws-intro" data-reveal>
                {commitment.intro}
              </p>
              <Cards cards={commitment.cards} start="blue" />
            </div>
          </div>
          <Foot page={commitment.page} />
        </section>

        {/* 6 to 8: selected project experience */}
        {projects.map((p, i) => (
          <section
            key={p.id}
            className={`ws-page ws-page--project${i % 2 ? " ws-page--tint" : ""}`}
            id={`page-${6 + i}`}
            data-page
            aria-labelledby={`${p.id}-title`}
          >
            <div className="ws-body">
              <div className="ws-wrap">
                <SectionHead id={`${p.id}-achievement`} label={p.label} heading={p.achievement} small />
                <h3 id={`${p.id}-title`} className="ws-project-title" data-reveal>
                  {p.heading}
                </h3>
                <p className="ws-intro" data-reveal>
                  {p.intro}
                </p>
                <Cards cards={p.cards} start={p.accent} />
              </div>
            </div>
            <Foot page={p.page} />
          </section>
        ))}

        {/* 9: milestones */}
        <section className="ws-page" id="page-9" data-page aria-labelledby="milestones-title">
          <div className="ws-body">
            <div className="ws-wrap">
              <SectionHead id="milestones" label={milestones.label} heading={milestones.heading} />
              <ol className="ws-timeline" data-reveal>
                {milestones.items.map((m) => (
                  <li key={m.year} className="ws-tl-item">
                    <span className="ws-tl-year">{m.year}</span>
                    <span className="ws-tl-dot" aria-hidden="true" />
                    <span className="ws-tl-text">{m.text}</span>
                  </li>
                ))}
              </ol>
              <p className="ws-closing-line ws-closing-line--center" data-reveal>
                {milestones.closing}
              </p>
            </div>
          </div>
          <Foot page={milestones.page} />
        </section>

        {/* 10: videos */}
        <section className="ws-page ws-page--tint ws-page--videos" id="page-10" data-page aria-labelledby="videos-title">
          <div className="ws-body">
            <div className="ws-wrap ws-videos-wrap">
              <div className="ws-head ws-head--videos" data-reveal>
                <h2 id="videos-title" className="ws-h2">
                  {videosHeading}
                </h2>
              </div>
              <VideoStage videos={videos} />
            </div>
          </div>
          <Foot page="10" />
        </section>

        {/* 11: closing */}
        <section className="ws-page ws-page--end" id="page-11" data-page aria-labelledby="end-title">
          <div className="ws-body">
            <div className="ws-wrap ws-end-inner">
              <div className="ws-end-logo" data-reveal>
                <img src="/winsteel/winsteel-54-years-720.webp" srcSet={logoSrcSet} sizes="(min-width: 960px) 380px, 60vw" alt={LOGO_ALT} width={1231} height={1043} loading="lazy" />
              </div>
              <div className="ws-end-text" data-reveal>
                <h2 id="end-title" className="ws-end-forming">
                  {closing.forming}
                </h2>
                <p className="ws-end-lines">
                  <span>{closing.lines[0]}</span> <span>{closing.lines[1]}</span>
                </p>
                <p className="ws-end-since">
                  <span>{closing.since[0]}</span> <span className="ws-mark-sep">|</span> <span>{closing.since[1]}</span>
                </p>
                <p className="ws-end-contact">
                  <a href={closing.web.href} target="_blank" rel="noopener">
                    {closing.web.label}
                  </a>{" "}
                  <span className="ws-mark-sep">|</span> <a href={closing.email.href}>{closing.email.label}</a>
                </p>
                <p className="ws-end-contact">
                  <a href={closing.peb.web.href} target="_blank" rel="noopener">
                    {closing.peb.web.label}
                  </a>{" "}
                  <span className="ws-mark-sep">|</span> <a href={closing.peb.email.href}>{closing.peb.email.label}</a>
                </p>
                <p className="ws-end-thanks">{closing.thanks}</p>
              </div>
            </div>
          </div>
          <Foot />
        </section>
      </main>
      <Deck pages={PAGES} />
    </>
  );
}
