import Image from "next/image";
import Link from "next/link";
import { EmailCopy } from "@/components/site/EmailCopy";
import { MainNav } from "@/components/site/MainNav";
import { MobileMenu } from "@/components/site/MobileMenu";
import { contact, profile } from "@/content/site";

export const navLinks = [
  { href: "/services", label: "Services" },
  { href: "/work", label: "Work" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

/**
 * Floating header: three stickers over the page. The mark on the left, the navigation in the
 * middle, the email with a copy button on the right. Nothing behind them: the page scrolls
 * under. On phones the navigation collapses into a menu button.
 */
export function Header() {
  return (
    <>
      {/* The bar is fixed; this spacer holds its place so content never shifts. */}
      <div aria-hidden="true" className="h-20 md:h-24" />
      <header className="pointer-events-none fixed inset-x-0 top-0 z-50">
        <div className="container-page flex h-20 items-center justify-between gap-4 md:h-24">
          <Link
            href="/"
            aria-label={`${profile.name}, home`}
            className="sticker pointer-events-auto h-11 gap-2.5 pr-4 pl-1.5 transition-transform duration-(--dur-fast) ease-brand hover:-translate-y-px"
          >
            <Image src="/icon.png" alt="" width={32} height={32} unoptimized className="size-8 rounded-full" />
            <span className="font-display text-[1.0625rem] font-bold tracking-[-0.01em]">{profile.firstName}</span>
          </Link>

          <MainNav links={navLinks} />

          <div className="pointer-events-auto flex items-center gap-3">
            <EmailCopy email={contact.email} />
            <MobileMenu links={navLinks} email={contact.email} />
          </div>
        </div>
      </header>
    </>
  );
}
