"use client";

import { useEffect, useRef, useState } from "react";
import { openAsk, toggleAsk } from "@/components/ask-agrim";
import { Cloud } from "@/components/cloud";
import { storyQuestions } from "@/lib/written-answers";

/* Aris in the corner of a case study. The window is a dialog, so the one on
   the page can't be reached from it. His chat opens here, over the story. */
export function StoryAris({ id }: { id: string }) {
  const [first] = storyQuestions(id);
  const button = useRef<HTMLButtonElement>(null);
  const [offering, setOffering] = useState(false);
  // He offers his first question once, where there is room for it.
  useEffect(() => {
    if (!window.matchMedia("(min-width: 921px)").matches) return;
    const offer = setTimeout(() => setOffering(true), 2600);
    const stop = setTimeout(() => setOffering(false), 11000);
    return () => {
      clearTimeout(offer);
      clearTimeout(stop);
    };
  }, []);
  const ask = (open: () => void) => {
    setOffering(false);
    // The bubble is about to go, and the chat hands focus back to him.
    button.current?.focus();
    open();
  };
  return (
    <div
      className="story-aris"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !offering) return;
        e.preventDefault();
        e.stopPropagation();
        setOffering(false);
        button.current?.focus();
      }}
    >
      {offering && (
        <div className="story-aris-says" role="status">
          <button type="button" onClick={() => ask(() => openAsk(first))}>
            {first.q}
          </button>
        </div>
      )}
      <button ref={button} type="button" aria-label="Ask Aris about this" aria-controls="ask-agrim" onClick={() => ask(toggleAsk)}>
        <Cloud live />
      </button>
    </div>
  );
}
