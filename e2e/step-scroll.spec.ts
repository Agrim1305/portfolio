import { expect, test, type Page } from "@playwright/test";
import { rooms, sections } from "../src/lib/sections";
import { drag, expectRest, flick, home, open, push, readToEnd, returning, swipe, tabKey } from "./visit";

/* The page of screens, driven with real input: wheel, touch and key events
   sent through the browser, not calls into the page. */

// The page itself, in order. The rooms open over Work (see rooms.spec.ts).
const ids = sections.filter((s) => !s.room).map((s) => s.id);
test.beforeEach(({ page }) => returning(page));

const at = (page: Page) => page.evaluate(() => document.documentElement.dataset.at);
/* How many panels the scroll turns a section through. Work's wall is one page
   until its windows are drawn, stays one where they can't be, and is one under
   a finger, which turns it sideways instead. */
async function turnsOf(page: Page, id: string) {
  if (id === "work") await page.locator("#work[data-drawn]").waitFor({ timeout: 4000 }).catch(() => {});
  return page.locator(`#${id}`).evaluate((el) => {
    if (el.id === "work" && (!el.hasAttribute("data-drawn") || window.matchMedia("(hover: none) and (pointer: coarse)").matches)) return 1;
    return Number(el.closest<HTMLElement>(".track")!.dataset.turns ?? 1);
  });
}
/* A key press is one step whatever the section, so a test can get to a place
   the way a visitor would. */
async function toPanel(page: Page, id: string, panel: number) {
  await open(page, id);
  for (let n = 1; n <= panel; n++) {
    await page.keyboard.press("ArrowDown");
    await expectRest(page, id, n);
  }
}
/* The section with the most to read below its screen, and its neighbours. */
async function tallest(page: Page, isMobile: boolean) {
  if (!isMobile) await page.setViewportSize({ width: 1280, height: 665 });
  await home(page);
  const { id, over } = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".track > .page")]
      .map((el) => ({ id: el.id, over: el.offsetHeight - window.innerHeight }))
      .reduce((a, b) => (b.over > a.over ? b : a)),
  );
  expect(over, "a section taller than the screen").toBeGreaterThan(60);
  const i = ids.indexOf(id);
  return { before: ids[i - 1], id, after: ids[i + 1], over };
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
        // The first screen's stretch ends where Work begins.
        if (id === "top" || (id !== "work" && !panel)) await readToEnd(page, id);
        if (id === "work" && panel === turns - 1) await readToEnd(page, id);
        if (id !== "top" && id !== "contact") await push(page, 1, isMobile);
      }
    }
    // Skills and How I work have five, Built on court four, and only a mouse turns Work's eight.
    const drawn = await page.locator("#work[data-drawn]").count();
    const panels: Record<string, number> = { work: drawn && !isMobile ? 8 : 1, skills: 5, court: 4, how: 5 };
    expect(seen).toEqual(ids.flatMap((id) => Array.from({ length: panels[id] ?? 1 }, (_, panel) => `${id} ${panel}`)));
    await push(page, 1, isMobile);
    await page.waitForTimeout(500);
    expect(await at(page)).toBe("contact");
  });

  test("and back through all of them to the first screen", async ({ page, isMobile }) => {
    test.setTimeout(150_000);
    await open(page, "contact");
    for (const id of ids.toReversed()) {
      await expect(page.locator("html")).toHaveAttribute("data-at", id, { timeout: 8000 });
      if (id === "work") {
        await expectRest(page, id, "shut");
        await readToEnd(page, id, -1);
      }
      const turns = await turnsOf(page, id);
      for (let panel = turns - 1; panel >= 0; panel--) {
        await expectRest(page, id, panel);
        if (!panel && id !== "work") await readToEnd(page, id, -1);
        // From Work's first window, back over the first screen's own stretch.
        if (id === "work" && !panel) await readToEnd(page, "top", -1);
        else if (id !== "top") await push(page, -1, isMobile);
      }
    }
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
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

  test("one long unbroken swipe arrives, scrolls inside the section, and stops at its end", async ({ page }) => {
    const { before, id, after, over } = await tallest(page, false);
    await toPanel(page, before, (await turnsOf(page, before)) - 1);
    await readToEnd(page, before);
    await swipe(page, Array.from({ length: 330 }, (_, i) => 22 + (i % 3)));
    await expectRest(page, id);
    expect(Math.abs((await inside(page, id)) - over)).toBeLessThan(4);
    // The next gesture moves on.
    await swipe(page, flick(60));
    await expectRest(page, after);
  });

  test("a hard flick into a tall section leaves it at its top", async ({ page }) => {
    const { before, id } = await tallest(page, false);
    await toPanel(page, before, (await turnsOf(page, before)) - 1);
    await readToEnd(page, before);
    await swipe(page, flick(400));
    await expectRest(page, id);
    expect(await inside(page, id)).toBeLessThan(2);
  });

  test("a mouse wheel moves one step a notch", async ({ page }) => {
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

  test("the next section rises over the one before, which steps back and is whole again afterwards", async ({ page }) => {
    await open(page, "certs");
    // Watching starts before the key and ends when the next one has landed, so
    // a slow machine can't miss the move.
    const watching = page.evaluate(async () => {
      const next = document.getElementById("mentorship")!;
      const out: { top: number; over: boolean }[] = [];
      const stop = performance.now() + 5000;
      while (next.getBoundingClientRect().top > 1 && performance.now() < stop) {
        const { top } = next.getBoundingClientRect();
        const hit = top < innerHeight - 200 && document.elementFromPoint(innerWidth / 2, top + 150);
        out.push({ top, over: !hit || next.contains(hit) });
        await new Promise((r) => requestAnimationFrame(r));
      }
      return out;
    });
    await page.keyboard.press("ArrowDown");
    const seen = await watching;
    expect(seen.some(({ top }) => top > 50 && top < 800)).toBe(true);
    expect(seen.filter(({ over }) => !over)).toEqual([]);
    await expectRest(page, "mentorship");
    await page.keyboard.press("ArrowUp");
    await expectRest(page, "certs");
    await expect(page.locator("#certs")).toHaveCSS("transform", "none");
    await expect(page.locator("#certs")).toHaveCSS("opacity", "1");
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

  test("a tall section scrolls under the finger, holds at its end, and the next swipe moves on", async ({ page }) => {
    const { id, after, over } = await tallest(page, true);
    await open(page, id);
    const { width, height } = page.viewportSize()!;
    const x = width - 14;
    // A long pull that ends a little past what there is to read.
    await drag(page, [x, height * 0.8], [x, height * 0.8 - Math.min(over / 2, 200)], 400);
    await expect.poll(() => inside(page, id)).toBeGreaterThan(20);
    expect(await at(page)).toBe(id);
    for (let i = 0; i < 12 && over - (await inside(page, id)) > 3; i++) {
      await page.waitForTimeout(900);
      const left = over - (await inside(page, id));
      if (left > 3) await drag(page, [x, height * 0.85], [x, height * 0.85 - Math.min(left + 30, height * 0.6)], 500);
    }
    expect(over - (await inside(page, id))).toBeLessThan(4);
    await expectRest(page, id);
    await push(page, 1, true);
    await expectRest(page, after);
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

  test("in a section taller than the screen a key reads on first", async ({ page, isMobile }) => {
    const { id } = await tallest(page, isMobile);
    await open(page, id);
    await page.keyboard.press("PageDown");
    await expect.poll(() => inside(page, id)).toBeGreaterThan(40);
    await expectRest(page, id);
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

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });
    test("every section and every room is there to read, and the top bar's links work", async ({ page, isMobile }) => {
      await page.goto("/");
      await expect(page.locator(".opening")).toBeHidden();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      for (const { id } of sections) await expect(page.locator(`#${id} :is(h1, h2)`).first(), id).toBeVisible();
      // By selector: Playwright doesn't look for words inside a noscript.
      for (const words of ["#experience .viemo-claim", "#p-metaplay #lab-title", "#p-pathfinder h2", "#about .about-why"])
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
