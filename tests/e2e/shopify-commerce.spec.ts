import { expect, test } from "@playwright/test";
import {
  installSignedInApiMock,
  testSession,
  testStore,
} from "./helpers/mock-api";
test.setTimeout(60_000);
const metric = {
  gross: 10000,
  discounts: 1200,
  refunds: 300,
  net: 8500,
  units: 85,
  orders: 60,
};
const snapshot = {
  version: 1,
  generatedAt: "2026-10-18T11:00:00Z",
  currency: "EGP",
  timezone: "Africa/Cairo",
  days: 7,
  window: {
    from: "2026-10-11",
    to: "2026-10-17",
    previousFrom: "2026-10-04",
    previousTo: "2026-10-10",
  },
  readiness: {
    complete: true,
    reason: null,
    evaluatedOrders: 300,
    evaluatedVariants: 2,
    historyFrom: "2026-07-20",
    limitations: [],
  },
  current: metric,
  comparison: { ...metric, net: 10000 },
  change: -1500,
  unpaidOrders: 3,
  products: [
    {
      id: "product-1",
      title: "Everyday T-shirt",
      current: metric,
      comparison: { ...metric, net: 10000 },
      change: -1500,
      quantityEffect: -1200,
      priceMixEffect: -300,
    },
  ],
  variants: [
    {
      id: "variant-1",
      productId: "product-1",
      title: "Black / Medium",
      productTitle: "Everyday T-shirt",
      active: true,
      tracked: true,
      backorders: false,
      availableForSale: false,
      available: 0,
      observedSince: null,
      freshAt: "2026-10-18",
      inStockDays: 0,
      historyDays: 0,
      sold28: 45,
      daysCover: null,
      coverage: "FRESH",
      slow: false,
      soldShare: 0.68,
    },
  ],
  pairs: [
    {
      a: "product-1",
      b: "product-2",
      aTitle: "Everyday T-shirt",
      bTitle: "Canvas tote",
      orders: 24,
      baskets: 300,
      confidence: 0.24,
      lift: 2.4,
    },
  ],
  refundCohorts: [
    {
      productId: "product-1",
      title: "Everyday T-shirt",
      currentUnits: 80,
      currentRefunded: 12,
      previousUnits: 78,
      previousRefunded: 4,
      currentRate: 0.15,
      previousRate: 4 / 78,
    },
  ],
  basketCoverage: { orders: 300, skippedLargeBaskets: 0 },
  findings: [
    {
      key: "availability:variant-1",
      category: "AVAILABILITY",
      severity: "HIGH",
      title: "Everyday T-shirt / Medium: unavailable stock",
      summary: "A leading variant has no available tracked stock.",
      action: "Check variant availability in Shopify.",
      productId: "product-1",
      evidence: { available: 0, sold28: 45 },
      limitations: ["No historical stockout duration is inferred."],
      state: "OPEN",
    },
  ],
  methodology: ["Shopify paid product sales exclude shipping and tax."],
};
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
test("commerce home works without advertising and does not request ad endpoints", async ({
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
  await page.goto("/app/overview");
  await expect(
    page.getByRole("heading", { name: "Your store, understood." }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Net product sales" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Marketing", exact: true, includeHidden: true }),
  ).toHaveCount(1);
  await expect(page.getByText("1 open finding")).toBeVisible();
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
  await page.goto("/app/intelligence");
  await expect(
    page.getByRole("heading", { name: /Medium: unavailable stock/ }),
  ).toBeVisible();
  await page.getByText("Inspect evidence", { exact: true }).click();
  await expect(
    page.getByText("No historical stockout duration is inferred."),
  ).toBeVisible();
  await page.getByLabel(/Review state for/).selectOption("REVIEWED");
  await expect(
    page.getByRole("heading", { name: "No findings in this view" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Finding status", exact: true })
    .selectOption("REVIEWED");
  await expect(
    page.getByRole("heading", { name: /Medium: unavailable stock/ }),
  ).toBeVisible();
});
test("inventory has automatic coverage and no supplier forms", async ({
  page,
}) => {
  await setup(page);
  await page.goto("/app/inventory");
  await expect(
    page.getByRole("heading", { name: "Keep the right variants available." }),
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
    page.getByRole("heading", { name: "See the cost of the offer." }),
  ).toBeVisible();
  await page.goto("/app/intelligence/opportunities");
  await expect(page.getByText("2.40×")).toBeVisible();
  await page.goto("/app/reports");
  await page.getByText("Week of 2026-10-05").click();
  await expect(
    page.getByText(/This stored brief does not silently update/),
  ).toBeVisible();
});
test("incomplete data is not presented as an absence of problems", async ({
  page,
}) => {
  await setup(page, true);
  await page.goto("/app/overview");
  await expect(
    page.getByText("Findings are waiting for complete evidence."),
  ).toBeVisible();
  await expect(
    page.getByText("Initial order synchronization is incomplete."),
  ).toBeVisible();
});
test("public site states the Shopify-only product and clearly labels examples", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: /Know what changed\.\s*Find your next move\./,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Illustrative example", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "No spreadsheets. No supplier setup. No advertising accounts.",
    ),
  ).toBeVisible();
  await page.goto("/pricing");
  await expect(
    page.getByText("Server-side purchase delivery", { exact: true }),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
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
