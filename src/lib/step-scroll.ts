import { useSyncExternalStore } from "react";
import { newWheelState, readWheel } from "./gesture.ts";
import { sectionFor, sections } from "./sections.ts";
import { STEP_QUERY, STEP_SCROLL } from "./step-mode.ts";

const root = () => document.documentElement;
const stepped = () => "step" in root().dataset;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- What the top bar and the "next" button follow ---- */

type View = { id: string | null; more: boolean };
const NOWHERE: View = { id: null, more: false };
let view = NOWHERE;
const watchers = new Set<() => void>();
function setView(next: View) {
  if (next.id === view.id && next.more === view.more) return;
  view = next;
  if (next.id) {
    root().dataset.at = next.id;
    root().style.setProperty("--here", sections.find((s) => s.id === next.id)!.background);
  } else delete root().dataset.at;
  watchers.forEach((w) => w());
}
const watch = (w: () => void) => {
  watchers.add(w);
  return () => void watchers.delete(w);
};

/* The section on screen, and whether it has more to read below. */
export const useView = () => useSyncExternalStore(watch, () => view, () => NOWHERE);

/* Calls `listener` with the page's scroll position whenever it moves. */
export function onPageScroll(listener: (y: number) => void) {
  const onScroll = () => listener(window.scrollY);
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}

/* ---- The pages ---- */

let pages: HTMLElement[] = [];
const scroller = (i: number) => pages[i]?.querySelector<HTMLElement>(".page-scroll") ?? null;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/* Room left to scroll inside a section, up (-1) or down (1). */
function room(i: number, dir: number) {
  const s = scroller(i);
  if (!s) return false;
  const max = s.scrollHeight - s.clientHeight;
  if (max <= 24) return false;
  return dir > 0 ? max - s.scrollTop > 3 : s.scrollTop > 3;
}

function nearest() {
  const y = window.scrollY + (stepped() ? 0 : window.innerHeight / 3);
  let best = 0;
  pages.forEach((p, i) => {
    if (stepped() ? Math.abs(p.offsetTop - y) < Math.abs(pages[best].offsetTop - y) : p.offsetTop <= y) best = i;
  });
  return best;
}

/* ---- Moving ---- */

let frame = 0;
// The section a step is heading for, how far along it is, and when the last
// one landed.
let goal: number | null = null;
let progress = 1;
let landed = -Infinity;
let current = 0;

const at = () => goal ?? current;

function update() {
  if (!pages.length) return;
  if (goal === null) current = nearest();
  const i = at();
  const more = stepped() && room(i, 1);
  scroller(i)?.toggleAttribute("data-more", more);
  const rest = stepped() && goal === null && Math.abs(pages[i].offsetTop - window.scrollY) < 2;
  pages.forEach((p, j) => p.toggleAttribute("data-rest", rest && j === i));
  setView({ id: pages[i].id, more });
}

// Starts at once and lands softly: x1 .3, y1 .16, x2 .12, y2 1.
function curve(x: number) {
  const bez = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let t = x;
  for (let i = 0; i < 6; i++) {
    const slope = 0.9 * (1 - t) ** 2 - 1.08 * (1 - t) * t + 2.64 * t * t;
    t = clamp(t - (bez(0.3, 0.12, t) - x) / (slope || 1), 0, 1);
  }
  return bez(0.16, 1, t);
}

/* While a step moves, the section at the top of the screen holds still and
   the next one rises over it. Only then: at rest every section sits in the
   page's normal flow, which is what lets find in page, anchors and Tab reach
   sections above as well as below. */
function hold(y: number | null) {
  pages.forEach((p) => {
    const past = y === null ? 0 : y - p.offsetTop;
    p.style.transform = past > 0 && past < p.offsetHeight ? `translateY(${past}px)` : "";
  });
}

function land(i: number) {
  cancelAnimationFrame(frame);
  hold(null);
  window.scrollTo({ top: pages[i].offsetTop, behavior: "instant" });
  goal = null;
  progress = 1;
  current = i;
  landed = performance.now();
  update();
}

function glide(i: number) {
  cancelAnimationFrame(frame);
  const from = window.scrollY;
  const to = pages[i].offsetTop;
  if (reduced() || Math.abs(to - from) < 2) return land(i);
  const screens = Math.abs(to - from) / window.innerHeight;
  const duration = Math.min(1700, 860 + Math.max(0, screens - 1) * 90);
  let start = 0;
  goal = i;
  progress = 0;
  update();
  const tick = (now: number) => {
    start ||= now;
    progress = Math.min(1, (now - start) / duration);
    if (progress === 1) return land(i);
    const y = from + (to - from) * curve(progress);
    window.scrollTo({ top: y, behavior: "instant" });
    hold(y);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

function step(dir: number) {
  const i = at() + dir;
  if (i < 0 || i >= pages.length) return;
  // A section is entered at the edge the visitor comes from.
  const s = scroller(i);
  if (s) s.scrollTop = dir > 0 ? 0 : s.scrollHeight;
  glide(i);
}

// Scrolling inside a section, eased toward where the gestures add up to.
let sliding: HTMLElement | null = null;
let slideFrame = 0;
let slideTo = 0;
function slide(delta: number) {
  const s = scroller(at());
  if (!s) return;
  if (sliding !== s || !slideFrame) {
    sliding = s;
    slideTo = s.scrollTop;
  }
  slideTo = clamp(slideTo + delta, 0, s.scrollHeight - s.clientHeight);
  if (slideFrame) return;
  let last = 0;
  const tick = (now: number) => {
    const dt = Math.min(40, now - (last || now - 16));
    last = now;
    const left = slideTo - s.scrollTop;
    if (Math.abs(left) < 1 || sliding !== s) {
      if (sliding === s) s.scrollTop = slideTo;
      slideFrame = 0;
      return;
    }
    // At least a pixel a frame, since scrollTop drops the fraction.
    const move = left * (1 - Math.exp(-dt / 55));
    s.scrollTop += Math.abs(move) < 1 ? Math.sign(left) : move;
    slideFrame = requestAnimationFrame(tick);
  };
  slideFrame = requestAnimationFrame(tick);
}

/* The "next" button: more of this section, then the next, then the top. */
export function next() {
  if (room(at(), 1)) slide(scroller(at())!.clientHeight * 0.78);
  else if (at() === pages.length - 1) glide(0);
  else step(1);
}

/* Focus goes to the section a link leads to, so a keyboard or a screen
   reader carries on from there. Focusable only while it holds focus: the
   browser would otherwise move focus to it on every Back and Forward. */
function focusOn(page: HTMLElement) {
  page.tabIndex = -1;
  page.addEventListener("blur", () => page.removeAttribute("tabindex"), { once: true });
  page.focus({ preventScroll: true });
}

/* Puts a section on screen at once, from its top. */
export function jumpTo(id: string) {
  const i = pages.findIndex((p) => p.id === id);
  if (i < 0) return;
  const s = scroller(i);
  if (s) s.scrollTop = 0;
  focusOn(pages[i]);
  land(i);
}

/* ---- Input ---- */

const wheel = newWheelState();

/* Uses up the gesture this event belongs to, so the wheel that skipped the
   opening doesn't also move the page. A step holds everything back while it
   moves; here nothing moves, so the same time is held by the clock. Without
   it, events merged by the busy page read as a second, harder flick. */
let spentUntil = 0;
export function spendGesture(e: WheelEvent) {
  spentUntil = e.timeStamp + 600;
  readWheel(wheel, e.timeStamp, e.deltaY, { busy: true, sinceLanding: null, room: false });
}

// Something else has the page: the opening or a page change, or an open
// sheet, or the visitor has pinched in and is panning around.
const covered = () => "boot" in root().dataset || "cover" in root().dataset;
const elsewhere = () =>
  !stepped() || Boolean(document.querySelector("dialog[open]")) || (window.visualViewport?.scale ?? 1) > 1.05;
const scrollsItself = (t: EventTarget | null) => t instanceof Element && Boolean(t.closest("[data-own-scroll]"));

function onWheel(e: WheelEvent) {
  // Ctrl and the wheel is the browser's zoom; sideways is its Back swipe.
  if (elsewhere() || e.ctrlKey || e.shiftKey || scrollsItself(e.target)) return;
  if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
  if (e.cancelable) e.preventDefault();
  const delta = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1);
  const act = readWheel(wheel, e.timeStamp, delta, {
    busy: covered() || e.timeStamp < spentUntil || (goal !== null && progress < 0.72),
    sinceLanding: goal === null ? e.timeStamp - landed : null,
    room: room(at(), Math.sign(delta)),
  });
  if (act === "step") step(Math.sign(delta));
  if (act === "inner") slide(delta);
}

// A swipe: undecided until the finger moves, then ours (one step), or the
// browser's (scrolling inside a section, or anything sideways).
const SWIPE_PX = 22;
let touch: { x: number; y: number; mode: "new" | "ours" | "stepped" | "theirs" } | null = null;

function onTouchStart(e: TouchEvent) {
  touch =
    e.touches.length > 1 || elsewhere() || covered() || scrollsItself(e.target)
      ? null
      : { x: e.touches[0].clientX, y: e.touches[0].clientY, mode: "new" };
}
function onTouchMove(e: TouchEvent) {
  if (!touch || touch.mode === "theirs") return;
  const dx = touch.x - e.touches[0].clientX;
  const dy = touch.y - e.touches[0].clientY;
  const dir = Math.sign(dy);
  if (touch.mode === "new") {
    if (!dx && !dy) return;
    const sideways = Math.abs(dx) > Math.abs(dy) * 1.2;
    // Pulling down on the first screen is the browser's refresh.
    const refresh = dir < 0 && at() === 0;
    if (sideways || refresh || (goal === null && room(at(), dir))) {
      touch.mode = "theirs";
      return;
    }
    touch.mode = "ours";
  }
  if (e.cancelable) e.preventDefault();
  if (touch.mode === "ours" && Math.abs(dy) > SWIPE_PX && (goal === null || progress > 0.72)) {
    touch.mode = "stepped";
    step(dir);
  }
}
const onTouchEnd = () => {
  touch = null;
};

const KEYS: Record<string, number> = { ArrowDown: 1, PageDown: 1, " ": 1, ArrowUp: -1, PageUp: -1 };
function onKeyDown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || elsewhere() || covered()) return;
  const t = e.target instanceof Element ? e.target : null;
  if (scrollsItself(t) || t?.closest("input, textarea, select, [contenteditable]")) return;
  if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    const i = e.key === "Home" ? 0 : pages.length - 1;
    const s = scroller(i);
    if (s) s.scrollTop = e.key === "Home" ? 0 : s.scrollHeight;
    return glide(i);
  }
  let dir = KEYS[e.key];
  if (!dir || (e.key === " " && t?.closest("button, a, summary"))) return;
  if (e.key === " " && e.shiftKey) dir = -1;
  e.preventDefault();
  if (goal !== null && progress < 0.72) return;
  if (!room(at(), dir)) {
    // A key held down stops at the section's edge, like a swipe.
    if (!e.repeat) step(dir);
    return;
  }
  slide(dir * (e.key.startsWith("Arrow") ? 150 : scroller(at())!.clientHeight * 0.8));
}

/* Tab onto something in another section brings that whole section up. */
function onFocusIn(e: FocusEvent) {
  if (elsewhere() || !(e.target instanceof HTMLElement) || !e.target.matches(":focus-visible")) return;
  const page = e.target.closest<HTMLElement>(".page");
  const i = page ? pages.indexOf(page) : -1;
  if (i >= 0 && i !== at()) glide(i);
}

/* A plain link to a section glides there like a step would. */
function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || elsewhere()) return;
  const hash = e.target instanceof Element && e.target.closest("a")?.getAttribute("href");
  const i = hash && hash.startsWith("#") ? pages.findIndex((p) => `#${p.id}` === hash) : -1;
  if (!hash || i < 0) return;
  e.preventDefault();
  window.history.pushState(null, "", hash);
  focusOn(pages[i]);
  glide(i);
}

/* The scrollbar and find in page can stop anywhere; the nearest section
   finishes arriving. */
function settle() {
  if (goal !== null || touch || elsewhere() || covered()) return;
  const i = nearest();
  if (Math.abs(pages[i].offsetTop - window.scrollY) > 3) glide(i);
}

function onResize() {
  if (stepped() && pages.length) land(at());
  else update();
  // A section that scrolls must be reachable by keyboard.
  pages.forEach((_, i) => {
    const s = scroller(i);
    if (!s) return;
    if (stepped() && s.scrollHeight - s.clientHeight > 1) s.tabIndex = 0;
    else s.removeAttribute("tabindex");
  });
}

/* An old address (#projects, #story-retail) has no element of its own for
   the browser to find. */
function followOldAddress() {
  const { hash } = window.location;
  if (hash.length < 2 || document.getElementById(hash.slice(1))) return;
  const section = sectionFor(hash);
  if (!section) return;
  window.history.replaceState(null, "", `#${section.id}`);
  jumpTo(section.id);
}

/* Runs the page. Called once the home page is on screen; returns the undo. */
export function startStepScroll() {
  pages = sections.map((s) => document.getElementById(s.id)).filter((el) => el !== null);
  current = nearest();
  const mq = window.matchMedia(STEP_QUERY);
  const sync = () => {
    const i = at();
    if (goal !== null) land(i);
    root().toggleAttribute("data-step", STEP_SCROLL && mq.matches);
    current = i;
    onResize();
  };
  // Without scrollend, a pause in the scrolling stands in for it.
  let idle = 0;
  const onScroll = () => {
    update();
    if ("onscrollend" in document) return;
    clearTimeout(idle);
    idle = window.setTimeout(settle, 260);
  };

  const wasStepped = stepped();
  root().toggleAttribute("data-step", STEP_SCROLL && mq.matches);
  // Coming from another page the layout has just changed, so find the place
  // the address or the browser's Back asked for again.
  if (!wasStepped && stepped() && window.location.hash) document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  current = nearest();
  onResize();
  followOldAddress();

  mq.addEventListener("change", sync);
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("scrollend", settle);
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("hashchange", followOldAddress);
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("click", onClick);
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  return () => {
    clearTimeout(idle);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(slideFrame);
    hold(null);
    mq.removeEventListener("change", sync);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("touchcancel", onTouchEnd);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("scrollend", settle);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("hashchange", followOldAddress);
    document.removeEventListener("focusin", onFocusIn);
    document.removeEventListener("click", onClick);
    document.removeEventListener("scroll", onScroll, { capture: true });
    root().removeAttribute("data-step");
    goal = null;
    progress = 1;
    slideFrame = 0;
    pages = [];
    setView(NOWHERE);
  };
}
