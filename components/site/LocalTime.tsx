"use client";

import { useEffect, useState } from "react";

/**
 * Two clocks: Parth's (Ahmedabad, IST) and the visitor's own, with the difference between them.
 * Live: ticks every minute. Rendered empty on the server; the times appear after hydration so
 * the HTML never carries a time that is already wrong.
 */
export function LocalTime({ city, timeZone, note }: { city: string; timeZone: string; note: string }) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, []);

  const fmt = (d: Date, tz?: string) =>
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz }).format(d);
  const visitorZone = now ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  const visitorCity = (visitorZone.split("/").pop()?.replace(/_/g, " ") ?? "").replace("Calcutta", "Kolkata");

  // Offset between the two zones, in minutes, from the formatted parts (no date library).
  let diff = "";
  if (now) {
    const minutesIn = (tz?: string) => {
      const p = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz }).formatToParts(now);
      const h = Number(p.find((x) => x.type === "hour")?.value ?? 0) % 24;
      const m = Number(p.find((x) => x.type === "minute")?.value ?? 0);
      return h * 60 + m;
    };
    let d = minutesIn(timeZone) - minutesIn();
    if (d > 720) d -= 1440;
    if (d < -720) d += 1440;
    const abs = Math.abs(d);
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    const span = [h ? `${h}h` : "", m ? `${m}m` : ""].filter(Boolean).join(" ");
    diff = d === 0 ? "Same time as you" : `${span} ${d > 0 ? "ahead of" : "behind"} you`;
  }

  const card = "card-outline flex flex-col gap-1 p-4 text-fg";
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className={card}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-[1.0625rem] font-bold">{city}</p>
          <span className="sticker sticker-lime h-7 px-2.5 text-[0.75rem]">home base</span>
        </div>
        <p className="font-display text-[2.5rem] leading-none font-extrabold tabular-nums">
          {now ? fmt(now, timeZone) : <span className="text-fg-muted">··:··</span>}
        </p>
        <p className="text-small text-fg-muted">{note}</p>
      </div>
      <div className={card}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-display text-[1.0625rem] font-bold">{visitorCity || "Where you are"}</p>
          <span className="sticker h-7 px-2.5 text-[0.75rem]">you</span>
        </div>
        <p className="font-display text-[2.5rem] leading-none font-extrabold tabular-nums">
          {now ? fmt(now) : <span className="text-fg-muted">··:··</span>}
        </p>
        <p className="text-small text-fg-muted">{diff ? `${city} is ${diff.charAt(0).toLowerCase()}${diff.slice(1)}` : "Your local time"}</p>
      </div>
    </div>
  );
}
