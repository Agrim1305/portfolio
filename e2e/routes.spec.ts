import { expect, test } from "@playwright/test";
import { projects } from "../src/lib/projects";
import { rooms, VIEMO_PATH } from "../src/lib/sections";

// The chat endpoint only takes posts from the site itself.
const origin = "https://agrimsharma.com";

const PAGES = ["/", VIEMO_PATH, ...projects.map((p) => `/projects/${p.slug}`)];

test.describe("routes", () => {
  test.skip(({ isMobile }) => isMobile, "server responses are the same at every width");

  for (const path of PAGES) {
    test(`${path} renders`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  }

  test("every page names itself as the one to list, and the sitemap has them all", async ({ request }) => {
    const sitemap = await (await request.get("/sitemap.xml")).text();
    const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
    expect(listed.sort()).toEqual([...PAGES].sort());
    for (const path of PAGES) {
      const html = await (await request.get(path)).text();
      expect(html, path).toContain(`<link rel="canonical" href="https://agrimsharma.com${path === "/" ? "" : path}"`);
    }
  });

  test("the home page's own HTML holds every room's words, and says who he is in structured data", async ({ request }) => {
    const html = await (await request.get("/")).text();
    for (const { id } of rooms) expect(html, id).toContain(`id="${id}"`);
    const [, data] = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)!;
    expect(JSON.parse(data)).toMatchObject({ "@type": "Person", name: "Agrim Sharma" });
  });

  for (const path of ["/sitemap.xml", "/robots.txt", "/opengraph-image", "/resume.pdf", "/icon1.svg", "/icon2.png", "/apple-icon.png"]) {
    test(`${path} is served`, async ({ request }) => {
      expect((await request.get(path)).status()).toBe(200);
    });
  }

  test("the chat endpoint refuses other origins, bad messages and large bodies", async ({ request }) => {
    // None of these reaches the model. An address of its own, so no other
    // test shares the rate limit's bucket.
    const headers = { origin, "x-forwarded-for": `198.51.100.${Date.now() % 250}`, "content-type": "application/json" };
    const post = (data: string, extra = {}) => request.post("/api/chat", { headers: { ...headers, ...extra }, data });
    for (const [status, res] of [
      [400, await post('{"message":""}')],
      [400, await post("null")],
      [400, await post('{"message":7}')],
      [413, await post(JSON.stringify({ message: "Hi", history: "x".repeat(33_000) }))],
      [403, await post('{"message":""}', { origin: "https://evil.example" })],
      [403, await request.post("/api/chat", { data: { message: "" } })],
    ] as const) {
      expect(res.status()).toBe(status);
      expect(await res.json()).toHaveProperty("error");
    }
  });

  test("the chat endpoint takes 20 messages per IP in ten minutes, then asks the sender to wait", async ({ request }) => {
    // Empty messages never reach the model. An address of its own, so no other
    // test shares the bucket.
    const headers = { origin, "x-forwarded-for": `203.0.113.${Date.now() % 250}` };
    for (let i = 0; i < 20; i++) {
      expect((await request.post("/api/chat", { headers, data: { message: "" } })).status()).not.toBe(429);
    }
    const res = await request.post("/api/chat", { headers, data: { message: "" } });
    expect(res.status()).toBe(429);
    expect(Number(res.headers()["retry-after"])).toBeGreaterThan(590);
    expect((await res.json()).error).toContain("Try again in 10 minutes");
  });

  test("an unknown project is a 404", async ({ request }) => {
    expect((await request.get("/projects/not-a-project")).status()).toBe(404);
  });
});
