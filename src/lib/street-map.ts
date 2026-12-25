import graph from "../vendor/pathfinder/graph.js";
import { PACE } from "./pace.ts";

/* The street map behind "Try the search": Pathfinder's own searches, drawn on
   three canvases (the streets; every corner a search checked; the route and
   the names). Positions are metres from the middle of the map. */

type Point = [x: number, y: number];
type Edge = { len: number; pts: number[] };
export type Graph = { N: number; nx: Float64Array; ny: Float64Array; adj: number[][][]; edges: Edge[] };
export type Search = { path: number[] | null; order: number[]; dist: number };
/** The street data, in half metres (see src/vendor/pathfinder/README.md). */
export type Streets = {
  names: string[];
  /** Each street piece: its two ends, a kind, a class, a name, its bends. */
  e: number[][];
  /** The main streets: name first. */
  st: [string, number, number][];
  g: number[][];
  w: number[][];
};
export type Trip = { from: number; to: number; names: [string, string] };

export const load = (streets: Streets) => graph.load(streets) as unknown as Graph;
export const search = (g: Graph, kind: "dijkstra" | "astar", from: number, to: number) =>
  graph.search(g, kind === "dijkstra" ? "ucs" : "astar", from, to) as Search;

const PLACES = {
  "Victoria Square": [-12, 352],
  "Rundle Mall": [135, -333],
  "Hindmarsh Square": [584, -96],
} satisfies Record<string, Point>;
export type Place = keyof typeof PLACES;

/** The street corner nearest a point. */
export function cornerNear(g: Graph, [x, y]: Point) {
  let best = -1;
  let least = Infinity;
  for (let i = 0; i < g.N; i++) {
    if (!g.adj[i].length) continue;
    const d = (g.nx[i] - x) ** 2 + (g.ny[i] - y) ** 2;
    if (d < least) [least, best] = [d, i];
  }
  return best;
}

export const namedTrip = (g: Graph, from: Place, to: Place): Trip => ({
  from: cornerNear(g, PLACES[from]),
  to: cornerNear(g, PLACES[to]),
  names: [from, to],
});

export function randomTrip(g: Graph): Trip {
  const anywhere = () => cornerNear(g, [Math.random() * 1500 - 750, Math.random() * 1500 - 450]);
  for (let tries = 0; ; tries++) {
    const from = anywhere();
    const to = anywhere();
    const apart = Math.hypot(g.nx[to] - g.nx[from], g.ny[to] - g.ny[from]);
    if ((apart > 600 && apart < 1150) || tries > 40) return { from, to, names: ["Start", "Finish"] };
  }
}

const ORANGE = "#d07a1f";
const BLUE = "#2563d9";
const INK = "#14233f";
const PAPER = "241, 244, 248";
const MAX_ZOOM = 8;
// Named from the start; the rest appear once there is room.
const FIRST_NAMES = [
  "North Tce",
  "King William St",
  "Grenfell St",
  "Wakefield St",
  "Pulteney St",
  "Morphett St",
  "South Tce",
  "Hutt St",
];

const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const isStill = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type Result = { astar: Search; dijkstra: Search };
type Listener = {
  /** Corners checked so far, both searches at the same speed. */
  onCount: (astar: number, dijkstra: number) => void;
  onStart: () => void;
  onDone: (result: Result) => void;
  onZoom: (zoom: { in: boolean; out: boolean }) => void;
  /** The visitor tapped a corner: it is the new finish. */
  onPick: () => void;
};

export function createStreetMap(host: HTMLElement, streets: Streets, g: Graph, on: Listener) {
  const [streetLayer, dotLayer, topLayer] = host.querySelectorAll("canvas");
  const mainStreets = new Set(streets.st.map(([name]) => streets.names.indexOf(name)));
  const font = getComputedStyle(host).fontFamily;
  const over = new AbortController();
  const { signal } = over;

  let trip: Trip | null = null;
  let result: (Result & { route: number[] }) | null = null;
  // Raised to stop whatever is being drawn.
  let run = 0;
  let width = 0;
  let height = 0;
  let scale = 1;
  let originX = 0;
  let originY = 0;
  let zoom = 1;
  let panX = 0;
  let panY = 0;

  const toX = (x: number) => x * scale + originX;
  const toY = (y: number) => y * scale + originY;
  const cornerX = (i: number) => toX(g.nx[i]);
  const cornerY = (i: number) => toY(g.ny[i]);

  function clear(canvas: HTMLCanvasElement) {
    const ratio = Math.min(2.5, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const c = canvas.getContext("2d")!;
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.clearRect(0, 0, width, height);
    c.lineCap = c.lineJoin = "round";
    return c;
  }

  /* Fits everything the wider search looked at, then the visitor's zoom. */
  function place() {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!result) return;
    const xs = result.dijkstra.order.map((i) => g.nx[i]);
    const ys = result.dijkstra.order.map((i) => g.ny[i]);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const edge = 26;
    const fit = Math.min((width - edge * 2) / (right - left), (height - edge * 2) / (bottom - top));
    scale = fit * zoom;
    originX = (width / 2 - ((left + right) / 2) * fit) * zoom + panX;
    originY = (height / 2 - ((top + bottom) / 2) * fit) * zoom + panY;
  }

  function drawStreets() {
    const c = clear(streetLayer);
    c.fillStyle = `rgb(${PAPER})`;
    c.fillRect(0, 0, width, height);
    for (const [shapes, colour] of [
      [streets.g, "#dcebdf"],
      [streets.w, "#c4dcf0"],
    ] as const) {
      c.fillStyle = colour;
      c.beginPath();
      for (const shape of shapes) {
        c.moveTo(toX(shape[0] / 2), toY(shape[1] / 2));
        for (let i = 2; i < shape.length; i += 2) c.lineTo(toX(shape[i] / 2), toY(shape[i + 1] / 2));
        c.closePath();
      }
      c.fill();
    }
    for (const main of [false, true]) {
      c.strokeStyle = main ? "#b9c6d8" : "#d3dce8";
      c.lineWidth = main ? clamp(scale * 11, 1.4, 11) : clamp(scale * 4.5, 0.6, 6);
      c.beginPath();
      g.edges.forEach(({ pts }, i) => {
        const [, , , kind, name] = streets.e[i];
        if (!kind || mainStreets.has(name) !== main) return;
        c.moveTo(toX(pts[0]), toY(pts[1]));
        for (let j = 2; j < pts.length; j += 2) c.lineTo(toX(pts[j]), toY(pts[j + 1]));
      });
      c.stroke();
    }
  }

  const dotSize = () => clamp(scale * 7.5, 1.15, 5);
  function drawDots({ order }: Search, colour: string, from: number, to: number) {
    const c = dotLayer.getContext("2d")!;
    // Blue sits over orange, a little larger.
    const r = dotSize() + (colour === BLUE ? 0.35 : 0);
    c.fillStyle = colour;
    c.beginPath();
    for (const corner of order.slice(from, to)) {
      const [x, y] = [cornerX(corner), cornerY(corner)];
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, 7);
    }
    c.fill();
  }

  /* Street names go over the dots, with a pale edge so they stay readable. */
  function drawNames(c: CanvasRenderingContext2D, { from, to }: Trip) {
    c.font = `600 ${zoom > 1.7 ? 13 : 12}px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const taken: Point[] = [];
    for (const [name] of streets.st) {
      if (zoom < 1.7 && !FIRST_NAMES.includes(name)) continue;
      const id = streets.names.indexOf(name);
      let best: { x: number; y: number; turn: number } | null = null;
      let least = Infinity;
      g.edges.forEach(({ pts, len }, i) => {
        if (streets.e[i][4] !== id || len < 40) return;
        const [endX, endY] = pts.slice(-2);
        const x = toX((pts[0] + endX) / 2);
        const y = toY((pts[1] + endY) / 2);
        if (x < 46 || x > width - 46 || y < 18 || y > height - 30) return;
        // "Play again" is there.
        if (x < 160 && y < 70) return;
        if (taken.some(([a, b]) => Math.hypot(a - x, b - y) < 74)) return;
        if ([from, to].some((v) => Math.hypot(cornerX(v) - x, cornerY(v) - 14 - y) < 62)) return;
        // Neither in the middle, where the route is, nor at the edge.
        const middle = Math.hypot(x - width / 2, y - height / 2) + (len < 80 ? 40 : 0);
        const off = Math.abs(middle - Math.min(width, height) * 0.36);
        if (off >= least) return;
        least = off;
        best = { x, y, turn: Math.atan2(endY - pts[1], endX - pts[0]) };
      });
      if (!best) continue;
      const { x, y, turn } = best as { x: number; y: number; turn: number };
      taken.push([x, y]);
      c.save();
      c.translate(x, y);
      // Never upside down.
      c.rotate(turn > Math.PI / 2 ? turn - Math.PI : turn <= -Math.PI / 2 + 0.02 ? turn + Math.PI : turn);
      c.strokeStyle = `rgba(${PAPER}, 0.92)`;
      c.lineWidth = 4;
      c.strokeText(name, 0, 0);
      c.fillStyle = "#56657f";
      c.fillText(name, 0, 0);
      c.restore();
    }
  }

  function drawPin(c: CanvasRenderingContext2D, corner: number, colour: string, name: string, above: boolean) {
    const [x, y] = [cornerX(corner), cornerY(corner)];
    if (x < -4 || y < -4 || x > width + 4 || y > height + 4) return;
    for (const [r, fill] of [
      [8, "#fff"],
      [5.2, colour],
    ] as const) {
      c.fillStyle = fill;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
    c.font = `650 13px ${font}`;
    c.textAlign = "left";
    c.textBaseline = "middle";
    const w = c.measureText(name).width + 18;
    // Clear of "Play again", top left, and the zoom buttons, top right.
    const left = clamp(x - w / 2, y < 95 ? 122 : 6, width - w - (y < 180 ? 62 : 6));
    const top = clamp(above ? y - 38 : y + 14, 6, height - 30);
    c.fillStyle = INK;
    c.beginPath();
    c.roundRect(left, top, w, 25, 13);
    c.fill();
    c.fillStyle = "#fff";
    c.fillText(name, left + 9, top + 13);
  }

  /** The route up to `share` of its length, with both ends marked. */
  function drawTop(share: number) {
    if (!trip || !result) return;
    const c = clear(topLayer);
    if (share > 0) {
      const { route } = result;
      const points = Math.max(2, Math.ceil((route.length / 2) * share));
      c.beginPath();
      for (let i = 0; i < points; i++) c.lineTo(toX(route[2 * i]), toY(route[2 * i + 1]));
      for (const [colour, w] of [
        ["#fff", 7.5],
        [INK, 3.6],
      ] as const) {
        c.strokeStyle = colour;
        c.lineWidth = w;
        c.stroke();
      }
    }
    if (share >= 1) drawNames(c, trip);
    const above = g.ny[trip.from] < g.ny[trip.to];
    drawPin(c, trip.from, "#1f9d5b", trip.names[0], above);
    drawPin(c, trip.to, "#e2500f", trip.names[1], !above);
  }

  /** The finished picture, all at once. */
  function drawAll() {
    if (!result) return;
    run++;
    place();
    drawStreets();
    clear(dotLayer);
    drawDots(result.dijkstra, ORANGE, 0, Infinity);
    drawDots(result.astar, BLUE, 0, Infinity);
    drawTop(1);
    on.onCount(result.astar.order.length, result.dijkstra.order.length);
    on.onDone(result);
  }

  function go(next: Trip) {
    const dijkstra = search(g, "dijkstra", next.from, next.to);
    const astar = search(g, "astar", next.from, next.to);
    if (!astar.path) return;
    trip = next;
    result = { dijkstra, astar, route: graph.routeLine(g as never, astar as never)!.pts };
    zoom = 1;
    panX = panY = 0;
    zoomChanged();
    if (isStill()) return drawAll();

    const me = ++run;
    place();
    drawStreets();
    clear(dotLayer);
    drawTop(0);
    on.onStart();
    on.onCount(0, 0);
    const [wide, aimed] = [dijkstra.order.length, astar.order.length];
    let start = 0;
    let found = 0;
    let drawn = 0;
    const frame = (now: number) => {
      if (me !== run) return;
      start ||= now;
      const checked = Math.min(wide, Math.floor((wide * (now - start)) / PACE.search.search));
      if (checked > drawn) {
        drawDots(dijkstra, ORANGE, drawn, checked);
        drawDots(astar, BLUE, 0, checked);
        drawn = checked;
        on.onCount(Math.min(aimed, checked), checked);
      }
      if (checked < wide) return requestAnimationFrame(frame);
      found ||= now;
      const share = (now - found) / PACE.search.route;
      if (share < 1) {
        drawTop(Math.max(0.02, share));
        return requestAnimationFrame(frame);
      }
      drawTop(1);
      on.onDone({ dijkstra, astar });
    };
    // A beat to see where the trip starts and ends.
    window.setTimeout(() => requestAnimationFrame(frame), PACE.search.look);
  }

  const zoomed = () => zoom > 1.01;
  function zoomChanged() {
    // Zoomed in, a finger looks around the map; otherwise it moves the page.
    host.toggleAttribute("data-zoomed", zoomed());
    on.onZoom({ in: zoom < MAX_ZOOM - 0.1, out: zoomed() });
  }

  let painting = 0;
  function moveTo(x: number, y: number, to: number) {
    zoom = to;
    panX = clamp(x, width * (1 - zoom), 0);
    panY = clamp(y, height * (1 - zoom), 0);
    zoomChanged();
    painting ||= requestAnimationFrame(() => {
      painting = 0;
      drawAll();
    });
  }
  /** Zooms, keeping the point under (x, y) where it is. */
  function zoomAt(x: number, y: number, to: number) {
    if (!result) return;
    const next = clamp(to, 1, MAX_ZOOM);
    moveTo(x - ((x - panX) * next) / zoom, y - ((y - panY) * next) / zoom, next);
  }

  let gliding = 0;
  /** For the buttons: about the middle, over a quarter of a second. */
  function zoomBy(factor: number) {
    cancelAnimationFrame(gliding);
    const from = zoom;
    const to = clamp(zoom * factor, 1, MAX_ZOOM);
    if (isStill()) return zoomAt(width / 2, height / 2, to);
    const start = performance.now();
    const frame = (now: number) => {
      const t = clamp((now - start) / 240);
      zoomAt(width / 2, height / 2, from * (to / from) ** (1 - (1 - t) ** 3));
      if (t < 1) gliding = requestAnimationFrame(frame);
    };
    gliding = requestAnimationFrame(frame);
  }

  const pan = (dx: number, dy: number) => moveTo(panX + dx, panY + dy, zoom);

  const inside = (x: number, y: number): Point => {
    const box = host.getBoundingClientRect();
    return [x - box.left, y - box.top];
  };

  // A plain wheel is the page's. Trackpad pinches arrive as Ctrl and wheel.
  host.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      e.stopPropagation();
      zoomAt(...inside(e.clientX, e.clientY), zoom * Math.exp(-clamp(e.deltaY, -60, 60) * 0.011));
    },
    { passive: false, signal },
  );
  // Two fingers, or one on a zoomed map, are the map's and not the page's.
  const mine = (e: TouchEvent) => {
    if (e.touches.length < 2 && !zoomed()) return;
    if (e.type === "touchmove" && e.cancelable) e.preventDefault();
    if (e.touches.length < 2) e.stopPropagation();
  };
  host.addEventListener("touchstart", mine, { passive: true, signal });
  host.addEventListener("touchmove", mine, { passive: false, signal });

  const fingers = new Map<number, Point>();
  let dragged = false;
  host.addEventListener(
    "pointerdown",
    (e) => {
      if (e.target instanceof Element && e.target.closest("button")) return;
      if (!fingers.size) dragged = false;
      fingers.set(e.pointerId, inside(e.clientX, e.clientY));
    },
    { signal },
  );
  const spread = () => {
    const [[ax, ay], [bx, by]] = [...fingers.values()];
    return { size: Math.max(12, Math.hypot(ax - bx, ay - by)), x: (ax + bx) / 2, y: (ay + by) / 2 };
  };
  window.addEventListener(
    "pointermove",
    (e) => {
      const last = fingers.get(e.pointerId);
      if (!last || !result) return;
      const now = inside(e.clientX, e.clientY);
      if (fingers.size === 2) {
        const before = spread();
        fingers.set(e.pointerId, now);
        const after = spread();
        dragged = true;
        panX += after.x - before.x;
        panY += after.y - before.y;
        return zoomAt(after.x, after.y, (zoom * after.size) / before.size);
      }
      const [dx, dy] = [now[0] - last[0], now[1] - last[1]];
      if (!dragged && Math.hypot(dx, dy) < 7) return;
      dragged = true;
      fingers.set(e.pointerId, now);
      if (zoomed()) pan(dx, dy);
    },
    { signal },
  );
  for (const end of ["pointerup", "pointercancel"] as const)
    window.addEventListener(end, (e) => fingers.delete(e.pointerId), { signal });

  host.addEventListener(
    "click",
    (e) => {
      if (!trip || dragged || (e.target instanceof Element && e.target.closest("button"))) return;
      const [x, y] = inside(e.clientX, e.clientY);
      const to = cornerNear(g, [(x - originX) / scale, (y - originY) / scale]);
      if (to === trip.from) return;
      on.onPick();
      go({ ...trip, to, names: [trip.names[0], "Your pick"] });
    },
    { signal },
  );

  const resized = new ResizeObserver(() => {
    if (host.clientWidth !== width || host.clientHeight !== height) drawAll();
  });
  resized.observe(host);

  return {
    go,
    /** The same trip, from the start. */
    again: () => trip && go(trip),
    zoomBy,
    fit: () => zoomBy(1 / MAX_ZOOM),
    /** Looks around, for the arrow keys. False when there is nowhere to go. */
    look(dx: number, dy: number) {
      if (zoomed()) pan(dx, dy);
      return zoomed();
    },
    destroy() {
      run++;
      over.abort();
      resized.disconnect();
      cancelAnimationFrame(painting);
      cancelAnimationFrame(gliding);
    },
  };
}
