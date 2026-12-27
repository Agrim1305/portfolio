"use client";

import { useEffect, useRef } from "react";
import { dijkstra, hills, mix, seeded, smooth } from "@/lib/cells";

/* The first screen's background: Dijkstra's search spreading over uneven
   ground, reaching the cheap cells first. It runs once, in under five
   seconds, and then rests, so it needs no pause button. The pointer lights the
   cells it passes, a click starts a new search from there, and so does Work's
   window as it opens or shuts. It draws only while something changes, never
   during the opening, and holds one finished frame under reduced motion. */

const CELL = 24;
const GROUND = [23, 25, 29];
const RAMP = [
  [27, 29, 34],
  [33, 35, 40],
  [43, 45, 52],
  [57, 59, 67],
  [84, 87, 96],
  [255, 125, 57],
];
// How long one search takes to cross, and to settle after that.
const CROSS_MS = 4200;
const DONE_MS = 4900;
const FRAME_MS = 32;
// How long a cell stays lit after the pointer has gone.
const GLOW_MS = 900;

function run(canvas: HTMLCanvasElement, hero: HTMLElement) {
  const paint = canvas.getContext("2d");
  if (!paint) return null;
  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let columns = 0;
  let rows = 0;
  let cost = new Float64Array();
  let distance = new Float64Array();
  let across = 1;
  let searches = 0;
  let elapsed = 0;
  let last = 0;
  let frame = 0;
  let visible = false;
  let bare = 0;
  let glow = new Float64Array();
  let lit = 0;

  function search(from: [number, number], to: [number, number]) {
    distance = dijkstra(cost, columns, from[1] * columns + from[0]);
    across = distance[to[1] * columns + to[0]] || 1;
    elapsed = 0;
    searches++;
  }
  function searchAgain() {
    const random = seeded(41 + searches * 97);
    const on = (share: number, of: number) => Math.min(of - 1, Math.floor(of * share));
    if (width > 920) {
      search(
        [on(0.6 + random() * 0.36, columns), on(0.05 + random() * 0.12, rows)],
        [on(0.06 + random() * 0.4, columns), on(0.86 + random() * 0.1, rows)],
      );
    } else {
      search([on(0.85, columns), Math.min(3, rows - 1)], [on(0.15, columns), Math.max(0, rows - 3)]);
    }
  }

  function draw(ms: number) {
    paint!.fillStyle = "#0b0c0f";
    paint!.fillRect(0, 0, width, height);
    const front = (ms / CROSS_MS) * across;
    // Once the words have scrolled away it is the same all over.
    const now = performance.now();
    for (let i = 0; i < cost.length; i++) {
      const column = i % columns;
      const row = (i - column) / columns;
      // Quiet under the words, stronger where nothing is written.
      const quiet = width > 920 ? 0.2 + 0.8 * smooth(((column / columns) * 0.7 + (row / rows) * 0.5 - 0.46) / 0.46) : 0.2 + 0.6 * smooth((row / rows - 0.72) / 0.22);
      // Quieter still behind the words, in the middle, until they have gone.
      const middle = width > 920 ? 1 - 0.62 * (1 - smooth((Math.hypot((column / columns - 0.5) / 0.34, (row / rows - 0.5) / 0.36) - 0.72) / 0.5)) : 1;
      const strength = quiet * middle + (0.72 - quiet * middle) * bare;
      let colour = mix(GROUND, RAMP[0], Math.min(1, cost[i] / 8));
      let alpha = 0.55;
      if (distance[i] <= front) {
        const band = Math.floor((distance[i] / across) * 11) % 2;
        const edge = front - distance[i] < across * 0.05;
        const level = edge ? 5 : Math.min(5, 1.2 + (1 - Math.min(1, (cost[i] - 0.5) / 5)) * 2.1 + band * 0.5);
        const step = Math.floor(level);
        colour = mix(RAMP[step], RAMP[Math.min(5, step + 1)], level - step);
        alpha = 1;
      }
      const warm = glow[i] > now ? ((glow[i] - now) / GLOW_MS) ** 1.6 : 0;
      if (warm) colour = mix(colour, RAMP[5], warm * 0.72);
      paint!.globalAlpha = Math.max(strength * alpha, warm * 0.85);
      paint!.fillStyle = `rgb(${colour.join()})`;
      paint!.beginPath();
      paint!.roundRect(column * CELL, row * CELL, CELL - 3, CELL - 3, 4);
      paint!.fill();
    }
    paint!.globalAlpha = 1;
  }

  const moving = () => visible && !still.matches && !("boot" in root.dataset) && !document.hidden;
  function tick(now: number) {
    frame = 0;
    if (!moving()) return;
    if (now - last > FRAME_MS) {
      const is = Number(hero.style.getPropertyValue("--bare")) || 0;
      // The words have gone: the search starts again, out of the middle.
      if (is >= 0.7 && bare < 0.7) search([columns >> 1, rows >> 1], [0, 0]);
      const changed = elapsed < DONE_MS || is !== bare || lit > now - 60;
      elapsed = Math.min(DONE_MS, elapsed + Math.min(80, now - last));
      bare = is;
      last = now;
      if (changed) draw(elapsed);
    }
    frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (frame || !moving()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function fit() {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * density;
    canvas.height = height * density;
    paint!.scale(density, density);
    columns = Math.ceil(width / CELL);
    rows = Math.ceil(height / CELL);
    if (!columns || !rows) return;
    cost = Float64Array.from({ length: columns * rows }, (_, i) => {
      const x = i % columns;
      const y = (i - x) / columns;
      const ground = hills(x * 0.17, y * 0.17, 5) * 0.7 + hills(x * 0.42, y * 0.42, 8) * 0.3;
      return 0.5 + Math.max(0, ground - 0.34) ** 1.5 * 26;
    });
    glow = new Float64Array(cost.length);
    searchAgain();
    // Reduced motion gets the finished search; everyone else watches it run.
    draw(still.matches ? DONE_MS : 0);
  }

  const size = new ResizeObserver(fit);
  size.observe(canvas);
  const seen = new IntersectionObserver((reports) => {
    visible = reports.at(-1)!.isIntersecting;
    wake();
  }, { rootMargin: "-1px" }); // as in dock.tsx: touching the edge is not in view
  seen.observe(canvas);
  // The opening ends by taking its mark off the page.
  const opening = new MutationObserver(wake);
  opening.observe(root, { attributeFilter: ["data-boot"] });
  document.addEventListener("visibilitychange", wake);

  const onClick = (e: MouseEvent) => {
    if (still.matches || (e.target as Element).closest("a, button, input, form, h1, p, #ask-card, #hero-cloud")) return;
    const box = canvas.getBoundingClientRect();
    const column = Math.floor((e.clientX - box.left) / CELL);
    const row = Math.floor((e.clientY - box.top) / CELL);
    if (column < 0 || row < 0 || column >= columns || row >= rows) return;
    search([column, row], [column > columns / 2 ? 0 : columns - 1, row > rows / 2 ? 0 : rows - 1]);
    wake();
  };
  hero.addEventListener("click", onClick);
  // The pointer leaves a short warm trail over the cells.
  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || still.matches || !columns) return;
    const box = canvas.getBoundingClientRect();
    const x = (e.clientX - box.left) / CELL;
    const y = (e.clientY - box.top) / CELL;
    lit = performance.now() + GLOW_MS;
    for (let row = Math.max(0, Math.floor(y - 2)); row <= Math.min(rows - 1, y + 2); row++) {
      for (let column = Math.max(0, Math.floor(x - 2)); column <= Math.min(columns - 1, x + 2); column++) {
        const near = 1 - Math.hypot(column + 0.5 - x, row + 0.5 - y) / 2.3;
        const i = row * columns + column;
        if (near > 0) glow[i] = Math.max(glow[i], lit - GLOW_MS * (1 - near));
      }
    }
  };
  hero.addEventListener("pointermove", onMove, { passive: true });

  return {
    stop() {
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      opening.disconnect();
      document.removeEventListener("visibilitychange", wake);
      hero.removeEventListener("click", onClick);
      hero.removeEventListener("pointermove", onMove);
    },
  };
}

export function HeroCells() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const hero = el?.closest<HTMLElement>("section");
    if (!el || !hero) return;
    const cells = run(el, hero);
    return () => cells?.stop();
  }, []);

  return <canvas ref={canvas} aria-hidden className="hero-cells" />;
}
