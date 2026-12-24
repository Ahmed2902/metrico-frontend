import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Not a test: captures the real app's demo mode for the landing page's #demo section. It only runs for `npm run capture:demo` (CAPTURE_DEMO=1),
   which then turns the PNGs into the optimised WebP files in public/demo. The app is shown as it is, on the Bosta demo store, with sample data. */
const OUT = process.env.CAPTURE_OUT ?? "tmp/demo-capture";
const SCREENS = [
  { id: "home", path: "/app", ready: (p: import("@playwright/test").Page) => p.getByRole("heading", { level: 1 }) },
  { id: "money", path: "/app/money?days=30", ready: (p: import("@playwright/test").Page) => p.getByTestId("money-flow"), focus: "money-flow", desktopOnlyFocus: true },
  { id: "ads", path: "/app/ads", ready: (p: import("@playwright/test").Page) => p.getByRole("heading", { level: 1, name: "Ads" }) },
  { id: "stock", path: "/app/products?tab=inventory", ready: (p: import("@playwright/test").Page) => p.getByRole("heading", { level: 1, name: "Products" }) },
  { id: "visitors", path: "/app/tracking?tab=funnel&days=30", ready: (p: import("@playwright/test").Page) => p.getByTestId("device-breakdown") },
  { id: "assistant", path: "/app/integrations?tab=ai", ready: (p: import("@playwright/test").Page) => p.getByTestId("ai-clients"), focus: "ai-clients", offset: -10 },
] as readonly { id: string; path: string; ready: (p: import("@playwright/test").Page) => import("@playwright/test").Locator; focus?: string; offset?: number; desktopOnlyFocus?: boolean }[];

test.skip(!process.env.CAPTURE_DEMO, "run with npm run capture:demo");

for (const [kind, viewport] of [["desktop", { width: 1280, height: 800 }], ["mobile", { width: 390, height: 844 }]] as const) {
  test(`capture the demo screens (${kind})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, reducedMotion: "reduce", isMobile: kind === "mobile", hasTouch: kind === "mobile" });
    // The app's own dark theme, to match the dark landing page.
    await context.addInitScript(() => window.localStorage.setItem("stride-workspace-theme-v2", "dark"));
    const page = await context.newPage();
    mkdirSync(OUT, { recursive: true });
    await setupApproved(page, {});
    for (const screen of SCREENS) {
      // Home is the hero picture; it is taken a little wider, so its header has room.
      if (kind === "desktop") await page.setViewportSize(screen.id === "home" ? { width: 1440, height: 900 } : viewport);
      await page.goto(screen.path);
      await expect(screen.ready(page).first()).toBeVisible({ timeout: 30_000 });
      await page.getByLabel("Data shown").selectOption("bosta").catch(() => undefined);
      await page.addStyleTag({ content: "nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; } *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }" });
      await screen.ready(page).first().waitFor();
      // The test store has a test name and an old sync date; the demo shows a plain sample store.
      await page.evaluate(() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (node.nodeValue?.includes("Metrico Test Store")) node.nodeValue = node.nodeValue.replace("Metrico Test Store", "Sample store");
          if (node.nodeValue?.includes("Shopify synced")) node.nodeValue = "Shopify synced 2 hours ago";
          if (/^Synced [A-Z]/.test(node.nodeValue ?? "")) node.nodeValue = "Synced 2 hours ago";
        }
      });
      if (screen.focus && !(kind === "mobile" && screen.desktopOnlyFocus)) {
        await page.evaluate(([id, off]) => { document.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: "start" }); window.scrollBy(0, -(off ?? 130)); }, [screen.focus, screen.offset] as const);
      }
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${OUT}/${screen.id}-${kind}.png` });
    }
    await context.close();
  });
}
