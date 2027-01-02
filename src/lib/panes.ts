import { CLOUD_PATH, EYES } from "@/components/cloud";
import { projects } from "./projects.ts";
import type { Pane } from "./ring.ts";

/* What is in each window of Work: a scene behind, and in front a small screen
   of the thing itself, no two alike, with the measurement on it that the
   number below comes from. One colour carries the point. */

type Ctx = CanvasRenderingContext2D;
type Load = (src: string) => HTMLImageElement;

const INK = "#0b1030";
const SOFT = "#4d587c";
const QUIET = "#b3bddb";
const POINT = "#e8590c";
// Every card is drawn in this many units across, whatever its pixels.
const WIDE = 960;

const cover = (ctx: Ctx, image: HTMLImageElement, w: number, h: number, colour: string) => {
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, w, h);
  if (!image.naturalWidth) return;
  const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  const [iw, ih] = [image.naturalWidth * scale, image.naturalHeight * scale];
  ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih);
};
const say = (c: Ctx, text: string, x: number, y: number, size: number, weight: number, colour: string, align: CanvasTextAlign = "left") => {
  c.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  c.fillStyle = colour;
  c.textAlign = align;
  c.fillText(text, x, y);
};
type Box = [x: number, y: number, w: number, h: number];
const box = (c: Ctx, [x, y, w, h]: Box, r: number | number[], colour: string) => {
  c.fillStyle = colour;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
const mono = (c: Ctx, text: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = "left") => {
  c.font = `500 ${size}px ${getComputedStyle(document.documentElement).getPropertyValue("--font-jetbrains") || "monospace"}, monospace`;
  c.fillStyle = colour;
  c.textAlign = align;
  c.fillText(text, x, y);
};
/* A little screen `tall` units high, in its own colour. */
const screen = (tall: number, colour: string, draw: (c: Ctx) => void): Pick<Pane, "front" | "shape"> => ({
  shape: WIDE / tall,
  front(c, w) {
    c.setTransform(w / WIDE, 0, 0, w / WIDE, 0, 0);
    box(c, [0, 0, WIDE, tall], 0, colour);
    draw(c);
    c.setTransform(1, 0, 0, 1, 0, 0);
  },
});
const GOOD = "#1f8a55";

/* Viemo Capital: a meeting, a question, and the notes it kept. */
const meeting = screen(690, "#0b0c0f", (c) => {
  box(c, [0, 0, WIDE, 92], 0, "#25272c");
  box(c, [48, 34, 24, 24], 12, "#ff5b4a");
  say(c, "Meeting, live", 92, 60, 36, 620, "#fff");
  mono(c, "an example", 912, 58, 28, "#b3b5be", "right");
  box(c, [48, 134, 640, 146], [34, 34, 34, 8], "#34363e");
  say(c, "What did we decide", 84, 194, 40, 560, "#fff");
  say(c, "about the launch date?", 84, 244, 40, 560, "#fff");
  box(c, [360, 312, 552, 104], [34, 34, 8, 34], "#ff7d39");
  say(c, "You moved it to Friday.", 396, 378, 40, 640, "#1f0e05");
  mono(c, "answered out loud", 912, 458, 28, "#fca171", "right");
  box(c, [0, 500, WIDE, 190], 0, "#fff");
  say(c, "Action items caught", 48, 556, 34, 600, INK);
  say(c, "5 of 5", 912, 558, 40, 740, INK, "right");
  for (let i = 0; i < 5; i++) box(c, [48 + i * 175.2, 584, 163, 34], 8, POINT);
  say(c, "It was 2 before my fix. One scripted 6-minute test.", 48, 662, 28, 480, SOFT);
});

/* MetaPlay: the attack run, as it prints. Ten kinds, 120 tries of each. */
const attacks = screen(660, "#120b10", (c) => {
  box(c, [0, 0, WIDE, 74], 0, "#23161d");
  ["#ff5f57", "#febc2e", "#28c840"].forEach((colour, i) => box(c, [36 + i * 38, 26, 22, 22], 11, colour));
  mono(c, "passkey attack test", 912, 48, 28, "#b99fae", "right");
  const kinds = ["replayed sign-in", "expired code", "fake website", "changed signature", "copied key", "5 more kinds"];
  kinds.forEach((kind, i) => {
    const y = 138 + i * 60;
    mono(c, kind, 48, y, 33, "#f0dfe7");
    mono(c, ".".repeat(24 - kind.length), 62 + kind.length * 19.9, y, 33, "#5b4650");
    mono(c, i < 5 ? "0 of 120" : "0 of 600", 912, y, 33, "#7fe0a8", "right");
  });
  box(c, [48, 478, WIDE - 96, 2], 0, "#4a3641");
  say(c, "Got in", 48, 566, 46, 620, "#fff");
  say(c, "0 of 1,200", 912, 574, 74, 760, "#7fe0a8", "right");
  say(c, "Run by me, on my own machine", 48, 624, 27, 460, "#b99fae");
});

// One of the app's own sample tasks, and the sample decision it breaks.
const TASK = ["Push the hotfix directly to main", "Git workflow: must not push directly to main"];
/* Decision Guard: the panel inside Jira, on one of its own sample tasks. */
const ticket = screen(680, "#fff", (c) => {
  mono(c, "Task", 48, 62, 28, SOFT);
  say(c, TASK[0], 48, 122, 46, 700, INK);
  box(c, [48, 158, WIDE - 96, 214], 18, "#fff3dc");
  box(c, [48, 158, 12, 214], [18, 0, 0, 18], "#e08a00");
  say(c, "This goes against a decision", 92, 218, 38, 700, "#5a3500");
  say(c, TASK[1], 92, 272, 33, 500, "#5a3500");
  box(c, [92, 300, 250, 48], 24, "#e08a00");
  say(c, "Read the decision", 217, 333, 27, 620, "#fff", "center");
  say(c, "10 warnings, 8 were right", 48, 446, 36, 660, INK);
  for (let i = 0; i < 10; i++) {
    const x = 48 + i * 87;
    const right = i < 8;
    box(c, [x, 478, 74, 74], 16, right ? GOOD : "#d8dded");
    c.strokeStyle = right ? "#fff" : SOFT;
    c.lineWidth = 8;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    if (right) [[20, 38], [32, 51], [55, 25]].forEach(([a, b]) => c.lineTo(x + a, 478 + b));
    else
      for (const [a, b] of [[25, 49], [49, 25]]) {
        c.moveTo(x + a, 478 + 25);
        c.lineTo(x + b, 478 + 49);
      }
    c.stroke();
  }
  say(c, "30 tickets I did not write, run once", 48, 626, 29, 480, SOFT);
});

/* Video Player: the two of them, stopped when mine is done. */
const FASTER = 3.7;
const players = screen(620, "#17142b", (c) => {
  say(c, "Same film, same moment", 48, 76, 42, 680, "#fff");
  for (const [i, [name, done]] of ([["One worker", 1 / FASTER], ["Mine, a pool of workers", 1]] as const).entries()) {
    const y = 116 + i * 216;
    const mine = i === 1;
    box(c, [48, y, WIDE - 96, 186], 22, "#241f42");
    for (let k = 0; k < 9; k++) box(c, [72 + k * 91.5, y + 24, 80, 58], 8, (k + 1) / 9 <= done + 0.02 ? (mine ? "#ff7d39" : "#8b83c9") : "#37305f");
    box(c, [72, y + 104, 816, 10], 5, "#4a4279");
    box(c, [72, y + 104, 816 * done, 10], 5, mine ? "#ff7d39" : "#b9b2ee");
    c.beginPath();
    c.arc(72 + 816 * done, y + 109, 15, 0, 7);
    c.fillStyle = "#fff";
    c.fill();
    say(c, name, 72, y + 162, 32, 580, "#fff");
    say(c, mine ? "Finished" : `${Math.round(done * 100)}% through`, 888, y + 162, 32, 680, mine ? "#ff9a68" : "#cfcaf5", "right");
  }
  say(c, "In the course’s own test, on 8 cores", 48, 588, 28, 480, "#b9b2ee");
});

/* Pathfinder: two maps of the same trip, with every corner each one checked. */
const maps = screen(660, "#0c1a2e", (c) => {
  say(c, "Same distance, far less work", 48, 78, 44, 700, "#fff");
  const route = Array.from({ length: 10 }, (_, k) => [k, Math.round(9 - k)] as const);
  // The 23 corners nearest the way there.
  const near = Array.from({ length: 100 }, (_, i) => [i % 10, Math.floor(i / 10)] as const)
    .map((at) => ({ at, off: Math.abs(at[0] + at[1] - 9) * 10 + Math.abs(at[0] - 4.5) * 0.9 }))
    .sort((a, b) => a.off - b.off)
    .slice(0, 23)
    .map(({ at }) => at.join());
  [["Classic search", 100], ["Mine", 23]].forEach(([name, n], m) => {
    const x = 48 + m * 448;
    const mine = m === 1;
    box(c, [x, 112, 416, 392], 20, "#142845");
    const place = ([a, b]: readonly [number, number]) => [x + 32 + a * 39, 134 + b * 38.8] as const;
    c.strokeStyle = "#28456f";
    c.lineWidth = 3;
    for (let k = 0; k < 10; k++) {
      c.beginPath();
      c.moveTo(...place([k, 0]));
      c.lineTo(...place([k, 9]));
      c.moveTo(...place([0, k]));
      c.lineTo(...place([9, k]));
      c.stroke();
    }
    for (let i = 0; i < 100; i++) {
      const at = [i % 10, Math.floor(i / 10)] as const;
      if (mine && !near.includes(at.join())) continue;
      const [px, py] = place(at);
      box(c, [px - 10, py - 10, 20, 20], 10, mine ? "#ff7d39" : "#7f9bc9");
    }
    c.strokeStyle = "#fff";
    c.lineWidth = 7;
    c.lineJoin = "round";
    c.beginPath();
    route.forEach(([a, b], k) => {
      if (k) c.lineTo(...place([a, b + 1]));
      c.lineTo(...place([a, b]));
    });
    c.stroke();
    say(c, String(name), x, 562, 33, 560, "#c5d5ef");
    say(c, String(n), x + 416, 566, 52, 760, mine ? "#ff9a68" : "#fff", "right");
  });
  say(c, "Corners checked, for every 100 of the classic one. Middle case", 48, 622, 27, 460, "#9fb4d6");
});

/* Aris: the chat, with the page he answers from behind it. */
const chat = screen(1080, "#fff", (c) => {
  box(c, [0, 0, WIDE, 190], 0, "#21130c");
  c.save();
  c.translate(48, 38);
  c.scale(0.33, 0.33);
  c.fillStyle = "#ff9142";
  c.fill(new Path2D(CLOUD_PATH));
  c.fillStyle = "#1f0e05";
  for (const x of EYES) box(c, [x - 17, 157, 34, 77], 17, "#1f0e05");
  c.restore();
  say(c, "Aris", 208, 94, 56, 720, "#fff");
  say(c, "told to answer only from Agrim’s notes", 208, 142, 34, 500, "#e8c7b3");
  box(c, [400, 244, 512, 108], [40, 40, 8, 40], "#e9ecfb");
  say(c, "Who built you?", 440, 312, 46, 580, INK);
  box(c, [48, 388, 700, 232], [40, 40, 40, 8], "#ffe4d3");
  ["Agrim did. If something is", "not in his notes, I am told", "to say so."].forEach((line, i) => say(c, line, 88, 456 + i * 60, 46, 540, "#3a1a08"));
  say(c, "30 hard questions", 48, 742, 46, 680, INK);
  say(c, "29 right", 912, 744, 56, 760, POINT, "right");
  for (let i = 0; i < 30; i++) box(c, [48 + (i % 15) * 58.6, 782 + Math.floor(i / 15) * 60, 46, 46], 11, i < 29 ? POINT : QUIET);
  say(c, "One wrong detail is still open.", 48, 976, 38, 480, SOFT);
  say(c, "I read every answer myself.", 48, 1026, 38, 480, SOFT);
});

const { clicks } = projects.find((p) => p.slug === "adelaide-rising-stars")!.growth!;
/* Adelaide Rising Stars: what Google shows the client. */
const clicksUp = screen(660, "#fff", (c) => {
  const last = clicks.at(-1)!;
  box(c, [0, 0, 480, 196], 0, "#12316f");
  say(c, "Clicks from Google", 48, 62, 32, 560, "#cfdcff");
  say(c, String(last.clicks), 48, 160, 104, 760, "#fff");
  say(c, "a month", 196, 158, 34, 520, "#cfdcff");
  box(c, [480, 0, 480, 196], 0, "#eef2fc");
  say(c, "At first", 528, 62, 32, 560, SOFT);
  say(c, String(clicks[0].clicks), 528, 160, 104, 760, INK);
  const [x, y, w, h] = [48, 250, 864, 286];
  const at = (d: (typeof clicks)[number]) => [x + (w * d.day) / last.day, y + h - (h * d.clicks) / (last.clicks * 1.08)] as const;
  for (let k = 0; k <= 3; k++) box(c, [x, y + (h * k) / 3, w, 2], 0, "#dde3f3");
  c.beginPath();
  clicks.forEach((d) => c.lineTo(...at(d)));
  c.strokeStyle = POINT;
  c.lineWidth = 9;
  c.lineJoin = c.lineCap = "round";
  c.stroke();
  c.lineTo(x + w, y + h);
  c.lineTo(x, y + h);
  c.fillStyle = "rgb(232 89 12 / 0.14)";
  c.fill();
  const [ex, ey] = at(last);
  box(c, [ex - 15, ey - 15, 30, 30], 15, POINT);
  say(c, clicks[0].date, x, 584, 30, 520, SOFT);
  say(c, last.date, x + w, 584, 30, 520, SOFT, "right");
  say(c, "The 28 days before each date, Search Console", x, 632, 27, 460, SOFT);
});

/* Pacific Village Explorer: the map a village council drags through time. */
const village = screen(640, "#0d6f86", (c) => {
  const coast = (grow: number) => {
    c.beginPath();
    for (let k = 0; k <= 60; k++) {
      const a = (k / 60) * Math.PI * 2;
      const r = grow * (1 + 0.13 * Math.sin(a * 3 + 0.6) + 0.07 * Math.sin(a * 5 + 2));
      c.lineTo(470 + Math.cos(a) * r * 1.55, 222 + Math.sin(a) * r * 0.86);
    }
    c.closePath();
  };
  for (const [size, colour] of [[214, "#128aa3"], [184, "#f1d9a2"], [146, "#6fb584"], [96, "#4e9a6b"]] as const) {
    coast(size);
    c.fillStyle = colour;
    c.fill();
  }
  // What the water could reach.
  coast(158);
  c.strokeStyle = "#fff";
  c.lineWidth = 5;
  c.setLineDash([16, 14]);
  c.stroke();
  c.setLineDash([]);
  for (const [px, py] of [[400, 190], [452, 160], [520, 196], [476, 236], [560, 250]]) {
    box(c, [px, py, 34, 26], 4, "#fff");
    c.beginPath();
    c.moveTo(px - 6, py + 2);
    c.lineTo(px + 17, py - 18);
    c.lineTo(px + 40, py + 2);
    c.fillStyle = "#c9502b";
    c.fill();
  }
  box(c, [0, 440, WIDE, 200], 0, "#062f3c");
  box(c, [48, 488, 864, 12], 6, "#2b6272");
  box(c, [48, 488, 345, 12], 6, "#ffd27a");
  box(c, [373, 474, 40, 40], 20, "#fff");
  for (const [year, x, align] of [["2025", 48, "left"], ["2055", 393, "center"], ["2100", 912, "right"]] as const) mono(c, year, x, 556, 30, "#bfe3ea", align);
  say(c, "Drawn for this card. Drag the year on the real map", 48, 610, 27, 460, "#8fc0cb");
});

const PANES: Record<string, { scene?: string; colour: string; seen: ReturnType<typeof screen> }> = {
  experience: { colour: "#1c1512", seen: meeting },
  "p-metaplay": { scene: "/images/scenes/shelf.svg", colour: "#1d0d14", seen: attacks },
  "p-decision-guard": { scene: "/images/scenes/jira.svg", colour: "#dfe5ee", seen: ticket },
  "p-pathfinder": { scene: "/images/scenes/city.webp", colour: "#0f1b2d", seen: maps },
  "concurrent-video-player": { scene: "/images/scenes/film.svg", colour: "#14131f", seen: players },
  "portfolio-ai-assistant": { scene: "/images/scenes/pages.svg", colour: "#21130c", seen: chat },
  "p-adelaide-rising-stars": { scene: "/images/court/arena.webp", colour: "#12316f", seen: clicksUp },
  "pacific-village-explorer": { scene: "/images/scenes/sea.svg", colour: "#0a5872", seen: village },
};

const loud = (i: number, t: number) =>
  0.12 + 0.88 * Math.abs(Math.sin(i * 1.7 + t * 0.9) * Math.cos(i * 0.31 - t * 1.3));

export function paneFor(id: string, load: Load): Pane {
  const { scene, colour, seen } = PANES[id];
  if (scene) {
    const image = load(scene);
    return { ...seen, back: (c, w, h) => cover(c, image, w, h, colour) };
  }
  // Viemo Capital's work is private, so a voice stands in for a picture.
  return {
    ...seen,
    live: true,
    back(c, w, h, t) {
      c.fillStyle = colour;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#8f431c";
      const n = 34;
      for (let i = 0; i < n; i++) {
        const tall = h * 0.8 * loud(i, t);
        c.beginPath();
        c.roundRect((i + 0.25) * (w / n), (h - tall) / 2, (w / n) * 0.5, tall, w / n);
        c.fill();
      }
    },
  };
}
