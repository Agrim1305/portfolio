"use client";

import { useEffect } from "react";
import { CLOUD_PATH, EYES } from "@/components/cloud";
import { OPENING_EVENT } from "@/components/nav";
import { spendGesture } from "@/lib/step-scroll";

/* The opening, once a visit: Aris wakes on a pale screen, looks around, and
   the page opens out from him while he glides to his place on the chat box.

   Three parts share <html data-boot>. A script in the head sets it to ""
   before the first paint, which shows the pale sheet over the finished page,
   and takes it off again after 1.5 seconds (see boot-script.ts). This
   component claims it by setting "playing". Unclaimed in time, there is no
   opening that visit, so the page can never stay hidden behind it. */

const SKIPS = ["pointerdown", "touchstart", "wheel", "keydown"] as const;
let playing = false;

/* Each letter of the name on its own, exactly over the real one, kerning
   included. The heading itself is never touched: it only goes clear. */
function nameLetters(heading: HTMLElement) {
  const layer = document.createElement("div");
  layer.className = "opening-name";
  layer.ariaHidden = "true";
  const text = heading.firstChild!;
  const home = heading.offsetParent!.getBoundingClientRect();
  const range = document.createRange();
  [...text.textContent!].forEach((letter, i) => {
    if (!letter.trim()) return;
    range.setStart(text, i);
    range.setEnd(text, i + 1);
    const box = range.getBoundingClientRect();
    const span = document.createElement("span");
    span.textContent = letter;
    span.style.cssText = `left:${box.left - home.left}px;top:${box.top - home.top}px;line-height:${box.height}px`;
    layer.append(span);
  });
  const { font, letterSpacing } = getComputedStyle(heading);
  layer.style.font = font;
  layer.style.letterSpacing = letterSpacing;
  heading.after(layer);
  return layer;
}

async function play(again: boolean) {
  const root = document.documentElement;
  if (playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (!again && root.dataset.boot !== "") return;
  let gsap: typeof import("gsap").gsap;
  try {
    ({ gsap } = await import("gsap"));
    // The name's letters are measured, so its font has to be in.
    await document.fonts.ready;
  } catch {
    return;
  }
  const sheet = document.querySelector<HTMLElement>(".opening-sheet");
  const aris = document.querySelector<HTMLElement>(".opening-aris");
  const heading = document.querySelector<HTMLElement>("#top h1");
  const place = document.querySelector<HTMLElement>("#hero-cloud");
  if (!sheet || !aris || !heading || !place) return;
  // Too late, already skipped, or the visitor is somewhere down the page.
  if (playing || (!again && root.dataset.boot !== "") || window.scrollY > 4) {
    if (!playing) delete root.dataset.boot;
    return;
  }
  playing = true;
  root.dataset.boot = "playing";

  const cloud = aris.querySelector("svg")!;
  const eyes = aris.querySelectorAll("rect");
  const letters = nameLetters(heading);
  const words = "#top [data-enter]";
  const to = place.getBoundingClientRect();
  const width = Math.min(230, window.innerWidth * 0.46);
  const height = (width * to.height) / to.width;
  const x = window.innerWidth / 2 - width / 2;
  const y = window.innerHeight * 0.47 - height / 2;
  const reach = Math.hypot(window.innerWidth, window.innerHeight) + 60;
  const hole = { r: 0 };

  const timeline = gsap.timeline({ defaults: { ease: "power3.out" }, onComplete: finish });

  function finish() {
    if (!playing) return;
    playing = false;
    timeline.kill();
    letters.remove();
    gsap.set([sheet, aris, cloud, eyes, words, ".nav", ".next-button"], { clearProps: "all" });
    delete root.dataset.boot;
    SKIPS.forEach((type) => window.removeEventListener(type, skip, true));
    window.removeEventListener("resize", finish);
  }

  /* Any touch, key or scroll ends it, and does nothing else: the rest of a
     wheel gesture is spent, and so is the click a press ends in. */
  function skip(e: Event) {
    if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey || e.altKey)) return;
    // A finger's touchstart comes next, and cancelling that one cancels the
    // whole swipe.
    if (e instanceof PointerEvent && e.pointerType === "touch") return;
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
    if (e instanceof WheelEvent) spendGesture(e);
    if (e.type === "pointerdown" || e.type === "touchstart") {
      const swallow = (click: Event) => {
        click.preventDefault();
        click.stopImmediatePropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.addEventListener(
        "pointerup",
        () => setTimeout(() => window.removeEventListener("click", swallow, true), 60),
        { once: true, capture: true },
      );
    }
    finish();
  }
  // The click that asked for a replay is over before it can skip it.
  SKIPS.forEach((type) => window.addEventListener(type, skip, { capture: true, passive: false }));
  window.addEventListener("resize", finish);

  const open = () => {
    const box = aris.getBoundingClientRect();
    const at = `${box.left + box.width / 2}px ${box.top + box.height / 2}px`;
    sheet.style.maskImage = `radial-gradient(circle at ${at}, transparent ${hole.r}px, #000 ${hole.r + 1.5}px)`;
  };

  gsap.set(aris, { x, y, width, transformOrigin: "0 0" });
  gsap.set(cloud, { transformOrigin: "50% 100%" });
  gsap.set(eyes, { scaleY: 0.09, transformOrigin: "50% 50%" });
  timeline
    // Wakes, with a small stretch.
    .to(eyes, { scaleY: 1, duration: 0.16 }, 0.5)
    .to(cloud, { scaleY: 1.05, scaleX: 0.98, duration: 0.16 }, 0.5)
    .to(cloud, { scaleY: 1, scaleX: 1, duration: 0.14 }, 0.66)
    // Looks left, then right.
    .to(eyes, { x: -22, y: -6, duration: 0.2 }, 0.8)
    .to(cloud, { rotation: -4, duration: 0.24 }, 0.8)
    .to(eyes, { x: 22, y: -6, duration: 0.24, ease: "power2.inOut" }, 1.14)
    .to(cloud, { rotation: 4, duration: 0.28, ease: "power2.inOut" }, 1.14)
    // Smiles.
    .to(eyes, { x: 0, y: 0, scaleY: 0.32, duration: 0.18 }, 1.5)
    .to(cloud, { rotation: 0, scaleY: 0.93, scaleX: 1.05, duration: 0.16 }, 1.5)
    .to(cloud, { scaleY: 1, scaleX: 1, duration: 0.4, ease: "back.out(2)" }, 1.66)
    // The page opens around him as he glides to his place.
    .to(hole, { r: reach, duration: 1.05, ease: "power2.inOut", onUpdate: open }, 1.66)
    .to(aris, { x: to.left, scale: to.width / width, duration: 0.85, ease: "power2.inOut" }, 1.8)
    .to(aris, { y: to.top, duration: 0.85, ease: "power3.inOut" }, 1.8)
    .to(eyes, { scaleY: 1, duration: 0.2 }, 2.35)
    // The name, letter by letter, then the rest.
    .from(letters.children, { yPercent: 40, autoAlpha: 0, filter: "blur(6px)", duration: 0.65, stagger: 0.034 }, 1.92)
    .from(words, { y: 9, autoAlpha: 0, duration: 0.45, stagger: 0.05 }, 2.25)
    .from(".nav", { yPercent: -160, duration: 0.5 }, 2.3)
    .from(".next-button", { autoAlpha: 0, duration: 0.4 }, 2.5);
}

export function Opening() {
  useEffect(() => {
    play(false);
    const again = () => play(true);
    window.addEventListener(OPENING_EVENT, again);
    return () => window.removeEventListener(OPENING_EVENT, again);
  }, []);

  return (
    <div aria-hidden className="opening">
      <div className="opening-sheet" />
      <div className="opening-aris">
        <svg viewBox="0 0 395 340">
          <path d={CLOUD_PATH} />
          {EYES.map((cx) => (
            <rect key={cx} x={cx - 17} y={156.8} width={34} height={77.4} rx={17} />
          ))}
        </svg>
      </div>
    </div>
  );
}
