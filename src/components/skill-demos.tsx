"use client";

import { useEffect, useRef, useState } from "react";
import { arisReacts } from "@/components/cloud";
import { Choices } from "@/components/demo-parts";
import { runTool } from "@/lib/aris-tools";
import type { Mark } from "@/lib/blind-test";
import { COLUMNS, FINISH, findWay, ROWS, START } from "@/lib/grid-search";
import { PACE } from "@/lib/pace";
import { useRow } from "@/lib/row";

const wait = (ms: number) =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? Promise.resolve() : new Promise((r) => setTimeout(r, ms));

const PROJECTS = [
  ["Decision Guard", "#0c66e4"],
  ["MetaPlay", "#c93f58"],
  ["Pathfinder", "#2c5fb8"],
  ["Rising Stars", "#12316f"],
  ["Aris", "#a84a18"],
  ["Pacific", "#0a6f8c"],
];

/* A native sideways scroller (see row.ts). */
function SnapRow() {
  const { ref, ends, step } = useRow();
  return (
    <>
      <p>Drag it, swipe it, or use the arrows. It always rests on a card.</p>
      <div
        ref={ref}
        className="snap-row"
        tabIndex={0}
        role="region"
        aria-label="A row of cards that snaps into place"
        onKeyDown={(e) => {
          const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!by) return;
          e.preventDefault();
          step(by);
        }}
      >
        {PROJECTS.map(([name, colour]) => (
          <div key={name} data-stop style={{ background: colour }}>
            {name}
          </div>
        ))}
      </div>
      <div className="try-buttons">
        <button type="button" onClick={() => step(-1)} disabled={ends.start}>
          Back
        </button>
        <button type="button" onClick={() => step(1)} disabled={ends.end}>
          Next
        </button>
      </div>
    </>
  );
}

const REQUESTS = [
  { name: "Open MetaPlay", tool: "open_case_study", slug: "metaplay" },
  { name: "Open evil.example", tool: "open_case_study", slug: "https://evil.example" },
  { name: "Delete the site", tool: "delete_site", slug: "metaplay" },
];

/* The check Aris's own requests go through (lib/aris-tools.ts). */
function ToolCheck() {
  const [at, setAt] = useState(1);
  const { tool, slug } = REQUESTS[at];
  const { action, content } = runTool(tool, { slug });
  return (
    <>
      <p>The AI can ask to open a page. My code decides.</p>
      <Choices label="What the AI asks" names={REQUESTS.map((r) => r.name)} chosen={at} onChoose={setAt} className="try-buttons" />
      <div role="status">
        <dl className="try-answer">
        <div>
          <dt>The AI asks</dt>
          <dd>{`${tool}("${slug}")`}</dd>
        </div>
        <div data-ok={Boolean(action)}>
          <dt>{action ? "My code allows it, and builds the link" : "My code refuses"}</dt>
          <dd>{action?.action === "open" ? action.url : content}</dd>
        </div>
      </dl>
      </div>
    </>
  );
}

const FIRST_WALLS = [4, 5, 6].map((y) => y * COLUMNS + 8).concat([1, 2, 3, 4].map((y) => y * COLUMNS + 12));

function Grid() {
  const [walls, setWalls] = useState<ReadonlySet<number>>(() => new Set(FIRST_WALLS));
  const canvas = useRef<HTMLCanvasElement>(null);
  // Whether this stroke builds walls or takes them down; null between strokes.
  const building = useRef<boolean | null>(null);
  const { way, checked } = findWay(walls);

  useEffect(() => {
    const el = canvas.current!;
    const draw = () => {
      const scale = window.devicePixelRatio || 1;
      const size = el.clientWidth / COLUMNS;
      el.width = el.clientWidth * scale;
      el.height = size * ROWS * scale;
      const ctx = el.getContext("2d")!;
      ctx.scale(scale, scale);
      const { way, checked } = findWay(walls);
      const route = new Set(way);
      for (let n = 0; n < COLUMNS * ROWS; n++) {
        ctx.fillStyle =
          n === START ? "#5fd08c"
          : n === FINISH ? "#ff6a2b"
          : walls.has(n) ? "#e8eefb"
          : route.has(n) ? "#5aa6ff"
          : checked.has(n) ? "#27406f"
          : "#18233b";
        ctx.beginPath();
        ctx.roundRect((n % COLUMNS) * size + 1.5, Math.floor(n / COLUMNS) * size + 1.5, size - 3, size - 3, 3);
        ctx.fill();
      }
    };
    const watch = new ResizeObserver(draw);
    watch.observe(el);
    return () => watch.disconnect();
  }, [walls]);

  function stroke(e: React.PointerEvent<HTMLCanvasElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - box.left) / box.width) * COLUMNS);
    const y = Math.floor(((e.clientY - box.top) / box.height) * ROWS);
    const n = y * COLUMNS + x;
    if (x < 0 || y < 0 || x >= COLUMNS || y >= ROWS || n === START || n === FINISH) return;
    building.current ??= !walls.has(n);
    const build = building.current;
    setWalls((old) => {
      if (old.has(n) === build) return old;
      const next = new Set(old);
      if (build) next.add(n);
      else next.delete(n);
      return next;
    });
  }
  const done = () => {
    building.current = null;
  };

  return (
    <>
      <p>Draw a wall across the grid. It finds a new way at once.</p>
      <canvas
        ref={canvas}
        role="img"
        aria-label="A grid with a start, a finish, walls, and the shortest way between them"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          stroke(e);
        }}
        onPointerMove={(e) => building.current !== null && stroke(e)}
        onPointerUp={done}
        onPointerCancel={done}
        // A finger here draws; it doesn't turn the page.
        onTouchStart={(e) => e.stopPropagation()}
      />
      <div className="try-buttons">
        {/* Drawing without a pointer: a wall in the middle of the way. */}
        <button
          type="button"
          disabled={way.length < 3}
          onClick={() => setWalls(new Set([...walls, way[Math.floor(way.length / 2)]]))}
        >
          Block the way
        </button>
        <button type="button" onClick={() => setWalls(new Set())}>
          Clear the walls
        </button>
        <span role="status">
          {way.length ? `${way.length - 1} steps. ${checked.size} squares checked.` : "No way through."}
        </span>
      </div>
    </>
  );
}

function StartServer() {
  const [on, setOn] = useState(true);
  const [starts, setStarts] = useState(0);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (!starts) return;
    let live = true;
    wait(PACE.database).then(() => {
      if (!live) return;
      setChecking(false);
      arisReacts(on ? "yes" : "no");
    });
    return () => {
      live = false;
    };
  }, [starts, on]);
  const start = () => {
    setChecking(true);
    setStarts(starts + 1);
  };

  return (
    <>
      <p>Switch the database off, then start the server.</p>
      <div className="try-buttons">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Database"
          onClick={() => {
            setOn(!on);
            start();
          }}
        >
          Database: {on ? "on" : "off"}
        </button>
        <button type="button" onClick={start}>
          Start the server
        </button>
      </div>
      <div role="status">
        <dl className="try-answer">
        <div>
          <dt>Before opening the doors</dt>
          <dd>Can I reach the database?</dd>
        </div>
        <div data-ok={checking ? undefined : on}>
          <dt>{checking ? "Checking" : on ? "Yes. Visitors can come in." : "No. It stops, and tells me why."}</dt>
          <dd>{checking ? "One moment" : on ? "Connected to Postgres" : "Connection test failed. Exit 1"}</dd>
        </div>
      </dl>
      </div>
    </>
  );
}

function BlindTest() {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [result, setResult] = useState<{ right: number; warnings: number; conflicts: number }>();
  const [state, setState] = useState<"ready" | "running" | "failed">("ready");
  const run = useRef(0);
  useEffect(() => () => void run.current++, []);

  async function start() {
    const mine = ++run.current;
    setState("running");
    setMarks([]);
    setResult(undefined);
    try {
      // The engine and its tickets come with the first run.
      const { tickets, markTicket, score } = await import("@/lib/blind-test");
      const done: Mark[] = [];
      for (const ticket of tickets) {
        if (mine !== run.current) return;
        done.push(markTicket(ticket));
        setMarks([...done]);
        await wait(PACE.blind);
      }
      if (mine !== run.current) return;
      setResult(score(done));
      arisReacts("yes");
      setState("ready");
    } catch {
      if (mine === run.current) setState("failed");
    }
  }

  return (
    <>
      <p>Run Decision Guard’s blind test here: 30 tickets I did not write, checked by the real engine.</p>
      <div className="try-buttons">
        <button type="button" onClick={start}>
          {state === "running" ? "Start again" : result ? "Run it again" : "Run the test"}
        </button>
      </div>
      <div className="blind" aria-hidden>
        {Array.from({ length: 30 }, (_, i) => (
          <i key={i} data-mark={marks[i]} />
        ))}
      </div>
      <p role="status" className="blind-result">
        {result ? (
          <>
            <b>
              {result.right} of {result.warnings} warnings were right.
            </b>{" "}
            It caught {result.right} of {result.conflicts} real conflicts.
          </>
        ) : state === "failed" ? (
          "The test didn’t load. Check your connection and try again."
        ) : state === "running" ? (
          "Reading each ticket, one at a time."
        ) : (
          "Nothing is recorded in advance. Your browser does the work."
        )}
      </p>
      <p className="blind-key">
        <i data-mark="right" /> right <i data-mark="wrong" /> wrong <i data-mark="missed" /> missed{" "}
        <i data-mark="quiet" /> rightly quiet
      </p>
    </>
  );
}

/* In the order of SKILLS (lib/skills.ts). */
export const DEMOS = [SnapRow, ToolCheck, Grid, StartServer, BlindTest];
