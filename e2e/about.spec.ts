import { expect, test } from "@playwright/test";
import { returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

test("About keeps the approved December sentence, and says how AI tools are used once", async ({ page }) => {
  await page.goto("/#about");
  const about = page.locator("#about");
  await expect(about.getByText("In December I returned to Viemo Capital as a software engineering contributor.", { exact: true })).toBeVisible();
  await expect(about).toContainText("Full working rights in Australia");
  const body = await page.locator("main").innerText();
  expect(body.split("I work with AI-assisted tools, and I review and test every change myself.")).toHaveLength(2);
});

test("How I work follows one feature through six steps, each with its evidence", async ({ page }) => {
  await page.goto("/#about");
  const steps = page.getByRole("group", { name: "Steps" }).getByRole("button");
  const shown = page.locator(".work-step");
  for (const [i, { name, says, link }] of [
    { name: "Plan", says: "in at least 15 of 20 trials", link: /docs\/passkeys\/decisions-log\.md$/ },
    { name: "Design", says: "Does not work on a fake site", link: /docs\/passkeys\/README\.md$/ },
    { name: "Build", says: "12 pull requests merged so far", link: /pulls\?q=/ },
    { name: "Test", says: "0 of 1,200", link: /test\/passkeys\.attacks\.check\.js$/ },
    { name: "Ship", says: "A real browser signs in", link: /actions$/ },
    { name: "Look after it", says: "Every 5 minutes", link: /docs\/migration-postmortem\.md$/ },
  ].entries()) {
    await steps.nth(i).focus();
    await page.keyboard.press("Enter");
    await expect(steps.nth(i)).toHaveAttribute("aria-pressed", "true");
    await expect(shown.getByRole("heading")).toHaveText(name);
    await expect(shown).toContainText(says);
    await expect(shown.getByRole("link")).toHaveAttribute("href", link);
    await expect(shown.getByRole("link")).toHaveAttribute("href", /^https:\/\/github\.com\/Agrim1305\/Metaplay\//);
    await expect(steps.nth(i)).toBeInViewport({ ratio: 0.8 });
  }
});

test("on a short laptop, choosing a step brings its evidence into view", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 665 });
  await page.goto("/#about");
  await expect(page.locator("html[data-at=about]")).toHaveCount(1);
  await page.locator(".work-steps").getByRole("button", { name: "Ship" }).click();
  await expect(page.locator(".work-step").getByText("A real browser signs in")).toBeInViewport({ ratio: 1 });
  await expect(page.locator(".work-steps").getByRole("button", { name: "Ship" })).toBeInViewport({ ratio: 1 });
});

test("the 485 visa is named in Contact's work rights box and nowhere else, and the retail job is not on the page", async ({ page }) => {
  await page.goto("/#contact");
  await expect(page.locator(".work-rights")).toContainText("subclass 485 Temporary Graduate visa");
  const body = (await page.locator("body").innerText()).replace(await page.locator(".work-rights").innerText(), "");
  expect(body).not.toContain("485");
  expect(body).not.toMatch(/\bIGA\b|Retail Assistant/);
});

test("Contact fits on one screen", async ({ page }) => {
  await page.goto("/#contact");
  await expect(page.locator(".next-button")).toHaveText("Back to top");
});

test("on the ordinary page a linked section stays put while what is above it loads", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // "work" is a mark inside the first project's section, not a section.
  for (const [hash, id] of [
    ["work", "p-decision-guard"],
    ["p-metaplay", "p-metaplay"],
    ["p-adelaide-rising-stars", "p-adelaide-rising-stars"],
    ["contact", "contact"],
  ]) {
    await page.goto("about:blank");
    await page.goto(`/#${hash}`);
    await page.waitForTimeout(900);
    const { top, end } = await page.locator(`#${id}`).evaluate((el) => ({
      top: Math.round(el.getBoundingClientRect().top),
      end: Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight,
    }));
    if (!end) expect(Math.abs(top)).toBeLessThanOrEqual(2);
  }
});
