import { expect, test, type Page } from "@playwright/test";
import { drag, swipe } from "./visit";

/* The opening: once a visit, three seconds, never in the way. */

const boot = (page: Page) => page.locator("html[data-boot]");
const playing = (page: Page) => page.locator("html[data-boot='playing']");
const sky = (page: Page) => page.locator(".opening");
const over = (page: Page) => expect(boot(page)).toHaveCount(0, { timeout: 6000 });

test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("hello", "1")));

test("Aris wakes, the page opens around him, and he lands exactly on the real Aris", async ({ page }) => {
  await page.addInitScript(() => {
    // Every frame of the opening's Aris, and the real one's box at the end.
    const w = window as unknown as { path: number[][]; took: number };
    w.path = [];
    let from = 0;
    const look = () => {
      const state = document.documentElement?.getAttribute("data-boot");
      if (state === "playing") {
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
  await expect(playing(page)).toHaveCount(1);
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
  await expect(page.locator(".opening-name")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("color", "rgb(242, 244, 248)");
  const left = await page.locator(".nav, [data-enter]").evaluateAll((els) => els.map((el) => el.getAttribute("style") ?? ""));
  expect(left.filter(Boolean)).toEqual([]);
});

test("the letters sit exactly on the real name", async ({ page }) => {
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  const off = await page.evaluate(() => {
    const text = document.querySelector("#top h1")!.firstChild!;
    const range = document.createRange();
    return [...document.querySelectorAll<HTMLElement>(".opening-name span")].map((span, n) => {
      const i = n < 5 ? n : n + 1;
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      const home = span.offsetParent!.getBoundingClientRect();
      const real = range.getBoundingClientRect();
      return Math.hypot(home.left + parseFloat(span.style.left) - real.left, home.top + parseFloat(span.style.top) - real.top);
    });
  });
  expect(off).toHaveLength(11);
  expect(Math.max(...off)).toBeLessThan(0.1);
});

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
  expect(html).toContain("I build software people actually use.");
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
    await expect(playing(page)).toHaveCount(1);
    await page.mouse.move(300, 300);
    await act(page);
    await expect(boot(page)).toHaveCount(0, { timeout: 300 });
    await page.waitForTimeout(900);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    // The next one works as usual.
    await page.keyboard.press("ArrowDown");
    await expect(page.locator("html")).toHaveAttribute("data-at", "experience");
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
    await expect(playing(page)).toHaveCount(1);
    await swipe(page, [...deltas]);
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}

test("a tap skips it without pressing what is underneath", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch");
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  const card = (await page.locator(".hero-recent").boundingBox())!;
  await page.touchscreen.tap(card.x + 60, card.y + 20);
  await expect(boot(page)).toHaveCount(0, { timeout: 300 });
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.touchscreen.tap(card.x + 60, card.y + 20);
  await expect(page.locator("html")).toHaveAttribute("data-at", "experience");
});

test("a swipe skips it, and none of it moves the page", async ({ page, isMobile }) => {
  test.skip(!isMobile, "touch");
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  await drag(await page.context().newCDPSession(page), [200, 700], [200, 250]);
  await expect(boot(page)).toHaveCount(0, { timeout: 300 });
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("clicking agrim on the first screen plays it again", async ({ page }) => {
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  await over(page);
  await page.locator(".nav-mark").click();
  await expect(playing(page)).toHaveCount(1);
  // Long enough that the click that started it hasn't skipped it.
  await page.waitForTimeout(500);
  await expect(playing(page)).toHaveCount(1);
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
  await page.reload();
  await expect(boot(page)).toHaveCount(0);
  await expect(page.locator("#about h2")).toBeInViewport();
});

test("if its script never arrives, the page is uncovered within a second and a half, and it never starts late", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(boot(page)).toHaveCount(1);
  const from = Date.now();
  await expect(boot(page)).toHaveCount(0, { timeout: 2500 });
  expect(Date.now() - from).toBeLessThan(2000);
  await expect(sky(page)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  release();
  await expect(page.locator("html[data-at]")).toHaveCount(1);
  await page.waitForTimeout(800);
  await expect(boot(page)).toHaveCount(0);
});

test("a resize ends it at once", async ({ page, isMobile }) => {
  test.skip(isMobile, "phones don't resize");
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(boot(page)).toHaveCount(0, { timeout: 500 });
});
