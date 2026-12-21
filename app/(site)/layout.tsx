import type { Metadata, Viewport } from "next";
import { preload } from "react-dom";
import "../globals.css";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { MotionRoot } from "@/components/motion/MotionRoot";
import { FirstCover } from "@/components/transition/FirstCover";
import { PageTransition } from "@/components/transition/PageTransition";
import { imageCdn, site } from "@/content/site";
import { COVER_CSS } from "@/lib/transition/cover-css";

// Before paint: marks JS as available, so effects only ever hide content when JS is running (the
// load cover and its pop-in need html.js, so without JS the page simply shows); marks the load's
// pop-in as done (html.pt-popped) once the cover has gone, so pages that client navigations bring
// in are left to the page transition's own pop-in; and catches back / forward before Next.js
// does, so the page transition can cover the page first
// (components/transition/PageTransition.tsx answers window.__ptPop; true means it took the event).
const jsScript = [
  "var d=document.documentElement;d.classList.add('js');",
  "var p=function(){d.classList.add('pt-popped')};",
  "addEventListener('animationend',function(e){e.animationName=='pt-gone'&&setTimeout(p,400)});setTimeout(p,6000);",
  // a reload or a full navigation away: cover the page being left (cover-css.ts, html.pt-leaving),
  // except for links that do not leave it (downloads, mail, phone, a new tab); uncovered again if
  // the page stays after all, or comes back from the back-forward cache
  "var m=matchMedia('(prefers-reduced-motion: reduce)'),k=0,u=function(){d.classList.remove('pt-leaving')};",
  "addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(a&&(a.hasAttribute('download')||a.target=='_blank'||/^(mailto|tel|sms):/.test(a.getAttribute('href'))))k=Date.now()},true);",
  "addEventListener('beforeunload',function(){if(m.matches||Date.now()-k<1500)return;d.classList.add('pt-leaving');setTimeout(u,5000)});",
  "addEventListener('pageshow',function(e){e.persisted&&u()});",
  "addEventListener('popstate',function(e){var h=window.__ptPop;if(h&&!e.__ptPass&&h(e.state))e.stopImmediatePropagation()},true)",
].join("");

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.name, template: `%s | ${site.name}` },
  description:
    "Parth Makwana builds solid backends, AI tools and fast websites. Backend developer and tech lead in Ahmedabad, India: Laravel, Node.js, AI, AWS and Shopify.",
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  // Static files in public/ (scripts/glasses-icon.py writes them), linked here rather than through
  // app/favicon.ico and app/manifest.ts, which Next.js would link from every route, the WINSTEEL
  // client page (app/winsteel/) included.
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon", sizes: "16x16 32x32 48x48" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  manifest: "/manifest.webmanifest",
  other: { "google-adsense-account": site.adsenseAccount },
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
        <style dangerouslySetInnerHTML={{ __html: COVER_CSS }} />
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
