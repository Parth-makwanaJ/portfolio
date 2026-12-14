/**
 * What the page transition shares with the rest of the app, kept tiny because it is in the first
 * bundle: whether a stroke transition is running (the template then leaves the entering page to
 * the transition's pop-in instead of its own fade) and the route that has rendered, which the
 * transition waits for before it reveals the new page.
 */

export const transition = { active: false };

/** A route path without a trailing slash ("/" stays "/"). */
export const routeOf = (pathname: string) => (pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname);

let rendered = "";
const waiting = new Set<() => void>();

/** Called by PageTransition each time the router has rendered a route. */
export function setRendered(pathname: string) {
  rendered = routeOf(pathname);
  waiting.forEach((w) => w());
}

export const renderedRoute = () => rendered;

/** Resolves once `pathname` has rendered. */
export function whenRendered(pathname: string): Promise<void> {
  const want = routeOf(pathname);
  return new Promise((resolve) => {
    if (rendered === want) return resolve();
    const w = () => {
      if (rendered !== want) return;
      waiting.delete(w);
      resolve();
    };
    waiting.add(w);
  });
}
