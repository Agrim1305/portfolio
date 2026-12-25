import { expect, test, type Locator, type Page } from "@playwright/test";
import { returning } from "./visit";

/* The page scrolls natively. Selected work, Built on court and the journey
   are native sideways rows: the vertical wheel is always the page's, a
   sideways swipe is the row's, and buttons and arrow keys move one stop. */

test.fixme(true, "To retire: these three rows are gone. The one row left, in Skills, is covered in skills.spec.ts");
test.beforeEach(({ page }) => returning(page));

type Row = {
  name: string;
  /** What scrolls sideways. */
  scroller: (page: Page) => Locator;
  /** What takes focus for the arrow keys. */
  region: (page: Page) => Locator;
  next: (page: Page) => Locator;
  prev: (page: Page) => Locator;
};

const rows: Row[] = [
  {
    name: "Selected work",
    scroller: (page) => page.getByRole("region", { name: "Selected work" }).locator("> div"),
    region: (page) => page.getByRole("region", { name: "Selected work" }),
    next: (page) => page.getByRole("button", { name: "Next project" }),
    prev: (page) => page.getByRole("button", { name: "Previous project" }),
  },
  {
    name: "Built on court",
    scroller: (page) => page.getByRole("region", { name: "Built on court" }),
    region: (page) => page.getByRole("region", { name: "Built on court" }),
    next: (page) => page.locator("#court").getByRole("button", { name: "Next stop" }).filter({ visible: true }),
    prev: (page) => page.locator("#court").getByRole("button", { name: "Previous stop" }).filter({ visible: true }),
  },
  {
    name: "A glimpse of my journey",
    scroller: (page) => page.locator(".journey-track"),
    region: (page) => page.getByRole("region", { name: "A glimpse of my journey" }),
    next: (page) => page.locator(".journey").getByRole("button", { name: "Next", exact: true }),
    prev: (page) => page.locator(".journey").getByRole("button", { name: "Previous", exact: true }),
  },
];

// Where each stop rests: its snap start, never past the end.
const stopsOf = (scroller: Locator) =>
  scroller.evaluate((el) => {
    const max = el.scrollWidth - el.clientWidth;
    const pad = parseFloat(getComputedStyle(el).scrollPaddingLeft) || 0;
    const origin = el.getBoundingClientRect().left - el.scrollLeft + pad;
    return [...el.querySelectorAll<HTMLElement>("[data-stop]")]
      .filter((s) => getComputedStyle(s).scrollSnapAlign.includes("start"))
      .map((s) => Math.round(Math.min(max, Math.max(0, s.getBoundingClientRect().left - origin))));
  });
const left = (scroller: Locator) => scroller.evaluate((el) => Math.round(el.scrollLeft));
const pageY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

// Brings the row near the top of the screen, at rest.
async function toRow(page: Page, row: Row) {
  await row.scroller(page).evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 150, behavior: "instant" }));
  await page.waitForTimeout(200);
}

for (const row of rows) {
  test.describe(row.name, () => {
    test("a vertical wheel over the row scrolls the page, not the row", async ({ page, isMobile }) => {
      test.skip(isMobile, "no wheel on touch");
      await page.goto("/");
      await toRow(page, row);
      const before = await pageY(page);
      await row.scroller(page).hover({ position: { x: 200, y: 100 } });
      await page.mouse.wheel(0, 400);
      await expect.poll(() => pageY(page)).toBeGreaterThan(before + 200);
      expect(await left(row.scroller(page))).toBe(0);
    });

    test("a sideways swipe scrolls the row, not the page", async ({ page, isMobile }) => {
      test.skip(isMobile, "no wheel on touch");
      await page.goto("/");
      await toRow(page, row);
      await row.scroller(page).hover({ position: { x: 200, y: 100 } });
      // Read after the hover: under load Playwright may scroll the row into
      // view again to reach it, which is not the swipe's doing.
      const before = await pageY(page);
      // Past half a card, so a mandatory snap carries on rather than
      // settling back.
      await page.mouse.wheel(800, 0);
      await expect.poll(() => left(row.scroller(page))).toBeGreaterThan(100);
      expect(await pageY(page)).toBe(before);
    });

    test("buttons and arrow keys move exactly one stop", async ({ page, isMobile }) => {
      test.skip(isMobile, "the buttons are wider-screen controls; phones swipe");
      await page.goto("/");
      await toRow(page, row);
      const scroller = row.scroller(page);
      const stops = await stopsOf(scroller);
      const restsAt = async (i: number) => {
        await expect.poll(() => left(scroller)).toBe(stops[i]);
        // Still there once the glide and any snap are over.
        await page.waitForTimeout(400);
        expect(await left(scroller)).toBe(stops[i]);
      };
      await expect(row.prev(page)).toBeDisabled();
      await row.next(page).click();
      await restsAt(1);
      await row.next(page).click();
      await restsAt(2);
      await row.prev(page).click();
      await restsAt(1);
      await row.region(page).focus();
      await page.keyboard.press("ArrowRight");
      await restsAt(2);
      await page.keyboard.press("ArrowLeft");
      await restsAt(1);
    });

    test("a mouse drag scrolls the row and comes to rest on a stop, opening nothing", async ({ page, isMobile }) => {
      test.skip(isMobile, "the mouse is a desktop input");
      await page.goto("/");
      await toRow(page, row);
      const scroller = row.scroller(page);
      const box = (await scroller.boundingBox())!;
      const y = box.y + 120;
      await page.mouse.move(box.x + 700, y);
      await page.mouse.down();
      for (let x = 700; x >= 300; x -= 40) await page.mouse.move(box.x + x, y);
      await page.mouse.up();
      const stops = await stopsOf(scroller);
      await expect.poll(async () => stops.includes(await left(scroller))).toBe(true);
      expect(await left(scroller)).toBeGreaterThan(0);
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      expect(new URL(page.url()).pathname).toBe("/");
    });
  });
}

/* The two photo rows move on by themselves, one stop every five seconds;
   Selected work never does, because its cards hold text. */
const autoRows = [
  { row: rows[1], button: (page: Page, verb: string) => page.getByRole("button", { name: `${verb} Built on court` }) },
  { row: rows[2], button: (page: Page, verb: string) => page.getByRole("button", { name: `${verb} the journey` }) },
];

for (const { row, button } of autoRows) {
  test.describe(`${row.name} moves by itself`, () => {
    // Real time: each test waits out the five seconds at least once.
    test.setTimeout(45_000);

    test("one stop after five seconds on screen, and Selected work stays put", async ({ page }) => {
      await page.goto("/");
      await toRow(page, row);
      await page.mouse.move(5, 5);
      const stops = await stopsOf(row.scroller(page));
      await expect(button(page, "Pause")).toBeVisible();
      await page.waitForTimeout(3000);
      expect(await left(row.scroller(page))).toBe(0);
      await expect.poll(() => left(row.scroller(page)), { timeout: 6000 }).toBe(stops[1]);
      await expect.poll(() => left(row.scroller(page)), { timeout: 8000 }).toBe(stops[2]);
      expect(await left(rows[0].scroller(page))).toBe(0);
    });

    test("it does not move while it is off screen", async ({ page }) => {
      await page.goto("/");
      await page.waitForTimeout(6500);
      expect(await left(row.scroller(page))).toBe(0);
    });

    test("it waits while the pointer is over it or its region has focus", async ({ page, isMobile }) => {
      await page.goto("/");
      await toRow(page, row);
      if (!isMobile) {
        await row.scroller(page).hover({ position: { x: 200, y: 100 } });
        await page.waitForTimeout(6500);
        expect(await left(row.scroller(page))).toBe(0);
        await page.mouse.move(5, 5);
      }
      await row.region(page).focus({ preventScroll: true } as never);
      await page.waitForTimeout(6500);
      expect(await left(row.scroller(page))).toBe(0);
      await expect(button(page, "Pause")).toBeVisible();
    });

    test("the first press stops it for good, and the button starts it again", async ({ page, isMobile }) => {
      await page.goto("/");
      await toRow(page, row);
      const stops = await stopsOf(row.scroller(page));
      // A swipe on a phone, where the journey has no arrows; a press elsewhere.
      if (isMobile) await row.scroller(page).evaluate((el, x) => el.scrollTo({ left: x, behavior: "instant" }), stops[1]);
      else await row.next(page).click();
      await expect.poll(() => left(row.scroller(page))).toBe(stops[1]);
      await expect(button(page, "Play")).toBeVisible();
      // A click can scroll the page to reach its button; bring the row back
      // on screen, where it would move if it were going to.
      await toRow(page, row);
      await page.mouse.move(5, 5);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.waitForTimeout(6500);
      expect(await left(row.scroller(page))).toBe(stops[1]);

      await button(page, "Play").click();
      await expect(button(page, "Pause")).toBeVisible();
      await toRow(page, row);
      await page.mouse.move(5, 5);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await expect.poll(() => left(row.scroller(page)), { timeout: 9000 }).toBe(stops[2]);
    });

    test("under reduced motion it never moves and shows no button", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/");
      await toRow(page, row);
      await page.mouse.move(5, 5);
      await expect(button(page, "Pause")).toHaveCount(0);
      await expect(button(page, "Play")).toHaveCount(0);
      await page.waitForTimeout(6500);
      expect(await left(row.scroller(page))).toBe(0);
    });
  });
}

test("opening a journey photo stops the strip for good", async ({ page }) => {
  test.setTimeout(45_000);
  await page.goto("/");
  await toRow(page, rows[2]);
  await page.mouse.move(5, 5);
  await page.locator(".journey-track button").first().click();
  await expect(page.locator("dialog[open]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play the journey" })).toBeVisible();
  await toRow(page, rows[2]);
  await page.mouse.move(5, 5);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.waitForTimeout(6500);
  expect(await left(rows[2].scroller(page))).toBe(0);
});
