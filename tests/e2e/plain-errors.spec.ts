import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

/* When reads fail, a merchant sees sentences: never a code, an API path, a bare status or the browser's own words. A route without a mock fails with a code and a path, so on real data
   nearly every read on these pages fails that way. */
const PAGES = ["/app/overview", "/app/advisor", "/app/brain", "/app/ads", "/app/business", "/app/business?tab=products", "/app/business?tab=customers", "/app/business?tab=delivery", "/app/finance", "/app/finance?tab=costs", "/app/tracking", "/app/tracking?tab=funnel", "/app/tracking?tab=attribution", "/app/orders", "/app/reports", "/app/integrations", "/app/integrations?tab=ai", "/app/settings", "/app/settings?tab=team", "/app/settings?tab=billing"];
const RAW = /\/v1\/|\b[A-Z][A-Z0-9]*_[A-Z0-9_]+\b|Request failed|Failed to fetch|No E2E mock/;

async function rawText(page: Page) {
  const text = await page.locator("body").innerText();
  return text.split("\n").filter((line) => RAW.test(line));
}

test("failed reads are put into words on every page", async ({ page }) => {
  test.setTimeout(90_000);
  await setupApproved(page, {});
  await page.goto("/app/tracking");
  await goLive(page);
  let failures = 0;
  page.on("response", (r) => { if (r.status() >= 400 && r.url().includes("/v1/")) failures++; });
  for (const url of PAGES) {
    await page.goto(url);
    await page.waitForLoadState("networkidle");
    expect(await rawText(page), url).toEqual([]);
  }
  expect(failures).toBeGreaterThan(20);
});

test("a failed Google Ads connection is explained without its code", async ({ page }) => {
  await page.goto("/integrations/complete?provider=GOOGLE_ADS&status=error&code=GOOGLE_ADS_CUSTOMER_ACCESS_REQUIRED");
  await expect(page.getByText("no Google Ads account Metrico can read")).toBeVisible();
  expect(await rawText(page)).toEqual([]);
  await page.goto("/integrations/complete?provider=GOOGLE_ADS&status=error&code=GOOGLE_ADS_SOMETHING_NEW");
  await expect(page.getByText("The connection could not be completed.")).toBeVisible();
  expect(await rawText(page)).toEqual([]);
});
