/* The first screen's squares, where a search (Dijkstra's) spreads over uneven
   ground, and the same squares as the change from one section to the next. */

export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));
export const mix = (a: number[], b: number[], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Smooth hills between random heights, the same on every visit. */
export function hills(x: number, y: number, seed: number) {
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
export function dijkstra(cost: Float64Array, columns: number, start: number) {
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

/* ---- The squares' own look, shared by every place that draws them ---- */
export const CELL = 24;
export const GROUND = [23, 25, 29];
export const RAMP = [
  [27, 29, 34],
  [33, 35, 40],
  [43, 45, 52],
  [57, 59, 67],
  [84, 87, 96],
  [255, 125, 57],
];
/* The uneven ground: what each square costs to cross. */
export const terrain = (columns: number, rows: number) =>
  Float64Array.from({ length: columns * rows }, (_, i) => {
    const x = i % columns;
    const y = (i - x) / columns;
    const ground = hills(x * 0.17, y * 0.17, 5) * 0.7 + hills(x * 0.42, y * 0.42, 8) * 0.3;
    return 0.5 + Math.max(0, ground - 0.34) ** 1.5 * 26;
  });

// How much of the spread is mid-change at once.
const BAND = 0.42;

/* The change from one section to the next: the squares close over this one
   from its edges, then open on the next from the middle. `draw(t)` runs from 0,
   not begun, through 0.5, all closed, to 1, gone. */
export function portal(canvas: HTMLCanvasElement) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const density = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * density;
  canvas.height = height * density;
  const paint = canvas.getContext("2d")!;
  paint.scale(density, density);
  const columns = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  const cost = terrain(columns, rows);
  // As far from the middle as this, 0 to 1, and none quite in line.
  const depth = cost.map((_, i) => {
    const column = i % columns;
    const x = ((column + 0.5) * CELL) / width - 0.5;
    const y = (((i - column) / columns + 0.5) * CELL) / height - 0.5;
    return clamp(Math.hypot(x, y) * 1.3 + (seeded(i * 7919 + 11)() - 0.5) * 0.14);
  });
  const colours = Array.from(cost, (c) => {
    const level = 1.4 + (1 - Math.min(1, (c - 0.5) / 5)) * 1.7;
    const step = Math.floor(level);
    // Over the dark, as strong as the first screen's when its words have gone.
    return mix([11, 12, 15], mix(RAMP[step], RAMP[step + 1], level - step), 0.72);
  });
  return {
    draw(t: number) {
      paint.clearRect(0, 0, width, height);
      if (t <= 0 || t >= 1) return;
      const closing = t < 0.5;
      const spread = smooth(closing ? t / 0.47 : 1 - (t - 0.53) / 0.47) * (1 + BAND);
      for (let i = 0; i < cost.length; i++) {
        const full = clamp((spread - (1 - depth[i])) / BAND);
        if (!full) continue;
        const x = (i % columns) * CELL;
        const y = Math.floor(i / columns) * CELL;
        // Small and warm at first; then its own size, its own colour, and shut.
        const size = (CELL - 3) * Math.min(1, full * 1.25) ** 0.7;
        const at = (CELL - 3 - size) / 2;
        // The sum above can stop a hair short of 1 in the middle.
        if (full > 0.999) {
          paint.fillStyle = "#0b0c0f";
          paint.fillRect(x, y, CELL, CELL);
        }
        paint.fillStyle = `rgb(${mix(RAMP[5], colours[i], smooth((full - 0.55) / 0.45)).join()})`;
        paint.beginPath();
        paint.roundRect(x + at, y + at, size, size, Math.min(4, size / 3));
        paint.fill();
      }
    },
  };
}
