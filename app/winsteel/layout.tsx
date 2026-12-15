import type { Metadata, Viewport } from "next";
import "./winsteel.css";
import { site } from "@/content/site";
import { hero } from "@/content/winsteel";

/*
 * The root layout of the WINSTEEL client page (/winsteel). It is a separate root layout from the
 * portfolio's (app/(site)/layout.tsx): none of the portfolio's header, footer, load cover, page
 * transitions, cursors, fonts, colours or icons reach this page. It is reachable only by its URL:
 * no link, no sitemap entry, noindex and nofollow (and not in robots.txt, which would list it).
 * Its icons (public/winsteel/icon.png, apple-icon.png, linked below; icon files in app/ would be
 * linked from the portfolio's routes too) and link-preview image (opengraph-image.jpg, next to
 * this layout) are made from the logo in the company PDF.
 */
const title = "WINSTEEL Engineering Works Pvt. Ltd. | 54 Years of Engineering Excellence";
const description = hero.tagline.join(" ");

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title,
  description,
  robots: { index: false, follow: false },
  icons: {
    icon: [{ url: "/winsteel/icon.png", type: "image/png", sizes: "512x512" }],
    apple: [{ url: "/winsteel/apple-icon.png", type: "image/png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    url: "/winsteel",
    siteName: "WINSTEEL Engineering Works Pvt. Ltd.",
    title,
    description,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: "#002060",
  colorScheme: "light",
};

// Before paint: content that fades up on scroll is only hidden when JS runs (and motion is
// allowed), so without JS the page simply shows.
const js = "document.documentElement.classList.add('ws-js')";

export default function WinsteelLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the script below adds ws-js to <html> before React hydrates
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: js }} />
      </head>
      <body className="ws">{children}</body>
    </html>
  );
}
