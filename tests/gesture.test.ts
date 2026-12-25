import assert from "node:assert/strict";
import { test } from "node:test";
import { newWheelState, readWheel } from "../src/lib/gesture.ts";
import { navLinks, sectionFor, sections } from "../src/lib/sections.ts";

type Event = [time: number, delta: number];
const STEP_MS = 900;

/* Plays events through the reader with a page around it: a step takes 900ms
   and holds input for the first 72% of its curve. `room` is how many pixels
   each section can scroll inside itself, and `backs` counts moves turned round
   (which this page then lets finish). */
function play(events: Event[], room = 0) {
  const s = newWheelState();
  let steps = 0;
  let inner = 0;
  let backs = 0;
  let going = 0;
  let started = -Infinity;
  let left = 0;
  for (const [time, delta] of events) {
    const since = time - started;
    const moving = since < STEP_MS;
    if (!moving && steps && left === -1) left = room;
    const act = readWheel(s, time, delta, {
      busy: moving && since < STEP_MS * 0.72,
      going: moving ? going : 0,
      sinceLanding: moving ? null : since - STEP_MS,
      room: !moving && left > 0,
    });
    if (act === "back") {
      backs++;
      going = -going;
      started = time;
    }
    if (act === "step") {
      steps++;
      going = Math.sign(delta);
      started = time;
      left = -1;
    }
    if (act === "inner") {
      inner += Math.abs(delta);
      left = Math.max(0, left - Math.abs(delta));
    }
  }
  return { steps, inner, backs };
}

/* A trackpad flick: speeds up for a few frames, then fades for over a second. */
function flick(peak: number, start = 0, decay = 0.955): Event[] {
  const out: Event[] = [3, 14, 40, 75].map((d, i) => [start + i * 16, (d * peak) / 100]);
  for (let v = peak, t = start + 64; v > 0.6; v *= decay, t += 16) out.push([t, Math.max(1, Math.round(v))]);
  return out;
}
/* What a page busy for `ms` at a time gets: the same events, merged. */
function merge(events: Event[], ms: number): Event[] {
  const out: Event[] = [];
  let bucket = -1;
  for (const [t, d] of events) {
    const b = Math.floor(t / ms);
    if (b === bucket) out[out.length - 1] = [t, out[out.length - 1][1] + d];
    else out.push([t, d]);
    bucket = b;
  }
  return out;
}

test("a small gesture is one step, and a resting finger is none", () => {
  assert.equal(play([[0, 2], [16, 4], [32, 3], [48, 1]]).steps, 1);
  assert.equal(play([[0, 1], [16, 2], [32, 1]]).steps, 0);
});

test("a hard flick is one step however hard, and however busy the page", () => {
  for (const peak of [60, 150, 400, 900]) {
    for (const busy of [16, 50, 100, 200, 260]) {
      assert.equal(play(merge(flick(peak), busy)).steps, 1, `peak ${peak}, page busy ${busy}ms`);
    }
  }
});

test("timestamps that jitter don't split a flick", () => {
  const jittered = flick(300).map(([t, d], i): Event => [t + (i % 3) * 6, d]);
  assert.equal(play(jittered).steps, 1);
});

test("a second flick over the tail of the first is a second step", () => {
  const first = flick(200).filter(([t]) => t < 1000);
  assert.equal(play([...first, ...flick(200, 1010)]).steps, 2);
});

test("one long swipe arrives, scrolls inside the section, and stops at its edge", () => {
  const swipe = Array.from({ length: 300 }, (_, i): Event => [i * 16, 20 + (i % 3)]);
  const { steps, inner } = play(swipe, 900);
  assert.equal(steps, 1);
  assert.ok(inner >= 900, `scrolled ${inner}px inside`);
  assert.equal(play(swipe).steps, 1, "with nothing to scroll, it still moves one step only");
});

test("a flick that lands on a tall section doesn't scroll it", () => {
  assert.equal(play(flick(400), 900).inner, 0);
});

test("each mouse notch is a step, and a wheel kept turning keeps stepping", () => {
  assert.equal(play([[0, 100], [1200, 100], [2400, 100]]).steps, 3);
  const turning = Array.from({ length: 42 }, (_, i): Event => [i * 60, 100]);
  assert.equal(play(turning).steps, 3);
});

test("turning back is a new gesture", () => {
  assert.equal(play([[0, 30], [16, 30], [900, 30], [916, -30], [932, -30]]).steps, 2);
});

test("the other way while a step moves turns it round, once, and its tail does nothing more", () => {
  const down = flick(200).filter(([t]) => t < 300);
  const up = flick(200, 316).map(([t, d]): Event => [t, -d]);
  const { steps, backs } = play([...down, ...up]);
  assert.deepEqual([steps, backs], [1, 1]);
  assert.equal(play([[0, 30], [16, 30], [100, -1], [116, 30]]).backs, 0, "a wobble is not a turn");
});

test("old addresses still land, and every top bar name leads somewhere", () => {
  const to = (hash: string) => sectionFor(hash)?.id;
  assert.equal(to("#projects"), "p-decision-guard");
  assert.equal(to("#leadership"), "court");
  assert.equal(to("#google"), "mentorship");
  assert.equal(to("#story-retail"), "experience");
  assert.equal(to("#nowhere"), undefined);
  for (const { id } of navLinks) assert.equal(sectionFor(id)?.nav, id);
  assert.equal(new Set(sections.map((s) => s.id)).size, sections.length);
});
