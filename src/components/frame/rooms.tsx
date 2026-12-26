"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import gsap from "gsap";
import { isPlainClick } from "@/components/frame/page-cover";
import { rooms, sectionFor } from "@/lib/sections";
import { play } from "@/lib/sound";
import { focusOn, ROOM_EVENT, setRoom } from "@/lib/step-scroll";

const isRoom = (id: string) => rooms.some((r) => r.id === id);
const inAddress = () => {
  const id = window.location.hash.slice(1);
  return isRoom(id) ? id : null;
};
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* A room: the internship or a project, on the whole screen, over the wall it
   was opened from. The card itself grows into it, and folds back into its
   place on the way out. The top bar and Aris stay. */
export function Rooms({ pages }: { pages: Record<string, React.ReactNode> }) {
  const [open, setOpen] = useState<string | null>(null);
  const pane = useRef<HTMLDivElement>(null);
  // What it grows from: a card, a button, or nothing under the page change.
  const from = useRef<Element | null>(null);
  const busy = useRef(false);

  function show(id: string | null, source: Element | null) {
    if (busy.current || id === open) return;
    from.current = source;
    setRoom(id);
    setOpen(id);
  }

  useLayoutEffect(() => {
    const main = document.querySelector("main")!;
    main.inert = open !== null;
    document.documentElement.toggleAttribute("data-room", open !== null);
    if (!open) return;
    const el = pane.current!;
    const page = el.querySelector<HTMLElement>(".page")!;
    el.scrollTop = 0;
    focusOn(page);
    const source = from.current;
    if (!source || still()) {
      page.dataset.in = "";
      return;
    }
    busy.current = true;
    play("room");
    const r = source.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(source).borderRadius) || 0;
    // The card's own face, over the room, going as the room comes.
    const face = source.matches("[data-card]") ? (source.cloneNode(true) as HTMLElement) : null;
    if (face) {
      face.removeAttribute("id");
      face.ariaHidden = "true";
      Object.assign(face.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, margin: "0", zIndex: "3", transform: "none", opacity: "1" });
      // The wall's own rules dress it.
      const wall = document.createElement("ul");
      wall.className = "wall-cards room-face";
      wall.append(face);
      el.append(wall);
    }
    const clear = () => el.querySelector(".room-face")?.remove();
    const inner = page.querySelector<HTMLElement>(".page-scroll, .viemo-in")!;
    const scene = page.querySelector(".project-scene");
    const width = window.innerWidth;
    const height = window.innerHeight;
    const clip = { t: r.top, r: width - r.right, b: height - r.bottom, l: r.left, c: radius };
    const cut = () => (el.style.clipPath = `inset(${clip.t}px ${clip.r}px ${clip.b}px ${clip.l}px round ${clip.c}px)`);
    cut();
    const tl = gsap.timeline({
      onComplete: () => {
        clear();
        el.style.clipPath = "";
        gsap.set([inner, scene], { clearProps: "transform,opacity" });
        busy.current = false;
      },
    });
    tl.to(clip, { t: 0, r: 0, b: 0, l: 0, c: 0, duration: 0.95, ease: "expo.inOut", onUpdate: cut }, 0)
      .from(inner, { opacity: 0, scale: 0.9, y: 70, duration: 0.7, ease: "expo.out" }, 0.42)
      .call(() => void (page.dataset.in = ""), [], 0.5);
    if (face) tl.to(face, { opacity: 0, scale: 1.25, duration: 0.45, ease: "power2.in" }, 0.05);
    if (scene) tl.from(scene, { scale: 1.35, duration: 1.2, ease: "expo.out" }, 0.1);
    return () => {
      tl.kill();
      clear();
      busy.current = false;
      el.style.clipPath = "";
    };
  }, [open]);

  function leave() {
    setRoom(null);
    setOpen(null);
  }

  /* Back to the wall: the room folds into its own card, which gives a little. */
  function close() {
    if (!open || busy.current) return;
    if (window.location.hash === `#${open}`) window.history.replaceState(null, "", "#work");
    const card = document.querySelector<HTMLElement>(`[data-card="${open}"]`);
    const el = pane.current!;
    const r = card?.getBoundingClientRect();
    const done = () => {
      // Gone another way while it folded.
      if (pane.current !== el) return;
      busy.current = false;
      el.style.clipPath = "";
      leave();
      requestAnimationFrame(() => card?.querySelector("a")?.focus({ preventScroll: true }));
    };
    if (!card || !r || still() || r.bottom < 0 || r.top > window.innerHeight) return done();
    busy.current = true;
    play("room", -1);
    const clip = { t: 0, r: 0, b: 0, l: 0, c: 0 };
    gsap
      .timeline()
      .to(clip, {
        t: r.top,
        r: window.innerWidth - r.right,
        b: window.innerHeight - r.bottom,
        l: r.left,
        c: 28,
        duration: 0.62,
        ease: "expo.inOut",
        onUpdate: () => void (el.style.clipPath = `inset(${clip.t}px ${clip.r}px ${clip.b}px ${clip.l}px round ${clip.c}px)`),
      })
      .to(el, { opacity: 0, duration: 0.24 }, 0.4)
      .call(done, [], 0.65)
      .fromTo(card, { scale: 1.05 }, { scale: 1, duration: 0.8, ease: "elastic.out(1, 0.5)", clearProps: "scale" }, 0.5);
  }

  const at = rooms.findIndex((r) => r.id === open);
  const beside = (by: number) => rooms[(at + by + rooms.length) % rooms.length];
  function go(id: string, source: Element) {
    // Still opening: the address must not go on without the room.
    if (busy.current) return;
    window.history.replaceState(null, "", `#${id}`);
    show(id, source);
  }

  const onAsk = useEffectEvent((e: Event) => {
    const { detail } = e as CustomEvent<string | null>;
    busy.current = false;
    show(detail, null);
  });
  const onAddress = useEffectEvent(() => {
    const id = inAddress();
    if (id && id !== open) show(id, document.querySelector(`[data-card="${id}"]`));
    // Another section's address: the page goes there, and shuts the room itself.
    else if ((sectionFor(window.location.hash)?.id ?? "work") !== "work") return;
    // Back can come while the room is still opening.
    else if (!id && busy.current) leave();
    else if (!id) close();
  });
  const onClick = useEffectEvent((e: MouseEvent) => {
    const link = e.target instanceof Element ? e.target.closest("a") : null;
    // The wall's links lead to a page of its own, for a new tab.
    const id = link?.dataset.opens ?? link?.getAttribute("href")?.match(/^#(.+)$/)?.[1];
    // A link in a window goes through the page change, which closes the window.
    if (!link || !id || !isRoom(id) || !isPlainClick(e) || link.closest("dialog")) return;
    e.preventDefault();
    e.stopPropagation();
    if (busy.current) return;
    window.history.pushState(null, "", `#${id}`);
    show(id, link.closest("[data-card]") ?? link);
  });
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === "Escape" && open && !document.querySelector("dialog[open]")) close();
  });
  useEffect(() => {
    const ask = (e: Event) => onAsk(e);
    const address = () => onAddress();
    const click = (e: MouseEvent) => onClick(e);
    const key = (e: KeyboardEvent) => onKey(e);
    // A link straight to a room, or to a story told in one: asked for before
    // this was listening.
    const linked = sectionFor(window.location.hash)?.id;
    if (linked && isRoom(linked)) queueMicrotask(() => window.dispatchEvent(new CustomEvent(ROOM_EVENT, { detail: linked })));
    window.addEventListener(ROOM_EVENT, ask);
    window.addEventListener("popstate", address);
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener(ROOM_EVENT, ask);
      window.removeEventListener("popstate", address);
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", key);
      document.documentElement.removeAttribute("data-room");
    };
  }, []);

  if (!open) return null;
  return (
    <>
      <div ref={pane} key={open} className="room" role="dialog" aria-labelledby={`${open}-title`} data-own-scroll>
        {pages[open]}
      </div>
      <div className="room-bar" role="group" aria-label="Look around">
        <button type="button" aria-label={`Before this: ${beside(-1).label}`} onClick={(e) => go(beside(-1).id, e.currentTarget)}>
          <ArrowLeft aria-hidden />
        </button>
        <button type="button" onClick={close}>
          All work <X aria-hidden />
        </button>
        <button type="button" aria-label={`Next: ${beside(1).label}`} onClick={(e) => go(beside(1).id, e.currentTarget)}>
          <ArrowRight aria-hidden />
        </button>
      </div>
    </>
  );
}
