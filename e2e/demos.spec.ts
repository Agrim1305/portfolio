import { expect, test, type Page } from "@playwright/test";
import { returning } from "./visit";

/* What visitors can try inside the lead projects. */

test.beforeEach(({ page }) => returning(page));

async function open(page: Page, slug: string) {
  await page.goto(`/#p-${slug}`);
  await expect(page.locator("html")).toHaveAttribute("data-at", `p-${slug}`);
  return page.locator(`#p-${slug}`);
}

test.describe("Decision Guard", () => {
  test("a task typed in gets the engine's answer, and it is announced once", async ({ page }) => {
    const guard = await open(page, "decision-guard");
    const task = guard.getByLabel("Type a task for the team");
    await task.fill("Rewrite the app in Vue");
    await expect(guard.locator(".guard-task")).toContainText("Goes against a decision");
    await expect(guard.locator(".guard-found")).toContainText("DEC-6, Frontend framework");
    await expect(guard.getByRole("status")).toHaveText(/^Goes against a decision\. DEC-6, Frontend framework\./);
    await task.fill("");
    await expect(guard.locator(".guard-found")).toHaveCount(0);
    await task.fill("Order more coffee");
    await expect(guard.locator(".guard-found")).toContainText("Nothing on file about this.");
    await expect(guard.getByRole("status")).toHaveText("No conflict. Nothing on file about this.");
  });

  test("the four sample tasks type themselves in", async ({ page, isMobile }) => {
    const guard = await open(page, "decision-guard");
    for (const [task, answer] of [
      ["Push the hotfix directly to main", "DEC-4, Git workflow"],
      ["Log clickstream analytics events to MongoDB", "Closest: DEC-3, Primary database"],
      ["Fix the typo on the pricing page", "Nothing on file about this."],
      ["Switch STT to self-hosted Whisper", "DEC-1, Real-time transcription vendor"],
    ]) {
      const button = guard.getByRole("button", { name: task });
      if (isMobile) await button.tap();
      else await button.press("Enter");
      await expect(guard.getByLabel("Type a task for the team")).toHaveValue(task);
      await expect(guard.locator(".guard-found h3")).toHaveText(answer);
    }
  });

  test("arrow keys inside the box move the cursor, not the page", async ({ page }) => {
    const guard = await open(page, "decision-guard");
    await guard.getByLabel("Type a task for the team").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(400);
    await expect(page.locator("html")).toHaveAttribute("data-at", "p-decision-guard");
  });
});

test("if a demo's script fails to load, its screenshot stays and the page works", async ({ page }) => {
  // The demo's script is the one that carries its own words.
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes("Type a task for the team")) return route.abort();
    return route.fulfill({ response, body });
  });
  const guard = await open(page, "decision-guard");
  await page.waitForTimeout(800);
  await expect(guard.locator("input")).toHaveCount(0);
  await expect(guard.locator(".demo-still")).toBeVisible();
  await page.keyboard.press("End");
  await expect(page.locator("html")).toHaveAttribute("data-at", "contact");
});
