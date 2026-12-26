import { expect, test, type Page } from "@playwright/test";
import { expectRest, open, press, push, returning, settled } from "./visit";

test.beforeEach(({ page }) => returning(page));

const court = (page: Page) => page.locator("#court");
const chapter = (page: Page, i: number) => expect(court(page)).toHaveAttribute("data-chapter", String(i));
const title = (page: Page) => expect(court(page)).not.toHaveAttribute("data-chapter");
const NAMES = ["Leadership", "Competing", "Coaching"];

test("the title waits for a push, and each push shows one chapter", async ({ page, isMobile }) => {
  await open(page, "court");
  await expect(court(page).getByRole("heading", { level: 2, name: "Built on court" })).toBeInViewport();
  // Nothing turns by itself.
  await page.waitForTimeout(2500);
  await title(page);
  for (const [i, heading] of ["I took over a sleeping club", "I was a top-90 junior", "I explain one idea"].entries()) {
    await push(page, 1, isMobile);
    await expectRest(page, "court", i + 1);
    await chapter(page, i + 1);
    await expect(court(page).getByRole("heading", { name: heading })).toBeInViewport();
  }
});

test("the three buttons turn to their chapters, and each story opens and hands focus back", async ({ page }) => {
  await open(page, "court");
  const nav = page.getByRole("group", { name: "Chapters" });
  // They come with the first chapter.
  await page.keyboard.press("ArrowDown");
  await chapter(page, 1);
  for (const [i, name] of NAMES.entries()) {
    await nav.getByRole("button", { name }).click();
    await expectRest(page, "court", i + 1);
    await expect(nav.getByRole("button", { name })).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("group", { name, exact: true })).toBeInViewport({ ratio: 0.9 });
  }
  const read = page.getByRole("link", { name: "Read the story: Coaching" });
  await settled(read);
  await press(read);
  const story = page.getByRole("dialog", { name: "Coaching" });
  await expect(story).toBeVisible();
  await expect(page).toHaveURL(/#story-coaching$/);
  await page.keyboard.press("Escape");
  await expect(story).toBeHidden();
  await expect(read).toBeFocused();
  await expectRest(page, "court", 3);
});

test("chapters change in place: only the one on screen can be seen or reached", async ({ page }) => {
  await open(page, "court");
  await page.keyboard.press("ArrowDown");
  await expectRest(page, "court", 1);
  await page.getByRole("group", { name: "Chapters" }).getByRole("button", { name: "Competing" }).click();
  await expectRest(page, "court", 2);
  for (const [i, name] of NAMES.entries()) {
    const box = page.getByRole("group", { name, exact: true, includeHidden: true });
    if (i === 1) await expect(box).toBeVisible();
    else await expect.poll(() => box.evaluate((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))).toBe(false);
  }
  await expect(court(page).getByRole("heading", { name: "I was a top-90 junior" })).toHaveCSS("opacity", "1");
});

test("on a phone every photo is on screen, clear of the chapter buttons and Aris", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone layout");
  await open(page, "court");
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.press("ArrowDown");
    await expectRest(page, "court", i);
    const name = NAMES[i - 1];
    const shown = page.getByRole("group", { name, exact: true });
    await settled(shown);
    const { words, cards, buttons, aris } = await shown.evaluate((el) => {
      const box = (e: Element) => {
        const { left, top, right, bottom } = e.getBoundingClientRect();
        return { left, top, right, bottom, photo: e.matches("figure") };
      };
      return {
        words: box(el.querySelector(".chapter-words")!),
        cards: [...el.querySelectorAll(".chapter-columns > div > *")].filter((e) => e.checkVisibility()).map(box),
        buttons: [...document.querySelectorAll(".court-nav button")].map(box),
        aris: box(document.querySelector("button.dock .cloud")!),
      };
    });
    const top = Math.min(...buttons.map((b) => b.top));
    expect(cards.some((c) => c.photo), name).toBe(true);
    for (const c of cards) {
      expect(c.top, name).toBeGreaterThanOrEqual(words.bottom);
      expect(c.left, name).toBeGreaterThanOrEqual(0);
      expect(c.right, name).toBeLessThanOrEqual(page.viewportSize()!.width);
      // Squeezed, a photo is no longer one.
      expect(c.bottom - c.top, name).toBeGreaterThan(40);
      expect(c.bottom, name).toBeLessThanOrEqual(top);
    }
    for (const b of buttons) {
      expect(b.left, name).toBeGreaterThanOrEqual(0);
      expect(b.right <= aris.left || b.bottom <= aris.top, `${name}: the buttons touch Aris`).toBe(true);
    }
  }
});

test("under reduced motion nothing moves by itself, and every chapter is on the page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "court");
  await expect(court(page).getByRole("heading", { level: 2 })).toBeInViewport();
  await title(page);
  for (const heading of ["I took over a sleeping club", "I was a top-90 junior", "I explain one idea"]) {
    await expect(court(page).getByRole("heading", { name: heading })).toBeVisible();
  }
  await expect(court(page).locator("li").first()).toBeVisible();
});
