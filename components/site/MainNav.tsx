"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";

/** The centre sticker: plain links, the current page in a black pill. */
export function MainNav({ links }: { links: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="sticker pointer-events-auto absolute left-1/2 hidden h-11 -translate-x-1/2 gap-0.5 p-1 md:flex">
      {links.map((l) => {
        const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex h-9 items-center rounded-full px-3.5 text-small font-medium transition-colors duration-(--dur-fast) ease-brand",
              active ? "bg-fg text-bg" : "text-fg hover:bg-surface",
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
