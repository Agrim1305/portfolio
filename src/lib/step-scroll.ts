import { useSyncExternalStore } from "react";
import { newWheelState, readWheel } from "./gesture.ts";
import { squares } from "./cells.ts";
import { ROLE_STORY, rooms, sectionFor, sections } from "./sections.ts";
import { STEP_QUERY, STEP_SCROLL } from "./step-mode.ts";

/* The home page is one long page, but it is not a loose one: a push of the
   wheel, a swipe or a key moves it exactly one step, to the next section or
   the next panel of one, however hard the push. Only inside a section taller
   than the screen does it scroll freely, and never out of it. Each section
   sits in a track (frame/track.tsx) and sticks to the screen while its track
   goes by. This file says how long each track is, how far along each change
   is, and where a step leads. */

const root = () => document.documentElement;
const stepped = () => "step" in root().dataset;
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
export const smooth = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, from: number, to: number) => smooth(clamp((t - from) / (to - from)));

/* ---- What the top bar and the sections follow ---- */

type View = {
  id: string | null;
  /** The panel on screen, in a section told sideways. */
  panel: number;
};
const NOWHERE: View = { id: null, panel: 0 };
let view = NOWHERE;
// The page's own place, kept while a room is open over it.
let under = NOWHERE;
let room: string | null = null;
const watchers = new Set<() => void>();
function setView(next: View) {
  if (next.id === view.id && next.panel === view.panel) return;
  view = next;
  if (next.id) root().dataset.at = next.id;
  else delete root().dataset.at;
  // What shows past the page's edges, on a phone, is always its own colour.
  root().style.backgroundColor = sections.find((s) => s.id === next.id)?.background ?? "";
  watchers.forEach((w) => w());
}
const watch = (w: () => void) => {
  watchers.add(w);
  return () => void watchers.delete(w);
};
/* The section on screen. */
export const useView = () => useSyncExternalStore(watch, () => view, () => NOWHERE);

/* A room is open over the page, or none is. */
export function setRoom(id: string | null) {
  room = id;
  setView(id ? { id, panel: 0 } : under);
}

/* Someone asked for a room by its address (see frame/rooms.tsx). */
export const ROOM_EVENT = "room:open";
const askForRoom = (id: string | null) => window.dispatchEvent(new CustomEvent(ROOM_EVENT, { detail: id }));

/* ---- The page, measured ---- */

type Way = "pill" | "squares" | undefined;
type Stop = {
  page: HTMLElement;
  inner: HTMLElement;
  track: HTMLElement;
  row: HTMLElement | null;
  way: Way;
  /** How far the page scrolls while it arrives. */
  lead: number;
  /** Where it has the screen to itself, and where its last word is on screen. */
  start: number;
  end: number;
  /** How many panels it has, how many of them the scroll turns through, and
      where the last one is. */
  panels: number;
  turns: number;
  done: number;
  /** Where a hand has turned it to, when the scroll does not (Work, on a phone). */
  swiped: number;
  /** What it does before the next section begins to come: Work's window shuts. */
  tail: number;
};
let stops: Stop[] = [];
let high = 0;
let wide = 0;
let finale: { canvas: HTMLCanvasElement; cells: ReturnType<typeof squares> } | null = null;
// How far one turn of a section is, in screens.
const TURN = 0.52;
// How far the page scrolls while Work arrives, in screens. For the first of
// them the first screen simply scrolls away; then the window opens.
const PILL = 3.6;
// And how far while it closes again, after the last of it.
const SHUT = 1.9;
/* Under a finger Work is turned sideways, not by the scroll. A mouse or a
   trackpad scrolls through it, however narrow the window. */
export const sideways = () => window.matchMedia("(hover: none) and (pointer: coarse)").matches;

function measure() {
  high = window.innerHeight;
  wide = root().clientWidth;
  let from = 0;
  stops.forEach((s, i) => {
    const after = stops[i + 1];
    const tall = Math.max(high, s.page.offsetHeight);
    s.turns = s.way === "pill" && sideways() ? 1 : s.panels;
    s.tail = s.way === "pill" ? Math.round(SHUT * high) : 0;
    s.lead = i ? Math.round((s.way === "pill" ? PILL : 1) * high) : 0;
    s.start = from;
    s.end = from + tall - high;
    // Whole pixels: the browser rests on nothing else, and a part of one left
    // over shows a line of the section before.
    const next = after ? Math.round((after.way === "pill" ? PILL : 1) * high) : 0;
    // The first screen has nothing to finish reading before it can move.
    s.done = Math.round(s.end + (s.turns - 1) * TURN * high);
    s.track.style.height = `${s.done - s.start + s.tail + next + high}px`;
    s.track.style.marginTop = i ? `${-high}px` : "";
    s.track.style.setProperty("--top", `${high - tall}px`);
    from = s.done + s.tail + next;
  });
  if (finale) {
    const corner = document.querySelector(".dock-corner")?.getBoundingClientRect();
    const at = corner ? { x: corner.left + corner.width / 2, y: corner.top + corner.height / 2 } : { x: wide, y: high };
    finale.cells = squares(finale.canvas, at, sections.at(-1)!.background);
  }
}

/* ---- Every frame ---- */

let last = -1;
let here = 0;
let moved = 0;
// When a wheel or a finger last pushed.
let pushed = 0;
let touching = false;
/* A move under way: along a curve, or after a wheel inside a tall section. */
let tween: { from: number; to: number; at: number; ms: number; ease: (t: number) => number } | null = null;
let glide: number | null = null;
/* The end of the page the browser itself is scrolling to, for the End and Home
   keys. On a slow machine it can stop on the way, or never set off. */
let edge: number | null = null;
const put = (y: number) => window.scrollTo({ top: y, behavior: "instant" });
function frame(now: number, dt: number) {
  if (tween) {
    const t = clamp((now - tween.at) / tween.ms);
    put(tween.from + (tween.to - tween.from) * tween.ease(t));
    if (t >= 1) {
      tween = null;
      landed = now;
    }
  } else if (glide !== null) {
    const left = glide - window.scrollY;
    // At least a pixel a frame: the browser rounds away less, and the page
    // would never get there, and be pulled back from wherever it went next.
    const by = Math.sign(left) * Math.max(1, Math.abs(left) * (1 - Math.exp(-dt * 8.5)));
    put(Math.abs(left) < 1 ? glide : window.scrollY + by);
    if (Math.abs(left) < 1) glide = null;
  }
  const y = window.scrollY;
  // Only once it is still, so the browser's own End key gets there.
  if (y === last) return settle(y, now);
  moved = now;
  last = y;
  update();
}

function update() {
  if (!stops.length) return;
  const y = window.scrollY;
  if (!stepped()) {
    const at = stops.findLast((s) => s.page.offsetTop <= y + window.innerHeight / 3) ?? stops[0];
    at.page.dataset.in = "";
    under = { id: at.page.id, panel: panelOf(at) };
    if (!room) setView(under);
    return;
  }
  let at = 0;
  stops.forEach((s, i) => {
    // 0 as it first shows, 1 once it has the screen.
    // A phone stops within a pixel of the place, not on it.
    const t = i ? clamp((1 - (s.start - y) / s.lead) * 1.002 - 0.001) : 1;
    if (t >= (s.way === "squares" ? 0.9 : s.way === "pill" ? 0.75 : 0.5)) at = i;
    // The colour first, then the words on it; and again on the next visit.
    if (t >= (s.way === "squares" ? 0.93 : s.way ? 0.6 : 0.5)) s.page.dataset.in = "";
    else if (t <= 0) delete s.page.dataset.in;
    if (i) arrive(s, stops[i - 1], t, s.tail ? clamp((y - s.done) / s.tail) : 0);
  });
  here = at;
  const s = stops[here];
  under = { id: s.page.id, panel: panelOf(s) };
  if (!room) setView(under);
}

/* How many turns a section is into its panels, between two included. */
const turnsAt = (s: Stop, y: number) => (s.turns > 1 ? clamp((y - s.end) / (TURN * high), 0, s.turns - 1) : 0);
export function turned(id: string) {
  const s = stops.find((stop) => stop.page.id === id);
  if (!s) return 0;
  return byHand(s) ? s.swiped : turnsAt(s, window.scrollY);
}
const byHand = (s: Stop) => s.way === "pill" && s.turns === 1 && s.panels > 1;

function panelOf(s: Stop) {
  if (s.turns > 1 && stepped()) {
    const panel = Math.round(turnsAt(s, window.scrollY));
    if (s.row) {
      [...s.row.children].forEach((el, j) => {
        el.toggleAttribute("data-now", j === panel);
        // Which way it came or went, for the stylesheet.
        el.toggleAttribute("data-past", j < panel);
      });
    }
    return panel;
  }
  return byHand(s) ? clamp(Math.round(s.swiped), 0, s.panels - 1) : 0;
}

const NOTHING = "inset(50%)";
/* How a section comes over the one before it. It rises as a card that
   widens into the page, as the last one steps back into the dark. Work opens from a small window,
   and the last section is uncovered square by square. */
function arrive(s: Stop, before: Stop, t: number, shut: number) {
  const { style } = s.page;
  const coming = t > 0 && t < 1;
  const back = before.inner.style;
  if (s.way !== "pill") {
    back.opacity = coming ? `${1 - 0.86 * t}` : "";
    back.transform = coming && !s.way ? `translate3d(0,${(-0.16 * high * t).toFixed(1)}px,0) scale(${(1 - 0.1 * t).toFixed(4)})` : "";
  }
  if (!s.way) {
    // A card that widens into the page, and what is on it catching up.
    const left = 1 - t;
    style.clipPath = coming ? `inset(0 ${(left * wide * 0.055).toFixed(1)}px 0 round ${(56 * left).toFixed(1)}px ${(56 * left).toFixed(1)}px 0 0)` : "";
    s.inner.style.transform = coming ? `translate3d(0,${(left * high * 0.14).toFixed(1)}px,0)` : "";
    return;
  }
  // In place from the start: out of the page's flow until it is its turn.
  s.page.toggleAttribute("data-waiting", t < 1);
  if (s.way === "squares") {
    style.clipPath = t < 1 ? NOTHING : "";
    finale?.canvas.toggleAttribute("hidden", !coming);
    if (coming) finale?.cells.draw(t);
    return;
  }
  // Out of sight, but still there for a keyboard to reach.
  if (t <= 0) {
    style.clipPath = NOTHING;
    scrollAway(before, 0);
    return void delete root().dataset.window;
  }
  pill(s, before, t, shut);
}

/* The first screen's words go up, and leave its squares where they are. */
function scrollAway({ page }: Stop, gone: number) {
  page.style.setProperty("--bare", gone.toFixed(3));
  for (const el of page.children) if (!el.matches(".hero-cells")) (el as HTMLElement).style.transform = gone ? `translate3d(0,${(-high * gone).toFixed(1)}px,0)` : "";
}

/* Work. The first screen scrolls away like any page, until there is nothing
   left but its squares; then a window opens in the middle of them, and grows
   until it is the page. After the last of it, it shuts the same way, on the
   same squares. */
function pill(s: Stop, before: Stop, t: number, shut: number) {
  const gone = clamp(t * PILL);
  const left = clamp((t * PILL - 1) / (PILL - 1));
  // The whole window, then its word, a letter at a time, time to read it,
  // and only then does it open.
  const up = part(left, 0.01, 0.22);
  const word = clamp((left - 0.17) / 0.2);
  const open = part(left, 0.66, 1) * (1 - part(shut, 0, 0.56));
  const small = { w: Math.min(wide * 0.56, high * 0.36), h: Math.min(high * 0.74, 640) };
  const w = small.w * up + (wide - small.w) * open;
  const h = small.h * up + (high - small.h) * open;
  const top = (high - h) / 2;
  s.page.style.clipPath =
    open < 1 ? (up ? `inset(${top}px ${(wide - w) / 2}px ${s.page.offsetHeight - top - h}px round ${(Math.min(w, h) / 2) * (1 - open)}px)` : NOTHING) : "";
  s.page.style.setProperty("--up", up.toFixed(3));
  s.page.style.setProperty("--word", word.toFixed(3));
  s.page.style.setProperty("--open", open.toFixed(3));
  s.page.style.setProperty("--pane", `${small.w}px`);
  s.page.style.setProperty("--pane-high", `${small.h}px`);
  root().toggleAttribute("data-window", gone > 0.05 && open < 1);
  before.page.toggleAttribute("data-behind", shut > 0 && window.scrollY < s.done + s.tail + high);
  scrollAway(before, gone);
}

/* ---- Where the page rests ----
   Every section, every panel. A tall section is a stretch, not a point, and so
   is the way from the first screen to Work: the window opens as far as it is
   scrolled, and waits there. */
type Rest = { from: number; to: number };
const rests = (): Rest[] =>
  stops.flatMap((s, i) => [
    { from: s.start, to: stops[i + 1]?.way === "pill" ? stops[i + 1].start : s.end },
    ...Array.from({ length: s.turns - 1 }, (_, i) => {
      const y = s.end + (i + 1) * TURN * high;
      return { from: y, to: y };
    }),
    ...(s.tail ? [{ from: s.done, to: s.done + s.tail }] : []),
  ]);
/* The tall section `y` is in, if there is more of it that way. */
const roomIn = (y: number, by: number) => rests().find((r) => r.to - r.from > 4 && (by > 0 ? y >= r.from - 2 && y < r.to - 2 : y > r.from + 2 && y <= r.to + 2));

/* Never with half of one section and half of the next. A scrollbar or a
   screen reader can still leave it there; it goes on to the nearer rest. */
function settle(y: number, now: number) {
  if (!stepped() || touching || room || pinched() || tween || glide !== null || now - pushed < 170 || now - moved < 130 || document.querySelector("dialog[open]")) return;
  if (edge !== null) {
    put(edge);
    edge = null;
    return;
  }
  const all = rests();
  if (all.some((r) => y > r.from - 2 && y < r.to + 2)) return;
  const after = all.find((r) => r.from > y);
  const prior = all.findLast((r) => r.to < y);
  if (!after || !prior) return;
  goTo((y - prior.to) / (after.from - prior.to) > 0.5 ? after.from : prior.to, 0.6);
}

/* ---- Going somewhere ---- */

const out = (t: number) => 1 - (1 - t) ** 3.6;
/* Off quickly, so it answers the hand, and a long way coming to rest. */
const across = (t: number) => (t < 0.3 ? 0.5 * (t / 0.3) ** 1.9 : 1 - 0.5 * ((1 - t) / 0.7) ** 3.4);

/* `seconds`, or 0 to be there at once. */
function goTo(y: number, seconds: number, ease = out) {
  glide = edge = null;
  if (!stepped()) return window.scrollTo({ top: y, behavior: seconds ? "smooth" : "instant" });
  tween = seconds ? { from: window.scrollY, to: y, at: performance.now(), ms: seconds * 1000, ease } : null;
  if (!seconds) put(y);
}
const startOf = (s: Stop) => (stepped() ? s.start : s.page.offsetTop);

/* One step on, or back. */
function step(by: number) {
  const y = tween?.to ?? glide ?? window.scrollY;
  const all = rests();
  const to = by > 0 ? all.find((r) => r.from > y + 2)?.from : all.findLast((r) => r.to < y - 2)?.to;
  if (to === undefined) return;
  const far = Math.abs(to - y) / high;
  goTo(to, far < 0.9 ? 0.8 : 1.2, far < 0.9 ? out : across);
}

/* ---- The hand on the page ---- */

/* Pinched in, the visitor is panning around, and the page is the browser's. */
const pinched = () => (window.visualViewport?.scale ?? 1) > 1.05;
/* Things that scroll, slide or type by themselves are left alone. */
const busy = (e: Event) =>
  !stepped() || room || pinched() || "cover" in root().dataset || document.querySelector("dialog[open]") || (e.target instanceof Element && e.target.closest("[data-own-scroll], textarea, [contenteditable]"));

/* The wheel is read as gestures (see gesture.ts): one push, one step, and the
   tail a trackpad goes on sending is part of the push that began it. */
const wheel = newWheelState();
let landed = 0;
function onWheel(e: WheelEvent) {
  if (busy(e) || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  // Cancelled already: the wheel that skipped the opening, and the 600ms after
  // it (see boot-script.ts). It is used up, so it doesn't also move the page.
  const spent = e.defaultPrevented;
  e.preventDefault();
  const now = performance.now();
  pushed = now;
  edge = null;
  const delta = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? high : 1);
  const y = tween?.to ?? glide ?? window.scrollY;
  const tall = roomIn(y, delta);
  const act = readWheel(wheel, e.timeStamp, delta, {
    busy: spent || (tween !== null && now - tween.at < tween.ms * 0.72),
    sinceLanding: tween ? null : now - landed,
    room: tall !== undefined,
  });
  if (act === "step") step(Math.sign(delta));
  else if (act === "inner" && tall) glide = clamp(y + delta, tall.from, tall.to);
}

/* A finger carries the page a little way, and letting go finishes the step. */
let hand: { x: number; y: number; from: number; up?: boolean; blind: boolean; trail: { y: number; at: number }[] } | null = null;
function onTouch(e: TouchEvent) {
  touching = e.touches.length > 0;
  const now = performance.now();
  pushed = moved = now;
  edge = null;
  const [one] = e.touches;
  if (e.type === "touchstart") {
    const slides = e.target instanceof Element && e.target.closest("input, canvas:not(.ring-stage canvas, .hero-cells)");
    hand = e.touches.length > 1 || busy(e) || slides ? null : { x: one.clientX, y: one.clientY, from: window.scrollY, blind: !!tween, trail: [] };
    if (hand) glide = null;
    return;
  }
  if (!hand) return;
  if (e.type === "touchmove") {
    const by = hand.y - one.clientY;
    if (hand.up === undefined) {
      hand.up = Math.abs(by) >= Math.abs(one.clientX - hand.x);
      // Sideways, or pulled down at the very top: the browser's.
      if (!hand.up || (hand.from <= 0 && by < 0)) return void (hand = null);
    }
    if (!e.cancelable) return void (hand = null);
    e.preventDefault();
    hand.trail = [...hand.trail.filter((p) => now - p.at < 90), { y: one.clientY, at: now }];
    if (hand.blind) return;
    const want = hand.from + by;
    const tall = roomIn(hand.from, Math.sign(by));
    const edge = tall ? clamp(want, tall.from, tall.to) : hand.from;
    const first = stops[0].start;
    put(clamp(edge + (want - edge) * 0.34, first, stops.at(-1)!.done));
    return;
  }
  const { from, y, blind, trail } = hand;
  hand = null;
  if (!trail.length) return;
  const end = trail.at(-1)!;
  const gone = y - end.y;
  const speed = (trail[0].y - end.y) / Math.max(16, end.at - trail[0].at);
  const by = Math.sign(gone);
  const tall = roomIn(from, by);
  if (tall && !blind) {
    const over = from + gone - (by > 0 ? tall.to : tall.from);
    // Stops at the end of a tall section, unless it was already near it.
    if (over * by < 60 || Math.abs(gone) - over * by > high * 0.3) return goTo(clamp(window.scrollY + speed * 320, tall.from, tall.to), 0.75);
    return goTo(from, 0), void step(by);
  }
  if (Math.abs(gone) < 34 && Math.abs(speed) < 0.35) return blind ? undefined : goTo(from, 0.4);
  if (blind) return void step(by);
  // From where the finger left it, not from where it started.
  const at = window.scrollY;
  const all = rests();
  const to = by > 0 ? all.find((r) => r.from > from + 2)?.from : all.findLast((r) => r.to < from - 2)?.to;
  if (to === undefined) return goTo(from, 0.4);
  const far = Math.abs(to - at) / high;
  goTo(to, far < 0.9 ? 0.55 : 0.8);
}

function onKey(e: KeyboardEvent) {
  if (busy(e) || e.defaultPrevented) return;
  const on = e.target instanceof Element ? e.target : null;
  if (on?.closest("input, select, [role=menu], [role=listbox]")) return;
  edge = null;
  const down = e.key === "End" || (e.metaKey && e.key === "ArrowDown");
  if ((down || e.key === "Home" || (e.metaKey && e.key === "ArrowUp")) && !e.shiftKey && !e.altKey) {
    tween = glide = null;
    // Time for the browser to set off.
    pushed = performance.now() + 500;
    edge = down ? root().scrollHeight - high : 0;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const space = e.key === " " && !on?.closest("button, a, summary");
  const by = e.key === "ArrowDown" || e.key === "PageDown" || (space && !e.shiftKey) ? 1 : e.key === "ArrowUp" || e.key === "PageUp" || (space && e.shiftKey) ? -1 : 0;
  if (!by) return;
  e.preventDefault();
  if (e.repeat && tween) return;
  const y = tween?.to ?? glide ?? window.scrollY;
  const tall = roomIn(y, by);
  if (tall) glide = clamp(y + by * (e.key.startsWith("Arrow") ? 110 : high * 0.8), tall.from, tall.to);
  else step(by);
}

/* Turns a section to one of its panels; `quiet` only if it is already the one
   on screen, and at once. */
export function turn(id: string, panel: number, quiet = false) {
  const s = stops.find((stop) => stop.page.id === id);
  if (!s || !stepped() || (quiet && under.id !== id)) return;
  if (byHand(s)) {
    s.swiped = clamp(panel, 0, s.panels - 1);
    return update();
  }
  if (s.turns < 2) return;
  const to = s.end + clamp(panel, 0, s.turns - 1) * TURN * high;
  goTo(to, quiet ? 0 : 0.8);
}

/* A section shown another way has another number of panels: back to its first,
   and the page is measured again. */
export function setTurns(id: string, turns: number) {
  const s = stops.find((stop) => stop.page.id === id);
  if (!s || s.panels === turns) return;
  s.panels = turns;
  s.swiped = 0;
  if (!stepped()) return;
  measure();
  goTo(s.start, 0);
  update();
}

/* Pushes a section part of a turn on, or back, with the hand that drags it. */
export function nudge(id: string, by: number) {
  const s = stops.find((stop) => stop.page.id === id);
  if (!s || !stepped()) return;
  pushed = moved = performance.now();
  if (byHand(s)) {
    // It gives a little past its first and its last, and springs back.
    s.swiped = clamp(s.swiped + by, -0.22, s.panels - 0.78);
    return update();
  }
  goTo(clamp(window.scrollY + by * TURN * high, s.end, s.done), 0);
}

/* Focus goes to the section a link leads to, so a keyboard or a screen
   reader carries on from there. Focusable only while it holds focus. */
export function focusOn(page: HTMLElement) {
  page.tabIndex = -1;
  page.addEventListener("blur", () => page.removeAttribute("tabindex"), { once: true });
  page.focus({ preventScroll: true });
}

/* Puts a section on screen at once, from its top. A room opens over the wall
   it belongs to. */
export function jumpTo(id: string) {
  const isRoom = rooms.some((r) => r.id === id);
  if (isRoom && room === id) return;
  const s = stops.find((stop) => stop.page.id === (isRoom ? "work" : id));
  if (!s) return;
  askForRoom(null);
  if (stepped()) measure();
  goTo(startOf(s), 0);
  update();
  if (isRoom) askForRoom(id);
  else focusOn(s.page);
}

/* On a short screen a demo's answer starts below the edge, so pressing one of
   its buttons brings the answer up, but never so far that the buttons go under
   the bar at the top. */
export function bringUp(answer: Element | null, buttons?: Element) {
  if (!answer) return;
  const spare = buttons ? buttons.getBoundingClientRect().top - 90 : Infinity;
  const past = Math.min(answer.getBoundingClientRect().bottom + 40 - window.innerHeight, spare);
  if (past <= 0) return;
  const inRoom = answer.closest(".room");
  if (inRoom) return inRoom.scrollBy({ top: past, behavior: "smooth" });
  const s = stops[here];
  // A section that turns with the scroll fits its screen already.
  if (stepped() && s?.turns > 1) return;
  // Not into the next section: only as far as this one goes.
  goTo(stepped() && s ? Math.min(window.scrollY + past, s.end) : window.scrollY + past, 0.7);
}

/* A plain link to a section scrolls there. */
function onClick(e: MouseEvent) {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !stepped()) return;
  const hash = e.target instanceof Element && e.target.closest("a")?.getAttribute("href");
  const s = hash && hash.startsWith("#") ? stops.find((stop) => `#${stop.page.id}` === hash) : null;
  if (!hash || !s) return;
  e.preventDefault();
  window.history.pushState(null, "", hash);
  focusOn(s.page);
  goTo(s.start, 1.3, across);
}

/* A keyboard moving into a section that isn't here yet brings it. */
function onFocus(e: FocusEvent) {
  if (!stepped() || room || !(e.target instanceof Element)) return;
  const page = e.target.closest(".page");
  const i = stops.findIndex((s) => s.page === page);
  if (i < 0 || i === here || !e.target.matches(":focus-visible")) return;
  goTo(i < here ? stops[i].done : stops[i].start, 0);
  // Further down a section taller than the screen.
  const below = e.target.getBoundingClientRect().bottom + 40 - high;
  if (i > here && below > 0) goTo(Math.min(stops[i].start + below, stops[i].end), 0);
}

/* Find in page leaves what it found selected. A section above is stuck under
   the ones after it, so the browser alone can't bring it up. */
function onSelect() {
  if (!stepped() || room || touching || document.querySelector("dialog[open]")) return;
  const found = document.getSelection();
  const page = found && !found.isCollapsed ? found.anchorNode?.parentElement?.closest(".page") : null;
  const i = stops.findIndex((s) => s.page === page);
  if (i >= 0 && i !== here) goTo(i < here ? stops[i].end : stops[i].start, 0);
}

/* An old address (#projects, #story-retail), or one of ours: a section's place
   depends on its track, which the browser can't know. */
function followAddress(changed?: Event) {
  const { hash } = window.location;
  const section = hash.length > 1 ? sectionFor(hash) : undefined;
  if (!section) return;
  if (hash.slice(1) !== section.id && !ROLE_STORY.test(hash)) window.history.replaceState(null, "", `#${section.id}`);
  // Back from a room to the wall it is over: the room folds away by itself.
  if (section.id === "work" && room) return;
  // Back from a story to the panel it was opened on.
  if (changed && section.id === under.id && !room) return;
  jumpTo(section.id);
}

/* Next.js keeps its own copy of the address, and isn't told about an entry it
   didn't make: a typed section, or Back to one. Writing the address again tells
   it. Otherwise its copy, a story just closed, can land over this one late. */
function tellNext() {
  if (!window.history.state) window.history.replaceState(null, "", window.location.href);
}

const TOUCHES = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
/* Runs the page. Called once the home page is on screen; returns the undo. */
export function startStepScroll() {
  stops = sections
    .map((s) => document.getElementById(s.id))
    .filter((el) => el !== null)
    .filter((page) => page.parentElement!.matches(".track"))
    .map((page) => {
      const track = page.parentElement!;
      const inner = page.querySelector<HTMLElement>(".page-scroll, .skills-in, .court-panels")!;
      const row = page.querySelector<HTMLElement>("[data-panels]");
      return { page, inner, track, row, way: track.dataset.way as Way, lead: 0, start: 0, end: 0, panels: Number(track.dataset.turns ?? 1), turns: 1, done: 0, swiped: 0, tail: 0 };
    });
  const mq = window.matchMedia(STEP_QUERY);
  const canvas = document.createElement("canvas");
  canvas.className = "finale";
  canvas.hidden = true;
  canvas.ariaHidden = "true";
  document.body.append(canvas);

  let raf = 0;
  let then = 0;
  const run = (now: number) => {
    const dt = Math.min(0.032, (now - then) / 1000);
    then = now;
    frame(now, dt);
    raf = requestAnimationFrame(run);
  };
  const resize = () => {
    if (stepped()) measure();
    update();
  };
  const sync = () => {
    const on = STEP_SCROLL && mq.matches;
    root().toggleAttribute("data-step", on);
    tween = glide = edge = null;
    finale = null;
    if (on) {
      finale = { canvas, cells: squares(canvas, { x: 0, y: 0 }, "#000") };
    } else {
      canvas.hidden = true;
      for (const s of stops) for (const el of [s.track, s.page, s.inner]) el.style.cssText = el === s.page ? el.dataset.style! : "";
      for (const s of stops) for (const mark of ["data-waiting", "data-behind"]) s.page.removeAttribute(mark);
    }
    resize();
  };
  // A section's own colours are in its style attribute, and have to survive.
  for (const s of stops) s.page.dataset.style = s.page.getAttribute("style") ?? "";
  sync();
  raf = requestAnimationFrame(run);
  const sizes = new ResizeObserver(resize);
  stops.forEach((s) => sizes.observe(s.page));
  followAddress();
  // A link followed before the page was live. Next.js has put back the address
  // it started with, and does so until React has finished: followed after that.
  const { early } = root().dataset;
  root().dataset.early = "";
  let follow = 0;
  const followLost = (hash?: string) => {
    if (hash && !window.location.hash) follow = window.setTimeout(() => window.location.replace(hash), 0);
  };
  followLost(early);
  // The same, when the page went live before the browser told of the link.
  const late = (e: HashChangeEvent) => followLost(new URL(e.newURL).hash);

  // Before anyone else measures the page: Aris reads his place from it.
  const scrolled = () => update();
  mq.addEventListener("change", sync);
  window.addEventListener("scroll", scrolled, { passive: true, capture: true });
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKey);
  for (const type of TOUCHES) window.addEventListener(type, onTouch, { passive: false });
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("hashchange", followAddress);
  window.addEventListener("hashchange", late, { once: true });
  window.addEventListener("popstate", tellNext);
  document.addEventListener("click", onClick);
  document.addEventListener("focusin", onFocus);
  document.addEventListener("selectionchange", onSelect);
  return () => {
    clearTimeout(follow);
    sizes.disconnect();
    cancelAnimationFrame(raf);
    tween = glide = edge = null;
    finale = null;
    canvas.remove();
    mq.removeEventListener("change", sync);
    window.removeEventListener("scroll", scrolled, true);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("keydown", onKey);
    for (const type of TOUCHES) window.removeEventListener(type, onTouch);
    window.removeEventListener("resize", resize);
    window.removeEventListener("hashchange", followAddress);
    window.removeEventListener("hashchange", late);
    window.removeEventListener("popstate", tellNext);
    document.removeEventListener("click", onClick);
    document.removeEventListener("focusin", onFocus);
    document.removeEventListener("selectionchange", onSelect);
    root().removeAttribute("data-step");
    root().style.backgroundColor = "";
    stops = [];
    room = null;
    under = NOWHERE;
    setView(NOWHERE);
  };
}
