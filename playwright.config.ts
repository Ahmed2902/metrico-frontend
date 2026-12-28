import { defineConfig, devices } from "@playwright/test";

const reportPhase = process.env.METRICO_E2E_PHASE === "mobile" ? "mobile" : "desktop";
// "2/3" runs the second third of the tests (CI runs the parts beside each other).
const [part, parts] = (process.env.PLAYWRIGHT_SHARD ?? "").split("/").map(Number);

export default defineConfig({
  shard: part && parts ? { current: part, total: parts } : undefined,
  testDir: "./tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  // GitHub's two-core runner otherwise defaults to one worker. Keep the full
  // desktop/mobile suite and use both cores.
  workers: process.env.CI ? 2 : undefined,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["json", { outputFile: `artifacts/browser/${reportPhase}.json` }]] : "list",
  outputDir: process.env.CI ? `artifacts/browser/${reportPhase}-traces` : "test-results",
  use: {
    baseURL: "http://127.0.0.1:3000",
    trace: "on-first-retry",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader"] }
      : undefined,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // CI already builds immediately before Playwright. Exercise that exact production artifact
    // instead of Next's mutable dev cache, which can be corrupted by a long route-heavy suite.
    // Local `test:e2e` remains convenient and keeps using the dev server when no build exists.
    command: process.env.PLAYWRIGHT_START_COMMAND ?? (process.env.CI
      ? "HOSTNAME=127.0.0.1 node .next/standalone/server.js"
      : "npm run dev -- --hostname 127.0.0.1"),
    url: "http://127.0.0.1:3000",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

