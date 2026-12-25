"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/* The first screen's background: Dijkstra's search spreading over uneven
   ground, reaching the cheap cells first. A click on an empty part of the
   screen starts a new search from there. It draws only while it is on screen,
   never during the opening, and holds one finished frame under reduced
   motion. */

const CELL = 24;
const GROUND = [15, 31, 74];
const RAMP = [
  [16, 39, 95],
  [22, 54, 127],
  [29, 74, 168],
  [42, 99, 208],
  [75, 134, 238],
  [143, 184, 251],
];
// How long one search takes to cross, and when the next one starts.
const CROSS_MS = 4200;
const AGAIN_MS = 11_500;
const FRAME_MS = 40;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Smooth hills between random heights, the same on every visit. */
function hills(x: number, y: number, seed: number) {
  const height = (i: number, k: number) => seeded(i * 374761393 + k * 668265263 + seed * 69069)();
  const i = Math.floor(x);
  const k = Math.floor(y);
  const u = smooth(x - i);
  const v = smooth(y - k);
  const top = height(i, k) + (height(i + 1, k) - height(i, k)) * u;
  const bottom = height(i, k + 1) + (height(i + 1, k + 1) - height(i, k + 1)) * u;
  return top + (bottom - top) * v;
}

/* The cost of the cheapest way from `start` to every cell. */
function dijkstra(cost: Float64Array, columns: number, start: number) {
  const distance = new Float64Array(cost.length).fill(Infinity);
  distance[start] = 0;
  // A binary heap of [distance, cell].
  const heap: [number, number][] = [[0, start]];
  const swap = (a: number, b: number) => ([heap[a], heap[b]] = [heap[b], heap[a]]);
  while (heap.length) {
    const [reached, cell] = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        let child = 2 * i + 1;
        if (child >= heap.length) break;
        if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++;
        if (heap[i][0] <= heap[child][0]) break;
        swap(i, child);
        i = child;
      }
    }
    if (reached > distance[cell]) continue;
    const column = cell % columns;
    for (const near of [
      column + 1 < columns ? cell + 1 : -1,
      column > 0 ? cell - 1 : -1,
      cell + columns,
      cell - columns,
    ]) {
      if (near < 0 || near >= cost.length || reached + cost[near] >= distance[near]) continue;
      distance[near] = reached + cost[near];
      let i = heap.push([distance[near], near]) - 1;
      while (i && heap[(i - 1) >> 1][0] > heap[i][0]) {
        swap(i, (i - 1) >> 1);
        i = (i - 1) >> 1;
      }
    }
  }
  return distance;
}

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
  let paused = false;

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
    paint!.fillStyle = "#0a1230";
    paint!.fillRect(0, 0, width, height);
    const front = (ms / CROSS_MS) * across;
    for (let i = 0; i < cost.length; i++) {
      const column = i % columns;
      const row = (i - column) / columns;
      // Quiet under the words, stronger where nothing is written.
      const strength =
        width > 920
          ? 0.3 + 0.7 * smooth(((column / columns) * 0.7 + (row / rows) * 0.5 - 0.42) / 0.5)
          : 0.3 + 0.45 * smooth((row / rows - 0.45) / 0.4);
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
      paint!.globalAlpha = strength * alpha;
      paint!.fillStyle = `rgb(${colour.join()})`;
      paint!.beginPath();
      paint!.roundRect(column * CELL, row * CELL, CELL - 3, CELL - 3, 4);
      paint!.fill();
    }
    paint!.globalAlpha = 1;
  }

  const moving = () => visible && !paused && !still.matches && !("boot" in root.dataset) && !document.hidden;
  function tick(now: number) {
    frame = 0;
    if (!moving()) return;
    if (now - last > FRAME_MS) {
      elapsed += Math.min(80, now - last);
      last = now;
      if (elapsed > AGAIN_MS) searchAgain();
      draw(elapsed);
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
    searchAgain();
    // Reduced motion gets the finished search; everyone else watches it run.
    draw(still.matches ? AGAIN_MS : 0);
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
    if (still.matches || (e.target as Element).closest("a, button, input, form, h1, p, #hero-cloud")) return;
    const box = canvas.getBoundingClientRect();
    const column = Math.floor((e.clientX - box.left) / CELL);
    const row = Math.floor((e.clientY - box.top) / CELL);
    if (column < 0 || row < 0 || column >= columns || row >= rows) return;
    search([column, row], [column > columns / 2 ? 0 : columns - 1, row > rows / 2 ? 0 : rows - 1]);
    wake();
  };
  hero.addEventListener("click", onClick);

  return {
    pause(on: boolean) {
      paused = on;
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      opening.disconnect();
      document.removeEventListener("visibilitychange", wake);
      hero.removeEventListener("click", onClick);
    },
  };
}

export function HeroCells() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const cells = useRef<ReturnType<typeof run>>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const el = canvas.current;
    const hero = el?.closest<HTMLElement>("section");
    if (!el || !hero) return;
    cells.current = run(el, hero);
    return () => cells.current?.stop();
  }, []);

  return (
    <>
      <canvas ref={canvas} aria-hidden className="hero-cells" />
      <button
        type="button"
        className="hero-pause"
        data-enter
        onClick={() => {
          setPaused(!paused);
          cells.current?.pause(!paused);
        }}
        aria-label={paused ? "Play the background" : "Pause the background"}
      >
        {paused ? <Play aria-hidden /> : <Pause aria-hidden />}
      </button>
    </>
  );
}
