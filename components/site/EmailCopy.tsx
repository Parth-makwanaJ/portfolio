"use client";

import { useEffect, useRef, useState } from "react";

/**
 * The email sticker in the header: the address (a mailto link) and a blue "Copy" button that
 * puts it on the clipboard and says so for a moment. Hidden on phones, where the menu has it.
 */
export function EmailCopy({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };

  return (
    <div className="sticker hidden h-11 gap-2 py-1 pr-1 pl-4 md:flex">
      <a href={`mailto:${email}`} className="text-small font-medium hover:text-blue">
        {email}
      </a>
      <button
        type="button"
        onClick={copy}
        className="btn btn-blue h-9 min-w-[4.5rem] px-3.5 text-small"
        aria-live="polite"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
