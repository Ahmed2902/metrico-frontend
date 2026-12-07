import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const F1 = "fnd_00000000000000000000000000000001";
const finding = (id: string, over: Record<string, unknown> = {}) => ({
  kind: "FINDING", id, area: "PRODUCTS", ruleId: "inventory_stockout_before_restock", category: "STOCK", severity: "HIGH", subject: { type: "VARIANT", id: "v1", name: "Linen shirt" },
  title: "Linen shirt runs out before a restock arrives", why: "Stock covers 4 days of sales.", impact: { amount: null, currency: null, state: "UNKNOWN", score: 0.5 },
  confidence: { level: "MEDIUM", score: 0.6, limitations: [] }, nextCheck: "Check your supplier lead time.",
  freshness: { observationStart: "2026-11-06", observationEnd: "2026-12-05", comparisonStart: null, comparisonEnd: null, evaluatedAt: "2026-12-06T02:00:00Z" }, courierMode: "none",
  firstSeenAt: "2026-12-01T00:00:00Z", lastSeenAt: "2026-12-06T02:00:00Z", status: "NEW", resolvedAt: null, seasonIds: [], rank: { impactScore: 0.5, boost: 0, score: 0.5, reasons: [] }, evidenceCount: 3, ...over,
});
const feed = (items: unknown[], generated = true) => ({ page: 1, pageSize: 50, total: items.length, items, counts: { NEW: items.length, SEEN: 0, DONE: 0, DISMISSED: 0, SNOOZED: 0, RESOLVED: 0 }, courierMode: "none", context: { goals: null, rules: [], seasons: [] }, generation: { status: generated ? "SUCCEEDED" : "PENDING", lastSucceededAt: generated ? "2026-12-06T02:00:00Z" : null } });

async function open(page: Page, handler: (url: string) => unknown) {
  const urls: string[] = [];
  await setupApproved(page, { [`GET ${scope}/findings`]: (r: { url(): string }) => { urls.push(r.url()); return { json: handler(r.url()) }; } } as never);
  await page.goto("/app/products?tab=recommendations");
  await goLive(page);
  return urls;
}

test("live Products recommendations are the Advisor's product findings, each linking to that finding", async ({ page }) => {
  const urls = await open(page, () => feed([finding(F1)]));
  const list = page.getByTestId("product-recommendations");
  await expect(list).toContainText("Linen shirt runs out before a restock arrives");
  await expect(list).toContainText("Check your supplier lead time.");
  await expect(list.getByRole("link", { name: "View evidence in the Advisor" })).toHaveAttribute("href", new RegExp(`/app/advisor\\?finding=${F1}`));
  await expect(list.getByRole("link", { name: "Open the forecast" })).toHaveAttribute("href", /forecast=v1/);
  expect(urls.some((u) => u.includes("area=PRODUCTS"))).toBe(true);
  // Nothing from the demo Advisor appears.
  await expect(page.getByText("Low stock risk")).toHaveCount(0);
});

test("no product findings is an empty state, and a first run that has not finished says it is checking", async ({ page }) => {
  await open(page, () => feed([]));
  await expect(page.getByText("No product recommendations")).toBeVisible();
});

test("before the first run finishes it says Checking your store", async ({ page }) => {
  await open(page, () => feed([], false));
  await expect(page.getByText("Checking your store")).toBeVisible();
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/findings`]: () => (fail ? { status: 500, json: { message: "Could not read findings", code: "INTERNAL" } } : { json: feed([finding(F1)]) }) } as never);
  await page.goto("/app/products?tab=recommendations");
  await goLive(page);
  await expect(page.getByText("Could not read findings")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("product-recommendations")).toBeVisible();
});
