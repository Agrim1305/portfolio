import fs from "fs";
import path from "path";
import { expect, test, type Page } from "@playwright/test";
import { reactReady } from "./react-ready";
import { projects } from "../src/lib/projects";
import { rooms } from "../src/lib/sections";
import { open, returning } from "./visit";

test.beforeEach(({ page }) => returning(page));

/* Content lock. The redesign may move copy around but must not change it.
   `CAPTURE_BASELINE=1` records every string, image alt and link on the site
   (run once, against the pre-redesign build). The normal run checks that each
   recorded item is still reachable: on the page, or inside a sheet opened by
   an element marked `data-expand`. Deliberate removals go in the allowlist,
   each with a reason; one that holds on a single page only (a neighbouring
   project's link, say) is keyed "<route> > <item>". */

const BASELINE = path.join(__dirname, "content-baseline.json");
const ALLOWLIST = path.join(__dirname, "content-allowlist.json");
const routes = ["/", ...projects.map((p) => `/projects/${p.slug}`)];

type Snapshot = { text: string[]; alts: string[]; hrefs: string[] };

// Runs in the browser. Text nodes are joined with spaces and the space before
// punctuation dropped, so "use it" + "." and a sentence split across list items
// normalise to the same string.
function snapshot(): Snapshot & { haystack: string } {
  const norm = (s: string) =>
    s.replace(/\s+/g, " ").replace(/ ([,.;:!?)])/g, "$1").trim();
  const skip = (n: Node) =>
    !!n.parentElement?.closest("script, style, noscript, template, [aria-hidden='true']");
  const textOf = (root: Node) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const parts: string[] = [];
    while (walker.nextNode()) if (!skip(walker.currentNode)) parts.push(walker.currentNode.nodeValue ?? "");
    return norm(parts.join(" "));
  };

  const text = new Set<string>();
  document
    .querySelectorAll("p, h1, h2, h3, h4, li, dt, dd, figcaption, a, button, span, summary, label")
    .forEach((el) => {
      if (el.closest("[aria-hidden='true']")) return;
      const block = /^(P|H\d|LI|DT|DD|FIGCAPTION)$/.test(el.tagName);
      const leaf = [...el.childNodes].every((c) => c.nodeType === Node.TEXT_NODE);
      if (!block && !leaf) return;
      const t = textOf(el);
      if (/[\p{L}\p{N}]/u.test(t)) text.add(t);
    });

  const alts = [...document.querySelectorAll("img[alt]")]
    .map((i) => i.getAttribute("alt")!.trim())
    .filter(Boolean);
  const hrefs = [...document.querySelectorAll("a[href]")].map((a) =>
    a.getAttribute("href")!,
  );
  return { text: [...text], alts, hrefs, haystack: textOf(document.body) };
}

// Everything reachable on a route: the page, plus each sheet it can open.
async function reachable(page: Page, route: string) {
  await page.goto(route);
  const all = { text: [], alts: [], hrefs: [], haystack: [] } as Snapshot & { haystack: string[] };
  await gather(page, all);
  // Then each room the wall opens, and the windows inside it.
  for (const { id } of route === "/" ? rooms : []) {
    await open(page, id);
    await gather(page, all);
  }
  return all;
}

async function gather(page: Page, all: Snapshot & { haystack: string[] }) {
  const add = async () => {
    const s = await page.evaluate(snapshot);
    all.haystack.push(s.haystack);
    all.alts.push(...s.alts);
    all.hrefs.push(...s.hrefs);
  };
  await add();
  const triggers = page.locator("[data-expand]");
  for (let i = 0; i < (await triggers.count()); i++) {
    const trigger = triggers.nth(i);
    // With a room open, what is under it can't be reached.
    if (!(await trigger.isVisible()) || (await trigger.evaluate((el) => !!el.closest("[inert]")))) continue;
    // Pinned cards sit off to the side until focus brings them into view.
    await reactReady(trigger);
    await trigger.focus();
    await expect(trigger).toBeInViewport();
    await trigger.click();
    await page.locator("dialog[open]").first().waitFor();
    await add();
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    // The sheet shrinks back into its card; clicks land on the page only after.
    await page.waitForFunction(() => !(document as { activeViewTransition?: unknown }).activeViewTransition);
  }
}

test.describe("content lock", () => {
  test.skip(({ isMobile }) => isMobile, "copy is the same at every width");

  if (process.env.CAPTURE_BASELINE) {
    test("capture baseline", async ({ page }) => {
      const out: Record<string, Snapshot> = {};
      for (const route of routes) {
        await page.goto(route);
        const { text, alts, hrefs } = await page.evaluate(snapshot);
        out[route] = {
          text: text.sort(),
          alts: [...new Set(alts)].sort(),
          hrefs: [...new Set(hrefs)].sort(),
        };
      }
      fs.writeFileSync(BASELINE, JSON.stringify(out, null, 2) + "\n");
    });
    return;
  }

  const baseline: Record<string, Snapshot> = JSON.parse(fs.readFileSync(BASELINE, "utf8"));
  const allow: Record<string, string> = JSON.parse(fs.readFileSync(ALLOWLIST, "utf8"));

  // A page added after the baseline was captured has nothing to lock.
  for (const route of routes.filter((r) => r in baseline)) {
    test(`nothing removed from ${route}`, async ({ page }) => {
      // The ordinary page shows every section in full, one under the other.
      await page.emulateMedia({ reducedMotion: "reduce" });
      const now = await reachable(page, route);
      const hay = now.haystack.join(" \n ");
      const missing = [
        ...baseline[route].text.filter((t) => !hay.includes(t)),
        ...baseline[route].alts.filter((a) => !now.alts.includes(a)).map((a) => `alt: ${a}`),
        ...baseline[route].hrefs.filter((h) => !now.hrefs.includes(h)).map((h) => `href: ${h}`),
        // An entry is for the whole site, or for one page as "<route> > <item>".
      ].filter((m) => !(m in allow) && !(`${route} > ${m}` in allow));
      expect(missing, "copy, alt text or links missing from the page").toEqual([]);
    });
  }

  test("the hero name is unchanged", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Agrim Sharma");
  });
});
