import { defineConfig, devices } from "@playwright/test";

// Runs against the production build: `npm run build` first, then `npx playwright test`.
// BASE_URL points it at an already-running server instead (e.g. `next dev`).
const baseURL = process.env.BASE_URL ?? "http://localhost:3100";

/* Two projects by default. SIZES=1 runs the whole suite in Chromium and WebKit
   at each of these. */
const chrome = {
  ...devices["Desktop Chrome"],
  // The wall of work is drawn by the graphics card, which a Mac can lend it.
  launchOptions: { args: process.platform === "darwin" ? ["--use-angle=metal"] : [] },
};
const pixel = { ...devices["Pixel 7"], launchOptions: chrome.launchOptions };
const sizes = [
  [1440, 860],
  [1280, 688],
  [393, 745],
  [375, 667],
  [360, 640],
].flatMap(([width, height]) => {
  const viewport = { width, height };
  const phone = width < 920;
  return [
    { name: `chromium-${width}`, use: { ...(phone ? pixel : chrome), viewport } },
    { name: `webkit-${width}`, use: { ...devices[phone ? "iPhone 15" : "Desktop Safari"], viewport } },
  ];
});

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  reporter: "list",
  // The demos are slowed down so they can be followed: MetaPlay's answer alone
  // takes 3 seconds or more, which a busy machine stretches past the usual 5.
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL },
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "npx next start -p 3100", url: baseURL, reuseExistingServer: true },
  projects: process.env.SIZES
    ? sizes
    : [
        { name: "desktop", use: { ...chrome, viewport: { width: 1440, height: 900 } } },
        { name: "mobile", use: { ...pixel, viewport: { width: 390, height: 844 } } },
      ],
});
