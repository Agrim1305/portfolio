import { expect, test, type Page } from "@playwright/test";
import { drag, swipe, toWork } from "./visit";

/* The opening: once a visit, three seconds, never in the way. */

const boot = (page: Page) => page.locator("html[data-boot]");
const sky = (page: Page) => page.locator(".opening");
const over = (page: Page) => expect(boot(page)).toHaveCount(0, { timeout: 12_000 });

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("hello", "1")));

test("Aris wakes, the page opens around him, and he lands exactly on the real Aris", async ({ page }) => {
  await page.addInitScript(() => {
    // Every frame of the opening's Aris, and the real one's box at the end.
    const w = window as unknown as { path: number[][]; took: number };
    w.path = [];
    let from = 0;
    const look = () => {
      const state = document.documentElement?.getAttribute("data-boot");
      if (state !== null && state !== undefined) {
        from ||= performance.now();
        const r = document.querySelector(".opening-aris svg")!.getBoundingClientRect();
        w.path.push([r.left, r.top, r.width]);
        w.took = performance.now() - from;
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goto("/");
  await expect(boot(page)).toHaveCount(1);
  await over(page);
  const { path, took } = await page.evaluate(() => {
    const { path, took } = window as unknown as { path: number[][]; took: number };
    return { path, took };
  });
  expect(took).toBeGreaterThan(2500);
  expect(took).toBeLessThan(3600);
  const real = await page.evaluate(() => {
    const shown = [...document.querySelectorAll(".dock-corner .cloud-body, #hero-cloud .cloud-body")].find(
      (el) => getComputedStyle(el).visibility === "visible" && getComputedStyle(el.closest(".dock-corner") ?? el).opacity === "1",
    )!;
    const r = shown.getBoundingClientRect();
    return [r.left, r.top, r.width];
  });
  path.at(-1)!.forEach((v, i) => expect(Math.abs(v - real[i])).toBeLessThan(0.75));
  // Nothing of it is left behind.
  await expect(sky(page)).toBeHidden();
  await expect(page.locator(".opening-name span")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", "rgb(244, 244, 246)");
  const left = await page.locator(".nav, [data-enter]").evaluateAll((els) => els.map((el) => el.getAttribute("style") ?? ""));
  expect(left.filter(Boolean)).toEqual([]);
});

for (const [when, ms] of [
  ["", 0],
  [", even if its font arrives while they move", 2100],
] as const) {
  test(`the letters sit exactly on the real name${when}`, async ({ page }) => {
    await page.route(/\.woff2/, async (route) => {
      await new Promise((r) => setTimeout(r, ms));
      await route.continue();
    });
    // How far the furthest letter is from its place, on every frame.
    await page.addInitScript(() => {
      const w = window as unknown as { off: number[] };
      w.off = [];
      const look = () => {
        const spans = [...document.querySelectorAll<HTMLElement>(".opening-name span")];
        if (spans.length === 11) {
          const text = document.querySelector("#top h1")!.firstChild!;
          const range = document.createRange();
          const each = spans.map((span, n) => {
            const i = n < 5 ? n : n + 1;
            range.setStart(text, i);
            range.setEnd(text, i + 1);
            const real = range.getBoundingClientRect();
            return Math.hypot(parseFloat(span.style.left) - real.left, parseFloat(span.style.top) - real.top);
          });
          w.off.push(Math.max(...each));
        }
        requestAnimationFrame(look);
      };
      look();
    });
    await page.goto("/", { waitUntil: "commit" });
    await expect(boot(page)).toHaveCount(1);
    await over(page);
    const off = await page.evaluate(() => (window as unknown as { off: number[] }).off);
    expect(off.length).toBeGreaterThan(5);
    expect(off.at(-1)).toBeLessThan(0.1);
  });
}

test("plays once a visit", async ({ page }) => {
  await page.goto("/");
  await expect(boot(page)).toHaveCount(1);
  await over(page);
  await page.reload();
  await expect(boot(page)).toHaveCount(0);
  await expect(sky(page)).toBeHidden();
});

test("the first screen is in the server's HTML, name first, under the opening", async ({ request }) => {
  const html = await (await request.get("/")).text();
  expect(html).toContain("<h1>Agrim Sharma</h1>");
  expect(html).toContain("I build software that people use, from the backend to the AI on top.");
  expect(html).toContain("available now.");
  expect(html).not.toMatch(/data-boot="[^"]*"[^>]*>\s*<head/);
});

for (const [name, act] of [
  ["a click", async (page: Page) => page.locator("body").click({ position: { x: 300, y: 300 } })],
  ["a key", async (page: Page) => page.keyboard.press("ArrowDown")],
  ["a scroll", async (page: Page) => page.mouse.wheel(0, 120)],
] as const) {
  test(`${name} skips it, and does nothing else`, async ({ page, isMobile }) => {
    test.skip(isMobile, "touch has its own test");
    await page.goto("/");
    await expect(boot(page)).toHaveCount(1);
    await page.mouse.move(300, 300);
    await act(page);
    await expect(boot(page)).toHaveCount(0, { timeout: 300 });
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // The next one works as usual, once the page is live.
    await expect(page.locator("html[data-at]")).toHaveCount(1);
    await toWork(page);
  });
}

const tail = Array.from({ length: 65 }, (_, i) => Math.ceil(120 * 0.93 ** i));
for (const [name, deltas] of [
  ["the tail of the scroll", tail],
  // A busy page gets several events as one big one.
  ["a merged tail of the scroll", [tail[0], tail[1], 500, ...tail.slice(7)]],
] as const) {
  test(`${name} that skipped it doesn't move the page either`, async ({ page, isMobile }) => {
    test.skip(isMobile, "no wheel on touch");
    await page.goto("/");
    await expect(boot(page)).toHaveCount(1);
    await swipe(page, [...deltas]);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("a tap skips it without pressing what is underneath", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch");
  await page.goto("/");
  await expect(boot(page)).toHaveCount(1);
  const button = page.locator(".quick-open");
  const box = (await button.boundingBox())!;
  const tap = () => page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await tap();
  await expect(boot(page)).toHaveCount(0, { timeout: 300 });
  await page.waitForTimeout(900);
  const quick = page.getByRole("dialog", { name: "Me in 30 seconds" });
  await expect(quick).toBeHidden();
  await tap();
  await expect(quick).toBeVisible();
});

test("a swipe skips it, and none of it moves the page", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch");
  await page.goto("/");
  await expect(boot(page)).toHaveCount(1);
  await drag(page, [200, 600], [200, 200]);
  await expect(boot(page)).toHaveCount(0, { timeout: 300 });
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("clicking agrim on the first screen plays it again", async ({ page }) => {
  await page.goto("/");
  await expect(boot(page)).toHaveCount(1);
  await over(page);
  await page.locator(".nav-mark").click();
  await expect(boot(page)).toHaveCount(1);
  // Long enough that the click that started it hasn't skipped it.
  await page.waitForTimeout(500);
  await expect(boot(page)).toHaveCount(1);
  await over(page);
});

test("none under reduced motion or on a link into the page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(boot(page)).toHaveCount(0);
  await expect(page.locator("html[data-at]")).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(page.locator("html[data-step]")).toHaveCount(1);
  await page.evaluate(() => sessionStorage.clear());
  await page.goto("/#about");
  await expect(page.locator("html")).toHaveAttribute("data-at", "about");
  // Safari notes where a page is a moment after it moves, and puts it back
  // there: a reload in the very same instant would start from the top.
  await page.waitForTimeout(500);
  await page.reload();
  await expect(boot(page)).toHaveCount(0);
  await expect(page.locator("#about h2")).toBeInViewport();
});

/* The page's own scripts, held back until `release` is called. */
async function holdScripts(page: Page) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  return () => release();
}

test("needs none of the page's scripts: he wakes and it opens in full, and it never plays again when they arrive", async ({ page }) => {
  const release = await holdScripts(page);
  await page.addInitScript(() => {
    // How far open his eyes are, and how big he is, on every frame of it.
    const w = window as unknown as { eyes: number[]; width: number[] };
    w.eyes = [];
    w.width = [];
    const look = () => {
      if (document.documentElement?.hasAttribute("data-boot")) {
        w.eyes.push(document.querySelector(".opening-aris rect")!.getBoundingClientRect().height);
        w.width.push(document.querySelector(".opening-aris svg")!.getBoundingClientRect().width);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(boot(page)).toHaveCount(1);
  await over(page);
  const { eyes, width } = await page.evaluate(() => {
    const { eyes, width } = window as unknown as { eyes: number[]; width: number[] };
    return { eyes, width };
  });
  expect(Math.max(...eyes)).toBeGreaterThan(eyes[0] * 5);
  const place = (await page.locator("#hero-cloud").boundingBox())!;
  expect(Math.abs(width.at(-1)! - place.width)).toBeLessThan(0.75);
  await expect(sky(page)).toBeHidden();
  release();
  await expect(page.locator("html[data-at]")).toHaveCount(1);
  await page.waitForTimeout(800);
  await expect(boot(page)).toHaveCount(0);
});

test("the page is never shown first and then covered", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { covered: number };
    new MutationObserver(() => (w.covered ??= performance.now())).observe(document, {
      attributeFilter: ["data-boot"],
      subtree: true,
    });
  });
  // The stylesheet comes late, long after the words are here.
  await page.route(/\.css/, async (route) => {
    await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  await page.goto("/");
  await expect(boot(page)).toHaveCount(1);
  await expect
    .poll(() => page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0))
    .toBeGreaterThan(0);
  const [covered, painted] = await page.evaluate(() => [
    (window as unknown as { covered: number }).covered,
    performance.getEntriesByName("first-contentful-paint")[0].startTime,
  ]);
  expect(covered).toBeGreaterThan(500);
  expect(covered).toBeLessThanOrEqual(painted);
});

test("a swipe before the page's scripts arrive skips it, and doesn't move the page", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch");
  const release = await holdScripts(page);
  await page.goto("/", { waitUntil: "commit" });
  await expect(boot(page)).toHaveCount(1);
  await drag(page, [200, 600], [200, 200]);
  await expect(boot(page)).toHaveCount(0, { timeout: 300 });
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  release();
});

test("a resize ends it at once", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones don't resize");
  await page.goto("/");
  await expect(boot(page)).toHaveCount(1);
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(boot(page)).toHaveCount(0, { timeout: 500 });
});
