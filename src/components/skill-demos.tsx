"use client";

import { useEffect, useRef, useState } from "react";
import { Choices } from "@/components/demo-parts";

/* The five charts of "What I can do". Nothing in them is typed in by hand or
   taken from a project: each is worked out here, as the visitor watches. */

const whole = new Intl.NumberFormat("en-AU");
type Row = { name: string; at: number; shown: string; point?: boolean };

/* Bars from zero, longest first or not, with the number beside each. */
function Bars({ rows }: { rows: Row[] }) {
  return (
    <dl className="plot">
      {rows.map(({ name, at, shown, point }) => (
        <div key={name} data-point={point || undefined}>
          <dt>{name}</dt>
          <dd>
            <i aria-hidden style={{ "--at": Math.max(0, Math.min(1, at)) } as React.CSSProperties} />
            <span>{shown}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ---- Backend: how the cost of a search grows ---- */

/* The most looks a halving search can need, counted by running one. */
function halving(n: number) {
  let looks = 0;
  for (let left = n; left > 0; left = Math.floor(left / 2)) looks++;
  return looks;
}
function Search() {
  const [power, setPower] = useState(5);
  const n = Math.round(10 ** power);
  const looks = halving(n);
  return (
    <>
      <label className="plot-range">
        Names in the list: {whole.format(n)}
        <input type="range" min={1} max={6} step={0.1} value={power} onChange={(e) => setPower(Number(e.target.value))} />
      </label>
      <Bars
        rows={[
          { name: "Looking one by one", at: 1, shown: `${whole.format(n)} looks` },
          { name: "Halving the list each time", at: looks / n, shown: `${looks} looks`, point: true },
        ]}
      />
      <p className="plot-so" role="status">
        The same answer, with {whole.format(Math.max(1, Math.round(n / looks)))} times less work.
      </p>
      <p className="plot-how">For engineers: worst case, O(n) against O(log n) on a sorted list.</p>
    </>
  );
}

/* ---- Distributed systems: what a second server buys ---- */

const YEAR = 365 * 24;
const hours = (h: number) => (h >= 10 ? `${Math.round(h)} hours` : h >= 1 ? `${h.toFixed(1)} hours` : h * 60 >= 1 ? `${Math.round(h * 60)} minutes` : `${Math.max(1, Math.round(h * 3600))} seconds`);
function Spares() {
  const [down, setDown] = useState(2);
  const off = [1, 2, 3].map((n) => (down / 100) ** n * YEAR);
  return (
    <>
      <label className="plot-range">
        Each server is down {down}% of the time
        <input type="range" min={0.5} max={5} step={0.5} value={down} onChange={(e) => setDown(Number(e.target.value))} />
      </label>
      <Bars
        rows={["One server", "Two, sharing the work", "Three"].map((name, i) => ({
          name,
          at: off[i] / (0.05 * YEAR),
          shown: hours(off[i]),
          point: i === 1,
        }))}
      />
      <p className="plot-so" role="status">
        A second server turns {hours(off[0])} offline into {hours(off[1])}.
      </p>
      <p className="plot-how">
        For engineers: p to the power n, if they fail separately. A shared database or a bad release breaks that
        rule.
      </p>
    </>
  );
}

/* ---- AI engineering: find the fact first, or say you don't know ---- */

const NOTES = [
  "Open Monday to Saturday, 9 to 6. Closed on Sunday.",
  "Borrow up to ten books for three weeks.",
  "Dogs are welcome on a lead.",
  "Study rooms are free to book for two hours.",
];
const ASKED = [
  { q: "Open on Sunday?", a: "No, closed on Sunday." },
  { q: "Can I bring a dog?", a: "Yes, on a lead." },
  { q: "Wifi password?", a: "I don’t know. It is not in my notes." },
];
// Below this, a note is not close enough to answer from.
const ENOUGH = 0.4;
const SKIP = new Set("a an and are be bring can do for i in is it my of on the to up what when you your".split(" "));
const terms = (text: string) =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((w) => !SKIP.has(w)).map((w) => w.replace(/s$/, ""));
/* How much of the question a note covers, with rarer words worth more. */
function match(question: string, note: string) {
  const weight = (w: string) => Math.log(1 + NOTES.length / (0.5 + NOTES.filter((n) => terms(n).includes(w)).length));
  const words = [...new Set(terms(question))];
  const sum = (list: string[]) => list.reduce((all, w) => all + weight(w), 0);
  const there = new Set(terms(note));
  return sum(words.filter((w) => there.has(w))) / sum(words);
}
function Answers() {
  const [at, setAt] = useState(0);
  const scores = NOTES.map((n) => match(ASKED[at].q, n));
  const best = scores.indexOf(Math.max(...scores));
  const known = scores[best] >= ENOUGH;
  return (
    <>
      <Choices label="Questions" names={ASKED.map(({ q }) => q)} chosen={at} onChoose={setAt} className="try-buttons" />
      <Bars
        rows={NOTES.map((name, i) => ({ name, at: scores[i], shown: `${Math.round(scores[i] * 100)}%`, point: known && i === best }))}
      />
      <p className="plot-so" role="status">
        {known ? ASKED[at].a : ASKED[2].a}
      </p>
      <p className="plot-how">
        For engineers: weighted word overlap, with a floor of {ENOUGH * 100}%. Under it, no answer. The notes are made up,
        and no AI model runs here.
      </p>
    </>
  );
}

/* ---- Testing: a thousand random cases, not one good one ---- */

const MANY = 1000;
const split = {
  /** Everyone pays a rounded share. The cents don't always add up. */
  simple: (cents: number, people: number) => Array.from({ length: people }, () => Math.round(cents / people)),
  /** The spare cents go to the first few. */
  careful: (cents: number, people: number) =>
    Array.from({ length: people }, (_, i) => Math.floor(cents / people) + (i < cents % people ? 1 : 0)),
};
const run = (how: keyof typeof split) =>
  Array.from({ length: MANY }, () => {
    const cents = 100 + Math.floor(Math.random() * 20000);
    const shares = split[how](cents, 2 + Math.floor(Math.random() * 7));
    return shares.reduce((a, b) => a + b, 0) === cents;
  });
function Bills() {
  const [how, setHow] = useState<keyof typeof split>("simple");
  const [right, setRight] = useState<boolean[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const wrong = right.filter((ok) => !ok).length;
  // Random, so only once there is a visitor to run it for.
  useEffect(() => {
    const first = setTimeout(() => setRight(run("simple")));
    return () => clearTimeout(first);
  }, []);
  useEffect(() => {
    const c = canvas.current!.getContext("2d")!;
    canvas.current!.width = 1000;
    canvas.current!.height = 320;
    right.forEach((ok, i) => {
      c.fillStyle = ok ? "#44464f" : "#ff7d39";
      c.beginPath();
      c.roundRect((i % 62) * 16.1 + 2, Math.floor(i / 62) * 18.6 + 2, 11.5, 11.5, 3);
      c.fill();
    });
  }, [right]);
  function show(next: keyof typeof split) {
    setHow(next);
    setRight(run(next));
  }
  return (
    <>
      <Choices
        label="Which version"
        names={["Simple version", "Careful version"]}
        chosen={how === "simple" ? 0 : 1}
        onChoose={(i) => show(i ? "careful" : "simple")}
        className="try-buttons"
      />
      <canvas ref={canvas} className="plot-grid" aria-hidden />
      <p className="plot-so" role="status">
        {right.length
          ? wrong
            ? `${wrong} of 1,000 bills are out by a cent or more. A bill that splits evenly would have hidden it.`
            : "All 1,000 add up, to the cent."
          : ""}
      </p>
      <p className="plot-how">
        For engineers: a property test, run in your browser now. The shares must sum to the total. Orange is a failure.
      </p>
    </>
  );
}

/* ---- Front end: this very page, on the visitor's own device ---- */

type Load = { first?: number; main?: number; moved: number };
/* "Good" is Google's own line for each (web.dev/articles/vitals). */
const GOOD = { first: 1800, main: 2500, moved: 0.1 };
function Vitals() {
  const [load, setLoad] = useState<Load>({ moved: 0 });
  useEffect(() => {
    const watch = (type: string, use: (entry: PerformanceEntry) => void) => {
      try {
        const o = new PerformanceObserver((list) => list.getEntries().forEach(use));
        o.observe({ type, buffered: true });
        return o;
      } catch {
        return null;
      }
    };
    const all = [
      watch("paint", (e) => e.name === "first-contentful-paint" && setLoad((l) => ({ ...l, first: e.startTime }))),
      watch("largest-contentful-paint", (e) => setLoad((l) => ({ ...l, main: e.startTime }))),
      watch("layout-shift", (e) => {
        const { value, hadRecentInput } = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
        // As it loads, not from scrolling later.
        if (!hadRecentInput && e.startTime < 5000) setLoad((l) => ({ ...l, moved: l.moved + value }));
      }),
    ];
    return () => all.forEach((o) => o?.disconnect());
  }, []);
  const seconds = (ms?: number) => (ms === undefined ? "Not shared by this browser" : `${(ms / 1000).toFixed(2)} s`);
  const rows = [
    { name: "First words on screen", at: (load.first ?? 0) / GOOD.first, shown: seconds(load.first), limit: "1.8 s" },
    { name: "Main content on screen", at: (load.main ?? 0) / GOOD.main, shown: seconds(load.main), limit: "2.5 s" },
    { name: "How much the page jumped about", at: load.moved / GOOD.moved, shown: load.moved.toFixed(2), limit: "0.10" },
  ];
  const good = rows.every((r) => r.at <= 1);
  return (
    <>
      <dl className="plot">
        {rows.map((r) => (
          <div key={r.name} data-point>
            <dt>
              {r.name}. Good is under {r.limit}
            </dt>
            <dd>
              <span className="plot-track" aria-hidden>
                <i style={{ "--at": Math.min(1, r.at * 0.8) } as React.CSSProperties} />
              </span>
              <span>{r.shown}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="plot-so">
        {good ? "All inside the white line, on your device, just now." : "Over the white line is slower than Google calls good."}
      </p>
      <p className="plot-how">For engineers: FCP, LCP and CLS, read from your browser. Nothing is sent anywhere.</p>
    </>
  );
}

/* In the order of SKILLS (lib/skills.ts). */
export const DEMOS = [Search, Spares, Answers, Bills, Vitals];
