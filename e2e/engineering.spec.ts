import { expect, test, type Page } from "@playwright/test";
import { AI, PRINCIPLES, SECURITY } from "../src/lib/checks";
import { METAPLAY, PROBLEMS } from "../src/lib/engineering";
import { open as openRoom, openStory, press, returning, tabKey } from "./visit";

test.beforeEach(({ page }) => returning(page));

/* It is in MetaPlay's case study, after what I did. */
const open = async (page: Page) => {
  const lab = (await openStory(page, "metaplay")).locator(".lab");
  await lab.scrollIntoViewIfNeeded();
  await expect(lab.locator("canvas")).toBeVisible();
  return lab;
};
/* What is painted now, to tell a moving drawing from a still one. */
const picture = (page: Page) => page.locator(".lab canvas").first().evaluate((el: HTMLCanvasElement) => el.toDataURL());
async function moves(page: Page) {
  const before = await picture(page);
  await page.waitForTimeout(500);
  return (await picture(page)) !== before;
}

test("each problem shows its number, then its fix, the habit and a link to the test", async ({ page }) => {
  const lab = await open(page);
  for (const p of PROBLEMS) {
    await lab.getByRole("button", { name: p.name, exact: true }).click();
    await expect(lab.getByRole("button", { name: p.name, exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(lab.getByRole("status")).toHaveText(p.broken.number + p.broken.line);
    await expect(lab.getByText(p.counts, { exact: true })).toBeVisible();
    await lab.getByRole("button", { name: "Fix it" }).click();
    await expect(lab.getByRole("status")).toHaveText(p.fixed.number + p.fixed.line);
    await expect(lab.getByText(p.habit, { exact: true })).toBeVisible();
    await expect(lab.getByRole("link", { name: "See the test" })).toHaveAttribute("href", METAPLAY + p.test);
    await expect(lab.getByRole("link", { name: "Read my notes" })).toHaveAttribute("href", METAPLAY + p.notes);
    await lab.getByRole("button", { name: "Break it again" }).click();
    await expect(lab.getByRole("status")).toContainText(p.broken.number);
  }
});

test("the keyboard picks a problem and fixes it", async ({ page, isMobile }) => {
  test.skip(isMobile, "a keyboard is a desktop input");
  const lab = await open(page);
  await lab.getByRole("button", { name: "Slow" }).focus();
  await page.keyboard.press(tabKey(page));
  await page.keyboard.press("Enter");
  await expect(lab.getByRole("status")).toContainText("10 seconds");
  await lab.getByRole("button", { name: "Fix it" }).focus();
  await page.keyboard.press("Space");
  await expect(lab.getByRole("status")).toContainText("0.6 seconds");
});

test("a visitor can count the six trips, and another choice takes over at once", async ({ page }) => {
  const lab = await open(page);
  await expect(lab.getByText("Trip 3 of 6")).toBeVisible({ timeout: 8000 });
  await lab.getByRole("button", { name: "Broken" }).click();
  await expect(lab.getByText(/^Trip/)).toHaveCount(0);
  await expect(lab.getByText("Store", { exact: false }).first()).toBeAttached();
});

test("the drawing pauses, and rests while it is off screen", async ({ page }) => {
  const lab = await open(page);
  await expect.poll(() => moves(page)).toBe(true);
  await lab.getByRole("button", { name: "Pause the drawing" }).click();
  expect(await moves(page)).toBe(false);
  await lab.getByRole("button", { name: "Play the drawing" }).click();
  await expect.poll(() => moves(page)).toBe(true);
  await page.locator(".story-pane").evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(300);
  expect(await moves(page)).toBe(false);
});

test("under reduced motion it is a still picture of the end of each problem", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const lab = await open(page);
  await expect(lab.getByText("Trip 6 of 6")).toBeVisible();
  expect(await moves(page)).toBe(false);
  await lab.getByRole("button", { name: "Guessed" }).click();
  await expect(lab.locator(".lab-picture").getByText("80", { exact: true })).toBeVisible();
  await lab.getByRole("button", { name: "Fix it" }).click();
  await expect(lab.locator(".lab-picture").getByText("Stopped", { exact: true })).toBeVisible();
  expect(await moves(page)).toBe(false);
});

async function openWindow(page: Page) {
  const lab = await open(page);
  await press(lab.getByRole("button", { name: "Security, AI and data" }));
  const sheet = page.getByRole("dialog", { name: "What I check" });
  await expect(sheet).toBeVisible();
  return sheet;
}

test("the window lists every habit and risk, each with its proof", async ({ page }) => {
  const sheet = await openWindow(page);
  for (const [tab, rows] of [["Principles", PRINCIPLES], ["Security", SECURITY], ["AI", AI]] as const) {
    await sheet.getByRole("button", { name: tab, exact: true }).click();
    await expect(sheet.locator(".check-rows > li")).toHaveCount(rows.length);
    for (const [i, row] of rows.entries()) {
      const button = sheet.locator(".check-rows > li > button").nth(i);
      if ((await button.getAttribute("aria-expanded")) === "false") await button.click();
      const detail = sheet.locator(".check-detail");
      if ("status" in row) {
        await expect(button).toContainText(row.status);
        await expect(detail.getByText(row.could, { exact: true })).toBeVisible();
        await expect(detail.getByText(row.did, { exact: true })).toBeVisible();
        if ("url" in row.proof) await expect(detail.getByRole("link", { name: row.proof.label })).toHaveAttribute("href", row.proof.url);
        else await expect(detail.getByText(row.proof.note)).toBeVisible();
      } else {
        await expect(detail.locator("pre")).toHaveText(row.code);
        await expect(detail.getByRole("link", { name: "See it on GitHub" })).toHaveAttribute("href", row.url);
      }
    }
  }
});

test("the race runs twenty times, and the fix lets only one in", async ({ page }) => {
  const sheet = await openWindow(page);
  await sheet.getByRole("button", { name: /A flaw in the plan/ }).click();
  await expect(sheet.getByRole("status")).toHaveText(/^20 of 20 got in twice/, { timeout: 12_000 });
  await sheet.getByRole("button", { name: "After my fix" }).click();
  await expect(sheet.getByRole("status")).toHaveText(/^0 of 20 got in twice/, { timeout: 12_000 });
});

test("the Data tab adds up its four searches and dates them", async ({ page }) => {
  const sheet = await openWindow(page);
  await sheet.getByRole("button", { name: "Data", exact: true }).click();
  await expect(sheet.getByRole("heading", { name: "Google showed the academy 227 times. Nobody clicked." })).toBeVisible();
  await expect(sheet.getByText("Google Search Console, 25 November to 22 December 2026.")).toBeVisible();
});

test("asking Aris from the window closes it and sends the question", async ({ page }) => {
  let asked = "";
  await page.route("**/api/chat", (route) => {
    asked = route.request().postDataJSON().message;
    return route.fulfill({ contentType: "application/x-ndjson", body: '{"type":"text","text":"No."}\n' });
  });
  const sheet = await openWindow(page);
  await sheet.getByRole("button", { name: "AI", exact: true }).click();
  await sheet.getByRole("button", { name: /Making things up/ }).click();
  await sheet.getByRole("button", { name: "Ask if I won a Nobel Prize" }).click();
  await expect(sheet).toBeHidden();
  await expect.poll(() => asked).toBe("Did Agrim win a Nobel Prize?");
});

test("the window closes by button and Escape, and leaves the case study open with focus where it was", async ({ page }) => {
  const sheet = await openWindow(page);
  const story = page.locator("dialog.story-window[open]").and(page.getByRole("dialog", { name: "MetaPlay" }));
  const opener = page.getByRole("button", { name: "Security, AI and data" });
  await sheet.getByRole("button", { name: "Close" }).click();
  for (let i = 0; i < 2; i++) {
    await expect(sheet).toBeHidden();
    await expect(story).toBeVisible();
    await expect(opener).toBeFocused();
    await expect(page).toHaveURL(/\/projects\/metaplay$/);
    if (i) break;
    await opener.press("Enter");
    await expect(sheet).toBeVisible();
    await page.keyboard.press("Escape");
  }
  // The next Escape is the case study's.
  await page.keyboard.press("Escape");
  await expect(story).toBeHidden();
  await expect(page).toHaveURL(/#p-metaplay$/);
});

test("a wheel over the window scrolls it, and not the case study behind it", async ({ page, isMobile }) => {
  test.skip(isMobile, "no wheel on touch");
  await page.setViewportSize({ width: 1280, height: 640 });
  const sheet = await openWindow(page);
  const pane = page.locator(".story-pane");
  /* The case study is still gliding to the button that opened the window, so
     where it is gets read once it has stood still for ten frames. */
  const before = await pane.evaluate(async (el) => {
    let at = el.scrollTop;
    for (let still = 0; still < 10; still++) {
      await new Promise(requestAnimationFrame);
      if (el.scrollTop !== at) still = -1;
      at = el.scrollTop;
    }
    return at;
  });
  /* How far down anything in the window is. */
  const down = () => sheet.evaluate((el) => Math.max(...[el, ...el.querySelectorAll("*")].map((e) => e.scrollTop)));
  await page.mouse.move(640, 420);
  await expect(async () => {
    await page.mouse.wheel(0, 200);
    await expect.poll(down, { timeout: 1000 }).toBeGreaterThan(20);
  }).toPass();
  expect(await pane.evaluate((el) => el.scrollTop)).toBe(before);
});

test("it is in MetaPlay's case study and on its page, not on its screen, which says where", async ({ page }) => {
  // An old link, from when it was a section of its own.
  await page.goto("/#checks");
  await expect(page.locator("html")).toHaveAttribute("data-at", "p-metaplay");
  const room = await openRoom(page, "p-metaplay");
  await expect(room.locator(".lab")).toHaveCount(0);
  await room.getByRole("button", { name: "See the proof" }).click();
  await expect(room.getByText("That story is in “How I built it”.")).toBeVisible();
  await room.getByRole("link", { name: /^How I built it/ }).click();
  const name = "What broke, and how I fixed it";
  await expect(page.locator("dialog[open]").getByRole("heading", { level: 3, name })).toBeAttached();
  await page.goto("/projects/metaplay");
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  await page.getByRole("button", { name: "Fix it" }).click();
  await expect(page.locator(".lab").getByRole("status")).toContainText("0.017");
});
