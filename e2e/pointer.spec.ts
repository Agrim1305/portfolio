import { constants, inflateSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import { home, open, returning } from "./visit";

/* The site's own mouse pointer (frame/pointer.tsx): with a mouse only, and on
   top of whatever is open. */

test.beforeEach(({ page }) => returning(page));

const pointer = (page: Page) => page.locator(".pointer");
/* Whether the pointer is drawn on top where the mouse is, by the pixel there.
   A modal window makes everything outside it inert, so asking the page what is
   under the mouse would skip the pointer even when it is in front. */
const onTop = async (page: Page, x: number, y: number) => {
  await pointer(page).evaluate(
    (el, [x, y]) => {
      const probe = document.createElement("u");
      probe.style.cssText = `position:fixed;left:${x - 3}px;top:${y - 3}px;width:6px;height:6px;z-index:9;background:rgb(1,254,3)`;
      el.append(probe);
      el.style.mixBlendMode = "normal";
    },
    [x, y] as const,
  );
  const png = await page.screenshot({ clip: { x, y, width: 1, height: 1 }, scale: "css" });
  await pointer(page).evaluate((el) => {
    el.lastElementChild!.remove();
    el.style.removeProperty("mix-blend-mode");
  });
  // The pixel is all in the first of the file's data chunks; the rest only end it.
  const data = png.indexOf("IDAT");
  const chunk = png.subarray(data + 4, data + 4 + png.readUInt32BE(data - 4));
  const [, r, g, b] = inflateSync(chunk, { finishFlush: constants.Z_SYNC_FLUSH });
  return r < 60 && g > 200 && b < 60;
};
const over = async (page: Page, target: string) => {
  const { x, y, width, height } = (await page.locator(target).first().boundingBox())!;
  const at: [number, number] = [x + width / 2, y + Math.min(height / 2, 120)];
  await page.mouse.move(...at);
  await page.mouse.move(at[0] + 2, at[1]);
  await expect.poll(() => onTop(page, at[0] + 2, at[1]), target).toBe(true);
};

test("shows with a mouse, in place of the system's, and says Open over a project", async ({ page, isMobile }) => {
  test.skip(isMobile, "a mouse");
  await home(page);
  // Until the mouse moves, the system's own is left alone.
  await expect(pointer(page)).toBeHidden();
  await expect(page.locator("html")).not.toHaveClass(/pointing/);
  await page.mouse.move(300, 300);
  await expect(page.locator("html")).toHaveClass(/pointing/);
  await expect(page.locator("body")).toHaveCSS("cursor", "none");
  expect(await pointer(page).evaluate((el) => el.matches(":popover-open"))).toBe(true);
  await page.locator(".ask-card input").hover();
  await expect(pointer(page)).toHaveAttribute("data-on", "type");
  await open(page, "work");
  await page.locator("#work[data-drawn]").waitFor();
  await page.locator('#work [data-card="experience"] a').hover();
  await expect(pointer(page)).toHaveAttribute("data-on", "say");
  await expect(pointer(page).locator("span")).toHaveText("Open");
});

test("stays above the chat, a project, a story and the 30-second version, even if the mouse was still as they opened", async ({ page, isMobile }) => {
  test.skip(isMobile, "a mouse");
  test.setTimeout(90_000);
  await home(page);
  await page.mouse.move(300, 300);
  await page.keyboard.press("ControlOrMeta+k");
  await expect(page.locator("#ask-agrim")).toBeVisible();
  await over(page, "#ask-agrim .chat-scroll");
  await page.keyboard.press("Escape");

  const still = page.viewportSize()!.width / 2;
  await page.mouse.move(still, 300);
  await page.locator(".quick-open").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Me in 30 seconds" })).toBeVisible();
  await expect.poll(() => onTop(page, still, 300), "the 30-second version, the mouse still").toBe(true);
  await over(page, "dialog[open] .reel-stage");
  await page.keyboard.press("Escape");

  await open(page, "p-metaplay");
  await over(page, ".room h2");
  await page.locator("#p-metaplay").getByRole("link", { name: /^How I built it/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("dialog.story-window[open]")).toBeVisible();
  await over(page, "dialog.story-window[open] .story-cover");
});

test("is not there on a touch screen, nor under reduced motion", async ({ page, isMobile }) => {
  if (!isMobile) await page.emulateMedia({ reducedMotion: "reduce" });
  await home(page);
  if (isMobile) await page.touchscreen.tap(40, 300);
  else await page.mouse.move(300, 300);
  await page.waitForTimeout(300);
  await expect(pointer(page)).toBeHidden();
  await expect(page.locator("html")).not.toHaveClass(/pointing/);
  expect(await page.evaluate(() => getComputedStyle(document.body).cursor)).not.toBe("none");
});
