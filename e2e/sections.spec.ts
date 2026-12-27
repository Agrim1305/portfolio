import { expect, test, type Page } from "@playwright/test";
import { leadProjects } from "../src/lib/sections";
import { open, returning, settled, tabKey } from "./visit";

test.beforeEach(({ page }) => returning(page));

test.describe("Mentorship", () => {
  const tiles = (page: Page) => page.locator("#mentorship .bento > *");

  test("the photo with Bart is the large tile, beside two rows whose seams step across, one gap throughout", async ({ page, isMobile }) => {
    test.skip(isMobile, "the desktop bento");
    await page.goto("/#mentorship");
    const [big, think, next, work, sign] = await tiles(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    for (const top of [think.top, next.top]) expect(top).toBeCloseTo(big.top, 0);
    for (const bottom of [work.bottom, sign.bottom]) expect(bottom).toBeCloseTo(big.bottom, 0);
    for (const gap of [think.left - big.right, next.left - think.right, work.left - big.right, sign.left - work.right, work.top - think.bottom])
      expect(gap).toBeCloseTo(14, 0);
    expect(work.right).toBeLessThan(think.right - 40);
    expect(sign.right).toBeCloseTo(next.right, 0);
    await expect(page.locator("#mentorship figcaption")).toHaveText("With Bart at Google Sydney");
  });

  test("phones show both photos at the full width, with little of either cut off", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the phone layout");
    await page.goto("/#mentorship");
    const photos = page.locator("#mentorship .bento img");
    await expect(photos).toHaveCount(2);
    for (const photo of await photos.all()) {
      const { shown, real } = await photo.evaluate((img: HTMLImageElement) => ({
        shown: img.clientWidth / img.clientHeight,
        real: Number(img.getAttribute("width")) / Number(img.getAttribute("height")),
      }));
      expect(Math.min(shown / real, real / shown)).toBeGreaterThan(0.8);
      const [tile, grid] = await photo.evaluate((img) => [img.clientWidth, img.closest(".bento")!.clientWidth]);
      expect(tile).toBe(grid);
    }
  });

  test("it reads as a mentorship through the university, never a job at Google, and links its certificate", async ({ page }) => {
    await page.goto("/#mentorship");
    const section = page.locator("#mentorship");
    await expect(section.getByRole("heading", { level: 2 })).toHaveText("What I learned from a mentor at Google.");
    await expect(section).toContainText("Fourteen hours");
    await expect(section).toContainText("Adelaide University's Career Access Mentoring Program");
    expect(await section.innerText()).not.toMatch(/\b(intern|internship|worked at|employed|my role)\b/i);
    const link = section.getByRole("link", { name: "See the certificate" });
    await expect(link).toHaveAttribute("href", "https://www.linkedin.com/feed/update/urn:li:activity:7376092779933835264/");
    await expect(link).toHaveAttribute("target", "_blank");
  });
});

test.describe("A room's buttons", () => {
  const LABELS: Record<string, RegExp> = {
    Source: /^Source code for/,
    "Watch the demo": /^Demo video/,
    "Live demo": /^Open the app/,
  };

  test("one row a room: How I built it first, then its own links, all one height", async ({ page }) => {
    for (const project of leadProjects) {
      const row = (await open(page, `p-${project.slug}`)).locator(".project-links");
      await settled(row);
      await expect(row.getByRole("link").first()).toHaveText("How I built it");
      for (const link of project.links) {
        const button = row.getByRole("link", { name: LABELS[link.label] ?? link.label });
        await expect(button).toHaveAttribute("href", link.url);
        await expect(button).toHaveAttribute("target", "_blank");
      }
      const boxes = await row.getByRole("link").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
      expect(boxes).toHaveLength(project.links.length + 1);
      for (const [i, box] of boxes.entries()) {
        expect(box.height).toBeCloseTo(boxes[0].height, 0);
        // The narrowest phones have no room beside the others for the last one.
        if (i > 1 && page.viewportSize()!.width < 375 && box.top > boxes[0].bottom) continue;
        expect(box.top).toBeCloseTo(boxes[0].top, 0);
        if (i) expect(box.left).toBeGreaterThan(boxes[i - 1].right);
        expect(box.right).toBeLessThanOrEqual(page.viewportSize()!.width);
      }
    }
  });

  test("a link opens in a new tab and never the case study; How I built it still opens it", async ({ page, context }) => {
    await context.route(/github\.com/, (route) => route.fulfill({ body: "ok" }));
    await page.goto("/#p-metaplay");
    const row = page.locator("#p-metaplay .project-links");
    const [tab] = await Promise.all([
      context.waitForEvent("page"),
      row.getByRole("link", { name: "Source code for MetaPlay" }).click(),
    ]);
    await expect(tab).toHaveURL(/github\.com/);
    await tab.close();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await row.getByRole("link", { name: /^How I built it/ }).click();
    await expect(page.locator("dialog[open]")).toHaveCount(1);
    await expect(page).toHaveURL(/\/projects\/metaplay$/);
  });

  test("the keyboard reaches them in order, with a clear focus ring", async ({ page }) => {
    await page.goto("/#p-metaplay");
    const links = page.locator("#p-metaplay .project-links").getByRole("link");
    await links.first().focus();
    for (const i of [1, 2]) {
      await page.keyboard.press(tabKey(page));
      await expect(links.nth(i)).toBeFocused();
      await expect(links.nth(i)).toHaveCSS("outline-style", "solid");
    }
  });

  test("the case study header keeps the same order and height", async ({ page }) => {
    await page.goto("/projects/metaplay");
    const links = page.locator(".story-cover").getByRole("link").filter({ hasText: /^(Source|Live demo)/ });
    const boxes = await links.evaluateAll((els) => els.map((el) => ({ text: el.textContent!.trim(), box: el.getBoundingClientRect().toJSON() })));
    expect(boxes.map((b) => b.text)).toEqual(["Source", "Live demo"]);
    expect(boxes[1].box.height).toBeCloseTo(boxes[0].box.height, 0);
    expect(boxes[1].box.top).toBeCloseTo(boxes[0].box.top, 0);
  });
});

test("case studies show the extra captures framed and whole", async ({ page }) => {
  await page.goto("/projects/pacific-village-explorer");
  const screen = page.getByRole("img", { name: /Adaptation Methods layer open/ });
  await expect(screen).toBeVisible();
  // Lazy-loaded below the fold on phones: measure it once it has loaded.
  await screen.scrollIntoViewIfNeeded();
  await expect.poll(() => screen.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const { natural, shown } = await screen.evaluate((img: HTMLImageElement) => ({
    natural: img.naturalWidth / img.naturalHeight,
    shown: img.getBoundingClientRect().width / img.getBoundingClientRect().height,
  }));
  expect(shown).toBeCloseTo(natural, 2);
});

test("the favicon is the AS mark: SVG, a 32px PNG and a 180px apple-touch icon", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("link[rel='icon'][type='image/svg+xml']")).toHaveAttribute("href", /^\/icon1\.svg/);
  await expect(page.locator("link[rel='icon'][sizes='32x32']")).toHaveAttribute("href", /^\/icon2\.png/);
  await expect(page.locator("link[rel='apple-touch-icon'][sizes='180x180']")).toHaveAttribute("href", /^\/apple-icon\.png/);
});

test("on an iPhone in Safari, nothing runs off the side, no photo but the two in the Google grid is cropped, and every section ends inside its own screen", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone's screen, less Safari's bars");
  await page.setViewportSize({ width: 402, height: 714 });
  await open(page, "work");
  const bad = await page.evaluate(() => {
    return [...document.querySelectorAll<HTMLElement>(".track > .page:not(.hero)")].flatMap((page) => {
      const body = page.querySelector<HTMLElement>(".page-body");
      if (!body) return [];
      const end = Math.round(body.lastElementChild!.getBoundingClientRect().bottom - page.getBoundingClientRect().bottom);
      return [
        ...(body.scrollWidth > page.clientWidth ? [`${page.id} is ${body.scrollWidth}px wide`] : []),
        ...[...body.querySelectorAll<HTMLImageElement>("figure:not(.about-photo, .bento > figure) img")]
          .filter((i) => i.clientWidth && Math.abs(i.clientWidth / i.clientHeight - Number(i.getAttribute("width")) / Number(i.getAttribute("height"))) > 0.05)
          .map((i) => `${i.alt} is cropped`),
        ...(end > 0 ? [`${page.id} runs ${end}px past its end`] : []),
      ];
    });
  });
  expect(bad).toEqual([]);
});

test("at 320px wide, nothing runs off the side", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone's width");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(page.locator("html[data-at]")).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
