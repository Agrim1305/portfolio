import { expect, test, type Page } from "@playwright/test";
import { drag, expectRest, home, leave, open, push, returning } from "./visit";

/* The wall of work, turned the two ways it can be: by the page's own scroll,
   with a wheel or a finger, and by a finger sideways. What its windows open is in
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
/* How far the squares over Work are open, 0 to 1. */
const opened = (page: Page) => page.locator("#work").evaluate((el) => Number(el.style.getPropertyValue("--open")));

test("scrolling goes through all eight projects, and only the last one leaves Work", async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  // A mouse in a narrow window scrolls through them too.
  if (!isMobile) await page.setViewportSize({ width: 600, height: 800 });
  await home(page);
  await leave(page, 1, isMobile);
  await page.locator("#work[data-drawn]").waitFor();
  for (const [i, id] of WALL.entries()) {
    await expectRest(page, "work", i);
    await expect(now(page)).toHaveAttribute("data-card", id);
    expect(await opened(page)).toBe(1);
    await (i < WALL.length - 1 ? push : leave)(page, 1, isMobile);
  }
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
    await drag(page, [width * 0.7, y], [width * 0.4, y]);
    await expectRest(page, "work", 1);
    await drag(page, [width * 0.95, y], [width * 0.05, y], 90);
    await expectRest(page, "work", 2);
    await expect(now(page)).toHaveAttribute("data-card", WALL[2]);
    await drag(page, [width * 0.3, y], [width * 0.6, y]);
    await expectRest(page, "work", 1);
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
});

test("after the last project the squares close over it and go on, and open on it again scrolled back", async ({ page, isMobile }) => {
  await wall(page);
  const last = WALL.length - 1;
  for (let i = 1; i <= last; i++) await page.keyboard.press("ArrowDown").then(() => expectRest(page, "work", i));
  expect(await opened(page)).toBe(1);
  await expect(page.locator("#work")).toHaveCSS("clip-path", "none");

  await leave(page, 1, isMobile);
  await expect.poll(() => opened(page), "they begin to close").toBeLessThan(1);
  // Nothing more is pushed.
  await expectRest(page, "skills");
  expect(await opened(page)).toBe(0);
  await expect(page.locator("#top")).not.toHaveAttribute("data-behind");

  await leave(page, -1, isMobile);
  await expectRest(page, "work", last);
  expect(await opened(page)).toBe(1);
  await expect(now(page)).toHaveAttribute("data-card", WALL[last]);
  await expect(page.locator("html")).not.toHaveAttribute("data-window");
});

test("nothing in Work can be pressed while the squares are still over it", async ({ page }) => {
  await wall(page);
  /* What a press in the middle would reach with the page there, and how far
     they are open. Read at once, before the page settles. */
  const middle = (screens: number) =>
    page.evaluate(async (screens) => {
      // A page left between two places goes on to one by itself: after that.
      for (let y = scrollY, since = performance.now(); performance.now() - since < 500; ) {
        await new Promise((r) => requestAnimationFrame(r));
        if (scrollY !== y) [y, since] = [scrollY, performance.now()];
      }
      const work = document.getElementById("work")!;
      const start = work.closest(".track")!.getBoundingClientRect().top + scrollY;
      scrollTo({ top: start + screens * innerHeight, behavior: "instant" });
      await new Promise((r) => requestAnimationFrame(r));
      const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return { link: hit?.closest("a, button")?.textContent ?? null, open: Number(work.style.getPropertyValue("--open")) };
    }, screens);
  // Opening, then closing after the last window.
  for (const screens of [-0.9, 7 * 0.52 + 0.6]) {
    const { link, open } = await middle(screens);
    expect(open).toBeGreaterThan(0.1);
    expect(open).toBeLessThan(0.95);
    expect(link).toBeNull();
    await expect(page.locator("#top .hero-cells")).toBeVisible();
  }
  const whole = await middle(0);
  expect(whole.open).toBe(1);
  expect(whole.link).not.toBeNull();
});

test("every card says its title, and the title opens the project", async ({ page, isMobile }) => {
  test.setTimeout(90_000);
  await wall(page);
  const say = page.locator("#work .ring-say");
  for (const [i, id] of WALL.entries()) {
    if (i) await page.keyboard.press("ArrowDown");
    await expectRest(page, "work", i);
    const card = page.locator(`#work [data-card="${id}"]`);
    const title = say.locator(".ring-title");
    // The same words as the list a screen reader gets.
    await expect(title).toHaveText((await card.getByRole("heading").textContent())!);
    await expect(page.locator("#work .ring-field")).toHaveText((await card.locator("p").first().textContent())!);
    const tops = await Promise.all(
      [".ring-title", "small", "p"].map((part) => say.locator(part).evaluate((el) => el.getBoundingClientRect().top)),
    );
    const [first, second, third] = isMobile ? [tops[1], tops[0], tops[2]] : tops;
    expect(first, id).toBeLessThan(second);
    expect(second, id).toBeLessThan(third);

    if (isMobile) await title.tap();
    else await title.click();
    const opened = page.locator(".room, dialog.story-window[open]");
    await expect(opened).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${id}$`));
    await expect.poll(() => opened.evaluate((el) => el.style.clipPath), { timeout: 12_000 }).toBe("");
    await page.keyboard.press("Escape");
    await expect(opened).toHaveCount(0);
    await expect(card.locator("a")).toBeFocused();
  }
});

test("the word behind the windows is a picture, and the heading is still there to be read out", async ({ page }) => {
  await wall(page);
  await expect(page.locator("#work .wall-back")).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByRole("heading", { level: 2, name: "Work", exact: true })).toHaveCount(1);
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
