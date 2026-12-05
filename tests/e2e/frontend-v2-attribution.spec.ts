import { expect, test } from "@playwright/test";
import {
  setupApproved,
  scope,
  sourceMetrics,
} from "./helpers/approved-fixture";
test("attribution has colored charts and no withheld channels or technical footers", async ({
  page,
}) => {
  const reads: string[] = [];
  page.on("request", (r) => reads.push(r.url()));
  await setupApproved(page, {
    [`GET ${scope}/pixel/attribution/sources`]: {
      json: {
        items: [
          {
            dimensionKey: "source:TIKTOK",
            source: "TIKTOK",
            current: sourceMetrics,
          },
          {
            dimensionKey: "source:META",
            source: "META",
            current: sourceMetrics,
          },
          {
            dimensionKey: "source:GOOGLE_ADS",
            source: "GOOGLE_ADS",
            current: sourceMetrics,
          },
        ],
        pagination: { page: 1, limit: 50, total: 3 },
      },
    },
  });
  await page.goto("/app/tracking/classic/attribution");
  await expect(
    page.getByRole("heading", { name: "Where purchases come from" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Visits by source" }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText(
    "Interpretation boundary",
  );
  await expect(page.locator("main")).not.toContainText("Shopify truth");
  await expect(page.locator("main")).not.toContainText("Google");
  await expect(page.locator("main")).not.toContainText("Meta");
  await page.getByLabel("Attribution model").selectOption("first");
  await expect(
    page.getByRole("columnheader", {
      name: "First-touch purchases",
      exact: true,
    }),
  ).toBeVisible();
  expect(
    reads.some(
      (r) => r.includes("/mapping-evidence") || r.includes("/meta-ads"),
    ),
  ).toBe(false);
});
