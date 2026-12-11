import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/** Shared Open Graph image (1200x630): white, heavy grotesque headline, one blue sticker. */
export const ogSize = { width: 1200, height: 630 };
export const ogContentType = "image/png";

const fontDir = join(process.cwd(), "assets/fonts");

export async function renderOg({ eyebrow, title, footer }: { eyebrow: string; title: string; footer?: string }) {
  const [display, regular, medium] = await Promise.all([
    readFile(join(fontDir, "bricolage-grotesque-latin-800-normal.woff")),
    readFile(join(fontDir, "geist-sans-latin-400-normal.woff")),
    readFile(join(fontDir, "geist-sans-latin-500-normal.woff")),
  ]);

  // Long titles step down in size so they always fit in three lines.
  const size = title.length > 48 ? 76 : title.length > 28 ? 96 : 116;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#ffffff",
          color: "#141414",
          padding: "60px 68px",
          fontFamily: "Geist",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, fontWeight: 500 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: 999,
              border: "2px solid #141414",
              boxShadow: "3px 3px 0 0 #141414",
              background: "#ffffff",
            }}
          >
            Parth Makwana
          </div>
          <span style={{ color: "#6e6e69" }}>{eyebrow}</span>
        </div>

        <div
          style={{
            display: "flex",
            fontFamily: "Bricolage Grotesque",
            fontWeight: 800,
            fontSize: size,
            lineHeight: 1,
            letterSpacing: -size * 0.035,
            maxWidth: 1040,
          }}
        >
          {title}
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 24 }}>
          <span style={{ color: "#6e6e69" }}>{footer ?? "Shopify · Laravel · Node.js · Speed · SEO"}</span>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: 999,
              background: "#1f3dff",
              color: "#ffffff",
              fontWeight: 500,
            }}
          >
            parthdev.co.in
          </div>
        </div>
      </div>
    ),
    {
      ...ogSize,
      fonts: [
        { name: "Bricolage Grotesque", data: display, weight: 800, style: "normal" },
        { name: "Geist", data: regular, weight: 400, style: "normal" },
        { name: "Geist", data: medium, weight: 500, style: "normal" },
      ],
    },
  );
}
