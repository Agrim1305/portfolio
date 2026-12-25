"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EMAIL, emailDraft } from "@/lib/aris-tools";
import type { Written } from "@/lib/written-answers";

export type How = Record<"job" | "read" | "used" | "limit", string>;

/* A written answer never reaches the server, so this is all that happened. */
export const WRITTEN_HOW: How = {
  job: "Answer a question I offered",
  read: "An answer written in advance and checked against Agrim's notes.",
  used: "No AI model and no tools.",
  limit: "I can only say what is written here. Type your own question to ask me properly.",
};

/* How an answer was made. For a typed question every word comes from the
   server, from what it really did (howItWent in lib/aris-tools.ts). */
export function HowIGotThis({ how }: { how: How }) {
  return (
    <details className="how">
      <summary>How I got this</summary>
      <dl>
        {(
          [
            ["Job", how.job],
            ["I read", how.read],
            ["I used", how.used],
            ["My limit", how.limit],
          ] as const
        ).map(([term, text]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

/* An email to Agrim for the visitor to change and send. The link opens their
   own mail app with what is in the box; nothing on this site can send it. */
export function EmailDraft({ topic }: { topic: string }) {
  const [text, setText] = useState(() => emailDraft(topic));
  const [open, setOpen] = useState(true);
  if (!open) return <p className="draft-gone">No problem. Nothing was sent.</p>;
  return (
    <div className="draft" role="group" aria-label="Draft email to Agrim">
      <p>To: {EMAIL}</p>
      <textarea aria-label="Your email to Agrim" value={text} maxLength={1500} rows={7} onChange={(e) => setText(e.target.value)} />
      <p>Change anything you like. Nothing goes out until you press send in your own email.</p>
      <div>
        {/* encodeURIComponent, not URLSearchParams, whose "+" for a space
            reaches the mail app as a plus. */}
        <a href={`mailto:${EMAIL}?subject=${encodeURIComponent("Your portfolio")}&body=${encodeURIComponent(text)}`}>
          Open it in my email
        </a>
        <button type="button" onClick={() => setOpen(false)}>
          No thanks
        </button>
      </div>
    </div>
  );
}

const GAP = 10;
const EDGE = 12;

/* The page dims around one thing, with its answer beside it. Any move of the
   page, a press elsewhere, or Escape puts it away. */
export function Spotlight({
  written,
  target,
  onClose,
  onMore,
}: {
  written: Written;
  target: Element;
  onClose: () => void;
  onMore: () => void;
}) {
  const ring = useRef<HTMLDivElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useLayoutEffect(() => {
    const box = bubble.current!;
    // Out of reach, or under the bar or the floating button.
    const seen = target.getBoundingClientRect();
    if (seen.top < 90 || seen.bottom > window.innerHeight - 100) {
      const steps = "step" in document.documentElement.dataset;
      target.scrollIntoView({ block: steps ? "nearest" : "center", behavior: "instant" });
    }
    const place = () => {
      // Around the words, not the empty rest of their line.
      const words = document.createRange();
      words.selectNodeContents(target);
      const r = (target.matches("button") ? target : words).getBoundingClientRect();
      const { innerWidth: vw, innerHeight: vh } = window;
      const { offsetWidth: w, offsetHeight: h } = box;
      Object.assign(ring.current!.style, {
        left: `${r.left - GAP}px`,
        top: `${r.top - GAP}px`,
        width: `${r.width + GAP * 2}px`,
        height: `${r.height + GAP * 2}px`,
      });
      const middle = r.top + r.height / 2 - h / 2;
      const [x, y] =
        r.right + GAP * 2 + w <= vw - EDGE
          ? [r.right + GAP * 2, middle]
          : r.left - GAP * 2 - w >= EDGE
            ? [r.left - GAP * 2 - w, middle]
            : r.bottom + GAP * 2 + h <= vh - EDGE
              ? [r.left, r.bottom + GAP * 2]
              : [r.left, r.top - GAP * 2 - h];
      box.style.left = `${Math.max(EDGE, Math.min(x, vw - w - EDGE))}px`;
      box.style.top = `${Math.max(EDGE, Math.min(y, vh - h - EDGE))}px`;
    };
    place();
    // "How I got this" makes it taller.
    const size = new ResizeObserver(place);
    size.observe(box);
    first.current?.focus({ preventScroll: true });
    return () => size.disconnect();
  }, [target]);

  useEffect(() => {
    const away = () => close.current();
    const press = (e: PointerEvent) => !bubble.current?.contains(e.target as Node) && away();
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      away();
    };
    // Once its own scroll into view has been reported.
    const listen = window.setTimeout(() => document.addEventListener("scroll", away, { capture: true, passive: true }), 150);
    window.addEventListener("resize", away);
    window.addEventListener("pointerdown", press, { capture: true });
    window.addEventListener("keydown", key, { capture: true });
    return () => {
      clearTimeout(listen);
      document.removeEventListener("scroll", away, { capture: true });
      window.removeEventListener("resize", away);
      window.removeEventListener("pointerdown", press, { capture: true });
      window.removeEventListener("keydown", key, { capture: true });
    };
  }, []);

  return (
    <>
      <div ref={ring} aria-hidden className="spot-ring" />
      <div ref={bubble} role="dialog" aria-modal="false" aria-labelledby="spot-question" aria-describedby="spot-answer" className="spot-answer">
        <h2 id="spot-question">{written.q}</h2>
        <p id="spot-answer">{written.a}</p>
        <HowIGotThis how={WRITTEN_HOW} />
        <div>
          <button ref={first} type="button" onClick={onClose}>
            Got it
          </button>
          <button type="button" onClick={onMore}>
            Ask something else
          </button>
        </div>
      </div>
    </>
  );
}
