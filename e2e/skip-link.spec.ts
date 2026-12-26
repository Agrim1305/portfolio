import { expect, test, type Page } from "@playwright/test";
import { home, returning, tabKey } from "./visit";

const skip = (page: Page) => page.getByRole("link", { name: "Skip to the main content" });

test.beforeEach(({ page }) => returning(page));

// The first Tab stop shows the link; Enter puts the next Tab past the top bar.
async function skips(page: Page) {
  await expect(skip(page)).not.toBeInViewport();
  await page.keyboard.press(tabKey(page));
  await expect(skip(page)).toBeFocused();
  await expect(skip(page)).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(skip(page)).not.toBeInViewport();
  await page.keyboard.press(tabKey(page));
  await expect(page.locator("main :focus")).toHaveCount(1);
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`the skip link leads past the top bar, from anywhere on the page (motion: ${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await home(page);
    await skips(page);

    await page.goto("/#court");
    await expect(page.locator("html[data-at='court']")).toHaveCount(1);
    await skip(page).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator("html[data-at='top']")).toHaveCount(1);
  });
}

test("the skip link works on a case study page", async ({ page }) => {
  await page.goto("/projects/metaplay");
  await skips(page);
});
