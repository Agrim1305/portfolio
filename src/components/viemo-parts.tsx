"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { marked } from "@/components/story";
import { newWheelState, readWheel } from "@/lib/gesture";
import { useView } from "@/lib/step-scroll";

/* How loud a voice is at time `t`: syllables inside words inside a phrase. */
function loudness(t: number, seed: number) {
  const phrase = Math.sin(t * 5.1 + seed) * 0.5 + 0.5;
  const syllable = Math.abs(Math.sin(t * 13.7 + seed * 2)) * 0.75 + 0.25;
  const grain = Math.abs(Math.sin(t * 91 + seed) * Math.cos(t * 57)) * 0.6 + 0.4;
  return (0.18 + 0.82 * phrase) * syllable * grain;
}

/* The canvas at its size on screen, cleared, in CSS pixels. */
function sized(canvas: HTMLCanvasElement) {
  const { clientWidth: width, clientHeight: height } = canvas;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return { ctx, width, height };
}

function bar(ctx: CanvasRenderingContext2D, colour: string, x: number, width: number, height: number, middle: number) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.roundRect(x, middle - height / 2, width, height, width / 2);
  ctx.fill();
}

/* ---- One question, a real 1.9 second wait, one answer ---- */

const QUESTION = "What did we decide about the launch date?".split(" ");
const ANSWER = "You moved it to Friday.".split(" ");
const ASKED = 2.2;
const WAIT = 1.9;
const ANSWERS = ASKED + WAIT;
const END = ANSWERS + 2.4;

const INK = "#f4f4f6";
const QUIET = "#666971";
const HOT = "#ff7d39";

function drawVoice(canvas: HTMLCanvasElement, t: number) {
  const { ctx, width, height } = sized(canvas);
  const count = Math.floor(width / 11);
  const asking = t < ASKED;
  const waiting = t >= ASKED && t < ANSWERS;
  const done = t >= END;
  // Each voice fades in and out at its ends. At rest the answer stays drawn.
  const level = done ? 0.55 : asking ? Math.min(1, t * 4, (ASKED - t) * 5) : Math.min(1, (t - ANSWERS) * 5, (END - t) * 4);
  for (let i = 0; i < count; i++) {
    let size = 5;
    let colour = QUIET;
    if (waiting) {
      // A spark crosses while it thinks.
      const near = Math.max(0, 1 - Math.abs(i - (((t - ASKED) / WAIT) * (count + 8) - 4)) / 4);
      size += near * 9;
      if (near > 0.1) colour = HOT;
    } else {
      const middle = Math.min(1, (1 - Math.abs((i / (count - 1)) * 2 - 1)) * 2.2);
      const loud = 0.12 + 0.88 * loudness((done ? 1.1 : t) * 0.55 + i * 0.19, asking ? 1 : 4.2);
      size += Math.max(0, level) * middle * (height - 8) * loud;
      if (size >= 6) colour = asking ? INK : HOT;
    }
    bar(ctx, colour, i * 11 + 3, 5, size, height / 2);
  }
}

/* What it is: the claim, what my fix did, and the team's wait, at real speed. */
export function VoicePanel() {
  const { id } = useView();
  const here = id === "experience";
  const canvas = useRef<HTMLCanvasElement>(null);
  // Seconds in, or null at rest, when every word shows.
  const [time, setTime] = useState<number | null>(null);
  const [plays, setPlays] = useState(0);

  useEffect(() => {
    const el = canvas.current!;
    const rest = () => drawVoice(el, END);
    rest();
    window.addEventListener("resize", rest);
    let frame = 0;
    let wait = 0;
    if (here && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      let start = 0;
      const tick = (now: number) => {
        start ||= now;
        const t = (now - start) / 1000;
        if (t >= END) {
          rest();
          return setTime(null);
        }
        drawVoice(el, t);
        setTime(t);
        frame = requestAnimationFrame(tick);
      };
      // Once the page has arrived.
      wait = window.setTimeout(() => (frame = requestAnimationFrame(tick)), plays ? 0 : 1000);
    }
    return () => {
      window.removeEventListener("resize", rest);
      clearTimeout(wait);
      cancelAnimationFrame(frame);
      setTime(null);
    };
  }, [here, plays]);

  const said = (words: string[], from: number, pace: number) =>
    words.map((word, i) => (
      <span key={i} data-unsaid={(time !== null && time < from + i * pace) || undefined}>
        {word}{" "}
      </span>
    ));
  const wait = time === null ? WAIT : Math.min(WAIT, Math.max(0, time - ASKED));

  return (
    <>
      <div>
        <p className="viemo-claim">
          {marked("An assistant that sits in on meetings and answers out loud.", "answers out loud")}
        </p>
        <p className="viemo-wait">
          <b>5 of 5</b> <span>action items caught, up from 2, in a scripted 6-minute test meeting</span>
        </p>
      </div>
      <div className="viemo-talk" data-playing={time !== null || undefined}>
        <p>{said(QUESTION, 0.15, 0.24)}</p>
        <canvas
          ref={canvas}
          role="img"
          aria-label="Someone asks a question, 1.9 seconds pass, then the assistant answers."
        />
        <p>{said(ANSWER, ANSWERS + 0.1, 0.3)}</p>
        <div>
          <span>
            An example, at our team’s median of{" "}
            <span data-wait>
              <span className="sr-only">1.9</span>
              <span aria-hidden>{wait.toFixed(1)}</span>
            </span>{" "}
            seconds from the written question to the spoken reply
          </span>
          <button type="button" aria-label="Play again" onClick={() => setPlays((n) => n + 1)}>
            <Play aria-hidden />
          </button>
        </div>
      </div>
    </>
  );
}

/* ---- The story, turned by scrolling ----
   Its four parts share one screen. Sixty bars of one voice run through all of
   it: they drift away from a slow assistant, gather into one that listens,
   become the four things I did, and then what came of them. */

const PANELS = ["What it is", "Situation", "Task", "Action", "Result"];
const TURN = 0.95; // screens of scrolling a part takes
const REST = 0.27; // how far either side of a part it stays put

type Bar = { x: number; y: number; w: number; h: number; turn: number; ink: number[]; a: number };
type Box = { x: number; y: number; w: number; h: number };
const BARS = 60;
const DARK = [145, 147, 156];
const FIRE = [255, 125, 57];
const PALE = [70, 72, 82];
const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const smooth = (t: number) => t * t * (3 - 2 * t);
const row = (b: Box, i: number, of: number, h: number, w: number): Pick<Bar, "x" | "y" | "w" | "h" | "turn"> => ({
  x: b.x + ((i + 0.5) / of) * b.w,
  y: b.y + b.h / 2,
  w,
  h: Math.max(w, h * b.h),
  turn: 0,
});

/* Where every bar is in each part, `t` seconds in. */
const SHAPES: ((i: number, boxes: Box[], t: number) => Bar)[] = [
  // Waiting inside the talk.
  (i, [b], t) => ({ ...row(b, i, BARS, 0.1 + 0.2 * loudness(t * 0.2 + i * 0.2, 3), 4), ink: PALE, a: 0 }),
  // The talk moves on; one bar is left behind.
  (i, [b], t) => {
    if (i === 0) return { x: b.x + b.w * 0.06, y: b.y + b.h / 2, w: 9, h: 9 + 5 * Math.sin(t * 3), turn: 0, ink: FIRE, a: 1 };
    const run = (i / BARS + t * 0.09) % 1;
    const edge = clamp(run * 6) * clamp((1 - run) * 6);
    return { x: b.x + b.w * (0.14 + 0.86 * run), y: b.y + b.h / 2, w: Math.min(6, b.w / 110), h: 6 + b.h * 0.94 * loudness(i * 0.23, 1) * edge, turn: 0, ink: DARK, a: edge };
  },
  // It listens, all the way round.
  (i, [b], t) => {
    const angle = (i / BARS) * Math.PI * 2 + t * 0.12;
    const r = Math.min(b.w, b.h) * 0.31;
    const h = Math.min(b.w, b.h) * (0.06 + 0.2 * loudness(t * 0.35 + Math.sin(angle) * 0.6, 2.4));
    return { x: b.x + b.w / 2 + Math.cos(angle) * (r + h / 2), y: b.y + b.h / 2 + Math.sin(angle) * (r + h / 2), w: Math.min(6, r / 18), h, turn: angle + Math.PI / 2, ink: i % 5 ? DARK : FIRE, a: 1 };
  },
  // Quick; a flat line that comes back; hidden names; a rising score.
  (i, boxes, t) => {
    const g = Math.floor(i / 15);
    const k = i % 15;
    const b = boxes[g] ?? boxes[0];
    const spark = Math.max(0, 1 - Math.abs(((t * 11) % 22) - k) / 3);
    const h = [0.2 + 0.8 * spark, k > 4 && k < 10 ? 0.02 : 0.25 + 0.7 * loudness(t * 0.4 + k * 0.2, 2), k % 4 === 3 ? 0.02 : 0.3, 0.14 + 0.86 * (k / 14)][g];
    const ink = [spark > 0.2 ? FIRE : DARK, k > 4 && k < 10 ? FIRE : DARK, DARK, k > 11 ? FIRE : DARK][g];
    return { ...row(b, k, 15, h, g === 2 ? 9 : 5), ink, a: g === 2 && k % 4 === 3 ? 0 : 1 };
  },
  // All of them; one on another; a sixth less; a short answer.
  (i, boxes, t) => {
    const g = Math.floor(i / 15);
    const k = i % 15;
    const b = boxes[g] ?? boxes[0];
    const h = [0.8, 0.1 + 0.9 * (k / 14) ** 1.4, k < 12 ? 0.8 : 0.12, 0.12 + 0.85 * loudness(t * 0.35 + k * 0.21, 4.2)][g];
    return { ...row(b, k, 15, h, 5), ink: FIRE, a: g === 2 && k >= 12 ? 0.35 : 1 };
  },
];

/* What slides, inside each part, one line after another. */
const LINES = "h3, .viemo-claim, .viemo-wait, .viemo-talk, .viemo-big > .w, .viemo-small, .viemo-lead, .viemo-cards > li, .viemo-results > div, .viemo-open";

export function StoryLine() {
  const line = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLCanvasElement>(null);
  const names = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const room = line.current!.closest<HTMLElement>(".room");
    if (!room || !("step" in document.documentElement.dataset)) return;
    const panels = [...room.querySelectorAll<HTMLElement>(".viemo-panels > [role=group]")];
    const lines = panels.map((p) => [...p.querySelectorAll<HTMLElement>(LINES)]);
    const buttons = [...names.current!.children] as HTMLElement[];
    let boxes: Box[][] = [];
    const measure = () => {
      // By layout, not by what is on screen: the room may still be opening.
      const place = (el: HTMLElement) => {
        let [x, y] = [0, 0];
        for (let e: HTMLElement | null = el; e && !e.matches(".viemo"); e = e.offsetParent as HTMLElement | null) {
          x += e.offsetLeft;
          y += e.offsetTop;
        }
        return { x, y, w: el.offsetWidth, h: el.offsetHeight };
      };
      boxes = panels.map((p) =>
        [...p.querySelectorAll<HTMLElement>("[data-bars]")].map(place),
      );
    };
    measure();
    document.fonts.ready.then(measure);
    window.addEventListener("resize", measure);

    /* One push, one part, as on the page itself: the lines and the words make
       their whole move by themselves, so no stop ever leaves them half way. */
    const last = PANELS.length - 1;
    const far = () => TURN * window.innerHeight;
    let goal = 0;
    let move = { from: 0, at: 0, ms: 1 };
    // While the room is being put where the part is, its scroll says nothing.
    let quiet = 0;
    const go = (to: number) => {
      const next = Math.max(0, Math.min(last, to));
      quiet = performance.now() + 120;
      room.scrollTo({ top: next * far(), behavior: "instant" });
      if (next === goal) return;
      move = { from: p, at: performance.now(), ms: 820 + 160 * Math.min(3, Math.abs(next - p)) };
      goal = next;
    };
    const moving = () => performance.now() - move.at < move.ms;
    const wheel = newWheelState();
    const mine = () => !document.querySelector("dialog[open]") && !("cover" in document.documentElement.dataset);
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || !e.deltaY || !mine()) return;
      e.preventDefault();
      const since = performance.now() - move.at;
      const act = readWheel(wheel, e.timeStamp, e.deltaY * (e.deltaMode === 1 ? 32 : 1), {
        busy: since < move.ms * 0.72,
        sinceLanding: since < move.ms ? null : since - move.ms,
        room: false,
      });
      if (act === "step") go(goal + Math.sign(e.deltaY));
    };
    let finger: { x: number; y: number; sure?: boolean; spent?: boolean } | null = null;
    const onTouch = (e: TouchEvent) => {
      const [one] = e.touches;
      if (e.type === "touchstart") return void (finger = e.touches.length === 1 && mine() ? { x: one.clientX, y: one.clientY } : null);
      if (!finger) return;
      if (e.type === "touchmove") {
        const by = finger.y - one.clientY;
        finger.sure ??= Math.abs(by) >= Math.abs(finger.x - one.clientX);
        if (!finger.sure) return void (finger = null);
        if (e.cancelable) e.preventDefault();
        // The rest of a long swipe belongs to the part it has turned to.
        if (finger.spent || Math.abs(by) < 34) return;
        finger.spent = true;
        if (!moving()) go(goal + Math.sign(by));
      } else finger = null;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !mine()) return;
      const on = e.target instanceof Element ? e.target : null;
      if (on?.closest("input, textarea, [contenteditable]") || (e.key === " " && on?.closest("button, a"))) return;
      const by = ["ArrowDown", "PageDown", " "].includes(e.key) ? 1 : ["ArrowUp", "PageUp"].includes(e.key) ? -1 : 0;
      if (!by) return;
      e.preventDefault();
      if (!moving()) go(goal + (e.shiftKey ? -by : by));
    };
    // A scrollbar, or focus moving into another part.
    const onScroll = () => {
      if (performance.now() > quiet && !moving()) go(Math.round(room.scrollTop / far()));
    };
    room.addEventListener("wheel", onWheel, { passive: false });
    room.addEventListener("scroll", onScroll, { passive: true });
    for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) room.addEventListener(type, onTouch, { passive: false });
    window.addEventListener("keydown", onKey);
    const presses = buttons.map((b, i) => {
      const press = () => go(i);
      b.addEventListener("click", press);
      return () => b.removeEventListener("click", press);
    });

    let raf = 0;
    let p = 0;
    let quick = 0;
    let then = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - then) / 1000);
      then = now;
      const t = now / 1000;
      const was = p;
      p = move.from + (goal - move.from) * smooth(clamp((now - move.at) / move.ms));
      quick += (clamp(Math.abs(p - was) / Math.max(dt, 0.001) / 1.6) - quick) * (1 - Math.exp(-dt * 7));

      panels.forEach((panel, i) => {
        const d = p - i;
        const off = Math.sign(d) * clamp((Math.abs(d) - REST) / (0.5 - REST + 0.12));
        const gone = Math.abs(off) >= 1;
        panel.style.visibility = gone ? "hidden" : "";
        panel.toggleAttribute("data-now", Math.abs(d) < 0.45);
        if (gone) return;
        lines[i].forEach((el, k) => {
          // The first line leaves first and arrives first; at rest, all are home.
          const late = Math.min(k, 9) * 0.05;
          const e = off > 0 ? clamp((off - late) / 0.55) : 1 - clamp((1 + off - late) / 0.55);
          const s = smooth(e);
          el.style.transform = s ? `translate3d(0,${(off > 0 ? -70 : 80) * s}px,0) scale(${1 - 0.06 * s})` : "";
          el.style.opacity = s ? `${1 - s}` : "";
          el.style.filter = s > 0.02 ? `blur(${(12 * s).toFixed(1)}px)` : "";
        });
      });

      const { ctx } = sized(stage.current!);
      const from = Math.min(PANELS.length - 2, Math.floor(p));
      const along = clamp((p - from - REST) / (1 - REST * 2));
      for (let i = 0; i < BARS; i++) {
        const k = smooth(clamp(along * 1.5 - (i / BARS) * 0.5));
        const a = SHAPES[from](i, boxes[from], t);
        const b = SHAPES[from + 1](i, boxes[from + 1], t);
        const mix = (m: number, n: number) => m + (n - m) * k;
        const alpha = mix(a.a, b.a);
        if (alpha < 0.02) continue;
        const h = Math.max(2, mix(a.h, b.h));
        const w = mix(a.w, b.w);
        ctx.save();
        ctx.globalAlpha = alpha;
        // A small lift on the way, so they fly rather than slide.
        ctx.translate(mix(a.x, b.x), mix(a.y, b.y) - Math.sin(k * Math.PI) * 40 * Math.sin(i * 2.4));
        ctx.rotate(mix(a.turn, b.turn));
        ctx.fillStyle = `rgb(${a.ink.map((c, n) => Math.round(mix(c, b.ink[n]))).join()})`;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, w / 2);
        ctx.fill();
        ctx.restore();
      }

      // The voice under it all fills as it is told, loudest where the telling is.
      const { ctx: under, width, height } = sized(line.current!);
      const told = p / (PANELS.length - 1);
      const count = Math.floor(width / 8);
      for (let i = 0; i < count; i++) {
        const x = i / (count - 1);
        const near = Math.exp(-(((x - told) * 13) ** 2));
        const loud = loudness(i * 0.083 + t * (0.05 + 0.1 * near), 2.2);
        const h = 4 + (height - 4) * clamp(loud * (0.34 + 0.5 * near + 0.7 * quick * near) + 0.3 * near);
        bar(under, x <= told + 0.004 ? HOT : QUIET, i * 8, 4, h, height / 2);
      }
      buttons.forEach((b, i) => (Math.round(p) === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", measure);
      room.removeEventListener("wheel", onWheel);
      room.removeEventListener("scroll", onScroll);
      for (const type of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) room.removeEventListener(type, onTouch);
      window.removeEventListener("keydown", onKey);
      presses.forEach((undo) => undo());
    };
  }, []);

  return (
    <>
      <canvas ref={stage} className="viemo-stage" aria-hidden />
      <div className="viemo-nav" role="group" aria-label="Parts of the Viemo Capital story">
        <canvas ref={line} aria-hidden />
        <div ref={names}>
          {PANELS.map((name) => (
            <button key={name} type="button">
              {name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
