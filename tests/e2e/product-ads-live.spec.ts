import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { unifiedHome } from "./helpers/home-fixture";

const scope = "/v1/stores/store_test_1";
const nullable = <T,>(v: T | null) => v;
const reconciliation = (over: Record<string, unknown> = {}) => ({
  state: "KNOWN", totalSpend: 1000, mapped: { label: "Mapped", spend: 700, share: 0.7 },
  unmapped: { label: "Unmapped", spend: 300, share: 0.3, byReason: { shared: 150, ambiguous: 100, noMapping: 50 } }, reconciles: true, ...over,
});
const item = (id: string, title: string, over: { before?: number | null; after?: number | null; spend?: number | null; ads?: number; methods?: unknown[] } = {}) => ({
  product: { id, shopifyProductId: `gid-${id}`, title, status: "ACTIVE" },
  mapping: { confidence: 0.9, merchantConfirmed: true, exactMappedAdCount: over.ads ?? 2, limitations: [], evidence: [], mappedSpendByMethod: { current: over.methods ?? [{ method: "MANUAL", label: "Confirmed by the merchant", spend: 400, ads: 2 }, { method: "CATALOG", label: "Catalog or product set", spend: 150, ads: 1 }], comparison: [] } },
  current: {
    commerce: { evidenceAvailable: true, netProductRevenue: 5000, contributionBeforeAds: nullable(over.before === undefined ? 1200 : over.before), netUnits: 40, costCoverage: 1 },
    advertising: { evidenceAvailable: true, spend: over.spend === undefined ? 550 : over.spend, impressions: 1000, clicks: 50, providerConversions: 9, providerConversionValue: 900, byProvider: [] },
    storefront: { available: false, metrics: null }, inventory: { evidenceAvailable: true, available: 10, unitsPerDay: 1, daysCover: 10, state: "OK" },
    intelligence: { contributionAfterAds: nullable(over.after === undefined ? 650 : over.after), inventoryPressure: "LOW", inefficientPaidDemand: false, profitableDemand: true, confidence: "HIGH", limitations: [] },
  },
  comparison: { commerce: { netProductRevenue: null, contributionBeforeAds: null, netUnits: null }, advertising: { evidenceAvailable: true, spend: null, impressions: null, clicks: null, providerConversions: null, providerConversionValue: null, byProvider: [] }, storefront: { available: false, metrics: null }, intelligence: { contributionAfterAds: null } },
  change: { commerce: { netProductRevenue: null, netUnits: null, contributionBeforeAds: null }, advertising: { spend: null, impressions: null, clicks: null }, contributionAfterAds: null },
});
const list = (rec: unknown, items: unknown[]) => ({
  schemaVersion: "2.0", filters: { provider: "ALL", accountId: null, currency: null }, window: unifiedHome(true).window, currency: "EGP", truthModel: unifiedHome(true).truthModel,
  mappingPolicy: { minimumAutomaticConfidence: 0.85, merchantConfirmedOverridesAutomatic: true, exactSingleProductOnlyAffectsDirectEconomics: true, sharedAndAmbiguousSpendAllocated: false, pmaxSpendGuessedAcrossProducts: false },
  methodology: {},
  summary: { currency: "EGP", current: { evidenceAvailable: true, compatiblePaidSpend: 1000, exactMappedSpend: 700, sharedSpend: 150, unmappedSpend: 150, ambiguousObservedSpend: 100, mappingCoverage: 0.7, missingAccountIds: [], exactMappedSpendByProvider: [], ...(rec === undefined ? {} : { reconciliation: rec }) }, comparison: {}, change: {}, limitations: ["Platform conversions are not Shopify revenue."] },
  dataQuality: { unknownCurrencyAccountIds: [], totalAccountingAvailable: true }, items, pagination: { page: 1, limit: 50, total: items.length, totalPages: 1 },
});

async function openProducts(page: Page, response: () => { status?: number; json: unknown }, opts: { panel?: boolean } = {}) {
  await setupApproved(page, {
    [`GET ${scope}/analytics/unified/advertising`]: { json: unifiedHome(true) },
    [`GET ${scope}/analytics/product-ads/unified`]: response,
    [`GET ${scope}/costs/returns/products`]: { json: { range: { from: "2026-11-01", to: "2026-11-30", timezone: "UTC" }, basis: "DISCOUNTED_TOTAL_EX_TAX", orders: 0, products: [], returnLoss: { orders: 0, recognisedTotal: 0, pendingTotal: 0, ordersIncomplete: 0, ordersNotInspected: 0, converted: false }, unallocatedRefunds: 0, truncated: false } },
  });
  await page.goto("/app/products?tab=ads");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await goLive(page);
  if (opts.panel !== false) await expect(page.getByTestId("product-ads-live")).toBeVisible();
}

test("Product × Ads shows mapped and unmapped spend that add up, with the reasons and never spread over products", async ({ page }) => {
  await openProducts(page, () => ({ json: list(reconciliation(), [item("p1", "Linen shirt")]) }));
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const live = page.getByTestId("product-ads-live");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Total ad spend", { exact: true }) })).toContainText("EGP 1,000");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Mapped to a product", { exact: true }) })).toContainText("EGP 700");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Unmapped", { exact: true }) })).toContainText("never spread over products");
  await expect(live.getByTestId("unmapped-shared")).toHaveText("EGP 150");
  await expect(live.getByTestId("unmapped-ambiguous")).toHaveText("EGP 100");
  await expect(live.getByTestId("unmapped-noMapping")).toHaveText("EGP 50.00");
  await expect(live.getByTestId("reconciliation-problem")).toHaveCount(0);
  const row = live.getByRole("row", { name: /Linen shirt/ });
  await expect(row).toContainText("Confirmed by you: EGP 400 (2 ads)");
  await expect(row).toContainText("Catalog or product set: EGP 150 (1 ad)");
  await expect(row).toContainText("EGP 550");
  await expect(row).toContainText("EGP 1,200");
  await expect(row).toContainText("EGP 650");
});

test("when the split is unknown or does not add up nothing is split and it reads Unknown, not 0", async ({ page }) => {
  const unknown = reconciliation({ state: "UNKNOWN", totalSpend: null, mapped: { label: "Mapped", spend: null, share: null }, unmapped: { label: "Unmapped", spend: null, share: null, byReason: { shared: null, ambiguous: null, noMapping: null } }, reconciles: false });
  await openProducts(page, () => ({ json: list(unknown, []) }));
  const live = page.getByTestId("product-ads-live");
  await expect(live.getByTestId("reconciliation-problem")).toContainText("Total ad spend is not known");
  await expect(live.getByTestId("unmapped-shared")).toHaveText("Unknown");
  await expect(live.locator(".mx-kpi", { has: page.getByText("Mapped to a product", { exact: true }) })).toContainText("Unknown");
  await expect(live.getByText("No products with ad spend")).toBeVisible();
});

test("a split that does not reconcile is not shown even if the server sent parts", async ({ page }) => {
  await openProducts(page, () => ({ json: list(reconciliation({ state: "UNKNOWN", reconciles: false }), [item("p1", "Linen shirt")]) }));
  const live = page.getByTestId("product-ads-live");
  await expect(live.getByTestId("reconciliation-problem")).toContainText("do not add up");
  await expect(live.getByTestId("unmapped-shared")).toHaveText("Unknown");
});

test("unknown contribution says what to do and the cost basis is explained", async ({ page }) => {
  await openProducts(page, () => ({ json: list(reconciliation(), [item("p2", "Denim jacket", { before: null, after: null })]) }));
  const row = page.getByTestId("product-ads-live").getByRole("row", { name: /Denim jacket/ });
  await expect(row.getByText("Unknown")).toHaveCount(2);
  await expect(row).toContainText("Add costs");
  await expect(page.getByTestId("cost-basis-note")).toContainText("cost overrides, custom cost items and cost reversals are included");
});

test("an older server without the split says so, and the Performance tab is real data too, not preview", async ({ page }) => {
  await openProducts(page, () => ({ json: list(undefined, [item("p1", "Linen shirt")]) }));
  await expect(page.getByTestId("reconciliation-problem")).toContainText("does not send the mapped and unmapped split yet");
  // Performance reads the store's own cost model now: no preview badge, and it asks the server.
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  await expect(page.getByTestId("product-performance-live")).toBeVisible();
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await openProducts(page, () => (fail ? { status: 500, json: { message: "Could not read product ads", code: "INTERNAL" } } : { json: list(reconciliation(), [item("p1", "Linen shirt")]) }), { panel: false });
  await expect(page.getByText("Could not load Product × Ads")).toBeVisible();
  fail = false;
  await page.getByLabel("Ad spend by product").getByRole("button", { name: "Try again" }).click();
  await expect(page.getByLabel("Ad spend by product").getByRole("row", { name: /Linen shirt/ })).toBeVisible();
});

test("an unknown contribution says why: unread order lines or a rebuild, not always a missing cost", async ({ page }) => {
  const why = (id: string, title: string, code: string) => { const i = item(id, title, { before: null, after: null }); return { ...i, current: { ...i.current, commerce: { ...i.current.commerce, netProductRevenue: null, unknownReasons: { contributionBeforeAds: code }, unknownRevenueLines: 1 }, intelligence: { ...i.current.intelligence, unknownReasons: { contributionAfterAds: code } } } }; };
  await openProducts(page, () => ({ json: list(reconciliation(), [why("p1", "Linen shirt", "UNREADABLE_LINES"), why("p2", "Wool scarf", "RECALCULATING"), why("p3", "Silk scarf", "MISSING_COST")]) }));
  const rows = page.getByTestId("product-ads-live").getByRole("table").locator("tbody tr");
  await expect(rows.filter({ hasText: "Linen shirt" }).getByText("Order lines not readable")).toHaveCount(2);
  await expect(rows.filter({ hasText: "Wool scarf" }).getByText("Being recalculated")).toHaveCount(2);
  await expect(rows.filter({ hasText: "Wool scarf" })).not.toContainText("Add costs");
  await expect(rows.filter({ hasText: "Silk scarf" })).toContainText("Add costs");
});
