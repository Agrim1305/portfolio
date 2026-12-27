"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useView } from "@/lib/step-scroll";

/* On a wide screen, the photo and the facts are one card on a lanyard. It
   drops in when About me arrives, swings until it is still, and can be pushed.
   On a phone the wrapper is not there at all, and they are simply on the page. */
export function IdCard({ children }: { children: React.ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const { id } = useView();
  const here = id === "about";

  useEffect(() => {
    const el = card.current!;
    const mm = gsap.matchMedia();
    mm.add("(min-width: 921px) and (prefers-reduced-motion: no-preference)", () => {
      if (!here) return void gsap.set(el, { yPercent: -135, rotation: -9 });
      gsap
        .timeline()
        .fromTo(el, { yPercent: -135 }, { yPercent: 0, duration: 0.95, ease: "back.out(1.15)" }, 0.12)
        .fromTo(el, { rotation: -9 }, { rotation: 0, duration: 3, ease: "elastic.out(1.1, 0.24)" }, 0.34);
      // Pushed by a hand: it follows, and lets go like a pendulum.
      let from: number | null = null;
      const swing = gsap.quickTo(el, "rotation", { duration: 0.25, ease: "power2.out" });
      const down = (e: PointerEvent) => {
        from = e.clientX;
        el.setPointerCapture(e.pointerId);
      };
      const move = (e: PointerEvent) => {
        if (from !== null) swing(gsap.utils.clamp(-16, 16, (from - e.clientX) * 0.07));
      };
      const up = () => {
        if (from === null) return;
        from = null;
        gsap.to(el, { rotation: 0, duration: 2.6, ease: "elastic.out(1.1, 0.22)", overwrite: "auto" });
      };
      const events = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: up } as Record<string, (e: PointerEvent) => void>;
      for (const [type, run] of Object.entries(events)) el.addEventListener(type, run as EventListener);
      return () => {
        for (const [type, run] of Object.entries(events)) el.removeEventListener(type, run as EventListener);
      };
    });
    return () => mm.revert();
  }, [here]);

  return (
    <div ref={card} className="id-card">
      <span className="id-strap" aria-hidden />
      {children}
    </div>
  );
}
