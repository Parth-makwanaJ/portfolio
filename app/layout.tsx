import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "./globals.css";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MotionRoot } from "@/components/motion/MotionRoot";
import { FirstCover } from "@/components/transition/FirstCover";
import { PageTransition } from "@/components/transition/PageTransition";
import { imageCdn, site } from "@/content/site";

// Before paint: marks JS as available, so effects only ever hide content when JS is running; marks
// a repeat load in this tab session (html.pt-seen), which skips the first-load cover; and catches
// back / forward before Next.js does, so the page transition can cover the page first
// (components/transition/PageTransition.tsx answers window.__ptPop; true means it took the event).
const jsScript = [
  "var d=document.documentElement;d.classList.add('js');",
  "try{sessionStorage.getItem('pt-seen')?d.classList.add('pt-seen'):sessionStorage.setItem('pt-seen','1')}catch(e){d.classList.add('pt-seen')}",
  "addEventListener('popstate',function(e){var h=window.__ptPop;if(h&&!e.__ptPass&&h(e.state))e.stopImmediatePropagation()},true)",
].join("");

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s | ${site.name}` },
  description:
    "Parth Makwana builds solid backends, AI tools and fast websites. Backend developer and tech lead in Ahmedabad, India: Laravel, Node.js, AI, AWS and Shopify.",
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
  viewportFit: "cover", // the gutters and the footer respect the phone's safe areas
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // The headline face is fetched with the HTML, before the CSS asks for it. Geist is requested by the
  // inlined CSS straight away; preloading it too only took bandwidth from the headline font.
  preload("/fonts/bricolage-subset.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous", fetchPriority: "high" });
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href={imageCdn.resizer} />
        <link rel="dns-prefetch" href={imageCdn.resizer} />
        <script dangerouslySetInnerHTML={{ __html: jsScript }} />
      </head>
      <body>
        <FirstCover />
        <a
          href="#main"
          className="label sr-only rounded-full focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[200] focus:bg-blue focus:px-4 focus:py-3 focus:text-on-blue"
        >
          Skip to content
        </a>
        <Header />
        <main id="main" tabIndex={-1} className="relative z-10 outline-none">
          {children}
        </main>
        <Footer />
        <MotionRoot />
        <PageTransition />
      </body>
    </html>
  );
}
