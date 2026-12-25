import { expect, test, type Page } from "@playwright/test";
import { mergerStory } from "../src/lib/stories";
import { reactReady } from "./react-ready";
import { home, returning } from "./visit";

/* "How I built it" opens a story in a window over the page. Each button is a
   link to the same story as a page of its own. */

test.beforeEach(({ page }) => returning(page));

/* The page change is over the page until it leaves (page-change.spec.ts). */
const uncovered = (page: Page) => expect(page.locator(".page-cover")).toHaveCount(0);

const openMetaplay = async (page: Page) => {
  await page.goto("/#p-metaplay");
  await expect(page.locator("html")).toHaveAttribute("data-at", "p-metaplay");
  const link = page.getByRole("link", { name: "How I built it: MetaPlay" });
  await link.click();
  const story = page.getByRole("dialog", { name: "MetaPlay" });
  await expect(story).toBeVisible();
  await uncovered(page);
  return { link, story };
};

test("a story opens in place, with the page's own address, and closes back to it", async ({ page }) => {
  const { story } = await openMetaplay(page);
  await expect(page).toHaveURL(/\/projects\/metaplay$/);
  for (const part of ["Situation", "Task", "Action", "Result", "How it works", "For engineers"]) {
    await expect(story.getByRole("heading", { level: 3, name: part, exact: true })).toBeAttached();
  }
  await expect(story).toContainText("MetaPlay started as a five-person university project");
  await story.getByRole("button", { name: "Close the story" }).click();
  await expect(story).toBeHidden();
  await expect(page).toHaveURL(/#p-metaplay$/);
});

test("keyboard: Enter opens, Escape closes, and focus returns to the button", async ({ page }) => {
  await page.goto("/#p-pathfinder");
  await expect(page.locator("html")).toHaveAttribute("data-at", "p-pathfinder");
  const link = page.getByRole("link", { name: "How I built it: Pathfinder" });
  await link.focus();
  await page.keyboard.press("Enter");
  const story = page.getByRole("dialog", { name: "Pathfinder" });
  await expect(story).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(story).toBeHidden();
  await expect(link).toBeFocused();
  await expect(page).toHaveURL(/#p-pathfinder$/);
  await expect(page.locator("html")).toHaveAttribute("data-at", "p-pathfinder");
});

test("Tab stays inside an open story", async ({ page, isMobile }) => {
  test.skip(isMobile, "a keyboard is a desktop input");
  const { story } = await openMetaplay(page);
  // A modal dialog's Tab order passes through the browser's own controls
  // (the body, to the page), never anything on the page behind.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    expect(await story.evaluate((el) => el.contains(document.activeElement) || document.activeElement === document.body)).toBe(true);
  }
});

test("Back closes an open story, and Forward opens it again", async ({ page }) => {
  const { story } = await openMetaplay(page);
  await page.goBack();
  await expect(story).toBeHidden();
  await expect(page.locator("#top")).toBeAttached();
  await page.goForward();
  await expect(story).toBeVisible();
});

test("Next story swaps in place, the address follows, and one close returns", async ({ page }) => {
  const { story } = await openMetaplay(page);
  await story.getByRole("link", { name: "Next story: Pathfinder" }).click();
  const next = page.getByRole("dialog", { name: "Pathfinder" });
  await expect(next).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/pathfinder$/);
  await expect.poll(() => next.locator(".story-pane").evaluate((el) => el.scrollTop)).toBe(0);
  await uncovered(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page).toHaveURL(/#p-metaplay$/);
});

test("opening, the next story and closing each go under the two sheets, which carry the story's name", async ({ page }) => {
  await page.goto("/#p-metaplay");
  const link = page.getByRole("link", { name: "How I built it: MetaPlay" });
  await expect(link).toBeVisible();
  await page.evaluate(() => {
    const w = window as unknown as { covers: string[] };
    w.covers = [];
    new MutationObserver((seen) => {
      for (const { addedNodes } of seen)
        for (const el of addedNodes) if (el instanceof HTMLElement && el.className === "page-cover") w.covers.push(`${el.children.length} ${el.textContent}`);
    }).observe(document.body, { childList: true });
  });
  await link.click();
  await uncovered(page);
  await page.getByRole("link", { name: "Next story: Pathfinder" }).click();
  await expect(page.getByRole("dialog", { name: "Pathfinder" })).toBeVisible();
  await uncovered(page);
  await page.goBack();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await uncovered(page);
  expect(await page.evaluate(() => (window as unknown as { covers: string[] }).covers)).toEqual(["2 MetaPlay", "2 Pathfinder", "2 MetaPlay"]);
});

test("Back pressed while a story is still coming in leaves it closed", async ({ page }) => {
  await page.goto("/#p-metaplay");
  await page.getByRole("link", { name: "How I built it: MetaPlay" }).click();
  await expect(page).toHaveURL(/\/projects\/metaplay$/);
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/#p-metaplay$/);
  await uncovered(page);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("on a story's own page, the next story and the way home go under the sheets", async ({ page }) => {
  await page.goto("/projects/metaplay");
  const next = page.locator("main").getByRole("link", { name: "Next story: Pathfinder" });
  await reactReady(next);
  await next.click();
  await expect(page.locator(".page-cover")).toHaveText("Pathfinder");
  await expect(page.getByRole("heading", { level: 1, name: "Pathfinder" })).toBeInViewport();
  await expect(page).toHaveURL(/\/projects\/pathfinder$/);
  await uncovered(page);
  await page.locator("main").getByRole("link", { name: "All projects" }).click();
  await expect(page.locator(".page-cover")).toHaveCount(1);
  await expect(page.locator("html")).toHaveAttribute("data-at", /./);
  await uncovered(page);
});

test("the parts jump, and the line shows how far you are", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones scroll");
  const { story } = await openMetaplay(page);
  await story.getByRole("button", { name: "Result" }).click();
  await expect(story.getByRole("button", { name: "Result" })).toHaveAttribute("aria-current", "true");
  await expect(story.getByRole("heading", { name: "Result", exact: true })).toBeInViewport();
});

test("a wheel over an open story scrolls it, not the page behind", async ({ page, isMobile }) => {
  test.skip(isMobile, "no wheel on touch");
  const { story } = await openMetaplay(page);
  const before = await page.evaluate(() => window.scrollY);
  await page.mouse.move(720, 600);
  await page.mouse.wheel(0, 400);
  await expect.poll(() => story.locator(".story-pane").evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  expect(await page.evaluate(() => window.scrollY)).toBe(before);
});

test("a link inside opens in a new tab, and the story stays", async ({ page, context }) => {
  await context.route(/github\.com|onrender\.com/, (route) => route.fulfill({ body: "ok" }));
  const { story } = await openMetaplay(page);
  const [tab] = await Promise.all([
    context.waitForEvent("page"),
    story.locator(".story-foot").getByRole("link", { name: "Source" }).click(),
  ]);
  expect(tab.url()).toContain("github.com");
  await tab.close();
  await expect(story).toBeVisible();
});

test("the internship's story opens from its button and from a shared link", async ({ page }) => {
  await page.goto("/#story-internship");
  const story = page.getByRole("dialog", { name: "Viemo Capital" });
  await expect(story).toBeVisible();
  await expect(story).toContainText("The code is private, so there are no links here.");
  await page.keyboard.press("Escape");
  await expect(story).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-at", "experience");
  await page.getByRole("button", { name: "Result", exact: true }).click();
  const open = page.getByRole("link", { name: "Read the full story" });
  await open.click();
  await expect(story).toBeVisible();
  await expect(page).toHaveURL(/#story-internship$/);
});

for (const { id, name, says, photos, next } of [
  {
    id: "president",
    name: "One tennis club",
    says: ["Found the common ground", "10 to 100+", "$7,000+", "Club of the Year"],
    photos: 5,
    next: "Next story: Coaching",
  },
  {
    id: "coaching",
    name: "Coaching",
    says: ["Explain it again, differently", "50+", "courts run at once"],
    photos: 1,
    next: "Next story: Decision Guard",
  },
]) {
  test(`the ${id} story opens from its shared link, whole, and closes onto Built on court`, async ({ page }) => {
    await page.goto(`/#story-${id}`);
    const story = page.getByRole("dialog", { name });
    await expect(story).toBeVisible();
    await expect(story.getByRole("heading", { level: 3 })).toContainText(["Situation", "Task", "Action", "Result", "The full story"]);
    for (const text of says) await expect(story).toContainText(text);
    // Every photo, never cropped, and nothing pretends to be code.
    await expect(story.locator("figure img")).toHaveCount(photos);
    await expect(story).not.toContainText("For engineers");
    await expect(story.getByRole("link", { name: next })).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(story).toBeHidden();
    await expect(page.locator("html")).toHaveAttribute("data-at", "court");
  });
}

test("the merger is told in full under the short story", async ({ page }) => {
  await page.goto("/#story-president");
  const story = page.getByRole("dialog", { name: "One tennis club" });
  for (const { label, text } of mergerStory) {
    await story.locator("summary", { hasText: label }).click();
    await expect(story.getByText(text)).toBeVisible();
  }
});

test("with a modifier key held, the button is an ordinary link", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "a keyboard is a desktop input");
  await home(page);
  await page.goto("/#p-metaplay");
  const [tab] = await Promise.all([
    context.waitForEvent("page"),
    // Held as long as a finger holds it: Chromium sometimes drops the new tab
    // when the press and the release share a millisecond.
    page.getByRole("link", { name: "How I built it: MetaPlay" }).click({ modifiers: ["ControlOrMeta"], delay: 80 }),
  ]);
  // A background tab loads slowly beside other tests.
  await expect(tab).toHaveURL(/\/projects\/metaplay$/, { timeout: 15_000 });
  await expect(tab.getByRole("heading", { level: 1, name: "MetaPlay" })).toBeVisible();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("the window and the page of its own tell the same story", async ({ page }) => {
  const told = (el: Element) => el.textContent!.replace(/All projects|Try it/g, "");
  for (const slug of ["metaplay", "adelaide-rising-stars"]) {
    await page.goto(`/projects/${slug}`);
    const own = page.locator("main .story");
    for (const part of ["Situation", "Task", "Action", "Result"])
      await expect(own.getByRole("heading", { name: part, exact: true })).toBeVisible();
    const alone = await own.evaluate(told);
    await page.goto(`/#p-${slug}`);
    await page.locator(`#p-${slug}`).getByRole("link", { name: /^How I built it/ }).click();
    const shown = page.getByRole("dialog").locator(".story");
    await expect(shown).toBeVisible();
    // The page also has its links under the title.
    const links = await page.evaluate(() => [...document.querySelectorAll(".story-foot a[target]")].map((a) => a.textContent).join(""));
    expect(alone.replace(links, "")).toBe(await shown.evaluate(told));
  }
});
