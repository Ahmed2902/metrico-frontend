import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";

const scope = "/v1/stores/store_test_1";
const ORDER = "A variant setting beats its product setting, which beats the store default. Each field is resolved on its own.";
const defaults = (over: Record<string, unknown> = {}) => ({ leadTimeDays: 14, safetyBufferDays: 7, supplierName: null, lowStockThreshold: 10, merchantConfirmed: false, reviewedAt: null, ...over });
const override = (id: string, over: Record<string, unknown> = {}) => ({ id, scope: "PRODUCT", productId: "p1", variantId: null, productTitle: "Linen shirt", variantTitle: null, leadTimeDays: 21, safetyBufferDays: null, supplierName: "Acme Textiles", updatedAt: "2026-12-04T10:00:00.000Z", ...over });
const planning = (d = defaults(), overrides: unknown[] = []) => ({ defaults: d, overrides, resolutionOrder: ORDER });
const resolved = <T,>(value: T, source: string, merchantConfirmed = true) => ({ value, source, merchantConfirmed });
const inventoryList = { contractVersion: "1", summary: { variants: 1, byState: { KNOWN: 1, UNTRACKED: 0, NO_COUNTED_LOCATION: 0 }, known: { variants: 1, available: 9, onHand: 12, committed: 3, incoming: 0, oversoldVariants: 0 }, locationsNeedingReview: 0 }, locations: [], items: [{ variantId: "v1", product: { id: "p1", title: "Linen shirt", status: "ACTIVE" }, variant: { title: "Default Title", displayName: "Linen shirt", sku: "SKU-1" }, tracked: true, stock: { state: "KNOWN", reason: null, counted: { onHand: 12, available: 9, committed: 3, incoming: 0 }, excluded: null, oversold: false, locationsCounted: 1, lastUpdatedAt: null }, byLocation: [] }], pagination: { page: 1, limit: 25, total: 1 }, notes: [] };
const inventoryDetail = { ...inventoryList.items[0], contractVersion: "1", range: { from: "2026-12-01", to: "2026-12-04", timezone: "UTC", days: 4 }, history: { state: "AVAILABLE", note: "n", days: [] }, locations: [], notes: [] };
const demandList = { contractVersion: "1", range: { from: "2026-09-07", to: "2026-12-05", timezone: "UTC", windows: [7, 28, 90] }, courier: { connected: false, mode: "NO_COURIER", note: "n" }, seasonality: { label: "l", items: [] }, items: [], pagination: { page: 1, limit: 25, total: 0 }, notes: [] };

async function open(page: Page, routes: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/inventory`]: { json: inventoryList }, [`GET ${scope}/inventory/demand`]: { json: demandList }, [`GET ${scope}/inventory/planning`]: { json: planning() }, [`GET ${scope}/inventory/planning/history`]: { json: { total: 0, page: 1, limit: 10, items: [] } }, ...(routes as Record<string, never>) });
  await page.goto("/app/products?tab=inventory");
  await page.getByLabel("Demo scenario").selectOption("live");
  await expect(page.getByTestId("planning-live")).toBeVisible();
}

test("starting values are shown as not set by you until the merchant saves", async ({ page }) => {
  await open(page);
  const f = page.getByTestId("planning-defaults");
  await expect(f).toContainText("Not set by you yet");
  await expect(page.getByTestId("planning-starting")).toContainText("Metrico starting values (14 days lead time, 7 days safety buffer), not your supplier terms");
  await expect(f.getByLabel("Store lead time days")).toHaveValue("14");
  await expect(f).toContainText("Reorder cover = lead time plus safety buffer: 21 days of sales");
  await expect(page.getByTestId("planning-overrides")).toContainText("Every product follows the store default");
});

test("saving the defaults sends the whole body, then shows them as set by you", async ({ page }) => {
  const bodies: unknown[] = [];
  let saved = false;
  await open(page, {
    [`GET ${scope}/inventory/planning`]: () => ({ json: planning(saved ? defaults({ leadTimeDays: 10, safetyBufferDays: 5, supplierName: "Acme", merchantConfirmed: true, reviewedAt: "2026-12-06T09:00:00.000Z" }) : defaults()) }),
    [`PATCH ${scope}/intelligence/settings/inventory-planning`]: (r: { postData(): string | null }) => { bodies.push(JSON.parse(r.postData() ?? "{}")); saved = true; return { json: { inventoryRestockLeadTimeDays: 10, inventoryLowStockThreshold: 10, inventorySafetyBufferDays: 5, inventoryDefaultSupplier: "Acme" } }; },
  });
  const f = page.getByTestId("planning-defaults");
  await f.getByLabel("Store lead time days").fill("10");
  await f.getByLabel("Store safety buffer days").fill("5");
  await f.getByLabel("Default supplier").fill("Acme");
  await f.getByRole("button", { name: "Save defaults" }).click();
  await expect.poll(() => bodies.length).toBe(1);
  expect(bodies[0]).toEqual({ restockLeadTimeDays: 10, lowStockThreshold: 10, safetyBufferDays: 5, supplierName: "Acme" });
  await expect(f).toContainText("Set by you");
  await expect(page.getByTestId("planning-starting")).toHaveCount(0);
  await expect(f.getByLabel("Store lead time days")).toHaveValue("10");
});

test("days must be whole numbers from 0 to 365, and nothing is sent when they are not", async ({ page }) => {
  const bodies: unknown[] = [];
  await open(page, { [`PATCH ${scope}/intelligence/settings/inventory-planning`]: (r: { postData(): string | null }) => { bodies.push(r.postData()); return { json: {} }; } });
  const f = page.getByTestId("planning-defaults");
  await f.getByLabel("Store lead time days").fill("1.5");
  await f.getByLabel("Store safety buffer days").fill("400");
  await f.getByRole("button", { name: "Save defaults" }).click();
  await expect(page.getByTestId("planning-errors")).toContainText("Lead time must be a whole number of days from 0 to 365.");
  await expect(page.getByTestId("planning-errors")).toContainText("Safety buffer must be 365 days or fewer.");
  expect(bodies).toHaveLength(0);
});

test("a 403 turns the form read-only with a plain message", async ({ page }) => {
  await open(page, { [`PATCH ${scope}/intelligence/settings/inventory-planning`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } } });
  await page.getByTestId("planning-defaults").getByRole("button", { name: "Save defaults" }).click();
  await expect(page.getByTestId("planning-notice")).toContainText("Only owners and admins");
  await expect(page.getByLabel("Store lead time days")).toBeDisabled();
});

test("overrides list what each product or variant sets and what it leaves to the level above, and can be removed", async ({ page }) => {
  const deleted: string[] = [];
  let gone = false;
  await open(page, {
    [`GET ${scope}/inventory/planning`]: () => ({ json: planning(defaults({ merchantConfirmed: true }), gone ? [] : [override("o1"), override("o2", { scope: "VARIANT", variantId: "v1", variantTitle: "Large", leadTimeDays: null, supplierName: null, safetyBufferDays: 3 })]) }),
    [`DELETE ${scope}/inventory/planning/overrides/o1`]: () => { deleted.push("o1"); gone = true; return { json: { removed: true } }; },
  });
  const o1 = page.getByTestId("override-o1");
  await expect(o1).toContainText("Linen shirt");
  await expect(o1).toContainText("Lead time 21 days · Supplier Acme Textiles");
  await expect(o1).toContainText("Anything not listed follows the level above");
  await expect(page.getByTestId("override-o2")).toContainText("Safety buffer 3 days");
  await expect(page.getByTestId("override-o2")).not.toContainText("Lead time");
  await o1.getByRole("button", { name: /Remove override for Linen shirt/ }).click();
  await expect.poll(() => deleted.length).toBe(1);
  await expect(page.getByTestId("planning-overrides")).toContainText("None. Every product follows the store default");
});

test("history is loaded on request and says what changed", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/planning/history`]: { json: { total: 2, page: 1, limit: 10, items: [
    { id: "h1", scope: "PRODUCT", productId: "p1", variantId: null, before: null, after: { leadTimeDays: 21, safetyBufferDays: null, supplierName: "Acme" }, changedByUserId: "abcdef12-0000", changedAt: "2026-12-04T10:00:00.000Z" },
    { id: "h2", scope: "STORE", productId: null, variantId: null, before: { leadTimeDays: 14 }, after: { leadTimeDays: 10 }, changedByUserId: null, changedAt: "2026-12-03T10:00:00.000Z" },
  ] } } });
  await expect(page.getByTestId("planning-history").getByRole("table")).toHaveCount(0);
  await page.getByRole("button", { name: "Show history" }).click();
  const t = page.getByRole("table", { name: "Planning history" });
  await expect(t.getByRole("row", { name: /Product/ })).toContainText("Lead time: 21 days · Safety buffer: follows the level above · Supplier: Acme");
  await expect(t.getByRole("row", { name: /Store default/ })).toContainText("Lead time: 14 days");
  await expect(t.getByRole("row", { name: /Store default/ })).toContainText("Not recorded");
});

test("a variant panel shows where each value comes from and lets an admin set its own numbers", async ({ page }) => {
  const puts: unknown[] = [];
  let own = false;
  await open(page, {
    [`GET ${scope}/inventory/v1`]: { json: inventoryDetail },
    [`GET ${scope}/inventory/planning/variants/v1`]: () => ({ json: { variantId: "v1", productId: "p1", productTitle: "Linen shirt", variantTitle: null, resolutionOrder: ORDER, planning: { leadTimeDays: resolved(own ? 9 : 21, own ? "VARIANT" : "PRODUCT"), safetyBufferDays: resolved(7, "STORE", false), supplierName: resolved(null, "NONE", false), coverDays: own ? 16 : 28 } } }),
    [`PUT ${scope}/inventory/planning/overrides`]: (r: { postData(): string | null }) => { puts.push(JSON.parse(r.postData() ?? "{}")); own = true; return { json: { override: { leadTimeDays: 9, safetyBufferDays: null, supplierName: null }, changed: true, cleared: false } }; },
  });
  await page.getByTestId("variant-v1").click();
  const v = page.getByTestId("variant-planning");
  await expect(v.locator("[data-source='PRODUCT']")).toContainText("From its product");
  await expect(v.locator("[data-source='STORE']")).toContainText("Store default");
  await expect(v.locator("[data-source='STORE']")).toContainText("Not set by you yet");
  await expect(v.locator("[data-source='NONE']")).toContainText("None set");
  await expect(v).toContainText("28 days of sales");
  await v.getByRole("button", { name: /Set this variant/ }).click();
  const f = page.getByTestId("variant-planning-form");
  await f.getByLabel("Variant lead time days").fill("9");
  await f.getByRole("button", { name: "Save" }).click();
  await expect.poll(() => puts.length).toBe(1);
  expect(puts[0]).toEqual({ variantId: "v1", leadTimeDays: 9, safetyBufferDays: null, supplierName: null });
  await expect(v.locator("[data-source='VARIANT']")).toContainText("Set for this variant");
  await expect(v).toContainText("16 days of sales");
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/inventory`]: { json: inventoryList }, [`GET ${scope}/inventory/demand`]: { json: demandList }, [`GET ${scope}/inventory/planning`]: () => (fail ? { status: 500, json: { message: "Could not read planning", code: "INTERNAL" } } : { json: planning() }) });
  await page.goto("/app/products?tab=inventory");
  await page.getByLabel("Demo scenario").selectOption("live");
  await expect(page.getByText("Could not load lead times")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).last().click();
  await expect(page.getByTestId("planning-live")).toBeVisible();
});
