"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import { marked } from "@/components/story";
import { turn, useView } from "@/lib/step-scroll";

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

const INK = "#101a3d";
const QUIET = "#b9c4ea";
const HOT = "#ff6a2b";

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

/* What it is: the claim, and the wait itself, at real speed. */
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
          {marked("I built an assistant that sits in on meetings and answers out loud.", "answers out loud")}
        </p>
        <p className="viemo-wait">
          <b>
            <span className="sr-only">1.9 s</span>
            <span aria-hidden>{wait.toFixed(1)} s</span>
          </b>{" "}
          <span>is the typical wait between a question and its answer</span>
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
          <span>An example, at real speed</span>
          <button type="button" aria-label="Play again" onClick={() => setPlays((n) => n + 1)}>
            <Play aria-hidden />
          </button>
        </div>
      </div>
    </>
  );
}

/* ---- The five names under the story, on a voice that fills as it's told ---- */

const PANELS = ["What it is", "Situation", "Task", "Action", "Result"];

export function PanelNav() {
  const { id, panel } = useView();
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    const row = el.closest("section")!.querySelector("[data-panels]")!;
    const draw = () => {
      const { ctx, width, height } = sized(el);
      const told = row.scrollLeft / Math.max(1, row.scrollWidth - row.clientWidth);
      const count = Math.floor(width / 8);
      for (let i = 0; i < count; i++) {
        const colour = i / (count - 1) <= told + 0.004 ? "#e2500f" : "#b7c1e6";
        bar(ctx, colour, i * 8, 4, 4 + (height - 4) * loudness(i * 0.083, 2.2), height / 2);
      }
    };
    draw();
    row.addEventListener("scroll", draw, { passive: true });
    window.addEventListener("resize", draw);
    return () => {
      row.removeEventListener("scroll", draw);
      window.removeEventListener("resize", draw);
    };
  }, []);

  return (
    <div className="viemo-nav" role="group" aria-label="Parts of the Viemo Capital story">
      <canvas ref={canvas} aria-hidden />
      <div>
        {PANELS.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-current={id === "experience" && panel === i ? "step" : undefined}
            onClick={() => turn(i)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
