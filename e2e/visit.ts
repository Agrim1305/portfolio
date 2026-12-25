import { expect, type CDPSession, type Locator, type Page } from "@playwright/test";

/* A visitor who has already seen the opening and Aris's hello, which would
   otherwise sit over what a test clicks. Each has its own tests
   (opening.spec.ts, aris.spec.ts). */
export const returning = (page: Page) =>
  page.addInitScript(() => {
    sessionStorage.setItem("opened", "1");
    sessionStorage.setItem("hello", "1");
  });

/* The home page, once its scripts are listening. */
export async function home(page: Page) {
  await page.goto("/");
  await expect(page.locator("html[data-at]")).toHaveCount(1);
}

/* Waits until nothing inside is still sliding into place. On a slow machine a
   click can otherwise start on one thing and end on another, or make
   Playwright scroll the page to reach its target. */
export const settled = (target: Locator) =>
  target.evaluate(async (el) => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await Promise.allSettled(el.getAnimations({ subtree: true }).map((a) => a.finished));
  });

/* A finger, as the browser hears it. */
export async function drag(cdp: CDPSession, from: [number, number], to: [number, number], ms = 160) {
  const steps = Math.max(2, Math.round(ms / 16));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= steps; i++) {
    const x = from[0] + ((to[0] - from[0]) * i) / steps;
    const y = from[1] + ((to[1] - from[1]) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
    await new Promise((r) => setTimeout(r, 16));
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

/* A trackpad, as the browser hears it: one event a frame. Timed here, not
   by the page, so a slow page gets them late, as it would for real. Each is
   stamped with the moment it was due: if this process stalls, the page must
   not see a pause no finger made. */
export async function swipe(page: Page, deltas: number[]) {
  const cdp = await page.context().newCDPSession(page);
  const { width, height } = page.viewportSize()!;
  const sent: Promise<unknown>[] = [];
  const start = Date.now();
  for (const [i, deltaY] of deltas.entries()) {
    const due = start + i * 16;
    if (due > Date.now()) await new Promise((r) => setTimeout(r, due - Date.now()));
    sent.push(
      cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: width / 2, y: height / 2, deltaX: 0, deltaY, timestamp: due / 1000 }),
    );
  }
  await Promise.all(sent);
}
