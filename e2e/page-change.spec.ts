import { expect, test, type Page } from "@playwright/test";
import { reactReady } from "./react-ready";
import { returning } from "./visit";

/* The top bar, the phone menu, and the sheet that comes up between
   sections. */

test.beforeEach(({ page }) => returning(page));

const NAMES = ["Experience", "Work", "Engineering", "About", "Contact"];
const bar = (page: Page) => page.locator(".nav-links");
const at = (page: Page) => page.locator("html");

test.describe("the top bar", () => {
  test.skip(({ isMobile }) => isMobile, "phones have the menu");

  test("has five names and Resume, and the one for this section is lit", async ({ page }) => {
    await page.goto("/");
    expect(await bar(page).getByRole("link").allTextContents()).toEqual(NAMES);
    await expect(page.locator(".nav > .nav-resume")).toHaveAttribute("href", "/resume.pdf");
    await expect(bar(page).locator("[aria-current]")).toHaveCount(0);
    for (const [id, name] of [
      ["experience", "Experience"],
      ["p-pathfinder", "Work"],
      ["more", "Work"],
      ["checks", "Engineering"],
      ["skills", "Engineering"],
      ["certs", "Engineering"],
      ["mentorship", "About"],
      ["court", "About"],
      ["about", "About"],
      ["contact", "Contact"],
    ]) {
      await page.goto(`/#${id}`);
      await expect(bar(page).locator("[aria-current]")).toHaveText(name);
    }
  });

  test("a link raises a sheet in its section's colour with its name, a quieter one behind it, and is done in about 1.3 seconds", async ({ page }) => {
    await page.goto("/");
    const link = bar(page).getByRole("link", { name: "Engineering" });
    await reactReady(link);
    // Watched from inside the page, so a slow test machine can't miss it.
    await page.evaluate(() => {
      const w = window as unknown as { log: { came: number; gone: number; name: string; colours: string[]; jumped: number[] } };
      w.log = { came: 0, gone: 0, name: "", colours: [], jumped: [] };
      new MutationObserver(() => {
        const sheet = document.querySelector<HTMLElement>(".page-cover");
        if (sheet && !w.log.came) {
          w.log.came = performance.now();
          w.log.colours = [...sheet.children].map((el) => getComputedStyle(el).backgroundColor);
        }
        if (sheet) w.log.name = sheet.textContent!;
        if (!sheet && w.log.came && !w.log.gone) w.log.gone = performance.now();
      }).observe(document.body, { childList: true });
      window.addEventListener("scroll", () => w.log.jumped.push(window.scrollY));
    });
    await link.click();
    await expect(page.locator(".page-cover")).toHaveCount(1);
    await expect(page.locator(".page-cover")).toHaveCount(0);
    const log = await page.evaluate(
      () => (window as unknown as { log: { came: number; gone: number; name: string; colours: string[]; jumped: number[] } }).log,
    );
    expect(log.name).toBe("Engineering");
    // The sheet with the name is on top.
    expect(log.colours).toHaveLength(2);
    expect(log.colours[1]).toBe("rgb(235, 239, 246)");
    expect(log.colours[0]).not.toBe(log.colours[1]);
    expect(log.gone - log.came).toBeGreaterThan(1000);
    expect(log.gone - log.came).toBeLessThan(1700);
    // One jump under the sheet, no long scroll.
    expect(new Set(log.jumped).size).toBe(1);
    await expect(at(page)).toHaveAttribute("data-at", "checks");
    await expect(page).toHaveURL(/#checks$/);
    await expect(page.locator("#checks")).toBeFocused();
  });

  test("the name on the sheet keeps its descenders", async ({ page }) => {
    await page.goto("/");
    const link = bar(page).getByRole("link", { name: "Engineering" });
    await reactReady(link);
    await link.click();
    await page.waitForTimeout(720);
    const room = await page.locator(".page-cover p").evaluate((p) => {
      const range = document.createRange();
      range.selectNodeContents(p);
      return p.getBoundingClientRect().bottom - range.getBoundingClientRect().bottom;
    });
    expect(room).toBeGreaterThan(4);
  });

  test("Back and Forward go through the sections the links went to", async ({ page }) => {
    await page.goto("/");
    await reactReady(bar(page).getByRole("link", { name: "Work" }));
    for (const [name, id] of [["Work", "p-decision-guard"], ["Contact", "contact"]]) {
      await bar(page).getByRole("link", { name }).click();
      await expect(at(page)).toHaveAttribute("data-at", id);
      await expect(page.locator(".page-cover")).toHaveCount(0);
    }
    await page.goBack();
    await expect(at(page)).toHaveAttribute("data-at", "p-decision-guard");
    await page.goBack();
    await expect(at(page)).toHaveAttribute("data-at", "top");
    await page.goForward();
    await expect(at(page)).toHaveAttribute("data-at", "p-decision-guard");
  });

  test("scrolling adds nothing to the history", async ({ page }) => {
    await page.goto("/");
    const before = await page.evaluate(() => history.length);
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press("End");
      await expect(at(page)).toHaveAttribute("data-at", "contact");
      await page.keyboard.press("Home");
      await expect(at(page)).toHaveAttribute("data-at", "top");
    }
    expect(await page.evaluate(() => history.length)).toBe(before);
  });

  test("works from a case study page, and the name goes back to the first screen", async ({ page }) => {
    await page.goto("/projects/metaplay");
    const link = bar(page).getByRole("link", { name: "About" });
    await reactReady(link);
    await link.click();
    await expect(page.locator(".page-cover")).toHaveText("About");
    await expect(at(page)).toHaveAttribute("data-at", "about");
    await expect(page).toHaveURL(/\/#about$/);
    await expect(page.locator(".page-cover")).toHaveCount(0);
    await page.locator(".nav-mark").click();
    await expect(at(page)).toHaveAttribute("data-at", "top");
    await expect(page).toHaveURL(/\/$/);
  });

  test("under reduced motion there is no sheet: the section just appears", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const link = bar(page).getByRole("link", { name: "Contact" });
    await reactReady(link);
    await page.evaluate(() => {
      new MutationObserver(() => {
        if (document.querySelector(".page-cover")) document.title = "a sheet came up";
      }).observe(document.body, { childList: true });
    });
    await link.click();
    await expect(page.locator("#contact h2")).toBeInViewport();
    await page.waitForTimeout(300);
    await expect(page).not.toHaveTitle("a sheet came up");
  });
});

test.describe("the phone menu", () => {
  test.skip(({ isMobile }) => !isMobile, "the top bar has the names");

  const menu = (page: Page) => page.getByRole("dialog", { name: "Menu" });
  async function openMenu(page: Page) {
    const button = page.getByRole("button", { name: "Menu" });
    await reactReady(button);
    await button.click();
    await expect(menu(page)).toBeVisible();
  }

  test("lists the five names, then Resume and Email me, and nothing else", async ({ page }) => {
    await page.goto("/#skills");
    await openMenu(page);
    expect(await menu(page).getByRole("link").allTextContents()).toEqual([...NAMES, "Resume", "Email me"]);
    await expect(menu(page).getByRole("button")).toHaveText(["Close"]);
    await expect(menu(page).locator("[aria-current]")).toHaveText("Engineering");
    const size = page.viewportSize()!;
    expect(await menu(page).boundingBox()).toEqual({ x: 0, y: 0, width: size.width, height: size.height });
  });

  test("Close, Escape and Back each leave it, where the page was, and focus returns", async ({ page }) => {
    await page.goto("/#p-metaplay");
    await expect(at(page)).toHaveAttribute("data-at", "p-metaplay");
    for (const leave of [
      () => page.getByRole("button", { name: "Close", exact: true }).click(),
      () => page.keyboard.press("Escape"),
      () => page.goBack(),
    ]) {
      await openMenu(page);
      await leave();
      await expect(menu(page)).toBeHidden();
      await expect(page).toHaveURL(/#p-metaplay$/);
      await expect(at(page)).toHaveAttribute("data-at", "p-metaplay");
      await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
    }
  });

  test("keeps focus inside while it is open", async ({ page }) => {
    await page.goto("/");
    await openMenu(page);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      expect(await page.evaluate(() => {
        const el = document.activeElement!;
        return el === document.body || Boolean(el.closest("dialog"));
      })).toBe(true);
    }
  });

  test("a name goes there under the sheet, and Back skips the menu", async ({ page }) => {
    await page.goto("/");
    await openMenu(page);
    await menu(page).getByRole("link", { name: "Engineering" }).click();
    // Above the open menu, which is in the browser's top layer.
    await page.waitForTimeout(480);
    expect(await page.evaluate(() => Boolean(document.elementFromPoint(150, 400)?.closest(".page-cover") || document.querySelector(".page-cover:popover-open")))).toBe(true);
    await expect(at(page)).toHaveAttribute("data-at", "checks");
    await expect(menu(page)).toBeHidden();
    await expect(page.locator(".page-cover")).toHaveCount(0);
    await page.goBack();
    await expect(at(page)).toHaveAttribute("data-at", "top");
    await expect(menu(page)).toBeHidden();
  });

  test("works from a case study page", async ({ page }) => {
    await page.goto("/projects/pathfinder");
    await openMenu(page);
    await menu(page).getByRole("link", { name: "Contact" }).click();
    await expect(at(page)).toHaveAttribute("data-at", "contact");
    await expect(page.locator(".page-cover")).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/\/projects\/pathfinder$/);
  });

  test("fits the smallest phone", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/");
    await openMenu(page);
    await expect(menu(page).getByRole("link", { name: "Email me" })).toBeInViewport({ ratio: 1 });
    await expect(menu(page).getByRole("link", { name: "Engineering" })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("the 30-second version", () => {
  const quick = (page: Page) => page.getByRole("dialog", { name: "Me in 30 seconds" });
  test("has the summary, four links, Resume and Email me; a link closes it and goes there", async ({ page }) => {
    await page.goto("/");
    const open = page.getByRole("button", { name: /30-second version|Quick read/ });
    await reactReady(open);
    await open.click();
    await expect(quick(page)).toBeVisible();
    await expect(quick(page).getByRole("listitem")).toHaveCount(4);
    await expect(quick(page).getByRole("link", { name: "Resume" })).toHaveAttribute("href", "/resume.pdf");
    await expect(quick(page).getByRole("link", { name: "Email me" })).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(quick(page)).toBeHidden();
    await expect(open).toBeFocused();
    await open.click();
    await quick(page).getByRole("link", { name: /I test honestly/ }).click();
    await expect(at(page)).toHaveAttribute("data-at", "p-decision-guard");
    await expect(quick(page)).toBeHidden();
  });
});

test("Copy is in Contact, and not on the first screen", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "the clipboard permission is a desktop one here");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#contact");
  await expect(page.locator("#top").getByRole("button", { name: /copy/i })).toHaveCount(0);
  const copy = page.locator("#contact").getByRole("button", { name: "Copy the email address" });
  await reactReady(copy);
  await copy.click();
  await expect(copy).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("agrimsh22@gmail.com");
});
