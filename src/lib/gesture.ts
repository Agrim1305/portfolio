/* Reads wheel events as gestures. A trackpad flick arrives as a hundred
   events that fade out over a second or more, and all of them are one
   gesture. Times are the events' own (event.timeStamp), never the handler's:
   a busy main thread delivers events late and merged, and by the handler's
   clock that looks like a pause and a second flick. */

// No wheel event for this long, and the next one is a new gesture.
const PAUSE_MS = 140;
// After this long it is one whatever its speed (see `merged`).
const LONG_PAUSE_MS = 320;
// How far a gesture travels before it counts, so a resting finger doesn't.
const THRESHOLD_PX = 8;
// Pushes add up while they come within this of each other, and one frame of
// them counts for no more than this, however hard a wheel is spun.
const PULL_MS = 700;
const PULL_MOST_PX = 120;
// Mouse wheels send whole notches this size or larger. A wheel kept turning
// moves on again this long after each landing.
const NOTCH_PX = 90;
const NOTCH_AGAIN_MS = 260;
// A swipe still pushing this long after landing, for this many events, goes
// on into the section it landed in.
const CARRY_ON_MS = 320;
const CARRY_ON_EVENTS = 6;

export type WheelState = {
  time: number;
  dir: number;
  /** The last event's size and gap, and the running averages of size and speed. */
  size: number;
  gap: number;
  avgSize: number;
  avgSpeed: number;
  travelled: number;
  steady: number;
  /** How far it has been pushed towards leaving a section, over several pushes. */
  pull: number;
  /** What this gesture has been used for so far. */
  used: "nothing" | "inner" | "step";
};

export const newWheelState = (): WheelState => ({
  time: -Infinity,
  dir: 0,
  size: 0,
  gap: Infinity,
  avgSize: 0,
  avgSpeed: 0,
  travelled: 0,
  steady: 0,
  pull: 0,
  used: "nothing",
});

export type WheelView = {
  /** A step is on its way and still early enough to hold everything back. */
  busy: boolean;
  /** Milliseconds since the last step landed; null while one is moving. */
  sinceLanding: number | null;
  /** The section can still scroll inside itself in this direction. */
  room: boolean;
  /** How far to push before it goes, if it takes more than a touch. */
  resist?: number;
};

/* What one wheel event should do: move a step, lean towards one, scroll
   inside the section, or nothing. Updates `s`. `time` is event.timeStamp, `delta` is in pixels. */
export function readWheel(s: WheelState, time: number, delta: number, view: WheelView): "step" | "lean" | "inner" | "hold" {
  const size = Math.abs(delta);
  const dir = Math.sign(delta);
  const gap = time - s.time;
  // Pixels per 60 Hz frame, so merged events read as their true speed. Over
  // two events: a busy Safari sends one, then the rest merged into another in
  // the same millisecond, and neither alone tells how fast the finger is.
  const [far, long] = s.gap > LONG_PAUSE_MS ? [size, gap] : [size + s.size, gap + s.gap];
  const speed = (far * 16) / Math.max(long, 4);

  // After a pause, one event about as fast as the gesture before it is that
  // gesture's events merged by a busy page, not a new one.
  const merged = gap <= LONG_PAUSE_MS && speed >= s.avgSpeed * 0.2;
  const paused = gap > PAUSE_MS && !merged;
  // A second flick over the tail of the first jumps in both size and speed.
  // Size alone jumps when events merge; speed alone when their times jitter.
  const jumped = size > s.avgSize * 1.6 + 10 && speed > s.avgSpeed * 1.6 + 10;
  const nextNotch =
    size >= NOTCH_PX &&
    Math.abs(size - s.size) <= size * 0.02 &&
    view.sinceLanding !== null &&
    view.sinceLanding > NOTCH_AGAIN_MS;

  if (dir !== s.dir || gap > PULL_MS) s.pull = 0;
  if (paused || dir !== s.dir || jumped || nextNotch) {
    s.used = "nothing";
    s.travelled = 0;
    s.steady = 0;
    s.avgSize = size;
    s.avgSpeed = gap > LONG_PAUSE_MS ? size : Math.min(size, speed);
  } else {
    // By time, not by event: about the last 45ms, however few events that is.
    const weight = 1 - Math.exp(-gap / 45);
    s.avgSize += (size - s.avgSize) * weight;
    s.avgSpeed += (speed - s.avgSpeed) * weight;
    s.steady = speed >= 5 && speed > s.avgSpeed * 0.95 ? s.steady + 1 : Math.max(0, s.steady - 1);
  }
  s.time = time;
  s.dir = dir;
  s.size = size;
  s.gap = gap;

  // One long unbroken swipe arrives, then keeps scrolling where it arrived.
  // Never a second step: only a new gesture leaves a section.
  if (
    s.used === "step" &&
    view.room &&
    view.sinceLanding !== null &&
    view.sinceLanding > CARRY_ON_MS &&
    s.steady > CARRY_ON_EVENTS
  ) {
    s.used = "inner";
  }

  if (view.busy) {
    s.used = "step";
    return "hold";
  }
  if (s.used === "step") return "hold";
  if (view.room && view.sinceLanding !== null) {
    s.used = "inner";
    return "inner";
  }
  // The section's edge holds the gesture that reached it.
  if (s.used === "inner") return "hold";

  s.travelled += size;
  if (s.travelled < THRESHOLD_PX) return "hold";
  if (view.resist) {
    // A busy page gets several frames' events merged into one: it counts for
    // all of them, or the same push would leave on a fast machine only.
    const frames = gap > PAUSE_MS ? 1 : Math.max(1, Math.round(gap / 16));
    s.pull += Math.min(PULL_MOST_PX * frames, size);
    if (s.pull < view.resist) return "lean";
  }
  s.pull = 0;
  s.used = "step";
  return "step";
}
