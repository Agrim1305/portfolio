import { expect, test, type Page } from "@playwright/test";
import { reactReady } from "./react-ready";
import { press, readToEnd, returning, tabKey } from "./visit";

/* The top bar, the phone menu, and the sheet that comes up between
   sections. */

test.beforeEach(({ page }) => returning(page));

const NAMES = ["Experience", "Work", "Skills", "About", "Contact"];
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
      ["work", "Work"],
      ["skills", "Skills"],
      ["certs", "Skills"],
      ["mentorship", "About"],
      ["court", "About"],
      ["about", "About"],
      ["how", "About"],
      ["contact", "Contact"],
    ]) {
      await page.goto(`/#${id}`);
      await expect(bar(page).locator("[aria-current]")).toHaveText(name);
    }
  });

  test("a link fills the screen with squares in its section's colour, and is done in about 1.6 seconds", async ({ page }) => {
    await page.goto("/");
    const link = bar(page).getByRole("link", { name: "Skills" });
    await reactReady(link);
    // Watched from inside the page, so a slow test machine can't miss it.
    await page.evaluate(() => {
      const w = window as unknown as { log: { came: number; gone: number; bare: number; jumped: number[] } };
      w.log = { came: 0, gone: 0, bare: -1, jumped: [] };
      new MutationObserver(() => {
        const sheet = document.querySelector(".page-cover");
        if (sheet && !w.log.came) w.log.came = performance.now();
        if (!sheet && w.log.came && !w.log.gone) w.log.gone = performance.now();
      }).observe(document.body, { childList: true });
      window.addEventListener("scroll", () => {
        w.log.jumped.push(window.scrollY);
        const sheet = document.querySelector<HTMLCanvasElement>(".page-cover");
        if (!sheet || w.log.bare >= 0) return;
        // Not one bare spot as the page jumps under it: #0b0c0f everywhere.
        const { data } = sheet.getContext("2d")!.getImageData(0, 0, sheet.width, sheet.height);
        w.log.bare = 0;
        for (let i = 0; i < data.length; i += 4 * 97) {
          if (data[i] !== 11 || data[i + 1] !== 12 || data[i + 2] !== 15 || data[i + 3] !== 255) w.log.bare++;
        }
      });
    });
    await link.click();
    await expect(page.locator(".page-cover")).toHaveCount(1);
    await expect(page.locator(".page-cover")).toHaveCount(0);
    const log = await page.evaluate(
      () => (window as unknown as { log: { came: number; gone: number; bare: number; jumped: number[] } }).log,
    );
    expect(log.bare).toBe(0);
    expect(log.gone - log.came).toBeGreaterThan(1400);
    expect(log.gone - log.came).toBeLessThan(2300);
    // One jump under the squares, no long scroll.
    expect(new Set(log.jumped).size).toBe(1);
    await expect(at(page)).toHaveAttribute("data-at", "skills");
    await expect(page).toHaveURL(/#skills$/);
    await expect(page.locator("#skills")).toBeFocused();
  });

  test("Back and Forward go through the sections the links went to", async ({ page }) => {
    await page.goto("/");
    await reactReady(bar(page).getByRole("link", { name: "Skills" }));
    for (const [name, id] of [["Skills", "skills"], ["Contact", "contact"]]) {
      await bar(page).getByRole("link", { name }).click();
      await expect(at(page)).toHaveAttribute("data-at", id);
      await expect(page.locator(".page-cover")).toHaveCount(0);
    }
    await page.goBack();
    await expect(at(page)).toHaveAttribute("data-at", "skills");
    await page.goBack();
    await expect(at(page)).toHaveAttribute("data-at", "top");
    await page.goForward();
    await expect(at(page)).toHaveAttribute("data-at", "skills");
  });

  test("a link followed before the page is live still gets there", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium can be slowed down");
    const slow = await page.context().newCDPSession(page);
    await slow.send("Emulation.setCPUThrottlingRate", { rate: 6 });
    for (const [id, name] of [["experience", "Experience"], ["skills", "Skills"]]) {
      await page.goto("about:blank");
      await page.goto("/");
      await page.evaluate((id) => void (window.location.hash = id), id);
      await expect(bar(page).locator("[aria-current]")).toHaveText(name);
      expect(new URL(page.url()).hash).toBe(`#${id}`);
      // Next.js can wipe the address before the browser tells of the link.
      await page.goto("about:blank");
      await page.goto("/");
      await page.evaluate((id) => {
        window.location.hash = id;
        History.prototype.replaceState.call(history, history.state, "", "/");
      }, id);
      await expect(bar(page).locator("[aria-current]")).toHaveText(name);
    }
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
    await expect(page.locator(".page-cover")).toBeVisible();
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

  test("has agrim, the five names, Resume and Email me, and nothing else", async ({ page }) => {
    await page.goto("/#skills");
    await openMenu(page);
    expect(await menu(page).getByRole("link").allTextContents()).toEqual(["agrim", ...NAMES, "Resume", "Email me"]);
    await expect(menu(page).getByRole("button")).toHaveText(["Close"]);
    await expect(menu(page).locator("[aria-current]")).toHaveText("Skills");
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
      await page.keyboard.press(tabKey(page));
      expect(await page.evaluate(() => {
        const el = document.activeElement!;
        return el === document.body || Boolean(el.closest("dialog"));
      })).toBe(true);
    }
  });

  test("a name goes there under the sheet, and Back skips the menu", async ({ page }) => {
    await page.goto("/");
    await openMenu(page);
    await menu(page).getByRole("link", { name: "Skills" }).click();
    // Above the open menu, which is in the browser's top layer.
    await page.waitForTimeout(480);
    expect(await page.evaluate(() => Boolean(document.elementFromPoint(150, 400)?.closest(".page-cover") || document.querySelector(".page-cover:popover-open")))).toBe(true);
    await expect(at(page)).toHaveAttribute("data-at", "skills");
    await expect(menu(page)).toBeHidden();
    await expect(page.locator(".page-cover")).toHaveCount(0);
    await page.goBack();
    await expect(at(page)).toHaveAttribute("data-at", "top");
    await expect(menu(page)).toBeHidden();
  });

  test("agrim leads back to the first screen, and Back skips the menu", async ({ page }) => {
    await page.goto("/#about");
    await expect(at(page)).toHaveAttribute("data-at", "about");
    await openMenu(page);
    await menu(page).getByRole("link", { name: "agrim, back to the first screen" }).click();
    await expect(at(page)).toHaveAttribute("data-at", "top");
    await expect(menu(page)).toBeHidden();
    await expect(page.locator(".page-cover")).toHaveCount(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await page.goBack();
    await expect(at(page)).toHaveAttribute("data-at", "about");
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
    await expect(menu(page).getByRole("link", { name: "Skills" })).toBeInViewport({ ratio: 1 });
  });
});

test.describe("the 30-second version", () => {
  const quick = (page: Page) => page.getByRole("dialog", { name: "Me in 30 seconds" });
  const scene = (page: Page, n: number) => quick(page).getByRole("button", { name: `Scene ${n} of 5` });
  async function play(page: Page) {
    await page.goto("/");
    const open = page.locator(".quick-open");
    await reactReady(open);
    await press(open);
    await expect(quick(page)).toBeVisible();
    return open;
  }

  test("plays its five scenes in turn, in silence, and pauses", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => void (r.url().endsWith(".mp3") && asked.push(r.url())));
    const open = await play(page);
    await expect(quick(page)).toContainText("Hi, I’m Agrim. I’m a software engineer in Adelaide.");
    await expect(scene(page, 1)).toHaveAttribute("aria-current", "true");
    // About 3.6 seconds for the first, by the page's own clock.
    await expect(scene(page, 2)).toHaveAttribute("aria-current", "true", { timeout: 9000 });
    await quick(page).getByRole("button", { name: "Pause" }).click();
    const said = quick(page).locator(".reel-scene[data-on] [data-said]");
    const before = await said.count();
    await page.waitForTimeout(1200);
    expect(await said.count()).toBe(before);
    // Not a byte of the recording until someone asks to hear it.
    expect(asked).toEqual([]);
    expect(await quick(page).locator("audio").evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
    await quick(page).getByRole("button", { name: "Close" }).click();
    await expect(quick(page)).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("ends on its last words, and plays again", async ({ page }) => {
    await play(page);
    await scene(page, 5).click();
    await expect(quick(page)).toContainText("I can start now.");
    const again = quick(page).getByRole("button", { name: "Play again" });
    await expect(again).toBeVisible({ timeout: 15_000 });
    await expect(quick(page).locator(".reel-scene[data-on] span:not([data-said])")).toHaveCount(0);
    await again.click();
    await expect(scene(page, 1)).toHaveAttribute("aria-current", "true");
  });

  test("Hear it says that the voice is an AI one, and Mute stops it", async ({ page }) => {
    await play(page);
    const hear = quick(page).getByRole("button", { name: "Hear it" });
    await expect(hear).toContainText("AI voice");
    await hear.click();
    const voice = quick(page).locator("audio");
    await expect.poll(() => voice.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0.3);
    await quick(page).getByRole("button", { name: "Mute" }).click();
    expect(await voice.evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
    await expect(hear).toBeVisible();
  });

  for (const [n, name, id] of [
    [2, "See how it works", "experience"],
    [3, "See the fix", "how"],
    [4, "See the numbers", "p-adelaide-rising-stars"],
    [5, "Get in touch", "contact"],
  ] as const) {
    test(`scene ${n} leads to its proof: ${name}`, async ({ page }) => {
      await play(page);
      await scene(page, n).click();
      await quick(page).getByRole("link", { name }).click();
      await expect(at(page)).toHaveAttribute("data-at", id, { timeout: 15_000 });
      await expect(quick(page)).toBeHidden();
    });
  }

  test("under reduced motion it waits to be played, and each scene is a press away", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await play(page);
    await expect(quick(page).getByRole("button", { name: "Play", exact: true })).toBeVisible();
    await page.waitForTimeout(800);
    await expect(scene(page, 1)).toHaveAttribute("aria-current", "true");
    await scene(page, 4).click();
    await expect(quick(page)).toContainText("more than eighty clicks a month");
  });
});

test("sound is off until asked for, says so, and is remembered", async ({ page }) => {
  await returning(page);
  // Every sound the page makes starts with one of these.
  await page.addInitScript(() => {
    const w = window as unknown as { made: number };
    w.made = 0;
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        w.made++;
      }
    };
  });
  const made = () => page.evaluate(() => (window as unknown as { made: number }).made);
  await page.goto("/");
  const sound = page.getByRole("button", { name: "Sound", exact: true });
  await reactReady(sound);
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  await readToEnd(page, "top");
  await page.keyboard.press("ArrowDown");
  await expect(at(page)).toHaveAttribute("data-at", "work");
  expect(await made()).toBe(0);
  await sound.click();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await expect.poll(made).toBeGreaterThan(0);
  await page.reload();
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await sound.click();
  await page.reload();
  await expect(sound).toHaveAttribute("aria-pressed", "false");
});

test("Copy is in Contact, and not on the first screen", async ({ page, context, isMobile, browserName }) => {
  test.skip(isMobile || browserName !== "chromium", "the clipboard permission is a desktop Chromium one here");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#contact");
  await expect(page.locator("#top").getByRole("button", { name: /copy/i })).toHaveCount(0);
  const copy = page.locator("#contact").getByRole("button", { name: "Copy the email address" });
  await reactReady(copy);
  await copy.click();
  await expect(copy).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("agrimsh22@gmail.com");
});
