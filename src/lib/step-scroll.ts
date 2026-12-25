import { useSyncExternalStore } from "react";
import { newWheelState, readWheel } from "./gesture.ts";
import { clearScene, drawScene, stageScene, type Scene } from "./scene.ts";
import { ROLE_STORY, sectionFor, sections } from "./sections.ts";
import { STEP_QUERY, STEP_SCROLL } from "./step-mode.ts";

const root = () => document.documentElement;
const stepped = () => "step" in root().dataset;
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- What the top bar and the arrow button follow ---- */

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
  const y = window.scrollY + (stepped() ? 0 : window.innerHeight / 3);
  let best = 0;
  pages.forEach((p, i) => {
    if (stepped() ? Math.abs(p.offsetTop - y) < Math.abs(pages[best].offsetTop - y) : p.offsetTop <= y) best = i;
  });
  return best;
}

/* ---- Moving ---- */

const MOVE_MS = 900;
let frame = 0;
/* A move between two scenes: `k` runs from 0, still in `from`, to 1, in `to`.
   The later scene always lies over the earlier one, so `opens` is whichever of
   the two is further down, opening on the way down and closing on the way up. */
type Move = { from: number; to: number; k: number; opens: Scene };
let move: Move | null = null;
// The section a step is heading for, how far along it is, and when the last
// one landed. While a finger holds a move there is no goal yet.
let goal: number | null = null;
let progress = 1;
let landed = -Infinity;
let current = 0;
// How tall a section was when the last one landed.
let tall = 0;
// The section a link brought up, until the visitor moves: on the ordinary page
// a demo loading above it would push it away.
let kept: HTMLElement | null = null;
const letGo = () => {
  kept = null;
};

const at = () => goal ?? current;

function update() {
  if (!pages.length || (move && goal === null)) return;
  if (goal === null) current = nearest();
  const i = at();
  const more = stepped() && room(i, 1);
  const rest = stepped() && goal === null && Math.abs(pages[i].offsetTop - window.scrollY) < 2;
  pages.forEach((p, j) => p.toggleAttribute("data-rest", rest && j === i));
  if (goal === null) pages[i].dataset.in = "";
  const row = stepped() ? rowOf(i) : null;
  const panel = row ? panelOf(row) : 0;
  if (row) [...row.children].forEach((el, j) => el.toggleAttribute("data-now", j === panel));
  setView({ id: pages[i].id, more, panel, panelsLeft: row ? row.children.length - 1 - panel : 0 });
}

// Starts at once and lands softly: x1 .3, y1 .1, x2 .3, y2 1.
function curve(x: number) {
  const bez = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  let t = x;
  for (let i = 0; i < 6; i++) {
    const slope = 0.9 * (1 - t) ** 2 + 2.1 * t * t;
    t = clamp(t - (bez(0.3, 0.3, t) - x) / (slope || 1), 0, 1);
  }
  return bez(0.1, 1, t);
}

/* Draws a move at `k`. Both scenes are held at the top of the screen while the
   page scrolls from one to the other underneath, since Aris flies by the
   page's scroll position. Only then: at rest every section sits in the page's
   normal flow, which is what lets find in page, anchors and Tab reach sections
   above as well as below. */
function draw(k: number) {
  if (!move) return;
  move.k = k;
  const [a, b] = [pages[move.from], pages[move.to]];
  const y = a.offsetTop + (b.offsetTop - a.offsetTop) * k;
  window.scrollTo({ top: y, behavior: "instant" });
  for (const p of [a, b]) p.style.transform = `translateY(${y - p.offsetTop}px)`;
  drawScene(move.opens, move.to > move.from ? k : 1 - k);
  // It is on screen enough for what is in it to start.
  if (k > 0.4) b.dataset.in = "";
}

function begin(to: number) {
  halt();
  const from = current;
  // A link can lead far: the scenes on the way stay out of it.
  pages.slice(Math.min(from, to) + 1, Math.max(from, to)).forEach((p) => (p.style.visibility = "hidden"));
  move = { from, to, k: 0, opens: stageScene(pages[Math.max(from, to)]) };
  draw(0);
}

/* Finishes a move from wherever it is: on to its scene, or back to the one it
   came from. */
function finish(on: boolean) {
  if (!move) return;
  cancelAnimationFrame(frame);
  const { from, to, k } = move;
  const end = on ? 1 : 0;
  goal = on ? to : from;
  run(Math.max(260, MOVE_MS * Math.abs(end - k)), (p) => draw(k + (end - k) * p), () => land(on ? to : from));
  update();
}
const goingTo = () => (move && goal !== null ? Math.sign(goal - (goal === move.to ? move.from : move.to)) : 0);
/* Turns a move round, whichever way it was going. */
const turnBack = () => finish(goal === move!.from);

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
  if (move) {
    clearScene(move.opens);
    pages.forEach((p) => (p.style.transform = p.style.visibility = ""));
    move = null;
  }
  if (turningTo !== null) rowOf(at())!.style.scrollSnapType = "";
  turningTo = null;
}

function land(i: number) {
  halt();
  window.scrollTo({ top: pages[i].offsetTop, behavior: "instant" });
  goal = null;
  progress = 1;
  current = i;
  tall = pages[i].offsetHeight;
  landed = performance.now();
  update();
}

function glide(i: number) {
  if (goal !== null) land(goal);
  if (reduced() || i === current) return land(i);
  begin(i);
  finish(true);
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
  if (reduced()) {
    row.scrollTo({ left: to, behavior: "instant" });
    return land(i);
  }
  // Snapping would fight every frame.
  row.style.scrollSnapType = "none";
  turningTo = panel;
  goal = i;
  // Built on court changes in place: the old chapter fades, then the new one is
  // there and its own CSS brings it in.
  const inPlace = "inPlace" in row.dataset;
  const slideRow = (k: number) =>
    row.scrollTo({ left: inPlace ? (k < 0.5 ? from : to) : from + (to - from) * k, behavior: "instant" });
  run(860, slideRow, () => {
    slideRow(1);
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
  if (reduced()) return void (s.scrollTop = slideTo);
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

/* The arrow button: more of this section, then the next, then the top. */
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
   its buttons brings the answer up, clear of the arrow there, but never so far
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
  kept = pages[i];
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
    going: goingTo(),
    sinceLanding: goal === null ? e.timeStamp - landed : null,
    room: room(at(), Math.sign(delta)),
  });
  if (act === "back") turnBack();
  if (act === "step") step(Math.sign(delta));
  if (act === "inner") slide(delta);
}

// A swipe: undecided until the finger moves, then ours, or the browser's
// (scrolling inside a section, or anything sideways). Ours holds the next scene
// for as long as the finger is down, and letting go finishes the move, or puts
// it back if the finger was on its way back.
const SWIPE_PX = 22;
// How much of the screen a finger crosses to bring a scene all the way in.
const REACH = 0.7;
const FLING = 0.1; // px a ms
type Touch = {
  x: number;
  y: number;
  mode: "new" | "ours" | "holding" | "done" | "theirs";
  dir: number;
  last: { y: number; time: number };
  /** Pixels a millisecond, positive towards the next scene. */
  speed: number;
};
let touch: Touch | null = null;

function letGoOfScene() {
  if (touch?.mode !== "holding" || !move || goal !== null) return;
  const far = (touch.y - touch.last.y) * touch.dir > SWIPE_PX;
  const speed = touch.speed * touch.dir;
  finish(far && speed > -FLING && (speed > FLING || move.k > 0.3));
}
function onTouchStart(e: TouchEvent) {
  letGoOfScene();
  const { clientX: x, clientY: y } = e.touches[0];
  touch =
    e.touches.length > 1 || elsewhere() || covered() || scrollsItself(e.target)
      ? null
      : { x, y, mode: "new", dir: 0, last: { y, time: e.timeStamp }, speed: 0 };
}
function onTouchMove(e: TouchEvent) {
  if (!touch || touch.mode === "theirs") return;
  const { clientX, clientY } = e.touches[0];
  const dx = touch.x - clientX;
  const dy = touch.y - clientY;
  const dir = Math.sign(dy);
  if (touch.mode === "new") {
    if (!dx && !dy) return;
    const sideways = Math.abs(dx) > Math.abs(dy) * 1.2;
    // Pulling down on the first screen is the browser's refresh.
    const refresh = dir < 0 && at() === 0 && !move;
    if (sideways || refresh || (goal === null && room(at(), dir))) {
      touch.mode = "theirs";
      return;
    }
    touch.mode = "ours";
  }
  if (e.cancelable) e.preventDefault();
  const ms = e.timeStamp - touch.last.time;
  if (ms > 0) {
    touch.speed += ((touch.last.y - clientY) / ms - touch.speed) * (1 - Math.exp(-ms / 40));
    touch.last = { y: clientY, time: e.timeStamp };
  }
  if (touch.mode === "ours" && dir) take(touch, dir, Math.abs(dy));
  // Dropped by something else, such as the screen turning.
  if (touch.mode === "holding" && move && goal === null) draw(clamp((dy * touch.dir) / (window.innerHeight * REACH), 0, 1));
}
/* The first thing a swipe of ours does: turns a move round, turns a panel, or
   takes hold of the next scene. */
function take(touch: Touch, dir: number, far: number) {
  if (move && goingTo() === -dir) {
    if (far <= SWIPE_PX) return;
    touch.mode = "done";
    return turnBack();
  }
  if (goal !== null) {
    if (progress <= 0.72) return;
    land(goal);
  }
  const to = current + dir;
  const row = rowOf(current);
  const turns = row && panelOf(row) + dir >= 0 && panelOf(row) + dir < row.children.length;
  if (turns || reduced()) {
    if (far <= SWIPE_PX) return;
    touch.mode = "done";
    return step(dir);
  }
  if (to < 0 || to >= pages.length) return;
  enter(to, dir);
  touch.mode = "holding";
  touch.dir = dir;
  begin(to);
}
function onTouchEnd() {
  letGoOfScene();
  touch = null;
}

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
  if (move && goingTo() === -dir) return e.repeat ? undefined : turnBack();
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
  const { offsetTop } = pages[nearest()];
  if (Math.abs(offsetTop - window.scrollY) > 3) window.scrollTo({ top: offsetTop, behavior: reduced() ? "instant" : "smooth" });
}

function onResize() {
  if (stepped() && pages.length) land(at());
  onContent();
}

/* What a section holds can grow by itself: a demo arrives, a tab opens. And
   Safari on an iPhone can lay the page out before its bars have a place, then
   shrink every section with no resize event: stay on the same one. */
function onContent() {
  if (stepped() && goal === null && !move && pages.length && pages[current].offsetHeight !== tall) land(current);
  if (!stepped() && kept) window.scrollTo({ top: kept.offsetTop, behavior: "instant" });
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
    if (move || goal !== null) land(i);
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

  const content = new ResizeObserver(onContent);
  document.querySelectorAll(".page-scroll, .page-scroll > *").forEach((el) => content.observe(el));

  const wasStepped = stepped();
  root().toggleAttribute("data-step", STEP_SCROLL && mq.matches);
  // Coming from another page the layout has just changed, so find the place
  // the address or the browser's Back asked for again.
  const linked = window.location.hash ? document.getElementById(window.location.hash.slice(1)) : null;
  if (!wasStepped && stepped()) linked?.scrollIntoView({ behavior: "instant" });
  // Not on Back or a reload, where the browser returns to the exact place.
  if (linked && Math.abs(linked.getBoundingClientRect().top) < 2) kept = linked;
  current = nearest();
  onResize();
  followOldAddress();

  mq.addEventListener("change", sync);
  const hands = ["wheel", "touchstart", "pointerdown", "keydown"];
  hands.forEach((e) => window.addEventListener(e, letGo, { passive: true, capture: true }));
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
    content.disconnect();
    halt();
    cancelAnimationFrame(slideFrame);
    mq.removeEventListener("change", sync);
    hands.forEach((e) => window.removeEventListener(e, letGo, { capture: true }));
    letGo();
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
    pages.forEach((p) => p.removeAttribute("data-in"));
    goal = null;
    progress = 1;
    slideFrame = 0;
    pages = [];
    setView(NOWHERE);
  };
}
