import { PlayLazy } from "@/components/home/PlayLazy";
import { PlayObject, type PlayThing } from "@/components/home/PlayObject";
import { apps, playItems, appBursts, itemBursts } from "@/content/site";

/**
 * Outside the terminal: a board of the apps I use and the things I like. The server renders the
 * tidy grid (what no-JS, crawlers and the first paint get); the interactive board replaces it
 * when it comes near the screen (PlayLazy). The lists live in content/site.ts.
 */
export function Play() {
  const appThings: PlayThing[] = apps.map((a) => ({ kind: "app", name: a.name, slug: a.slug, image: a.logo ? `/logos/${a.logo}.svg` : null, line: a.line, burst: appBursts[a.slug] }));
  // the Items tab exists only while there are items (content/site.ts, playItems); without any the
  // board shows the apps alone, without a tab switch
  const itemThings: PlayThing[] = playItems.map((i) => ({ kind: "item", name: i.name, slug: i.slug, image: i.image, line: i.line, burst: itemBursts[i.slug] }));

  return (
    <section id="play" aria-labelledby="play-title" className="pb-(--section-space)">
      <div className="container-page flex flex-col items-center text-center">
        <p className="sticker w-fit">About me</p>
        <h2 id="play-title" data-reveal className="mt-6 max-w-[12ch] text-h2 md:max-w-none">
          Outside <span className="dim">the terminal.</span>
        </h2>
        <p className="mt-5 max-w-[52ch] text-lead text-fg-muted">
          Tools I use and things I like. Drag to make a mess, auto layout to tidy up, click for a surprise.
        </p>
      </div>
      <div className="container-page mt-10 md:mt-14">
        <div className="card-outline overflow-hidden">
          <PlayLazy apps={appThings} items={itemThings}>
            <div className="play" data-auto="" data-static="">
              <div className="play-bar">
                <span className={itemThings.length > 0 ? "sticker p-1" : "play-only sticker p-1"}>
                  <span className="play-tab play-tab-on">Apps</span>
                  {itemThings.length > 0 && <span className="play-tab">Items</span>}
                </span>
                <span className="sticker play-switch">
                  <span className="play-switch-icon" aria-hidden="true" />
                  Auto layout
                  <span className="play-toggle" aria-hidden="true" />
                </span>
              </div>
              <ul className="play-grid dots-field" aria-label="Apps I use">
                {appThings.map((t, i) => (
                  <li key={t.slug} className="play-item-static">
                    <PlayObject thing={t} />
                    <span className="play-label" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")} {t.slug}
                    </span>
                    <span className="sr-only">{t.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </PlayLazy>
        </div>
      </div>
    </section>
  );
}
