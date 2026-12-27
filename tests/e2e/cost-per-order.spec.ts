import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { delivery, money, scope } from "./helpers/home-live-fixture";
import { testStore } from "./helpers/mock-api";

const comp = (over: Record<string, unknown> = {}) => ({ knownAmount: 0, unknownOrders: 0, perDeliveredOrder: 0, state: "KNOWN", ...over });
const totals = (over: Record<string, unknown> = {}) => ({
  orders: 100, deliveredOrders: 80,
  components: { shipping: comp({ knownAmount: 4000, perDeliveredOrder: 50 }), codFee: comp({ knownAmount: 400, perDeliveredOrder: 5 }), packaging: comp({ knownAmount: 800, perDeliveredOrder: 10 }), returnLoss: comp({ knownAmount: 800, perDeliveredOrder: 10 }) },
  knownTotal: 6000, value: 75, knownValue: 75, state: "KNOWN", missing: [], ...over,
});
const group = (key: string, label: string, over: Record<string, unknown> = {}) => ({ ...totals(), key, label, lowSample: false, ...over });
const partial = (over: Record<string, unknown> = {}) => totals({ state: "PARTIAL", value: null, knownValue: 61.25, knownTotal: 4900, missing: ["codFee", "returnLoss"], components: { shipping: comp({ knownAmount: 4000, perDeliveredOrder: 50 }), codFee: comp({ knownAmount: 100, unknownOrders: 7, perDeliveredOrder: null, state: "PARTIAL" }), packaging: comp({ knownAmount: 800, perDeliveredOrder: 10 }), returnLoss: comp({ knownAmount: 0, unknownOrders: 12, perDeliveredOrder: null, state: "PARTIAL" }) }, ...over });
const response = (over: Record<string, unknown> = {}) => ({
  range: { from: "2026-11-06", to: "2026-12-05", timezone: "UTC" }, currency: "USD", courier: { connected: false },
  basis: { formula: "cost per delivered order = (shipping + COD fees + packaging and other fulfilment + return loss) / delivered orders", delivered: "Assumed: Shopify says fulfilled. Connect a courier to confirm delivery.", deliveredBasis: "ASSUMED", packaging: "p", returnLoss: "r", unknown: "u" },
  total: totals(), byRegion: [group("EG-C", "Cairo"), group("EG-ALX", "Alexandria", { lowSample: true, deliveredOrders: 3, orders: 4 })], byProduct: [group("p1", "Linen shirt")],
  comparison: { range: { from: "2026-10-07", to: "2026-11-05" }, total: totals({ value: 81.5 }), change: { absolute: -6.5, percent: -8 } }, dataQuality: [], ...over,
});

/* The card sits inside the Delivery board, so the board's own reads must answer too. */
const boardReads = {
  [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
  [`GET ${scope}/shipments/right-now`]: { json: { courierConnected: false, checkedAt: "2026-12-05T09:00:00.000Z", basis: "SHOPIFY_FULFILMENT", note: "Connect a courier.", shopify: { unfulfilled: 0, partiallyFulfilled: 0, fulfilled: 40 } } },
  [`GET ${scope}/shipments/returns`]: { json: { courierConnected: false, note: "Connect a courier." } },
  [`GET ${scope}/business-performance/money`]: { json: money() },
  [`GET ${scope}/costs/payment-fees/gateways`]: { json: { gateways: [] } },
};

async function openDelivery(page: Page, answer: unknown, extra: Record<string, unknown> = {}) {
  await setupApproved(page, { ...boardReads, [`GET ${scope}/business-performance/cost-per-order`]: answer as never, ...extra } as never);
  await page.goto("/app/orders");
  await goLive(page);
  await page.goto("/app/orders?tab=delivery");
}
const card = (page: Page) => page.getByTestId("cost-per-order");

test("a fully known cost: the figure, Assumed delivery, each cost per order, regions and products, and the change", async ({ page }) => {
  await openDelivery(page, { json: response() });
  await expect(page.getByTestId("cpo-figure")).toHaveText("USD 75.00");
  await expect(page.getByTestId("cpo-figure")).toHaveAttribute("data-state", "KNOWN");
  await expect(card(page).getByText(/^(Assumed|Courier-confirmed)$/)).toHaveCount(0);
  await expect(page.getByTestId("cpo-basis")).toContainText("Assumed: Shopify says fulfilled");
  await expect(page.getByTestId("cpo-basis")).toContainText("80 of 100 orders counted as delivered");
  await expect(page.getByTestId("cpo-components").getByRole("row", { name: /Shipping/ })).toContainText("USD 50.00");
  await expect(page.getByTestId("cpo-components").getByRole("row", { name: /Return loss/ })).toContainText("USD 10.00");
  await expect(page.getByTestId("cpo-regions").getByRole("row", { name: /Cairo/ })).toContainText("USD 75.00");
  await expect(page.getByTestId("cpo-products").getByRole("row", { name: /Linen shirt/ })).toContainText("80 of 100");
  await expect(page.getByTestId("cpo-change")).toContainText("Down USD 6.50 (8%) from the previous period.");
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
});

test("a partial cost shows the known part as known so far, names what is missing, and never prints a missing cost as 0", async ({ page }) => {
  await openDelivery(page, { json: response({ total: partial() }) });
  await expect(page.getByTestId("cpo-figure")).toHaveText("USD 61.25 known so far");
  await expect(page.getByTestId("cpo-figure")).toHaveAttribute("data-state", "PARTIAL");
  await expect(page.getByTestId("cpo-missing")).toContainText("Not counted yet: COD fees, return loss.");
  const cod = page.getByTestId("cpo-components").locator('tr[data-component="codFee"]');
  await expect(cod).toContainText("Unknown");
  await expect(cod).toContainText("At least USD 100.00");
  await expect(cod).toContainText("Unknown for 7 orders");
  await expect(page.getByTestId("cpo-components").locator('tr[data-component="returnLoss"]')).toContainText("Unknown for 12 orders");
  await expect(page.getByTestId("cpo-components").locator('tr[data-component="returnLoss"]')).toContainText("Nothing known yet");
  await expect(page.getByTestId("cpo-components").locator('tr[data-component="returnLoss"]')).not.toContainText("USD 0");
  await expect(page.getByTestId("cpo-components").locator('tr[data-component="shipping"]')).toContainText("USD 50.00");
});

test("with no delivered order it says so, shows no figure and no cost table", async ({ page }) => {
  await openDelivery(page, { json: response({ total: totals({ state: "NO_DELIVERED_ORDERS", deliveredOrders: 0, value: null, knownValue: null }), comparison: null }) });
  await expect(page.getByTestId("cpo-figure")).toHaveText("No delivered orders yet");
  await expect(page.getByTestId("cpo-components")).toHaveCount(0);
  await expect(card(page)).not.toContainText("USD 0");
});

test("the delivery basis is explained in words, with no badge", async ({ page }) => {
  await openDelivery(page, { json: response({ courier: { connected: true }, basis: { ...response().basis, deliveredBasis: "COURIER_CONFIRMED", delivered: "Courier-confirmed: the courier says the parcel was delivered." } }) });
  await expect(page.getByTestId("cpo-basis")).toContainText("Courier-confirmed: the courier says");
  await expect(card(page).getByText("Courier-confirmed", { exact: true })).toHaveCount(0);
  await setupApproved(page, { ...boardReads, [`GET ${scope}/business-performance/cost-per-order`]: { json: response({ courier: { connected: true }, basis: { ...response().basis, deliveredBasis: "MIXED" } }) } } as never);
  await page.reload();
  await expect(card(page).getByText("Partly courier-confirmed", { exact: true })).toHaveCount(0);
});

test("a group with few delivered orders is tagged, and a partial group stays partial", async ({ page }) => {
  await openDelivery(page, { json: response({ byRegion: [group("EG-ALX", "Alexandria", { lowSample: true, deliveredOrders: 3, orders: 4 }), group("EG-UE", "Upper Egypt", partial({ key: "EG-UE", label: "Upper Egypt", lowSample: false })), group("EG-G", "Giza", { state: "NO_DELIVERED_ORDERS", deliveredOrders: 0, value: null, knownValue: null })] }) });
  const regions = page.getByTestId("cpo-regions");
  await expect(regions.getByRole("row", { name: /Alexandria/ })).toContainText("Few orders");
  await expect(regions.getByRole("row", { name: /Upper Egypt/ })).toContainText("USD 61.25 known so far");
  await expect(regions.getByRole("row", { name: /Upper Egypt/ })).toContainText("Not counted yet: COD fees, return loss");
  await expect(regions.getByRole("row", { name: /Giza/ })).toContainText("No delivered orders yet");
  await expect(regions.getByRole("row", { name: /Giza/ })).not.toContainText("USD 0");
});

test("when every partial row lacks the same costs, it is said once under the table", async ({ page }) => {
  await openDelivery(page, { json: response({ byRegion: [group("EG-C", "Cairo", partial({ key: "EG-C", label: "Cairo" })), group("EG-UE", "Upper Egypt", partial({ key: "EG-UE", label: "Upper Egypt" }))] }) });
  const regions = page.getByTestId("cpo-regions");
  await expect(regions.getByRole("row", { name: /Upper Egypt/ })).toContainText("USD 61.25 known so far");
  await expect(regions).not.toContainText("Not counted yet:");
  await expect(page.getByTestId("cpo-regions-gap")).toHaveText('Not counted yet in the figures marked “known so far”: COD fees, return loss.');
});

test("a change that cannot be worked out says so instead of showing 0 or a made-up change", async ({ page }) => {
  await openDelivery(page, { json: response({ comparison: { range: { from: "2026-10-07", to: "2026-11-05" }, total: partial(), change: null } }) });
  await expect(page.getByTestId("cpo-change")).toContainText("No change to show");
  await openDelivery(page, { json: response({ comparison: null }) });
  await expect(page.getByTestId("cpo-change")).toHaveCount(0);
});

test("a viewer sees Not available for your role and the cost is never asked for", async ({ page }) => {
  const asked: string[] = [];
  await openDelivery(page, (r: { url(): string }) => { asked.push(r.url()); return { json: response() }; }, { "GET /v1/stores": { json: { stores: [{ ...testStore, role: "VIEWER" }] } } });
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(page.getByTestId("cpo-figure")).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("a failed read says so in plain words, with no raw message, and Try again loads it", async ({ page }) => {
  let fail = true;
  await openDelivery(page, () => (fail ? { status: 500, json: { message: "ECONNRESET /v1/stores/x/business-performance", code: "INTERNAL" } } : { json: response() }));
  await expect(page.getByText("Could not load cost per delivered order")).toBeVisible();
  await expect(page.getByText("ECONNRESET")).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Try again" }).filter({ visible: true }).first().click();
  await expect(page.getByTestId("cpo-figure")).toHaveText("USD 75.00");
});

test("Money shows one line with the same figure and a link to the split on Delivery", async ({ page }) => {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/business-performance/cost-per-order`]: { json: response({ total: partial() }) } } as never);
  await page.goto("/app/money");
  await goLive(page);
  const line = page.getByTestId("cpo-money-line");
  await expect(line).toContainText("Cost per delivered order:");
  await expect(line).toContainText("USD 61.25 known so far");
  await expect(line).not.toContainText("Assumed");
  await expect(line.getByRole("link", { name: "See the split on Delivery" })).toHaveAttribute("href", "/app/orders?tab=delivery");
});

const num = (text: string) => Number((/[A-Z]{3}\s*([\d,]+(?:\.\d+)?)/.exec(text)?.[1] ?? "NaN").replace(/,/g, ""));

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`demo ${scenario}: the card is a labelled preview, with the same shipping cost as Money where both count the same orders`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/money");
    await page.getByLabel("Data shown").selectOption(scenario);
    const shippingRow = page.getByTestId("waterfall").getByRole("row", { name: /^Shipping cost/ });
    await expect(shippingRow).toBeVisible();
    const moneyShipping = num(await shippingRow.innerText());
    expect(moneyShipping).toBeGreaterThan(0);
    await expect(page.getByTestId("cpo-money-line")).toContainText("Cost per delivered order:");

    await page.goto("/app/orders?tab=delivery");
    const c = card(page);
    await expect(c).toBeVisible();
    await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
    const shipping = c.locator('tr[data-component="shipping"]');
    await expect(shipping).toBeVisible();
    // With a courier Money counts orders on the day they were delivered; this card counts the ones placed in the dates.
    const own = num(await shipping.locator("td").last().innerText());
    if (scenario === "no-courier") expect(Math.round(own)).toBe(Math.round(moneyShipping)); else expect(own).toBeGreaterThan(0);

    const figure = page.getByTestId("cpo-figure");
    if (scenario === "bosta") {
      await expect(figure).toHaveAttribute("data-state", "KNOWN");
      await expect(c.getByText("Courier-confirmed", { exact: true })).toHaveCount(0);
      await expect(c.locator('tr[data-component="returnLoss"]')).not.toContainText("Unknown");
      await expect(c).not.toContainText("known so far");
    } else {
      await expect(figure).toHaveAttribute("data-state", "PARTIAL");
      await expect(figure).toContainText("known so far");
      await expect(c.getByText("Assumed", { exact: true })).toHaveCount(0);
      await expect(page.getByTestId("cpo-missing")).toContainText("COD fees, return loss");
      await expect(c.locator('tr[data-component="returnLoss"]')).toContainText("Unknown");
      await expect(c.locator('tr[data-component="codFee"]')).toContainText("Unknown");
    }
    // Regions and products are listed, each with how many orders were delivered.
    await expect(page.getByTestId("cpo-regions").locator("tbody tr").first()).toBeVisible();
    await expect(page.getByTestId("cpo-products").locator("tbody tr").first()).toBeVisible();
  });
}

test("on real data the Money line and the Delivery card carry no Preview badge", async ({ page }) => {
  await openDelivery(page, { json: response() });
  await expect(page.getByTestId("cpo-figure")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
});
