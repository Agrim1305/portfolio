"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import "@/app/lab.css";
import { arisReacts } from "@/components/cloud";
import { ChecksWindow } from "@/components/checks-window";
import { Choices } from "@/components/demo-parts";
import { Out } from "@/components/story";
import { METAPLAY, PROBLEMS } from "@/lib/engineering";
import { runTraffic } from "@/lib/traffic";

/* Pick a problem, watch it happen, then fix it. In MetaPlay's case
   study, whose problems they are. `heading` is its level there. */
export function Engineering({ heading: Heading }: { heading: "h2" | "h3" }) {
  const [at, setAt] = useState(0);
  const [fixed, setFixed] = useState(false);
  const [paused, setPaused] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLElement>(null);
  const traffic = useRef<ReturnType<typeof runTraffic>>(null);
  const problem = PROBLEMS[at];
  const side = fixed ? problem.fixed : problem.broken;

  useEffect(() => {
    const running = (traffic.current = runTraffic(canvas.current!, words.current!));
    return () => running.stop();
  }, []);

  function show(next: number, isFixed: boolean) {
    setAt(next);
    setFixed(isFixed);
    // Asking to see something is asking it to play.
    pause(false);
    traffic.current?.show(next, isFixed);
    arisReacts(isFixed ? "yes" : "no");
  }
  function pause(on: boolean) {
    setPaused(on);
    traffic.current?.pause(on);
  }

  return (
    <section className="lab" aria-labelledby="lab-title">
      <div className="page-body">
        <Heading id="lab-title">What broke, and how I fixed it</Heading>
        <i ref={light} className="lab-light" data-on={fixed || undefined} />
        <p className="lab-intro">
          Pick a problem. Watch it happen, then fix it. I measured each one on my laptop, on a copy of the
          live setup.
        </p>
        <Choices label="Problems" names={PROBLEMS.map((p) => p.name)} chosen={at} onChoose={(i) => show(i, false)} className="lab-tabs" />
        <div className="lab-picture">
          <canvas ref={canvas} aria-hidden />
          <div ref={words} aria-hidden />
          <button type="button" onClick={() => pause(!paused)} aria-label={paused ? "Play the drawing" : "Pause the drawing"}>
            {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
          </button>
        </div>
        <div className="lab-answer" role="status" data-fixed={fixed || undefined}>
          {/* Keyed, so each new answer arrives. */}
          <b key={side.number}>{side.number}</b>
          <p key={side.line}>{side.line}</p>
        </div>
        <div className="lab-fix">
          <button
            type="button"
            onClick={(e) => {
              // The background turns from where the button is.
              const button = e.currentTarget.getBoundingClientRect();
              const page = light.current!.getBoundingClientRect();
              light.current!.style.setProperty("--x", `${button.left + button.width / 2 - page.left}px`);
              light.current!.style.setProperty("--y", `${button.top + button.height / 2 - page.top}px`);
              show(at, !fixed);
            }}
          >
            {fixed ? "Break it again" : "Fix it"}
          </button>
          <p data-habit={fixed || undefined}>{fixed ? problem.habit : problem.counts}</p>
        </div>
        <div className="lab-links">
          <Out href={METAPLAY + problem.test}>See the test</Out>
          <Out href={METAPLAY + problem.notes}>Read my notes</Out>
          <ChecksWindow />
        </div>
      </div>
    </section>
  );
}
