/* The first screen's squares, and the same squares as a page change: a search
   (Dijkstra's) spreads over uneven ground and fills each square it reaches. */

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


const BAND = 0.36; // how much of the spread is mid-change at once

/* Squares that fill a canvas from one point, in one colour. `draw(t)` runs 0,
   none, to 1, all of it; `leave` draws them going, in the same order. */
export function squares(canvas: HTMLCanvasElement, at: { x: number; y: number }, colour: string) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  const density = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * density;
  canvas.height = height * density;
  const paint = canvas.getContext("2d")!;
  paint.scale(density, density);
  const size = width > 920 ? 24 : 21;
  const columns = Math.ceil(width / size);
  const rows = Math.ceil(height / size);
  const cost = Float64Array.from({ length: columns * rows }, (_, i) => {
    const x = i % columns;
    return 0.6 + Math.max(0, hills(x * 0.15, ((i - x) / columns) * 0.15, 7) - 0.3) * 3.4;
  });
  const on = (n: number, cells: number) => Math.max(0, Math.min(cells - 1, Math.floor(n / size)));
  const distance = dijkstra(cost, columns, on(at.y, rows) * columns + on(at.x, columns));
  const far = Math.max(...distance);
  // On its way in, a square is a little of the accent.
  const to = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const edge = mix(to, [255, 125, 57], 0.55);
  const shades = Array.from({ length: 11 }, (_, i) => `rgb(${mix(edge, to, i / 10).join()})`);
  return {
    draw(t: number, leave = false) {
      paint.clearRect(0, 0, width, height);
      if (leave ? t >= 1 : t <= 0) return;
      for (let i = 0; i < distance.length; i++) {
        const k = clamp((t * (1 + BAND) - distance[i] / far) / BAND);
        const full = smooth(leave ? 1 - k : k);
        if (!full) continue;
        const x = (i % columns) * size;
        const y = Math.floor(i / columns) * size;
        // Each one turns over like a tile on a board: thin, then flat.
        const w = size * Math.sin((full * Math.PI) / 2);
        paint.globalAlpha = Math.min(1, full * 2.4);
        paint.fillStyle = shades[Math.round(full * 10)];
        paint.beginPath();
        if (full > 0.98) paint.rect(x, y, size + 0.5, size + 0.5);
        else paint.roundRect(x + (size - w) / 2, y + 1, w, size - 2, 3 * (1 - full));
        paint.fill();
      }
      paint.globalAlpha = 1;
    },
  };
}
