/* A mouse wheel moves a scroller in jumps. Here each one is a place to go, and
   the scroller glides there. Fingers, keys and the scrollbar are left to the
   browser, and so is anyone who asked for less motion. Returns the undo. */
export function smoothWheel(el: HTMLElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  let to = 0;
  let at = 0;
  let frame = 0;
  let then = 0;
  const run = (now: number) => {
    // The first frame can carry a time from just before the wheel turned.
    const dt = Math.max(0.001, Math.min(0.032, (now - then) / 1000));
    then = now;
    // Moved by something else, a key or a link: that has it now.
    if (Math.abs(el.scrollTop - at) > 2) return void (frame = 0);
    at += (to - at) * (1 - Math.exp(-dt * 9));
    if (Math.abs(to - at) < 0.5) at = to;
    el.scrollTo({ top: at, behavior: "instant" });
    frame = at === to ? 0 : requestAnimationFrame(run);
  };
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    // A window opened inside it, or a text box, scrolls itself.
    const own = (e.target as Element).closest("[data-own-scroll], textarea");
    if (own && own !== el && el.contains(own)) return;
    e.preventDefault();
    if (!frame) {
      to = at = el.scrollTop;
      then = performance.now();
      frame = requestAnimationFrame(run);
    }
    const delta = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? el.clientHeight : 1);
    to = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, to + delta));
  };
  el.addEventListener("wheel", wheel, { passive: false });
  return () => {
    cancelAnimationFrame(frame);
    el.removeEventListener("wheel", wheel);
  };
}
