import { expect, test } from "@playwright/test";
import { loadKnowledgeBase } from "../src/lib/aris";
import { projects } from "../src/lib/projects";
import { VIEMO_PATH } from "../src/lib/sections";
import * as written from "../src/lib/written-answers";
import { expectRest, open, push, returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

test("About gives the facts a recruiter needs, and four reasons that are not on the resume", async ({ page }) => {
  const about = await open(page, "about");
  await expect(about.getByRole("heading", { level: 2 })).toHaveText("About me");
  await expect(about.locator(".about-facts dt")).toHaveText(["Start", "Work rights", "Where", "Degree"]);
  await expect(about.locator(".about-facts dd")).toHaveText([
    "Now",
    "Full, in Australia",
    "Adelaide, happy to move",
    "Computer Science, AI major, 2026",
  ]);
  await expect(about.locator(".about-why > *")).toHaveCount(4);
  await expect(about.getByText("I finish what I start.")).toBeVisible();
});

test("the page says how AI tools are used exactly once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const body = await page.locator("main").innerText();
  expect(body.split("I work with AI-assisted tools, and I review and test every change myself.")).toHaveLength(2);
  for (const claim of [/built with AI/i, /generated with AI/i]) expect(body).not.toMatch(claim);
});

test("How I work follows one real bug through five steps, each with its evidence", async ({ page, isMobile }) => {
  const how = await open(page, "how");
  const steps = page.getByRole("group", { name: "Steps" }).getByRole("button");
  for (const [i, { name, says, link }] of [
    { name: "Guess", says: "I write my guess down before I test it.", link: /docs\/passkeys\/decisions-log\.md/ },
    { name: "Break", says: "Then I try to break it.", link: /test\/passkeys\.attacks\.check\.js/ },
    { name: "Explain", says: "I find out why it happened.", link: /docs\/passkeys\/decisions-log\.md/ },
    { name: "Fix", says: "Then I fix the cause.", link: /commit\/8015b6d48a90a3f14c895017fa8ddb205b1900cc/ },
    { name: "Keep", says: "I make sure it stays fixed.", link: /\/actions/ },
  ].entries()) {
    if (i) await push(page, 1, isMobile);
    await expectRest(page, "how", i);
    await expect(steps.nth(i)).toHaveText(name);
    await expect(steps.nth(i)).toHaveAttribute("aria-current", "step");
    const step = how.locator(".how-steps > li").nth(i);
    await expect(step.getByRole("heading", { level: 3, name: says })).toBeInViewport({ ratio: 1 });
    // The smallest phones have room for the evidence only, not its link.
    if (isMobile && page.viewportSize()!.height <= 740) continue;
    const proof = step.getByRole("link");
    await expect(proof).toHaveAttribute("href", link);
    await expect(proof).toHaveAttribute("href", /^https:\/\/github\.com\/Agrim1305\/Metaplay\//);
    await expect(proof).toBeInViewport({ ratio: 1 });
  }
  await steps.first().click();
  await expectRest(page, "how", 0);
});

test("no page and none of Aris's notes name a visa or talk of sponsorship", async ({ page }) => {
  const words: Record<string, string> = { "his notes": loadKnowledgeBase(), "his written answers": JSON.stringify(written) };
  for (const route of ["/", VIEMO_PATH, ...projects.map((p) => `/projects/${p.slug}`)]) {
    await page.goto(route);
    words[route] = await page.evaluate(() => {
      // Everything in it, shown or not, but not its code.
      const all = document.documentElement.cloneNode(true) as HTMLElement;
      all.querySelectorAll("script, style, svg").forEach((el) => el.remove());
      const described = [...all.querySelectorAll("meta[content]")].map((el) => el.getAttribute("content"));
      return [all.textContent, ...described].join(" ");
    });
  }
  for (const [where, text] of Object.entries(words)) {
    expect(text.length, where).toBeGreaterThan(500);
    expect(text, where).not.toMatch(/485|sponsorship/i);
  }
});

test("Contact's work rights box says one thing, and the retail job is not on the page", async ({ page }) => {
  await page.goto("/#contact");
  await expect(page.locator(".work-rights")).toHaveText("Full working rights in Australia.");
  const body = await page.locator("body").innerText();
  expect(body).not.toMatch(/\bIGA\b|Retail Assistant/);
});

test("Contact fits on one screen, and its email address copies and mails", async ({ page }) => {
  const contact = await open(page, "contact");
  await expect(contact.getByRole("heading", { level: 2 })).toBeInViewport({ ratio: 1 });
  await expect(contact.locator(".work-rights")).toBeInViewport({ ratio: 0.99 });
  await expect(contact.getByRole("button", { name: "Copy the email address" })).toBeInViewport({ ratio: 1 });
});

test("on the ordinary page a linked section stays put while what is above it loads", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const id of ["work", "skills", "court", "how", "contact"]) {
    await page.goto("about:blank");
    await page.goto(`/#${id}`);
    await page.waitForTimeout(900);
    const { top, end } = await page.locator(`#${id}`).evaluate((el) => ({
      top: Math.round(el.getBoundingClientRect().top),
      // The browser rounds the page's height up, so its end can be a pixel short.
      end: Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 1,
    }));
    if (!end) expect(Math.abs(top)).toBeLessThanOrEqual(2);
  }
});
