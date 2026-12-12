import { ogContentType, ogSize, renderOg } from "@/lib/og";

export const alt = "Services by Parth Makwana: backends, AI, cloud, Shopify, speed and SEO";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOg({ eyebrow: "Services", title: "Backends, AI, cloud, Shopify, speed and SEO." });
}
