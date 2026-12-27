"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { isPlainClick, useGoTo } from "./page-cover";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const nth = (i: number) => ({ "--n": i }) as React.CSSProperties;

/* Five short scenes: what is said, what is shown while it is, and where on the
   page the proof is. The recording is an AI voice reading these words, and
   HEARD is the second each word is said at, read off the recording. Change a
   word here and it needs a new recording, and new seconds. */
const HEARD = [
  [0, 0.32, 0.8, 1.4, 1.68, 1.84, 2.28, 2.76, 2.92],
  [3.88, 4.2, 4.76, 5.24, 5.4, 5.68, 5.84, 6.4, 6.56, 6.92, 7.08, 7.24, 7.72, 7.92, 8.4, 8.6, 8.96, 9.16, 9.44, 9.72, 10],
  [10.72, 10.96, 11.4, 12.04, 12.4, 12.88, 13.16, 13.36, 13.56, 13.8, 14, 14.16, 14.36, 14.48, 14.96, 15.2, 15.32, 15.44, 15.6, 15.84, 16.32, 16.52, 16.88, 17.04, 17.24, 17.6, 17.72, 18, 18.24, 18.56, 18.76, 18.96, 19.28],
  [20, 20.4, 20.76, 21.28, 21.52, 21.8, 22.64, 22.96, 23.4, 23.72, 23.92, 24.04, 24.24, 24.56, 24.92, 25.08],
  [26.08, 26.8, 27.04, 27.52, 27.76, 27.96, 28.12, 28.32, 28.48, 28.72, 28.92, 29.28, 29.44, 29.6, 29.92, 30.24, 30.52, 30.68, 31.36, 31.52, 31.64, 31.84, 32.12],
];
const SECONDS = 32.8;
// A scene is there just before its first word.
const AT = HEARD.map(([first], i) => (i ? first - 0.3 : 0));

const SCENES: { says: string; to?: [id: string, words: string]; shows: React.ReactNode }[] = [
  {
    says: "Hi, I’m Agrim. I’m a software engineer in Adelaide.",
    shows: (
      <div className="reel-photo">
        <Image src="/images/agrim-adelaide.webp" alt="" fill sizes="(min-width: 921px) 460px, 90vw" />
      </div>
    ),
  },
  {
    says: "At Viemo Capital, I built an assistant that sits in on meetings and answers out loud. It takes about two seconds.",
    to: ["experience", "See how it works"],
    shows: (
      <div className="reel-voice">
        <div>
          {range(27).map((i) => (
            <i key={i} style={nth(i)} />
          ))}
        </div>
        <b>1.9 s</b>
        <span>from question to answer</span>
      </div>
    ),
  },
  {
    says: "I find problems before users do. In my own app, I caught a sign-in code that could be used twice. I fixed it, and added a test that checks it on every change.",
    to: ["how", "See the fix"],
    shows: (
      <div className="reel-bug">
        <div>
          {range(20).map((i) => (
            <i key={i} style={nth(i)} />
          ))}
        </div>
        <p>
          <span>Before</span>
          <b>20 of 20</b>
        </p>
        <p>
          <span>After</span>
          <b>0 of 20</b>
        </p>
      </div>
    ),
  },
  {
    says: "My first client had no website. Now Google sends them more than eighty clicks a month.",
    to: ["p-adelaide-rising-stars", "See the numbers"],
    shows: (
      <div className="reel-clicks">
        <p>
          <i />
          <b>20</b>
          <span>a month at first</span>
        </p>
        <p>
          <i />
          <b>80+</b>
          <span>a month now</span>
        </p>
      </div>
    ),
  },
  {
    says: "Backend and AI are what I want to do more of. I have full working rights in Australia, and I can start now.",
    to: ["contact", "Get in touch"],
    shows: (
      <ul className="reel-end">
        {["Backend", "AI engineering", "Full working rights", "Ready now"].map((words, i) => (
          <li key={words} style={nth(i)}>
            {words}
          </li>
        ))}
      </ul>
    ),
  },
];
const SAID = SCENES.map(({ says }, i) => says.split(" ").map((word, k) => ({ word, when: HEARD[i][k] })));

function Reel({ onGo }: { onGo: (id: string) => void }) {
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [aloud, setAloud] = useState(false);
  const voice = useRef<HTMLAudioElement>(null);
  const done = time >= SECONDS;
  const here = AT.findLastIndex((at) => time >= at);

  useEffect(() => {
    if (!playing || done) return;
    let last = 0;
    let raf = requestAnimationFrame(function follow(now) {
      // Aloud, the words follow the voice; otherwise, the clock.
      const gone = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      setTime((t) => Math.min(SECONDS, aloud ? voice.current!.currentTime : t + gone));
      raf = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing, done, aloud]);

  function goTo(at: number) {
    setTime(at);
    voice.current!.currentTime = at;
  }
  function hear() {
    // From the start, unless it has only just begun.
    if (time > 3) goTo(0);
    else voice.current!.currentTime = time;
    setAloud(true);
    setPlaying(true);
    // Refused, or no sound to be had: it goes on in silence.
    voice.current!.play().catch(() => setAloud(false));
  }
  function hush() {
    voice.current!.pause();
    setAloud(false);
  }
  function hold() {
    if (done) goTo(0);
    const go = done || !playing;
    if (aloud) void (go ? voice.current!.play() : voice.current!.pause());
    setPlaying(go);
  }

  const { to } = SCENES[here];
  const state = done ? "Play again" : playing ? "Pause" : "Play";
  return (
    <>
      <div className="reel-bars" role="group" aria-label="Scenes">
        {AT.map((at, i) => {
          const end = AT[i + 1] ?? SECONDS;
          return (
            <button key={at} type="button" aria-label={`Scene ${i + 1} of ${AT.length}`} aria-current={i === here || undefined} onClick={() => goTo(at)}>
              <i style={{ scale: `${Math.max(0, Math.min(1, (time - at) / (end - at)))} 1` }} />
            </button>
          );
        })}
      </div>
      <h2 id="quick-title" className="sr-only">
        Me in 30 seconds
      </h2>
      <div className="reel-stage">
        {SCENES.map(({ says, shows }, i) => (
          <div key={says} className="reel-scene" data-on={i === here || undefined} aria-hidden={i !== here}>
            <div className="reel-shows" aria-hidden>
              {shows}
            </div>
            <p>
              {SAID[i].map(({ word, when }, k) => (
                <span key={k} data-said={time >= when || undefined}>
                  {word}{" "}
                </span>
              ))}
            </p>
          </div>
        ))}
      </div>
      <div className="reel-foot">
        <button type="button" className="reel-hold" aria-label={state} onClick={hold}>
          {done ? <RotateCcw aria-hidden /> : playing ? <Pause aria-hidden /> : <Play aria-hidden />}
        </button>
        <button type="button" className="reel-voice-button" onClick={aloud ? hush : hear}>
          {aloud ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
          {aloud ? "Mute" : "Hear it"}
          {!aloud && <small>AI voice</small>}
        </button>
        {to && (
          <a
            key={to[0]}
            href={`#${to[0]}`}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onGo(to[0]);
            }}
          >
            {to[1]}
            <ArrowUpRight aria-hidden />
          </a>
        )}
      </div>
      <audio
        ref={voice}
        src="/audio/me-in-30-seconds.mp3"
        preload="none"
        onEnded={() => {
          setTime(SECONDS);
          setAloud(false);
        }}
      />
    </>
  );
}

/* The 30-second version. */
export function QuickRead() {
  const [open, setOpen] = useState(false);
  const goTo = useGoTo();
  return (
    <>
      <button type="button" className="quick-open" onClick={() => setOpen(true)}>
        <span className="quick-photo">
          <Image src="/images/agrim-adelaide.webp" alt="" fill sizes="240px" loading="eager" />
        </span>
        <span className="quick-name">
          <Play aria-hidden />
          Me in 30 seconds
        </span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} labelledBy="quick-title" className="reel">
        {open && <Reel onGo={(id) => goTo(id, { before: () => setOpen(false) })} />}
        <button type="button" className="reel-close" aria-label="Close" onClick={() => setOpen(false)}>
          <X aria-hidden />
        </button>
      </Sheet>
    </>
  );
}
