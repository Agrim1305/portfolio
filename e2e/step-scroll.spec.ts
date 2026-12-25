import { expect, test, type Page } from "@playwright/test";
import { sections } from "../src/lib/sections";
import { drag, returning, swipe } from "./visit";

/* The page of screens, driven with real input: wheel, touch and key events
   sent through the browser, not calls into the page. */

const ids = sections.map((s) => s.id);
test.beforeEach(({ page }) => returning(page));

const at = (page: Page) =>
  page.evaluate(() => {
    const y = window.scrollY;
    const pages = [...document.querySelectorAll<HTMLElement>(".page")];
    return pages.find((p) => Math.abs(p.offsetTop - y) < 2)?.id ?? `between, at ${y}`;
  });
const inner = (page: Page, id: string) => page.locator(`#${id} .page-scroll`).evaluate((el) => el.scrollTop);
/* The section with the most left to read below its screen, and its
   neighbours. Desktop sections all fit at 1440x900, so it takes a laptop. */
async function tallest(page: Page, isMobile: boolean) {
  if (!isMobile) await page.setViewportSize({ width: 1280, height: 665 });
  await open(page);
  const { id, over } = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>(".page-scroll")]
      .map((el) => ({ id: el.closest("section")!.id, over: el.scrollHeight - el.clientHeight }))
      .reduce((a, b) => (b.over > a.over ? b : a)),
  );
  expect(over, "a section taller than the screen").toBeGreaterThan(100);
  const i = ids.indexOf(id);
  return { before: ids[i - 1], id, after: ids[i + 1] };
}
/* A link on the page followed in place, so nothing loads again. */
async function jump(page: Page, id: string) {
  await page.evaluate((id) => (window.location.hash = id), id);
  await expect(page.locator(`#${id}`)).toHaveAttribute("data-rest", "");
}
const expectAt = (page: Page, id: string) => expect.poll(() => at(page), { timeout: 4000 }).toBe(id);
/* At rest: the same place for longer than a gesture's tail could hold. */
async function expectRest(page: Page, id: string) {
  await expectAt(page, id);
  await page.waitForTimeout(700);
  expect(await at(page)).toBe(id);
}
async function open(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.locator("html[data-at]")).toHaveCount(1);
}

/* Speeds up for a few frames, then fades for over a second. */
function flick(peak: number, dir = 1) {
  const out = [0.03, 0.14, 0.4, 0.75].map((s) => s * peak);
  for (let v = peak; v > 0.6; v *= 0.955) out.push(Math.max(1, v));
  return out.map((d) => Math.round(d) * dir || dir);
}

test.describe("wheel and trackpad", () => {
  test.skip(({ isMobile }) => isMobile, "no wheel on touch");

  test("a small gesture moves one step, and back", async ({ page }) => {
    await open(page);
    await swipe(page, [2, 5, 6, 4, 2]);
    await expectRest(page, ids[1]);
    await swipe(page, [-2, -5, -6, -4, -2]);
    await expectRest(page, "top");
  });

  for (const slow of [1, 6]) {
    test(`a hard flick moves one step, never two, on a processor ${slow}x slower`, async ({ page }) => {
      await open(page, "/#p-metaplay");
      await expectAt(page, "p-metaplay");
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
      for (const [peak, next] of [[200, "p-pathfinder"], [500, "p-adelaide-rising-stars"]] as const) {
        await swipe(page, flick(peak));
        await expectRest(page, next);
      }
      await swipe(page, flick(400, -1));
      await expectRest(page, "p-pathfinder");
    });
  }

  test("one long unbroken swipe arrives, scrolls inside the section, and stops at its end", async ({ page }) => {
    const { before, id, after } = await tallest(page, false);
    await jump(page, before);
    await swipe(page, Array.from({ length: 330 }, (_, i) => 22 + (i % 3)));
    await expectRest(page, id);
    const s = page.locator(`#${id} .page-scroll`);
    expect(await s.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(4);
    // The next gesture moves on.
    await swipe(page, flick(60));
    await expectRest(page, after);
  });

  test("a hard flick into a tall section leaves it at its top", async ({ page }) => {
    const { before, id } = await tallest(page, false);
    await jump(page, before);
    await swipe(page, flick(400));
    await expectRest(page, id);
    expect(await inner(page, id)).toBe(0);
  });

  test("a mouse wheel moves one section a notch", async ({ page }) => {
    await open(page, "/#p-metaplay");
    await expectAt(page, "p-metaplay");
    await page.mouse.move(700, 400);
    await page.mouse.wheel(0, 100);
    await expectRest(page, "p-pathfinder");
    await page.mouse.wheel(0, 100);
    await expectRest(page, "p-adelaide-rising-stars");
  });

  test("ctrl and the wheel is left to the browser's zoom, and sideways to its Back swipe", async ({ page }) => {
    await open(page);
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

  test("the section above holds still while the next rises over it", async ({ page }) => {
    await open(page, "/#certs");
    await expectAt(page, "certs");
    // Watching starts before the key and ends when the next one has landed, so
    // a slow machine can't miss the move.
    const watching = page.evaluate(async () => {
      const top = document.getElementById("certs")!;
      const next = document.getElementById("mentorship")!;
      const out: number[][] = [];
      const stop = performance.now() + 5000;
      while (next.getBoundingClientRect().top > 0 && performance.now() < stop) {
        out.push([top.getBoundingClientRect().top, next.getBoundingClientRect().top]);
        await new Promise((r) => requestAnimationFrame(r));
      }
      return out;
    });
    await page.keyboard.press("ArrowDown");
    const seen = await watching;
    expect(seen.some(([, y]) => y > 50 && y < 800)).toBe(true);
    for (const [y] of seen) expect(Math.abs(y)).toBeLessThan(1);
    await expectAt(page, "mentorship");
    await expect(page.locator("#certs")).toHaveCSS("transform", "none");
  });
});

test.describe("touch", () => {
  test.skip(({ isMobile }) => !isMobile, "the phone layout");

  test("a short swipe moves one step, and a fast one no more than that", async ({ page }) => {
    await open(page);
    const cdp = await page.context().newCDPSession(page);
    await drag(cdp, [200, 420], [200, 370]);
    await expectRest(page, "experience");
    await drag(cdp, [200, 300], [200, 420]);
    await expectRest(page, "top");
    await page.goto("/#p-metaplay");
    await expectAt(page, "p-metaplay");
    await drag(cdp, [200, 760], [200, 90], 90);
    await expectRest(page, "p-pathfinder");
  });

  test("a tall section scrolls under the finger, holds at its end, and the next swipe moves on", async ({ page }) => {
    const { id, after } = await tallest(page, true);
    await jump(page, id);
    const cdp = await page.context().newCDPSession(page);
    await drag(cdp, [200, 600], [200, 350]);
    await expect.poll(() => inner(page, id)).toBeGreaterThan(60);
    expect(await at(page)).toBe(id);
    const left = () =>
      page.locator(`#${id} .page-scroll`).evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
    for (let i = 0; i < 12 && (await left()) > 3; i++) {
      await drag(cdp, [200, 700], [200, 150]);
      await page.waitForTimeout(500);
    }
    await expectRest(page, id);
    await drag(cdp, [200, 600], [200, 500]);
    await expectRest(page, after);
  });

  test("a sideways swipe and a pinch move nothing", async ({ page }) => {
    await open(page);
    const cdp = await page.context().newCDPSession(page);
    await drag(cdp, [320, 400], [60, 420]);
    const two = (d: number) => [{ x: 200, y: 400 - d, id: 0 }, { x: 200, y: 400 + d, id: 1 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: two(20) });
    for (let d = 30; d < 160; d += 10) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: two(d) });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(2);
    expect(await page.evaluate(() => window.visualViewport!.scale)).toBeGreaterThan(1.2);
  });
});

test.describe("keys and the browser's own ways to move", () => {
  test("arrows, Space, Page keys, Home and End", async ({ page, isMobile }) => {
    await open(page);
    await page.keyboard.press("End");
    await expectRest(page, "contact");
    await page.keyboard.press("PageUp");
    await expectAt(page, "about");
    await page.keyboard.press("Home");
    await expectRest(page, "top");
    await page.keyboard.press("Space");
    await expectAt(page, "experience");
    await page.keyboard.press("ArrowUp");
    await expectAt(page, "top");
    await page.keyboard.press("PageDown");
    await expectAt(page, "experience");
    await page.keyboard.press("Shift+Space");
    await expectAt(page, "top");
    await page.keyboard.press("ArrowDown");
    await expectAt(page, "experience");
    // Taller than the screen, so a key reads on first.
    const { id } = await tallest(page, isMobile);
    await jump(page, id);
    await page.keyboard.press("PageDown");
    await expect.poll(() => inner(page, id)).toBeGreaterThan(60);
    expect(await at(page)).toBe(id);
  });

  test("Space on a button presses it, and arrows in a text field stay there", async ({ page }) => {
    await open(page);
    await page.getByRole("textbox", { name: "Ask about Agrim" }).focus();
    await page.keyboard.press("ArrowDown");
    await page.getByRole("button", { name: /30-second version|Quick read/ }).focus();
    await page.keyboard.press("Space");
    await expect(page.getByRole("dialog", { name: "Me in 30 seconds" })).toBeVisible();
    expect(await at(page)).toBe("top");
  });

  test("find in page reaches sections below and above, and the page settles on them", async ({ page }) => {
    await open(page, "/#about");
    await expectAt(page, "about");
    const find = (text: string) =>
      page.evaluate((t) => (window as unknown as { find: (t: string) => boolean }).find(t), text);
    await page.evaluate(() => getSelection()!.collapse(document.body, 0));
    expect(await find("brought a dead university project back")).toBe(true);
    await expectRest(page, "p-metaplay");
    expect(await find("Partnering with AI in the Workplace")).toBe(true);
    await expectRest(page, "certs");
  });

  test("sections that change height with no resize event keep the same one on screen", async ({ page }) => {
    await open(page, "/#p-pathfinder");
    await expectAt(page, "p-pathfinder");
    // As Safari on an iPhone does once its bars have a place.
    await page.addStyleTag({ content: "[data-step] .page { height: 80svh !important; min-height: 0 !important }" });
    await expect.poll(() => page.locator("#p-pathfinder").evaluate((el) => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(1);
    await expect(page.locator("html")).toHaveAttribute("data-at", "p-pathfinder");
  });

  test("the scrollbar can go anywhere, and the nearest section finishes arriving", async ({ page }) => {
    await open(page);
    const tall = page.viewportSize()!.height;
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), tall * 6.3);
    await expectRest(page, ids[6]);
  });

  test("Tab onto something in another section brings that section up whole", async ({ page, isMobile }) => {
    test.skip(isMobile, "a keyboard is a desktop input");
    await open(page, "/#p-decision-guard");
    await expectAt(page, "p-decision-guard");
    await page.getByRole("link", { name: "How I built it: Decision Guard" }).focus();
    const focused = () => page.evaluate(() => document.activeElement?.closest("section")?.id);
    // Past whatever the section has to try.
    for (let i = 0; i < 20 && (await focused()) === "p-decision-guard"; i++) await page.keyboard.press("Tab");
    expect(await focused()).toBe("p-metaplay");
    await expectRest(page, "p-metaplay");
    await page.keyboard.press("Shift+Tab");
    await expectRest(page, "p-decision-guard");
  });

  test("a reload and the browser's Back return to the section", async ({ page }) => {
    await open(page, "/#p-pathfinder");
    await expectAt(page, "p-pathfinder");
    await page.reload();
    await expectRest(page, "p-pathfinder");
    await page.goto("/projects/pathfinder");
    await page.goBack();
    await expect(page.locator("html[data-at]")).toHaveCount(1);
    await expectRest(page, "p-pathfinder");
  });

  for (const [old, now] of [
    ["projects", "p-decision-guard"],
    ["work", "p-decision-guard"],
    ["leadership", "court"],
    ["google", "mentorship"],
    ["story-retail", "experience"],
  ]) {
    test(`an old #${old} link lands on ${now}`, async ({ page }) => {
      await open(page, `/#${old}`);
      await expectRest(page, now);
    });
  }

  test("the next button reads on, moves on, and ends back at the top", async ({ page, isMobile }) => {
    await open(page, "/#certs");
    await expectAt(page, "certs");
    await page.locator(".next-button").click();
    await expectRest(page, "mentorship");
    await expect(page.locator(".next-button")).toHaveText("Read on");
    const { id } = await tallest(page, isMobile);
    await jump(page, id);
    await expect(page.locator(".next-button")).toHaveText("Read on");
    await page.locator(".next-button").click();
    await expect.poll(() => inner(page, id)).toBeGreaterThan(60);
    expect(await at(page)).toBe(id);
    await page.goto("/#contact");
    await expect(page.locator(".next-button")).toHaveText("Back to top");
    await page.locator(".next-button").click();
    await expectRest(page, "top");
  });

  test("the words run to the screen's edge under the button and Aris, and end clear of both", async ({ page, isMobile }) => {
    await open(page);
    const chapters = isMobile ? [2, 3] : [];
    const places = [
      ["mentorship", "#mentorship .page-scroll"],
      ["about", "#about .page-scroll"],
      ...chapters.map((n) => ["court", `#court [data-panels] > :nth-child(${n})`]),
    ];
    if (!isMobile) await page.setViewportSize({ width: 1280, height: 688 });
    for (const [id, selector] of places) {
      await jump(page, id);
      const s = page.locator(selector);
      if (id === "court") {
        await page.locator("#court .court-nav button").nth(selector.includes("(2)") ? 0 : 1).click();
        await expect(s).toHaveAttribute("data-now", "");
        await expect(page.locator("#court")).toHaveAttribute("data-rest", "");
      }
      await expect(page.locator(".next-button")).toHaveText("Read on");
      await s.evaluate((el) => (el.scrollTop = (el.scrollHeight - el.clientHeight) / 2));
      await expect(s).toHaveCSS("mask-image", "none");
      // The bottom row of the screen, and the gap between the two, are the
      // section's own.
      const missed = await s.evaluate((el) => {
        const button = document.querySelector(".next-button")!.getBoundingClientRect();
        const aris = document.querySelector(".dock")!.getBoundingClientRect();
        const pill = document.querySelector("#dock-pill")!.getBoundingClientRect();
        const left = pill.width ? pill.left : aris.left;
        const points = [
          [20, innerHeight - 3],
          [innerWidth / 2, innerHeight - 3],
          [innerWidth - 20, innerHeight - 3],
          [(button.right + left) / 2, button.top + button.height / 2],
        ];
        return points.filter(([x, y]) => !el.contains(document.elementFromPoint(x, y)));
      });
      expect(missed, `${id}: something else takes the click`).toEqual([]);

      await s.evaluate((el) => (el.scrollTop = el.scrollHeight));
      await expect(page.locator(".next-button")).not.toHaveText("Read on");
      const last = await s.evaluate((el) =>
        Math.max(...[...el.querySelectorAll("p, img, a, figcaption, button")].map((e) => e.getBoundingClientRect().bottom)),
      );
      expect(last, `${id}: its last line`).toBeLessThan((await page.locator(".next-button").boundingBox())!.y);
    }
  });

  test("whatever Tab reaches comes up clear of the button and Aris", async ({ page, isMobile }) => {
    if (!isMobile) await page.setViewportSize({ width: 1280, height: 688 });
    await open(page, "/#about");
    await expectAt(page, "about");
    await page.locator("#about .page-scroll").focus();
    const foot = (await page.locator(".next-button").boundingBox())!.y;
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const focus = await page.evaluate(() => {
        const el = document.activeElement!;
        return { inside: Boolean(el.closest("#about")), bottom: el.getBoundingClientRect().bottom };
      });
      if (!focus.inside) break;
      expect(focus.bottom).toBeLessThan(foot);
    }
  });
});

/* Every word on the page, whatever is hidden or cut off counted as missing. */
async function expectOrdinary(page: Page) {
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>(".page :is(h1, h2, h3, p, li, a)").forEach((el) => {
      // A tab not chosen is one press away, not missing.
      if (getComputedStyle(el).display === "none" || el.closest("dialog, [data-off]")) return;
      const r = el.getBoundingClientRect();
      if (!r.height || getComputedStyle(el).visibility !== "visible") out.push(`${el.textContent} is hidden`);
    });
    document.querySelectorAll<HTMLElement>(".page-scroll").forEach((el) => {
      if (el.scrollHeight - el.clientHeight > 1) out.push(`${el.closest("section")!.id} is cut off`);
    });
    return out;
  });
  expect(bad).toEqual([]);
  await expect(page.locator(".next-button")).toBeHidden();
  await expect(page.locator(".opening")).toBeHidden();
}

test.describe("the ordinary page", () => {
  test("under reduced motion: normal scrolling, every word there, nothing cancelled", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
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
    await open(page);
    await expectOrdinary(page);
    await page.setViewportSize({ width, height });
    await expect(page.locator("html")).toHaveAttribute("data-step", "");
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });
    test("every word is there and the top bar's links work", async ({ page, isMobile }) => {
      await page.goto("/");
      await expect(page.locator(".opening")).toBeHidden();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      for (const { id } of sections) await expect(page.locator(`#${id} :is(h1, h2)`).first()).toBeVisible();
      if (!isMobile) {
        await page.getByRole("link", { name: "Work", exact: true }).click();
        await expect(page.locator("#p-decision-guard h2")).toBeInViewport();
      }
    });
  });
});
