"use client";

import { CLOUD_PATH, EYES } from "@/components/cloud";

/* What the opening draws in (see boot-script.ts, which plays it, possibly
   before React is here). First on the page, so nothing is ever painted
   without it. React leaves the parts the script changes as it finds them. */
export function Opening() {
  return (
    <div aria-hidden className="opening">
      <div className="opening-name" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />
      <div className="opening-sheet" suppressHydrationWarning />
      <div className="opening-wash" suppressHydrationWarning />
      <div className="opening-aris">
        <svg viewBox="0 0 395 340">
          <path d={CLOUD_PATH} />
          {EYES.map((cx) => (
            <rect key={cx} x={cx - 17} y={156.8} width={34} height={77.4} rx={17} />
          ))}
        </svg>
      </div>
    </div>
  );
}
