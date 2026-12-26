import { useSyncExternalStore } from "react";

/* The page's sounds, each made here from noise and a few tones, and each its
   own: soft air for a panel and a longer wave of it for a section, a key switch
   for a press, bubbles for Aris, a run of notes for the menu, a door for a
   room, an old arcade machine for the squares, four taps and an opening for Work, a rush and a
   crowd for the court. Off until the visitor asks for them: many people open a
   portfolio at work. */
export type Kind = "step" | "section" | "press" | "aris" | "menu" | "room" | "squares" | "window" | "zoom" | "crowd";

const KEY = "sound";
let on = false;
let audio: AudioContext | null = null;
let out: AudioNode | null = null;
// When something with a sound of its own last played.
let own = 0;
const watchers = new Set<() => void>();
const watch = (w: () => void) => {
  if (!watchers.size)
    try {
      on = localStorage.getItem(KEY) === "on";
    } catch {}
  watchers.add(w);
  return () => void watchers.delete(w);
};
export const useSound = () => useSyncExternalStore(watch, () => on, () => false);
export function setSound(next: boolean) {
  on = next;
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {}
  watchers.forEach((w) => w());
  play("press");
}

const hisses = new WeakMap<BaseAudioContext, AudioBuffer>();
function hiss(ctx: BaseAudioContext) {
  let buffer = hisses.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    hisses.set(ctx, buffer);
  }
  return buffer;
}
/* Up to `loud` in `rise` seconds, and gone by `long`. */
function swell(ctx: BaseAudioContext, to: AudioNode, t: number, loud: number, rise: number, long: number) {
  const level = ctx.createGain();
  level.gain.setValueAtTime(0.0001, t);
  level.gain.exponentialRampToValueAtTime(loud, t + rise);
  level.gain.exponentialRampToValueAtTime(0.0001, t + long);
  level.connect(to);
  return level;
}
type Glide = [from: number, to: number];
function tone(ctx: BaseAudioContext, to: AudioNode, t: number, type: OscillatorType, [a, b]: Glide, loud: number, long: number, rise = 0.004) {
  const voice = ctx.createOscillator();
  voice.type = type;
  voice.frequency.setValueAtTime(a, t);
  voice.frequency.exponentialRampToValueAtTime(b, t + long);
  voice.connect(swell(ctx, to, t, loud, rise, long));
  voice.start(t);
  voice.stop(t + long + 0.02);
}
function air(ctx: BaseAudioContext, to: AudioNode, t: number, type: BiquadFilterType, path: number[], loud: number, long: number, rise: number, q = 0.9) {
  const noise = ctx.createBufferSource();
  const band = ctx.createBiquadFilter();
  noise.buffer = hiss(ctx);
  noise.loop = true;
  band.type = type;
  band.Q.value = q;
  path.forEach((hz, i) => (i ? band.frequency.exponentialRampToValueAtTime(hz, t + (long * i) / (path.length - 1)) : band.frequency.setValueAtTime(hz, t)));
  noise.connect(band).connect(swell(ctx, to, t, loud, rise, long));
  noise.start(t, Math.random() * 0.5);
  noise.stop(t + long + 0.02);
}

/* A small dry knock, like a wooden tile put down. */
function wood(ctx: BaseAudioContext, to: AudioNode, t: number, hz: number, loud: number) {
  tone(ctx, to, t, "triangle", [hz, hz * 0.72], loud, 0.045, 0.002);
  air(ctx, to, t, "bandpass", [hz * 3.2, hz * 2.4], loud * 1.5, 0.026, 0.002, 1.6);
}
/* One note of an old games machine: a narrow pulse, on and off at once. */
const shapes = new WeakMap<BaseAudioContext, PeriodicWave>();
function pulse(ctx: BaseAudioContext, to: AudioNode, t: number, hz: number, loud: number, long: number) {
  let shape = shapes.get(ctx);
  if (!shape) {
    // A pulse that is up for a quarter of its time, as its harmonics.
    const parts = Float32Array.from({ length: 24 }, (_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * 0.25) : 0));
    shape = ctx.createPeriodicWave(parts, new Float32Array(24));
    shapes.set(ctx, shape);
  }
  const voice = ctx.createOscillator();
  const level = ctx.createGain();
  voice.setPeriodicWave(shape);
  voice.frequency.setValueAtTime(hz, t);
  level.gain.setValueAtTime(0, t);
  level.gain.linearRampToValueAtTime(loud, t + 0.002);
  level.gain.setValueAtTime(loud, t + long * 0.6);
  level.gain.linearRampToValueAtTime(0, t + long);
  voice.connect(level).connect(to);
  voice.start(t);
  voice.stop(t + long + 0.01);
}
// Half steps above a low G: four chords, each climbing.
const ARCADE = [0, 4, 7, 12, 2, 5, 9, 14, 4, 7, 12, 16, 7, 12, 16, 19];
const NOTES = [392, 494, 587, 784, 988];
/* `by` is which way: on or back, open or shut. */
export function make(ctx: BaseAudioContext, to: AudioNode, kind: Kind, t: number, by = 1) {
  const fore = by > 0;
  const way = <T,>(list: T[]) => (fore ? list : [...list].reverse());
  if (kind === "step") {
    // A page turned on a soft desk. Air only: nothing in it to hum.
    air(ctx, to, t, "lowpass", way([380, 1050, 420]), 0.27, 0.4, 0.13, 0.3);
  } else if (kind === "section") {
    // The same, longer: a wave coming in and going out.
    air(ctx, to, t, "lowpass", way([260, 900, 300]), 0.32, 1.15, 0.45, 0.3);
  } else if (kind === "press") {
    // A key going down, and coming back up.
    air(ctx, to, t, "highpass", [4200, 5200], 0.1, 0.016, 0.001);
    tone(ctx, to, t, "triangle", [2300, 1500], 0.05, 0.022, 0.001);
    air(ctx, to, t + 0.062, "highpass", [6200, 7000], 0.045, 0.012, 0.001);
  } else if (kind === "aris") {
    // Two bubbles, up as he opens and down as he goes.
    const [one, two] = way<Glide>([[340, 610], [560, 1020]]);
    tone(ctx, to, t, "sine", fore ? one : [one[1], one[0]], 0.12, 0.13, 0.02);
    tone(ctx, to, t + 0.1, "sine", fore ? two : [two[1], two[0]], 0.11, 0.17, 0.02);
  } else if (kind === "menu") {
    // A note for each line of the menu, as it comes up.
    way(NOTES).forEach((hz, i) => {
      const at = t + (fore ? 0.12 + i * 0.055 : i * 0.032);
      tone(ctx, to, at, "triangle", [hz, hz * 0.998], 0.075, 0.24, 0.003);
      tone(ctx, to, at, "sine", [hz * 3, hz * 3], 0.014, 0.08, 0.002);
    });
  } else if (kind === "room") {
    air(ctx, to, t, "lowpass", way([300, 3400]), 0.24, 0.75, fore ? 0.5 : 0.08, 0.7);
    tone(ctx, to, t, "sine", way([130, 260]) as Glide, 0.05, 0.7, 0.2);
  } else if (kind === "window") {
    // A tap for each letter of the word, then the window opening.
    for (let i = 0; i < 4; i++) wood(ctx, to, t + 1.6 + i * 0.11, 300 + i * 34, 0.16);
    air(ctx, to, t + 2.1, "lowpass", [260, 1200, 420], 0.3, 1.15, 0.5, 0.3);
  } else if (kind === "zoom") {
    // Rushing down from the stands to the court, or back up.
    air(ctx, to, t, "bandpass", way([260, 1300]), 0.2, 0.7, fore ? 0.46 : 0.12, 0.8);
  } else if (kind === "crowd") {
    // The stands clap, all at their own time, over a low murmur.
    air(ctx, to, t, "lowpass", [300, 620, 320], 0.3, 1.05, 0.3, 0.3);
    for (let i = 0; i < 44; i++) {
      const at = Math.random() ** 0.8;
      const hz = 850 + Math.random() * 900;
      air(ctx, to, t + at * 0.95, "bandpass", [hz, hz * 0.8], 0.05 + 0.3 * Math.sin(Math.PI * at) * Math.random(), 0.03, 0.002, 1.3);
    }
  } else {
    // The squares: an arcade machine from the eighties. One thin voice runs up
    // a chord at a time as they fill the screen, and back down as they go,
    // ending on two notes, like a player landing.
    const cabinet = ctx.createBiquadFilter();
    cabinet.type = "lowpass";
    cabinet.frequency.value = 2600;
    cabinet.connect(to);
    const run = way(ARCADE);
    run.forEach((step, i) => {
      const hz = 196 * 2 ** (step / 12);
      pulse(ctx, cabinet, t + i * 0.044, hz, 0.075, 0.042);
    });
    if (!fore) {
      const end = t + run.length * 0.044;
      pulse(ctx, cabinet, end, 294, 0.08, 0.06);
      pulse(ctx, cabinet, end + 0.066, 392, 0.08, 0.13);
    }
  }
}

export function play(kind: Kind, by = 1) {
  if (!on) return;
  if (kind !== "press") own = performance.now();
  if (!audio) {
    audio = new AudioContext();
    // Many at once must never add up to something loud.
    const press = audio.createDynamicsCompressor();
    press.threshold.value = -20;
    press.connect(audio.destination);
    out = press;
  }
  const ready = () => make(audio!, out!, kind, audio!.currentTime + 0.005, by);
  if (audio.state === "running") ready();
  // A browser holds sound back until the first press on the page.
  else if (kind === "press") void audio.resume().then(ready);
  else void audio.resume();
}
/* A press has its click only if it set off nothing with a sound of its own. */
export function tap() {
  const at = performance.now();
  setTimeout(() => own < at - 5 && play("press"), 24);
}
