import type { MetadataRoute } from "next";
import { site } from "@/content/site";

/**
 * The portfolio's web app manifest, served at /manifest.webmanifest and linked from the portfolio's
 * layout (app/(site)/layout.tsx, metadata.manifest). It is a route handler rather than
 * app/manifest.ts because Next.js links a manifest.ts from every route, and the WINSTEEL client
 * page (app/winsteel/) must not carry the portfolio's manifest. Built once, at build time.
 */
export const dynamic = "force-static";

const manifest: MetadataRoute.Manifest = {
  name: site.name,
  short_name: site.name,
  description:
    "Parth Makwana builds solid backends, AI tools and fast websites. Backend developer and tech lead in Ahmedabad, India: Laravel, Node.js, AI, AWS and Shopify.",
  start_url: "/",
  display: "standalone",
  background_color: "#ffffff",
  theme_color: "#ffffff",
  // my glasses, white on the brand blue (scripts/glasses-icon.py); the maskable one keeps the
  // glasses inside the safe circle
  icons: [
    { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
};

export function GET() {
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
