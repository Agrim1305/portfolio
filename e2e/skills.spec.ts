import { expect, test, type Page } from "@playwright/test";
import { SKILLS } from "../src/lib/skills";
import { returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

const open = async (page: Page, i: number) => {
  await page.goto("/#skills");
  await expect(page.locator("html[data-at=skills]")).toHaveCount(1);
  await page.locator("#skills").getByRole("button", { name: SKILLS[i].name }).click();
  const card = page.getByRole("group", { name: SKILLS[i].name }).first();
  await expect(card).toBeInViewport({ ratio: 0.9 });
  return card;
};

test("each line turns to its own card, and the arrow keys and a gesture do too", async ({ page, isMobile }) => {
  await open(page, 0);
  const on = page.locator(".skills-lines > [data-on] h3");
  for (const { name } of SKILLS) {
    await page.locator("#skills").getByRole("button", { name }).click();
    await expect(on).toHaveText(name);
  }
  if (isMobile) return;
  await page.waitForTimeout(900);
  await page.keyboard.press("ArrowLeft");
  await expect(on).toHaveText(SKILLS[3].name);
  await page.waitForTimeout(900);
  await page.mouse.move(700, 850);
  await page.mouse.wheel(0, 120);
  await expect(on).toHaveText(SKILLS[4].name);
});

test("the code on every card is the code it links to", async ({ page }) => {
  for (const [i, { code }] of SKILLS.entries()) {
    const card = await open(page, i);
    await card.getByRole("button", { name: "Code" }).click();
    await expect(card.getByRole("link", { name: "See it on GitHub" })).toHaveAttribute("href", code.url);
    expect((await card.locator("code > span").allTextContents()).join("\n")).toBe(code.sample);
    // The link covers exactly the lines shown.
    const [, from, to] = code.url.match(/#L(\d+)-L(\d+)$/)!;
    expect([Number(from), Number(to)]).toEqual([code.line, code.line + code.sample.split("\n").length - 1]);
  }
});

test("the snapping row moves one card at a time, by button and by key", async ({ page }) => {
  const card = await open(page, 0);
  const row = card.getByRole("region", { name: /A row of cards/ });
  const left = () => row.evaluate((el) => Math.round(el.scrollLeft));
  const stop = await row.evaluate((el) => (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft);
  await card.getByRole("button", { name: "Next" }).click();
  await expect.poll(async () => Math.round((await left()) / stop)).toBe(1);
  await row.press("ArrowRight");
  await expect.poll(async () => Math.round((await left()) / stop)).toBe(2);
  // The row's own arrow keys never turn the section.
  await expect(card).toBeInViewport({ ratio: 0.9 });
});

test("a mouse drag moves the row to its next stop, and a wheel over it still steps the page", async ({ page, isMobile }) => {
  test.skip(isMobile, "a mouse is a desktop input");
  const card = await open(page, 0);
  const row = card.getByRole("region", { name: /A row of cards/ });
  const stop = await row.evaluate((el) => (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft);
  const { x, y, width, height } = (await row.boundingBox())!;
  await page.mouse.move(x + width * 0.7, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.45, y + height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(() => row.evaluate((el, stop) => Math.round((el.scrollLeft / stop) * 10) / 10, stop)).toBe(1);
  await page.waitForTimeout(900);
  await page.mouse.wheel(0, 120);
  await expect(page.locator(".skills-lines > [data-on] h3")).toHaveText(SKILLS[1].name);
});

test("my code refuses what the AI may not do", async ({ page }) => {
  const card = await open(page, 1);
  await expect(card.getByRole("status")).toContainText("My code refuses");
  await card.getByRole("button", { name: "Open MetaPlay" }).click();
  await expect(card.getByRole("status")).toContainText("/projects/metaplay");
  await card.getByRole("button", { name: "Delete the site" }).click();
  await expect(card.getByRole("status")).toContainText("Unknown tool.");
});

test("a wall drawn on the grid changes the way, by pointer, touch or button", async ({ page }) => {
  const card = await open(page, 2);
  const status = card.getByRole("status");
  await card.getByRole("button", { name: "Clear the walls" }).click();
  await expect(status).toContainText("17 steps");
  const box = (await card.locator("canvas").boundingBox())!;
  const x = box.x + (box.width * 9.5) / 20;
  await page.mouse.move(x, box.y + 3);
  await page.mouse.down();
  await page.mouse.move(x, box.y + (box.height * 6.5) / 8, { steps: 12 });
  await page.mouse.up();
  await expect(status).toContainText("23 steps");
  // Drawing never turned the page.
  await expect(card).toBeInViewport({ ratio: 0.9 });
  await card.getByRole("button", { name: "Clear the walls" }).click();
  await card.getByRole("button", { name: "Block the way" }).click();
  await expect(status).toContainText("19 steps");
});

test("with the database off, the server refuses to start", async ({ page }) => {
  const card = await open(page, 3);
  await expect(card.getByRole("status")).toContainText("Connected to Postgres");
  await card.getByRole("switch", { name: "Database" }).click();
  await expect(card.getByRole("status")).toContainText("Connection test failed. Exit 1");
});

test("the blind test runs all 30 tickets and gives its published result", async ({ page }) => {
  const card = await open(page, 4);
  await card.getByRole("button", { name: "Run the test" }).click();
  await expect(card.getByRole("status")).toHaveText("8 of 10 warnings were right. It caught 8 of 15 real conflicts.", { timeout: 9000 });
  await expect(card.locator(".blind [data-mark]")).toHaveCount(30);
});

test("on an iPhone's short screen, pressing a button brings the demo's answer into view", async ({ page }) => {
  await page.setViewportSize({ width: 402, height: 714 });
  const card = await open(page, 1);
  await card.getByRole("button", { name: "Delete the site" }).click();
  await expect(card.getByText("Unknown tool.", { exact: true })).toBeInViewport({ ratio: 1 });
  // Scrolled to its end: nothing left below.
  await expect.poll(() => card.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(4);
});

test("under reduced motion every line is told in full, and the blind test ends at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#skills");
  for (const { text } of SKILLS) await expect(page.getByText(text)).toBeVisible();
  // A long line of code scrolls in its own box, never the page.
  for (const tab of await page.locator("#skills").getByRole("button", { name: "Code", exact: true }).all()) await tab.click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await page.locator("#skills").getByRole("button", { name: "Try it", exact: true }).last().click();
  await page.getByRole("button", { name: "Run the test" }).click();
  await expect(page.getByText("8 of 10 warnings were right.")).toBeVisible();
});
