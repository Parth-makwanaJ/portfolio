"use client";

/**
 * Swaps the static board (server-rendered, complete without JavaScript) for the interactive one
 * once it is near the screen, so the board's code is never in the home page's first JavaScript.
 */

import dynamic from "next/dynamic";
import { useRef } from "react";
import { useInView } from "@/lib/hooks";
import type { PlayThing } from "@/components/home/PlayObject";

const Board = dynamic(() => import("@/components/home/PlayBoard").then((m) => m.PlayBoard), { ssr: false });

export function PlayLazy({ apps, items, children }: { apps: PlayThing[]; items: PlayThing[]; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { rootMargin: "320px 0px" });
  return <div ref={ref}>{near ? <Board apps={apps} items={items} /> : children}</div>;
}
