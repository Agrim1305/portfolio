"use client";

import { useEffect, useRef } from "react";
import { CELL, dijkstra, GROUND, mix, RAMP, seeded, smooth, terrain } from "@/lib/cells";

/* The first screen's background: Dijkstra's search spreading over uneven
   ground, reaching the cheap cells first. It runs once, in under five
   seconds, and then rests, so it needs no pause button. The pointer lights the
   cells it passes, a click starts a new search from there, and so do the squares as
   they open on Work, which lies under them, or close over it.
   Other sections have it too (`calm`): a new search as each one arrives, and
   quieter, as their words are everywhere. Only the one on screen draws. It draws only while something changes, never
   during the opening, and holds one finished frame under reduced motion. */

// How long one search takes to cross, and to settle after that.
const CROSS_MS = 4200;
const DONE_MS = 4900;
const FRAME_MS = 32;
// How long a cell stays lit after the pointer has gone.
const GLOW_MS = 900;

function run(canvas: HTMLCanvasElement, hero: HTMLElement, calm: boolean) {
  const paint = canvas.getContext("2d");
  if (!paint) return;
  const root = document.documentElement;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let columns = 0;
  let rows = 0;
  let cost = new Float64Array();
  let distance = new Float64Array();
  let across = 1;
  // Each section's wave sets off from somewhere else.
  let searches = calm ? hero.id.length : 0;
  let elapsed = 0;
  let last = 0;
  let frame = 0;
  let visible = false;
  let bare = 0;
  let glow = new Float64Array();
  let lit = 0;
  // How far they are open: 0 to 1 as far as Work's name, to 2 all the way.
  let portal = 0;
  let depth = new Float64Array();
  let deepest = 2;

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

  /* How long each square waits to open: further from the middle, later, and
     none quite in line, so the edge is ragged. The first stretch, to 1, is a
     space the shape of the word. */
  function shape() {
    const a = width * (width > 920 ? 0.33 : 0.43);
    const b = width > 920 ? Math.min(height * 0.25, width * 0.13) : width * 0.24;
    depth = Float64Array.from({ length: cost.length }, (_, i) => {
      const column = i % columns;
      const x = Math.abs((column + 0.5) * CELL - width / 2) / a;
      const y = Math.abs(((i - column) / columns + 0.5) * CELL - height / 2) / b;
      return (x ** 3 + y ** 3) ** (1 / 3) + (seeded(i * 7919 + 11)() - 0.5) * 0.3;
    });
    deepest = depth.reduce((most, d) => Math.max(most, d), 0);
  }

  function draw(ms: number) {
    paint!.fillStyle = "#0b0c0f";
    paint!.fillRect(0, 0, width, height);
    const front = (ms / CROSS_MS) * across;
    // Once the words have scrolled away it is the same all over.
    const now = performance.now();
    // Past the word they go faster and faster, as they have further to go.
    const wave = 0.42 + Math.max(0, portal - 1) * 0.5;
    const reach = portal <= 1 ? portal * (1 + wave * 0.35) : 1 + 0.147 + (deepest + wave - 1.147) * (portal - 1) ** 1.35;
    for (let i = 0; i < cost.length; i++) {
      const column = i % columns;
      const row = (i - column) / columns;
      // Quiet under the words, stronger where nothing is written.
      const quiet = width > 920 ? 0.2 + 0.8 * smooth(((column / columns) * 0.7 + (row / rows) * 0.5 - 0.46) / 0.46) : 0.2 + 0.6 * smooth((row / rows - 0.72) / 0.22);
      // Quieter still behind the words, in the middle, until they have gone.
      const middle = width > 920 ? 1 - 0.62 * (1 - smooth((Math.hypot((column / columns - 0.5) / 0.34, (row / rows - 0.5) / 0.36) - 0.72) / 0.5)) : 1;
      const strength = calm
        ? 0.24 + 0.5 * smooth((Math.hypot((column / columns - 0.5) / 0.5, (row / rows - 0.5) / 0.5) - 0.78) / 0.5)
        : quiet * middle + (0.72 - quiet * middle) * bare;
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
      // A square that is opening glows, shrinks and is gone.
      const going = portal ? Math.min(1, (reach - depth[i]) / wave) : 0;
      if (going > 0) {
        paint!.clearRect(column * CELL, row * CELL, CELL, CELL);
        if (going >= 1) continue;
        const size = (CELL - 3) * (1 - going) ** 0.7;
        const at = (CELL - 3 - size) / 2;
        paint!.globalAlpha = 1;
        paint!.fillStyle = `rgb(${mix(colour, RAMP[5], Math.min(1, going * 3.2)).join()})`;
        paint!.beginPath();
        paint!.roundRect(column * CELL + at, row * CELL + at, size, size, Math.min(4, size / 3));
        paint!.fill();
        continue;
      }
      paint!.globalAlpha = Math.max(strength * alpha, warm * (calm ? 0.5 : 0.85));
      paint!.fillStyle = `rgb(${colour.join()})`;
      paint!.beginPath();
      paint!.roundRect(column * CELL, row * CELL, CELL - 3, CELL - 3, 4);
      paint!.fill();
    }
    paint!.globalAlpha = 1;
  }

  const here = () => !calm || (hero.hasAttribute("data-in") && root.dataset.at === hero.id);
  const moving = () => visible && here() && !still.matches && !("boot" in root.dataset) && !document.hidden;
  /* Where the scroll has brought it (see step-scroll.ts). */
  function read() {
    const is = Number(hero.style.getPropertyValue("--bare")) || 0;
    const wide = Number(hero.style.getPropertyValue("--portal")) || 0;
    const moved = is !== bare || wide !== portal;
    // The words have gone: the search starts again, out of the middle.
    if (is >= 0.7 && bare < 0.7) search([columns >> 1, rows >> 1], [0, 0]);
    bare = is;
    portal = wide;
    return moved;
  }
  const onPortal = () => {
    if (columns && read()) draw(still.matches ? DONE_MS : elapsed);
  };
  hero.addEventListener("portal", onPortal);
  function tick(now: number) {
    frame = 0;
    if (!moving()) return;
    if (now - last > FRAME_MS) {
      const moved = read();
      const changed = elapsed < DONE_MS || moved || lit > now - 60;
      elapsed = Math.min(DONE_MS, elapsed + Math.min(80, now - last));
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
    const density = Math.min(calm ? 1.5 : 2, window.devicePixelRatio || 1);
    canvas.width = width * density;
    canvas.height = height * density;
    paint!.scale(density, density);
    columns = Math.ceil(width / CELL);
    rows = Math.ceil(height / CELL);
    if (!columns || !rows) return;
    cost = terrain(columns, rows);
    glow = new Float64Array(cost.length);
    shape();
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
  opening.observe(root, { attributeFilter: calm ? ["data-boot", "data-at"] : ["data-boot"] });
  const arriving = new MutationObserver((marks) => {
    // Only as it comes: the mark is made again on every scroll.
    if (!columns || marks[0].oldValue !== null) return;
    searchAgain();
    wake();
  });
  if (calm) arriving.observe(hero, { attributeFilter: ["data-in"], attributeOldValue: true });
  document.addEventListener("visibilitychange", wake);

  const onClick = (e: MouseEvent) => {
    if (still.matches || (e.target as Element).closest("a, button, input, form, h1, h2, h3, p, li, figure, label, #ask-card, #hero-cloud")) return;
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

  return () => {
    cancelAnimationFrame(frame);
    size.disconnect();
    seen.disconnect();
    opening.disconnect();
    arriving.disconnect();
    document.removeEventListener("visibilitychange", wake);
    hero.removeEventListener("portal", onPortal);
    hero.removeEventListener("click", onClick);
    hero.removeEventListener("pointermove", onMove);
  };
}

export function HeroCells({ calm = false }: { calm?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const hero = el?.closest<HTMLElement>("section");
    if (!el || !hero) return;
    return run(el, hero, calm);
  }, [calm]);

  return <canvas ref={canvas} aria-hidden className="hero-cells" />;
}
