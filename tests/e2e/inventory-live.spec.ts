import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { servePictures } from "./helpers/pictures";

const scope = "/v1/stores/store_test_1";
const q = (over: Partial<Record<"onHand" | "available" | "committed" | "incoming", number>> = {}) => ({ onHand: 12, available: 9, committed: 3, incoming: 5, ...over });
const loc = (id: string, name: string, counts: boolean, source: string, needsReview = false) => ({ id, name, counts, source, needsReview, reason: needsReview ? "Shopify does not say whether this location fulfils online orders and you have not chosen. It is not counted until you do." : counts ? "Shopify says this location fulfils online orders." : "You chose not to count this location." });
const stock = (over: Record<string, unknown> = {}) => ({ state: "KNOWN", reason: null, counted: q(), excluded: null, oversold: false, locationsCounted: 1, lastUpdatedAt: "2026-12-05T20:00:00.000Z", ...over });
const item = (id: string, title: string, over: Record<string, unknown> = {}) => ({
  variantId: id, product: { id: `p-${id}`, title, status: "ACTIVE", imageUrl: title === "Linen shirt" ? "https://cdn.example.test/linen.jpg" : null }, variant: { title: "Default Title", displayName: title, sku: `SKU-${id}` }, tracked: true,
  stock: stock(), byLocation: [{ locationId: "l1", name: "Warehouse", counted: true, ...q() }, { locationId: "l2", name: "Pop-up", counted: false, ...q({ onHand: 4, available: 4, committed: 0, incoming: 0 }) }], ...over,
});
const LOCS = [loc("l1", "Warehouse", true, "SHOPIFY"), loc("l2", "Pop-up", false, "UNDECIDED", true)];
const list = (items: unknown[], over: Record<string, unknown> = {}) => ({
  contractVersion: "1",
  summary: { variants: 4, byState: { KNOWN: 2, UNTRACKED: 1, NO_COUNTED_LOCATION: 1 }, known: { variants: 2, available: 4, onHand: 20, committed: 6, incoming: 5, oversoldVariants: 1 }, locationsNeedingReview: 1 },
  locations: LOCS, items, pagination: { page: 1, limit: 25, total: items.length }, notes: ["A variant Shopify does not track has no stock count: it is Unknown, never 0."], ...over,
});
const ITEMS = [
  item("v1", "Linen shirt", { stock: stock({ excluded: q({ onHand: 4, available: 4, committed: 0, incoming: 0 }) }) }),
  item("v2", "Canvas tote", { stock: stock({ counted: q({ onHand: 2, available: -3, committed: 5, incoming: 0 }), oversold: true }) }),
  item("v3", "Gift card", { tracked: false, byLocation: [], stock: stock({ state: "UNTRACKED", reason: "Shopify does not track inventory for this variant, so there is no stock count.", counted: null, locationsCounted: 0, lastUpdatedAt: null }) }),
  item("v4", "Pop-up mug", { stock: stock({ state: "NO_COUNTED_LOCATION", reason: "Its stock is only at locations that are not counted.", counted: null, excluded: q({ onHand: 7, available: 7, committed: 0, incoming: 0 }), locationsCounted: 0, lastUpdatedAt: null }) }),
  item("v5", "Sold out sock", { stock: stock({ counted: q({ onHand: 0, available: 0, committed: 0, incoming: 0 }) }) }),
];
const history = (days: unknown[]) => ({ state: "AVAILABLE", note: "Stock at the end of each store-local day, carried forward from the last observation. A day before the first observation is Unknown.", days });
const day = (date: string, available: number | null) => (available === null ? { date, onHand: null, available: null, committed: null, incoming: null, locationsObserved: 0 } : { date, onHand: available + 3, available, committed: 3, incoming: 0, locationsObserved: 1 });
const detail = (id: string, title: string, days: unknown[], over: Record<string, unknown> = {}) => ({ ...item(id, title), contractVersion: "1", range: { from: "2026-12-01", to: "2026-12-04", timezone: "America/New_York", days: 4 }, history: history(days), locations: LOCS, notes: ["Quantities are units."], ...over });

async function open(page: Page, routes: Record<string, unknown> = {}) {
  await setupApproved(page, { [`GET ${scope}/inventory`]: { json: list(ITEMS) }, ...(routes as Record<string, never>) });
  await page.goto("/app/products?tab=inventory");
  await goLive(page);
  await expect(page.getByTestId("inventory-live")).toBeVisible();
}

test("stock shows real counts, Unknown with a reason for untracked and uncounted, a real 0 as 0, and oversold as a warning", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const table = page.getByRole("table", { name: "Stock by variant" });
  await expect(table.getByRole("row", { name: /Linen shirt/ })).toContainText("9");
  await expect(table.getByRole("row", { name: /Linen shirt/ })).toContainText("Also 4 on hand");
  await expect(table.getByRole("row", { name: /Canvas tote/ })).toContainText("-3");
  await expect(table.getByRole("row", { name: /Canvas tote/ })).toContainText("Oversold");
  const gift = table.getByRole("row", { name: /Gift card/ });
  await expect(gift).toContainText("Unknown");
  await expect(gift).toContainText("Not tracked by Shopify");
  await expect(gift.locator(".mx-unknown").first()).toHaveAttribute("title", /does not track inventory/);
  await expect(table.getByRole("row", { name: /Pop-up mug/ })).toContainText("No counted location");
  await expect(table.getByRole("row", { name: /Pop-up mug/ })).toContainText("Also 7 on hand");
  const zero = table.getByRole("row", { name: /Sold out sock/ });
  await expect(zero.getByRole("cell").nth(1)).toHaveText("0");
  await expect(zero).not.toContainText("Unknown");
});

test("the summary adds counted stock only and says how many variants are Unknown", async ({ page }) => {
  await open(page);
  const s = page.getByTestId("inventory-summary");
  await expect(s).toContainText("2 counted · 1 not tracked · 1 no counted location");
  await expect(s).toContainText("Oversold variants");
});

test("a location that needs review prompts the merchant, and choosing saves and refetches", async ({ page }) => {
  const patches: unknown[] = [];
  let chosen = false;
  await open(page, {
    [`GET ${scope}/inventory`]: () => ({ json: list(ITEMS, chosen ? { locations: [LOCS[0], loc("l2", "Pop-up", true, "MERCHANT")], summary: { ...list([]).summary, locationsNeedingReview: 0 } } : {}) }),
    [`PATCH ${scope}/inventory/locations/l2`]: (r: { postData(): string | null }) => { patches.push(JSON.parse(r.postData() ?? "{}")); chosen = true; return { json: { contractVersion: "1", locations: [LOCS[0], loc("l2", "Pop-up", true, "MERCHANT")], notes: [] } }; },
  });
  await expect(page.getByTestId("locations-review")).toContainText("Metrico does not guess");
  await expect(page.getByTestId("location-l2")).toContainText("Needs your choice");
  await page.getByLabel("Count Pop-up").selectOption("yes");
  await expect.poll(() => patches.length).toBe(1);
  expect(patches[0]).toEqual({ countsTowardStock: true });
  await expect(page.getByTestId("locations-notice")).toContainText("now counts");
  await expect(page.getByTestId("locations-review")).toHaveCount(0);
  await expect(page.getByTestId("location-l2")).toContainText("Your choice");
});

test("a 403 on saving turns the locations read-only with a plain message", async ({ page }) => {
  await open(page, { [`PATCH ${scope}/inventory/locations/l2`]: { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } } });
  await page.getByLabel("Count Pop-up").selectOption("no");
  await expect(page.getByTestId("locations-notice")).toContainText("Only owners and admins");
  await expect(page.getByLabel("Count Pop-up")).toBeDisabled();
});

test("filters, search, sort and paging go to the server", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/inventory`]: (r: { url(): string }) => { urls.push(r.url()); return { json: list(ITEMS, { pagination: { page: 1, limit: 25, total: 60 } }) }; } });
  await page.getByLabel("Stock status").selectOption("UNTRACKED");
  await expect.poll(() => urls.some((u) => u.includes("state=UNTRACKED"))).toBe(true);
  await page.getByLabel("Sort stock").selectOption("available_asc");
  await expect.poll(() => urls.some((u) => u.includes("sort=available_asc"))).toBe(true);
  await page.getByLabel("Search inventory").fill("tote");
  await page.getByLabel("Search inventory").press("Enter");
  await expect.poll(() => urls.some((u) => u.includes("search=tote"))).toBe(true);
  await page.getByTestId("inventory-pager").getByRole("button", { name: "Next" }).click();
  await expect.poll(() => urls.some((u) => u.includes("page=2"))).toBe(true);
});

test("a variant opens a panel with every field, per-location stock, the oversold warning and a history with gaps", async ({ page }) => {
  await open(page, {
    [`GET ${scope}/inventory/v2`]: { json: detail("v2", "Canvas tote", [day("2026-12-01", null), day("2026-12-02", 4), day("2026-12-03", 0), day("2026-12-04", -3)], { stock: stock({ counted: q({ onHand: 2, available: -3, committed: 5, incoming: 0 }), oversold: true }) }) },
  });
  await page.getByTestId("variant-v2").click();
  const d = page.getByTestId("variant-drawer");
  await expect(d).toBeVisible();
  await expect(d).toContainText("SKU-v2");
  await expect(d.getByTestId("oversold-warning")).toContainText("Oversold by 3");
  await expect(d.getByTestId("variant-stock")).toContainText("Counted locations");
  const locs = d.getByRole("table", { name: "Stock by location" });
  await expect(locs.getByRole("row", { name: /Pop-up/ })).toContainText("Not counted");
  const h = d.getByTestId("stock-history");
  await expect(h.locator("[data-gap='unknown']")).toHaveCount(1);
  await expect(h.locator("[data-has-data='true']")).toHaveCount(3);
  await expect(d.getByTestId("history-summary")).toContainText("3 of 4 days have a stock figure. 2 of them had nothing available.");
  await d.getByText("Every day").click();
  await expect(d.getByRole("table", { name: "Stock by day" }).getByRole("row", { name: /Dec 1/ })).toContainText("Unknown");
  await expect(d.getByTestId("variant-location-rules")).toContainText("Needs your choice");
});

test("an untracked variant says the reason and has no history", async ({ page }) => {
  await open(page, { [`GET ${scope}/inventory/v3`]: { json: { ...detail("v3", "Gift card", [], { tracked: false, byLocation: [], stock: ITEMS[2]!.stock }), history: { state: "UNTRACKED", note: "Shopify does not track inventory for this variant, so there is no history.", days: [] } } } });
  await page.getByTestId("variant-v3").click();
  const d = page.getByTestId("variant-drawer");
  await expect(d.getByTestId("stock-reason")).toContainText(/^Shopify does not track inventory/);
  await expect(d.getByTestId("variant-locations")).toContainText("nothing to break down");
  await expect(d.getByTestId("variant-history")).toContainText("no history");
  await expect(d.getByTestId("stock-history")).toHaveCount(0);
});

test("a failed load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/inventory`]: () => (fail ? { status: 500, json: { message: "Could not read stock", code: "INTERNAL" } } : { json: list(ITEMS) }) });
  await page.goto("/app/products?tab=inventory");
  await goLive(page);
  await expect(page.getByText("Could not load inventory")).toBeVisible();
  fail = false;
  await page.locator(".mx-empty", { hasText: "Could not load inventory" }).getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("inventory-live")).toBeVisible();
});

test("the demo inventory is the same section, on the server's demo store", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/products?tab=inventory");
  await expect(page.getByTestId("products-screen")).toBeVisible();
  await expect(page.getByTestId("inventory-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
});

test("products show their Shopify picture, and a neutral placeholder when there is none", async ({ page }) => {
  await servePictures(page, "cdn.example.test");
  await open(page);
  const table = page.getByRole("table", { name: "Stock by variant" });
  await expect(table.getByRole("row", { name: /Linen shirt/ }).locator("img")).toHaveAttribute("src", "https://cdn.example.test/linen.jpg");
  const tote = table.getByRole("row", { name: /Canvas tote/ });
  await expect(tote.locator("img")).toHaveCount(0);
  await expect(tote.getByRole("img", { name: "Canvas tote" })).toBeVisible();
  await expect(tote.locator("[data-product-image]")).toHaveCount(1);
});

test("the days for every product: the starting values are confirmed or changed, and products with their own are listed", async ({ page }) => {
  let confirmed = false, lead = 14; const sent: unknown[] = [];
  const override = { id: "o1", scope: "PRODUCT", productId: "p-v1", variantId: null, productTitle: "Linen shirt", variantTitle: null, leadTimeDays: 30, safetyBufferDays: null, supplierName: null, updatedAt: "2026-12-06T10:00:00.000Z" };
  const planning = () => ({ json: { defaults: { leadTimeDays: lead, safetyBufferDays: 7, supplierName: null, lowStockThreshold: 5, slowMovingDays: 90, merchantConfirmed: confirmed, reviewedAt: null }, overrides: [override], resolutionOrder: [] } });
  const save = (r: { postDataJSON(): { restockLeadTimeDays: number } }) => { const b = r.postDataJSON(); sent.push(b); confirmed = true; lead = b.restockLeadTimeDays; return { json: {} }; };
  await open(page, { [`GET ${scope}/inventory/planning`]: planning, [`PATCH ${scope}/intelligence/settings/inventory-planning`]: save });
  const card = page.getByTestId("store-lead-times");
  await expect(card.getByLabel("Days for stock to arrive")).toHaveValue("14");
  await expect(card).toContainText("Metrico's starting value, not confirmed by you");
  await expect(card.getByTestId("own-lead-times")).toContainText("Linen shirt");
  // The starting values can be right: saying so is enough.
  await card.getByRole("button", { name: "These are right" }).click();
  await expect.poll(() => sent).toEqual([{ restockLeadTimeDays: 14, safetyBufferDays: 7, lowStockThreshold: 5 }]);
  await expect(card).toContainText("Your store default");
  await expect(card.getByRole("button", { name: "Save days" })).toBeDisabled();
  await card.getByLabel("Days for stock to arrive").fill("25");
  await card.getByRole("button", { name: "Save days" }).click();
  await expect.poll(() => sent.length).toBe(2);
  await expect(card.getByLabel("Days for stock to arrive")).toHaveValue("25");
  await expect(card.getByRole("status")).toContainText("Saved.");
});
