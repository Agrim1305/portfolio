"use client";

import { ArrowDown } from "lucide-react";
import { sections } from "@/lib/sections";
import { next, useView } from "@/lib/step-scroll";

/* The one floating button: what the next gesture does, as a click. Words on
   the first screen, then only an arrow, still named for a screen reader. Shown
   only where the page steps (see frame.css). */
export function NextButton() {
  const { id, more, panelsLeft } = useView();
  const i = Math.max(0, sections.findIndex((s) => s.id === id));
  const last = i === sections.length - 1 && !more;
  const label = i === 0 ? "See my work" : more ? "Read on" : panelsLeft ? "Next" : last ? "Back to top" : sections[i + 1].label;
  return (
    <button type="button" className="next-button" data-last={last || undefined} aria-label={i ? label : undefined} onClick={next}>
      {i === 0 && label}
      <span>
        <ArrowDown aria-hidden />
      </span>
    </button>
  );
}
