import { expect, test, type Page } from "@playwright/test";
import { SKILLS } from "../src/lib/skills";
import { expectRest, open, push, returning, settled } from "./visit";

test.beforeEach(({ page }) => returning(page));

/* The card beside a line, once it is the one on screen. */
async function card(page: Page, i: number) {
  await open(page, "skills");
  for (let n = 1; n <= i; n++) {
    await page.keyboard.press("ArrowDown");
    await expectRest(page, "skills", n);
  }
  await settled(page.locator("#skills"));
  return page.getByRole("group", { name: SKILLS[i].card });
}

test("each line turns to its own card, and the arrow keys and a push do too", async ({ page, isMobile }) => {
  await open(page, "skills");
  const on = page.locator(".skills-lines > [data-on] h3");
  for (const [i, { name, card }] of SKILLS.entries()) {
    // A phone shows one line at a time, so there a swipe is what turns it.
    if (isMobile && i) await push(page, 1, isMobile);
    else await page.locator("#skills").getByRole("button", { name }).click();
    await expectRest(page, "skills", i);
    await expect(on).toHaveText(name);
    await expect(page.getByRole("group", { name: card })).toBeInViewport({ ratio: 0.9 });
    await expect(page.locator("#skills [data-panels] > [data-now]")).toHaveAttribute("aria-label", card);
  }
  await page.keyboard.press("ArrowUp");
  await expectRest(page, "skills", 3);
  await push(page, 1, isMobile);
  await expectRest(page, "skills", 4);
});

test("only the line on screen is told in full: its field, its proof and its tools", async ({ page, isMobile }) => {
  await open(page, "skills");
  for (const [i, { field, text, proof, tools }] of SKILLS.entries()) {
    if (i) await page.keyboard.press("ArrowDown");
    await expectRest(page, "skills", i);
    const line = page.locator(".skills-lines > li").nth(i);
    await expect(line).toHaveAttribute("data-on", /./);
    // A phone has room for the first two.
    for (const words of isMobile ? [field, text] : [field, text, proof]) await expect(line.getByText(words, { exact: true })).toBeInViewport();
    if (!isMobile) await expect(line.getByRole("list", { name: "Tools" }).getByRole("listitem")).toHaveText(tools.map((t) => t.name));
  }
});

test("halving a sorted list really takes that many looks", async ({ page }) => {
  const search = await card(page, 0);
  const slider = search.getByRole("slider");
  for (const [power, names, looks] of [["1", "10", "4"], ["3", "1,000", "10"], ["6", "1,000,000", "20"]]) {
    await slider.fill(power);
    await expect(search.getByText(`Names in the list: ${names}`)).toBeVisible();
    await expect(search.getByText(`${names} looks`, { exact: true })).toBeVisible();
    await expect(search.getByText(`${looks} looks`, { exact: true })).toBeVisible();
  }
});

test("a slider's own keys and drags never turn the page, and the wheel over it still does", async ({ page, isMobile }) => {
  const search = await card(page, 0);
  const slider = search.getByRole("slider");
  const value = () => slider.inputValue().then(Number);
  const before = await value();
  await slider.focus();
  await page.keyboard.press("ArrowUp");
  expect(await value()).toBeGreaterThan(before);
  await expectRest(page, "skills", 0);
  if (isMobile) return;
  const { x, y, width, height } = (await slider.boundingBox())!;
  await page.mouse.move(x + width * 0.8, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width * 0.2, y + height / 2, { steps: 6 });
  await page.mouse.up();
  expect(await value()).toBeLessThan(before);
  await expectRest(page, "skills", 0);
  await page.mouse.wheel(0, 120);
  await expectRest(page, "skills", 1);
});

test("a second server turns days offline into hours", async ({ page }) => {
  const spares = await card(page, 1);
  // 2% of 8,760 hours, then 2% of that.
  await expect(spares.getByRole("status")).toHaveText("A second server turns 175 hours offline into 3.5 hours.");
  await spares.getByRole("slider").fill("5");
  await expect(spares.getByRole("status")).toHaveText("A second server turns 438 hours offline into 22 hours.");
});

test("it answers from its notes, and says so when they don't know", async ({ page }) => {
  const answers = await card(page, 2);
  for (const [q, a] of [
    ["Can I bring a dog?", "Yes, on a lead."],
    ["Wifi password?", "I don’t know. It is not in my notes."],
    ["Open on Sunday?", "No, closed on Sunday."],
  ]) {
    await answers.getByRole("button", { name: q }).click();
    await expect(answers.getByRole("status")).toHaveText(a);
  }
  await expectRest(page, "skills", 2);
});

test("a thousand random bills catch the simple version, and the careful one adds up", async ({ page }) => {
  const bills = await card(page, 3);
  await expect(bills.getByRole("status")).toHaveText(/^\d+ of 1,000 bills are out by a cent or more\./);
  await bills.getByRole("button", { name: "Careful version" }).click();
  await expect(bills.getByRole("status")).toHaveText("All 1,000 add up, to the cent.");
  await bills.getByRole("button", { name: "Simple version" }).click();
  await expect(bills.getByRole("status")).toHaveText(/out by a cent or more/);
});

test("the last card shows this page's own load, or says the browser doesn't share it", async ({ page }) => {
  const vitals = await card(page, 4);
  await expect(vitals.locator("dd")).toHaveCount(3);
  const first = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime);
  await expect(vitals.locator("dd").first()).toHaveText(first === undefined ? "Not shared by this browser" : `${(first / 1000).toFixed(2)} s`);
  await expect(vitals.locator("dd").nth(1)).toHaveText(/^(\d+\.\d\d s|Not shared by this browser)$/);
  await expect(vitals.locator("dd").nth(2)).toHaveText(/^\d\.\d\d$/);
});

test("on an iPhone's short screen, every card is whole, with its answer in view", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone's screen, less Safari's bars");
  await page.setViewportSize({ width: 402, height: 714 });
  await open(page, "skills");
  for (const [i, { card }] of SKILLS.entries()) {
    if (i) await page.keyboard.press("ArrowDown");
    await expectRest(page, "skills", i);
    const one = page.getByRole("group", { name: card });
    await expect(one.locator(".plot-so")).toBeInViewport({ ratio: 1 });
    expect(await one.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThan(4);
  }
});

test("under reduced motion every line is told in full, and nothing runs off the side", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#skills");
  for (const { text, proof, card } of SKILLS) {
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByText(proof, { exact: true })).toBeVisible();
    await expect(page.getByRole("group", { name: card })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
