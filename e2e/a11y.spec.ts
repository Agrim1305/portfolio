import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sections } from "../src/lib/sections";
import { home, open, openStory, returning, STORIES } from "./visit";

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

test.beforeEach(({ page }) => returning(page));

// Scan the settled page: mid-animation text would be measured at part opacity.
test.use({ reducedMotion: "reduce" });

async function violations(page: Page, except: string[] = []) {
  // Sheets still fade under reduced motion; let every finite animation end.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const axe = new AxeBuilder({ page }).withTags(WCAG_AA);
  for (const part of except) axe.exclude(part);
  const { violations } = await axe.analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

test("home page passes axe", async ({ page }) => {
  await page.goto("/");
  expect(await violations(page)).toEqual([]);
});

// Each section and each room on its own, at 1440 wide on desktop and 390 on
// mobile.
for (const { id } of sections) {
  test(`#${id} passes axe`, async ({ page }) => {
    await open(page, id);
    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).include(`#${id}`).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  });
}

for (const path of ["/projects/metaplay", "/projects/pacific-village-explorer", "/experience/viemo-capital"]) {
  test(`${path} passes axe`, async ({ page }) => {
    await page.goto(path);
    expect(await violations(page)).toEqual([]);
  });
}

test("a page that does not exist says so, passes axe and leads home", async ({ page }) => {
  for (const path of ["/projects/not-a-project", "/not-a-page"]) {
    expect((await page.goto(path))!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page does not exist.");
  }
  expect(await violations(page)).toEqual([]);
  await page.getByRole("link", { name: "Back to the home page" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { level: 1, name: "Agrim Sharma" })).toBeVisible();
});

test("mobile menu passes axe", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the menu sheet only exists below lg");
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test("the 30-second version passes axe", async ({ page }) => {
  await page.goto("/");
  await page.locator(".quick-open").click();
  await expect(page.getByRole("dialog", { name: "Me in 30 seconds" })).toBeVisible();
  // Words not said yet are faint until they are, like lyrics.
  expect(await violations(page, [".reel-scene > p span:not([data-said])"])).toEqual([]);
});

test.describe("one screen at a time", () => {
  test.use({ reducedMotion: "no-preference" });
  for (const { id } of sections) {
    test(`#${id} passes axe where it stops`, async ({ page }) => {
      await open(page, id);
      // Its words have come in: caught half way they would read as faint.
      await page.waitForTimeout(1500);
      expect(await violations(page)).toEqual([]);
    });
  }
});

for (const id of STORIES) {
  test(`the ${id} story passes axe while open`, async ({ page }) => {
    await openStory(page, id);
    // Aris's words in his own story fade in a moment after it opens.
    const guide = page.locator(".story-guide > p");
    if (await guide.count()) {
      await expect(guide).toHaveAttribute("data-on", "true");
      await expect(guide).toHaveCSS("opacity", "1");
    }
    expect(await violations(page)).toEqual([]);
  });
}

test("the Security, AI and data window passes axe on every tab", async ({ page }) => {
  await openStory(page, "metaplay");
  await page.getByRole("button", { name: "Security, AI and data" }).click();
  const sheet = page.getByRole("dialog", { name: "What I check" });
  for (const tab of ["Principles", "Security", "AI", "Data"]) {
    await sheet.getByRole("button", { name: tab, exact: true }).click();
    expect(await violations(page), tab).toEqual([]);
  }
});

test("chat passes axe while open", async ({ page }) => {
  await home(page);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.getByRole("dialog", { name: "Aris" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
