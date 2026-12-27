import { expect, test, type Page } from "@playwright/test";
import { rooms, sections } from "../src/lib/sections";
import { drag, expectRest, flick, home, leave, open, push, readToEnd, returning, swipe, tabKey } from "./visit";

/* The page of screens, driven with real input: wheel, touch and key events
   sent through the browser, not calls into the page. */

// The page itself, in order. The rooms open over Work (see rooms.spec.ts).
const ids = sections.filter((s) => !s.room).map((s) => s.id);
test.beforeEach(({ page }) => returning(page));

const at = (page: Page) => page.evaluate(() => document.documentElement.dataset.at);
/* How many panels the scroll turns a section through. Work's wall is one page
   until its windows are drawn, and stays one where they can't be. */
async function turnsOf(page: Page, id: string) {
  if (id === "work") await page.locator("#work[data-drawn]").waitFor({ timeout: 4000 }).catch(() => {});
  return page.locator(`#${id}`).evaluate((el) => {
    if (el.id === "work" && !el.hasAttribute("data-drawn")) return 1;
    return Number(el.closest<HTMLElement>(".track")!.dataset.turns ?? 1);
  });
}
/* The Google section, which has the most to read below its screen: how much. */
async function google(page: Page) {
  const over = await page.locator("#mentorship").evaluate((el: HTMLElement) => el.offsetHeight - window.innerHeight);
  expect(over, "it is taller than the screen").toBeGreaterThan(300);
  return over;
}
/* How far down inside a tall section the screen is. */
const inside = (page: Page, id: string) =>
  page.locator(`#${id}`).evaluate((el) => Math.round(-el.closest(".track")!.getBoundingClientRect().top));

test.describe("one push is one step", () => {
  test("on through every section and every panel, in order, and it stops at the end", async ({ page, isMobile }) => {
    test.setTimeout(150_000);
    await home(page);
    const seen: string[] = [];
    for (const id of ids) {
      const turns = await turnsOf(page, id);
      for (let panel = 0; panel < turns; panel++) {
        await expectRest(page, id, panel);
        seen.push(`${id} ${panel}`);
        if (!panel) await readToEnd(page, id);
        await (panel === turns - 1 ? leave : push)(page, 1, isMobile);
      }
    }
    // Skills and How I work have five, Built on court four, and Work eight windows.
    const drawn = await page.locator("#work[data-drawn]").count();
    const panels: Record<string, number> = { work: drawn ? 8 : 1, skills: 5, court: 4, how: 5 };
    expect(seen).toEqual(ids.flatMap((id) => Array.from({ length: panels[id] ?? 1 }, (_, panel) => `${id} ${panel}`)));
    await expectRest(page, "contact");
  });

  test("and back through all of them to the first screen", async ({ page, isMobile }) => {
    test.setTimeout(150_000);
    await open(page, "contact");
    for (const id of ids.toReversed()) {
      await expect(page.locator("html")).toHaveAttribute("data-at", id, { timeout: 8000 });
      const turns = await turnsOf(page, id);
      for (let panel = turns - 1; panel >= 0; panel--) {
        await expectRest(page, id, panel);
        if (!panel) await readToEnd(page, id, -1);
        await (panel ? push : leave)(page, -1, isMobile);
      }
    }
    await expectRest(page, "top");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
});

test.describe("the way into Work", () => {
  /* How far the first screen's squares are open, to 2. */
  const portal = (page: Page) => page.locator("#top").evaluate((el) => Number(el.style.getPropertyValue("--portal")));
  /* Every place the page has been, and when, frame by frame. */
  type Trail = { y: number; at: number }[];
  const trail = (page: Page) =>
    page.evaluate(() => {
      const w = window as unknown as { trail: Trail };
      w.trail = [];
      (function look() {
        w.trail.push({ y: window.scrollY, at: performance.now() });
        requestAnimationFrame(look);
      })();
    });
  const been = (page: Page) => page.evaluate(() => (window as unknown as { trail: Trail }).trail);
  const furthest = async (page: Page) => Math.max(...(await been(page)).map(({ y }) => y));

  test("a light push on the first screen leans on it, and it settles back", async ({ page, isMobile }) => {
    await home(page);
    await trail(page);
    const { width, height } = page.viewportSize()!;
    if (isMobile) await drag(page, [width - 14, height * 0.6], [width - 14, height * 0.6 - 40], 400);
    else {
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, 100);
    }
    await expect.poll(() => furthest(page), "it gives a little").toBeGreaterThan(4);
    await expect.poll(() => page.evaluate(() => window.scrollY), "and goes back").toBe(0);
    await expectRest(page, "top");
    expect(await furthest(page)).toBeLessThan(height * 0.1);
  });

  test("a real push opens Work, and plays to the end by itself without standing still", async ({ page, isMobile }) => {
    await home(page);
    await trail(page);
    if (isMobile) await leave(page, 1, true);
    else {
      // Three notches of a mouse wheel.
      await page.mouse.move(700, 400);
      for (let i = 0; i < 3; i++) await page.mouse.wheel(0, 100);
    }
    await expect.poll(() => portal(page), "the squares open").toBeGreaterThan(0);
    await expect(page.locator("html")).toHaveAttribute("data-window", "");
    // Nothing more is pushed.
    await expectRest(page, "work");
    expect(await portal(page)).toBe(2);
    await expect(page.locator("html")).not.toHaveAttribute("data-window");
    const all = await been(page);
    const end = all.at(-1)!.y;
    const moving = all.slice(all.findIndex(({ y }) => y > page.viewportSize()!.height * 0.15), all.findIndex(({ y }) => y > end - 20));
    expect(moving.length).toBeGreaterThan(3);
    // The longest it was drawn in one place.
    const rested = moving.map(({ y, at }) => at - moving.find((other) => other.y === y)!.at);
    expect(Math.max(...rested)).toBeLessThan(150);
  });

  test("a push the other way, halfway through, turns it back", async ({ page, isMobile }) => {
    await home(page);
    await leave(page, 1, isMobile);
    await expect.poll(() => portal(page), { intervals: [30] }).toBeGreaterThan(0.2);
    await push(page, -1, isMobile);
    expect(await portal(page), "before it was all open").toBeLessThan(2);
    await expectRest(page, "top");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await portal(page)).toBe(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-window");
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("the squares between two sections", () => {
  const between = ids.slice(ids.indexOf("skills"));

  test("they close and open on every change, on and back, and the right section is there afterwards", async ({ page }) => {
    test.setTimeout(120_000);
    await open(page, between[0]);
    /* Whether the squares were up as each section gave way to the next. */
    await page.evaluate(() => {
      const w = window as unknown as { changes: [string, boolean][] };
      w.changes = [];
      new MutationObserver(() => {
        const { at } = document.documentElement.dataset;
        // Written again for every panel, too.
        if (at !== (w.changes.at(-1)?.[0] ?? "skills")) w.changes.push([at!, !document.querySelector<HTMLElement>(".gate")!.hidden]);
      }).observe(document.documentElement, { attributeFilter: ["data-at"] });
    });
    const go = async (key: string, id: string) => {
      for (let i = 0; i < 9 && (await at(page)) !== id; i++) {
        const y = await page.evaluate(() => window.scrollY);
        await page.keyboard.press(key);
        // At rest again, wherever that is.
        await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(y);
        await expect
          .poll(async () => {
            const before = await page.evaluate(() => window.scrollY);
            await page.waitForTimeout(250);
            return (await page.evaluate(() => window.scrollY)) - before;
          })
          .toBe(0);
      }
      expect(await at(page)).toBe(id);
      await expect(page.locator(".gate")).toBeHidden();
      // It has the middle of the screen, and nothing lies over it.
      expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("section")?.id)).toBe(id);
    };
    const back = between.toReversed().slice(1);
    for (const id of between.slice(1)) {
      await readToEnd(page, (await at(page))!);
      await go("ArrowDown", id);
    }
    for (const id of back) {
      await readToEnd(page, (await at(page))!, -1);
      await go("ArrowUp", id);
    }
    const changes = await page.evaluate(() => (window as unknown as { changes: [string, boolean][] }).changes);
    expect(changes).toEqual([...between.slice(1), ...back].map((id) => [id, true]));
  });

  test("half way they hide the whole screen, and not before", async ({ page }) => {
    await open(page, "certs");
    /* The share of the screen they cover, that far into the change. */
    const covered = (share: number) =>
      page.evaluate(async (share) => {
        const next = document.getElementById("mentorship")!.closest(".track")!.getBoundingClientRect().top + scrollY;
        scrollTo({ top: next - innerHeight * (1 - share), behavior: "instant" });
        await new Promise((r) => requestAnimationFrame(r));
        const gate = document.querySelector<HTMLCanvasElement>(".gate")!;
        const { data } = gate.getContext("2d")!.getImageData(0, 0, gate.width, gate.height);
        let solid = 0;
        for (let i = 3; i < data.length; i += 4) if (data[i] === 255) solid++;
        return (solid * 4) / data.length;
      }, share);
    expect(await covered(0.2)).toBeLessThan(0.7);
    expect(await covered(0.5)).toBe(1);
    expect(await covered(0.8)).toBeLessThan(0.7);
    await expectRest(page, "mentorship");
  });
});

test.describe("wheel and trackpad", () => {
  test.skip(({ isMobile }) => isMobile, "no wheel on touch");

  for (const slow of [1, 6]) {
    test(`a hard flick moves one step, never two, on a processor ${slow}x slower`, async ({ page, browserName }) => {
      test.skip(slow > 1 && browserName !== "chromium", "only Chromium can be slowed down");
      await open(page, "skills");
      if (slow > 1) {
        const cdp = await page.context().newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      }
      await swipe(page, flick(200));
      await expectRest(page, "skills", 1);
      await swipe(page, flick(500));
      await expectRest(page, "skills", 2);
      await swipe(page, flick(400, -1));
      await expectRest(page, "skills", 1);
      // From one section into the next.
      await open(page, "certs");
      await swipe(page, flick(400));
      await expectRest(page, "mentorship");
    });
  }

  test("one long unbroken swipe reaches the Google section, scrolls inside it, and stops at its end", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 665 });
    await open(page, "certs");
    const over = await google(page);
    await swipe(page, Array.from({ length: 330 }, (_, i) => 22 + (i % 3)));
    await expectRest(page, "mentorship");
    expect(Math.abs((await inside(page, "mentorship")) - over)).toBeLessThan(4);
    // Enough to leave any other section only leans on this one.
    await swipe(page, [60, 90, 90, 60, 30]);
    await page.waitForTimeout(1200);
    await expectRest(page, "mentorship");
    expect(Math.abs((await inside(page, "mentorship")) - over)).toBeLessThan(4);
    await leave(page, 1, false);
    await expectRest(page, "court");
  });

  test("a hard flick into the Google section leaves it at its top", async ({ page }) => {
    await open(page, "certs");
    await swipe(page, flick(400));
    await expectRest(page, "mentorship");
    expect(await inside(page, "mentorship")).toBeLessThan(2);
  });

  test("a light push leaves no section, and it settles back", async ({ page }) => {
    await open(page, "certs");
    const y = await page.evaluate(() => window.scrollY);
    for (const dir of [1, -1] as const) {
      await push(page, dir, false);
      await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(y);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
      await expectRest(page, "certs");
    }
  });

  test("a light push as a section arrives does not skip past it", async ({ page }) => {
    await open(page, "mentorship");
    await page.mouse.move(700, 400);
    await page.keyboard.press("ArrowUp");
    // Certifications is nearly all there.
    await page.waitForFunction(() => document.getElementById("certs")!.closest(".track")!.getBoundingClientRect().top > -innerHeight * 0.15);
    await page.mouse.wheel(0, -100);
    await expectRest(page, "certs");
    await page.waitForTimeout(1000);
    await expectRest(page, "certs");
  });

  test("a mouse wheel turns one panel a notch", async ({ page }) => {
    await open(page, "court");
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 100);
    await expectRest(page, "court", 1);
    await page.mouse.wheel(0, 100);
    await expectRest(page, "court", 2);
  });

  test("ctrl and the wheel is left to the browser's zoom, and sideways to its Back swipe", async ({ page }) => {
    await home(page);
    const cancelled = await page.evaluate(() => {
      const fire = (init: WheelEventInit) => {
        const e = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
        document.body.dispatchEvent(e);
        return e.defaultPrevented;
      };
      return { zoom: fire({ deltaY: 60, ctrlKey: true }), side: fire({ deltaX: 60, deltaY: 4 }) };
    });
    expect(cancelled).toEqual({ zoom: false, side: false });
    await expectRest(page, "top");
  });
});

test.describe("touch", () => {
  test.skip(({ isMobile }) => !isMobile, "the phone layout");

  test("a short swipe moves one step, and a fast one no more than that", async ({ page }) => {
    const { width, height } = page.viewportSize()!;
    const x = width - 14;
    await open(page, "skills");
    await drag(page, [x, height * 0.5], [x, height * 0.5 - 50]);
    await expectRest(page, "skills", 1);
    await drag(page, [x, height * 0.35], [x, height * 0.35 + 120]);
    await expectRest(page, "skills", 0);
    await drag(page, [x, height * 0.9], [x, height * 0.1], 90);
    await expectRest(page, "skills", 1);
  });

  test("a finger that hardly moves, and lets go, moves nothing", async ({ page }) => {
    await open(page, "skills");
    const x = page.viewportSize()!.width - 14;
    await drag(page, [x, 400], [x, 380], 400);
    await expectRest(page, "skills", 0);
  });

  test("the Google section scrolls under the finger, holds at its end, and the next real swipe moves on", async ({ page }) => {
    await open(page, "mentorship");
    const over = await google(page);
    const left = async () => over - (await inside(page, "mentorship"));
    const { width, height } = page.viewportSize()!;
    const x = width - 14;
    await drag(page, [x, height * 0.8], [x, height * 0.8 - 200], 400);
    await expect.poll(() => inside(page, "mentorship")).toBeGreaterThan(20);
    expect(await at(page)).toBe("mentorship");
    for (let i = 0; i < 12 && (await left()) > 3; i++) {
      await page.waitForTimeout(900);
      // Each ends a little past what there is to read.
      const more = await left();
      if (more > 3) await drag(page, [x, height * 0.85], [x, height * 0.85 - Math.min(more + 30, height * 0.6)], 500);
    }
    await expect.poll(async () => Math.abs(await left())).toBeLessThan(4);
    // A short one only leans on the end.
    await drag(page, [x, height * 0.5], [x, height * 0.5 - 40], 300);
    await page.waitForTimeout(900);
    await expectRest(page, "mentorship");
    expect(await left()).toBeLessThan(4);
    await leave(page, 1, true);
    await expectRest(page, "court");
  });

  test("two quick swipes in the Google section read on, and don't jump out of it", async ({ page }) => {
    await open(page, "mentorship");
    const { width, height } = page.viewportSize()!;
    const x = width - 14;
    const swipeUp = () => drag(page, [x, height * 0.8], [x, height * 0.8 - 200]);
    await swipeUp();
    // Still gliding from the first.
    await page.waitForTimeout(100);
    const first = await inside(page, "mentorship");
    await swipeUp();
    await expect.poll(() => inside(page, "mentorship")).toBeGreaterThan(first + 100);
    await page.waitForTimeout(1500);
    await expectRest(page, "mentorship");
  });

  test("a sideways swipe and a pinch move nothing", async ({ page, browserName }) => {
    await open(page, "certs");
    const y = await page.evaluate(() => window.scrollY);
    await drag(page, [320, 400], [60, 420]);
    await page.waitForTimeout(500);
    expect(Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(2);
    if (browserName === "chromium") {
      const cdp = await page.context().newCDPSession(page);
      const two = (d: number) => [{ x: 200, y: 400 - d, id: 0 }, { x: 200, y: 400 + d, id: 1 }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two(20) });
      for (let d = 30; d < 160; d += 10) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: two(d) });
      // Fingers that lift while still moving set the zoomed page gliding.
      for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(16);
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: two(150 + (i % 2)) });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      expect(await page.evaluate(() => window.visualViewport!.scale)).toBeGreaterThan(1.2);
    }
    await page.waitForTimeout(500);
    expect(await at(page)).toBe("certs");
  });
});

test.describe("keys and the browser's own ways to move", () => {
  test("a section rests exactly at the top, with no line of the one before", async ({ page }) => {
    for (const id of ["skills", "certs", "mentorship", "court", "about", "how"]) {
      await open(page, id);
      expect(await page.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top), id).toBeLessThan(0.05);
    }
  });

  test("arrows, Space, Page keys, Home and End", async ({ page }) => {
    await open(page, "skills");
    for (const [key, panel] of [
      ["ArrowDown", 1],
      ["PageDown", 2],
      ["Space", 3],
      ["Shift+Space", 2],
      ["PageUp", 1],
      ["ArrowUp", 0],
    ] as const) {
      await page.keyboard.press(key);
      await expectRest(page, "skills", panel);
    }
    await page.keyboard.press("End");
    await expectRest(page, "contact");
    await page.keyboard.press("Home");
    await expectRest(page, "top");
  });

  test("in a section taller than the screen a key reads on first", async ({ page }) => {
    await open(page, "mentorship");
    await page.keyboard.press("PageDown");
    await expect.poll(() => inside(page, "mentorship")).toBeGreaterThan(40);
    await expectRest(page, "mentorship");
  });

  test("Space on a button presses it, and arrows in a text field stay there", async ({ page }) => {
    await home(page);
    await page.getByRole("textbox", { name: "Ask about Agrim" }).focus();
    await page.keyboard.press("ArrowDown");
    await expectRest(page, "top");
    await page.locator(".quick-open").focus();
    await page.keyboard.press("Space");
    await expect(page.getByRole("dialog", { name: "Me in 30 seconds" })).toBeVisible();
    expect(await at(page)).toBe("top");
  });

  test("find in page reaches sections below and above, and the page settles on them", async ({ page }) => {
    await open(page, "about");
    const find = (text: string) =>
      page.evaluate((t) => (window as unknown as { find: (t: string) => boolean }).find(t), text);
    await page.evaluate(() => getSelection()!.collapse(document.body, 0));
    expect(await find("Partnering with AI in the Workplace")).toBe(true);
    await expectRest(page, "certs");
    expect(await find("I expect the next question")).toBe(true);
    await expectRest(page, "mentorship");
  });

  test("the scrollbar can go anywhere, and the page never stays between two places", async ({ page, isMobile }) => {
    await open(page, "court");
    const high = page.viewportSize()!.height;
    // A little past the title, then most of the way to the last chapter.
    const start = await page.evaluate(() => window.scrollY);
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), start + high * 0.52 * 1.2);
    await expectRest(page, "court", 1);
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), start + high * 0.52 * 2.7);
    await expectRest(page, "court", 3);
    // Half of one section and half of the next.
    await open(page, "certs");
    if (!isMobile) {
      await page.evaluate((by) => window.scrollBy({ top: by, behavior: "instant" }), high * 0.7);
      await expectRest(page, "mentorship");
    }
  });

  test("Tab onto something in another section brings that section up", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is a desktop input");
    await page.setViewportSize({ width: 1280, height: 688 });
    await open(page, "certs");
    await page.getByRole("group", { name: "Certificates" }).getByRole("button").last().focus();
    const focused = () => page.evaluate(() => document.activeElement?.closest("section")?.id);
    for (let i = 0; i < 6 && (await focused()) === "certs"; i++) await page.keyboard.press(tabKey(page));
    expect(await focused()).toBe("mentorship");
    await expectRest(page, "mentorship");
    // And what it reached is on screen, clear of Aris.
    const link = page.getByRole("link", { name: "See the certificate" });
    await expect(link).toBeFocused();
    await expect(link).toBeInViewport({ ratio: 1 });
    await page.keyboard.press(`Shift+${tabKey(page)}`);
    await expectRest(page, "certs");
  });

  test("a reload and the browser's Back return to the section", async ({ page }) => {
    await open(page, "certs");
    await page.reload();
    await expectRest(page, "certs");
    await page.goto("/projects/pathfinder");
    await page.goBack();
    await expect(page.locator("html[data-at]")).toHaveCount(1);
    await expectRest(page, "certs");
  });

  for (const [old, now] of [
    ["projects", "work"],
    ["more", "work"],
    ["checks", "p-metaplay"],
    ["leadership", "court"],
    ["google", "mentorship"],
    ["story-retail", "experience"],
  ]) {
    test(`an old #${old} link lands on ${now}`, async ({ page }) => {
      await page.goto(`/#${old}`);
      await expect(page.locator("html")).toHaveAttribute("data-at", now);
      await expect(page).toHaveURL(new RegExp(`/#${now}$`));
      await expect(page.locator(`#${now} h2`).first()).toBeInViewport();
      if (rooms.some((r) => r.id === now)) await expect(page.locator(".room")).toBeVisible();
      else await expectRest(page, now);
    });
  }
});

/* Every word on the page, whatever is hidden or cut off counted as missing. */
async function expectOrdinary(page: Page) {
  const bad = () => page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>(".track > .page :is(h1, h2, h3, p, li, a)").forEach((el) => {
      if (getComputedStyle(el).display === "none" || el.closest("dialog, [aria-hidden]")) return;
      // The first screen has its facts twice, for a wide screen and a phone,
      // and its resume link is in a phone's top bar (first-screen.spec.ts).
      const other = el.closest(".hero-list, .hero-ring li");
      if (other && getComputedStyle(other).display === "none") return;
      const r = el.getBoundingClientRect();
      if (!r.height || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) out.push(`${el.textContent} is hidden`);
    });
    document.querySelectorAll<HTMLElement>(".page-scroll").forEach((el) => {
      if (el.scrollHeight - el.clientHeight > 1 && getComputedStyle(el).overflowY !== "visible") out.push(`${el.closest("section")!.id} is cut off`);
    });
    return out;
  });
  // Polled: the last pieces fill in just after the page goes live.
  await expect.poll(bad).toEqual([]);
  await expect(page.locator(".opening")).toBeHidden();
}

test.describe("the ordinary page", () => {
  test("under reduced motion: normal scrolling, every word there, nothing cancelled", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await home(page);
    await expectOrdinary(page);
    expect(
      await page.evaluate(() => {
        const e = new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 100 });
        document.body.dispatchEvent(e);
        return e.defaultPrevented;
      }),
    ).toBe(false);
    await page.evaluate(() => window.scrollTo(0, 333));
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.scrollY)).toBe(333);
  });

  test("on a very short screen, and it steps again once there is room", async ({ page }) => {
    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width, height: 480 });
    await home(page);
    await expect(page.locator("html[data-step]")).toHaveCount(0);
    await expectOrdinary(page);
    await page.setViewportSize({ width, height });
    await expect(page.locator("html")).toHaveAttribute("data-step", "");
  });

  test("a screen that becomes too short, as a phone turned on its side, still has the first screen's words", async ({ page }) => {
    const { width } = page.viewportSize()!;
    await open(page, "skills");
    await page.setViewportSize({ width, height: 480 });
    await expect(page.locator("html[data-step]")).toHaveCount(0);
    await expectOrdinary(page);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(page.getByRole("heading", { level: 1 })).toBeInViewport({ ratio: 1 });
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });
    test("every section and every room is there to read, and the top bar's links work", async ({ page, isMobile }) => {
      await page.goto("/");
      await expect(page.locator(".opening")).toBeHidden();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      for (const { id } of sections) await expect(page.locator(`#${id} :is(h1, h2)`).first(), id).toBeVisible();
      // By selector: Playwright doesn't look for words inside a noscript.
      for (const words of ["#experience .viemo-claim", "#p-metaplay h2", "#p-pathfinder h2", "#about .about-why"])
        await expect(page.locator(words)).toBeVisible();
      if (!isMobile) {
        await page.getByRole("link", { name: "Skills", exact: true }).click();
        await expect(page.locator("#skills h2")).toBeInViewport();
      }
    });

    test("a window on the wall leads to a page of its own", async ({ page }) => {
      await page.goto("/");
      await page.locator('[data-card="experience"] a').click();
      await expect(page).toHaveURL(/\/experience\/viemo-capital$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Viemo Capital");
      await page.goto("/");
      await page.locator('[data-card="p-metaplay"] a').click();
      await expect(page).toHaveURL(/\/projects\/metaplay$/);
    });
  });
});
