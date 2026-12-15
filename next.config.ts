import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // deploy.sh builds into a separate folder and swaps it in only when the build succeeds, so a
  // failed build never touches the running site. `next start` keeps the default.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  experimental: {
    // radix-ui is one barrel that re-exports every primitive; load only what is used.
    optimizePackageImports: ["radix-ui"],
    // Tailwind output is small (~11 KB gzipped); inlining it removes the render-blocking request.
    inlineCss: true,
    // Two root layouts (app/(site)/ for the portfolio, app/winsteel/ for the client page): a URL
    // that matches no route gets app/global-not-found.tsx, which wraps the portfolio's 404 in the
    // portfolio's layout.
    globalNotFound: true,
  },
  images: {
    // Images are resized by the remote host in content/site.ts (imageCdn), not by this server.
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    // The resizer stops cropping above the source width (~1900px), so cap at 1600.
    deviceSizes: [640, 828, 1080, 1280, 1600],
    imageSizes: [256, 384],
  },
  async redirects() {
    return [
      {
        // Old resume URL had a space in the filename.
        source: "/Parth%20Makwana.pdf",
        destination: "/parth-makwana-resume.pdf",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        // Self-hosted fonts (app/globals.css). Rename the file if a font ever changes.
        source: "/fonts/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/icon.png",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
