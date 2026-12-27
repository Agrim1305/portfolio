import { expect, test, type Page } from "@playwright/test";
import { rooms } from "../src/lib/sections";
import { drag, expectRest, home, open, openStory, press, returning, settled, STORIES, tabKey } from "./visit";

/* Work is a wall of windows. Five open as rooms over the page, three as
   stories in a window. */

test.beforeEach(({ page }) => returning(page));

const WALL = [
  ["experience", "Viemo Capital"],
  ["p-metaplay", "MetaPlay"],
  ["p-decision-guard", "Decision Guard"],
  ["concurrent-video-player", "Video Player"],
  ["p-pathfinder", "Pathfinder"],
  ["portfolio-ai-assistant", "Aris"],
  ["p-adelaide-rising-stars", "Adelaide Rising Stars"],
  ["pacific-village-explorer", "Pacific Village Explorer"],
];
const stepInside = (page: Page, name: string) => page.getByRole("link", { name: new RegExp(`^Step inside ?: ${name}$`) });
const now = (page: Page) => page.locator("#work [data-card][data-now]");
const aris = (page: Page) => page.getByRole("button", { name: "Ask Aris, Agrim's AI assistant" });

test("every window on the wall opens onto its project, closes back to the wall, and hands focus back", async ({ page, isMobile }) => {
  test.setTimeout(120_000);
  await open(page, "work");
  await page.locator("#work[data-drawn]").waitFor();
  for (const [i, [id, name]] of WALL.entries()) {
    await expect(now(page)).toHaveAttribute("data-card", id);
    const step = stepInside(page, name);
    await settled(step);
    await press(step);
    if (rooms.some((r) => r.id === id)) {
      const room = page.locator(".room");
      await expect(room).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`/#${id}$`));
      // It grows from the window until it is the whole page.
      await expect.poll(() => room.evaluate((el) => el.style.clipPath), { timeout: 12_000 }).toBe("");
      expect(await room.evaluate((el) => [el.clientHeight === innerHeight, el.getBoundingClientRect().top])).toEqual([true, 0]);
      await page.getByRole("button", { name: "All work" }).click();
      await expect(room).toHaveCount(0);
      await expect(page).toHaveURL(/#work$/);
    } else {
      const story = page.locator("dialog.story-window");
      await expect(story).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`/projects/${id}$`));
      await story.getByRole("button", { name: "Close the story" }).click();
      await expect(story).toBeHidden();
    }
    // A room hands it to the window it folds into.
    await expect(rooms.some((r) => r.id === id) ? page.locator(`#work [data-card="${id}"] a`) : step).toBeFocused();
    await expect(now(page)).toHaveAttribute("data-card", id);
    if (i === WALL.length - 1) break;
    const { width, height } = page.viewportSize()!;
    if (isMobile) await drag(page, [width * 0.7, height * 0.35], [width * 0.3, height * 0.35]);
    else await page.keyboard.press("ArrowDown");
    await expectRest(page, "work", i + 1);
  }
});

test("a room closes by Escape and by Back, and its bar leads only to the wall", async ({ page }) => {
  await open(page, "work");
  await stepInside(page, "Viemo Capital").click();
  const room = page.locator(".room");
  await expect(room).toBeVisible();
  await expect.poll(() => room.evaluate((el) => el.style.clipPath), { timeout: 12_000 }).toBe("");
  await page.keyboard.press("Escape");
  await expect(room).toHaveCount(0);
  await stepInside(page, "Viemo Capital").click();
  await expect(room).toBeVisible();
  await expect.poll(() => room.evaluate((el) => el.style.clipPath), { timeout: 12_000 }).toBe("");
  await page.goBack();
  await expect(room).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-at", "work");

  for (const { id } of rooms) {
    await open(page, id);
    await expect(page.locator(".room-bar").getByRole("button")).toHaveText(["All work"]);
  }
});

test("while a room is open the page behind can't be reached or scrolled", async ({ page, isMobile }) => {
  test.skip(isMobile, "a keyboard and a wheel");
  await page.addInitScript(() => {
    const w = window as unknown as { draws: number };
    w.draws = 0;
    for (const { prototype } of [WebGLRenderingContext, WebGL2RenderingContext]) {
      const real = prototype.drawArrays;
      prototype.drawArrays = function (...args) {
        w.draws++;
        return real.apply(this, args);
      };
    }
  });
  await open(page, "p-pathfinder");
  const y = await page.evaluate(() => window.scrollY);
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.scrollY)).toBe(y);
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press(tabKey(page));
    expect(await page.evaluate(() => document.activeElement!.closest("main") === null)).toBe(true);
  }

  // Nor does the wall go on drawing where nobody can see it.
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws);
  await page.keyboard.press("Escape");
  await expect(page.locator("#work[data-drawn]")).toHaveCount(1);
  await expect.poll(draws).toBeGreaterThan(0);
  await stepInside(page, "Pathfinder").click();
  await expect.poll(() => page.locator(".room").evaluate((el) => el.style.clipPath), { timeout: 12_000 }).toBe("");
  await page.waitForTimeout(100);
  const before = await draws();
  await page.waitForTimeout(500);
  expect(await draws()).toBe(before);
});

test("Aris is in every section and every room", async ({ page }) => {
  test.setTimeout(60_000);
  await home(page);
  await expect(aris(page)).toHaveCount(1);
  for (const id of ["work", "skills", "certs", "mentorship", "court", "about", "how", "contact", ...rooms.map((r) => r.id)]) {
    await open(page, id);
    await expect(aris(page), id).toHaveCount(1);
    await expect(aris(page), id).toBeInViewport({ ratio: 0.9 });
    // Nothing lies over him.
    await expect
      .poll(() =>
        aris(page).evaluate((el) => {
          const r = el.getBoundingClientRect();
          return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        }), id)
      .toBe(true);
  }
});

for (const id of STORIES) {
  test(`the ${id} story: every word shows as it is scrolled, and Aris's chat opens inside it and closes without it`, async ({ page }) => {
    test.setTimeout(60_000);
    const story = await openStory(page, id);
    const pane = story.locator(".story-pane");
    // Read it through, a third of a screen at a time: the words fade in and out
    // as they pass, and each has to have been whole on the way
    // (a label is 0.85 by design, and the cover dims as it leaves).
    // The cover's own words arrive first.
    await expect
      .poll(() => pane.evaluate((pane) => [...pane.querySelectorAll(".story-cover .story-wrap > *")].every((el) => getComputedStyle(el).opacity === "1")))
      .toBe(true);
    let end = false;
    for (let i = 0; i < 80 && !end; i++) {
      end = await pane.evaluate(async (pane) => {
        await new Promise((r) => setTimeout(r, 250));
        const best = ((pane as unknown as { best?: Map<Element, number> }).best ??= new Map());
        for (const el of pane.querySelectorAll<HTMLElement>("h1, h2, h3, h4, p, li, dt, dd, figcaption")) {
          const r = el.getBoundingClientRect();
          if (!r.height || r.bottom < 0 || r.top > innerHeight || el.closest("[aria-hidden]")) continue;
          let seen = 1;
          for (let e: HTMLElement | null = el; e && e !== pane; e = e.parentElement) seen *= Number(getComputedStyle(e).opacity);
          best.set(el, Math.max(best.get(el) ?? 0, seen));
        }
        const end = pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 2;
        pane.scrollBy({ top: pane.clientHeight * 0.33, behavior: "instant" });
        return end;
      });
    }
    expect(end).toBe(true);
    // On a busy machine the fade lags behind reading this fast, so whatever was
    // missed is stopped at, and has to be whole there.
    const faint = await pane.evaluate(async (pane) => {
      const missed: string[] = [];
      for (const [el, best] of (pane as unknown as { best: Map<Element, number> }).best) {
        const cover = el.closest(".story-cover");
        const enough = cover ? 0.6 : 0.8;
        let seen = best;
        if (seen < enough && !cover) el.scrollIntoView({ block: "center", behavior: "instant" });
        for (let wait = 0; wait < 30 && seen < enough; wait++) {
          // The cover dims as it leaves, so it is read down from its top.
          if (cover) pane.scrollTo({ top: wait * 20, behavior: "instant" });
          await new Promise((r) => setTimeout(r, 100));
          if (cover && el.getBoundingClientRect().bottom > innerHeight) continue;
          seen = 1;
          for (let e: Element | null = el; e && e !== pane; e = e.parentElement) seen *= Number(getComputedStyle(e).opacity);
        }
        if (seen < enough) missed.push(`${el.textContent!.slice(0, 40)} at ${seen.toFixed(2)}`);
      }
      pane.scrollTo({ top: pane.scrollHeight, behavior: "instant" });
      return missed;
    });
    expect(faint).toEqual([]);

    const ask = story.getByRole("button", { name: /^Ask Aris (about this|something)/ });
    await expect(ask.first()).toBeVisible();
    await ask.first().click();
    const chat = story.getByRole("dialog", { name: "Aris" });
    await expect(chat).toBeVisible();
    await expect(chat).toBeInViewport({ ratio: 0.9 });
    await page.keyboard.press("Escape");
    await expect(chat).toBeHidden();
    await expect(story).toBeVisible();
    await ask.first().click();
    await expect(chat).toBeVisible();
    await chat.getByRole("button", { name: "Minimise the chat" }).click();
    await expect(chat).toBeHidden();
    await expect(story).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(story).toBeHidden();
  });
}

test("under reduced motion the wall is a plain list, and one press opens any of its projects", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "work");
  const room = page.locator(".room");
  const story = page.locator("dialog.story-window");
  for (const [id] of WALL) {
    await page.locator(`#work [data-card="${id}"] a`).click();
    if (rooms.some((r) => r.id === id)) {
      // There at once, with nothing growing.
      expect(await room.evaluate((el) => el.style.clipPath)).toBe("");
      await expect(room.getByRole("heading", { level: 2 }).first()).toBeInViewport();
    } else await expect(story).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(room).toHaveCount(0);
    await expect(story).toBeHidden();
  }
});
