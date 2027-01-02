import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectRest, home, open, returning } from "./visit";

/* The first screen: who, what and one line to Aris, all of it on one screen. */

test.beforeEach(({ page }) => returning(page));

const LINE = "Backend engineer. I make AI systems reliable and secure.";
const LINKS = {
  GitHub: "https://github.com/Agrim1305",
  LinkedIn: "https://www.linkedin.com/in/agrim-sharma-821788302/",
  Email: "mailto:agrimsh22@gmail.com",
  Resume: "/resume.pdf",
};
const chat = (page: Page) => page.getByRole("dialog", { name: "Aris" });
const edges = (target: Locator) =>
  target.evaluate((el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left, top, right, bottom };
  });
/* Every line of its words, since a box can be wider than what is in it. */
const lines = (target: Locator) =>
  target.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return [...range.getClientRects()].map(({ left, top, right, bottom }) => ({ left, top, right, bottom }));
  });

for (const [width, height] of [
  [1440, 860],
  [1280, 640],
  [1280, 560],
  [1280, 720],
  [1440, 800],
  [1440, 900],
  [1920, 620],
  [1920, 1080],
  [390, 664],
  [393, 745],
  [375, 667],
]) {
  test.describe(`at ${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test("the name, the first line, the links, the 30-second version and the line to Aris are all there, whole, and clear of each other", async ({ page, isMobile }) => {
      const phone = width <= 920;
      test.skip(isMobile !== phone, "the other layout");
      await home(page);
      const hero = page.locator("#top");
      const name = page.getByRole("heading", { level: 1, name: "Agrim Sharma" });
      const line = hero.getByText(LINE);
      const facts = phone ? hero.locator(".hero-list") : hero.locator(".hero-facts").first();
      const rights = hero.getByText("Computer Science (AI) graduate in Adelaide. Full working rights in Australia. Available now.");
      await expect(facts).toBeVisible();
      const quick = hero.getByRole("button", { name: "Me in 30 seconds" });
      const ask = hero.locator(".ask-card");
      await expect(ask.getByRole("textbox", { name: "Ask about Agrim" })).toHaveAttribute("placeholder", "Ask Aris about my work");

      const links = [];
      for (const [label, href] of Object.entries(LINKS)) {
        const link = hero.getByRole("link", { name: label, exact: true });
        // On a phone the top bar has the resume already.
        if (phone && label === "Resume") {
          await expect(link).toBeHidden();
          await expect(page.locator(".nav").getByRole("link", { name: label })).toBeInViewport({ ratio: 1 });
          continue;
        }
        await expect(link).toHaveAttribute("href", href);
        links.push(link);
        if (phone) continue;
        // Its name shows beside it, for a mouse and for a keyboard.
        await expect(link.locator("span")).toHaveCSS("opacity", "0");
        await link.hover();
        await expect(link.locator("span")).toHaveCSS("opacity", "1");
        await page.mouse.move(5, height / 2);
        await link.focus();
        await page.keyboard.press("Shift");
        await expect(link.locator("span")).toHaveCSS("opacity", "1");
        await expect(link.locator("span")).toBeInViewport({ ratio: 1 });
        await link.blur();
      }

      const parts: [string, Awaited<ReturnType<typeof lines>>][] = [
        ["the name", await lines(name)],
        ["the first line", await lines(line)],
        ["the facts", await lines(facts)],
        // A phone has it in the list above.
        ...(phone ? [] : [["the last line", await lines(rights)] satisfies [string, Awaited<ReturnType<typeof lines>>]]),
        ["Me in 30 seconds", [await edges(quick)]],
        ["the line to Aris", [await edges(ask)]],
        ...(await Promise.all(links.map(async (link, i): Promise<[string, [Awaited<ReturnType<typeof edges>>]]> => [`link ${i + 1}`, [await edges(link)]]))),
      ];
      const bar = await edges(page.locator(".nav"));
      // Under 600 high it is an ordinary page: a pixel of the line's edge may
      // wait below, and the page goes on from there.
      const steps = await page.evaluate(() => document.documentElement.hasAttribute("data-step"));
      for (const [i, [what, boxes]] of parts.entries()) {
        expect(boxes.length, what).toBeGreaterThan(0);
        for (const box of boxes) {
          expect(box.top, what).toBeGreaterThanOrEqual(bar.bottom - 1);
          expect(box.left, what).toBeGreaterThanOrEqual(0);
          expect(box.right, what).toBeLessThanOrEqual(width);
          expect(box.bottom, what).toBeLessThanOrEqual(steps ? height : height + 2);
          for (const [other, others] of parts.slice(0, i)) {
            const apart = others.every((o) => box.left >= o.right - 1 || o.left >= box.right - 1 || box.top >= o.bottom - 1 || o.top >= box.bottom - 1);
            expect(apart, `${what} touches ${other}`).toBe(true);
          }
        }
      }
      // There is no more of it below.
      if (steps) expect(await hero.evaluate((el: HTMLElement) => el.offsetHeight)).toBe(height);
    });
  });
}

test("a phone has three facts, each on one row, and its first line is clear of the links", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the phone layout");
  await home(page);
  const facts = page.locator("#top .hero-list li");
  await expect(facts).toHaveText(["Most recently at Viemo Capital", "Computer Science (AI) graduate", "Full working rights in Australia"]);
  for (const width of [360, 375, 390, 393]) {
    await page.setViewportSize({ width, height: 664 });
    for (const fact of await facts.all()) {
      await expect(fact).toBeVisible();
      // One row of words is one line box, however many the text could fill.
      const rows = await fact.evaluate((li) => {
        const range = document.createRange();
        range.selectNodeContents([...li.childNodes].find((n) => n.nodeType === Node.TEXT_NODE)!);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
      });
      expect(rows, `${await fact.textContent()} at ${width}`).toBe(1);
    }
    const right = Math.max(...(await lines(page.locator("#top .hero-line"))).map((l) => l.right));
    expect(right, `at ${width}`).toBeLessThan((await edges(page.locator("#top .hero-ring"))).left);
  }
});

test("no button makes the page speak, and nothing is heard until Hear it is pressed", async ({ page, isMobile }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { heard: string[] };
    w.heard = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (!this.muted) w.heard.push("media");
      return play.call(this);
    };
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        w.heard.push("context");
      }
    };
  });
  const heard = () => page.evaluate(() => (window as unknown as { heard: string[] }).heard);
  await home(page);
  await expect(page.getByRole("button", { name: /sound|speaker|mute/i })).toHaveCount(0);
  // What used to make a sound: a turn of the page, the menu, a room, the chat.
  if (!isMobile) await page.mouse.click(200, 300);
  await page.keyboard.press("End");
  await expect(page.locator("html")).toHaveAttribute("data-at", "contact");
  await open(page, "p-pathfinder");
  await page.keyboard.press("Escape");
  await expect(page.locator(".room")).toHaveCount(0);
  await page.keyboard.press("Home");
  await expectRest(page, "top");
  await page.keyboard.press("ControlOrMeta+k");
  await expect(chat(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".quick-open").click();
  const quick = page.getByRole("dialog", { name: "Me in 30 seconds" });
  await expect(quick).toBeVisible();
  await page.waitForTimeout(800);
  expect(await heard()).toEqual([]);
  await quick.getByRole("button", { name: "Hear it" }).click();
  await expect.poll(heard).toEqual(["media"]);
});

/* How much of the chat window shows at eleven moments of its own animation, from
   the first to the last: its shape is cut from the bottom of its box up. The
   animation is held at each, for without a graphics card a frame can last as
   long as all of it. */
const watchChat = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const win = document.getElementById("ask-agrim")!;
        const look = () => {
          const moves = win.getAnimations() as CSSTransition[];
          const shape = moves.find((a) => a.transitionProperty === "clip-path");
          if (!shape) return requestAnimationFrame(look);
          const end = Number(shape.effect!.getComputedTiming().endTime);
          const seen = Array.from({ length: 11 }, (_, i) => i / 10).map((share) => {
            for (const a of moves) {
              a.pause();
              a.currentTime = Math.min(end * share, end - 1);
            }
            const [, cut = "0", unit, px = "0"] =
              getComputedStyle(win).clipPath.match(/inset\((?:calc\()?(-?[\d.e-]+)(%|px)?(?: ([+-] [\d.e-]+)px)?/) ?? [];
            const high = win.offsetHeight;
            return high - (unit === "%" ? (Number(cut) / 100) * high + Number(px.replace(" ", "")) : Number(cut));
          });
          for (const a of moves) a.finish();
          done(seen);
        };
        requestAnimationFrame(look);
      }),
  );

test("Aris's chat grows out of his line, stands on it, and closes back into it", async ({ page, isMobile }) => {
  await home(page);
  const line = await edges(page.locator(".ask-card"));
  const tall = line.bottom - line.top;
  const aris = isMobile
    ? page.locator("#hero-cloud").getByRole("button", { name: "Ask Aris, Agrim's AI assistant" })
    : page.locator("button.dock");
  // On a wide screen he only answers once he has taken the seat.
  if (!isMobile) await expect(page.locator("#hero-cloud .cloud")).toHaveCSS("visibility", "hidden");

  const opening = watchChat(page);
  await aris.click();
  const grew = await opening;
  await expect(chat(page)).toHaveAttribute("data-hero", "");
  const whole = await chat(page).evaluate((el: HTMLElement) => el.offsetHeight);
  expect(whole).toBeGreaterThan(tall * 3);
  expect(Math.abs(grew[0] - tall), "it starts as his line").toBeLessThan(2);
  expect(Math.abs(grew.at(-1)! - whole)).toBeLessThan(2);
  expect(grew.filter((h) => h > tall * 1.5 && h < whole * 0.9).length, "it is seen on the way").toBeGreaterThan(1);

  const box = await edges(chat(page));
  expect(Math.abs(box.bottom - line.bottom)).toBeLessThan(2);
  expect(box.top).toBeGreaterThanOrEqual(0);
  if (!isMobile) {
    expect(Math.abs(box.left - line.left)).toBeLessThan(2);
    expect(Math.abs(box.right - line.right)).toBeLessThan(2);
    // He keeps his seat, at the top of it now, once he has ridden up.
    await expect(async () => {
      const his = await edges(aris);
      expect(his.left).toBeGreaterThan(box.left);
      expect(his.top).toBeGreaterThanOrEqual(box.top);
      expect(his.bottom).toBeLessThan(box.top + 90);
    }).toPass({ timeout: 5000 });
  }

  const closing = watchChat(page);
  await chat(page).getByRole("button", { name: "Minimise the chat" }).click();
  const shrank = await closing;
  await expect(chat(page)).toBeHidden();
  expect(Math.abs(shrank[0] - whole)).toBeLessThan(2);
  expect(shrank.filter((h) => h > tall * 1.5 && h < whole * 0.9).length, "it is seen on the way back").toBeGreaterThan(1);
  expect(Math.abs(shrank.at(-1)! - tall), "it ends as his line").toBeLessThan(2);
  expect(await edges(page.locator(".ask-card"))).toEqual(line);
});
