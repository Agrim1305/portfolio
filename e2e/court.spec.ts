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

test("a chapter's story opens, and closes back to that chapter with focus where it was", async ({ page }) => {
  await open(page, "court");
  await expect(page.getByRole("group", { name: "Chapters" })).toHaveCount(0);
  for (const [i, name] of [
    [1, "Leadership"],
    [3, "Coaching"],
  ] as const) {
    while (!(await court(page).getAttribute("data-chapter"))?.includes(String(i))) {
      const at = Number((await court(page).getAttribute("data-chapter")) ?? 0);
      await page.keyboard.press("ArrowDown");
      await expectRest(page, "court", at + 1);
    }
    const read = page.getByRole("link", { name: `Read the story: ${name}` });
    await settled(read);
    await press(read);
    const story = page.locator("dialog.story-window");
    await expect(story).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/#story-${name === "Coaching" ? "coaching" : "president"}$`));
    await page.keyboard.press("Escape");
    await expect(story).toBeHidden();
    await expect(read).toBeFocused();
    await expectRest(page, "court", i);
  }
});

test("chapters change in place: only the one on screen can be seen or reached", async ({ page }) => {
  await open(page, "court");
  for (const i of [1, 2]) {
    await page.keyboard.press("ArrowDown");
    await expectRest(page, "court", i);
  }
  for (const [i, name] of NAMES.entries()) {
    const box = page.getByRole("group", { name, exact: true, includeHidden: true });
    if (i === 1) await expect(box).toBeVisible();
    else await expect.poll(() => box.evaluate((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }))).toBe(false);
  }
  await expect(court(page).getByRole("heading", { name: "I was a top-90 junior" })).toHaveCSS("opacity", "1");
});

for (const size of [undefined, [390, 664], [375, 667], [360, 640]] as const) {
  test(`on a phone${size ? ` of ${size.join(" by ")}` : ""} every photo is on screen, clear of Aris, and none is cut to a strip`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "the phone layout");
    if (size) await page.setViewportSize({ width: size[0], height: size[1] });
    await open(page, "court");
    for (const [i, name] of NAMES.entries()) {
      await page.keyboard.press("ArrowDown");
      await expectRest(page, "court", i + 1);
      const shown = page.getByRole("group", { name, exact: true });
      await settled(shown);
      const { words, cards, photos, aris } = await shown.evaluate((el) => {
        const box = (e: Element) => {
          const { left, top, right, bottom } = e.getBoundingClientRect();
          return { left, top, right, bottom };
        };
        return {
          words: box(el.querySelector(".chapter-words")!),
          cards: [...el.querySelectorAll(".chapter-columns > div > *")].filter((e) => e.checkVisibility()).map(box),
          photos: [...el.querySelectorAll<HTMLImageElement>("figure img")]
            .filter((img) => img.checkVisibility())
            .map((img) => {
              const [frame, real] = [img.clientWidth / img.clientHeight, Number(img.getAttribute("width")) / Number(img.getAttribute("height"))];
              return { alt: img.alt, high: img.clientHeight, whole: Math.min(frame / real, real / frame) };
            }),
          aris: box(document.querySelector("button.dock .cloud")!),
        };
      });
      expect(photos.length, name).toBeGreaterThan(0);
      for (const { alt, high, whole } of photos) {
        expect(whole, `how much of "${alt}" shows`).toBeGreaterThan(0.8);
        expect(high, alt).toBeGreaterThan(80);
      }
      for (const c of cards) {
        expect(c.top, name).toBeGreaterThanOrEqual(words.bottom);
        expect(c.left, name).toBeGreaterThanOrEqual(0);
        expect(c.right, name).toBeLessThanOrEqual(page.viewportSize()!.width);
        expect(c.right <= aris.left || c.bottom <= aris.top + 1, `${name}: a card touches Aris`).toBe(true);
      }
    }
  });
}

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
