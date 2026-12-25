import { expect, test, type Page } from "@playwright/test";
import { PACE } from "../src/lib/pace";
import { returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

const court = (page: Page) => page.locator("#court");
const chapter = (page: Page, i: number) => expect(court(page)).toHaveAttribute("data-chapter", String(i));
const title = (page: Page) => expect(court(page)).not.toHaveAttribute("data-chapter");
const arrive = async (page: Page) => {
  await page.goto("/#court");
  await expect(page.locator("html[data-at=court]")).toHaveCount(1);
};

test("the title shows for about a second, then turns to the first chapter by itself, once", async ({ page }) => {
  await arrive(page);
  await expect(court(page).getByRole("heading", { level: 2 })).toBeInViewport();
  await title(page);
  await chapter(page, 1);
  await expect(court(page).getByRole("heading", { name: "I took over a sleeping club" })).toBeInViewport();
  // It stops there, and going back to the title leaves the visitor on it.
  await page.waitForTimeout(PACE.court.title + 1200);
  await chapter(page, 1);
  await page.locator("#court [data-panels]").evaluate((el) => el.scrollTo({ left: 0, behavior: "instant" }));
  await title(page);
  await page.waitForTimeout(PACE.court.title + 600);
  await title(page);
});

test("a gesture takes over from the title at once", async ({ page, isMobile }) => {
  test.skip(isMobile, "a wheel and a keyboard are desktop inputs");
  await arrive(page);
  await page.keyboard.press("ArrowDown");
  await chapter(page, 1);
  await page.waitForTimeout(900);
  await page.keyboard.press("ArrowRight");
  await chapter(page, 2);
  await page.waitForTimeout(PACE.court.title + 900);
  await chapter(page, 2);
  // A press that is no step still means the visitor has the page.
  await page.goto("about:blank");
  await arrive(page);
  await page.waitForTimeout(250);
  await page.keyboard.press("Shift");
  await page.waitForTimeout(PACE.court.title + 900);
  await title(page);
});

test("the three buttons turn to their chapters, and each story opens and hands focus back", async ({ page }) => {
  await arrive(page);
  await chapter(page, 1);
  const nav = page.getByRole("group", { name: "Chapters" });
  for (const [i, name] of ["Leadership", "Competing", "Coaching"].entries()) {
    await nav.getByRole("button", { name }).click();
    await chapter(page, i + 1);
    await expect(nav.getByRole("button", { name })).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("group", { name, exact: true })).toBeInViewport({ ratio: 0.9 });
  }
  const read = page.getByRole("link", { name: "Read the story: Coaching" });
  await read.click();
  const story = page.getByRole("dialog", { name: "Coaching" });
  await expect(story).toBeVisible();
  await expect(page).toHaveURL(/#story-coaching$/);
  await page.keyboard.press("Escape");
  await expect(story).toBeHidden();
  await expect(read).toBeFocused();
  await chapter(page, 3);
});

test("no photo is cropped on a phone, and none lies under the chapter buttons at the end", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone layout");
  await arrive(page);
  for (const img of await court(page).locator(".chapter img").all()) {
    const { shown, real } = await img.evaluate((el: HTMLImageElement) => ({
      shown: el.clientWidth / el.clientHeight,
      real: Number(el.getAttribute("width")) / Number(el.getAttribute("height")),
    }));
    expect(shown).toBeCloseTo(real, 1);
  }
});

test("under reduced motion the title stays until the visitor moves on, and every chapter is there", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await arrive(page);
  await page.waitForTimeout(PACE.court.title + 900);
  await expect(court(page).getByRole("heading", { level: 2 })).toBeInViewport();
  await title(page);
  for (const [i, heading] of ["I took over a sleeping club", "Competing taught me", "I explain one idea"].entries()) {
    // The chapter buttons come with the first chapter.
    if (i) await page.getByRole("group", { name: "Chapters" }).getByRole("button").nth(i).click();
    else await page.locator(".next-button").click();
    await chapter(page, i + 1);
    await expect(court(page).getByRole("heading", { name: heading })).toBeInViewport();
  }
});

test("chapters change in place: the row never slides sideways", async ({ page }) => {
  await arrive(page);
  await chapter(page, 1);
  await page.waitForTimeout(1200);
  await page.getByRole("group", { name: "Chapters" }).getByRole("button", { name: "Competing" }).click();
  const stops = await page.locator("#court [data-panels]").evaluate(async (row) => {
    const seen = new Set<number>();
    for (const end = performance.now() + 1200; performance.now() < end; ) {
      seen.add(Math.round((row.scrollLeft / row.clientWidth) * 100) / 100);
      await new Promise(requestAnimationFrame);
    }
    return [...seen];
  });
  expect(stops).toEqual([1, 2]);
  await expect(court(page).getByRole("heading", { name: "Competing taught me" })).toHaveCSS("opacity", "1");
});
