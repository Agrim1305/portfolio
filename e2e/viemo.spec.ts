import { expect, test, type Page } from "@playwright/test";
import { drag, home, returning, swipe } from "./visit";

/* Viemo Capital: the hero's card grows into the page, then five panels turn
   sideways, one a gesture. */

test.beforeEach(({ page }) => returning(page));

const row = (page: Page) => page.locator("#experience [data-panels]");
const panel = (page: Page) => row(page).evaluate((el) => el.scrollLeft / el.clientWidth);
const expectPanel = (page: Page, n: number) => expect.poll(() => panel(page)).toBe(n);
const expectAt = (page: Page, id: string) =>
  expect.poll(() => page.evaluate((id) => document.getElementById(id)!.getBoundingClientRect().top, id)).toBeCloseTo(0, 0);
async function open(page: Page) {
  await page.goto("/#experience");
  await expect(page.locator("html")).toHaveAttribute("data-at", "experience");
}
const names = ["What it is", "Situation", "Task", "Action", "Result"];

test("the hero's card grows until it is the whole page", async ({ page }) => {
  await home(page);
  const card = (await page.locator(".hero-recent").boundingBox())!;
  // Watching starts before the click and ends when the card has grown, so a
  // slow machine can't miss the move. The browser shortens equal sides away:
  // top, right, bottom, left.
  const watching = page.evaluate(async () => {
    const el = document.getElementById("experience")!;
    const out: { top: number; clip: number[] }[] = [];
    const stop = performance.now() + 5000;
    while (performance.now() < stop && (!out.length || el.style.clipPath)) {
      await new Promise((r) => requestAnimationFrame(r));
      const sides = el.style.clipPath.split(" round ")[0].match(/[\d.]+(?=px)/g)?.map(Number);
      if (!sides) continue;
      const [top, right = top, bottom = top, left = right] = sides;
      const clip = [top, right, bottom, left];
      out.push({ top: el.getBoundingClientRect().top, clip });
    }
    return out;
  });
  await page.locator(".hero-recent").click();
  const seen = await watching;
  expect(seen.length).toBeGreaterThan(5);
  // It never slides: it opens in place, from the card.
  for (const { top } of seen) expect(Math.abs(top)).toBeLessThan(2);
  expect(seen[0].clip[3]).toBeLessThanOrEqual(card.x + 1);
  expect(seen[0].clip[0]).toBeGreaterThan(card.y * 0.5);
  expect(seen.at(-1)!.clip[0]).toBeLessThan(seen[0].clip[0]);
  await expectAt(page, "experience");
  await expect(page.locator("#experience")).toHaveCSS("clip-path", "none");
  await expect(page.locator("#experience")).toHaveCSS("transform", "none");
});

test("a gesture turns one panel, then the section moves on, and back again", async ({ page, isMobile }) => {
  test.skip(isMobile, "no wheel on touch");
  await open(page);
  for (let n = 1; n < 5; n++) {
    await swipe(page, [30, 120, 300, 260, 180, 120, 80, 50, 30, 18, 10, 6, 3, 1]);
    await expectPanel(page, n);
    await page.waitForTimeout(500);
    expect(await panel(page)).toBe(n);
  }
  await swipe(page, [4, 12, 20, 12, 4]);
  await expectAt(page, "p-decision-guard");
  await page.waitForTimeout(400);
  // From below, it opens on the panel nearest to where you were.
  await swipe(page, [-4, -12, -20, -12, -4]);
  await expectAt(page, "experience");
  await expectPanel(page, 4);
});

test("arrow keys, the names and the next button all turn it", async ({ page }) => {
  await open(page);
  await page.keyboard.press("ArrowRight");
  await expectPanel(page, 1);
  await page.keyboard.press("ArrowLeft");
  await expectPanel(page, 0);
  await page.getByRole("button", { name: "Result", exact: true }).click();
  await expectPanel(page, 4);
  await expect(page.locator(".viemo-nav [aria-current]")).toHaveText("Result");
  await expect(page.locator(".next-button")).toHaveText("Decision Guard");
  await page.getByRole("button", { name: "Situation", exact: true }).click();
  await expectPanel(page, 1);
  await expect(page.locator(".next-button")).toHaveText("Next");
  await page.locator(".next-button").click();
  await expectPanel(page, 2);
});

test("on a phone, a swipe up or sideways turns it, never two", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone layout");
  await open(page);
  const cdp = await page.context().newCDPSession(page);
  await drag(cdp, [200, 500], [200, 380]);
  await expectPanel(page, 1);
  await page.waitForTimeout(500);
  await drag(cdp, [340, 400], [60, 405], 120);
  await expectPanel(page, 2);
  await page.waitForTimeout(500);
  expect(await panel(page)).toBe(2);
});

test("every panel can be read to its end on a small phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone layout");
  await page.setViewportSize({ width: 375, height: 667 });
  await open(page);
  for (const [i, name] of names.entries()) {
    await page.getByRole("button", { name, exact: true }).click();
    await expectPanel(page, i);
    const el = row(page).locator("> *").nth(i);
    await el.evaluate((p) => (p.scrollTop = p.scrollHeight));
    const [last, nav] = await Promise.all([
      el.evaluate((p) => [...p.querySelectorAll("p, dt, a, button")].reduce((y, e) => Math.max(y, e.getBoundingClientRect().bottom), 0)),
      page.locator(".viemo-nav").boundingBox(),
    ]);
    expect(last, name).toBeLessThanOrEqual(nav!.y + 1);
  }
});

test("Tab onto something in a later panel turns to it", async ({ page, isMobile }) => {
  test.skip(isMobile, "a keyboard is a desktop input");
  await open(page);
  await page.getByRole("button", { name: "Play again" }).focus();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Read the full story" })).toBeFocused();
  await expectPanel(page, 4);
  await expectAt(page, "experience");
});

test("the wait runs at real speed and ends on the whole exchange", async ({ page }) => {
  await open(page);
  const talk = page.locator(".viemo-talk");
  await expect(talk).toHaveAttribute("data-playing", /./);
  await expect(page.locator(".viemo-wait b [aria-hidden]")).toHaveText("0.0 s");
  await expect(talk).not.toHaveAttribute("data-playing", /./, { timeout: 10000 });
  await expect(page.locator(".viemo-wait b [aria-hidden]")).toHaveText("1.9 s");
  await expect(talk.locator("[data-unsaid]")).toHaveCount(0);
});

test("under reduced motion the panels follow each other, finished", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await home(page);
  await expect(page.locator(".viemo-talk")).not.toHaveAttribute("data-playing", /./);
  await expect(page.locator(".viemo-wait b [aria-hidden]")).toHaveText("1.9 s");
  const tops = await row(page).locator("> *").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
  expect([...tops].sort((a, b) => a - b)).toEqual(tops);
  expect(new Set(tops).size).toBe(5);
});

test("on an iPhone in Safari, no panel is cut off", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone's screen, less Safari's bars");
  await page.setViewportSize({ width: 402, height: 714 });
  await open(page);
  expect(await row(page).locator("> *").evaluateAll((els) => els.map((el) => el.scrollHeight - el.clientHeight))).toEqual([0, 0, 0, 0, 0]);
});
