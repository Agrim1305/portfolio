"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { marked } from "@/components/story";
import { PACE } from "@/lib/pace";
import { turn, useView } from "@/lib/step-scroll";
import { awardPhoto, clubPhotos, coachingPhoto, mergerPhoto, COACHING_PHOTO_CONSENT } from "@/lib/stories";

type Picture = {
  src: string;
  alt: string;
  caption: string;
  width: number;
  height: number;
  /** Its shape on a wide screen, where the columns are as tall as the screen. */
  shape: number;
};
type Fact = { value: string; label: string; colour: string; club?: true };

const LIME = "#d8ee4c";
const ORANGE = "#ff8a4f";
const WHITE = "#eef2f6";

const inClub = (alt: string) => clubPhotos.find((p) => p.alt === alt) ?? awardPhoto;
const photo = (file: string, width: number, height: number, alt: string, caption: string, shape: number): Picture => ({
  src: `/images/court/${file}.webp`,
  width,
  height,
  alt,
  caption,
  shape,
});

const CHAPTERS: {
  name: string;
  role?: string;
  title: string;
  mark: string;
  text: string;
  points: string[];
  story?: string;
  columns: (Picture | Fact)[][];
}[] = [
  {
    name: "Leadership",
    role: "President, Adelaide University Tennis Club, Jul 2024 to Mar 2026",
    title: "I took over a sleeping club and handed it on as Club of the Year.",
    mark: "Club of the Year",
    text: "About ten people still played. Then two university clubs had to become one, and two groups who didn't know each other had to trust the process.",
    points: [
      "A committee of eight, recruited and led",
      "A constitution both sides were happy to sign",
      "Both coaches kept, after a three-month trial",
    ],
    story: "president",
    columns: [
      [
        { ...inClub("Club committee holding the Club of the Year shield and cheque"), caption: "Club of the Year, November 2025", shape: 1.5 },
        { value: "100+", label: "active members, up from about 10", colour: LIME, club: true },
        { ...inClub("Selfie with the social tennis group"), caption: "Social tennis", shape: 1.45 },
      ],
      [
        { value: "$7,000+", label: "in grants for facility upgrades", colour: WHITE },
        { ...mergerPhoto, caption: "The merger meeting", shape: 1.466 },
        { ...inClub("Agrim presenting to club members"), caption: "Presenting to members", shape: 1.78 },
      ],
    ],
  },
  {
    name: "Competing",
    title: "Competing taught me to train when no one is watching.",
    mark: "train when no one is watching",
    text: "I was a top-90 junior in India, trained at the Rafa Nadal Academy in Spain, and now play in the top grade in South Australia.",
    points: [
      "Junior ITF tournaments across India and Nepal",
      "SA Challenge winner, 2024",
      "Premier League, the top grade in Tennis SA",
    ],
    columns: [
      [
        photo("05-tony-nadal", 768, 1024, "Agrim as a junior with Toni Nadal", "With Toni Nadal, Rafa Nadal Academy", 1.24),
        { value: "Top 90", label: "in India, under-18", colour: ORANGE },
        photo("06-nationals-punjab", 1125, 2000, "Agrim holding a trophy and medal", "State team, Punjab", 1.216),
      ],
      [
        photo("11-nationals-serve", 1333, 2000, "Agrim jumping into a serve at UniSport Nationals in Canberra", "UniSport Nationals, Canberra", 0.667),
        { value: "15", label: "years on court", colour: LIME },
      ],
    ],
  },
  {
    name: "Coaching",
    role: "Tennis coach, Tea Tree Gully and Rising Stars, since Mar 2024",
    title: "I explain one idea a few different ways until it clicks.",
    mark: "a few different ways",
    text: "I coach children and adults, from first lesson to competition, and run groups of up to thirty.",
    points: ["Assistant Head Coach", "Tea Tree Gully and Adelaide Rising Stars", "Coaching since March 2024"],
    story: "coaching",
    columns: [
      [
        ...(COACHING_PHOTO_CONSENT ? [{ ...coachingPhoto, shape: 1.5 }] : []),
        { value: "50+", label: "clients, from juniors to adults", colour: WHITE },
        photo("02-utl-playing", 1080, 720, "Agrim hitting a forehand", "University Tennis League", 1.5),
      ],
      [
        { value: "10+", label: "sessions a week", colour: LIME },
        photo("01-utl-team", 1600, 1200, "Adelaide University tennis team at the net", "With my university team", 1.333),
        { value: "4", label: "courts running at once", colour: ORANGE },
      ],
    ],
  },
];

/* The club's mark: a sunflower of dots, the first ten seeds in orange. */
function ClubMark() {
  return (
    <svg viewBox="0 0 300 300" aria-hidden>
      {Array.from({ length: 102 }, (_, i) => {
        const r = 13.9 * Math.sqrt(i + 0.5);
        const a = i * 2.39996;
        return (
          <circle
            key={i}
            cx={(150 + r * Math.cos(a)).toFixed(1)}
            cy={(150 + r * Math.sin(a)).toFixed(1)}
            r="8.4"
            fill={i < 10 ? "#b43c00" : "currentColor"}
          />
        );
      })}
    </svg>
  );
}

const stepping = () => "step" in document.documentElement.dataset;

/* The title holds for a moment, then the court turns to its first chapter by
   itself: once each time the section comes up, only if the visitor does
   nothing, and never under reduced motion. Time counts only while the title is really on screen. */
function useFirstChapter(here: boolean, panel: number) {
  const tried = useRef(false);
  useEffect(() => {
    if (!here) {
      tried.current = false;
      return;
    }
    if (tried.current) return;
    tried.current = true;
    if (panel !== 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let last = 0;
    let shown = 0;
    const tick = (now: number) => {
      const seen =
        document.getElementById("court")!.hasAttribute("data-rest") &&
        !("cover" in document.documentElement.dataset) &&
        !document.querySelector("dialog[open]");
      // A hidden tab's first frame back can be minutes long.
      if (seen && last) shown += Math.min(now - last, 100);
      last = now;
      if (shown >= PACE.court.title) turn(1);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // A scroll turns the page by itself, which ends this too; the tail of the
    // one that arrived here must not.
    const stop = () => cancelAnimationFrame(frame);
    const events = ["pointerdown", "touchstart", "keydown"];
    events.forEach((e) => window.addEventListener(e, stop, { capture: true, passive: true }));
    return () => {
      stop();
      events.forEach((e) => window.removeEventListener(e, stop, { capture: true }));
    };
  }, [here, panel]);
}

function show(i: number, button: HTMLElement) {
  if (stepping()) turn(i);
  else button.closest("section")!.querySelectorAll(".chapter")[i - 1].scrollIntoView();
}

export function Court() {
  const { id, panel } = useView();
  const here = id === "court";
  // Kept while the next section is on its way, so nothing jumps back.
  const [at, setAt] = useState(0);
  if (here && panel !== at) setAt(panel);
  useFirstChapter(here, panel);
  // A row's hidden panels load no lazy photo until they are on screen.
  const loading = here || id === "mentorship" ? "eager" : "lazy";
  return (
    <section id="court" aria-labelledby="court-title" className="page" data-chapter={at || undefined}>
      <div className="court-scene" data-visual>
        <Image src="/images/court/arena.webp" alt="" fill sizes="(min-aspect-ratio: 8/5) 100vw, 160vh" loading={loading} />
      </div>
      <div data-panels data-in-place className="court-panels">
        <div className="court-title">
          <h2 id="court-title">Built on court</h2>
          <p>Fifteen years of tennis taught me how to lead, compete and explain.</p>
        </div>
        {CHAPTERS.map((c) => (
          <div key={c.name} role="group" aria-label={c.name} className="chapter">
            <div className="chapter-words">
              {c.role && <p className="chapter-role">{c.role}</p>}
              <h3>{marked(c.title, c.mark)}</h3>
              <p>{c.text}</p>
              <ul>
                {c.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
              {c.story && (
                <a href={`#story-${c.story}`} data-expand={c.story} className="pill" aria-label={`Read the story: ${c.name}`}>
                  Read the story
                </a>
              )}
            </div>
            <div className="chapter-columns">
              {c.columns.map((tiles, i) => (
                <div key={i}>
                  {tiles.map((t) =>
                    "value" in t ? (
                      <p key={t.label} className="tile-fact" style={{ background: t.colour }}>
                        {t.club && <ClubMark />}
                        <b>{t.value}</b> {t.label}
                      </p>
                    ) : (
                      <figure key={t.src} style={{ "--shape": t.shape } as React.CSSProperties}>
                        <Image
                          src={t.src}
                          alt={t.alt}
                          width={t.width}
                          height={t.height}
                          sizes="(min-width: 921px) 24vw, 46vw"
                          loading={loading}
                        />
                        <figcaption>{t.caption}</figcaption>
                      </figure>
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div role="group" aria-label="Chapters" className="court-nav">
        {CHAPTERS.map((c, i) => (
          <button key={c.name} type="button" aria-current={at === i + 1 || undefined} onClick={(e) => show(i + 1, e.currentTarget)}>
            {c.name}
          </button>
        ))}
      </div>
    </section>
  );
}
