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
import { VideoPlayer } from "@/components/winsteel/VideoPlayer";
import { Reveal } from "@/components/winsteel/Reveal";

/*
 * /winsteel: the WINSTEEL company introduction (10 slides) as one responsive page, a section per
 * slide, with the slides' words unchanged (content/winsteel.ts) and the logo image from the PDF
 * itself (public/winsteel/winsteel-54-years.jpg, the PDF's embedded JPEG byte for byte).
 */

const LOGO_ALT = "Winsteel® Engineering Works Pvt. Ltd. 54 Years, Five Decades of Excellence (Since 1972 to 2026)";
const logoSrcSet = "/winsteel/winsteel-54-years-480.webp 480w, /winsteel/winsteel-54-years-720.webp 720w, /winsteel/winsteel-54-years.jpg 1231w";

/** the slides' footer, kept as each section's closing marker */
function SlideMark({ page }: { page: string }) {
  return (
    <p className="ws-mark">
      <span>{brand.footer[0]}</span> <span className="ws-mark-sep">|</span> <span>{brand.footer[1]}</span>
      <span className="ws-mark-n">{page}</span>
    </p>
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
function Cards({ cards, start, cols = 3 }: { cards: WinsteelCard[]; start: "gold" | "blue"; cols?: 3 }) {
  return (
    <ul className={`ws-cards ws-cards--${cols}`}>
      {cards.map((c, i) => (
        <li key={c.title} className="ws-card" data-accent={(i % 2 === 0) === (start === "gold") ? "gold" : "blue"} data-reveal>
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
          <img className="ws-top-logo" src="/winsteel/winsteel-logo-355.webp" alt="" width={355} height={203} />
        </div>
      </header>

      <main id="main">
        {/* 1: the cover */}
        <section className="ws-hero" aria-labelledby="hero-title">
          <div className="ws-wrap ws-hero-inner">
            <h1 id="hero-title" className="ws-hero-logo">
              <img
                src="/winsteel/winsteel-54-years.jpg"
                srcSet={logoSrcSet}
                sizes="(min-width: 960px) 460px, (min-width: 600px) 60vw, 82vw"
                alt={LOGO_ALT}
                width={1231}
                height={1043}
                fetchPriority="high"
              />
            </h1>
            <p className="ws-hero-tagline">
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
        </section>

        {/* 2: company overview */}
        <section className="ws-section" id="overview" aria-labelledby="overview-title">
          <div className="ws-wrap">
            <SectionHead id="overview" label={overview.label} heading={overview.heading} />
            <p className="ws-intro" data-reveal>
              {overview.intro}
            </p>
            <Cards cards={overview.cards} start="gold" />
            <SlideMark page={overview.page} />
          </div>
        </section>

        {/* 3: what we do */}
        <section className="ws-section ws-section--tint" id="capabilities" aria-labelledby="capabilities-title">
          <div className="ws-wrap">
            <SectionHead id="capabilities" label={capabilities.label} heading={capabilities.heading} />
            <Cards cards={capabilities.cards} start="gold" />
            <SlideMark page={capabilities.page} />
          </div>
        </section>

        {/* 4: integrated project execution */}
        <section className="ws-section" id="execution" aria-labelledby="execution-title">
          <div className="ws-wrap">
            <SectionHead id="execution" label={execution.label} heading={execution.heading} />
            <ol className="ws-steps">
              {execution.steps.map((s) => (
                <li key={s.n} className="ws-step" data-reveal>
                  <span className="ws-step-n">{s.n}</span>
                  <div>
                    <h3 className="ws-step-title">{s.title}</h3>
                    <p className="ws-step-text">{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="ws-closing-line" data-reveal>
              {execution.closing}
            </p>
            <SlideMark page={execution.page} />
          </div>
        </section>

        {/* 5: our commitment */}
        <section className="ws-section ws-section--tint" id="commitment" aria-labelledby="commitment-title">
          <div className="ws-wrap">
            <SectionHead id="commitment" label={commitment.label} heading={commitment.heading} />
            <p className="ws-intro" data-reveal>
              {commitment.intro}
            </p>
            <Cards cards={commitment.cards} start="blue" />
            <SlideMark page={commitment.page} />
          </div>
        </section>

        {/* 6 to 8: selected project experience */}
        {projects.map((p, i) => (
          <section
            key={p.id}
            className={`ws-section ws-project${i % 2 ? " ws-section--tint" : ""}`}
            id={p.id}
            aria-labelledby={`${p.id}-title`}
          >
            <div className="ws-wrap">
              <SectionHead id={`${p.id}-achievement`} label={p.label} heading={p.achievement} small />
              <h3 id={`${p.id}-title`} className="ws-project-title" data-reveal>
                {p.heading}
              </h3>
              <p className="ws-intro" data-reveal>
                {p.intro}
              </p>
              <Cards cards={p.cards} start={p.accent} />
              <SlideMark page={p.page} />
            </div>
          </section>
        ))}

        {/* 9: milestones */}
        <section className="ws-section" id="milestones" aria-labelledby="milestones-title">
          <div className="ws-wrap">
            <SectionHead id="milestones" label={milestones.label} heading={milestones.heading} />
            <ol className="ws-timeline">
              {milestones.items.map((m) => (
                <li key={m.year} className="ws-tl-item" data-reveal>
                  <span className="ws-tl-year">{m.year}</span>
                  <span className="ws-tl-dot" aria-hidden="true" />
                  <span className="ws-tl-text">{m.text}</span>
                </li>
              ))}
            </ol>
            <p className="ws-closing-line ws-closing-line--center" data-reveal>
              {milestones.closing}
            </p>
            <SlideMark page={milestones.page} />
          </div>
        </section>

        {/* 10: videos */}
        <section className="ws-section ws-section--tint" id="videos" aria-labelledby="videos-title">
          <div className="ws-wrap">
            <div className="ws-head" data-reveal>
              <h2 id="videos-title" className="ws-h2">
                {videosHeading}
              </h2>
            </div>
            <ul className="ws-videos">
              {videos.map((v, i) => (
                <li key={v.id} className={i === 0 ? "ws-video ws-video--featured" : "ws-video"} data-reveal>
                  <figure>
                    <VideoPlayer src={v.src} poster={v.poster} label={v.label} duration={v.duration} audio={v.audio} featured={i === 0} />
                    <figcaption className="ws-video-caption">
                      <span className="ws-video-label">{v.label}</span>
                      <span className="ws-video-dur">{v.duration}</span>
                    </figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 11: closing */}
        <section className="ws-end" aria-labelledby="end-title">
          <div className="ws-wrap ws-end-inner">
            <div className="ws-end-logo" data-reveal>
              <img src="/winsteel/winsteel-54-years-720.webp" srcSet={logoSrcSet} sizes="(min-width: 960px) 380px, 70vw" alt={LOGO_ALT} width={1231} height={1043} loading="lazy" />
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
              <p className="ws-end-thanks">{closing.thanks}</p>
            </div>
          </div>
        </section>
      </main>
      <Reveal />
    </>
  );
}
