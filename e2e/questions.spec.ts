import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sections } from "../src/lib/sections";
import { home, returning } from "./visit";

// These have no question of their own.
const QUIET = ["top", "more", "checks", "skills", "certs"];
const SECTIONS = sections.map((s) => s.id).filter((id) => !QUIET.includes(id));

// Scrolls a section into view the way a reader stops on it, then waits for
// the page to rest and the question to be offered.
async function restOn(page: Page, id: string) {
  await page.evaluate((id) => {
    const el = document.getElementById(id)!;
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: "instant" });
  }, id);
  await page.waitForTimeout(800);
}

const bubble = (page: Page) => page.locator("#dock-question");
// On phones the same dot marks a chat not yet opened; from md up it is hidden.
const dot = (page: Page) => page.locator("button.dock span.bg-accent").filter({ visible: true });
const cloud = (page: Page) => page.getByRole("button", { name: "Ask Aris, Agrim's AI assistant" });

// Every line of text, image and control on screen outside the assistant's
// corner, measured independently of the page's own check.
async function contentBoxes(page: Page) {
  return page.evaluate(() => {
    const corner = document.querySelector("button.dock")!.closest(".fixed")!;
    const boxes: { top: number; bottom: number; left: number; right: number }[] = [];
    const add = (r: DOMRect) => {
      if (r.width && r.height && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) boxes.push(r.toJSON());
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (!n.textContent!.trim() || corner.contains(el) || !el.checkVisibility({ visibilityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      [...range.getClientRects()].forEach(add);
    }
    // A picture behind a whole section is scenery, not something to read.
    document.querySelectorAll("img:not(.project-scene), video, button, a, input").forEach((el) => {
      if (!corner.contains(el) && el.checkVisibility({ visibilityProperty: true })) add(el.getBoundingClientRect());
    });
    return boxes;
  });
}
const overlaps = (a: DOMRect, b: { top: number; bottom: number; left: number; right: number }) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

test.beforeEach(({ page }) => returning(page));

for (const [width, height] of [
  [1280, 720],
  [1440, 900],
]) {
  test.describe(`section questions at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test("each section offers its question once, a bubble only where nothing is under it, otherwise a dot, and three a visit at most", async ({ page, isMobile }) => {
      test.skip(isMobile, "the wide-screen layout");
      await home(page);
      let seen = 0;
      for (const id of SECTIONS) {
        await restOn(page, id);
        if (seen === 3) {
          await expect(bubble(page), `${id}: past the three a visit`).toHaveCount(0);
          await expect(dot(page)).toHaveCount(0);
          continue;
        }
        await expect(bubble(page)).toBeAttached();
        const shown = await bubble(page).evaluate((el) => getComputedStyle(el).visibility === "visible");
        if (shown) {
          const box = await bubble(page).locator("> div").evaluate((el) => el.getBoundingClientRect().toJSON());
          const covered = (await contentBoxes(page)).filter((b) => overlaps(box, b));
          expect(covered, `${id}: the bubble covers content`).toEqual([]);
          await expect(dot(page)).toHaveCount(0);
        } else {
          // No room: a dot, and the question shows on hover, which sees it.
          await expect(dot(page), `${id}: no room, so a dot`).toBeVisible();
          await cloud(page).hover();
          await expect(bubble(page)).toBeVisible();
          await expect(dot(page)).toHaveCount(0);
          await page.mouse.move(10, 10);
        }
        seen++;
      }

      // Back through every section: seen questions never come back, and the
      // rest wait for the next visit.
      for (const id of SECTIONS) {
        await restOn(page, id);
        await expect(bubble(page), `${id} asked again`).toHaveCount(0);
        await expect(dot(page)).toHaveCount(0);
      }
    });
  });
}

test.describe("section questions", () => {
  // At this size Contact's corner is clear, so its question shows as a
  // bubble, and Experience's is a dot.
  test.use({ viewport: { width: 1280, height: 720 } });
  test.skip(({ isMobile }) => isMobile, "the wide-screen layout");

  test.beforeEach(async ({ page }) => {
    await page.route("/api/chat", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/x-ndjson; charset=utf-8",
        body: JSON.stringify({ type: "text", text: "Yes, with full working rights." }) + "\n",
      }),
    );
  });

  test("tapping a bubble opens the chat and sends its question", async ({ page }) => {
    await home(page);
    await restOn(page, "contact");
    await bubble(page).getByRole("button", { name: "Is he eligible to work in Australia?" }).click();
    const chat = page.getByRole("dialog", { name: "Aris" });
    await expect(chat.getByRole("log")).toContainText("Is he eligible to work in Australia?");
    await expect(chat.getByRole("log")).toContainText("Yes, with full working rights.");
    await expect(bubble(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(cloud(page)).toBeFocused();
  });

  test("on Built on court the bubble keeps off the tiles once they have arrived", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await home(page);
    await restOn(page, "court");
    for (const chapter of ["Leadership", "Competing"]) {
      await page.locator("#court").getByRole("button", { name: chapter, exact: true }).click();
      await expect(dot(page), chapter).toBeVisible();
      await expect(bubble(page), chapter).toBeHidden();
    }
  });

  test("a question still comes when the page starts up busy and hears late that the hero has gone", async ({ page }) => {
    // Holds a first "on screen" report until the next one, as a busy page does.
    await page.addInitScript(() => {
      window.IntersectionObserver = class extends IntersectionObserver {
        constructor(tell: IntersectionObserverCallback, options?: IntersectionObserverInit) {
          const held: IntersectionObserverEntry[] = [];
          super((reports, me) => {
            held.push(...reports);
            if (held.length > 1 || !held[0].isIntersecting) tell(held.splice(0), me);
          }, options);
        }
      };
    });
    await home(page);
    await restOn(page, "experience");
    await expect(dot(page)).toBeVisible();
  });

  test("a dot's question shows on hover and on focus, sends on click, and Escape puts it away", async ({ page }) => {
    await home(page);
    await restOn(page, "experience");
    await expect(dot(page)).toBeVisible();
    await expect(bubble(page)).toBeHidden();

    await cloud(page).focus();
    await expect(bubble(page)).toBeVisible();
    await expect(cloud(page)).toHaveAccessibleDescription("What did Agrim do at Viemo Capital?");
    // Tab goes from the cloud into its question, and the tooltip stays.
    await page.keyboard.press("Tab");
    await expect(bubble(page).getByRole("button", { name: "What did Agrim do at Viemo Capital?" })).toBeFocused();
    await expect(bubble(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bubble(page)).toBeHidden();
    await expect(cloud(page)).toBeFocused();

    await cloud(page).hover();
    await bubble(page).getByRole("button", { name: "What did Agrim do at Viemo Capital?" }).click();
    await expect(page.getByRole("dialog", { name: "Aris" }).getByRole("log")).toContainText(
      "What did Agrim do at Viemo Capital?",
    );
  });

  test("the Projects question names the project on screen", async ({ page }) => {
    await home(page);
    await restOn(page, "p-metaplay");
    await page.waitForTimeout(1500);
    await cloud(page).hover();
    await expect(bubble(page)).toContainText("How was MetaPlay built?");
  });

  test("dismissed stays dismissed, and nothing shows while the chat is open or the page moves", async ({ page }) => {
    await home(page);
    await restOn(page, "contact");
    await expect(bubble(page)).toBeVisible();
    await page.mouse.wheel(0, -60);
    await expect(bubble(page)).toHaveCount(0);
    await page.waitForTimeout(1100);
    await expect(bubble(page)).toBeVisible();

    await page.keyboard.press("ControlOrMeta+k");
    await expect(bubble(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(600);
    await expect(bubble(page)).toBeVisible();

    await bubble(page).getByRole("button", { name: "Dismiss this question" }).click();
    await expect(bubble(page)).toHaveCount(0);
    await expect(cloud(page)).toBeFocused();
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(1100);
    await expect(bubble(page)).toHaveCount(0);
  });

  test("passes axe with a bubble showing", async ({ page }) => {
    await home(page);
    await restOn(page, "contact");
    await expect(bubble(page)).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("button.dock").include("#dock-question").analyze();
    expect(violations).toEqual([]);
  });
});
