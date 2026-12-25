/* How one scene opens over another, as a pure function of how far along it is.
   The scene's main visual comes up from the foot of the screen and grows into
   its place, a window opens out from it until it is the whole screen, and the
   words settle last. Drawn from `t` alone, so a finger can hold it anywhere
   and going back is the same picture in reverse. */

type Box = { left: number; top: number; right: number; bottom: number };

export type Scene = {
  page: HTMLElement;
  /** Null where the scene opens out of a card in the one above. */
  visual: HTMLElement | null;
  words: HTMLElement[];
  from: Box;
  place: Box;
};

const START_SCALE = 0.6;
const CORNER_PX = 26;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const between = (a: Box, b: Box, k: number): Box => ({
  left: mix(a.left, b.left, k),
  top: mix(a.top, b.top, k),
  right: mix(a.right, b.right, k),
  bottom: mix(a.bottom, b.bottom, k),
});

/* Measures a scene once, before it moves. `page` marks its visual with
   `data-visual`, or names the card it grows out of with `data-grow`. */
export function stageScene(page: HTMLElement): Scene {
  const screen = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
  const card = page.dataset.grow && document.querySelector(page.dataset.grow)?.getBoundingClientRect();
  if (card) {
    // Below the fold on a short screen, it opens from the edge nearest to it.
    const top = Math.min(card.top, screen.bottom - 40);
    const from = { left: card.left, top, right: card.right, bottom: Math.max(top + 40, Math.min(card.bottom, screen.bottom)) };
    return { page, visual: null, words: [page.firstElementChild as HTMLElement], from, place: screen };
  }
  const visual = page.querySelector<HTMLElement>("[data-visual]");
  const words: HTMLElement[] = [];
  for (let el = visual; el && el !== page; el = el.parentElement)
    for (const other of el.parentElement!.children) if (other !== el && other instanceof HTMLElement) words.push(other);
  words.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

  // Only the part of it on screen, from the page's own top.
  const top = page.getBoundingClientRect().top;
  const r = visual?.getBoundingClientRect();
  const place = r && {
    left: Math.max(0, r.left),
    top: Math.max(0, r.top - top),
    right: Math.min(screen.right, r.right),
    bottom: Math.min(screen.bottom, r.bottom - top),
  };
  if (!visual || !place || place.bottom - place.top < 8 || place.right - place.left < 8)
    return { page, visual: null, words, from: foot(screen, screen), place: screen };
  visual.style.transformOrigin = `${(place.left + place.right) / 2 - r!.left}px ${(place.top + place.bottom) / 2 - (r!.top - top)}px`;
  return { page, visual, words, from: foot(place, screen), place };
}

/* Where a visual starts: smaller, in the middle, just under the screen. */
function foot(place: Box, screen: Box): Box {
  const half = ((place.right - place.left) * START_SCALE) / 2;
  const middle = screen.right / 2;
  return {
    left: middle - half,
    top: screen.bottom,
    right: middle + half,
    bottom: screen.bottom + (place.bottom - place.top) * START_SCALE,
  };
}

export function drawScene({ page, visual, words, from, place }: Scene, t: number) {
  const come = clamp(t / 0.8);
  const open = clamp((t - 0.25) / 0.65);
  const box = between(from, place, come * (2 - come));
  const opening = between(box, { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }, open * open * (3 - 2 * open));
  const inset = [opening.top, window.innerWidth - opening.right, window.innerHeight - opening.bottom, opening.left];
  page.style.clipPath = `inset(${inset.map((n) => `${n}px`).join(" ")} round ${CORNER_PX * (1 - open)}px)`;
  if (visual) {
    const x = (box.left + box.right - place.left - place.right) / 2;
    const y = (box.top + box.bottom - place.top - place.bottom) / 2;
    visual.style.transition = "none";
    visual.style.transform = `translate(${x}px, ${y}px) scale(${(box.right - box.left) / (place.right - place.left)})`;
  }
  // Out of a card it fades in first, so what the card says doesn't blink out.
  // It has nothing to show on the way but its words, so they come sooner.
  if (!visual) page.style.opacity = `${clamp(t / 0.16)}`;
  const wait = visual ? 0.55 : 0.3;
  words.forEach((el, i) => {
    const settled = clamp((t - wait - Math.min(i, 4) * 0.04) / 0.28);
    el.style.transition = "none";
    el.style.opacity = `${settled}`;
    el.style.translate = `0 ${(1 - settled) * 22}px`;
  });
}

/* Leaves nothing behind: at rest a scene is only its own styles. */
export function clearScene({ page, visual, words }: Scene) {
  page.style.clipPath = page.style.opacity = "";
  if (visual) visual.style.transition = visual.style.transform = visual.style.transformOrigin = "";
  for (const el of words) el.style.transition = el.style.opacity = el.style.translate = "";
}
