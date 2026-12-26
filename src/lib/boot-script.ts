import { OPENING_EVENT, STEP_QUERY, STEP_SCROLL } from "./step-mode.ts";

/* The opening, about three seconds, once a visit: Aris wakes on a pale
   screen, looks around, and grows until he is the whole screen; the page
   opens inside him, in his own shape, and he lands on the chat box.

   It is part of the page itself, sent as text in the head and never imported,
   so it needs no download and doesn't wait for React. That is what lets it
   start in the same frame the page is first painted, however slow the phone:
   the cover never waits for code that may not come. So it can use nothing
   from outside its own braces. It draws only in the `.opening` layer, whose
   insides React leaves alone (see opening.tsx). */
function opening() {
  const root = document.documentElement;
  const layer = document.querySelector<HTMLElement>(".opening");
  if (!layer || "boot" in root.dataset || window.scrollY > 4) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const find = (selector: string) => layer.querySelector<HTMLElement>(selector)!;
  const sheet = find(".opening-sheet");
  const wash = find(".opening-wash");
  const aris = find(".opening-aris");
  const cloud = find("svg");
  const eyes = layer.querySelectorAll("rect");
  const letters = find(".opening-name");

  const OUT = "cubic-bezier(0.25, 1, 0.5, 1)";
  const IN_OUT = "cubic-bezier(0.65, 0, 0.35, 1)";
  const skips = ["pointerdown", "touchstart", "wheel", "keydown"];
  const moves: Animation[] = [];
  let over = false;

  // Times in milliseconds. A single value moves on from wherever the last
  // move left off.
  function move(
    what: Iterable<Element>,
    to: PropertyIndexedKeyframes,
    delay: number,
    duration: number,
    easing = OUT,
    options: KeyframeAnimationOptions = {},
  ) {
    for (const el of what) {
      const m = el.animate(to, { delay, duration, easing, fill: "forwards", ...options });
      // Browsers drop a finished move once a later one covers the same
      // property, even when, like the glide's across and up, they add up.
      m.persist();
      moves.push(m);
    }
  }

  function finish() {
    if (over) return;
    over = true;
    moves.forEach((m) => m.cancel());
    letters.replaceChildren();
    letters.removeAttribute("style");
    sheet.removeAttribute("style");
    wash.removeAttribute("style");
    find("path").removeAttribute("style");
    delete root.dataset.boot;
    skips.forEach((type) => removeEventListener(type, skip, true));
    removeEventListener("resize", finish);
  }
  const rest = () => Promise.all(moves.map((m) => m.finished));

  /* Any touch, key or scroll ends it, and does nothing else: the rest of a
     wheel gesture is spent, and so is the click a press ends in. */
  function skip(e: Event) {
    if (e instanceof KeyboardEvent && (e.metaKey || e.ctrlKey || e.altKey)) return;
    // A finger's touchstart comes next, and cancelling that one cancels the
    // whole swipe.
    if (e instanceof PointerEvent && e.pointerType === "touch") return;
    if (e.cancelable) e.preventDefault();
    if (e instanceof WheelEvent) {
      // Goes on to step-scroll.ts, which reads a cancelled wheel as spent.
      const until = e.timeStamp + 600;
      const spend = (tail: WheelEvent) => {
        if (tail.timeStamp < until) tail.preventDefault();
        else removeEventListener("wheel", spend, true);
      };
      addEventListener("wheel", spend, { capture: true, passive: false });
    } else e.stopImmediatePropagation();
    if (e.type === "pointerdown" || e.type === "touchstart") {
      const swallow = (click: Event) => {
        click.preventDefault();
        click.stopImmediatePropagation();
      };
      addEventListener("click", swallow, { capture: true, once: true });
      addEventListener("pointerup", () => setTimeout(() => removeEventListener("click", swallow, true), 60), {
        once: true,
        capture: true,
      });
    }
    finish();
  }

  /* Each letter of the name on its own, exactly over the real one, kerning
     included. The heading itself is never touched: it only goes clear. */
  function spell(heading: HTMLElement) {
    const { font, letterSpacing } = getComputedStyle(heading);
    // The heading's own is clear while this plays.
    const { color } = getComputedStyle(heading.parentElement!);
    Object.assign(letters.style, { font, letterSpacing, color });
    const text = heading.firstChild!;
    const range = document.createRange();
    const placed: (() => void)[] = [];
    [...text.textContent!].forEach((letter, i) => {
      if (!letter.trim()) return;
      const span = document.createElement("span");
      span.textContent = letter;
      letters.append(span);
      placed.push(() => {
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const box = range.getBoundingClientRect();
        span.style.cssText = `left:${box.left}px;top:${box.top}px;line-height:${box.height}px`;
      });
    });
    const place = () => placed.forEach((put) => put());
    place();
    // On a slow phone the name's font can still arrive while they move. Safari
    // sends no loadingdone event for it.
    document.fonts.ready.then(place);
  }

  function wake() {
    // Opens his eyes, with a small stretch.
    move(eyes, { scale: "1 1" }, 500, 160);
    move([cloud], { scale: "0.98 1.05" }, 500, 160);
    move([cloud], { scale: "1 1" }, 660, 140);
    // Looks left, then right.
    move(eyes, { translate: "-22px -6px" }, 800, 200);
    move([cloud], { rotate: "-4deg" }, 800, 240);
    move(eyes, { translate: "22px -6px" }, 1140, 240, IN_OUT);
    move([cloud], { rotate: "4deg" }, 1140, 280, IN_OUT);
    // Smiles.
    move(eyes, { translate: "0 0", scale: "1 0.32" }, 1500, 180);
    move([cloud], { rotate: "0deg", scale: "1.05 0.93" }, 1500, 160);
    return rest();
  }

  /* His outline, `scale` times its drawn size, around a point. */
  const outline = find("path").getAttribute("d")!;
  const cloudAt = (x: number, y: number, scale: number) => {
    let across = false;
    return outline.replace(/-?[\d.]+/g, (n) =>
      ((across = !across) ? x + (Number(n) - 197.5) * scale : y + (Number(n) - 170) * scale).toFixed(1),
    );
  };

  /* He grows over the screen, and the page opens inside him a moment behind.
     Measured only now, so the fonts have had the first half to arrive. */
  function reveal() {
    if (over) return;
    spell(document.querySelector<HTMLElement>("#top h1")!);
    const from = aris.getBoundingClientRect();
    const to = document.querySelector("#hero-cloud")!.getBoundingClientRect();
    const [x, y] = [from.left + from.width / 2, from.top + from.height / 2];
    // A breath in, eyes wide, before he goes.
    move([cloud], { scale: "0.92 0.92" }, 0, 190);
    move(eyes, { scale: "1.1 1.1" }, 0, 190);
    move(eyes, { scale: "0 0" }, 300, 220, IN_OUT);
    // Then he is back, small, on the chat box.
    const small = to.width / from.width;
    const home = `calc(-50% + ${to.left - from.left}px) calc(-50% + ${to.top - from.top}px)`;
    move([aris], { translate: [home, home], scale: ["0", `${small}`] }, 1080, 620, "cubic-bezier(0.3, 1.7, 0.5, 1)");
    move(eyes, { scale: "1 1" }, 1100, 200);
    move([cloud], { scale: "1 1" }, 1000, 60);
    // The name, letter by letter, then the rest.
    const enter = { fill: "backwards" } as const;
    const hidden = { opacity: 0, filter: "blur(14px)", translate: "0 60%", scale: "0.86" };
    [...letters.children].forEach((el, i) => move([el], { ...hidden, offset: 0 }, 640 + i * 38, 800, OUT, enter));
    document
      .querySelectorAll("#top [data-enter]")
      .forEach((el, i) =>
        move([el], { opacity: 0, translate: "0 22px", filter: "blur(8px)", offset: 0 }, 900 + i * 65, 600, OUT, enter),
      );
    move(document.querySelectorAll(".nav"), { translate: "0 -160%", offset: 0 }, 980, 600, OUT, enter);
    move(document.querySelectorAll(".next-button"), { opacity: 0, offset: 0 }, 1200, 400, OUT, enter);

    const first = (from.width / 395) * 0.92;
    const full = Math.hypot(innerWidth, innerHeight) / 175;
    // Steady to the eye: each moment the same share bigger than the last.
    const size = (t: number, least: number) => {
      const c = Math.max(0, Math.min(1, t));
      return least * (full / least) ** (c < 0.5 ? 2 * c * c : 1 - (2 - 2 * c) ** 2 / 2);
    };
    const screen = `M0 0H${innerWidth}V${innerHeight}H0Z`;
    let start = 0;
    const open = (now: number) => {
      if (over) return;
      start ||= now;
      const ms = now - start;
      const hole = ms < 500 ? "" : cloudAt(x, y, size((ms - 500) / 840, 0.09));
      wash.style.visibility = ms < 170 ? "" : "visible";
      wash.style.clipPath = `path(evenodd, "${cloudAt(x, y, size((ms - 170) / 760, first))}${hole}")`;
      sheet.style.clipPath = `path(evenodd, "${screen}${hole}")`;
      find("path").style.opacity = ms >= 170 && ms < 1140 ? "0" : "";
      if (ms < 1350) requestAnimationFrame(open);
      else sheet.style.display = wash.style.display = "none";
    };
    requestAnimationFrame(open);
    return rest();
  }

  root.dataset.boot = "";
  // The click that asked for a replay is over before it can skip it.
  skips.forEach((type) => addEventListener(type, skip, { capture: true, passive: false }));
  addEventListener("resize", finish);
  // Whatever goes wrong, the page is uncovered.
  Promise.resolve().then(wake).then(reveal).then(finish, finish);
}

/* Runs in the head, before anything is painted. On the home page it marks the
   page as stepping, so the first paint already has the right layout, and
   starts the opening in the first frame that has something to show: never on
   a link into the page, and never later than that frame, over a page someone
   is already reading. */
export const bootScript = `(function () {
  var root = document.documentElement;
  var opening = ${opening.toString()};
  addEventListener("${OPENING_EVENT}", opening);
  if (location.pathname !== "/") return;
  // A link followed before the page is live, kept for step-scroll.ts.
  addEventListener("hashchange", function early(e) {
    if (root.dataset.early === "") removeEventListener("hashchange", early);
    // From the event: Next.js may have wiped the address by now.
    else root.dataset.early = new URL(e.newURL).hash;
  });
  if (${STEP_SCROLL} && matchMedia(${JSON.stringify(STEP_QUERY)}).matches) root.setAttribute("data-step", "");
  try {
    if (sessionStorage.getItem("opened")) return;
    sessionStorage.setItem("opened", "1");
  } catch (e) {
    return;
  }
  if (location.hash.length > 1) return;
  (function first() {
    // The layer comes first in the page, and only the stylesheet hides it:
    // until both are here, nothing has been painted.
    var layer = document.querySelector(".opening");
    if (layer && getComputedStyle(layer).display === "none") opening();
    else if (document.readyState !== "complete") requestAnimationFrame(first);
  })();
})();`;
