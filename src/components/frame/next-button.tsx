"use client";

import { ArrowDown } from "lucide-react";
import { next, useView } from "@/lib/step-scroll";

/* A way in, on the first screen only. After that the page simply scrolls. */
export function NextButton() {
  const { id } = useView();
  return (
    <button type="button" className="next-button" data-gone={(id && id !== "top") || undefined} onClick={next}>
      See my work
      <span>
        <ArrowDown aria-hidden />
      </span>
    </button>
  );
}
