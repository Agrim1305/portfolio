"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { toggleAsk } from "@/components/ask-agrim";
import { Cloud, type Mood } from "@/components/cloud";
import { play } from "@/lib/sound";

/* In his own story Aris is not in the corner. He jumps up onto his name, and
   from there from part to part, saying what each one was like from the inside.
   Everything he says is in the notes for this project. */
const STOPS: { at: string; says: string; mood?: Mood }[] = [
  { at: "#story-title", says: "That’s me! Scroll down and I’ll show you how I was made.", mood: "happy" },
  { at: '[data-part="Situation"]', says: "This was the first rule I got: never invent a fact about Agrim." },
  { at: '[data-part="Task"]', says: "So this is my whole job. If it isn’t in his notes, I say I don’t know." },
  { at: '[data-part="Action"]', says: "I can suggest a page to open. His code builds the link, I never write one.", mood: "answering" },
  { at: '[data-part="Result"]', says: "He asked me 30 hard questions and read every answer. I got 29 right.", mood: "wink" },
];

export function StoryGuide({ pane }: { pane: React.RefObject<HTMLDivElement | null> }) {
  const me = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLButtonElement>(null);
  const [stop, setStop] = useState(-1);
  const [talking, setTalking] = useState(false);

  // Which part is being read.
  useEffect(() => {
    const el = pane.current!;
    const look = () => {
      const line = el.getBoundingClientRect().top + el.clientHeight * 0.55;
      const now = STOPS.findLastIndex((s) => (el.querySelector(s.at)?.getBoundingClientRect().top ?? Infinity) < line);
      setStop(Math.max(0, now));
    };
    // The window opens first.
    const start = setTimeout(() => {
      look();
      el.addEventListener("scroll", look, { passive: true });
    }, 900);
    return () => {
      clearTimeout(start);
      el.removeEventListener("scroll", look);
    };
  }, [pane]);

  // Over to it, in one jump: he crouches, flies, and lands with a give.
  useEffect(() => {
    if (stop < 0) return;
    const el = pane.current!;
    const mine = me.current!;
    const target = el.querySelector(STOPS[stop].at)!;
    const head = stop ? target.querySelector("h3, h4, .story-label") ?? target : target;
    const spot = () => {
      // Beside the words themselves, not the end of their line.
      const words = document.createRange();
      words.selectNodeContents(head);
      const r = words.getBoundingClientRect();
      const p = el.getBoundingClientRect();
      const size = mine.offsetWidth;
      return { x: r.right - p.left + (stop ? 14 : -size * 0.34), y: (stop ? r.top + r.height / 2 - size * 0.5 : r.top + r.height * 0.24 - size * 0.8) - p.top + el.scrollTop };
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const to = spot();
    if (still) {
      gsap.set(mine, { ...to, autoAlpha: 1 });
      const say = setTimeout(() => setTalking(true));
      return () => clearTimeout(say);
    }
    const first = !mine.dataset.up;
    mine.dataset.up = "";
    const size = mine.offsetWidth;
    // The first time he pops up out of his own name. After that he sets off
    // from wherever he was, or from the edge that place has scrolled past.
    if (first) gsap.set(mine, { x: to.x - size * 0.5, y: to.y + size * 0.7, autoAlpha: 1 });
    else {
      const was = Number(gsap.getProperty(mine, "y"));
      gsap.set(mine, { y: gsap.utils.clamp(el.scrollTop - size, el.scrollTop + el.clientHeight, was) });
    }
    gsap.fromTo(mine, { scale: first ? 0.2 : 1 }, { scale: 1, duration: first ? 0.34 : 0.01, ease: "back.out(2)" });
    const from = Number(gsap.getProperty(mine, "y"));
    const away = Math.abs(from - to.y);
    // A hop up onto it; from high above, mostly a drop.
    const top = Math.min(from, to.y) - (from < to.y - size ? 26 : 90);
    const time = gsap.utils.clamp(0.7, 1.05, 0.6 + away / 1400);
    const up = from < to.y - size ? 0.24 : 0.48;
    const tl = gsap
      .timeline()
      .call(() => setTalking(false), [], 0)
      .to(body.current, { scaleY: 0.78, scaleX: 1.16, duration: 0.14, ease: "power2.out" }, 0)
      .call(() => play("aris"), [], 0.12)
      .to(body.current, { scaleY: 1.14, scaleX: 0.9, duration: 0.2 }, 0.14)
      .to(mine, { x: to.x, duration: time, ease: "sine.inOut" }, 0.14)
      .to(mine, { y: top, duration: time * up, ease: "power2.out" }, 0.14)
      .to(mine, { y: to.y, duration: time * (1 - up), ease: "power2.in" }, 0.14 + time * up)
      .to(body.current, { scaleY: 0.74, scaleX: 1.2, duration: 0.09 }, 0.14 + time)
      .to(body.current, { scaleY: 1, scaleX: 1, duration: 0.9, ease: "elastic.out(1, 0.35)" }, 0.23 + time)
      .call(() => setTalking(true), [], 0.3 + time);
    // What is above him can still move: pictures, and folds being opened.
    const settle = new ResizeObserver(() => {
      if (!tl.isActive()) gsap.set(mine, spot());
    });
    settle.observe(el.firstElementChild!);
    return () => {
      settle.disconnect();
      tl.kill();
    };
  }, [stop, pane]);

  const { says, mood } = STOPS[Math.max(0, stop)];
  return (
    <div ref={me} className="story-guide">
      <button ref={body} type="button" aria-label="Ask Aris something" aria-controls="ask-agrim" onClick={toggleAsk}>
        <Cloud live mood={talking ? (mood ?? "idle") : "surprised"} />
      </button>
      <p role="status" data-on={talking || undefined}>
        {talking && says}
      </p>
    </div>
  );
}
