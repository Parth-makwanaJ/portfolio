import Image from "next/image";
import type { Image as ImageData } from "@/content/site";
import { cx } from "@/lib/cx";

/**
 * The one frame every project screenshot sits in: a small browser window (three dots and the
 * site's address) on a light mat, at a fixed 2:1 ratio so there is no layout shift.
 * Screenshots keep their own ratio (object-contain), so nothing is cropped.
 */
export function ProjectFrame({
  image,
  host,
  sizes,
  preload = false,
  className,
  imageClassName,
}: {
  image: ImageData;
  /** Shown in the address bar; omitted for projects without a public site. */
  host?: string | null;
  sizes: string;
  preload?: boolean;
  className?: string;
  imageClassName?: string;
}) {
  return (
    <div className={cx("relative flex aspect-[2/1] flex-col overflow-hidden rounded-[var(--radius-inner)] bg-bg shadow-[inset_0_0_0_1px_var(--rule)]", className)}>
      <div aria-hidden="true" className="flex h-7 shrink-0 items-center gap-1.5 border-b border-rule px-3 text-[0.6875rem] text-fg-muted">
        <span className="size-2 rounded-full bg-rule-strong" />
        <span className="size-2 rounded-full bg-rule-strong" />
        <span className="size-2 rounded-full bg-rule-strong" />
        {host && <span className="ml-2 truncate rounded-full bg-surface px-2 py-0.5 leading-4">{host}</span>}
      </div>
      <div className="relative min-h-0 flex-1 p-[2.5%] pb-0">
        <Image
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          sizes={sizes}
          preload={preload}
          className={cx("size-full rounded-t-md object-contain object-top", imageClassName)}
        />
      </div>
    </div>
  );
}
