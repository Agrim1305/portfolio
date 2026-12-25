import { expect, test, type Page } from "@playwright/test";
import { leadProjects } from "../src/lib/sections";
import { returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

const scrollTo = (page: Page, id: string, by = 0) =>
  page.locator(`#${id}`).evaluate((el, by) => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + by, behavior: "instant" }), by);

// Obsolete: the card carousel is gone. Goes with the old components (Prompt 4).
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

// Parked: the club story comes back in Prompt 4.
test.fixme("Leadership shows only its award photo; the four club photos follow the beats in the President story", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("#leadership img")).toHaveCount(1);
  await expect(page.locator("#leadership img")).toHaveAttribute("alt", "Adelaide University Sport Club of the Year cheque presentation");

  await page.getByRole("button", { name: "Read the whole story" }).click();
  const sheet = page.getByRole("dialog", { name: "President" });
  await expect(sheet).toBeVisible();
  // The award photo opens the story, whole, with its caption under it; the
  // other four follow the beats.
  const figures = sheet.locator("figure");
  await expect(figures.first().locator("figcaption")).toHaveText("Club of the Year · Adelaide University Sport, 2025");
  // Never under the title: above it on a phone, beside it from lg up.
  const opener = (await figures.first().boundingBox())!;
  const title = (await sheet.getByRole("heading", { name: "President" }).boundingBox())!;
  expect(title.y >= opener.y + opener.height - 1 || title.x + title.width <= opener.x + 1).toBe(true);
  const gallery = sheet.locator("figure:not(.panel-hero)");
  await expect(gallery).toHaveCount(4);
  await expect(gallery.locator("figcaption")).toHaveText([
    "Club of the Year, Adelaide University Sport, November 2025",
    "Special general meeting on the merger",
    "Social tennis nights",
    "Presenting club awards at the AGM",
  ]);
  const lastBeat = (await sheet.getByRole("heading", { name: "Result" }).locator("..").boundingBox())!;
  for (const box of await gallery.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top))) {
    expect(box).toBeGreaterThan(lastBeat.y + lastBeat.height);
  }
});

test.describe("the merger beats", () => {
  test.fixme(true, "Parked: the club story comes back in Prompt 4");
  const beats = (page: Page) => page.locator("#leadership ol > li");

  test("the section holds no beats, only the one way into the whole story", async ({ page }) => {
    await page.goto("/");
    await expect(beats(page)).toHaveCount(0);
    await expect(page.locator("#leadership").getByRole("button", { name: "Read the whole story" })).toHaveCount(1);
  });

  test("the whole story stacks every beat in full, at the panel's width, 32px apart", async ({ page }) => {
    await page.goto("/");
    await page.locator("#leadership").getByRole("button", { name: "Read the whole story" }).click();
    const sheet = page.getByRole("dialog", { name: "President" });
    await expect(sheet).toBeVisible();
    const { list, boxes } = await sheet.locator("ol").evaluate((ol) => ({
      list: ol.getBoundingClientRect().toJSON(),
      boxes: [...ol.children].map((li) => {
        const p = li.querySelector("p")!;
        const r = li.getBoundingClientRect();
        return {
          label: li.querySelector("h4")!.textContent,
          left: r.left,
          width: r.width,
          top: r.top,
          bottom: r.bottom,
          gap: p.getBoundingClientRect().top - li.querySelector("h4")!.getBoundingClientRect().bottom,
          // The text's width in ch, the width of a "0" in its own font.
          measure: (() => {
            const zero = document.createElement("span");
            zero.textContent = "0";
            p.append(zero);
            const ch = zero.getBoundingClientRect().width;
            zero.remove();
            return p.getBoundingClientRect().width / ch;
          })(),
          full: p.scrollHeight <= p.clientHeight + 1,
          fades: getComputedStyle(p).maskImage !== "none",
        };
      }),
    }));
    expect(boxes.map((b) => b.label)).toEqual(["Situation and task", "What I did", "Result"]);
    for (const [i, b] of boxes.entries()) {
      // One column, the panel's width, in order, 32px apart.
      expect(b.left).toBeCloseTo(list.left, 0);
      expect(b.width).toBeCloseTo(list.width, 0);
      if (i) expect(b.top - boxes[i - 1].bottom).toBeCloseTo(32, 0);
      expect(b.gap).toBeLessThanOrEqual(16);
      // The text at a reading measure.
      expect(b.measure).toBeLessThanOrEqual(70.5);
      expect(b.full).toBe(true);
      expect(b.fades).toBe(false);
    }
  });
});

test.describe("Google bento", () => {
  test.fixme(true, "Parked: this section comes back in Prompt 4");
  const tiles = (page: Page) => page.locator("#mentorship figure");

  test("the mentor visit is the large tile, two rows tall, with the sign above the selfie beside it; captions sit on the photos", async ({ page, isMobile }) => {
    test.skip(isMobile, "the desktop bento");
    await page.goto("/");
    await scrollTo(page, "mentorship");
    await expect(tiles(page).locator("figcaption")).toHaveText([
      "Visiting my mentor at Google Sydney",
      "Google Sydney office",
      "With Bart at Google Sydney",
    ]);
    const [big, sign, selfie] = await tiles(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(big.right).toBeLessThan(sign.left);
    expect(sign.left).toBeCloseTo(selfie.left, 0);
    expect(sign.bottom).toBeLessThan(selfie.top);
    expect(big.top).toBeCloseTo(sign.top, 0);
    expect(big.bottom).toBeCloseTo(selfie.bottom, 0);
    // Each caption overlays the foot of its own photo.
    for (const [tile, caption] of await tiles(page).evaluateAll((els) =>
      els.map((el) => [el.getBoundingClientRect().toJSON(), el.querySelector("figcaption")!.getBoundingClientRect().toJSON()]),
    )) {
      expect(caption.bottom).toBeCloseTo(tile.bottom, 0);
      expect(caption.left).toBeCloseTo(tile.left, 0);
    }
  });

  test("the credential is one small pill under the description's first column", async ({ page, isMobile }) => {
    await page.goto("/");
    await scrollTo(page, "mentorship");
    const pill = page.locator("#mentorship").getByRole("link", { name: /Certificate of Completion Credential$/ });
    await expect(pill).toHaveAttribute("href", "https://www.linkedin.com/feed/update/urn:li:activity:7376092779933835264/");
    await expect(pill).toHaveAttribute("target", "_blank");
    const [link, text, thumb] = await Promise.all([
      pill.boundingBox(),
      // The text block, four paragraphs in two columns.
      page.locator("#mentorship div:has(> p)").last().boundingBox(),
      pill.locator("img").boundingBox(),
    ]);
    expect(link!.height).toBeCloseTo(36, 0);
    expect(thumb!.height).toBeCloseTo(24, 0);
    expect(link!.x).toBeCloseTo(text!.x, 0);
    expect(link!.y).toBeGreaterThan(text!.y + text!.height);
    // No full-width row any more: from lg up it fits under the first column.
    if (!isMobile) expect(link!.width).toBeLessThan(text!.width / 2);
    await expect(page.locator("#mentorship").getByText("Certificate of Completion", { exact: true })).toHaveCount(1);
  });

  test("phones stack the tiles, large tile first", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the phone layout");
    await page.goto("/");
    const boxes = await tiles(page).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(await tiles(page).nth(0).locator("figcaption").textContent()).toBe("Visiting my mentor at Google Sydney");
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i].top).toBeGreaterThan(boxes[i - 1].bottom);
      expect(boxes[i].left).toBeCloseTo(boxes[0].left, 0);
      expect(boxes[i].width).toBeCloseTo(boxes[0].width, 0);
    }
  });
});

// Parked: this section comes back in Prompt 4.
test.fixme("Built on court's stops show only their outline number, no photos", async ({ page }) => {
  await page.goto("/");
  const slides = page.locator("#court [aria-roledescription='slide']");
  await expect(slides).toHaveCount(8);
  await expect(slides.locator("img")).toHaveCount(0);
  for (let i = 0; i < 8; i++) {
    await expect(slides.nth(i).locator("span[aria-hidden]").first()).toHaveText(String(i + 1).padStart(2, "0"));
  }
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
