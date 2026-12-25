import { expect, test, type Page } from "@playwright/test";
import { leadProjects } from "../src/lib/sections";
import { returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

// To retire: the card carousel and its covers are gone.
test.fixme("a cover's stack word fits inside its cover at every width", async ({ page }) => {
  await page.goto("/");
  const words = page.locator("#projects article > div:first-child > span");
  expect(await words.count()).toBeGreaterThan(0);
  for (const fits of await words.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().right <= el.parentElement!.getBoundingClientRect().right),
  )) {
    expect(fits).toBe(true);
  }
});

// To retire: the numbered stops are now three chapters (court.spec.ts).
test.fixme("Built on court's stops show only their outline number, no photos", async ({ page }) => {
  await page.goto("/");
  const slides = page.locator("#court [aria-roledescription='slide']");
  await expect(slides).toHaveCount(8);
  await expect(slides.locator("img")).toHaveCount(0);
  for (let i = 0; i < 8; i++) {
    await expect(slides.nth(i).locator("span[aria-hidden]").first()).toHaveText(String(i + 1).padStart(2, "0"));
  }
});

test.describe("Mentorship", () => {
  const tiles = (page: Page) => page.locator("#mentorship .bento > *");

  test("the photo with Bart is the large tile, with the habits and the sign beside it", async ({ page, isMobile }) => {
    test.skip(isMobile, "the desktop bento");
    await page.goto("/#mentorship");
    const [big, , follow, reader, sign] = await tiles(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(big.right).toBeLessThan(reader.left);
    expect(big.top).toBeCloseTo(follow.top, 0);
    expect(big.bottom).toBeCloseTo(sign.bottom, 0);
    expect(sign.left).toBeCloseTo(follow.left, 0);
    await expect(page.locator("#mentorship figcaption")).toHaveText("With Bart at Google Sydney");
  });

  test("phones show both photos whole, at the full width", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the phone layout");
    await page.goto("/#mentorship");
    const photos = page.locator("#mentorship .bento img");
    await expect(photos).toHaveCount(2);
    for (const photo of await photos.all()) {
      const { shown, real } = await photo.evaluate((img: HTMLImageElement) => ({
        shown: img.clientWidth / img.clientHeight,
        real: Number(img.getAttribute("width")) / Number(img.getAttribute("height")),
      }));
      expect(shown).toBeCloseTo(real, 1);
    }
  });

  test("it reads as a mentorship through the university, never a job at Google, and links its certificate", async ({ page }) => {
    await page.goto("/#mentorship");
    const section = page.locator("#mentorship");
    await expect(section.getByRole("heading", { level: 2 })).toHaveText("Fourteen hours with a mentor from Google.");
    await expect(section).toContainText("Adelaide University's Career Access Mentoring Program");
    expect(await section.innerText()).not.toMatch(/\b(intern|internship|worked at|employed|my role)\b/i);
    const link = section.getByRole("link", { name: "See the certificate" });
    await expect(link).toHaveAttribute("href", "https://www.linkedin.com/feed/update/urn:li:activity:7376092779933835264/");
    await expect(link).toHaveAttribute("target", "_blank");
  });
});

test.describe("Selected work buttons", () => {
  const LABELS: Record<string, RegExp> = {
    Source: /^Source code for/,
    "Watch the demo": /^Demo video/,
    "Live demo": /^Open the app/,
  };

  test("one row a project: How I built it first, then its own links, all one height", async ({ page }) => {
    await page.goto("/");
    for (const project of leadProjects) {
      const row = page.locator(`#p-${project.slug} .project-links`);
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
      await page.keyboard.press("Tab");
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

test("More work's three cards are equal and overlap nothing, from 320 to 1920 wide", async ({ page, isMobile }) => {
  test.skip(isMobile, "sets its own widths");
  await page.goto("/#more");
  for (const [width, height] of [[320, 640], [390, 844], [768, 1024], [921, 700], [1280, 665], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const cards = await page.locator(".more > li").evaluateAll((els) =>
      els.map((el) => ({
        box: el.getBoundingClientRect().toJSON(),
        spills: [...el.querySelectorAll("h3, p, a")].some((c) => c.getBoundingClientRect().right > el.getBoundingClientRect().right),
        parts: [...el.children].map((c) => c.getBoundingClientRect().toJSON()),
      })),
    );
    expect(cards).toHaveLength(3);
    for (const [i, { box, spills, parts }] of cards.entries()) {
      expect(spills).toBe(false);
      expect(box.width).toBeCloseTo(cards[0].box.width, 0);
      if (width > 920) expect(box.height).toBeCloseTo(cards[0].box.height, 0);
      for (let j = 1; j < parts.length; j++) expect(parts[j].top).toBeGreaterThanOrEqual(parts[j - 1].bottom - 1);
      if (i) {
        const last = cards[i - 1].box;
        expect(width > 920 ? box.left - last.right : box.top - last.bottom).toBeGreaterThan(0);
      }
    }
  }
});

test("a More work card opens its case study", async ({ page }) => {
  await page.goto("/#more");
  await page.getByRole("link", { name: "How I built it: Pacific Village Explorer" }).click();
  await expect(page.getByRole("dialog", { name: "Pacific Village Explorer" })).toBeVisible();
  await expect(page).toHaveURL(/\/projects\/pacific-village-explorer$/);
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

test("on an iPhone in Safari, nothing runs off the side, no photo is cropped, and every last word clears the button", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a phone's screen, less Safari's bars");
  await page.setViewportSize({ width: 402, height: 714 });
  await page.goto("/#more");
  await expect(page.locator(".next-button")).toBeVisible();
  const bad = await page.evaluate(() => {
    const button = document.querySelector(".next-button")!.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>(".page:not(.hero) > .page-scroll:has(> .page-body)")].flatMap((el) => {
      const id = el.closest("section")!.id;
      el.scrollTop = el.scrollHeight;
      const body = el.querySelector(".page-body")!;
      const end = body.lastElementChild!.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
      return [
        ...(body.scrollWidth > el.clientWidth ? [`${id} is ${body.scrollWidth}px wide`] : []),
        ...[...body.querySelectorAll<HTMLImageElement>("figure img")]
          .filter((i) => Math.abs(i.clientWidth / i.clientHeight - Number(i.getAttribute("width")) / Number(i.getAttribute("height"))) > 0.05)
          .map((i) => `${i.alt} is cropped`),
        ...(end > button.top ? [`${id} ends ${Math.round(end - button.top)}px under the button`] : []),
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
