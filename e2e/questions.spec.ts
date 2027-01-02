import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sections } from "../src/lib/sections";
import { EXPLAIN, ON_SECTION } from "../src/lib/written-answers";
import { home, open, returning, settled, tabKey } from "./visit";

const offerOn = (id: string) => ON_SECTION[id].questions[0];
// None without the room for it on these, nor on Work, whose own is offered in
// the chat only.
const NEEDS_ROOM = ["p-decision-guard", "p-metaplay", "p-pathfinder", "skills"];
const SECTIONS = sections.map((s) => s.id).filter((id) => id !== "top" && id !== "work");

// The page rests this long before he asks.
const REST = 3500;

// Goes to a section or a room the way a link does, then waits for the page to
// rest and the question to be offered.
async function restOn(page: Page, id: string) {
  await page.evaluate((id) => void (window.location.hash = id), id);
  await expect(page.locator("html")).toHaveAttribute("data-at", id);
  await page.waitForTimeout(REST);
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
    // Under an open room the page can't be seen.
    const under = document.querySelector("main[inert]");
    const boxes: { top: number; bottom: number; left: number; right: number }[] = [];
    const add = (r: DOMRect) => {
      if (r.width && r.height && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) boxes.push(r.toJSON());
    };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement!;
      if (!n.textContent!.trim() || corner.contains(el) || under?.contains(el) || !el.checkVisibility({ visibilityProperty: true })) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      [...range.getClientRects()].forEach(add);
    }
    // A picture behind a whole section is scenery, not something to read.
    document.querySelectorAll("img:not(.project-scene), video, button, a, input").forEach((el) => {
      if (!corner.contains(el) && !under?.contains(el) && el.checkVisibility({ visibilityProperty: true })) add(el.getBoundingClientRect());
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

    test("each section offers one question, a bubble only where nothing is under it, otherwise a dot, and none once three are ignored", async ({ page, isMobile }) => {
      test.skip(isMobile, "the wide-screen layout");
      test.setTimeout(90_000);
      await home(page);
      let ignored = 0;
      for (const id of SECTIONS) {
        await restOn(page, id);
        if (ignored === 3 || (height < 780 && NEEDS_ROOM.includes(id))) {
          await expect(bubble(page), id).toHaveCount(0);
          await expect(dot(page)).toHaveCount(0);
          if (ignored === 3) break;
          continue;
        }
        await expect(bubble(page), id).toBeAttached();
        // Either the bubble or the dot, once what is under it has settled.
        let shown = false;
        await expect(async () => {
          shown = await bubble(page).evaluate((el) => getComputedStyle(el).visibility === "visible");
          expect(await dot(page).count(), id).toBe(shown ? 0 : 1);
        }).toPass();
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
        ignored++;
      }
      expect(ignored).toBe(3);
      // One he has asked before never comes back.
      await restOn(page, "experience");
      await expect(bubble(page)).toHaveCount(0);
    });
  });
}

test("no section is left without its question, even one that turns its own page first", async ({ page, isMobile }) => {
  test.skip(isMobile, "the wide-screen layout");
  test.setTimeout(90_000);
  await home(page);
  // These fill a short laptop screen, so there he stays quiet (section-questions.ts).
  const quiet = page.viewportSize()!.height < 780 ? ["p-decision-guard", "p-metaplay", "p-pathfinder", "skills"] : [];
  for (const id of SECTIONS.filter((id) => !quiet.includes(id))) {
    // As if each were the first section of the visit, so he never gives up.
    await page.evaluate(() => ["asked", "ignored"].forEach((key) => sessionStorage.removeItem(key)));
    await restOn(page, id);
    await expect(page.locator("#dock-question-text"), id).toHaveText(offerOn(id).q, { timeout: 8000 });
  }
});

test("every answer that points at something finds it on the page, once", async ({ page, isMobile }) => {
  test.setTimeout(60_000);
  for (const [id, { questions }] of Object.entries(ON_SECTION)) {
    if (questions.some((q) => q.point)) await open(page, id);
    for (const { q, point } of questions) {
      if (!point) continue;
      const target = page.locator(`#${id} ${point}`);
      await expect(target, `${id}: ${q}`).toHaveCount(1);
      if (!isMobile) expect(await target.evaluate((el) => el.checkVisibility()), `${id}: ${q}`).toBe(true);
    }
  }
});

test("never on Work, nor on a phone where a demo fills the screen", async ({ page, isMobile }) => {
  await home(page);
  for (const id of isMobile ? ["work", ...NEEDS_ROOM] : ["work"]) {
    await restOn(page, id);
    await expect(bubble(page), id).toHaveCount(0);
  }
});

test.describe("a question and its answer", () => {
  test.use({ viewport: { width: 1440, height: 900 } });
  test.skip(({ isMobile }) => isMobile, "the wide-screen layout");
  const answer = (page: Page) => page.locator(".spot-answer");

  // Brings the question up as a bubble or, with no room, by hovering him.
  const offer = async (page: Page, id: string) => {
    await restOn(page, id);
    await cloud(page).hover();
    return bubble(page).getByRole("button", { name: offerOn(id).q });
  };

  test("clicked, the page dims around the number and the answer opens beside it", async ({ page }) => {
    let calls = 0;
    page.on("request", (r) => void (r.url().includes("/api/chat") && calls++));
    await home(page);
    await (await offer(page, "p-metaplay")).click();
    await expect(answer(page)).toContainText(offerOn("p-metaplay").a);
    await expect(answer(page).getByRole("button", { name: "Got it" })).toBeFocused();
    await expect(page.getByRole("dialog", { name: "Aris" })).toBeHidden();
    const [ring, box, number] = await page.evaluate(() =>
      [".spot-ring", ".spot-answer", "#p-metaplay .project-number b"].map((s) => document.querySelector(s)!.getBoundingClientRect().toJSON()),
    );
    expect(ring.left).toBeLessThan(number.left);
    expect(ring.top).toBeLessThan(number.top + 12);
    expect(ring.bottom).toBeGreaterThan(number.bottom);
    expect(overlaps(box, ring)).toBe(false);
    expect(calls).toBe(0);
    await settled(answer(page));
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include(".spot-answer").analyze();
    expect(violations).toEqual([]);

    await answer(page).getByRole("button", { name: "Got it" }).click();
    await expect(answer(page)).toHaveCount(0);
    await expect(cloud(page)).toBeFocused();
  });

  test("Escape, a press elsewhere and moving on each put it away, and it can lead into the chat", async ({ page }) => {
    await home(page);
    const away = [
      () => page.keyboard.press("Escape"),
      () => page.mouse.click(720, 120),
      () => page.mouse.wheel(0, 120),
    ];
    for (const [i, id] of ["experience", "p-metaplay", "certs"].entries()) {
      await (await offer(page, id)).click();
      await expect(answer(page)).toBeVisible();
      await page.waitForTimeout(300);
      await away[i]();
      await expect(answer(page), id).toHaveCount(0);
    }
    // Answered questions are not ignored ones, so he still offers a fourth.
    await (await offer(page, "mentorship")).click();
    await answer(page).getByRole("button", { name: "Ask something else" }).click();
    await expect(answer(page)).toHaveCount(0);
    await expect(page.getByRole("dialog", { name: "Aris" })).toBeVisible();
  });

  test("a dot's question shows on focus, and Escape puts it away", async ({ page }) => {
    await home(page);
    await restOn(page, "experience");
    await expect(dot(page)).toBeVisible();
    await expect(bubble(page)).toBeHidden();
    await cloud(page).focus();
    await expect(bubble(page)).toBeVisible();
    await expect(cloud(page)).toHaveAccessibleDescription(offerOn("experience").q);
    // Tab goes from the cloud into its question, and the tooltip stays.
    await page.keyboard.press(tabKey(page));
    await expect(bubble(page).getByRole("button", { name: offerOn("experience").q })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(bubble(page)).toBeHidden();
    await expect(cloud(page)).toBeFocused();
  });

  // Focus is on the question, and then the question goes. Only the first and
  // the last of these move the room.
  for (const [what, go, moves] of [
    ["a scroll", async (page: Page) => {
      await page.mouse.move(700, 450);
      await page.mouse.wheel(0, 200);
    }, true],
    ["a resize", (page: Page) => page.setViewportSize({ width: 1420, height: 900 }), false],
    ["the pointer leaving", async (page: Page) => {
      await cloud(page).hover();
      await page.mouse.move(700, 450);
    }, false],
    ["the down arrow", (page: Page) => page.keyboard.press("ArrowDown"), true],
  ] as const) {
    test(`${what} takes the question away, and focus goes back to the cloud`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await home(page);
      await restOn(page, "experience");
      await expect(dot(page)).toBeVisible();
      await cloud(page).focus();
      await expect(bubble(page)).toBeVisible();
      await page.keyboard.press(tabKey(page));
      await expect(bubble(page).getByRole("button", { name: offerOn("experience").q })).toBeFocused();
      await go(page);
      await expect(bubble(page)).toBeHidden();
      await expect(cloud(page)).toBeFocused();
      const top = () => page.locator(".room").evaluate((el) => el.scrollTop);
      if (moves) await expect.poll(top).toBeGreaterThan(0);
      else expect(await top()).toBe(0);
    });
  }

  test("a question that goes leaves focus alone when it is somewhere else", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await home(page);
    await restOn(page, "experience");
    await expect(dot(page)).toBeVisible();
    await cloud(page).hover();
    await expect(bubble(page)).toBeVisible();
    const link = page.locator("#experience").locator("a, button").first();
    await link.evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));
    await page.locator(".room").evaluate((el) => el.scrollBy(0, 30));
    await expect(bubble(page)).toBeHidden();
    await expect(link).toBeFocused();
  });

  test("dismissed stays dismissed, and nothing shows while the chat is open", async ({ page }) => {
    await home(page);
    await offer(page, "mentorship");
    await expect(bubble(page)).toBeVisible();
    await page.keyboard.press("ControlOrMeta+k");
    await expect(bubble(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(REST);
    await cloud(page).hover();
    // Held as long as a person holds it. Safari takes focus off Aris on the way
    // down, which must not put the bubble away before the button comes up.
    await bubble(page).getByRole("button", { name: "Dismiss this question" }).click({ delay: 120 });
    await expect(bubble(page)).toHaveCount(0);
    await expect(cloud(page)).toBeFocused();
    await page.waitForTimeout(REST);
    await expect(bubble(page)).toHaveCount(0);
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
});

test("opened on a section, the chat offers to explain it and that section's questions, all written", async ({ page, isMobile }) => {
  let calls = 0;
  page.on("request", (r) => void (r.url().includes("/api/chat") && calls++));
  await page.goto("/#certs");
  await expect(page.locator('html[data-at="certs"]')).toHaveCount(1);
  await expect(page.locator("button.dock")).toBeVisible();
  await expect(cloud(page)).toHaveCount(1);
  await cloud(page).click();
  const chat = page.getByRole("dialog", { name: "Aris" });
  const offers = chat.getByRole("group", { name: "Questions to ask" }).getByRole("button");
  await expect(offers).toHaveText([EXPLAIN, offerOn("certs").q]);
  await offers.first().click();
  await expect(chat.getByRole("log")).toContainText(ON_SECTION.certs.simple);
  await offers.first().click();
  await expect(chat.getByRole("log")).toContainText(offerOn("certs").a);
  await expect(offers).toHaveCount(0);
  await expect(chat.getByText("How I got this")).toHaveCount(2);
  expect(calls).toBe(0);
  // Its buttons fade in: their colours count once they are there.
  await settled(chat);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).include("#ask-agrim").analyze();
  expect(violations).toEqual([]);

  // "Point it out" is there where the page shows it.
  await chat.getByRole("button", { name: "Point it out" }).click();
  await expect(chat).toBeHidden();
  await expect(page.locator(".spot-answer")).toContainText(offerOn("certs").a);
  const box = (await page.locator(".spot-answer").boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(isMobile ? 390 : 1440);
});
