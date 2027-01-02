"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { shortTitle, THEMES } from "@/components/story";
import { paneFor } from "@/lib/panes";
import { caseStudyPath } from "@/lib/projects";
import { startRing } from "@/lib/ring";
import { leadProjects, moreProjects, sections, VIEMO_PATH } from "@/lib/sections";
import { wallBack } from "@/lib/wall-back";
import { nudge, setTurns, sideways, turn, turned, useView } from "@/lib/step-scroll";

const { background, ink } = sections.find((s) => s.id === "work")!;

type Card = { id: string; href: string; room?: string; expand?: string; title: string; field: string; name: string; what: string; how: string; number: string; says: string; scene?: string };

/* What each one is about, which part of the field it is evidence for, and one
   line for an engineer. In this order: backend and AI first, because that is
   the work I am looking for. */
const FIELDS: Record<string, { title: string; field: string; how: string }> = {
  experience: {
    title: "The AI bug that only showed up after four minutes",
    field: "AI engineering, real time",
    how: "I built most of the speech-to-text, the AI summaries, the name hiding and the test tool.",
  },
  metaplay: {
    title: "I attacked my own sign-in 1,200 times",
    field: "Backend and security",
    how: "Node, Express and PostgreSQL, with passkey sign-in. Load tested, attack tested, and live.",
  },
  "decision-guard": {
    title: "Stopping AI agents from undoing a team’s decisions",
    field: "AI tooling and search",
    how: "BM25 search, then rules in a fixed order. 8 of 10 alerts were right, and it caught 8 of 15 conflicts.",
  },
  "concurrent-video-player": {
    title: "Turning one busy thread into a team of workers",
    field: "Concurrency",
    how: "One decoder thread feeds a pool of workers in Java. Measured in my university course’s own test, on 8 cores.",
  },
  pathfinder: {
    title: "The best walk across Adelaide, in 0.13 milliseconds",
    field: "Algorithms",
    how: "A* against Dijkstra in Python, on 7,539 real junctions. The distances on 300 random walks match NetworkX.",
  },
  "portfolio-ai-assistant": {
    title: "An AI assistant that admits what it doesn’t know",
    field: "AI engineering",
    how: "Claude tool calling behind my own server, told to answer from one file. One wrong detail in 30 is still open.",
  },
  "adelaide-rising-stars": {
    title: "From no website to 30 enquiries",
    field: "Client work, end to end",
    how: "Scoped, quoted, built in Nuxt in about three weeks, and live in September 2026. Then measured in Search Console.",
  },
  "pacific-village-explorer": {
    title: "One weekend to show a village its future coast",
    field: "Team hackathon",
    how: "I built the AI engine. The demo was stronger without it, so we left it out.",
  },
};
const LEADS = leadProjects.map((p) => p.slug);
const card = (slug: string): Card => {
  const p = [...leadProjects, ...moreProjects].find((one) => one.slug === slug)!;
  const lead = LEADS.includes(slug);
  return {
    ...FIELDS[slug],
    id: lead ? `p-${slug}` : slug,
    href: caseStudyPath(slug),
    room: lead ? `p-${slug}` : undefined,
    expand: lead ? undefined : slug,
    name: shortTitle(p),
    what: p.screen.line,
    number: p.screen.number.value,
    says: p.screen.number.label,
    scene: THEMES[slug].scene,
  };
};
const CARDS: Card[] = [
  {
    ...FIELDS.experience,
    id: "experience",
    href: VIEMO_PATH,
    room: "experience",
    name: "Viemo Capital",
    what: "I was one of four interns who built an assistant that sits in on meetings and answers out loud.",
    number: "5 of 5",
    says: "action items caught, up from 2",
  },
  ...Object.keys(FIELDS).slice(1).map(card),
];
export const WINDOWS = CARDS.length;

const labelOf = (c: Card) => `${c.name} · ${c.field}`;
const link = (c: Card) => ({ href: c.href, "data-opens": c.room, "data-expand": c.expand });

/* Everything I built, through a wall of windows. The page's own scroll turns
   it, and so does a drag, a swipe sideways or the keyboard. The windows are drawn
   (lib/ring.ts); the links over them are real, and are all there is without
   JavaScript, WebGL or motion. */
export function WorkWall() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const back = useRef<HTMLCanvasElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [drawn, setDrawn] = useState(false);
  const view = useView();
  const [at, setAt] = useState(0);
  if (view.id === "work" && view.panel !== at) setAt(view.panel);

  // A room was turned to from another room: the wall follows, so it folds
  // back into the right window.
  const room = CARDS.findIndex((c) => c.id === view.id);
  if (room >= 0 && room !== at) setAt(room);
  useEffect(() => {
    if (room >= 0) turn("work", room, true);
  }, [room]);

  useEffect(() => {
    const el = canvas.current!;
    const box = stage.current!;
    const page = box.closest<HTMLElement>(".page")!;
    const root = document.documentElement;
    const tracks = [...document.querySelectorAll(".track")];
    const next = tracks[tracks.findIndex((track) => track.contains(page)) + 1];
    // Behind the next section, or a room that has finished opening, nobody can
    // see it. It keeps its place, to fold a room back into, but draws nothing.
    const covered = () => next.getBoundingClientRect().top <= 0 || document.querySelector<HTMLElement>(".room")?.style.clipPath === "";
    const loaded: { image: HTMLImageElement; i: number }[] = [];
    let ring: ReturnType<typeof startRing> = null;
    let raf = 0;
    let shown = 0;
    let swayed = 0;
    const behind = wallBack(back.current!);

    const begin = () => {
      const panes = CARDS.map(({ id }, i) =>
        paneFor(id, (src) => {
          const image = document.createElement("img");
          image.src = src;
          loaded.push({ image, i });
          return image;
        }),
      );
      ring = startRing(el, panes, { rim: [0.24, 0.25, 0.285] });
      // Nothing to draw with: a plain row to look along, in one step.
      if (!ring) return setTurns("work", 1);
      ring.resize();
      for (const { image, i } of loaded) image.addEventListener("load", () => ring?.repaint(i));
      document.fonts.ready.then(() => ring?.repaint(0));
      setDrawn(true);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // Only where the page moves by itself, and only once the wall is near.
      if (!("step" in root.dataset)) return void (ring && drawnOff());
      const top = page.getBoundingClientRect();
      const near = top.top < window.innerHeight * 1.2 && top.bottom > 0 && !(page.hasAttribute("data-waiting") && page.style.clipPath === "inset(50%)");
      if (!near && !(top.top < window.innerHeight * 2)) return;
      if (!ring) {
        begin();
        if (!ring) return cancelAnimationFrame(raf);
      }
      if (!near) return;
      const to = turned("work");
      shown += (to - shown) * (Math.abs(to - shown) > 3 ? 1 : from || !phone() ? 0.2 : 0.13);
      // The first time on a phone, a small sway says it goes sideways.
      if (phone() && !swayed && page.style.getPropertyValue("--open") === "1.000") {
        swayed = now;
      }
      const sway = phone() && swayed && !from ? Math.sin(Math.min(1, Math.max(0, now - swayed - 500) / 900) * Math.PI) * 0.16 : 0;
      const open = Number(page.style.getPropertyValue("--open") || 1);
      if (!covered()) ring!.draw(shown + sway, open, root.hasAttribute("data-room"), now / 1000);
      if (!covered()) behind(shown);
      const { top: lintel, bottom: sill } = ring!.edges();
      page.style.setProperty("--plate", `${lintel.toFixed(1)}px`);
      page.style.setProperty("--sill", `${sill.toFixed(1)}px`);
      [...list.current!.children].forEach((li, i) => {
        const { style } = li as HTMLElement;
        const d = i - shown;
        style.visibility = Math.abs(d) < 1.6 ? "" : "hidden";
        if (Math.abs(d) >= 1.6) return;
        const b = ring!.box(d);
        for (const k of ["width", "height"] as const) style[k] = `${b[k].toFixed(1)}px`;
        // Moved by a transform, which costs the page no layout.
        style.transform = `translate(${b.left.toFixed(1)}px,${b.top.toFixed(1)}px)`;
      });
    };
    const drawnOff = () => {
      ring?.stop();
      ring = null;
      // The links were laid over the windows; now they are the list itself.
      for (const li of list.current!.children) (li as HTMLElement).style.cssText = "";
      setDrawn(false);
    };

    // Dragged sideways, it turns with the hand. A click that was a drag is
    // stopped before it can open anything.
    let from: { x: number; y: number; sure?: boolean; at: number; far: number } | null = null;
    const phone = sideways;
    let far = 0;
    const down = (e: PointerEvent) => {
      // Not drawn, it is a plain list, and a press is a press.
      if (!ring || e.button || !(e.target as Element).closest(phone() ? "#work" : ".ring-stage")) return;
      from = { x: e.clientX, y: e.clientY, at: Math.round(turned("work")), far: 0 };
      far = 0;
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const by = e.clientX - from.x;
      // Up or down is the page's own, on a phone.
      if (e.pointerType !== "mouse" && !from.sure) {
        if (Math.abs(e.clientY - from.y) >= Math.abs(by)) return void (from = null);
        from.sure = true;
      }
      far += Math.abs(by);
      from.far += by;
      if (far < 6) return;
      from.x = e.clientX;
      box.toggleAttribute("data-held", true);
      nudge("work", (-by / (window.innerWidth * (window.innerWidth > 920 ? 0.5 : 0.7))));
    };
    const swallow = () => {
      const stop = (click: Event) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener("click", stop, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", stop, true), 60);
    };
    const up = (e: PointerEvent) => {
      if (!from) return;
      const { at, far: gone } = from;
      from = null;
      box.removeAttribute("data-held");
      if (far >= 6) {
        // One swipe, one window, however far or fast; the scroll settles itself.
        if (phone()) turn("work", at - (Math.abs(gone) > 36 ? Math.sign(gone) : 0));
        return swallow();
      }
      // A press on a window at the side turns to it.
      const hit = [...list.current!.children].findIndex((li) => {
        const r = li.getBoundingClientRect();
        return (li as HTMLElement).style.visibility !== "hidden" && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      });
      if (hit < 0 || hit === Math.round(shown)) return;
      // Turned to, and not opened by the same press.
      swallow();
      turn("work", hit);
    };
    const resize = new ResizeObserver(() => ring?.resize());
    resize.observe(el);
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ring?.stop();
      resize.disconnect();
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, []);

  const c = CARDS[at];
  return (
    <section id="work" aria-labelledby="work-title" className="page wall" data-drawn={drawn || undefined} style={{ background, color: ink }}>
      <canvas ref={back} className="wall-back" aria-hidden />
      <div className="wall-sign" aria-hidden>
        Work
      </div>
      <div className="page-scroll">
        <h2 id="work-title">Work</h2>
        <div ref={stage} className="ring-stage">
          <canvas ref={canvas} aria-hidden />
          <ul ref={list} className="ring-list">
            {CARDS.map((card, i) => (
              <li key={card.id} data-card={card.id} data-now={i === at || undefined}>
                {card.scene && <Image src={card.scene} alt="" aria-hidden fill sizes="80vw" loading="lazy" />}
                <a {...link(card)} data-cursor="Open" draggable={false} onFocus={() => drawn && turn("work", i)}>
                  <h3>{card.title}</h3>
                  <p>{labelOf(card)}</p>
                  <p>
                    <b>{card.number}</b> {card.says}
                  </p>
                  <p>{card.what}</p>
                  <p>{card.how}</p>
                </a>
              </li>
            ))}
          </ul>
        </div>
        {drawn && (
          <>
            {/* The words of the link above it, large. */}
            <div className="ring-say" key={at} aria-hidden>
              <b data-long={c.number.length > 5 || undefined}>{c.number}</b>
              <div>
                {/* A press hands focus to the link over the window: this copy
                    is hidden from a screen reader, and closing what it opens
                    gives focus back to whatever had it. */}
                <a
                  {...link(c)}
                  className="ring-title"
                  tabIndex={-1}
                  data-cursor="Open"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    list.current!.children[at].querySelector("a")!.focus({ preventScroll: true });
                  }}
                >
                  {c.title}
                </a>
                <small>{c.says}</small>
                <p>{c.what}</p>
              </div>
            </div>
            <p className="ring-field" key={c.id} aria-hidden>
              {labelOf(c)}
            </p>
            <div className="ring-turn">
              <a {...link(c)} data-window={c.id}>
                Step inside<span className="sr-only">: {c.name}</span>
              </a>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
