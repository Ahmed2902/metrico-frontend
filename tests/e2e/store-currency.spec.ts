import { expect, test } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, delivery, feed, money } from "./helpers/home-live-fixture";

/* A store that sells in USD sees USD on the money screens, never the EGP the sample data is written in. */
const scope = "/v1/stores/store_test_1";

for (const path of ["/app/finance?tab=entries", "/app/business?tab=delivery", "/app/finance?tab=economics"]) {
  test(`real data uses the store's own currency (${path})`, async ({ page }) => {
    await setupApproved(page, {
      "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER", currencyCode: "USD" }] } },
      [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
      [`GET ${scope}/findings`]: { json: feed([]) }, [`GET ${scope}/ads/overview`]: { json: ads([]) },
    } as never);
    await page.goto(path);
    await goLive(page);
    await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
    await page.waitForTimeout(2500);
    const text = await page.locator("main").innerText();
    if (path.includes("entries")) expect(text).toMatch(/USD \d/);
    const egp = text.split("\n").filter((l) => l.includes("EGP") && !/^Amounts in EGP/.test(l));
    expect(egp, egp.join(" // ")).toEqual([]);
  });
}
