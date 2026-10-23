import { expect, test } from "@playwright/test";
import {
  installSignedInApiMock,
  testSession,
  testStore,
} from "./helpers/mock-api";
test.setTimeout(60_000);
import { commerceSnapshot as snapshot } from "./helpers/commerce-fixture";

async function setup(
  page: Parameters<typeof installSignedInApiMock>[0],
  limited = false,
) {
  let state = "OPEN";
  await installSignedInApiMock(page, {
    "POST /v1/auth/dev-session": {
      json: { ...testSession, storeId: testStore.id },
    },
    "GET /v1/stores/store_test_1/integrations/shopify/status": { json: {
      store: testStore, connection: { status: "ACTIVE", scopes: ["read_orders"], apiVersion: "2026-07", installedAt: "2026-09-01", lastSyncedAt: "2026-10-18" },
      counts: { products: 2, variants: 2, inventoryLevels: 2, locations: 1, orders: 300 },
      orderHistory: { status: "SUCCEEDED", recordsRead: 300, recordsWritten: 300, finishedAt: "2026-10-18", lastError: null }, reconciliation: null,
    } },
    "GET /v1/stores/store_test_1/pixel/status": { json: { status: "NOT_INSTALLED" } },
    "POST /v1/stores/store_test_1/pixel/install": { json: { status: "ACTIVE", shopifyWebPixelId: "pixel-test" } },
    "GET /v1/stores/store_test_1/commerce/snapshot": () => ({
      json: {
        ...snapshot,
        readiness: {
          ...snapshot.readiness,
          complete: !limited,
          reason: limited
            ? "Initial order synchronization is incomplete."
            : null,
        },
        findings: limited
          ? []
          : snapshot.findings.map((f) => ({ ...f, state })),
      },
    }),
    "PATCH /v1/stores/store_test_1/commerce/findings": (request) => {
      state = request.postDataJSON().state;
      return { json: { state } };
    },
    "GET /v1/stores/store_test_1/commerce/briefs": {
      json: {
        items: [
          {
            id: "brief-1",
            week: "2026-10-05",
            generatedAt: "2026-10-12",
            snapshot,
          },
        ],
      },
    },
  });
}
test("sales analysis works without advertising and does not request ad endpoints", async ({
  page,
}, testInfo) => {
  const advertisingRequests: string[] = [];
  page.on("request", (r) => {
    if (
      /\/v1\/.*(?:advertising|integrations\/(?:meta|tiktok|google-ads)|conversion-delivery)/.test(
        r.url(),
      )
    )
      advertisingRequests.push(r.url());
  });
  await setup(page);
  await page.goto("/app/analytics/sales");
  await expect(
    page.getByRole("heading", { name: "Sales changes" }),
  ).toBeVisible();
  await expect(
    page.getByText("Net product sales", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Marketing", exact: true, includeHidden: true }),
  ).toHaveCount(1);
  await expect(page.getByRole("link", { name: "Everyday T-shirt", exact: true }).first()).toBeVisible();
  expect(advertisingRequests).toEqual([]);
  await page.screenshot({
    path: `artifacts/browser/commerce-home-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("finding evidence and review state work", async ({ page }) => {
  await setup(page);
  await page.goto("/app/intelligence/commerce");
  await expect(
    page.getByRole("heading", { name: /Medium: unavailable stock/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Review Everyday T-shirt/ }).click();
  await expect(
    page.getByText("No historical stockout duration is inferred."),
  ).toBeVisible();
  await page.getByLabel(/Review state for/).selectOption("REVIEWED");
  await page.getByRole("button", { name: "Close review" }).click();
  await page
    .getByRole("combobox", { name: "Review status", exact: true })
    .selectOption("REVIEWED");
  await expect(
    page.getByRole("heading", { name: /Medium: unavailable stock/ }),
  ).toBeVisible();
});
test("inventory has automatic coverage and no supplier forms", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/inventory/availability");
  await expect(
    page.getByRole("heading", { name: "Availability & runway" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Unavailable stock", exact: true })
    .click();
  await expect(page.getByText("Black / Medium", { exact: true })).toBeVisible();
  await expect(
    page.getByLabel(/lead time|supplier|trust decision/i),
  ).toHaveCount(0);
});
test("refund, discount, basket and weekly brief surfaces show their evidence", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/analytics/refunds");
  await expect(
    page.getByRole("cell", { name: "15%", exact: true }),
  ).toBeVisible();
  await page.goto("/app/analytics/discounts");
  await expect(
    page.getByRole("heading", { name: "Discount analysis" }),
  ).toBeVisible();
  await page.goto("/app/intelligence/baskets");
  await page.getByText("How these pairs are selected", { exact: true }).click();
  await expect(page.getByText(/lift of 1.5 or more/).first()).toBeVisible();
  await page.goto("/app/reports/briefs");
  await page.getByRole("button", { name: "View brief", exact: true }).click();
  await expect(
    page.getByText(/Later refunds do not rewrite this saved brief/),
  ).toBeVisible();
});
test("incomplete data is not presented as an absence of problems", async ({
  page,
}) => {
  await setup(page, true);
  await page.goto("/app/analytics/sales");
  await expect(
    page.getByText("Findings are waiting for complete evidence."),
  ).toBeVisible();
  await expect(
    page.getByText("Initial order synchronization is incomplete."),
  ).toBeVisible();
});
test("original public design describes the combined product", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Know what's working.*Know what to do next/ })).toBeVisible();
  await expect(page.locator(".metrico-hero-description")).toContainText("margins, refunds and stock automatically");
  await expect(page.locator(".metrico-hero-description")).toContainText("connected advertising");
  await page.goto("/features");
  await expect(page.getByRole("heading", { name: "Sales, refunds and product health" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("optional storefront analytics enables through Shopify without advertising setup", async ({ page }) => {
  await setup(page);
  await page.goto("/app/integrations");
  await expect(page.getByRole("heading", { name: "Connections", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Enable tracking", exact: true }).click();
  await expect(page.getByText("Metrico Pixel is installed. Storefront events will appear after eligible customer activity is received.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Metrico Pixel connection" }).getByText("Storefront tracking is enabled. Events appear after permitted customer activity.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Enable tracking", exact: true })).toHaveCount(0);
});
