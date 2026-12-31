import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { servePictures } from "./helpers/pictures";

const scope = "/v1/stores/store_test_1";
const GOOD = "11111111-1111-4111-8111-111111111111", BROKEN = "22222222-2222-4222-8222-222222222222", NONE = "33333333-3333-4333-8333-333333333333";
const sum = (amount: number) => ({ amount, knownAmount: amount, state: "KNOWN", coverage: { known: 1, total: 1 } });
/** Named like the demo store's products, so a demo picture on a real store would show up here. */
const products = [[GOOD, "Silk tie"], [BROKEN, "Canvas tote"], [NONE, "Denim jacket"]];
const metrics = { range: { from: "2026-11-06", to: "2026-12-05" }, orders: 3, guestOrders: 0, newOrders: 3, returningOrders: 0, unknownOrders: 0, customers: 3, newCustomers: 3, returningCustomers: 0, unknownCustomers: 0, repeatRate: 0, ordersPerCustomer: 1,
  netRevenue: { total: sum(300), new: sum(300), returning: sum(0), unknown: sum(0) }, aov: { new: 100, returning: null }, daysToSecondOrder: { average: null, customers: 0 } };
const customers = {
  contractVersion: 1, range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "EGP", identity: { state: "CAPTURED", orders: 3, ordersWithCustomer: 3, guestOrders: 0, customersSeen: 3 },
  basis: { newOrReturning: "n", revenue: "r", contribution: "c" }, courier: { connected: false, mode: "NO_COURIER", note: "n" }, period: metrics, previous: null, cohorts: { maxMonths: 12, firstCohort: "2025-12", customersLeftOut: 0, items: [] },
  breakdowns: { channel: { groups: [], otherGroups: 0 }, firstProduct: { otherGroups: 0, groups: products.map(([key, label]) => ({ key, label, customers: 1, repeatRate: 0, revenuePerCustomer: 100, contributionPerCustomer: 40, revenue: sum(100), contribution: sum(40) })) } }, dataQuality: [],
};

/** Every product picture on the page that points at a file which did not load. */
const broken = (page: Page) => page.locator("img.mx-pimg, .product-thumbnail img").evaluateAll((els) => (els as HTMLImageElement[]).filter((i) => i.complete && !i.naturalWidth).map((i) => i.src));

test("a real store: a product's own Shopify picture is asked for, and one that is missing or does not load is the plain box, never a demo picture", async ({ page }) => {
  await servePictures(page, "cdn.example.com");
  await setupApproved(page, {
    [`GET ${scope}/customers`]: { json: customers },
    [`GET ${scope}/analytics/products/images`]: { json: { items: [{ productId: GOOD, imageUrl: "https://cdn.example.com/good.png" }, { productId: BROKEN, imageUrl: "https://cdn.example.com/gone.png" }, { productId: NONE, imageUrl: null }] } },
  });
  await page.goto("/app/customers");
  await goLive(page);
  const table = page.getByRole("table", { name: "New customers by first product" });
  await table.scrollIntoViewIfNeeded();
  await expect(table.getByRole("img", { name: "Silk tie" })).toHaveAttribute("src", "https://cdn.example.com/good.png");
  for (const name of ["Canvas tote", "Denim jacket"]) await expect(table.locator(`svg[aria-label="${name}"]`)).toBeVisible();
  await expect(page.locator('img[src*="/demo/products/"]')).toHaveCount(0);
});

test("the demo store: its products and ads have pictures on every page that shows them, and every file is there", async ({ page }) => {
  test.setTimeout(90_000);
  for (const name of ["silk-tie", "canvas-tote", "denim-jacket", "linen-shirt", "slim-fit-shirt", "rain-coat", "gift-box", "desk-lamp", "travel-bottle", "clearance-mug", "spare-bulbs"]) expect(existsSync(`public/demo/products/${name}.webp`), name).toBe(true);
  await setupApproved(page, {});
  await page.goto("/app/business?tab=products");
  const top = page.getByTestId("products-top");
  await expect(top.locator('img[src*="/demo/products/"]')).toHaveCount(5);
  await expect(top.locator("svg.mx-pimg")).toHaveCount(0);
  for (const path of ["/app/business?tab=customers", "/app/business?tab=stock", "/app/ads?tab=creatives"]) {
    await page.goto(path);
    await expect(page.locator('img[src*="/demo/products/"]').first(), path).toBeAttached({ timeout: 15_000 });
    await expect(page.locator("svg.mx-pimg"), path).toHaveCount(0);
    expect(await broken(page), path).toEqual([]);
  }
});
