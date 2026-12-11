import { cn } from "@/lib/utils";

/**
 * Section heading: a sticker label, the display heading and an optional intro.
 * h2s rise line by line from a mask as they enter (data-reveal, run by the motion runtime);
 * page titles (h1) are never animated: they are often the largest element on the page.
 * `dim` greys the second phrase of a title ("Selected" + "work.").
 */
export function SectionHeader({
  label,
  title,
  dim,
  intro,
  id,
  as = "h2",
  align = "left",
  className,
  children,
}: {
  label?: string;
  title: string;
  dim?: string;
  intro?: string;
  id: string;
  as?: "h1" | "h2";
  align?: "left" | "center";
  className?: string;
  children?: React.ReactNode;
}) {
  const centred = align === "center";
  const text = (
    <>
      {title}
      {dim && (
        <>
          {" "}
          <span className="dim">{dim}</span>
        </>
      )}
    </>
  );
  return (
    <div className={cn("container-page", centred && "flex flex-col items-center text-center", className)}>
      {label && <p className="sticker w-fit">{label}</p>}
      {as === "h1" ? (
        <h1 id={id} className={cn("max-w-[16ch] text-h1", label && "mt-6")}>
          {text}
        </h1>
      ) : (
        <h2 id={id} data-reveal className={cn("max-w-[18ch] text-h2", label && "mt-6")}>
          {text}
        </h2>
      )}
      {intro && <p className="mt-5 max-w-[48ch] text-lead text-fg-muted">{intro}</p>}
      {children}
    </div>
  );
}
