import { useEffect, useRef, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import { rooms } from "@/lib/sections";
import { useView } from "@/lib/step-scroll";
import { ON_SECTION, type Written } from "@/lib/written-answers";

/* Aris offers the first of a section's written questions from the corner, and
   answers it there (see Spotlight in aris-answer.tsx). */
const OFFERED = Object.keys(ON_SECTION);
/* These fill a phone or a short laptop screen, so he stays quiet there. */
const NEEDS_ROOM = ["p-decision-guard", "p-metaplay", "p-pathfinder", "skills"];
const ROOM_QUERY = "(min-width: 921px) and (min-height: 780px)";

// How long the page must be still before a question comes up: long enough for
// his tip to be read first. Then how often to look again while things arrive.
const REST_MS = 3000;
const AGAIN_MS = 250;
// Questions seen and left alone in a visit before he stops offering.
const MAX_IGNORED = 3;
const STORE = "asked";
const IGNORED = "ignored";

export type Question = { id: string; written: Written; target: Element; seen: boolean };

/* Sections whose question has been shown this visit. sessionStorage can be
   unavailable (blocked storage), in which case every visit starts fresh. */
function asked(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(STORE) ?? "[]"));
  } catch {
    return new Set();
  }
}
function remember(id: string) {
  try {
    sessionStorage.setItem(STORE, JSON.stringify([...asked().add(id)]));
  } catch {}
}

function ignored() {
  try {
    return Number(sessionStorage.getItem(IGNORED));
  } catch {
    return 0;
  }
}
function ignore() {
  try {
    sessionStorage.setItem(IGNORED, String(ignored() + 1));
  } catch {}
}

/* What a question points at, if it is on this screen: a panel told
   sideways can be turned away. Work's points at nothing, so it is only ever
   offered in the chat. */
export function targetOf(id: string, { point }: Written) {
  if (!point) return null;
  const target = document.querySelector(`#${id} ${point}`);
  const r = target?.getBoundingClientRect();
  return target && r?.width && r.left >= 0 && r.right <= window.innerWidth ? target : null;
}

/* The section in view: the one showing the most of itself, as long as that is
   at least 40% of the section or of the screen, whichever is smaller (a
   section can be taller than the screen). */
function sectionInView() {
  // Where the page steps, or a room lies over it, it knows which is up.
  const { step, room, at } = document.documentElement.dataset;
  if (step !== undefined || room !== undefined) return OFFERED.find((id) => id === at) ?? null;
  let best: string | null = null;
  let most = 0;
  for (const id of OFFERED) {
    const r = document.getElementById(id)?.getBoundingClientRect();
    if (!r) continue;
    const visible = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    if (visible >= 0.4 * Math.min(r.height, window.innerHeight) && visible > most) {
      best = id;
      most = visible;
    }
  }
  return best;
}

/* Anything a visitor reads or uses: text (aria-hidden labels included, since
   they are still on screen), media, controls, and anything with a fill or a
   shadow, which is a card, a pill or a line. Bare layout boxes are not. */
function isContent(el: Element) {
  if (el.matches("html, body, main, section, header, footer")) return false;
  // A hit test lands on the innermost element: an icon's <path>, a <span> in
  // a link. What it belongs to is what counts.
  if (el.closest("img, svg, video, canvas, input, textarea, select, button, a")) return true;
  if ([...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())) return true;
  const s = getComputedStyle(el);
  return s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.backgroundImage !== "none" || s.boxShadow !== "none";
}

/* The bubble is checked while hidden, 6px below its place (see dock.tsx), and
   needs a little air above it once there. */
const RISE = 6;
const AIR = 8;

/* Whether a box sits over content. Asks the page what it shows at a fine
   grid of points across the box, looking past `ignore` (the assistant's own
   corner). Decoration without pointer events never comes back from a hit
   test, so a glow or a backdrop never counts. */
function coversContent(box: DOMRect, ignore: Element) {
  for (let i = 0; i <= 10; i++) {
    for (let j = 0; j <= 5; j++) {
      const hit = document
        .elementsFromPoint(box.left + (box.width * i) / 10, box.top + (box.height * j) / 5)
        .find((el) => !ignore.contains(el));
      if (hit && isContent(hit)) return true;
    }
  }
  return false;
}

/* Which section's question to offer, and whether it can show unprompted.
   Nothing is offered while the page moves; once it has been still for a
   moment, the section in view is checked: a question dismissed, sent, or
   already shown on an earlier stay in that section waits for the next visit,
   and once three have been left alone no new one is offered.
   `bubble` is the bubble element: the question renders into it first,
   invisibly, so its real box can be checked against the page, and it `fits`
   only if nothing readable is under it. Seeing it, as a bubble or a tooltip,
   is what uses up the visit. */
export function useSectionQuestion(active: boolean, bubble: RefObject<HTMLElement | null>, corner: RefObject<HTMLElement | null>) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [fits, setFits] = useState(false);
  // One room follows another with no scroll to tell of it.
  const { id: on } = useView();
  const elsewhere = question && question.id !== on && rooms.some((r) => r.id === question.id);
  // The section the page is resting in, whether its question has been seen
  // there, and whether it is done for this visit.
  const stay = useRef<{ id: string | null; seen: boolean; done: boolean }>({ id: null, seen: false, done: false });
  // Told of a move to another section even while nothing is offered, so a
  // question left alone is counted.
  const leave = (id: string | null) => {
    if (id === stay.current.id) return;
    if (stay.current.seen && !stay.current.done) ignore();
    stay.current = { id, seen: false, done: id ? asked().has(id) : false };
  };

  useEffect(() => {
    if (!active) return;
    let rest = 0;
    const check = () => {
      const id = sectionInView();
      // Still arriving: what the bubble would cover isn't in its place yet.
      const moving = id && document.getElementById(id)!.getAnimations({ subtree: true });
      if (moving && moving.some((a) => a instanceof CSSTransition && a.playState === "running")) {
        rest = window.setTimeout(check, AGAIN_MS);
        return;
      }
      // A question seen on an earlier stay in this section is done.
      leave(id);
      if (!id || stay.current.done || ignored() >= MAX_IGNORED) return;
      if (NEEDS_ROOM.includes(id) && !window.matchMedia(ROOM_QUERY).matches) return;
      const target = targetOf(id, ON_SECTION[id].questions[0]);
      if (!target) return;
      flushSync(() => setQuestion({ id, written: ON_SECTION[id].questions[0], target, seen: stay.current.seen }));
      const box = bubble.current?.getBoundingClientRect();
      const clear = Boolean(
        box &&
          corner.current &&
          !coversContent(new DOMRect(box.left, box.top - RISE - AIR, box.width, box.height + AIR), corner.current),
      );
      setFits(clear);
      if (clear) see(id);
    };
    const onMove = () => {
      setQuestion(null);
      setFits(false);
      clearTimeout(rest);
      rest = window.setTimeout(check, REST_MS);
    };
    rest = window.setTimeout(check, REST_MS);
    // Captured on the document, so scrolling inside a section counts as well
    // as the page.
    document.addEventListener("scroll", onMove, { capture: true, passive: true });
    window.addEventListener("resize", onMove, { passive: true });
    return () => {
      clearTimeout(rest);
      document.removeEventListener("scroll", onMove, { capture: true });
      window.removeEventListener("resize", onMove);
    };
  }, [active, on, bubble, corner]);

  function see(id: string) {
    stay.current.seen = true;
    remember(id);
    setQuestion((q) => q && { ...q, seen: true });
  }

  return {
    question: active && !elsewhere ? question : null,
    fits,
    // Shown as a tooltip: that counts as seen, and clears the dot.
    see: () => question && !question.seen && see(question.id),
    // Answered or dismissed: gone until the next visit.
    done(answered: boolean) {
      stay.current.done = true;
      if (!answered) ignore();
      if (question) remember(question.id);
      setQuestion(null);
    },
  };
}
