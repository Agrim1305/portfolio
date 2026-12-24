import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { sections } from "../src/lib/sections";
import { returning } from "./visit";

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

/* A trackpad, as the browser hears it: one event a frame. Timed here, not
   by the page, so a slow page gets them late, as it would for real. */
async function swipe(page: Page, deltas: number[]) {
  const cdp = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize()!;
  const sent: Promise<unknown>[] = [];
  const start = Date.now();
  for (const [i, deltaY] of deltas.entries()) {
    const due = start + i * 16;
    if (due > Date.now()) await new Promise((r) => setTimeout(r, due - Date.now()));
    sent.push(
      cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: width / 2, y: height / 2, deltaX: 0, deltaY }),
    );
  }
  await Promise.all(sent);
}
/* Speeds up for a few frames, then fades for over a second. */
function flick(peak: number, dir = 1) {
  const out = [0.03, 0.14, 0.4, 0.75].map((s) => s * peak);
  for (let v = peak; v > 0.6; v *= 0.955) out.push(Math.max(1, v));
  return out.map((d) => Math.round(d) * dir || dir);
}

async function drag(cdp: CDPSession, from: [number, number], to: [number, number], ms = 160) {
  const steps = Math.max(2, Math.round(ms / 16));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= steps; i++) {
    const x = from[0] + ((to[0] - from[0]) * i) / steps;
    const y = from[1] + ((to[1] - from[1]) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    await new Promise((r) => setTimeout(r, 16));
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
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
    await open(page);
    await swipe(page, Array.from({ length: 330 }, (_, i) => 22 + (i % 3)));
    await expectRest(page, "experience");
    const s = page.locator("#experience .page-scroll");
    expect(await s.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(4);
    // The next gesture moves on.
    await swipe(page, flick(60));
    await expectRest(page, ids[2]);
  });

  test("a hard flick into a tall section leaves it at its top", async ({ page }) => {
    await open(page);
    await swipe(page, flick(400));
    await expectRest(page, "experience");
    expect(await inner(page, "experience")).toBe(0);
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
    await open(page);
    await page.keyboard.press("ArrowDown");
    const seen = await page.evaluate(async () => {
      const top = document.getElementById("top")!;
      const next = document.getElementById("experience")!;
      const out: number[][] = [];
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        out.push([top.getBoundingClientRect().top, next.getBoundingClientRect().top]);
      }
      return out;
    });
    expect(seen.some(([, y]) => y > 50 && y < 800)).toBe(true);
    for (const [y] of seen) expect(Math.abs(y)).toBeLessThan(1);
    await expectAt(page, "experience");
    await expect(page.locator("#top")).toHaveCSS("transform", "none");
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
    await open(page, "/#experience");
    await expectAt(page, "experience");
    const cdp = await page.context().newCDPSession(page);
    await drag(cdp, [200, 600], [200, 350]);
    await expect.poll(() => inner(page, "experience")).toBeGreaterThan(150);
    expect(await at(page)).toBe("experience");
    const left = () =>
      page.locator("#experience .page-scroll").evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop);
    for (let i = 0; i < 12 && (await left()) > 3; i++) {
      await drag(cdp, [200, 700], [200, 150]);
      await page.waitForTimeout(500);
    }
    await expectRest(page, "experience");
    await drag(cdp, [200, 600], [200, 500]);
    await expectRest(page, "p-decision-guard");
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
  test("arrows, Space, Page keys, Home and End", async ({ page }) => {
    await open(page);
    await page.keyboard.press("End");
    await expectRest(page, "contact");
    await page.keyboard.press("PageUp");
    await expectAt(page, "about");
    await page.keyboard.press("ArrowUp");
    await expectAt(page, "court");
    await page.keyboard.press("Space");
    await expectAt(page, "about");
    await page.keyboard.press("Shift+Space");
    await expectAt(page, "court");
    await page.keyboard.press("Home");
    await expectRest(page, "top");
    await page.keyboard.press("ArrowDown");
    await expectAt(page, "experience");
    // Taller than the screen, so a key reads on first.
    await page.keyboard.press("PageDown");
    await expect.poll(() => inner(page, "experience")).toBeGreaterThan(100);
    expect(await at(page)).toBe("experience");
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
    expect(await find("forced hosting moves")).toBe(true);
    await expectRest(page, "p-metaplay");
    expect(await find("Partnering with AI in the Workplace")).toBe(true);
    await expectRest(page, "certs");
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
    await page.getByRole("link", { name: "How I built Decision Guard" }).focus();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "How I built MetaPlay" })).toBeFocused();
    await expectRest(page, "p-metaplay");
    await page.keyboard.press("Shift+Tab");
    await expectRest(page, "p-decision-guard");
  });

  test("a reload and the browser's Back return to the section", async ({ page }) => {
    await open(page, "/#p-pathfinder");
    await expectAt(page, "p-pathfinder");
    await page.reload();
    await expectRest(page, "p-pathfinder");
    await page.getByRole("link", { name: "How I built Pathfinder" }).click();
    await expect(page).toHaveURL(/\/projects\/pathfinder$/);
    await page.goBack();
    await expectRest(page, "p-pathfinder");
  });

  for (const [old, now] of [
    ["projects", "p-decision-guard"],
    ["work", "p-decision-guard"],
    ["leadership", "experience"],
    ["google", "mentorship"],
    ["story-retail", "experience"],
    ["story-president", "experience"],
  ]) {
    test(`an old #${old} link lands on ${now}`, async ({ page }) => {
      await open(page, `/#${old}`);
      await expectRest(page, now);
    });
  }

  test("the next button reads on, moves on, and ends back at the top", async ({ page }) => {
    await open(page, "/#certs");
    await expectAt(page, "certs");
    await page.locator(".next-button").click();
    await expectRest(page, "mentorship");
    await expect(page.locator(".next-button")).toHaveText("Tennis");
    await page.goto("/#experience");
    await expect(page.locator(".next-button")).toHaveText("Read on");
    await page.locator(".next-button").click();
    await expect.poll(() => inner(page, "experience")).toBeGreaterThan(100);
    expect(await at(page)).toBe("experience");
    await page.goto("/#contact");
    await expect(page.locator(".next-button")).toHaveText("Back to top");
    await page.locator(".next-button").click();
    await expectRest(page, "top");
  });

  test("text fades out before it reaches the next button, and shows whole at the end", async ({ page }) => {
    await open(page, "/#experience");
    const s = page.locator("#experience .page-scroll");
    await expect(s).toHaveAttribute("data-more", "");
    await expect(s).toHaveCSS("mask-image", /linear-gradient/);
    await s.evaluate((el) => (el.scrollTop = el.scrollHeight));
    await expect(s).not.toHaveAttribute("data-more", "");
    const last = (await s.locator("p").last().boundingBox())!;
    expect(last.y + last.height).toBeLessThan((await page.locator(".next-button").boundingBox())!.y);
  });
});

/* Every word on the page, whatever is hidden or cut off counted as missing. */
async function expectOrdinary(page: Page) {
  const bad = await page.evaluate(() => {
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>(".page :is(h1, h2, h3, p, li, a)").forEach((el) => {
      if (getComputedStyle(el).display === "none" || el.closest("dialog")) return;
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
