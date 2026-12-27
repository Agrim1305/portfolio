"use client";

import { useEffect, useRef } from "react";

/* What the cloud's face shows. Thinking and answering follow the chat
   stream; the rest are set by the dock (see dock.tsx). */
export type Mood = "idle" | "thinking" | "answering" | "happy" | "surprised" | "sleepy" | "wink";

/* Something on the page worked, or did not: Aris smiles, or shakes his head
   (see dock.tsx). */
export const REACT_EVENT = "aris:react";
export const arisReacts = (how: "yes" | "no") => window.dispatchEvent(new CustomEvent(REACT_EVENT, { detail: how }));

// The eyes, in the cloud's own 395 x 340 box: each is 34 wide and 77 tall,
// centred 57.5% of the way down, at 36% and 62% across.
export const EYES = [142.2, 244.9];
const EYE_Y = 195.5;

// The body's outline, in the same box. The opening draws it too.
export const CLOUD_PATH =
  "M115 6C109 8 106 10 102 12C98 15 94 18 90 21C86 24 82 27 79 30C76 34 74 35 71 40C68 46 61 58 58 65C55 71 55 74 54 80C53 85 54 93 53 97C52 101 55 98 50 103C46 108 32 121 26 127C21 133 20 136 17 140C14 143 13 145 11 150C9 154 6 161 4 167C2 174 1 182 0 189C-1 196 -0 204 0 209C0 214 0 215 2 222C4 228 7 240 11 248C15 256 22 265 27 272C33 278 38 282 43 286C49 290 55 294 59 296C63 299 64 299 70 301C75 303 86 306 94 308C103 309 112 306 118 308C125 310 130 316 135 320C140 324 145 327 152 330C158 332 167 336 174 338C181 339 186 340 194 341C202 341 213 341 222 340C232 338 243 335 252 332C261 328 268 324 275 318C282 313 290 304 294 301C298 298 296 300 300 299C303 299 310 299 316 298C322 297 328 295 334 292C340 290 346 287 351 283C356 280 361 275 365 272C369 268 371 265 374 262C377 258 380 255 382 249C386 243 390 233 392 226C394 219 395 214 396 207C396 199 396 189 394 182C393 174 392 169 390 163C387 157 383 149 379 143C375 137 371 132 366 127C362 122 354 116 351 113C348 110 350 111 350 108C350 105 351 99 350 94C349 89 347 82 344 76C342 70 339 64 336 59C332 54 331 52 326 47C321 43 310 35 305 31C299 27 297 27 292 25C287 24 284 22 277 21C271 20 261 19 252 20C244 21 231 26 225 27C219 28 223 27 217 24C211 21 198 12 190 8C182 4 178 3 169 1C161 -0 150 -1 141 0C132 1 121 4 115 6Z";

/* The cloud avatar: a vector body with an SVG layer of eyes drawn in the
   cloud's own coordinates, so it looks the same at any size. Each eye is a
   pill, a round eye and a closed arc; a mood shows one or another by scale
   and opacity (see globals.css), so the face blends from one shape to the
   next. `live` adds the blink, the cursor follow, and a quick squash and
   stretch of the body when the mood changes; the chat header uses it still.
   Decorative, so it is hidden from assistive tech; whatever holds it carries
   the name. */
export function Cloud({
  live = false,
  mood = "idle",
  className = "",
}: {
  live?: boolean;
  mood?: Mood;
  className?: string;
}) {
  const eyes = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLSpanElement>(null);
  const shown = useRef(mood);

  // The eyes follow the pointer together, and look at what is touched or
  // typed, eased by a CSS transition and clamped to a couple of percent of the
  // cloud. Never under reduced motion.
  useEffect(() => {
    const el = eyes.current;
    if (!live || !el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
    const look = (toX: number, toY: number) => {
      x = toX;
      y = toY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const r = el.getBoundingClientRect();
        el.style.setProperty("--eye-x", `${clamp((x - (r.left + r.width / 2)) / 60, 2.2)}%`);
        el.style.setProperty("--eye-y", `${clamp((y - (r.top + r.height * 0.575)) / 60, 2)}%`);
      });
    };
    const onPointer = (e: PointerEvent) => look(e.clientX, e.clientY);
    const onInput = (e: Event) => {
      const r = (e.target as Element).getBoundingClientRect();
      look(r.left + r.width / 2, r.top + r.height / 2);
    };
    const passive = { passive: true, capture: true };
    if (window.matchMedia("(pointer: fine)").matches) window.addEventListener("pointermove", onPointer, passive);
    window.addEventListener("pointerdown", onPointer, passive);
    window.addEventListener("input", onInput, passive);
    return () => {
      window.removeEventListener("pointermove", onPointer, passive);
      window.removeEventListener("pointerdown", onPointer, passive);
      window.removeEventListener("input", onInput, passive);
      cancelAnimationFrame(frame);
    };
  }, [live]);

  // A change of mood lands with a small squash and stretch from the base.
  useEffect(() => {
    if (mood === shown.current) return;
    shown.current = mood;
    if (!live || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    body.current?.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.06, 0.94)" },
        { transform: "scale(0.98, 1.03)" },
        { transform: "scale(1)" },
      ],
      { duration: 380, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }, [mood, live]);

  return (
    <span aria-hidden data-mood={mood} className={`cloud relative block aspect-[395/340] ${className}`}>
      <span ref={body} className="absolute inset-0 origin-bottom">
        <svg viewBox="0 0 395 340" className="cloud-body absolute inset-0 size-full overflow-visible">
          <path d={CLOUD_PATH} />
        </svg>
        <span ref={eyes} className={`absolute inset-0 ${live ? "cloud-eyes" : ""}`}>
          <svg viewBox="0 0 395 340" className="size-full overflow-visible">
            {EYES.map((cx, i) => (
              <g key={cx} className={`cloud-eye ${i ? "cloud-eye-right" : ""} ${live ? "cloud-blink" : ""}`}>
                <rect className="eye-pill" x={cx - 17} y={EYE_Y - 38.7} width={34} height={77.4} rx={17} />
                <circle className="eye-round" cx={cx} cy={EYE_Y} r={26} />
                <path className="eye-arc" d={`M${cx - 27} ${EYE_Y + 12} Q${cx} ${EYE_Y - 28} ${cx + 27} ${EYE_Y + 12}`} />
              </g>
            ))}
          </svg>
        </span>
      </span>
    </span>
  );
}
