import { ogContentType, ogSize, renderOg } from "@/lib/og";

export const alt = "Parth Makwana: solid backends, AI tools and fast websites";
export const size = ogSize;
export const contentType = ogContentType;

export default function Image() {
  return renderOg({ eyebrow: "Backend developer and tech lead · Ahmedabad", title: "Solid backends, AI tools and fast websites." });
}
