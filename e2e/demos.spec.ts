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

test.describe("MetaPlay", () => {
  test("the same signed message gets in once, and is refused the second time", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Attack it" }).click();
    const answer = metaplay.getByRole("status");
    await expect(answer).toContainText("You are in");
    await metaplay.getByRole("button", { name: "Try to sign in" }).click();
    await expect(answer).toContainText("Blocked");
    await expect(answer).toContainText("already used");
    await expect(metaplay.locator('.attack-checks [data-passed="false"]')).toHaveText(/New, and never used before/);
  });

  test("every attack is blocked, and says why", async ({ page, isMobile }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Attack it" }).click();
    const answer = metaplay.getByRole("status");
    for (const [attack, reason] of [
      ["Replay it", "already used"],
      ["Fake website", "not the real one"],
      ["Change one number", "the signature no longer fits"],
      ["Copied key", "behind the real key"],
      ["No one there", "Nobody touched the key"],
    ]) {
      const button = metaplay.getByRole("button", { name: attack });
      if (isMobile) await button.tap();
      else await button.press("Enter");
      await expect(answer).toContainText(reason);
      await expect(answer).toContainText("Blocked");
    }
  });

  test("a message the visitor edits is refused by the signature check", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Attack it" }).click();
    const answer = metaplay.getByRole("status");
    await expect(answer).toContainText("You are in");
    const message = metaplay.getByLabel("The signed message");
    await message.fill((await message.inputValue()).replace("true", "false"));
    await expect(answer).toHaveText("You changed the message. Now try to sign in.");
    await metaplay.getByRole("button", { name: "Try to sign in" }).click();
    await expect(answer).toContainText("the signature no longer fits");
    await message.fill("hello");
    await metaplay.getByRole("button", { name: "Try to sign in" }).click();
    await expect(answer).toContainText("cannot read this message");
  });

  test("the app shows four real screens, with their own pictures on phones", async ({ page, isMobile }) => {
    const metaplay = await open(page, "metaplay");
    for (const screen of ["Your shelf", "Discover", "Profile", "Sign in"]) {
      await metaplay.getByRole("button", { name: screen, exact: true }).click();
      const picture = metaplay.locator(".demo-frame img");
      await expect(picture).toBeVisible();
      await expect
        .poll(() => picture.evaluate((img: HTMLImageElement) => [img.naturalWidth, /-phone\.webp$/.test(img.currentSrc)]))
        .toEqual(isMobile ? [780, true] : [1440, false]);
    }
  });

  test("the proof links to one fixed commit, and says what it does not cover", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "See the proof" }).click();
    await expect(metaplay.locator(".proof-kinds li")).toHaveCount(10);
    await expect(metaplay).toContainText("It only covers the attacks I wrote.");
    for (const name of ["Read the attack code", "See the raw results"])
      await expect(metaplay.getByRole("link", { name })).toHaveAttribute("href", /\/Metaplay\/blob\/[0-9a-f]{40}\//);
  });
});

test("under reduced motion a demo shows its answer at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const guard = page.locator("#p-decision-guard");
  await guard.scrollIntoViewIfNeeded();
  await expect(guard.locator(".guard-found")).toContainText("DEC-1");
  const metaplay = page.locator("#p-metaplay");
  await metaplay.getByRole("button", { name: "Attack it" }).click();
  await expect(metaplay.locator('.attack-checks [data-passed="true"]')).toHaveCount(5);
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
