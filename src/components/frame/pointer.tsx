"use client";

import { useEffect, useRef } from "react";

const PRESS = "a, button, summary, label, select, [role=button], input[type=range]";
const TYPE = "input:not([type=range], [type=checkbox], [type=radio]), textarea, [contenteditable]";

/* The site's own mouse pointer: a dot where the mouse is, and a ring a moment
   behind it. Only with a real mouse and with motion allowed; otherwise, and
   until the mouse first moves, the system's own pointer is left alone.
   `data-cursor` on a link gives the word the ring says over it. */
export function Pointer() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const [dot, ring] = el.children as HTMLCollectionOf<HTMLElement>;
    const word = ring.querySelector("span")!;
    const root = document.documentElement;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) and (forced-colors: none)");
    if (!("showPopover" in el)) return;
    let x = 0;
    let y = 0;
    let rx = 0;
    let ry = 0;
    let size = 1;
    let want = 1;
    let pressed = 1;
    let raf = 0;
    let shown = false;
    let over: Element | null = null;

    const draw = () => {
      raf = 0;
      rx += (x - rx) * 0.2;
      ry += (y - ry) * 0.2;
      size += (want * pressed - size) * 0.2;
      ring.style.transform = `translate3d(${rx.toFixed(1)}px,${ry.toFixed(1)}px,0) scale(${size.toFixed(3)})`;
      if (Math.abs(x - rx) + Math.abs(y - ry) > 0.2 || Math.abs(want * pressed - size) > 0.005) wake();
    };
    const wake = () => (raf ||= requestAnimationFrame(draw));
    const hide = () => {
      if (!shown) return;
      shown = false;
      el.hidePopover();
      root.classList.remove("pointing");
    };
    const read = (target: Element) => {
      const press = target.closest(PRESS);
      const says = press?.closest<HTMLElement>("[data-cursor]")?.dataset.cursor;
      const on = target.closest(TYPE) ? "type" : says ? "say" : press ? "press" : "";
      if (says) word.textContent = says;
      // Inverted, a coloured button turns another colour: there, only the ring.
      const [r = 0, g = 0, b = 0] = press ? (getComputedStyle(press).backgroundColor.match(/[\d.]+/g) ?? []).map(Number) : [];
      const coloured = on === "press" && (Math.max(r, g, b) - Math.min(r, g, b) > 70 || Boolean(press?.closest(".hero-ring")));
      el.dataset.on = coloured ? "ring" : on;
      want = on === "say" ? 1.9 : on === "press" ? 1.5 : 1;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !mouse.matches || !(e.target instanceof Element)) return hide();
      x = e.clientX;
      y = e.clientY;
      // Whatever opens over the page opens over this too, so it comes up again.
      const layer = e.target.closest("dialog, [popover]");
      if (shown && layer && layer !== over) el.hidePopover();
      over = layer;
      if (!el.matches(":popover-open")) el.showPopover();
      if (!shown) {
        shown = true;
        rx = x;
        ry = y;
        root.classList.add("pointing");
      }
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      read(e.target);
      wake();
    };
    // The page can move under a mouse that is still.
    const scrolled = () => {
      const under = shown && document.elementFromPoint(x, y);
      if (under) read(under);
      if (shown) wake();
    };
    // A window that opens under a still mouse would cover this, with the
    // system's own pointer hidden too.
    const opened = (e: Event) => {
      if (!shown || e.target === el) return;
      el.hidePopover();
      el.showPopover();
      scrolled();
    };
    const down = () => {
      pressed = 0.74;
      wake();
    };
    const up = () => {
      pressed = 1;
      wake();
    };
    const left = (e: PointerEvent) => !e.relatedTarget && hide();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("scrollend", scrolled, { passive: true });
    document.addEventListener("pointerout", left);
    document.addEventListener("toggle", opened, true);
    return () => {
      cancelAnimationFrame(raf);
      hide();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("scrollend", scrolled);
      document.removeEventListener("pointerout", left);
      document.removeEventListener("toggle", opened, true);
    };
  }, []);
  return (
    <div ref={ref} popover="manual" aria-hidden className="pointer" data-on="">
      <i />
      <b>
        <span />
      </b>
    </div>
  );
}
