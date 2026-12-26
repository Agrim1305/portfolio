"use client";

import { useEffect, useRef } from "react";

/* Marks itself once it is well on screen, for the stylesheet to move. */
export function Seen({ as: Tag = "div", ...rest }: { as?: "div" | "dl"; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement & HTMLDListElement>(null);
  useEffect(() => {
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) e.target.setAttribute("data-seen", "");
      },
      { rootMargin: "0px 0px -18%" },
    );
    watcher.observe(ref.current!);
    return () => watcher.disconnect();
  }, []);
  return <Tag ref={ref} {...rest} />;
}
