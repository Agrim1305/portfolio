import { expect, test, type Locator, type Page } from "@playwright/test";
import { projects } from "../src/lib/projects";
import { mergerStory } from "../src/lib/stories";
import { home, open, openStory, press, returning, settled, STORIES, tabKey } from "./visit";

/* "How I built it" opens a story in a window over the page. Each button is a
   link to the same story as a page of its own. */

test.beforeEach(({ page }) => returning(page));

/* The room behind it carries the same name. */
const windowOf = (page: Page, name: string) => page.locator("dialog[open]").and(page.getByRole("dialog", { name }));

const openMetaplay = async (page: Page) => {
  await open(page, "p-metaplay");
  const link = page.getByRole("link", { name: "How I built it: MetaPlay" });
  await press(link);
  const story = windowOf(page, "MetaPlay");
  await expect(story).toBeVisible();
  // It slides open, and a button that moves under the mouse isn't pressed.
  const foot = story.locator(".story-foot");
  await expect(async () => {
    const at = await foot.boundingBox();
    await page.waitForTimeout(250);
    expect(await foot.boundingBox()).toEqual(at);
  }).toPass();
  return { link, story };
};

test("a story opens in place, with the page's own address, and closes back to it", async ({ page }) => {
  const { story } = await openMetaplay(page);
  await expect(page).toHaveURL(/\/projects\/metaplay$/);
  for (const part of ["Situation", "Task", "Action", "Result", "How it works", "For engineers"]) {
    await expect(story.getByRole("heading", { level: 3, name: part, exact: true })).toBeAttached();
  }
  await expect(story).toContainText("It is one place to discover games, build a collection and review them");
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
  const story = windowOf(page, "Pathfinder");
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
    await page.keyboard.press(tabKey(page));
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
  const next = windowOf(page, "Pathfinder");
  await expect(next).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/pathfinder$/);
  await expect.poll(() => next.locator(".story-pane").evaluate((el) => el.scrollTop)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page).toHaveURL(/#p-metaplay$/);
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
  // The first can land while the window is still opening.
  await expect(async () => {
    await page.mouse.wheel(0, 400);
    expect(await story.locator(".story-pane").evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  }).toPass();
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
  const story = windowOf(page, "Viemo Capital");
  await expect(story).toBeVisible();
  await expect(story).toContainText("The code is private, so there are no links here.");
  await page.keyboard.press("Escape");
  await expect(story).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-at", "experience");
  await page.getByRole("group", { name: "Parts of the Viemo Capital" }).getByRole("button", { name: "Result", exact: true }).click();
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
    const story = windowOf(page, name);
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
  const story = windowOf(page, "One tennis club");
  for (const { label, text } of mergerStory) {
    const beat = story.locator(".story-notes > li").filter({ hasText: text });
    await expect(beat.getByRole("heading", { name: label, exact: true })).toBeVisible();
    await expect(beat.getByText(text)).toBeVisible();
  }
});

/* Whatever a story keeps from a reader: a part folded away, or words that are
   there but don't show. */
const hidden = (story: Locator) =>
  story.evaluate((el) => {
    // Its own window, still closed, and what is only drawn, don't count.
    const inIt = (what: string) => [...el.querySelectorAll<HTMLElement>(what)].filter((e) => !e.closest("dialog:not([open]), [aria-hidden], .lab-picture"));
    const folded = inIt("details, summary, [aria-expanded]").map((e) => `${e.textContent} is folded`);
    const unseen = inIt("h1, h2, h3, h4, p, li, dt, dd, figcaption, pre")
      .filter((e) => !e.getBoundingClientRect().height || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
      .map((e) => `${e.textContent} is hidden`);
    return [...folded, ...unseen];
  });

test.describe("nothing in a story is folded away", () => {
  test("every project's page has all of it to read, with no plus signs and nothing to click", async ({ page }) => {
    test.setTimeout(60_000);
    for (const p of projects) {
      await page.goto(`/projects/${p.slug}`);
      const story = page.locator("main .story");
      await expect.poll(() => hidden(story), p.slug).toEqual([]);
      const { steps, repeats = [], situation, situationMore, task, taskMore } = p.telling;
      // A point told in full elsewhere on the page is left out here.
      const details = p.actions.filter((_, i) => !repeats.includes(i) || steps.some((s) => s.action === i)).map((a) => a.detail);
      const said = (await story.innerText()).replace(/\s+/g, " ");
      for (const words of [situation, situationMore, task, taskMore, ...steps.map((s) => s.line), ...details, p.result, ...(p.deepDive?.body ?? [])])
        if (words) expect(said, p.slug).toContain(words.replace(/\s+/g, " "));
    }
  });

  test("nor in the window, under reduced motion", async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const id of STORIES) {
      await page.goto("about:blank");
      const story = (await openStory(page, id)).locator(".story");
      await expect.poll(() => hidden(story), id).toEqual([]);
    }
  });

  test.describe("with JavaScript off", () => {
    test.use({ javaScriptEnabled: false });
    test("nor on a page of its own", async ({ page }) => {
      for (const path of ["/projects/metaplay", "/projects/pathfinder", "/experience/viemo-capital"]) {
        await page.goto(path);
        await expect.poll(() => hidden(page.locator("main .story")), path).toEqual([]);
      }
      await page.goto("/projects/metaplay");
      await expect(page.getByRole("heading", { name: "What broke, and how I fixed it" })).toBeVisible();
    });
  });
});

test("the name of each part stays beside it while it is read, on a wide window", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone has no room beside it");
  const { story } = await openMetaplay(page);
  const part = story.locator('[data-part="Action"]');
  const places = await part.evaluate(async (part) => {
    const pane = part.closest(".story-pane")!;
    const name = part.querySelector("h3")!;
    const at = pane.scrollTop + part.getBoundingClientRect().top;
    const out: number[] = [];
    for (const by of [150, 300, 450]) {
      pane.scrollTo({ top: at + by, behavior: "instant" });
      await new Promise((r) => setTimeout(r, 900));
      out.push(name.getBoundingClientRect().top);
    }
    return out;
  });
  for (const top of places) expect(top).toBeCloseTo(places[0], -1);
  await expect(part.locator("h3")).toBeInViewport({ ratio: 1 });
});

test("a story closed at once and another opened from the next address both close", async ({ page, browserName }) => {
  await home(page);
  const window = page.locator("dialog[open]");
  for (const room of ["experience", "p-decision-guard", "p-metaplay"]) {
    // Every step on the heels of the last, as fast as the page allows.
    await page.evaluate((room) => void (location.hash = room), room);
    await expect(page.locator(".room")).toHaveAttribute("aria-labelledby", `${room}-title`);
    await page.locator(".room a[data-expand]").first().evaluate((el) => (el as HTMLElement).click());
    await window.waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    // Safari tells the page of a new address a moment late, so there no faster
    // than a person.
    if (browserName !== "chromium") await page.waitForTimeout(250);
  }
  await expect(page).toHaveURL(/#p-metaplay$/);
});

test("with a modifier key held, the button is an ordinary link", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "a keyboard is a desktop input");
  await home(page);
  await page.goto("/#p-metaplay");
  await expect(page.locator("html[data-at='p-metaplay']")).toHaveCount(1);
  await settled(page.locator("#p-metaplay .project-links"));
  // The new tab, or the new tab asking for the page: Playwright sometimes
  // reports only one of the two, in WebKit the tab, on a slow machine the other.
  await Promise.all([
    Promise.any([
      context.waitForEvent("request", (r) => r.isNavigationRequest() && r.url().endsWith("/projects/metaplay")),
      context.waitForEvent("page", (tab) => tab.url().endsWith("/projects/metaplay")),
    ]),
    // Held as long as a finger holds it: Chromium sometimes drops the new tab
    // when the press and the release share a millisecond.
    page.getByRole("link", { name: "How I built it: MetaPlay" }).click({ modifiers: ["ControlOrMeta"], delay: 80 }),
  ]);
  // It opened beside this page, which stayed as it was.
  await expect(page).toHaveURL(/\/#p-metaplay$/);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("the window and the page of its own tell the same story", async ({ page }) => {
  const told = (el: Element) => {
    const copy = el.cloneNode(true) as Element;
    // The drawing counts as it runs, so it is never at the same number twice.
    copy.querySelectorAll(".lab-picture").forEach((drawing) => drawing.remove());
    return copy.textContent!.replace(/All projects|Try it/g, "");
  };
  for (const slug of ["metaplay", "adelaide-rising-stars"]) {
    await page.goto(`/projects/${slug}`);
    const own = page.locator("main .story");
    for (const part of ["Situation", "Task", "Action", "Result"])
      await expect(own.getByRole("heading", { name: part, exact: true })).toBeVisible();
    const alone = await own.evaluate(told);
    await page.goto(`/#p-${slug}`);
    await page.locator(`#p-${slug}`).getByRole("link", { name: /^How I built it/ }).click();
    const shown = page.locator("dialog[open] .story");
    await expect(shown).toBeVisible();
    // The page also has its links under the title.
    const links = await page.evaluate(() => [...document.querySelectorAll(".story-foot a[target]")].map((a) => a.textContent).join(""));
    expect(alone.replace(links, "")).toBe(await shown.evaluate(told));
  }
});
