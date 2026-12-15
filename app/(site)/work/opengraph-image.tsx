import { ogContentType, ogSize, renderOg } from "@/lib/og";

export const alt = "Work by Parth Makwana: backends, AI tools, SaaS platforms and Shopify stores";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOg({ eyebrow: "Work", title: "Backends, AI tools, SaaS and Shopify stores." });
}
