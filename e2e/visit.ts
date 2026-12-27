import { expect, type Locator, type Page } from "@playwright/test";
import { roles } from "../src/lib/experience";
import { projects } from "../src/lib/projects";
import { leadProjects } from "../src/lib/sections";

/* A visitor who has already seen the opening and Aris's hello, which would
   otherwise sit over what a test clicks. Each has its own tests
   (opening.spec.ts, aris.spec.ts). */
export const returning = (page: Page) =>
  page.addInitScript(() => {
    sessionStorage.setItem("opened", "1");
    sessionStorage.setItem("hello", "1");
  });

/* The home page, once its scripts are listening. */
export async function home(page: Page) {
  await page.goto("/");
  await expect(page.locator("html[data-at]")).toHaveCount(1);
}

/* Waits until nothing inside is still sliding into place. On a slow machine a
   click can otherwise start on one thing and end on another, or make
   Playwright scroll the page to reach its target. */
export const settled = (target: Locator) =>
  target.evaluate(async (el) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished));
  });

const isChromium = (page: Page) => page.context().browser()!.browserType().name() === "chromium";

/* Safari on a Mac tabs past links and buttons unless Option is held. */
export const tabKey = (page: Page) => (!isChromium(page) && process.platform === "darwin" ? "Alt+Tab" : "Tab");

/* Presses a button that should get focus back later. Safari never focuses one
   for a click, so there it is pressed from the keyboard. */
export async function press(target: Locator) {
  if (isChromium(target.page())) return target.click();
  // Nothing can focus what isn't showing yet, and the key would go elsewhere.
  await expect(target).toBeVisible();
  await target.focus();
  await target.press("Enter");
}

/* The home page at one of its addresses, with that section or room on screen. */
export async function open(page: Page, id: string) {
  await page.goto(`/#${id}`);
  await expect(page.locator("html")).toHaveAttribute("data-at", id);
  // A room is still growing out of its window.
  for (const room of await page.locator(".room").all()) await expect.poll(() => room.evaluate((el) => el.style.clipPath), { timeout: 12_000 }).toBe("");
  return page.locator(`#${id}`);
}

/* Where the page is: the section, how many panels into it, and whether it is
   at rest there or caught between two places. A track starts where its section
   does (see measure() in step-scroll.ts). Two stretches have a name instead,
   for the page rests anywhere in them: the first screen giving way to Work, and
   Work closing after its last window. */
const place = (page: Page) =>
  page.evaluate(() => {
    const id = document.documentElement.dataset.at!;
    const section = document.getElementById(id);
    if (!section) return "not live yet";
    const track = section.closest<HTMLElement>(".track");
    if (!track) return `${id}, a room`;
    const high = window.innerHeight;
    const gone = -track.getBoundingClientRect().top;
    if (id === "top" && gone > 2) return "top, going";
    const past = gone - (Math.max(high, section.offsetHeight) - high);
    const turn = 0.52 * high;
    let turns = Number(track.dataset.turns ?? 1);
    let panel = Math.max(0, past / turn);
    if (id === "work") {
      // Under a finger its windows turn, and the page stays where it is.
      const byHand = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
      const last = byHand ? 0 : (turns - 1) * turn;
      if (past > last + 2) return past > last + 1.9 * high - 2 && past < last + 1.9 * high + 2 ? "work shut" : "work, closing";
      if (byHand && gone > -2) {
        panel = [...document.querySelectorAll("#work [data-card]")].findIndex((li) => li.hasAttribute("data-now"));
        turns = Infinity;
      }
    }
    const near = Math.round(panel);
    const whole = gone > -2 && Math.abs(panel - near) * turn < 2 && near < turns;
    return whole ? `${id} ${near}` : `between, near ${id} ${panel.toFixed(2)}`;
  });

/* At rest there, and still there once a gesture's tail has gone. */
export async function expectRest(page: Page, id: string, panel: number | "shut" = 0) {
  await expect.poll(() => place(page), { timeout: 8000 }).toBe(`${id} ${panel}`);
  await page.waitForTimeout(400);
  expect(await place(page)).toBe(`${id} ${panel}`);
}

/* A finger, as the browser hears it. Only Chromium lets a test press a real
   one; elsewhere the page gets the same events from a script. */
export async function drag(page: Page, from: [number, number], to: [number, number], ms = 160) {
  const steps = Math.max(2, Math.round(ms / 16));
  if (!isChromium(page)) {
    return page.evaluate(
      async ([from, to, steps]) => {
        const target = document.elementFromPoint(from[0], from[1])!;
        const send = (type: string, x?: number, y?: number) => {
          const pointer = { touchstart: "pointerdown", touchmove: "pointermove", touchend: "pointerup" }[type]!;
          target.dispatchEvent(
            new PointerEvent(pointer, { bubbles: true, cancelable: true, pointerType: "touch", isPrimary: true, clientX: x ?? to[0], clientY: y ?? to[1] }),
          );
          const e = new Event(type, { bubbles: true, cancelable: true });
          Object.defineProperty(e, "touches", { value: x === undefined ? [] : [{ clientX: x, clientY: y }] });
          Object.defineProperty(e, "changedTouches", { value: [{ clientX: x ?? to[0], clientY: y ?? to[1] }] });
          target.dispatchEvent(e);
        };
        send("touchstart", ...from);
        for (let i = 1; i <= steps; i++) {
          send("touchmove", from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps);
          await new Promise((r) => setTimeout(r, 16));
        }
        send("touchend");
      },
      [from, to, steps] as const,
    );
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= steps; i++) {
    const x = from[0] + ((to[0] - from[0]) * i) / steps;
    const y = from[1] + ((to[1] - from[1]) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    await new Promise((r) => setTimeout(r, 16));
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/* A trackpad, as the browser hears it: one event a frame. Timed here, not
   by the page, so a slow page gets them late, as it would for real. Each is
   stamped with the moment it was due: if this process stalls, the page must
   not see a pause no finger made. Only Chromium lets a test stamp a real one;
   elsewhere the page gets the same events from a script. */
export async function swipe(page: Page, deltas: number[]) {
  const { width, height } = page.viewportSize()!;
  const at = { x: width / 2, y: height / 2 };
  const cdp = isChromium(page) ? await page.context().newCDPSession(page) : null;
  // The page's own clock, for the stamps.
  const zero = cdp ? 0 : await page.evaluate(() => performance.now());
  const sent: Promise<unknown>[] = [];
  const start = Date.now();
  for (const [i, deltaY] of deltas.entries()) {
    const due = start + i * 16;
    if (due > Date.now()) await new Promise((r) => setTimeout(r, due - Date.now()));
    sent.push(
      cdp
        ? cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", ...at, deltaX: 0, deltaY, timestamp: due / 1000 })
        : page.evaluate(
            ([x, y, deltaY, stamp]) => {
              const e = new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY });
              Object.defineProperty(e, "timeStamp", { value: stamp });
              document.elementFromPoint(x, y)!.dispatchEvent(e);
            },
            [at.x, at.y, deltaY, zero + i * 16] as const,
          ),
    );
  }
  await Promise.all(sent);
}

/* A push of the trackpad: it speeds up for a few frames, then fades for over
   a second. */
export function flick(peak: number, dir = 1) {
  const out = [0.03, 0.14, 0.4, 0.75].map((s) => s * peak);
  for (let v = peak; v > 0.6; v *= 0.955) out.push(Math.max(1, v));
  return out.map((d) => Math.round(d) * dir || dir);
}

/* What is left of a stretch the page scrolls freely in, and the page moved to
   its end: a section taller than the screen, the first screen until Work has
   opened, and Work after its last window until it has shut. A push inside one
   scrolls it; only at its end does a push leave it. */
export async function readToEnd(page: Page, id: string, dir: 1 | -1 = 1) {
  const over = await page.evaluate(
    ([id, dir]) => {
      const high = window.innerHeight;
      const top = (of: string) => document.getElementById(of)!.closest(".track")!.getBoundingClientRect().top + window.scrollY;
      const stretch = () => {
        if (!("step" in document.documentElement.dataset)) return { from: 0, to: 0 };
        if (id === "top") return { from: 0, to: top("work") };
        // The section after it takes a screen to come.
        if (id === "work") return { from: Math.round(top("skills") - 2.9 * high), to: Math.round(top("skills") - high) };
        return { from: top(id), to: top(id) + document.getElementById(id)!.offsetHeight - high };
      };
      const { from, to } = stretch();
      if (to - from > 4) window.scrollTo({ top: dir > 0 ? to : from, behavior: "instant" });
      return to - from;
    },
    [id, dir] as const,
  );
  // A flick inside one may still be gliding.
  if (over > 4) await page.waitForTimeout(400);
}

/* From the first screen on to Work, by key. The page scrolls freely there until
   Work has opened, and five of these are more than it needs. */
export async function toWork(page: Page) {
  for (let i = 0; i < 5; i++) await page.keyboard.press("PageDown");
  await expect(page.locator("html")).toHaveAttribute("data-at", "work");
}

/* One push on or back, with whatever this visitor has. */
export async function push(page: Page, dir: 1 | -1, isMobile: boolean) {
  if (!isMobile) return swipe(page, [4, 14, 24, 14, 4].map((d) => d * dir));
  const { width, height } = page.viewportSize()!;
  // Clear of anything that slides by itself.
  await drag(page, [width - 14, height / 2 + 60 * dir], [width - 14, height / 2 - 60 * dir]);
}

/* Opens a story in its window the way a visitor does, from wherever its button
   is: a room, the wall, or for a role its own address. */
export async function openStory(page: Page, id: string) {
  const role = roles.find((r) => r.id === id);
  if (role) await page.goto(`/#story-${id}`);
  else if (leadProjects.some((p) => p.slug === id)) {
    const room = await open(page, `p-${id}`);
    await room.getByRole("link", { name: /^How I built it/ }).click();
  } else {
    await open(page, "work");
    // Its window can be further along the wall: the click is what counts here.
    await page.locator(`#work [data-expand="${id}"]`).evaluate((a: HTMLElement) => a.click());
  }
  const story = page.locator("dialog.story-window[open]");
  await expect(story.locator(`[data-story="${id}"]`)).toBeVisible();
  return story;
}
export const STORIES = ["internship", "president", "coaching", ...projects.map((p) => p.slug)];
