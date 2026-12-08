import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Settings > Shipping source on real data: the source can be changed (owners and admins), from a date, and the page shows what the server saved. */
const scope = "/v1/stores/store_test_1";
const sum = { range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, currencyCode: "EGP", orders: 10, knownOrders: 10, unknownOrders: 0, charged: 600, knownCost: 500, totalCost: 500, profitLoss: 100, shippingLoss: 0, lossOrders: 0, bySource: {}, unknownByReason: {}, dataQuality: [], truncated: false };
const settingOf = (current: Record<string, unknown>, over: Record<string, unknown> = {}) => ({ confirmed: true, needsSetup: false, current, available: { SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true, COURIER: true }, recommended: "COURIER", history: [], ...over });

function api(opts: { role?: string; initial?: Record<string, unknown>; available?: Record<string, boolean>; fail?: { status: number; message: string } } = {}) {
  const puts: unknown[] = [];
  let current: Record<string, unknown> = opts.initial ?? { id: "r1", source: "SHOPIFY_SHIPPING_CHARGE", effectiveFrom: "2026-10-01T04:00:00.000Z", effectiveUntil: null };
  const routes: Record<string, (r: Request) => { status?: number; json: unknown }> = {
    "GET /v1/stores": () => ({ json: { stores: [{ ...testStore, ...(opts.role ? { role: opts.role } : {}) }] } }),
    [`GET ${scope}/costs/shipping/setting`]: () => ({ json: settingOf(current, opts.available ? { available: opts.available } : {}) }),
    [`GET ${scope}/costs/shipping/summary`]: () => ({ json: sum }),
    [`PUT ${scope}/costs/shipping/setting`]: (request) => {
      const body = request.postDataJSON() as Record<string, unknown>;
      puts.push(body);
      if (opts.fail) return { status: opts.fail.status, json: { message: opts.fail.message, code: "X" } };
      current = { id: "r2", ...body, ...(body.rates ? { rates: body.rates } : {}), effectiveUntil: null };
      return { json: settingOf(current) };
    },
  };
  return { routes, puts };
}
async function open(page: Page, a = api()) {
  await setupApproved(page, a.routes as never);
  await page.goto("/app/settings?tab=shipping");
  await goLive(page);
  await expect(page.getByTestId("shipping-live")).toBeVisible();
  return a;
}

test("changing to the Shopify shipping charge sends the source and the day it applies from, then shows what is in force", async ({ page }) => {
  const a = await open(page, api({ initial: { id: "r1", source: "COURIER", effectiveFrom: "2026-10-01T04:00:00.000Z", effectiveUntil: null } }));
  await expect(page.getByTestId("shipping-source")).toContainText("Courier fees (Bosta)");
  await page.locator('[data-source="SHOPIFY_SHIPPING_CHARGE"] input').check();
  await page.getByLabel("Shipping effective date").fill("2026-12-20");
  await expect(page.getByTestId("effective-note")).toContainText("Applies from 2026-12-20");
  await page.getByRole("button", { name: "Save shipping source" }).click();
  await expect(page.getByTestId("shipping-message")).toContainText("Shipping cost source changed to Shopify shipping charge. Applies from 2026-12-20");
  expect(a.puts).toEqual([{ source: "SHOPIFY_SHIPPING_CHARGE", effectiveFrom: "2026-12-20T05:00:00.000Z" }]);
  await expect(page.getByTestId("shipping-source")).toContainText("Shopify shipping charge");
});

test("the courier option is off until a courier is connected, and says so", async ({ page }) => {
  await open(page, api({ available: { SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true, COURIER: false } }));
  const courier = page.locator('[data-source="COURIER"]');
  await expect(courier).toContainText("Connect a courier to use this.");
  await expect(courier.locator("input")).toBeDisabled();
  await expect(courier).toContainText("Recommended");
});

test("a merchant rule needs a cost: an empty box is not 0; a flat cost is sent with the store currency", async ({ page }) => {
  const a = await open(page);
  await page.locator('[data-source="MERCHANT_RULE"] input').check();
  await page.getByRole("button", { name: "Save shipping source" }).click();
  await expect(page.getByTestId("shipping-form").getByRole("alert")).toContainText("Enter a flat shipping cost of 0 or more.");
  expect(a.puts).toHaveLength(0);
  await page.getByLabel("Flat shipping cost").fill("48");
  await page.getByLabel("Shipping effective date").fill("2026-12-20");
  await page.getByRole("button", { name: "Save shipping source" }).click();
  await expect(page.getByTestId("shipping-message")).toContainText("Merchant rule");
  expect(a.puts).toEqual([{ source: "MERCHANT_RULE", defaultAmount: 48, currencyCode: "USD", effectiveFrom: "2026-12-20T05:00:00.000Z" }]);
});

test("a rule per governorate sends only the governorates that were filled, with a cost for the rest", async ({ page }) => {
  const a = await open(page);
  await page.locator('[data-source="MERCHANT_RULE"] input').check();
  await page.getByRole("radio", { name: "Per governorate", exact: true }).check();
  await expect(page.getByTestId("shipping-regions").locator("input")).toHaveCount(27);
  await page.getByLabel("Flat shipping cost").fill("60");
  await page.getByLabel("Shipping cost for Giza").fill("abc");
  await page.getByRole("button", { name: "Save shipping source" }).click();
  await expect(page.getByTestId("shipping-form").getByRole("alert")).toContainText("Enter a cost of 0 or more for Giza.");
  expect(a.puts).toHaveLength(0);
  await page.getByLabel("Shipping cost for Giza").fill("45");
  await page.getByLabel("Shipping cost for Cairo").fill("40");
  await page.getByLabel("Shipping effective date").fill("2026-12-20");
  await page.getByRole("button", { name: "Save shipping source" }).click();
  await expect(page.getByTestId("shipping-message")).toBeVisible();
  expect(a.puts).toEqual([{ source: "MERCHANT_RULE", defaultAmount: 60, currencyCode: "USD", rates: [{ regionKey: "EG-C", amount: 40 }, { regionKey: "EG-GZ", amount: 45 }], effectiveFrom: "2026-12-20T05:00:00.000Z" }]);
});

test("a rule that is in force shows its governorate rates when the form opens", async ({ page }) => {
  await open(page, api({ initial: { id: "r1", source: "MERCHANT_RULE", defaultAmount: 60, rates: [{ regionKey: "EG-C", amount: 40 }], effectiveFrom: "2026-10-01T04:00:00.000Z", effectiveUntil: null } }));
  await expect(page.getByTestId("shipping-source")).toContainText("Merchant rule");
  await expect(page.getByLabel("Shipping cost for Cairo")).toHaveValue("40");
  await expect(page.getByLabel("Flat shipping cost")).toHaveValue("60");
});

test("a refusal is shown in the server's words and nothing is reported as saved", async ({ page }) => {
  await open(page, api({ fail: { status: 400, message: "A region can have only one rate" } }));
  await page.locator('[data-source="SHOPIFY_SHIPPING_CHARGE"] input').check();
  await page.locator('[data-source="MERCHANT_RULE"] input').check();
  await page.getByLabel("Flat shipping cost").fill("10");
  await page.getByRole("button", { name: "Save shipping source" }).click();
  await expect(page.getByTestId("shipping-form").getByRole("alert")).toContainText("A region can have only one rate");
  await expect(page.getByTestId("shipping-message")).toHaveCount(0);
});

test("an analyst can read the source but not change it", async ({ page }) => {
  await open(page, api({ role: "ANALYST" }));
  await expect(page.getByTestId("shipping-form")).toContainText("Only owners and admins can change where shipping cost comes from.");
  await expect(page.locator('[data-source="MERCHANT_RULE"] input')).toBeDisabled();
  await expect(page.getByRole("button", { name: "Save shipping source" })).toHaveCount(0);
});
