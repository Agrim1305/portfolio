"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { Sparkle, X } from "lucide-react";
import { Cloud, REACT_EVENT, type Mood } from "@/components/cloud";
import { useSectionQuestion, type Question } from "@/lib/section-questions";
import { useView } from "@/lib/step-scroll";
import { ON_SECTION } from "@/lib/written-answers";

// The cloud has flown from the hero to its dock, and the Ask card folded
// into it, once the page has scrolled this far; under reduced motion the
// two swap here instead.
export const DOCK_PX = 220;
// The pill beside the docked cloud fades in from this share of the way.
const PILL_FROM = 0.85;

const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);

// Where the cloud travels from the hero to the corner, and where it and the
// card swap by fading instead.
const TRAVEL_QUERY = "(min-width: 48rem) and (prefers-reduced-motion: no-preference)";
const STILL_QUERY = "(min-width: 48rem) and (prefers-reduced-motion: reduce)";

// How long a one-beat face lasts, and how long without input before the
// cloud gets sleepy.
const BEAT_MS = 1400;
const SLEEP_MS = 35_000;
// How long a section's tip stays in the pill.
const TIP_MS = 2600;

// The hello bubble puts itself away after this long, unless the pointer or
// focus is on it.
const HELLO_MS = 8000;

// While docked, the eyes glance toward the middle of the page at each new
// section and every 20 to 30 seconds, for about a second.
const GLANCE_EVERY_MS = 20_000;
const GLANCE_SPREAD_MS = 10_000;
const GLANCE_MS = 1000;

/* True the first time it is called with `key` this visit. Without
   sessionStorage (blocked storage) every call is a first. */
function once(key: string) {
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "1");
  } catch {}
  return true;
}

/* Whether the chat has been opened this visit. Read on every render, and on
   the server as opened, so the phone's dot only ever appears on the client. */
function chattedThisVisit() {
  try {
    return Boolean(sessionStorage.getItem("chatted"));
  } catch {
    return true;
  }
}
const subscribeToNothing = () => () => {};

function subscribeTravel(onChange: () => void) {
  const mq = window.matchMedia(TRAVEL_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/* The cloud in the bottom-right corner is the chat's button. From md up with
   motion allowed, the page's cloud starts in the hero: this cloud takes the
   hero cloud's place (the hero's copy hides) and, over the first 220px of
   scroll, shrinks and glides down a gentle curve into the corner, eased in
   and out by the scroll position, and back up again on the way up. It moves
   with transforms only, from the page's scroll position, so it keeps pace
   with the page, and the
   hero's Ask card folds into it over the same stretch, smaller and fainter,
   until only the cloud is left. A click opens the chat, wherever the cloud is,
   and another closes it. Under reduced motion nothing travels: from md up the card
   fades out and the cloud fades in at 220px. On phones and on pages without
   a hero, the cloud fades in once the hero is out of view, or from the
   start. From md up a pill beside the cloud names it, and fades in as the
   cloud lands; it also says each section's tip as the cloud turns to it. On
   phones a dot marks the cloud until the chat has been opened. The first time the cloud docks in a visit it says hello in a bubble. */
export function Dock({
  heroId,
  open,
  mood,
  answering,
  onClick,
  onAnswer,
  buttonRef,
}: {
  heroId?: string;
  open: boolean;
  mood: Mood;
  /** A question of his is being answered on the page (see Spotlight). */
  answering: boolean;
  onClick: () => void;
  onAnswer: (question: Question) => void;
  buttonRef: RefObject<HTMLButtonElement | null>;
}) {
  const travels =
    useSyncExternalStore(subscribeTravel, () => window.matchMedia(TRAVEL_QUERY).matches, () => false) && Boolean(heroId);
  const [heroOut, setHeroGone] = useState(!heroId);
  // The first screen can still lie under the section that covers it.
  const { id: on } = useView();
  const heroGone = heroOut || (on !== null && on !== "top");
  const [swapped, setSwapped] = useState(false);
  // Travelling, whether the cloud has reached the corner.
  const [landed, setLanded] = useState(false);
  const docked = travels ? landed : heroGone || swapped;
  const [hello, setHello] = useState(false);
  // Only while the cloud is in the corner: scrolled back up, it is the hero's.
  const greeting = hello && docked;
  const chatted = useSyncExternalStore(subscribeToNothing, chattedThisVisit, () => true);
  const pillRef = useRef<HTMLSpanElement>(null);
  // What travels: the cloud, and once it has docked, the button around it.
  const travelRef = useRef<HTMLDivElement>(null);
  const cornerRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  // Focus on the question would be lost to the page when the question goes.
  const keepFocus = useCallback(() => {
    if (bubbleRef.current?.contains(document.activeElement)) buttonRef.current?.focus({ preventScroll: true });
  }, [buttonRef]);
  // React calls the cleanup just before it takes the bubble off the page,
  // whatever the reason.
  const bubbleMount = useCallback(
    (el: HTMLDivElement) => {
      bubbleRef.current = el;
      return () => {
        keepFocus();
        bubbleRef.current = null;
      };
    },
    [keepFocus],
  );
  const [peek, setPeek] = useState(false);
  // Escape put the tooltip away; focus alone won't bring it back until the
  // pointer or focus leaves the corner.
  const quiet = useRef(false);
  // Section questions start once the hero is gone, and wait while the chat
  // is open or the hello bubble is up.
  const { question, fits, see, done } = useSectionQuestion(
    heroGone && !open && !hello && !answering,
    bubbleRef,
    cornerRef,
  );

  // The face. The chat's own moods come first; then a one-beat face: happy
  // as the chat opens or something on the page works, surprised as a new
  // section's question appears or something breaks, a wink at the first hover of a visit; then sleepy after 35 seconds without
  // input, until the pointer moves; otherwise idle.
  const [beat, setBeat] = useState<Mood | null>(null);
  const [sleepy, setSleepy] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setBeat("happy");
      setHello(false);
    }
  }
  const [lastAsked, setLastAsked] = useState<string | null>(null);
  if (question && question.id !== lastAsked) {
    setLastAsked(question.id);
    setBeat("surprised");
  }
  useEffect(() => {
    if (!beat) return;
    const t = setTimeout(() => setBeat(null), BEAT_MS);
    return () => clearTimeout(t);
  }, [beat]);
  useEffect(() => {
    let timer = 0;
    const rest = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => setSleepy(true), SLEEP_MS);
    };
    const wake = () => {
      setSleepy(false);
      rest();
    };
    const inputs = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll", "input"];
    rest();
    for (const type of inputs) window.addEventListener(type, wake, { passive: true });
    return () => {
      clearTimeout(timer);
      for (const type of inputs) window.removeEventListener(type, wake);
    };
  }, []);
  const face: Mood = mood !== "idle" ? mood : (beat ?? (sleepy ? "sleepy" : "idle"));

  // Something on the page worked, or broke: a smile, or a shake of the head.
  useEffect(() => {
    const react = (e: Event) => {
      const worked = (e as CustomEvent).detail === "yes";
      setBeat(worked ? "happy" : "surprised");
      if (worked || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      buttonRef.current
        ?.querySelector(".cloud")
        ?.animate({ transform: ["none", "translateX(-7%)", "translateX(6%)", "translateX(-4%)", "none"] }, { duration: 460, easing: "ease-in-out" });
    };
    window.addEventListener(REACT_EVENT, react);
    return () => window.removeEventListener(REACT_EVENT, react);
  }, [buttonRef]);

  // Each section's tip, the first time the visitor comes to it.
  const { id: section } = useView();
  const [tip, setTip] = useState<string>();
  const told = useRef(new Set<string>());
  useEffect(() => {
    if (!section || told.current.has(section)) return;
    const say = setTimeout(() => {
      told.current.add(section);
      setTip(ON_SECTION[section]?.tip);
    });
    const stop = setTimeout(() => setTip(undefined), TIP_MS);
    return () => {
      clearTimeout(say);
      clearTimeout(stop);
      setTip(undefined);
    };
  }, [section]);

  useEffect(() => {
    if (!open) return;
    try {
      sessionStorage.setItem("chatted", "1");
    } catch {}
  }, [open]);

  // Hello, once a visit, the first time the cloud docks, unless the chat has
  // already been opened.
  useEffect(() => {
    if (!docked || open || chatted) return;
    // On a phone it would lie over what Work says, so it waits for the next section.
    if (section === "work" && window.innerWidth <= 920) return;
    const t = setTimeout(() => once("hello") && setHello(true));
    return () => clearTimeout(t);
  }, [docked, open, chatted, section]);
  useEffect(() => {
    if (!hello || peek) return;
    const t = setTimeout(() => setHello(false), HELLO_MS);
    return () => clearTimeout(t);
  }, [hello, peek]);

  // At each new section, and now and then while docked and idle, the eyes
  // glance toward the middle of the page and back. Never under reduced motion.
  useEffect(() => {
    const eyes = buttonRef.current?.querySelector<HTMLElement>(".cloud-eyes");
    if (!docked || open || !eyes || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    let back: (() => void) | null = null;
    const wait = () => {
      timer = window.setTimeout(glance, GLANCE_EVERY_MS + Math.random() * GLANCE_SPREAD_MS);
    };
    const glance = () => {
      if (eyes.closest<HTMLElement>(".cloud")?.dataset.mood !== "idle") return wait();
      const r = eyes.getBoundingClientRect();
      const dx = window.innerWidth / 2 - (r.left + r.width / 2);
      const dy = window.innerHeight / 2 - (r.top + r.height * 0.575);
      const d = Math.hypot(dx, dy) || 1;
      // The same reach as following the cursor (see cloud.tsx).
      const to = { x: `${((dx / d) * 2.2).toFixed(2)}%`, y: `${((dy / d) * 2).toFixed(2)}%` };
      const from = { x: eyes.style.getPropertyValue("--eye-x"), y: eyes.style.getPropertyValue("--eye-y") };
      eyes.style.setProperty("--eye-x", to.x);
      eyes.style.setProperty("--eye-y", to.y);
      // Back to where they were, unless the cursor has moved them since.
      back = () => {
        back = null;
        if (eyes.style.getPropertyValue("--eye-x") !== to.x) return;
        eyes.style.setProperty("--eye-x", from.x);
        eyes.style.setProperty("--eye-y", from.y);
      };
      timer = window.setTimeout(() => {
        back?.();
        wait();
      }, GLANCE_MS);
    };
    glance();
    return () => {
      clearTimeout(timer);
      back?.();
    };
  }, [docked, open, section, buttonRef]);

  useEffect(() => {
    const hero = heroId && document.getElementById(heroId);
    if (!hero) return;
    // A pixel in from the edges: with the next section at rest the hero ends
    // exactly at the screen's top, which would still count as in view. A busy
    // page gets several reports at once, oldest first: only the last is true.
    const io = new IntersectionObserver((seen) => setHeroGone(!seen.at(-1)!.isIntersecting), { rootMargin: "-1px" });
    io.observe(hero);
    return () => io.disconnect();
  }, [heroId]);

  useEffect(() => {
    const hero = heroId ? document.getElementById(heroId) : null;
    const card = hero?.querySelector<HTMLElement>("#ask-card");
    if (!hero || !card) return;
    const still = window.matchMedia(STILL_QUERY);
    let was = false;
    const check = () => {
      const now = still.matches && window.scrollY >= DOCK_PX;
      if (now === was) return;
      was = now;
      setSwapped(now);
      card.style.opacity = now ? "0" : "";
      card.style.visibility = now ? "hidden" : "";
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    still.addEventListener("change", check);
    return () => {
      window.removeEventListener("scroll", check);
      still.removeEventListener("change", check);
      card.style.opacity = "";
      card.style.visibility = "";
    };
  }, [heroId]);

  // Only ever one cloud: the hero's own copy steps aside for this one.
  useLayoutEffect(() => {
    const copy = document.getElementById("hero-cloud");
    if (!copy) return;
    copy.style.visibility = travels || docked ? "hidden" : "";
    return () => {
      copy.style.visibility = "";
    };
  }, [travels, docked]);

  // Before paint, so the corner never shows the button untransformed and the
  // swap with the hero's copy is invisible.
  useLayoutEffect(() => {
    const cloud = travelRef.current;
    const corner = cornerRef.current;
    const hero = heroId ? document.getElementById(heroId) : null;
    const slot = hero?.querySelector<HTMLElement>("#hero-cloud");
    const card = hero?.querySelector<HTMLElement>("#ask-card");
    const pill = pillRef.current;
    if (!travels || !cloud || !corner || !hero || !slot || !card || !pill) return;

    // The cloud's centre and width at rest in the corner, from the corner's
    // layout box, which the cloud's transform never moves.
    let dock = { x: 0, y: 0, width: 1 };
    const measure = () => {
      const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = corner;
      dock = { x: offsetLeft + offsetWidth / 2, y: offsetTop + offsetHeight / 2, width: offsetWidth };
      // The card folds towards the hero cloud's centre.
      card.style.transformOrigin = `${slot.offsetLeft + slot.offsetWidth / 2 - card.offsetLeft}px ${
        slot.offsetTop + slot.offsetHeight / 2 - card.offsetTop
      }px`;
    };
    const place = (scrollY: number) => {
      const s = slot.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, scrollY / DOCK_PX));
      const t = easeInOut(p);
      const from = { x: s.left + s.width / 2, y: s.top + s.height / 2 };
      // The curve's pull: mostly down first, then across into the corner.
      const via = { x: from.x + (dock.x - from.x) * 0.2, y: from.y + (dock.y - from.y) * 0.8 };
      const along = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * (1 - t) * t * b + t ** 2 * c;
      // Scaled in even steps from the hero's size down to the dock's.
      const scale = (s.width / dock.width) ** (1 - t);
      const x = along(from.x, via.x, dock.x);
      const y = along(from.y, via.y, dock.y);
      cloud.style.transform = `translate(${x - dock.x}px, ${y - dock.y}px) scale(${scale})`;
      cloud.style.setProperty("--scale", String(scale));
      // The pill fades in over the last stretch, as the cloud lands.
      const shown = Math.min(1, Math.max(0, (p - PILL_FROM) / (1 - PILL_FROM)));
      pill.style.opacity = String(shown);
      pill.style.visibility = shown ? "" : "hidden";
      setLanded(p === 1);

      // The card follows the cloud over the same stretch, shrinking and
      // fading.
      card.style.transform = t ? `translate(${x - from.x}px, ${y - from.y}px) scale(${1 - 0.85 * t})` : "";
      card.style.opacity = t ? String(1 - t) : "";
      card.style.visibility = t === 1 ? "hidden" : "";
      card.style.pointerEvents = t > 0.5 ? "none" : "";
    };
    const onScroll = () => place(window.scrollY);
    const onResize = () => {
      measure();
      onScroll();
    };

    onResize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      cloud.style.transform = "";
      cloud.style.removeProperty("--scale");
      pill.style.opacity = "";
      pill.style.visibility = "";
      for (const prop of ["transform", "transform-origin", "opacity", "visibility", "pointer-events"]) {
        card.style.removeProperty(prop);
      }
    };
  }, [travels, heroId]);

  const tooltip = Boolean(question && !fits);
  const bubbleShown = Boolean(question && (fits || peek));
  // The dot: a question waiting that had no room to show, or on phones, a
  // chat not yet opened this visit.
  const questionDot = tooltip && !question?.seen;
  const phoneDot = !chatted && !open;

  // Opening the chat from a bubble: the bubble is about to go, so focus moves
  // to the cloud first, and the chat hands it back there when it closes.
  const fromBubble = (then: () => void) => {
    buttonRef.current?.focus();
    then();
  };

  return (
    <div
      ref={cornerRef}
      // The corner holds the cloud and its question. Only they take the
      // pointer, so while the cloud is up in the hero the empty corner
      // doesn't. Travelling, the cloud swaps in for the hero's copy at once;
      // otherwise the corner rises in, and visibility only waits out the fade
      // when hiding, so focus can return to the cloud the moment the chat
      // closes.
      className={`dock-corner pointer-events-none fixed bottom-[22px] right-4 z-30 md:right-6 ${
        travels
          ? ""
          : `duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              heroGone || swapped
                ? "visible opacity-100 transition-[opacity,translate]"
                : "invisible translate-y-3 opacity-0 transition-[opacity,translate,visibility] motion-reduce:translate-y-0"
            }`
      }`}
      // Hovering or focusing the cloud shows a question that had no room of
      // its own as a tooltip above it, and it stays while the pointer or focus
      // moves onto it. Escape puts it away.
      onPointerEnter={() => {
        quiet.current = false;
        setPeek(true);
        see();
        if (heroGone && once("winked")) setBeat("wink");
      }}
      onPointerLeave={() => {
        keepFocus();
        setPeek(false);
      }}
      onFocus={() => {
        if (quiet.current) return;
        setPeek(true);
        see();
      }}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget)) return;
        quiet.current = false;
        setPeek(false);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !(bubbleShown || greeting)) return;
        e.stopPropagation();
        quiet.current = true;
        if (greeting) setHello(false);
        else if (tooltip) setPeek(false);
        else done(false);
        buttonRef.current?.focus();
      }}
    >
      <div ref={travelRef} className="dock-rider pointer-events-auto relative w-[60px] md:w-[72px]" style={{ translate: "0 var(--ride, 0)" }}>
        <button
          ref={buttonRef}
          type="button"
          onClick={onClick}
          data-docked={docked || undefined}
          aria-label="Ask Aris, Agrim's AI assistant"
          aria-keyshortcuts="Meta+K Control+K"
          aria-expanded={open}
          aria-controls="ask-agrim"
          aria-describedby={tooltip ? "dock-question-text" : undefined}
          className="dock relative block w-full rounded-full"
        >
          {/* Outside the button's box, so the cloud's travel, which measures
              the corner, is unchanged; the cloud sits over its right end. A
              solid fill, so the label stays legible over a bright photo. */}
          <span
            id="dock-pill"
            ref={pillRef}
            className="absolute right-[calc(100%-12px)] top-[56%] hidden h-10 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-surface-raised pl-3.5 pr-5 text-sm font-semibold text-ink shadow-[0_2px_6px_rgb(0_0_0/0.3)] md:flex"
          >
            <Sparkle aria-hidden className="size-4 fill-accent text-accent" />
            {open ? "Ask Aris" : (tip ?? (peek ? "Ask me anything" : "Ask Aris"))}
          </span>
          <span className="relative block">
            <Cloud live mood={face} />
          </span>
          {(questionDot || phoneDot) && (
            <span
              aria-hidden
              className={`absolute right-[10%] top-[8%] size-2 rounded-full bg-accent ring-2 ring-paper ${questionDot ? "" : "md:hidden"}`}
            />
          )}
        </button>
      </div>
      {/* After the cloud, so Tab goes from the cloud to its bubble. */}
      {greeting && (
        <div id="dock-hello" className="pointer-events-auto absolute bottom-full right-0 w-[228px] pb-2.5">
          <div className="dock-hello relative rounded-2xl rounded-br-md bg-ink text-paper shadow-[0_2px_6px_rgb(0_0_0/0.3)]">
            <button
              type="button"
              onClick={() =>
                fromBubble(() => {
                  setHello(false);
                  onClick();
                })
              }
              className="block w-full rounded-2xl rounded-br-md py-3 pl-3.5 pr-9 text-left text-[13px] font-medium leading-snug"
            >
              Hi, I&apos;m Aris. Ask me anything about Agrim&apos;s work.
            </button>
            <button
              type="button"
              onClick={() => fromBubble(() => setHello(false))}
              aria-label="Dismiss"
              className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full text-paper/60 transition-colors hover:text-paper"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
      {question && (
        <div
          ref={bubbleMount}
          id="dock-question"
          // Safari never focuses a clicked button, so a press here would take
          // focus off the cloud and hide the bubble before the click lands.
          onMouseDown={(e) => e.preventDefault()}
          // Padding, not a margin, under the bubble, so the pointer can cross
          // from the cloud to the bubble without leaving the corner.
          className={`absolute bottom-full right-0 w-[200px] pb-2.5 transition-[opacity,translate,visibility] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
            bubbleShown ? "pointer-events-auto visible opacity-100" : "invisible translate-y-1.5 opacity-0"
          }`}
        >
          <div className="relative rounded-2xl rounded-br-md bg-ink text-paper shadow-[0_2px_6px_rgb(0_0_0/0.3)]">
            <button
              id="dock-question-text"
              type="button"
              onClick={() =>
                fromBubble(() => {
                  done(true);
                  onAnswer(question);
                })
              }
              className="block w-full rounded-2xl rounded-br-md py-3 pl-3.5 pr-9 text-left text-[13px] font-medium leading-snug"
            >
              {question.written.q}
            </button>
            <button
              type="button"
              onClick={() => fromBubble(() => done(false))}
              aria-label="Dismiss this question"
              className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full text-paper/60 transition-colors hover:text-paper"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
