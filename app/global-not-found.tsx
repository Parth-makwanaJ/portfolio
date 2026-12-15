import type { Metadata } from "next";
import SiteLayout, { metadata as siteMetadata } from "./(site)/layout";
import NotFound from "./(site)/not-found";
import { site } from "@/content/site";

// The 404 for a URL that matches no route. The app has two root layouts (the portfolio in
// app/(site)/ and the client page in app/winsteel/), so there is no single layout for Next.js to
// wrap app/(site)/not-found.tsx in: this renders the portfolio's own layout around the same 404,
// so the page looks exactly as it did with one root layout. Needs experimental.globalNotFound
// (next.config.ts).
export const metadata: Metadata = {
  ...siteMetadata,
  title: `Page not found | ${site.name}`, // as the layout's title template made it
  robots: { index: false },
};

export default function GlobalNotFound() {
  return (
    <SiteLayout>
      <NotFound />
    </SiteLayout>
  );
}
