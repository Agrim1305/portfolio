import { expect, type Locator } from "@playwright/test";

/* Waits until React has taken over this element, so a click or key press
   reaches its handlers. The page looks finished before that. React marks each
   element it hydrates with a `__reactProps$...` key. */
export async function reactReady(target: Locator) {
  await expect
    .poll(() => target.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactProps$"))))
    .toBe(true);
}
