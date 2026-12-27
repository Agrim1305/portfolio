import { PACE } from "./pace.ts";

/* The moving drawing in "What broke, and how I fixed it": people, the app and its database.
   One canvas draws the shapes; every word is an HTML element laid over it. It
   runs only while it is on screen and the tab is showing. Under reduced motion
   it draws one telling moment of each problem. */

const { cross: CROSS, step: STEP, trip: TRIP, nearTrip: NEAR_TRIP, answer: ANSWER, wait: WAIT, admit: ADMIT, tries: TRIES, stopped: STOPPED } = PACE.engineer;

const INK = "#24365a";
const PERSON = "#6f86b4";
const MOVING = "#d08a4a";
const GOOD = "#3c857a";
const GOOD_LABEL = "#2a6b61";
const BAD = "#b8674f";

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => (n < 0.5 ? 4 * n ** 3 : 1 - (2 - 2 * n) ** 3 / 2);
// There and back, slowing at each end.
const roundTrip = (n: number) => ease(n < 0.5 ? n * 2 : 2 - n * 2);

type Place = ReturnType<typeof place>;
/** Where things stand, for a drawing this size. `near` slides the database up to the app. */
function place(width: number, height: number, near: number) {
  const small = width < 620;
  return {
    small,
    y: height / 2,
    type: small ? 15 : Math.max(17, Math.min(24, width * 0.0135)),
    dot: small ? 7.5 : Math.max(9, Math.min(18, width * 0.0115, height * 0.036)),
    from: width * (small ? 0.05 : 0.04),
    door: width * (small ? 0.25 : 0.27),
    app: width * (small ? 0.47 : 0.5),
    db: width * (small ? 0.86 : 0.88) - width * (small ? 0.1 : 0.16) * near,
    unit: small ? Math.min(32, height * 0.17) : Math.max(34, Math.min(100, width * 0.062, height * 0.22)),
  };
}

type Word = { size?: number; weight?: number; align?: "left" | "center" | "right"; colour?: string; alpha?: number; label?: boolean };

export function runTraffic(canvas: HTMLCanvasElement, words: HTMLElement) {
  const c = canvas.getContext("2d")!;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let problem = 0;
  let fixed = false;
  let paused = false;
  let visible = false;
  let time = 0;
  let near = 0;
  let last = 0;
  let frame = 0;
  let width = 0;
  let height = 0;
  let said = 0;

  /* ---- Words ---- */
  function word(text: string, x: number, y: number, p: Place, { size = p.type, weight = 600, align = "center", colour = INK, alpha = 1, label = false }: Word = {}) {
    const el = (words.children[said] ?? words.appendChild(document.createElement("span"))) as HTMLElement;
    said++;
    if (el.textContent !== text) el.textContent = text;
    const across = { left: "0%", center: "-50%", right: "-100%" }[align];
    el.style.cssText = `transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(${across},-50%);font-size:${size.toFixed(1)}px;font-weight:${weight};color:${colour};opacity:${alpha.toFixed(2)};${label ? `padding:.35em .8em;border-radius:9px;background:${GOOD_LABEL}` : ""}`;
  }

  /* ---- Shapes ---- */
  function dot(x: number, y: number, r: number, colour: string, ring = false) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    if (ring) {
      c.strokeStyle = colour;
      c.lineWidth = 2;
      c.stroke();
    } else {
      c.fillStyle = colour;
      c.fill();
    }
  }
  function mark(x: number, y: number, r: number, ok: boolean) {
    dot(x, y, r * 1.35, ok ? GOOD : BAD);
    c.strokeStyle = "#fff";
    c.lineWidth = r * 0.36;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    const points = ok ? [[-0.55, 0.05], [-0.12, 0.5], [0.62, -0.45]] : [[-0.5, -0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, 0.5]];
    points.forEach(([a, b], i) => (i === 0 || (!ok && i === 2) ? c.moveTo(x + a * r, y + b * r) : c.lineTo(x + a * r, y + b * r)));
    c.stroke();
  }
  function box(x: number, y: number, w: number, h: number, r: number) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }
  // Lines cut out of a shape, so whatever is behind the drawing shows through.
  function cut(draw: () => void) {
    c.globalCompositeOperation = "destination-out";
    draw();
    c.globalCompositeOperation = "source-over";
  }
  function app(x: number, y: number, u: number, plain = false) {
    c.fillStyle = INK;
    box(x - u, y - u, u * 2, u * 2, u * 0.2);
    if (!plain) cut(() => [0, 1, 2].forEach((i) => box(x - u * 0.62, y - u * 0.62 + i * u * 0.46, u * 1.24, u * 0.3, u * 0.06)));
  }
  function database(x: number, y: number, u: number, down = false) {
    const h = u * 0.95;
    const e = u * 0.3;
    c.fillStyle = down ? "#b9c3d4" : INK;
    c.beginPath();
    c.ellipse(x, y - h, u, e, 0, Math.PI, 0);
    c.lineTo(x + u, y + h);
    c.ellipse(x, y + h, u, e, 0, 0, Math.PI);
    c.closePath();
    c.fill();
    c.lineWidth = Math.max(2, u * 0.07);
    cut(() =>
      [-1, -0.35, 0.3].forEach((k) => {
        c.beginPath();
        c.ellipse(x, y + h * k, u, e, 0, 0, Math.PI);
        c.stroke();
      }),
    );
    if (down) mark(x, y + h * 0.1, u * 0.36, false);
  }
  function line(x1: number, y1: number, x2: number, y2: number, dashes: number[] = []) {
    c.strokeStyle = dashes.length ? "#8a99b5" : "#a9b5ca";
    c.lineWidth = 2;
    c.lineCap = "round";
    c.setLineDash(dashes);
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    c.setLineDash([]);
  }
  /** Two posts, and between them as much door as is `shut`. */
  function door(x: number, y: number, h: number, shut: number) {
    c.fillStyle = INK;
    box(x - 4, y - h * 1.62, 8, h * 0.62, 4);
    box(x - 4, y + h, 8, h * 0.62, 4);
    if (shut > 0) box(x - 4, y - h, 8, h * 2 * shut, 4);
  }
  /** Somebody's answer, rising out of the app. */
  function answer(p: Place, k: number, ok: boolean) {
    if (k <= 0 || k >= 1) return;
    c.globalAlpha = clamp((1 - k) * 3);
    const y = p.y - p.unit - p.dot * 2 - (1 - (1 - k) ** 3) * p.unit * 0.9;
    mark(p.app, Math.max(p.dot * 1.8, y), p.dot * 1.25, ok);
    c.globalAlpha = 1;
  }
  /** People in one line. They walk in from the left, then move up by `shift`. */
  function queue(p: Place, count: number, shift: number) {
    const gap = p.dot * 3.1;
    const front = p.app - p.unit - 6 - (1 - ease(clamp(time / CROSS))) * (p.app - p.unit);
    for (let i = 0; i < count; i++) {
      const x = front - (i + 1 - shift) * gap;
      if (x > -p.dot) dot(x, p.y, p.dot, PERSON);
    }
  }
  function wire(p: Place) {
    line(p.app + p.unit, p.y, p.db - p.unit, p.y, [2, 9]);
  }
  function names(p: Place, appName: string, dbName: string) {
    word(appName, p.app, p.y + p.unit * 1.62, p);
    word(dbName, p.db, p.y + p.unit * 1.62, p);
  }
  /** Something on its way from the app to the database, `f` of the way. */
  function request(p: Place, f: number) {
    const from = p.app + p.unit + p.dot;
    dot(from + (p.db - p.unit * 0.82 - p.dot - from) * f, p.y, p.dot * 0.82, MOVING);
  }

  /* ---- The five problems ---- */

  function slow(p: Place) {
    const work = (fixed ? NEAR_TRIP : TRIP) * 6;
    const t = Math.max(0, time - CROSS) % (STEP + work + ANSWER);
    const arrived = time > CROSS;
    const trips = clamp((t - STEP) / work) * 6;
    wire(p);
    queue(p, fixed ? 3 : 99, arrived ? clamp(t / STEP) : 0);
    app(p.app, p.y, p.unit);
    database(p.db, p.y, p.unit * 0.82);
    if (trips > 0 && trips < 6) request(p, roundTrip(trips % 1));
    answer(p, (t - STEP - work) / ANSWER, true);
    if (trips > 0) {
      const y = p.y - (p.small ? p.unit + p.type * 1.1 : p.dot * 3);
      // On a phone the counter sits beside the answer, not under it.
      word(`Trip ${Math.min(6, Math.floor(trips) + 1)} of 6`, p.small ? (p.app + p.db) / 2 + p.type * 2 : (p.app + p.db) / 2, y, p);
    }
    names(p, p.small ? "App" : "App, Singapore", p.small ? "Database" : `Database, ${fixed ? "Singapore" : "Sydney"}`);
  }

  function crowded(p: Place) {
    const gap = p.dot * 2.9;
    const rows = p.small ? 5 : 7;
    const beat = Math.floor(time / ADMIT);
    const k = (time % ADMIT) / ADMIT;
    const front = fixed ? p.door : p.app - p.unit;
    const columns = fixed ? 2 : Math.min(40, 4 + Math.floor(time / 900));
    wire(p);
    for (let i = 0; i < columns; i++) {
      for (let j = 0; j < rows; j++) {
        const middle = j - (rows - 1) / 2;
        const x = front - p.dot * 2.4 - i * gap - (fixed ? Math.abs(middle) * p.dot * 1.1 : 0);
        // At the door people come and go; in the line nobody leaves.
        if (x > -p.dot && (!fixed || (i * 3 + j + beat) % 4)) {
          dot(x, p.y + middle * gap + (0.5 + 0.5 * Math.sin(i * 2.1 + j * 1.3 + time / 500)) * 1.6, p.dot, PERSON);
        }
      }
    }
    if (fixed) {
      door(p.door, p.y, p.unit * 0.8, 0);
      // Three on their way at a time. Two of every seven are turned back: 29 in 100.
      for (let i = 0; i < 3; i++) {
        const n = beat - i;
        if (n < 0) continue;
        const f = (k + i) / 3;
        if ((n * 2) % 7 < 2) {
          c.globalAlpha = clamp(3 - f * 3);
          dot(p.door - f * p.door * 0.8, p.y + p.unit * 0.3 + Math.sin((f * Math.PI) / 2) * p.unit * 1.45, p.dot, PERSON, true);
          c.globalAlpha = 1;
        } else if (f < 0.9) dot(p.door + ease(f / 0.9) * (p.app - p.unit - p.door), p.y, p.dot, PERSON);
      }
      word("Try again soon", p.small ? p.from : p.door * 0.42, Math.min(p.y + p.unit * 2.3, height - p.type * 0.8), p, { align: p.small ? "left" : "center" });
    }
    app(p.app, p.y, p.unit);
    database(p.db, p.y, p.unit * 0.82);
    if (beat > 2) answer(p, k, true);
    names(p, "App", "Database");
  }

  function broken(p: Place) {
    const work = fixed ? 0 : WAIT;
    const hold = fixed ? CROSS - STEP : ANSWER;
    const t = Math.max(0, time - CROSS) % (STEP + work + hold);
    const arrived = time > CROSS;
    wire(p);
    queue(p, fixed ? 3 : 99, arrived ? clamp(t / STEP) : 0);
    app(p.app, p.y, p.unit);
    database(p.db, p.y, p.unit * 0.82, true);
    if (fixed) {
      const k = (t - STEP) / hold;
      if (arrived && k > 0) word("Try again soon", p.app, p.y - p.unit - p.type * 1.8 - k * 8, p, { weight: 640, colour: "#fff", alpha: clamp((1 - k) * 4), label: true });
    } else if (arrived && t > STEP) {
      const waited = Math.min(WAIT, t - STEP);
      if (waited < WAIT) {
        request(p, ease(clamp(waited / 700)));
        if (waited > 700) {
          c.strokeStyle = MOVING;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(p.db - p.unit * 0.82 - p.dot, p.y, p.dot * 1.9, time / 200, time / 200 + 4.2);
          c.stroke();
        }
      }
      answer(p, (t - STEP - WAIT) / ANSWER, false);
      word(`Waiting ${Math.floor(waited / 1000)} s`, (p.app + p.db) / 2 + (p.small ? p.type * 2 : 0), p.y - (p.small ? p.unit + p.type * 1.2 : p.dot * 3.8), p);
    }
    names(p, "App", p.small ? "Store, down" : "Store, not working");
  }

  function doubled(p: Place) {
    // The two copies cross, the app asks the database, each gets its answer.
    const cycle = CROSS + 700 + 600 + 2400;
    const t = time % cycle;
    const stop = p.app - p.unit - p.dot * 2;
    wire(p);
    app(p.app, p.y, p.unit);
    database(p.db, p.y, p.unit * 0.82);
    if (t > CROSS && t < CROSS + 700) request(p, roundTrip((t - CROSS) / 700));
    const x = p.from + (stop - p.from) * ease(clamp(t / CROSS));
    const apart = ease(clamp((t - CROSS - 700) / 600));
    const alpha = clamp((cycle - t) / 400);
    for (const side of [-1, 1]) {
      const y = p.y + side * p.dot * (1.7 + apart * 3.2);
      if (!apart) {
        dot(x, y, p.dot * 1.35, PERSON);
        word("1", x, y, p, { size: p.dot * 1.7, weight: 700, colour: "#fff" });
        continue;
      }
      const stopped = fixed && side > 0;
      const at = stop - apart * (p.small ? 0 : p.unit * 0.3);
      c.globalAlpha = alpha;
      mark(at, y, p.dot * 1.25, !stopped);
      c.globalAlpha = 1;
      word(stopped ? "Stopped" : "In", at - p.dot * 2.6, y, p, { align: "right", weight: 640, alpha });
    }
    names(p, "App", "Database");
  }

  function guessed(p: Place) {
    const unit = Math.min(p.unit, height * 0.165);
    const limit = fixed ? 20 : 80;
    const end = limit * TRIES + CROSS;
    const t = time % (end + STOPPED);
    const arrived = Math.max(0, Math.min(limit, Math.floor((t - CROSS) / TRIES)));
    const done = t >= end;
    const u = unit * 0.62;
    const copies = [-1.5, -0.5, 0.5, 1.5].map((v) => p.y + v * u * 2.35);
    const x = p.app + (p.small ? 14 : 0);
    for (const y of copies) {
      line(p.door, p.y, x - u, y);
      if (fixed) line(x + u, y, p.db - unit * 1.1, p.y);
    }
    // Every try on its way: to the door, then to the next copy in turn.
    for (let i = Math.max(0, Math.floor((t - CROSS) / TRIES)); i < limit && i * TRIES < t; i++) {
      const f = clamp((t - i * TRIES) / CROSS);
      const from = p.from + 20;
      if (f < 0.4) dot(from + ((p.door - from) * f) / 0.4, p.y, p.dot * 0.7, BAD);
      else {
        const g = (f - 0.4) / 0.6;
        dot(p.door + (x - u - p.door) * g, p.y + (copies[i % 4] - p.y) * g, p.dot * 0.7, BAD);
      }
    }
    dot(p.from + 6, p.y, p.dot * 1.9, BAD);
    copies.forEach((y, i) => {
      app(x, y, u, !fixed);
      if (!fixed) word(String(Math.floor((arrived + 3 - i) / 4)), x, y, p, { size: u * 0.95, weight: 680, colour: "#fff" });
    });
    door(p.door, p.y, unit * 0.9, done ? clamp((t - end) / 300) : 0);
    if (fixed) {
      dot(p.db, p.y, unit * 1.1, INK);
      word(String(arrived), p.db, p.y, p, { size: unit * 1.05, weight: 700, colour: "#fff" });
    } else word(String(arrived), p.db, p.y, p, { size: unit * 1.7, weight: 700 });
    word(fixed ? "One count" : "tries so far", p.db, p.y + unit * (fixed ? 1.75 : 1.25), p);
    word("Attacker", p.small ? 4 : p.from + 6, p.y + p.dot * 4, p, { align: p.small ? "left" : "center" });
    if (done) word("Stopped", p.door, p.y - unit * 1.56 - p.type, p, { weight: 660 });
  }

  const DRAW = [slow, crowded, broken, doubled, guessed];
  // The moment that tells the most, for reduced motion: broken, then fixed.
  const TELLING = [
    [CROSS + STEP + TRIP * 6 + ANSWER * 0.3, CROSS + STEP + NEAR_TRIP * 6 + ANSWER * 0.3],
    [14_000, ADMIT * 8.4],
    [CROSS + STEP + WAIT + ANSWER * 0.3, CROSS + STEP + 400],
    [CROSS + 2300, CROSS + 2300],
    [80 * TRIES + CROSS + 1000, 20 * TRIES + CROSS + 1000],
  ];

  function draw() {
    if (!width) return;
    c.clearRect(0, 0, width, height);
    said = 0;
    DRAW[problem](place(width, height, near));
    while (words.children.length > said) words.lastElementChild!.remove();
  }
  const moving = () => visible && !paused && !still.matches && !document.hidden;
  function tick(now: number) {
    frame = 0;
    if (!moving()) return;
    const ms = Math.min(50, now - last);
    last = now;
    time += ms;
    near += ((problem === 0 && fixed ? 1 : 0) - near) * Math.min(1, ms / 140);
    draw();
    frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (frame || !moving()) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function settle() {
    time = TELLING[problem][Number(fixed)];
    near = problem === 0 && fixed ? 1 : 0;
    draw();
  }
  function onMotion() {
    if (still.matches) settle();
    else wake();
  }

  const size = new ResizeObserver(() => {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const density = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    c.setTransform(density, 0, 0, density, 0, 0);
    if (still.matches) settle();
    else draw();
  });
  size.observe(canvas);
  const seen = new IntersectionObserver(
    (reports) => {
      visible = reports.at(-1)!.isIntersecting;
      wake();
    },
    { rootMargin: "-1px" }, // as in dock.tsx: touching the edge is not in view
  );
  seen.observe(canvas);
  still.addEventListener("change", onMotion);
  document.addEventListener("visibilitychange", wake);

  return {
    /** Starts one side of a problem from its beginning, at once. */
    show(next: number, isFixed: boolean) {
      if (next !== problem) near = 0;
      problem = next;
      fixed = isFixed;
      time = 0;
      if (still.matches) settle();
      else draw();
      wake();
    },
    pause(on: boolean) {
      paused = on;
      wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      size.disconnect();
      seen.disconnect();
      still.removeEventListener("change", onMotion);
      document.removeEventListener("visibilitychange", wake);
    },
  };
}
