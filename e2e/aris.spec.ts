import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { drag, expectRest, home, open, openStory, tabKey } from "./visit";

const cloud = (page: Page) => page.getByRole("button", { name: "Ask Aris, Agrim's AI assistant" });
const pill = (page: Page) => page.locator("#dock-pill");
const hello = (page: Page) => page.locator("#dock-hello");
const chat = (page: Page) => page.getByRole("dialog", { name: "Aris" });
const HELLO = "Hi, I'm Aris. Ask me anything about Agrim's work.";

const scrollTo = (page: Page, y: number) =>
  page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
// Down to a section where the page rests, so the cloud has docked on every
// layout and nothing goes on moving.
const dock = async (page: Page) => {
  await page.evaluate(() => void (window.location.hash = window.location.hash === "#certs" ? "#mentorship" : "#certs"));
  await expect(page.locator("button.dock")).toBeVisible();
  await expect(cloud(page)).toHaveCount(1);
};
// Where typing starts, or on a phone, whose keyboard would cover the page, the
// window itself.
const typing = (page: Page, isMobile: boolean) =>
  isMobile ? chat(page) : chat(page).getByRole("textbox", { name: "Ask a question" });

// The opening has its own tests (opening.spec.ts).
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("opened", "1")));

test("Aris has one name, in the hero, in the corner and on the chat", async ({ page }) => {
  await home(page);
  await expect(cloud(page)).toHaveCount(1);
  await dock(page);
  await expect(cloud(page)).toBeVisible();
  await cloud(page).click();
  await expect(chat(page)).toBeVisible();
  await expect(chat(page)).toContainText("Agrim's AI assistant");
  await expect(chat(page).getByRole("log")).toContainText("Hi, I'm Aris. Ask me anything about Agrim's work.");
});

test.describe("the pill", () => {
  test("from md up, Ask Aris and the orange sparkle sit left of the docked cloud, in the same button", async ({ page, isMobile }) => {
    test.skip(isMobile, "phones show the cloud only");
    await home(page);
    // Up in the hero there is only the cloud.
    await expect(pill(page)).toBeHidden();

    await dock(page);
    await expect(pill(page)).toBeVisible();
    await expect(pill(page)).toHaveText("Ask Aris");
    await expect(pill(page)).toHaveCSS("opacity", "1");
    await expect(pill(page).locator("svg")).toHaveCSS("color", "rgb(255, 125, 57)");
    const [tag, body] = [(await pill(page).boundingBox())!, (await cloud(page).boundingBox())!];
    expect(tag.x + tag.width).toBeGreaterThan(body.x);
    expect(tag.x + tag.width).toBeLessThanOrEqual(body.x + 13);
    expect(tag.y).toBeGreaterThan(body.y);
    expect(tag.y + tag.height).toBeLessThan(body.y + body.height);

    // Part of the cloud's button: clicking it opens the chat.
    await pill(page).click();
    await expect(chat(page)).toBeVisible();
  });

  test("fades in over the last stretch of the cloud's flight", async ({ page, isMobile }) => {
    test.skip(isMobile, "the cloud travels on wide screens");
    // Too short a screen to step, so the page can rest partway.
    await page.setViewportSize({ width: 1440, height: 560 });
    await home(page);
    await expect(page.locator("#hero-cloud .cloud")).toHaveCSS("visibility", "hidden");
    // Docked at 220px; the pill fades in from 85% of that.
    await scrollTo(page, 220 * 0.925);
    await expect.poll(async () => Number(await pill(page).evaluate((el) => getComputedStyle(el).opacity))).toBeGreaterThan(0.2);
    expect(Number(await pill(page).evaluate((el) => getComputedStyle(el).opacity))).toBeLessThan(0.8);
  });

  test("under reduced motion it shows with the cloud once docked", async ({ page, isMobile }) => {
    test.skip(isMobile, "phones show the cloud only");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await home(page);
    await dock(page);
    await expect(pill(page)).toBeVisible();
  });

  test("phones show the cloud only, with a dot until the chat has been opened this visit", async ({ page, isMobile }) => {
    test.skip(!isMobile, "the phone layout");
    const dot = page.locator("button.dock span.bg-accent").filter({ visible: true });
    await home(page);
    await dock(page);
    await expect(cloud(page)).toBeVisible();
    await expect(pill(page)).toBeHidden();
    await expect(dot).toBeVisible();
    const box = (await dot.boundingBox())!;
    expect(box.width).toBeCloseTo(8, 0);

    await cloud(page).click();
    await expect(chat(page)).toBeVisible();
    await chat(page).getByRole("button", { name: "Minimise the chat" }).click();
    await expect(dot).toHaveCount(0);
    await page.reload();
    await dock(page);
    await expect(cloud(page)).toBeVisible();
    await expect(dot).toHaveCount(0);
  });
});

test.describe("hello", () => {
  test("the first time the cloud docks it says hello, and only once a visit", async ({ page }) => {
    await home(page);
    await expect(hello(page)).toHaveCount(0);
    await dock(page);
    await expect(hello(page)).toHaveText(HELLO);

    await hello(page).getByRole("button", { name: "Dismiss" }).click();
    await expect(hello(page)).toHaveCount(0);
    await expect(cloud(page)).toBeFocused();

    // Back up to the hero and down again, then a fresh load: no second hello.
    await scrollTo(page, 0);
    await page.waitForTimeout(400);
    await dock(page);
    await page.waitForTimeout(600);
    await expect(hello(page)).toHaveCount(0);
    await page.reload();
    await dock(page);
    await expect(cloud(page)).toBeVisible();
    await page.waitForTimeout(600);
    await expect(hello(page)).toHaveCount(0);
  });

  test("on a phone it waits until after Work, where it would lie over the words", async ({ page, isMobile }) => {
    test.skip(!isMobile, "on a wide screen it covers nothing");
    // Which section is on screen each time he says it.
    await page.addInitScript(() => {
      const said: string[] = [];
      Object.assign(window, { said });
      new MutationObserver((changes) => {
        for (const { addedNodes } of changes)
          for (const node of addedNodes)
            if (node instanceof Element && (node.id === "dock-hello" || node.querySelector("#dock-hello"))) said.push(document.documentElement.dataset.at!);
      }).observe(document, { childList: true, subtree: true });
    });
    const said = () => page.evaluate(() => (window as unknown as { said: string[] }).said);
    const { width, height } = page.viewportSize()!;
    const swipeTo = async (id: string) => {
      for (let i = 0; i < 12 && !(await page.locator(`html[data-at="${id}"]`).count()); i++) {
        await drag(page, [width / 2, height * 0.75], [width / 2, height * 0.25]);
        await page.waitForTimeout(900);
      }
    };
    await home(page);
    await swipeTo("work");
    await expect(page.locator("html")).toHaveAttribute("data-at", "work");
    await expect(cloud(page)).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await said(), "from the first screen to Work").toEqual([]);
    await swipeTo("skills");
    await expectRest(page, "skills");
    await expect(hello(page)).toHaveText(HELLO);
    expect(await said()).toEqual(["skills"]);

    // Nor on a link straight to Work.
    await page.evaluate(() => sessionStorage.removeItem("hello"));
    await page.goto("about:blank");
    await open(page, "work");
    await expect(cloud(page)).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await said(), "on a link to Work").toEqual([]);
  });

  test("puts itself away after 8 seconds, but not while the pointer is on it", async ({ page, isMobile }) => {
    // Every frame of those 20 seconds is drawn, and WebKit takes its time.
    test.slow();
    await page.clock.install();
    await home(page);
    await dock(page);
    await expect(hello(page)).toBeVisible();
    await page.clock.runFor(7000);
    await expect(hello(page)).toBeVisible();
    if (!isMobile) {
      await hello(page).hover();
      await page.clock.runFor(5000);
      await expect(hello(page)).toBeVisible();
      await page.mouse.move(10, 10);
    }
    await page.clock.runFor(8100);
    await expect(hello(page)).toHaveCount(0);
  });

  test("clicking it opens the chat, and closing the chat returns to the cloud", async ({ page }) => {
    await home(page);
    await dock(page);
    await hello(page).getByRole("button", { name: HELLO }).click();
    await expect(chat(page)).toBeVisible();
    await expect(hello(page)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(chat(page)).toBeHidden();
    await expect(cloud(page)).toBeFocused();
  });

  test("keyboard: Tab goes from the cloud to the hello, Enter opens the chat, Escape puts it away", async ({ page, isMobile }) => {
    await home(page);
    await dock(page);
    await expect(hello(page)).toBeVisible();
    await cloud(page).focus();
    await page.keyboard.press(tabKey(page));
    await expect(hello(page).getByRole("button", { name: HELLO })).toBeFocused();
    await page.keyboard.press(tabKey(page));
    await expect(hello(page).getByRole("button", { name: "Dismiss" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(hello(page)).toHaveCount(0);
    await expect(cloud(page)).toBeFocused();

    await page.evaluate(() => sessionStorage.removeItem("hello"));
    await page.reload();
    await dock(page);
    await expect(hello(page)).toBeVisible();
    await cloud(page).focus();
    await page.keyboard.press(tabKey(page));
    await page.keyboard.press("Enter");
    await expect(chat(page)).toBeVisible();
    await expect(typing(page, isMobile)).toBeFocused();
  });

  test("no hello once the chat has been opened", async ({ page, isMobile }) => {
    await home(page);
    await page.keyboard.press("ControlOrMeta+k");
    // Escape is the chat's once focus is in it.
    await expect(typing(page, isMobile)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(chat(page)).toBeHidden();
    await dock(page);
    await expect(cloud(page)).toBeVisible();
    await page.waitForTimeout(600);
    await expect(hello(page)).toHaveCount(0);
  });

  test.describe("section questions", () => {
    test.use({ viewport: { width: 1280, height: 720 } });

    test("wait while the hello shows, and come once it has gone", async ({ page, isMobile }) => {
      test.skip(isMobile, "the wide-screen layout");
      await home(page);
      await page.evaluate(() => void (window.location.hash = "#contact"));
      await expect(hello(page)).toBeVisible();
      await page.waitForTimeout(3600);
      await expect(page.locator("#dock-question")).toHaveCount(0);
      await hello(page).getByRole("button", { name: "Dismiss" }).click();
      await expect(page.locator("#dock-question")).toBeAttached();
    });
  });

  test("passes axe with the hello and the pill showing", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await home(page);
    await dock(page);
    await expect(hello(page)).toBeVisible();
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .include("button.dock")
      .include("#dock-hello")
      .analyze();
    expect(violations).toEqual([]);
  });
});

test.describe("idle glance", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem("hello", "1"));
  });
  const eyeX = (page: Page) => page.locator("button.dock .cloud-eyes").evaluate((el) => el.style.getPropertyValue("--eye-x"));
  const eyeY = (page: Page) => page.locator("button.dock .cloud-eyes").evaluate((el) => el.style.getPropertyValue("--eye-y"));

  test("the eyes glance toward the middle of the page at a new section, then every 20 to 30 seconds, for about a second", async ({ page }) => {
    await page.clock.install();
    await home(page);
    // Watched from inside the page: the first glance lasts a second.
    await page.evaluate(
      () =>
        new Promise<void>((seen) => {
          const eyes = document.querySelector<HTMLElement>("button.dock .cloud-eyes")!;
          new MutationObserver((_, watch) => {
            if (!eyes.style.getPropertyValue("--eye-x")) return;
            watch.disconnect();
            seen();
          }).observe(eyes, { attributes: true });
          window.location.hash = "#certs";
        }),
    );
    await page.clock.runFor(1100);
    expect(await eyeX(page)).toBe("");
    const time = () => page.evaluate(() => Date.now());
    const from = await time();
    while (!(await eyeX(page)) && (await time()) - from < 31_000) await page.clock.fastForward(250);
    expect((await time()) - from).toBeGreaterThanOrEqual(18_500);
    // From the bottom-right corner, the middle of the page is up and left.
    expect(parseFloat(await eyeX(page))).toBeLessThan(0);
    expect(parseFloat(await eyeY(page))).toBeLessThan(0);
    await page.clock.runFor(1100);
    expect(await eyeX(page)).toBe("");
  });

  test("never under reduced motion", async ({ page }) => {
    test.slow();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install();
    await home(page);
    await dock(page);
    await expect(cloud(page)).toBeVisible();
    for (let t = 0; t < 32_000; t += 1000) {
      await page.clock.runFor(1000);
      expect(await eyeX(page)).toBe("");
    }
  });
});

test.describe("clicking Aris", () => {
  // As the page goes live, the hero's copy of him gives way to the one that
  // travels; a click aimed at the copy would wait for it for good.
  const pressInHero = (page: Page) => expect(() => cloud(page).click({ timeout: 2000 })).toPass();

  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`opens the chat above him in the hero, and closes it again (motion: ${reducedMotion})`, async ({ page, isMobile }) => {
      const under = isMobile || reducedMotion === "reduce" || page.viewportSize()!.height < 660;
      await page.emulateMedia({ reducedMotion });
      await home(page);
      await expect(cloud(page)).toHaveCount(1);
      await pressInHero(page);
      await expect(chat(page)).toBeVisible();
      // It stands where the chat box was, on screen, and he can be pressed again.
      await expect
        .poll(async () => {
          const box = (await chat(page).boundingBox())!;
          const pressed = await cloud(page).evaluate((el) => {
            const r = el.getBoundingClientRect();
            return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
          });
          // Standing still he is part of the page, and the chat lies over him;
          // on a phone the chat covers him, and has his name instead.
          return (pressed || under) && box.y >= 0 && box.y + box.height <= page.viewportSize()!.height;
        })
        .toBe(true);
      await (under ? chat(page).getByRole("button", { name: "Minimise the chat" }) : cloud(page)).click();
      await expect(chat(page)).toBeHidden();
    });
  }

  test("does the same in the corner, and the chat comes down there with him", async ({ page }) => {
    await home(page);
    await expect(cloud(page)).toHaveCount(1);
    await pressInHero(page);
    await expect(chat(page)).toBeVisible();
    await dock(page);
    await expect
      .poll(async () => {
        const [window, aris] = [(await chat(page).boundingBox())!, (await cloud(page).boundingBox())!];
        return Math.abs(aris.y - window.y - window.height - 13);
      })
      .toBeLessThan(3);
    await cloud(page).click();
    await expect(chat(page)).toBeHidden();
    await expect(cloud(page)).toHaveAttribute("aria-expanded", "false");
    await cloud(page).click();
    await expect(chat(page)).toBeVisible();
    await chat(page).getByRole("button", { name: "Minimise the chat" }).click();
    await expect(chat(page)).toBeHidden();
  });

  test("the chat gets bigger and smaller again", async ({ page }) => {
    test.skip(page.viewportSize()!.height < 660, "it has all the room there is already");
    await home(page);
    await dock(page);
    await cloud(page).click();
    const bigger = chat(page).getByRole("button", { name: "Make the chat bigger" });
    const height = async () => (await chat(page).boundingBox())!.height;
    await page.waitForTimeout(400);
    const before = await height();
    await bigger.click();
    await expect(bigger).toHaveAttribute("aria-pressed", "true");
    await expect.poll(height).toBeGreaterThan(before + 20);
    await bigger.click();
    await expect(bigger).toHaveAttribute("aria-pressed", "false");
    await expect.poll(height).toBeCloseTo(before, 0);
  });
});

test.describe("he reacts from where he is", () => {
  test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem("hello", "1")));
  const mood = (page: Page) => page.locator("button.dock .cloud");
  const go = async (page: Page, id: string) => {
    await page.goto(`/#${id}`);
    await expect(page.locator(`html[data-at="${id}"]`)).toHaveCount(1);
  };

  test("he says a section's tip as he turns to it, and greets a hover", async ({ page, isMobile }) => {
    test.skip(isMobile, "phones show the cloud only");
    await go(page, "contact");
    await expect(pill(page)).toHaveText("Say hello");
    await expect(pill(page)).toHaveText("Ask Aris", { timeout: 10_000 });
    await cloud(page).hover();
    await expect(pill(page)).toHaveText("Ask me anything");
  });

  for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`he is startled when something breaks and smiles when it is fixed (motion: ${reducedMotion})`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      const story = await openStory(page, "metaplay");
      await expect(mood(page)).toBeInViewport();
      await story.getByRole("group", { name: "Problems" }).getByRole("button").nth(1).click();
      await expect(mood(page)).toHaveAttribute("data-mood", "surprised");
      const moving = await mood(page).evaluate((el) => el.getAnimations().length);
      expect(moving).toBe(reducedMotion === "reduce" ? 0 : 1);
      await page.getByRole("button", { name: "Fix it" }).click();
      await expect(mood(page)).toHaveAttribute("data-mood", "happy");
    });
  }

  test("his eyes go to what is being typed", async ({ page }) => {
    await go(page, "p-decision-guard");
    const eyes = () => page.locator("button.dock .cloud-eyes").evaluate((el) => el.style.getPropertyValue("--eye-x"));
    await page.waitForTimeout(1500);
    await page.getByLabel("Type a task for the team").fill("Move the database");
    await expect.poll(async () => parseFloat(await eyes())).toBeLessThan(0);
  });
});
