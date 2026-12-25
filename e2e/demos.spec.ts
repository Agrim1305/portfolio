import { expect, test, type Page } from "@playwright/test";
import { PACE } from "../src/lib/pace";
import { returning } from "./visit";

/* What visitors can try inside the lead projects. */

test.beforeEach(({ page }) => returning(page));

async function open(page: Page, slug: string) {
  await page.goto(`/#p-${slug}`);
  await expect(page.locator("html")).toHaveAttribute("data-at", `p-${slug}`);
  return page.locator(`#p-${slug}`);
}

/* The searches are slowed down on purpose: how long one takes, and slack. */
const SEARCH = { timeout: PACE.search.look + PACE.search.search + PACE.search.route + 5000 };

/* Notes when each new state first shows, on the page's own clock: `read` is
   run in the page at every change, and the times come back in order. */
async function timeline(page: Page, section: string, read: string) {
  await page.evaluate(
    ([section, read]) => {
      const seen: [string, number][] = ((window as unknown as { seen: unknown }).seen = []);
      const host = document.querySelector(section)!;
      const look = new Function("host", `return ${read}`) as (host: Element) => string;
      const note = () => {
        const now = look(host);
        if (now !== seen.at(-1)?.[0]) seen.push([now, performance.now()]);
      };
      new MutationObserver(note).observe(host, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
      });
    },
    [section, read],
  );
  return () => page.evaluate(() => (window as unknown as { seen: [string, number][] }).seen);
}

/* A step lasts at least its time (less a frame), and not much longer. */
function lasts(ms: number, wanted: number) {
  expect(ms).toBeGreaterThan(wanted - 40);
  expect(ms).toBeLessThan(wanted + 700);
}

test.describe("Decision Guard", () => {
  test("a task typed in gets the engine's answer, and it is announced once", async ({ page }) => {
    const guard = await open(page, "decision-guard");
    const task = guard.getByLabel("Type a task for the team");
    await task.fill("Rewrite the app in Vue");
    await expect(guard.locator(".guard-verdict")).toHaveText("Goes against a decision");
    await expect(guard.locator(".guard-why")).toContainText("DEC-6, Frontend framework");
    await expect(guard.getByRole("status")).toHaveText(/^Goes against a decision\. DEC-6, Frontend framework\./);
    await task.fill("");
    await expect(guard.locator(".guard-verdict")).toHaveCount(0);
    await task.fill("Order more coffee");
    await expect(guard.locator(".guard-why")).toContainText("Nothing on file about this.");
    await expect(guard.getByRole("status")).toHaveText("No conflict. Nothing on file about this.");
  });

  test("the four sample tasks type themselves in", async ({ page, isMobile }) => {
    const guard = await open(page, "decision-guard");
    for (const [task, answer] of [
      ["Push the hotfix directly to main", "DEC-4, Git workflow"],
      ["Log clickstream analytics events to MongoDB", "Closest: DEC-3, Primary database"],
      ["Fix the typo on the pricing page", "Nothing on file about this."],
      ["Switch STT to self-hosted Whisper", "DEC-1, Real-time transcription vendor"],
    ]) {
      const button = guard.getByRole("button", { name: task });
      if (isMobile) await button.tap();
      else await button.press("Enter");
      await expect(guard.getByLabel("Type a task for the team")).toHaveValue(task);
      await expect(guard.locator(".guard-why")).toContainText(answer);
      await expect(guard.locator(".guard-why span")).toBeVisible();
    }
  });

  test("a sample shows its answer a part at a time, and typing over it is instant", async ({ page }) => {
    const guard = await open(page, "decision-guard");
    const sample = "Push the hotfix directly to main";
    const seen = await timeline(
      page,
      "#p-decision-guard",
      `(() => {
        const up = (s) => [...host.querySelectorAll(s)].some((el) => getComputedStyle(el).visibility === "visible");
        const parts = [".guard-checking", ".guard-verdict", ".guard-why b", ".guard-why span"].filter(up);
        return host.querySelector("textarea").value === "${sample}" ? "typed " + parts.join(" ") : "typing " + parts.join(" ");
      })()`,
    );
    await guard.getByRole("button", { name: sample }).click();
    await expect(guard.locator(".guard-why span")).toBeVisible();
    const steps = await seen();
    const from = steps.findIndex(([state]) => state === "typing ");
    // Nothing is given away while it types.
    expect(steps.slice(from).map(([state]) => state)).toEqual([
      "typing ",
      "typed ",
      "typed .guard-checking",
      "typed .guard-verdict",
      "typed .guard-verdict .guard-why b",
      "typed .guard-verdict .guard-why b .guard-why span",
    ]);
    const at = steps.slice(from).map(([, ms]) => ms);
    expect(at[1] - at[0]).toBeGreaterThan(sample.length * PACE.guard.letter - 80);
    lasts(at[3] - at[2], PACE.guard.checking);
    lasts(at[4] - at[3], PACE.guard.reveal);
    lasts(at[5] - at[4], PACE.guard.reveal);
    // The visitor's own words take over at once, with the whole answer.
    await guard.getByRole("button", { name: "Fix the typo on the pricing page" }).click();
    await expect(guard.locator(".guard-verdict")).toBeHidden();
    await guard.getByLabel("Type a task for the team").fill("Rewrite the app in Vue");
    expect(await guard.locator(".guard-why span").isVisible()).toBe(true);
    await page.waitForTimeout(400);
    await expect(guard.getByLabel("Type a task for the team")).toHaveValue("Rewrite the app in Vue");
  });

  test("on a laptop the first sample stays on one line", async ({ page, isMobile }) => {
    test.skip(isMobile, "a phone's line wraps");
    for (const [width, height] of [[1440, 900], [1280, 665], [1920, 1080]]) {
      await page.setViewportSize({ width, height });
      const guard = await open(page, "decision-guard");
      await expect(guard.getByLabel("Type a task for the team")).toHaveValue("Switch STT to self-hosted Whisper");
      const lines = await guard.locator(".guard-task").evaluate((el) => Math.round(el.clientHeight / parseFloat(getComputedStyle(el).fontSize)));
      expect(lines, `${width}x${height}`).toBe(1);
      await page.goto("about:blank");
    }
  });

  test("arrow keys inside the box move the cursor, not the page", async ({ page }) => {
    const guard = await open(page, "decision-guard");
    await guard.getByLabel("Type a task for the team").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(400);
    await expect(page.locator("html")).toHaveAttribute("data-at", "p-decision-guard");
  });
});

test.describe("MetaPlay", () => {
  test("the same signed message gets in once, and is refused the second time", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Attack it" }).click();
    const answer = metaplay.getByRole("status");
    await expect(answer).toContainText("You are in");
    await metaplay.getByRole("button", { name: "Try to sign in" }).click();
    await expect(answer).toContainText("Blocked");
    await expect(answer).toContainText("already used");
    await expect(metaplay.locator('.attack-checks [data-passed="false"]')).toHaveText(/New, and never used before/);
  });

  test("the checks go one at a time, and stop on the one that fails", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Attack it" }).click();
    await expect(metaplay.getByRole("status")).toContainText("Checking 2 of 5");
    const seen = await timeline(
      page,
      "#p-metaplay",
      `(() => {
        const now = [...host.querySelectorAll(".attack-checks li")].findIndex((li) => li.hasAttribute("data-now")) + 1;
        const failed = host.querySelector('.attack-checks [data-passed="false"]') ? " failed" : "";
        return host.querySelector(".attack-answer").textContent.slice(0, 15).trim() + " / " + now + failed;
      })()`,
    );
    // Another choice takes over at once, from the first check.
    await metaplay.getByRole("button", { name: "Change one number" }).click();
    await expect(metaplay.getByRole("status")).toContainText("Blocked");
    const steps = await seen();
    const from = steps.findIndex(([state]) => state === "Checking 1 of 5 / 1");
    expect(steps.slice(from).map(([state]) => state)).toEqual([
      "Checking 1 of 5 / 1",
      "Checking 2 of 5 / 2",
      "Checking 3 of 5 / 3",
      "Checking 4 of 5 / 4",
      "Checking 4 of 5 / 0 failed",
      "Blocked Somethi / 0 failed",
    ]);
    const at = steps.slice(from).map(([, ms]) => ms);
    for (const i of [1, 2, 3, 4]) lasts(at[i] - at[i - 1], PACE.attack.check);
    lasts(at[5] - at[4], PACE.attack.failed);
  });

  test("every attack is blocked, and says why", async ({ page, isMobile }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Attack it" }).click();
    const answer = metaplay.getByRole("status");
    for (const [attack, reason] of [
      ["Replay it", "already used"],
      ["Fake website", "not the real one"],
      ["Change one number", "the signature no longer fits"],
      ["Copied key", "behind the real key"],
      ["No one there", "Nobody touched the key"],
    ]) {
      const button = metaplay.getByRole("button", { name: attack });
      if (isMobile) await button.tap();
      else await button.press("Enter");
      await expect(answer).toContainText(reason);
      await expect(answer).toContainText("Blocked");
    }
  });

  test("taps before the keys are ready are kept, and the latest one runs", async ({ page, isMobile }) => {
    await page.addInitScript(() => {
      const make = crypto.subtle.generateKey.bind(crypto.subtle) as (...args: unknown[]) => Promise<unknown>;
      const ready = new Promise<void>((done) => Object.assign(window, { keysReady: done }));
      crypto.subtle.generateKey = ((...args: unknown[]) => ready.then(() => make(...args))) as never;
    });
    const metaplay = await open(page, "metaplay");
    const press = async (name: string) => {
      const button = metaplay.getByRole("button", { name });
      if (isMobile) await button.tap();
      else await button.click();
    };
    const keysReady = () => page.evaluate(() => (window as unknown as { keysReady: () => void }).keysReady());
    const answer = metaplay.getByRole("status");

    await press("Attack it");
    await press("Replay it");
    await press("Fake website");
    // Pressed straight away, and still waiting for the keys.
    await expect(metaplay.getByRole("button", { name: "Fake website" })).toHaveAttribute("aria-pressed", "true");
    await expect(answer).toContainText("Checking 1 of 5");
    await keysReady();
    await expect(answer).toContainText("not the real one");

    await page.reload();
    await press("Attack it");
    await press("Try to sign in");
    await expect(answer).toContainText("Checking 1 of 5");
    await keysReady();
    await expect(answer).toContainText("You are in");

    // Words typed before the keys are kept too, and never fit a signature.
    await page.reload();
    await press("Attack it");
    await metaplay.getByLabel("The signed message").fill("hello");
    await press("Try to sign in");
    await expect(answer).toContainText("Checking 1 of 5");
    await keysReady();
    await expect(answer).toContainText("cannot read this message");
  });

  test("a message the visitor edits is refused by the signature check", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Attack it" }).click();
    const answer = metaplay.getByRole("status");
    await expect(answer).toContainText("You are in");
    const message = metaplay.getByLabel("The signed message");
    await message.fill((await message.inputValue()).replace("true", "false"));
    await expect(answer).toHaveText("You changed the message. Now try to sign in.");
    await metaplay.getByRole("button", { name: "Try to sign in" }).click();
    await expect(answer).toContainText("the signature no longer fits");
    await message.fill("hello");
    await metaplay.getByRole("button", { name: "Try to sign in" }).click();
    await expect(answer).toContainText("cannot read this message");
  });

  test("the app shows four real screens, with their own pictures on phones", async ({ page, isMobile }) => {
    const metaplay = await open(page, "metaplay");
    for (const screen of ["Your shelf", "Discover", "Profile", "Sign in"]) {
      await metaplay.getByRole("button", { name: screen, exact: true }).click();
      const picture = metaplay.locator(".metaplay-app img");
      await expect(picture).toBeVisible();
      await expect
        .poll(() => picture.evaluate((img: HTMLImageElement) => [img.naturalWidth, /-phone\.webp$/.test(img.currentSrc)]))
        .toEqual(isMobile ? [780, true] : [1440, false]);
    }
  });

  test("every view and both things to try are in sight without scrolling", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    for (const name of ["Your shelf", "Discover", "Profile", "Sign in", "Attack it", "See the proof"])
      await expect(metaplay.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  });

  test("the sign-in picture shows its whole passkey button", async ({ page, isMobile }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "Sign in", exact: true }).click();
    // Where the button is in each picture.
    const [top, bottom] = isMobile ? [772, 880] : [613, 661];
    for (const [width, height] of isMobile ? [[390, 844], [375, 667]] : [[1440, 900], [1280, 665], [1440, 800]]) {
      await page.setViewportSize({ width, height });
      await expect
        .poll(() =>
          metaplay.locator(".metaplay-app img").evaluate(
            (img: HTMLImageElement, [top, bottom]) => {
              const box = img.getBoundingClientRect();
              const scale = Math.max(box.width / img.naturalWidth, box.height / img.naturalHeight);
              // object-position, worked out by the browser on a ruler: a share
              // of the space left over, plus a length.
              const ruler = document.createElement("i");
              const y = getComputedStyle(img).objectPosition.replace(/^\S+ /, "");
              ruler.style.cssText = `position:absolute;top:0;height:${box.height - img.naturalHeight * scale}px;margin-top:${/%$/.test(y) ? 0 : y}`;
              if (/%$/.test(y)) ruler.style.marginTop = `${((box.height - img.naturalHeight * scale) * parseFloat(y)) / 100}px`;
              img.parentElement!.append(ruler);
              const moved = parseFloat(getComputedStyle(ruler).marginTop);
              ruler.remove();
              // Clear of the bar above and the arrow below, or on a phone of
              // the words under the picture.
              const arrow = document.querySelector(".next-button")!.getBoundingClientRect().top;
              return top * scale + moved + box.top >= 60 && bottom * scale + moved + box.top <= Math.min(box.bottom, arrow);
            },
            [top, bottom],
          ),
        )
        .toBe(true);
    }
  });

  test("the proof links to one fixed commit, and says what it does not cover", async ({ page }) => {
    const metaplay = await open(page, "metaplay");
    await metaplay.getByRole("button", { name: "See the proof" }).click();
    await expect(metaplay.locator(".proof-kinds li")).toHaveCount(10);
    await expect(metaplay).toContainText("It only covers the attacks I wrote.");
    for (const name of ["Read the attack code", "See the raw results"])
      await expect(metaplay.getByRole("link", { name })).toHaveAttribute("href", /\/Metaplay\/blob\/[0-9a-f]{40}\//);
  });
});

test.describe("Pathfinder", () => {
  test("the street data comes only when the visitor is one section away", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => r.url().endsWith("/data/adelaide.json") && asked.push(r.url()));
    await open(page, "decision-guard");
    await page.waitForTimeout(800);
    expect(asked).toHaveLength(0);
    await page.keyboard.press("End");
    await expect(page.locator("html")).toHaveAttribute("data-at", "contact");
    await page.goto("/");
    asked.length = 0;
    await open(page, "metaplay");
    await expect.poll(() => asked.length).toBe(1);
  });

  test("both searches find the same walk, and the result is announced", async ({ page, isMobile }) => {
    const pathfinder = await open(page, "pathfinder");
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    const result = pathfinder.getByRole("status");
    await expect(result).toHaveText("Both searches start together, at the same speed.");
    await expect(pathfinder).toContainText("Slowed down so you can see it.");
    await expect(result).toHaveText(/^Same 860 metre walk, with 86% less searching\./, SEARCH);
    await expect(pathfinder.locator(".map-counts dd")).toHaveText(["253", "1,777"]);
    const other = pathfinder.getByRole("button", { name: "Hindmarsh Square to Victoria Square" });
    if (isMobile) await other.tap();
    else await other.press("Enter");
    await expect(result).toHaveText(/^Same 1\.1 km walk/, SEARCH);
    await pathfinder.getByRole("button", { name: "Surprise me" }).click();
    await expect(result).toHaveText(/^Both/);
    await expect(result).toHaveText(/^Same .+ less searching/, SEARCH);
    await expect(pathfinder.getByRole("link", { name: "OpenStreetMap contributors" })).toBeVisible();
  });

  test("the search is slow enough to follow, and plays again", async ({ page }) => {
    const pathfinder = await open(page, "pathfinder");
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    const result = pathfinder.getByRole("status");
    const checked = pathfinder.locator(".map-counts dd").last();
    await expect(checked).not.toHaveText("0");
    const seen = await timeline(
      page,
      "#p-pathfinder",
      `(() => {
        const checked = host.querySelectorAll(".map-counts dd")[1].textContent;
        if (host.querySelector(".map-result").textContent.startsWith("Same")) return "done";
        return checked === "0" ? "look" : checked === "1,777" ? "route" : "search";
      })()`,
    );
    // It starts over at once, even in the middle of a search.
    await pathfinder.getByRole("button", { name: "Play again" }).click();
    await expect(result).toHaveText(/^Same 860/, SEARCH);
    const steps = await seen();
    const from = steps.findIndex(([state]) => state === "look");
    expect(steps.slice(from).map(([state]) => state)).toEqual(["look", "search", "route", "done"]);
    const at = steps.slice(from).map(([, ms]) => ms);
    lasts(at[1] - at[0], PACE.search.look);
    lasts(at[2] - at[1], PACE.search.search);
    lasts(at[3] - at[2], PACE.search.route);
  });

  test("tapping the map moves the finish", async ({ page, isMobile }) => {
    const pathfinder = await open(page, "pathfinder");
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    await expect(pathfinder.getByRole("status")).toHaveText(/^Same/, SEARCH);
    const map = pathfinder.locator(".map");
    const position = { x: 60, y: 120 };
    if (isMobile) await map.tap({ position });
    else await map.click({ position });
    await expect(pathfinder.getByRole("status")).toHaveText(/^Both/);
    await expect(pathfinder.getByRole("status")).toHaveText(/^Same (?!860)/, SEARCH);
    await expect(pathfinder.locator('.demo-choices [aria-pressed="true"]')).toHaveCount(0);
  });

  test("the buttons zoom, and the arrow keys look around a zoomed map", async ({ page }) => {
    const pathfinder = await open(page, "pathfinder");
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    await expect(pathfinder.getByRole("status")).toHaveText(/^Same/, SEARCH);
    const picture = () => pathfinder.locator("canvas").first().evaluate((c: HTMLCanvasElement) => c.toDataURL());
    const map = pathfinder.getByRole("img", { name: /^Street map/ });
    const whole = await picture();
    await expect(pathfinder.getByRole("button", { name: "Zoom out" })).toBeDisabled();
    await pathfinder.getByRole("button", { name: "Zoom in" }).press("Enter");
    await expect(pathfinder.locator(".map")).toHaveAttribute("data-zoomed", "");
    await page.waitForTimeout(400);
    const near = await picture();
    expect(near).not.toBe(whole);
    await map.focus();
    await page.keyboard.press("ArrowDown");
    await expect.poll(picture).not.toBe(near);
    await expect(page.locator("html")).toHaveAttribute("data-at", "p-pathfinder");
    await pathfinder.getByRole("button", { name: "Fit" }).click();
    await expect.poll(picture).toBe(whole);
  });

  test("Ctrl and the wheel zooms the map; the plain wheel over it still moves the page", async ({ page, isMobile }) => {
    test.skip(isMobile, "a mouse");
    const pathfinder = await open(page, "pathfinder");
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    await expect(pathfinder.getByRole("status")).toHaveText(/^Same/, SEARCH);
    const map = pathfinder.locator(".map");
    await map.hover();
    await page.keyboard.down("Control");
    await page.mouse.wheel(0, -120);
    await page.keyboard.up("Control");
    await expect(map).toHaveAttribute("data-zoomed", "");
    await expect(page.locator("html")).toHaveAttribute("data-at", "p-pathfinder");
    // Dragging looks around, and is not taken for a tap.
    const picture = () => map.locator("canvas").first().evaluate((c: HTMLCanvasElement) => c.toDataURL());
    const before = await picture();
    const box = (await map.boundingBox())!;
    await page.mouse.move(box.x + 200, box.y + 150);
    await page.mouse.down();
    await page.mouse.move(box.x + 260, box.y + 190, { steps: 4 });
    await page.mouse.up();
    await expect.poll(picture).not.toBe(before);
    await expect(pathfinder.getByRole("status")).toHaveText(/^Same 860/);
    await page.waitForTimeout(700);
    await page.mouse.wheel(0, 120);
    await expect(page.locator("html")).toHaveAttribute("data-at", "p-adelaide-rising-stars");
  });

  test("two fingers zoom the map, one swipe over it moves the page", async ({ page, isMobile, browserName }) => {
    test.skip(!isMobile || browserName !== "chromium", "touch");
    const pathfinder = await open(page, "pathfinder");
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    await expect(pathfinder.getByRole("status")).toHaveText(/^Same/, SEARCH);
    const map = pathfinder.locator(".map");
    const box = (await map.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", points: [number, number][]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) });
    await touch("touchStart", [[x - 30, y], [x + 30, y]]);
    for (let i = 1; i <= 6; i++) await touch("touchMove", [[x - 30 - i * 10, y], [x + 30 + i * 10, y]]);
    await touch("touchEnd", []);
    await expect(map).toHaveAttribute("data-zoomed", "");
    await expect(page.locator("html")).toHaveAttribute("data-at", "p-pathfinder");
    // On a zoomed map one finger looks around.
    const scroller = pathfinder.locator(".page-scroll");
    const top = await scroller.evaluate((el) => el.scrollTop);
    await touch("touchStart", [[x, y + 40]]);
    for (let i = 1; i <= 6; i++) await touch("touchMove", [[x, y + 40 - i * 15]]);
    await touch("touchEnd", []);
    expect(await scroller.evaluate((el) => el.scrollTop)).toBe(top);
    await pathfinder.getByRole("button", { name: "Fit" }).click();
    await expect(map).not.toHaveAttribute("data-zoomed");
    // Unzoomed, the same swipe is the page's.
    await touch("touchStart", [[x, y + 40]]);
    for (let i = 1; i <= 8; i++) await touch("touchMove", [[x, y + 40 - i * 20]]);
    await touch("touchEnd", []);
    await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(top);
  });

  test("the recording plays only while its section is up, can be paused, and is a picture under reduced motion", async ({
    page,
  }) => {
    const pathfinder = await open(page, "pathfinder");
    const video = pathfinder.locator("video");
    const paused = () => video.evaluate((v: HTMLVideoElement) => v.paused);
    await expect.poll(paused).toBe(false);
    expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(true);
    await pathfinder.getByRole("button", { name: "Pause the recording" }).click();
    await expect.poll(paused).toBe(true);
    await pathfinder.getByRole("button", { name: "Play the recording" }).click();
    await expect.poll(paused).toBe(false);
    await page.keyboard.press("End");
    await expect.poll(paused).toBe(true);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.reload();
    await pathfinder.scrollIntoViewIfNeeded();
    await expect(pathfinder.locator(".demo-frame img")).toBeVisible();
    await expect(video).toHaveCount(0);
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    await expect(pathfinder.getByRole("status")).toHaveText(/^Same 860/);
  });

  test("if the street data fails, a picture of the app stands in", async ({ page }) => {
    await page.route("**/data/adelaide.json", (route) => route.abort());
    const pathfinder = await open(page, "pathfinder");
    await pathfinder.getByRole("button", { name: "Try the search" }).click();
    await expect(pathfinder.getByRole("status")).toContainText("The street map did not load.");
    await expect(pathfinder.locator(".demo-frame img")).toBeVisible();
  });
});

test("under reduced motion a demo shows its answer at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const guard = page.locator("#p-decision-guard");
  await guard.scrollIntoViewIfNeeded();
  await expect(guard.locator(".guard-why")).toContainText("DEC-1");
  const metaplay = page.locator("#p-metaplay");
  await metaplay.getByRole("button", { name: "Attack it" }).click();
  await expect(metaplay.locator('.attack-checks [data-passed="true"]')).toHaveCount(5);
});

test("if a demo's script fails to load, its screenshot stays and the page works", async ({ page }) => {
  // The demo's script is the one that carries its own words.
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    const response = await route.fetch();
    const body = await response.text();
    if (body.includes("Type a task for the team")) return route.abort();
    return route.fulfill({ response, body });
  });
  const guard = await open(page, "decision-guard");
  await page.waitForTimeout(800);
  await expect(guard.locator("textarea")).toHaveCount(0);
  await expect(guard.locator(".demo-still:visible")).toHaveCount(1);
  await page.keyboard.press("End");
  await expect(page.locator("html")).toHaveAttribute("data-at", "contact");
});

test("Adelaide Rising Stars shows its clicks by date, and the case study the same figures", async ({ page, isMobile }) => {
  const academy = await open(page, "adelaide-rising-stars");
  const chart = /10 Oct, 20; 26 Oct, 30; 3 Nov, 40; 21 Nov, 50; 4 Dec, 60; 22 Dec, 83\.$/;
  await expect(academy.getByRole("img", { name: chart })).toBeVisible();
  await expect(academy.locator(".project-number")).toContainText("new clients since the site went live");
  if (!isMobile) await expect(academy.locator(".client dl")).toContainText("up from 20");
  await academy.getByRole("link", { name: "How I built it: Adelaide Rising Stars" }).click();
  const story = page.getByRole("dialog");
  await expect(story.getByRole("img", { name: chart })).toBeVisible();
  await expect(story).toContainText("checked 24 December 2026");
});
