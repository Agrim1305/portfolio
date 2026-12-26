import { expect, test, type Page } from "@playwright/test";
import { drag, flick, open, push, returning, swipe } from "./visit";

/* Viemo Capital: its window on the wall grows into the page, then five parts
   turn over one another, one a gesture. */

test.beforeEach(({ page }) => returning(page));

const names = ["What it is", "Situation", "Task", "Action", "Result"];
const parts = (page: Page) => page.locator("#experience .viemo-panels > [role=group]");
const nav = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const viemo = async (page: Page) => {
  await open(page, "experience");
  await expect(parts(page)).toHaveCount(5);
};
/* At rest on a part: it is the only one to be seen, and whole. Anything else
   is a part left half way. */
const resting = (page: Page) =>
  parts(page).evaluateAll((els) => {
    const seen = els.filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    if (seen.length !== 1) return `${seen.length} parts at once`;
    const moved = [seen[0], ...seen[0].querySelectorAll<HTMLElement>("*")].filter((el) => {
      const { opacity, transform, filter } = (el as HTMLElement).style ?? {};
      return (opacity && opacity !== "1") || (transform && transform !== "none") || (filter && filter !== "none");
    });
    return moved.length ? `part ${els.indexOf(seen[0])}, still moving` : els.indexOf(seen[0]);
  });
async function expectPart(page: Page, n: number) {
  await expect.poll(() => resting(page), { timeout: 8000 }).toBe(n);
  await page.waitForTimeout(500);
  expect(await resting(page)).toBe(n);
  await expect(page.locator(".viemo-nav [aria-current]")).toHaveText(names[n]);
}

test("a gesture turns one part, however hard, and the last one does not leave the room", async ({ page, isMobile }) => {
  test.setTimeout(60_000);
  await viemo(page);
  for (let n = 1; n < 5; n++) {
    if (isMobile) await push(page, 1, true);
    else await swipe(page, flick(300));
    await expectPart(page, n);
  }
  await push(page, 1, isMobile);
  await expectPart(page, 4);
  await expect(page.locator("html")).toHaveAttribute("data-at", "experience");
  for (let n = 3; n >= 0; n--) {
    await push(page, -1, isMobile);
    await expectPart(page, n);
  }
  await push(page, -1, isMobile);
  await expectPart(page, 0);
});

test("it never rests half way: not by the scrollbar, nor when hurried", async ({ page }) => {
  await viemo(page);
  const pane = page.locator(".room");
  for (const share of [0.11, 0.37, 0.61, 0.88]) {
    await pane.evaluate((el, share) => (el.scrollTop = (el.scrollHeight - el.clientHeight) * share), share);
    await page.waitForTimeout(1400);
    expect(typeof (await resting(page)), `left at ${share}`).toBe("number");
  }
  // Pressed again before the last move is over.
  await nav(page, "What it is").click();
  await expectPart(page, 0);
  for (const name of ["Task", "Result", "Situation"]) {
    await nav(page, name).click();
    await page.waitForTimeout(200);
  }
  await expect.poll(async () => typeof (await resting(page)), { timeout: 5000 }).toBe("number");
});

test("arrow keys and the names turn it", async ({ page }) => {
  await viemo(page);
  await page.keyboard.press("ArrowDown");
  await expectPart(page, 1);
  await page.keyboard.press("ArrowUp");
  await expectPart(page, 0);
  await nav(page, "Result").click();
  await expectPart(page, 4);
  await nav(page, "Situation").click();
  await expectPart(page, 1);
});

test("on a phone, a very fast swipe still turns only one", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone layout");
  await viemo(page);
  const { width, height } = page.viewportSize()!;
  await drag(page, [width - 14, height * 0.85], [width - 14, height * 0.12], 80);
  await expectPart(page, 1);
});

test("every part is whole on a small phone and on an iPhone in Safari", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone layout");
  test.setTimeout(60_000);
  for (const [width, height] of [[375, 667], [402, 714], [360, 640]]) {
    await page.setViewportSize({ width, height });
    await page.goto("about:blank");
    await viemo(page);
    for (const [i, name] of names.entries()) {
      await nav(page, name).click();
      await expectPart(page, i);
      const [last, foot, wide] = await Promise.all([
        parts(page)
          .nth(i)
          .evaluate((p) => [...p.querySelectorAll("p, dt, dd, a, button")].reduce((y, e) => Math.max(y, e.getBoundingClientRect().bottom), 0)),
        page.locator(".viemo-nav").evaluate((el) => el.getBoundingClientRect().top),
        parts(page).nth(i).evaluate((p) => p.scrollWidth - p.clientWidth),
      ]);
      expect(last, `${name} at ${width}x${height}`).toBeLessThanOrEqual(foot + 1);
      expect(wide, `${name} at ${width}x${height}`).toBeLessThanOrEqual(1);
    }
  }
});

test("the keyboard reaches what a part holds once its name is pressed, never what is out of sight", async ({ page, isMobile }) => {
  test.skip(isMobile, "a keyboard is a desktop input");
  await viemo(page);
  const read = page.getByRole("link", { name: "Read the full story" });
  await expect(read).toBeHidden();
  await nav(page, "Result").focus();
  await page.keyboard.press("Enter");
  await expectPart(page, 4);
  await expect(read).toBeVisible();
  await read.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Viemo Capital" }).and(page.locator("dialog"))).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(read).toBeFocused();
  await expectPart(page, 4);
});

test("the wait runs at real speed and ends on the whole exchange", async ({ page }) => {
  await viemo(page);
  const talk = page.locator(".viemo-talk");
  await expect(talk).toHaveAttribute("data-playing", /./);
  await expect(page.locator(".viemo-wait b [aria-hidden]")).toHaveText("0.0 s");
  await expect(talk).not.toHaveAttribute("data-playing", /./, { timeout: 10000 });
  await expect(page.locator(".viemo-wait b [aria-hidden]")).toHaveText("1.9 s");
  await expect(talk.locator("[data-unsaid]")).toHaveCount(0);
});

test("under reduced motion the parts follow each other, finished", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await viemo(page);
  await expect(page.locator(".viemo-talk")).not.toHaveAttribute("data-playing", /./);
  await expect(page.locator(".viemo-wait b [aria-hidden]")).toHaveText("1.9 s");
  const tops = await parts(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  expect(new Set(tops).size).toBe(5);
  for (const part of await parts(page).all()) await expect(part).toBeVisible();
});
