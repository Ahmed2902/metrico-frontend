import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

/* Not a test: takes the App Store screenshots (1600 x 900) from the real app on its demo data, without a courier.
   The window is 1360 x 765 at a larger scale, so the text stays readable in the store. Run with
   CAPTURE_APP_STORE=1 npx playwright test capture-app-store --project chromium. It reports words the listing must not show. */
test.skip(!process.env.CAPTURE_APP_STORE, "run with CAPTURE_APP_STORE=1");
const OUT = process.env.CAPTURE_OUT ?? "docs/app-store";
const SCREENS: { id: string; path: string }[] = [
  { id: "1-home", path: "/app/overview" },
  { id: "2-finance", path: "/app/finance" },
  { id: "3-ads", path: "/app/ads?tab=creatives" },
  { id: "4-products", path: "/app/business?tab=products" },
  { id: "5-advisor", path: "/app/advisor" },
  { id: "6-storefront", path: "/app/tracking?tab=funnel" },
];

test("capture the App Store screenshots", async ({ browser }) => {
  test.setTimeout(240_000);
  const context = await browser.newContext({ viewport: { width: 1360, height: 765 }, deviceScaleFactor: 1600 / 1360, reducedMotion: "reduce" });
  const page = await context.newPage();
  mkdirSync(OUT, { recursive: true });
  await setupApproved(page, {});
  for (const s of SCREENS) {
    await page.goto(s.path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
    await page.getByLabel("Data shown").selectOption("no-courier").catch(() => undefined);
    await page.addStyleTag({ content: "*, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }" });
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await page.waitForTimeout(900);
    // The test store has a test name and an old sync date; the picture shows a plain sample store.
    await page.evaluate(() => {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (n.nodeValue?.includes("Metrico Test Store")) n.nodeValue = n.nodeValue.replace("Metrico Test Store", "Sample store");
        if (n.nodeValue && /^(Shopify )?synced /i.test(n.nodeValue.trim())) n.nodeValue = "Synced 2 hours ago";
      }
      document.documentElement.scrollTop = 0;
    });
    const words = await page.evaluate(() => {
      const hits: string[] = [], walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const t = n.nodeValue?.trim() ?? ""; if (!/bosta|courier|paymob|kashier|google ads(?! \(beta\))|\bgoogle\b(?! ads)/i.test(t)) continue;
        const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect();
        if (b.width && b.top < innerHeight && b.bottom > 0) hits.push(t.slice(0, 90));
      }
      return hits;
    });
    console.log(s.id, JSON.stringify(words));
    await page.screenshot({ path: `${OUT}/${s.id}.png` });
  }
  await context.close();
});
