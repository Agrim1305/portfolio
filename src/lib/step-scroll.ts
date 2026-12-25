import { useSyncExternalStore } from "react";
import { newWheelState, readWheel } from "./gesture.ts";
import { ROLE_STORY, sectionFor, sections } from "./sections.ts";
import { STEP_QUERY, STEP_SCROLL } from "./step-mode.ts";

const root = () => document.documentElement;
const stepped = () => "step" in root().dataset;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- What the top bar and the "next" button follow ---- */

type View = {
  id: string | null;
  /** More to read below, inside the section. */
  more: boolean;
  /** The panel on screen, in a section told sideways, and how many follow. */
  panel: number;
  panelsLeft: number;
};
const NOWHERE: View = { id: null, more: false, panel: 0, panelsLeft: 0 };
let view = NOWHERE;
const watchers = new Set<() => void>();
function setView(next: View) {
  if ((Object.keys(next) as (keyof View)[]).every((k) => next[k] === view[k])) return;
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

/* The section on screen, and what is left of it. */
export const useView = () => useSyncExternalStore(watch, () => view, () => NOWHERE);

/* ---- The pages ---- */

let pages: HTMLElement[] = [];
/* A section told sideways: a row of panels, each a screen wide and scrolling
   by itself. A native scroller, so a sideways swipe, Tab and find in page all
   turn it without help; a step turns it one panel. */
const rowOf = (i: number) => pages[i]?.querySelector<HTMLElement>("[data-panels]") ?? null;
let turningTo: number | null = null;
const panelOf = (row: HTMLElement) => turningTo ?? Math.round(row.scrollLeft / row.clientWidth);
const scroller = (i: number) => {
  const row = rowOf(i);
  return row ? (row.children[panelOf(row)] as HTMLElement) : (pages[i]?.querySelector<HTMLElement>(".page-scroll") ?? null);
};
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
  // The last section can be too short to reach the line the others cross.
  if (!stepped() && window.scrollY > 0 && window.innerHeight + window.scrollY >= root().scrollHeight - 2) return pages.length - 1;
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
// How tall a section was when the last one landed.
let tall = 0;
// The section a link brought up, until the visitor moves: on the ordinary page
// a demo loading above it would push it away.
let kept: HTMLElement | null = null;
let keptAt = 0;
const letGo = () => {
  kept = null;
};
/* Where a section sits at the top of the screen, or as near as the end of the
   page allows. */
const topOf = (page: HTMLElement) => Math.min(page.offsetTop, root().scrollHeight - window.innerHeight);
function keep(page: HTMLElement) {
  kept = page;
  keptAt = topOf(page);
}

const at = () => goal ?? current;

function update() {
  if (!pages.length) return;
  if (goal === null) current = nearest();
  const i = at();
  const more = stepped() && room(i, 1);
  scroller(i)?.toggleAttribute("data-more", more);
  const rest = stepped() && goal === null && Math.abs(pages[i].offsetTop - window.scrollY) < 2;
  pages.forEach((p, j) => p.toggleAttribute("data-rest", rest && j === i));
  if (goal === null) pages[i].dataset.in = "";
  const row = stepped() ? rowOf(i) : null;
  const panel = row ? panelOf(row) : 0;
  if (row) [...row.children].forEach((el, j) => el.toggleAttribute("data-now", j === panel));
  setView({ id: pages[i].id, more, panel, panelsLeft: row ? row.children.length - 1 - panel : 0 });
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
    const under = past > 0 && past < p.offsetHeight;
    const grows = "grow" in p.dataset && past < 0 && past > -window.innerHeight;
    p.style.transform = under || grows ? `translateY(${past}px)` : "";
    if ("grow" in p.dataset) grow(p, grows ? 1 + past / window.innerHeight : 1);
    // It is on screen enough for its words to start arriving.
    if (y !== null && Math.abs(past) < window.innerHeight * 0.6) p.dataset.in = "";
  });
}

/* A section that grows out of a card in the one above: `t` runs from 0, the
   card, to 1, the whole screen. The section holds still at the top of the
   screen and a window over it opens, so nothing inside is stretched. */
function grow(p: HTMLElement, t: number) {
  const inside = p.firstElementChild as HTMLElement;
  if (t >= 1) {
    p.style.clipPath = p.style.opacity = inside.style.opacity = inside.style.scale = "";
    return;
  }
  const card = document.querySelector(p.dataset.grow!)!.getBoundingClientRect();
  const e = t * t * (3 - 2 * t);
  const away = 1 - e;
  // Below the fold on a short screen: from the edge nearest to it.
  const top = Math.min(card.top, window.innerHeight - 40);
  const bottom = Math.max(0, window.innerHeight - card.bottom);
  p.style.clipPath = `inset(${top * away}px ${(window.innerWidth - card.right) * away}px ${bottom * away}px ${card.left * away}px round ${26 * away}px)`;
  p.style.opacity = `${clamp(t / 0.07, 0, 1)}`;
  inside.style.opacity = `${clamp((t - 0.16) / 0.5, 0, 1)}`;
  inside.style.scale = `${0.9 + 0.1 * e}`;
}

/* Runs one move, along the curve. */
function run(duration: number, draw: (k: number) => void, end: () => void) {
  let start = 0;
  progress = 0;
  const tick = (now: number) => {
    start ||= now;
    progress = Math.min(1, (now - start) / duration);
    if (progress === 1) return end();
    draw(curve(progress));
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}

/* Drops whatever is moving. A row left part way snaps to its nearest panel. */
function halt() {
  cancelAnimationFrame(frame);
  if (turningTo !== null) rowOf(at())!.style.scrollSnapType = "";
  turningTo = null;
}

function land(i: number) {
  halt();
  hold(null);
  window.scrollTo({ top: pages[i].offsetTop, behavior: "instant" });
  goal = null;
  progress = 1;
  current = i;
  tall = pages[i].offsetHeight;
  landed = performance.now();
  update();
}

function glide(i: number) {
  halt();
  const from = window.scrollY;
  const to = pages[i].offsetTop;
  if (reduced() || Math.abs(to - from) < 2) return land(i);
  const screens = Math.abs(to - from) / window.innerHeight;
  goal = i;
  run(
    Math.min(1700, 860 + Math.max(0, screens - 1) * 90),
    (k) => {
      const y = from + (to - from) * k;
      window.scrollTo({ top: y, behavior: "instant" });
      hold(y);
    },
    () => land(i),
  );
  update();
}

/* Turns the section on screen to one of its panels. */
export function turn(panel: number) {
  const i = at();
  const row = rowOf(i);
  if (!row) return;
  if (goal !== null) land(i);
  const from = row.scrollLeft;
  const to = panel * row.clientWidth;
  if (Math.abs(to - from) < 2) return;
  // Snapping would fight every frame.
  row.style.scrollSnapType = "none";
  turningTo = panel;
  goal = i;
  // Built on court changes in place: the old chapter fades, then the new one is
  // there and its own CSS brings it in.
  const inPlace = "inPlace" in row.dataset;
  const draw = (k: number) =>
    row.scrollTo({ left: inPlace ? (k < 0.5 ? from : to) : from + (to - from) * k, behavior: "instant" });
  run(860, draw, () => {
    draw(1);
    land(i);
  });
  update();
}

/* Puts a section at the edge the visitor comes to it from. */
function enter(i: number, dir: number) {
  const row = rowOf(i);
  if (row) row.scrollTo({ left: dir > 0 ? 0 : row.scrollWidth, behavior: "instant" });
  const s = scroller(i);
  if (s) s.scrollTop = dir > 0 ? 0 : s.scrollHeight;
}

function step(dir: number) {
  const row = rowOf(at());
  const panel = row ? panelOf(row) + dir : -1;
  if (row && panel >= 0 && panel < row.children.length) {
    turn(panel);
    scroller(at())!.scrollTop = dir > 0 ? 0 : scroller(at())!.scrollHeight;
    return;
  }
  const i = at() + dir;
  if (i < 0 || i >= pages.length) return;
  enter(i, dir);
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
  else if (at() === pages.length - 1 && !view.panelsLeft) glide(0);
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

/* On a short screen a demo's answer starts below the edge, so pressing one of
   its buttons brings the answer up, clear of the fade there, but never so far
   that the buttons go under the bar at the top. */
export function bringUp(answer: Element | null, buttons?: Element) {
  if (!answer) return;
  const inside = stepped() ? scroller(at()) : null;
  const edge = inside ? inside.getBoundingClientRect().bottom : window.innerHeight;
  const spare = buttons ? buttons.getBoundingClientRect().top - 90 : Infinity;
  const past = Math.min(answer.getBoundingClientRect().bottom + 60 - edge, spare);
  if (past <= 0) return;
  if (inside) slide(past);
  else window.scrollBy(0, past);
}

/* Puts a section on screen at once, from its top. */
export function jumpTo(id: string) {
  const i = pages.findIndex((p) => p.id === id);
  if (i < 0) return;
  halt();
  enter(i, 1);
  focusOn(pages[i]);
  land(i);
  keep(pages[i]);
}

/* ---- Input ---- */

const wheel = newWheelState();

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
  // Cancelled already: the wheel that skipped the opening, and the 600ms after
  // it (see boot-script.ts). It is used up, so it doesn't also move the page.
  const spent = e.defaultPrevented;
  if (e.cancelable) e.preventDefault();
  const delta = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? window.innerHeight : 1);
  const act = readWheel(wheel, e.timeStamp, delta, {
    busy: covered() || spent || (goal !== null && progress < 0.72),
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
const SIDE_KEYS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
function onKeyDown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || elsewhere() || covered()) return;
  const t = e.target instanceof Element ? e.target : null;
  if (scrollsItself(t) || t?.closest("input, textarea, select, [contenteditable]")) return;
  if (e.key === "Home" || e.key === "End") {
    e.preventDefault();
    const i = e.key === "Home" ? 0 : pages.length - 1;
    enter(i, e.key === "Home" ? 1 : -1);
    return glide(i);
  }
  const side = rowOf(at()) && SIDE_KEYS[e.key];
  if (side) {
    e.preventDefault();
    if (!e.repeat && (goal === null || progress > 0.72)) step(side);
    return;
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
  enter(i, 1);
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
  onContent();
}

/* What a section holds can grow by itself: a demo arrives, a tab opens. And
   Safari on an iPhone can lay the page out before its bars have a place, then
   shrink every section with no resize event: stay on the same one. */
function onContent() {
  if (stepped() && goal === null && pages.length && pages[current].offsetHeight !== tall) land(current);
  if (!stepped() && kept) {
    keptAt = topOf(kept);
    window.scrollTo({ top: keptAt, behavior: "instant" });
  }
  update();
  // A section that scrolls must be reachable by keyboard.
  document.querySelectorAll<HTMLElement>(".page-scroll, [data-panels] > *").forEach((s) => {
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
  // This one still has a story of its own (see story-window.tsx).
  if (!ROLE_STORY.test(hash)) window.history.replaceState(null, "", `#${section.id}`);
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
    // Moved with nothing loading: the scrollbar or find in page, which no
    // input event tells of.
    if (kept && topOf(kept) === keptAt && Math.abs(window.scrollY - keptAt) > 2) letGo();
    update();
    if ("onscrollend" in document) return;
    clearTimeout(idle);
    idle = window.setTimeout(settle, 260);
  };

  const content = new ResizeObserver(onContent);
  document.querySelectorAll(".page-scroll, .page-scroll > *").forEach((el) => content.observe(el));

  const wasStepped = stepped();
  root().toggleAttribute("data-step", STEP_SCROLL && mq.matches);
  // Coming from another page the layout has just changed, so find the place
  // the address or the browser's Back asked for again.
  const linked = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
  if (!wasStepped && stepped()) linked?.scrollIntoView({ behavior: "instant" });
  // Not on Back or a reload, where the browser returns to the exact place.
  if (linked && Math.abs(linked.getBoundingClientRect().top) < 2) keep(linked);
  current = nearest();
  onResize();
  followOldAddress();

  mq.addEventListener("change", sync);
  const hands = ["wheel", "touchstart", "pointerdown", "keydown"];
  hands.forEach((e) => window.addEventListener(e, letGo, { passive: true, capture: true }));
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("hashchange", followOldAddress);
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
  if (STEP_SCROLL) listen();
  return () => {
    clearTimeout(idle);
    content.disconnect();
    halt();
    cancelAnimationFrame(slideFrame);
    hold(null);
    mq.removeEventListener("change", sync);
    hands.forEach((e) => window.removeEventListener(e, letGo, { capture: true }));
    letGo();
    window.removeEventListener("resize", onResize);
    window.removeEventListener("hashchange", followOldAddress);
    document.removeEventListener("scroll", onScroll, { capture: true });
    unlisten();
    root().removeAttribute("data-step");
    pages.forEach((p) => p.removeAttribute("data-in"));
    goal = null;
    progress = 1;
    slideFrame = 0;
    pages = [];
    setView(NOWHERE);
  };
}

/* The input stepping takes over. Never attached to an ordinary page, where
   the wheel, touch and keys are the browser's alone. */
function listen() {
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  window.addEventListener("touchend", onTouchEnd, { passive: true });
  window.addEventListener("touchcancel", onTouchEnd, { passive: true });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("scrollend", settle);
  document.addEventListener("focusin", onFocusIn);
  document.addEventListener("click", onClick);
}
function unlisten() {
  window.removeEventListener("wheel", onWheel);
  window.removeEventListener("touchstart", onTouchStart);
  window.removeEventListener("touchmove", onTouchMove);
  window.removeEventListener("touchend", onTouchEnd);
  window.removeEventListener("touchcancel", onTouchEnd);
  window.removeEventListener("keydown", onKeyDown);
  window.removeEventListener("scrollend", settle);
  document.removeEventListener("focusin", onFocusIn);
  document.removeEventListener("click", onClick);
}
