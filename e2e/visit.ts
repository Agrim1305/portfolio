import { expect, type Page } from "@playwright/test";

/* A visitor who has already seen the opening and Aris's hello, which would
   otherwise sit over what a test clicks. Each has its own tests
   (opening.spec.ts, aris.spec.ts). */
export const returning = (page: Page) =>
  page.addInitScript(() => {
    sessionStorage.setItem("opened", "1");
    sessionStorage.setItem("hello", "1");
  });

/* The home page, once its scripts are listening. */
export async function home(page: Page) {
  await page.goto("/");
  await expect(page.locator("html[data-at]")).toHaveCount(1);
}
