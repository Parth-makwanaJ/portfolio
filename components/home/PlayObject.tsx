/**
 * One object on the play board: an app's logo on a white card, a photographed thing (once its
 * cut-out is in public/items), or a TODO placeholder. Shared by the static grid (server) and the
 * interactive board (client), so both draw the same thing.
 */

import type { AppBurst } from "@/content/site";

export type PlayThing = { kind: "app" | "item"; name: string; slug: string; image: string | null; line: string | null; todo?: boolean; burst?: AppBurst };

export function PlayObject({ thing }: { thing: PlayThing }) {
  if (thing.todo) {
    return (
      <span className="play-card play-todo">
        <span>TODO</span>
        <span className="play-todo-note">photo</span>
      </span>
    );
  }
  if (thing.kind === "item" && thing.image) {
    // eslint-disable-next-line @next/next/no-img-element -- local cut-outs with their own shadow
    return <img src={thing.image} srcSet={`${thing.image} 1x, ${thing.image.replace(/\.webp$/, "@2x.webp")} 2x`} alt="" width={96} height={96} loading="lazy" className="play-photo" />;
  }
  if (thing.image) {
    return (
      <span className="play-card">
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG logo */}
        <img src={thing.image} alt="" width={44} height={44} loading="lazy" className="play-logo" />
      </span>
    );
  }
  // no logo available (AWS is no longer in simple-icons): a drawn wordmark
  return (
    <span className="play-card">
      <span className="play-wordmark">{thing.name.toLowerCase()}</span>
    </span>
  );
}
