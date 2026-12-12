"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/cx";

/**
 * The centre sticker: plain links with one black pill that slides between them. On every page
 * the pill sits on the current route; on the home page it follows the section in view instead
 * (services, work, the "about me" board, contact), and hides above the first of them.
 */

const spy: [string, string][] = [
  ["services", "/services"],
  ["work", "/work"],
  ["play", "/about"],
  ["contact", "/contact"],
];

export function MainNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  const nav = useRef<HTMLElement>(null);
  const [section, setSection] = useState<string | null>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);

  const home = pathname === "/";
  const active = home ? section : (links.find((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))?.href ?? null);

  // scroll-spy on the home page
  useEffect(() => {
    if (!home) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = window.innerHeight * 0.45;
      let current: string | null = null;
      for (const [id, href] of spy) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = href;
      }
      setSection(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [home]);

  // the pill follows the active link
  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const place = () => {
      const a = active ? el.querySelector<HTMLElement>(`a[href="${active}"]`) : null;
      setPill(a ? { x: a.offsetLeft, w: a.offsetWidth } : null);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(el);
    void document.fonts?.ready.then(place);
    return () => ro.disconnect();
  }, [active]);

  return (
    <nav ref={nav} aria-label="Main" className="sticker pointer-events-auto absolute left-1/2 hidden h-11 -translate-x-1/2 gap-0.5 p-1 md:flex">
      <span
        aria-hidden="true"
        className="nav-pill"
        style={pill ? { transform: `translateX(${pill.x}px)`, width: pill.w, opacity: 1 } : { opacity: 0 }}
      />
      {links.map((l) => {
        const on = active === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={!home && on ? "page" : undefined}
            className={cx(
              "relative z-[1] flex h-9 items-center rounded-full px-3.5 text-small font-medium transition-colors duration-(--dur-base) ease-brand",
              on ? "text-bg" : "text-fg hover:bg-surface",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
