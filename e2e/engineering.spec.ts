import { expect, test, type Page } from "@playwright/test";
import { METAPLAY, PROBLEMS } from "../src/lib/engineering";
import { returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

const open = async (page: Page) => {
  await page.goto("/#checks");
  await expect(page.locator("html[data-at=checks]")).toHaveCount(1);
  return page.locator("#checks");
};
/* What is painted now, to tell a moving drawing from a still one. */
const picture = (page: Page) => page.locator("#checks canvas").evaluate((el: HTMLCanvasElement) => el.toDataURL());
async function moves(page: Page) {
  const before = await picture(page);
  await page.waitForTimeout(500);
  return (await picture(page)) !== before;
}

test("each problem shows its number, then its fix, the habit and a link to the test", async ({ page }) => {
  const lab = await open(page);
  for (const p of PROBLEMS) {
    await lab.getByRole("button", { name: p.name, exact: true }).click();
    await expect(lab.getByRole("button", { name: p.name, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(lab.getByRole("status")).toHaveText(p.broken.number + p.broken.line);
    await expect(lab.getByText(p.counts, { exact: true })).toBeVisible();
    await lab.getByRole("button", { name: "Fix it" }).click();
    await expect(lab.getByRole("status")).toHaveText(p.fixed.number + p.fixed.line);
    await expect(lab.getByText(p.habit, { exact: true })).toBeVisible();
    await expect(lab.getByRole("link", { name: "See the test" })).toHaveAttribute("href", METAPLAY + p.test);
    await expect(lab.getByRole("link", { name: "Read my notes" })).toHaveAttribute("href", METAPLAY + p.notes);
    await lab.getByRole("button", { name: "Break it again" }).click();
    await expect(lab.getByRole("status")).toContainText(p.broken.number);
  }
});

test("the keyboard picks a problem and fixes it", async ({ page, isMobile }) => {
  test.skip(isMobile, "a keyboard is a desktop input");
  const lab = await open(page);
  await lab.getByRole("button", { name: "Slow" }).focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(lab.getByRole("status")).toContainText("10 seconds");
  await lab.getByRole("button", { name: "Fix it" }).focus();
  await page.keyboard.press("Space");
  await expect(lab.getByRole("status")).toContainText("0.6 seconds");
});

test("a visitor can count the six trips, and another choice takes over at once", async ({ page }) => {
  const lab = await open(page);
  await expect(lab.getByText("Trip 3 of 6")).toBeVisible({ timeout: 8000 });
  await lab.getByRole("button", { name: "Broken" }).click();
  await expect(lab.getByText(/^Trip/)).toHaveCount(0);
  await expect(lab.getByText("Store", { exact: false }).first()).toBeAttached();
});

test("the drawing pauses, and rests while it is off screen", async ({ page }) => {
  const lab = await open(page);
  await expect.poll(() => moves(page)).toBe(true);
  await lab.getByRole("button", { name: "Pause the drawing" }).click();
  expect(await moves(page)).toBe(false);
  await lab.getByRole("button", { name: "Play the drawing" }).click();
  await expect.poll(() => moves(page)).toBe(true);
  await page.goto("/#contact");
  await expect(page.locator("html[data-at=contact]")).toHaveCount(1);
  await page.waitForTimeout(300);
  expect(await moves(page)).toBe(false);
});

test("under reduced motion it is a still picture of the end of each problem", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const lab = await open(page);
  await expect(lab.getByText("Trip 6 of 6")).toBeVisible();
  expect(await moves(page)).toBe(false);
  await lab.getByRole("button", { name: "Guessed" }).click();
  await expect(lab.locator(".lab-picture").getByText("80", { exact: true })).toBeVisible();
  await lab.getByRole("button", { name: "Fix it" }).click();
  await expect(lab.locator(".lab-picture").getByText("Stopped", { exact: true })).toBeVisible();
  expect(await moves(page)).toBe(false);
});
