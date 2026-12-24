import { expect, type CDPSession, type Page } from "@playwright/test";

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
