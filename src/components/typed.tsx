"use client";

import { useEffect, useRef, useState } from "react";
import { useView } from "@/lib/step-scroll";

const LETTER_MS = 26;

/* A project's one line, typed out the first time its section comes up. The
   whole line is always there, for a screen reader and for find in page; the
   untyped part is only unpainted, so nothing moves. */
export function Typed({ section, className, children }: { section: string; className: string; children: string }) {
  const { id } = useView();
  const here = id === section;
  const [typed, setTyped] = useState(children.length);
  const played = useRef(false);

  useEffect(() => {
    if (!here || played.current || !document.documentElement.hasAttribute("data-step")) return;
    played.current = true;
    let start = 0;
    const tick = (now: number) => {
      start ||= now;
      const n = Math.floor((now - start) / LETTER_MS);
      setTyped(Math.min(n, children.length));
      if (n < children.length) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [here, children]);

  return (
    <p className={className}>
      {children.slice(0, typed)}
      {typed < children.length && <i>{children.slice(typed)}</i>}
    </p>
  );
}
