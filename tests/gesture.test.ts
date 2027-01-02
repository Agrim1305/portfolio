import assert from "node:assert/strict";
import { test } from "node:test";
import { newWheelState, readWheel } from "../src/lib/gesture.ts";
import { navLinks, sectionFor, sections } from "../src/lib/sections.ts";

type Event = [time: number, delta: number];
const STEP_MS = 860;

/* Plays events through the reader with a page around it: a step takes 860ms
   and holds input for the first 72% of its curve. `room` is how many pixels
   each section can scroll inside itself. */
function play(events: Event[], room = 0) {
  const s = newWheelState();
  let steps = 0;
  let inner = 0;
  let started = -Infinity;
  let left = 0;
  for (const [time, delta] of events) {
    const since = time - started;
    const moving = since < STEP_MS;
    if (!moving && steps && left === -1) left = room;
    const act = readWheel(s, time, delta, {
      busy: moving && since < STEP_MS * 0.72,
      sinceLanding: moving ? null : since - STEP_MS,
      room: !moving && left > 0,
    });
    if (act === "step") {
      steps++;
      started = time;
      left = -1;
    }
    if (act === "inner") {
      inner += Math.abs(delta);
      left = Math.max(0, left - Math.abs(delta));
    }
  }
  return { steps, inner };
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

// Recorded in WebKit on a busy machine: one event, then the rest of them merged
// into another in the same millisecond.
// prettier-ignore
const BUNCHED: Event[] = [[0, 6], [18, 28], [36, 80], [92, 150], [92, 391], [172, 182], [173, 651], [228, 145], [228, 396], [253, 121], [253, 115], [292, 110], [292, 105], [345, 100], [345, 187], [408, 87], [408, 239], [471, 73], [472, 198], [535, 60], [535, 166], [608, 50], [608, 138], [675, 42], [675, 149], [712, 33], [712, 32], [750, 30], [750, 29], [783, 28], [783, 26], [842, 25], [842, 69], [896, 21], [897, 57], [946, 17], [947, 33], [998, 15], [999, 28], [1051, 13], [1051, 25], [1102, 12], [1102, 32], [1160, 10], [1161, 18], [1208, 8], [1208, 16], [1266, 7], [1266, 20], [1324, 6], [1324, 12], [1387, 5]];

test("a flick a busy Safari hands over in pairs is still one step", () => {
  assert.equal(play(BUNCHED).steps, 1);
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
  const turning = Array.from({ length: 40 }, (_, i): Event => [i * 60, 100]);
  assert.equal(play(turning).steps, 3);
});

test("the same push leaves a section whether or not a busy page merges its events", () => {
  const counted = (events: Event[]) => {
    const s = newWheelState();
    return events.map(([t, d]) => readWheel(s, t, d, { busy: false, sinceLanding: 5000, room: false, resist: 460 }));
  };
  const hard = [30, 80, 120, 120, 100, 60, 30, 10].map((d, i): Event => [i * 16, d]);
  const light = [4, 14, 24, 14, 4].map((d, i): Event => [i * 16, d]);
  // The first event always arrives alone: there is nothing to merge it into.
  const busy = ([first, ...rest]: Event[], ms: number) => [first, ...merge(rest, ms)];
  for (const ms of [16, 32, 48, 64, 100]) {
    assert.ok(counted(busy(hard, ms)).includes("step"), `a real push, merged over ${ms}ms`);
    assert.ok(!counted(busy(light, ms)).includes("step"), `a light one, merged over ${ms}ms`);
  }
  assert.ok(!counted([[0, 2000]]).includes("step"), "one spin of a wheel, however hard");
});

test("turning back is a new gesture", () => {
  assert.equal(play([[0, 30], [16, 30], [900, 30], [916, -30], [932, -30]]).steps, 2);
});

test("old addresses still land, and every top bar name leads somewhere", () => {
  const to = (hash: string) => sectionFor(hash)?.id;
  assert.equal(to("#projects"), "work");
  assert.equal(to("#leadership"), "court");
  assert.equal(to("#google"), "mentorship");
  assert.equal(to("#story-retail"), "experience");
  assert.equal(to("#nowhere"), undefined);
  for (const { id } of navLinks) assert.equal(sectionFor(id)?.nav, id);
  assert.equal(new Set(sections.map((s) => s.id)).size, sections.length);
});
