import { expect, test, type Page } from "@playwright/test";
import { drag, expectRest, home, open, push, readToEnd, returning } from "./visit";

/* The wall of work, turned the two ways it can be: by the page's own scroll
   with a mouse, and by a finger sideways. What its windows open is in
   rooms.spec.ts. */

test.beforeEach(({ page }) => returning(page));

const WALL = [
  "experience",
  "p-metaplay",
  "p-decision-guard",
  "concurrent-video-player",
  "p-pathfinder",
  "portfolio-ai-assistant",
  "p-adelaide-rising-stars",
  "pacific-village-explorer",
];
const now = (page: Page) => page.locator("#work [data-card][data-now]");
const wall = async (page: Page) => {
  await open(page, "work");
  await page.locator("#work[data-drawn]").waitFor();
  await expectRest(page, "work", 0);
};
/* How far the window onto Work is open, 0 to 1. */
const opened = (page: Page) => page.locator("#work").evaluate((el) => Number(el.style.getPropertyValue("--open")));

test("with a mouse in a narrow window, scrolling goes through all eight projects and on", async ({ page, isMobile }) => {
  test.skip(isMobile, "a mouse");
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 600, height: 800 });
  await home(page);
  await readToEnd(page, "top");
  await page.locator("#work[data-drawn]").waitFor();
  for (const [i, id] of WALL.entries()) {
    await expectRest(page, "work", i);
    await expect(now(page)).toHaveAttribute("data-card", id);
    if (i < WALL.length - 1) await push(page, 1, false);
  }
  await readToEnd(page, "work");
  await expectRest(page, "work", "shut");
  await push(page, 1, false);
  await expectRest(page, "skills");
});

test.describe("under a finger", () => {
  test.skip(({ isMobile }) => !isMobile, "touch");
  const nothingOpened = async (page: Page) => {
    await page.waitForTimeout(700);
    expect(new URL(page.url()).hash).toBe("#work");
    await expect(page.locator(".room, dialog[open]")).toHaveCount(0);
  };

  /* The part of a window that is on screen: its middle, and how wide it is. */
  const seen = (page: Page, id: string) =>
    page.locator(`#work [data-card="${id}"]`).evaluate((li) => {
      const r = li.getBoundingClientRect();
      const [left, right] = [Math.max(0, r.left), Math.min(innerWidth, r.right)];
      return { x: (left + right) / 2, y: r.top + r.height / 2, wide: right - left };
    });

  test("a good strip of the next project shows beside it", async ({ page }) => {
    for (const [width, height] of [[360, 640], [390, 664], [390, 844], [402, 681], [402, 874]]) {
      await page.goto("about:blank");
      await page.setViewportSize({ width, height });
      await wall(page);
      expect((await seen(page, WALL[1])).wide, `at ${width} by ${height}`).toBeGreaterThanOrEqual(35);
    }
  });

  test("a sideways swipe turns one project, however far or fast, and opens nothing", async ({ page }) => {
    await wall(page);
    const { width, height } = page.viewportSize()!;
    const y = height * 0.35;
    const before = await page.evaluate(() => window.scrollY);
    await drag(page, [width * 0.7, y], [width * 0.4, y]);
    await expectRest(page, "work", 1);
    await drag(page, [width * 0.95, y], [width * 0.05, y], 90);
    await expectRest(page, "work", 2);
    await expect(now(page)).toHaveAttribute("data-card", WALL[2]);
    await drag(page, [width * 0.3, y], [width * 0.6, y]);
    await expectRest(page, "work", 1);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await nothingOpened(page);
  });

  test("a tap on the project beside it turns to it, and a tap on the middle one opens it", async ({ page }) => {
    await wall(page);
    const beside = await seen(page, WALL[1]);
    await page.touchscreen.tap(beside.x, beside.y);
    await expect(now(page)).toHaveAttribute("data-card", WALL[1]);
    await nothingOpened(page);
    await expectRest(page, "work", 1);

    const middle = await seen(page, WALL[1]);
    await page.touchscreen.tap(middle.x, middle.y);
    await expect(page.locator(".room")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/#${WALL[1]}$`));
  });

  test("swiping up leaves it for the next section, from any project", async ({ page }) => {
    await wall(page);
    const { width, height } = page.viewportSize()!;
    await drag(page, [width * 0.7, height * 0.35], [width * 0.3, height * 0.35]);
    await expectRest(page, "work", 1);
    for (let i = 0; i < 12 && (await page.locator('html[data-at="work"]').count()); i++) {
      await drag(page, [width / 2, height * 0.75], [width / 2, height * 0.25]);
      await page.waitForTimeout(900);
    }
    await expectRest(page, "skills");
  });
});

test("after the last project it closes back to its window, and opens again scrolled back", async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  await wall(page);
  if (!isMobile) {
    for (let i = 1; i < WALL.length; i++) {
      await push(page, 1, false);
      await expectRest(page, "work", i);
    }
  }
  const last = isMobile ? 0 : WALL.length - 1;
  expect(await opened(page)).toBe(1);
  await expect(page.locator("#work")).toHaveCSS("clip-path", "none");
  /* How big the window is, from how its page is cut. */
  const size = () =>
    page.locator("#work").evaluate((el) => {
      const [top, side] = el.style.clipPath.match(/-?[\d.]+(?=px)/g)!.map(Number);
      return { high: innerHeight - 2 * top, wide: innerWidth - 2 * side };
    });

  await push(page, 1, isMobile);
  await expect.poll(() => opened(page), "it begins to close").toBeLessThan(1);
  await expect(page.locator("html")).toHaveAttribute("data-window", "");
  /* That push is still gliding, for seconds where there is no graphics card. A
     finger's holds the page for 0.75s, even once it has stopped moving it. */
  await expect(async () => {
    const at = await page.evaluate(() => window.scrollY);
    await page.waitForTimeout(900);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    expect(await page.evaluate(() => window.scrollY)).toBe(at);
  }).toPass();
  await readToEnd(page, "work");
  await expectRest(page, "work", "shut");
  expect(await opened(page)).toBe(0);
  // The same window it opened from, on the first screen's own squares.
  const { width, height } = page.viewportSize()!;
  const { wide, high } = await size();
  expect(wide).toBeCloseTo(Math.min(width * 0.56, height * 0.36), -1);
  expect(high).toBeCloseTo(Math.min(height * 0.74, 640), -1);
  await expect(page.locator("#top")).toHaveAttribute("data-behind", "");
  await expect(page.locator("#top .hero-cells")).toBeVisible();
  await expect(page.locator("#work .wall-sign")).toBeInViewport();
  // Nothing in it can be pressed by accident while it is only a window.
  const middle = () =>
    page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.closest("a, button")?.textContent ?? null);
  expect(await middle()).toBeNull();

  await readToEnd(page, "work", -1);
  await expect.poll(() => opened(page)).toBe(1);
  await expectRest(page, "work", last);
  await expect(now(page)).toHaveAttribute("data-card", WALL[last]);
  await expect(page.locator("html")).not.toHaveAttribute("data-window");
});

test("moving the mouse over the wall moves nothing on it", async ({ page, isMobile }) => {
  test.skip(isMobile, "a mouse");
  // Everything that says where a thing is drawn goes to the graphics card as
  // one of these; the moving picture in Viemo Capital's window does not.
  await page.addInitScript(() => {
    const w = window as unknown as { sent: Set<string> };
    w.sent = new Set();
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext])
      for (const name of ["uniform1f", "uniform2f", "uniform3f", "uniform4f"] as const) {
        const real = prototype[name] as (...args: unknown[]) => void;
        prototype[name] = function (this: unknown, at: unknown, ...values: number[]) {
          w.sent.add(values.join());
          real.call(this, at, ...values);
        } as never;
      }
  });
  await wall(page);
  await page.waitForTimeout(1500);
  const look = async (during: () => Promise<unknown>) => {
    await page.evaluate(() => (window as unknown as { sent: Set<string> }).sent.clear());
    await during();
    return page.evaluate(() => ({
      drawn: [...(window as unknown as { sent: Set<string> }).sent].sort(),
      windows: [...document.querySelectorAll<HTMLElement>("#work .ring-list > li")].map((li) => li.style.transform),
    }));
  };
  const still = await look(() => page.waitForTimeout(600));
  expect(still.drawn.length).toBeGreaterThan(10);
  const { width, height } = page.viewportSize()!;
  const moved = await look(async () => {
    for (const [x, y] of [[0.1, 0.2], [0.9, 0.3], [0.5, 0.5], [0.2, 0.8], [0.8, 0.9]]) {
      await page.mouse.move(width * x, height * y, { steps: 8 });
      await page.waitForTimeout(120);
    }
  });
  expect(moved).toEqual(still);
});
