import type { MetadataRoute } from "next";
import { site } from "@/content/site";

/** Web app manifest, served at /manifest.webmanifest (Next adds the <link> itself). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    description:
      "Parth Makwana builds solid backends, AI tools and fast websites. Backend developer and tech lead in Ahmedabad, India: Laravel, Node.js, AI, AWS and Shopify.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      // 192px lives in public/icons; the 512px icon is app/icon.png, served at /icon.png.
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
