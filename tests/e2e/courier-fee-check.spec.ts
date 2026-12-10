import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Settings > Shipping source > Expected courier fees and the parcels charged above them (AHM-275). */
const scope = "/v1/stores/store_test_1";
const sum = { range: { from: "2026-11-09", to: "2026-12-06", timezone: "UTC" }, currencyCode: "EGP", orders: 10, knownOrders: 10, unknownOrders: 0, charged: 600, knownCost: 500, totalCost: 500, profitLoss: 100, shippingLoss: 0, lossOrders: 0, bySource: {}, unknownByReason: {}, dataQuality: [], truncated: false };
const setting = { confirmed: true, needsSetup: false, current: { id: "r1", source: "COURIER", effectiveFrom: "2026-10-01T04:00:00.000Z", effectiveUntil: null }, available: { SHOPIFY_SHIPPING_CHARGE: true, MERCHANT_RULE: true, COURIER: true }, recommended: "COURIER", history: [] };
const VERIFICATION = { state: "UNVERIFIED", label: "Built, mocked", note: "Built and tested against mock courier data. It has not been checked against a real Bosta account yet." };
const set = (over: Record<string, unknown> = {}) => ({ deliveryFee: null, returnFee: null, codFlat: null, codPercent: null, ...over });
const card = (over: Record<string, unknown> = {}) => ({ configured: true, needsRateCard: false, courierConnected: true, note: "Fees you expect the courier to charge.", current: { id: "c1", currencyCode: "EGP", effectiveFrom: "2026-11-01T00:00:00.000Z", effectiveUntil: null, defaults: set({ deliveryFee: 55, returnFee: 30, codPercent: 2.5 }), regions: { "EG-C": set({ deliveryFee: 45 }) } }, history: [], verification: VERIFICATION, ...over });
const noCard = card({ configured: false, needsRateCard: true, current: null });
const noCourier = card({ configured: false, needsRateCard: true, courierConnected: false, current: null, note: "Connect a courier to check its fees against your rates." });
const flag = (n: number, over: Record<string, unknown> = {}) => ({ id: `f${n}`, type: "DELIVERY_FEE_ABOVE_RATE", shipmentId: `s${n}`, trackingNumber: `TRK${n}`, orderId: `o${n}`, orderName: `#10${n}`, regionKey: "EG-C", regionName: "Cairo", currencyCode: "EGP", expected: 55, charged: 70, difference: 15, at: "2026-12-02T10:00:00.000Z", message: "Charged above the zone rate.", ...over });
const checked = (flags: unknown[], over: Record<string, unknown> = {}) => ({ state: "CHECKED", needsRateCard: false, flags, totals: { flags: flags.length, byType: {}, byCurrency: flags.length ? [{ currencyCode: "EGP", flags: flags.length, overcharged: 15 * flags.length }] : [] }, coverage: { shipmentsRead: 40, checked: 40, notChecked: { noRateCard: 0, currencyUnknown: 0, currencyMismatch: 0 }, truncated: false }, tolerance: 0, note: "", verification: VERIFICATION, ...over });

function api(opts: { role?: string; card?: unknown; over?: unknown; failPut?: { status: number; code?: string; message: string } } = {}) {
  const puts: Record<string, unknown>[] = [];
  const asked: string[] = [];
  let current: unknown = opts.card ?? card();
  const routes: Record<string, (r: Request) => { status?: number; json: unknown }> = {
    "GET /v1/stores": () => ({ json: { stores: [{ ...testStore, ...(opts.role ? { role: opts.role } : {}) }] } }),
    [`GET ${scope}/costs/shipping/setting`]: () => ({ json: setting }),
    [`GET ${scope}/costs/shipping/summary`]: () => ({ json: sum }),
    [`GET ${scope}/costs/shipping/rate-card`]: (r) => { asked.push(r.url()); return { json: current }; },
    [`GET ${scope}/costs/shipping/overcharges`]: (r) => { asked.push(r.url()); return { json: opts.over ?? checked([flag(1)]) }; },
    [`PUT ${scope}/costs/shipping/rate-card`]: (r) => {
      const body = r.postDataJSON() as Record<string, unknown>;
      puts.push(body);
      if (opts.failPut) return { status: opts.failPut.status, json: { message: opts.failPut.message, code: opts.failPut.code ?? "X" } };
      current = card({ current: { id: "c2", currencyCode: "EGP", effectiveFrom: body.effectiveFrom, effectiveUntil: null, defaults: set({ deliveryFee: body.deliveryFee ?? null, returnFee: body.returnFee ?? null, codFlat: body.codFlat ?? null, codPercent: body.codPercent ?? null }), regions: {} } });
      return { json: current };
    },
  };
  return { routes, puts, asked };
}
async function open(page: Page, a = api()) {
  await setupApproved(page, a.routes as never);
  await page.goto("/app/settings?tab=shipping");
  await goLive(page);
  await expect(page.getByTestId("shipping-live")).toBeVisible();
  return a;
}
const fees = (page: Page) => page.getByTestId("rate-card");
const over = (page: Page) => page.getByTestId("overcharges");

test("with fees saved, the form shows them, and the parcels charged above them are listed with expected, charged and the difference", async ({ page }) => {
  await open(page, api({ over: checked([flag(1), flag(2, { type: "COD_FEE_ABOVE_RATE", expected: 12, charged: 30, difference: 18, regionName: "Giza" })]) }));
  await expect(fees(page).getByTestId("rate-card-current")).toContainText("In force since");
  await expect(fees(page).getByLabel("Default fees: delivery fee")).toHaveValue("55");
  await expect(fees(page).getByLabel("Default fees: COD fee type")).toHaveValue("percent");
  await expect(fees(page).getByLabel("Default fees: COD amount")).toHaveValue("2.5");
  await expect(fees(page).getByLabel("Cairo: delivery fee")).toHaveValue("45");
  await expect(page.getByTestId("rate-card-verification")).toContainText("mock courier data");
  const table = over(page).getByTestId("overcharge-flags");
  const row = table.locator('tr[data-flag="f1"]');
  await expect(row).toContainText("TRK1");
  await expect(row).toContainText("#101");
  await expect(row).toContainText("Cairo");
  await expect(row).toContainText("Delivery fee above your rate");
  await expect(row).toContainText("EGP 55.00");
  await expect(row).toContainText("EGP 70.00");
  await expect(row).toContainText("+EGP 15.00");
  await expect(table.locator('tr[data-flag="f2"]')).toContainText("COD fee above your rate");
  await expect(over(page).getByTestId("overcharge-totals")).toContainText("EGP 30.00 over on 2 parcels");
  await expect(page.getByText("Built, mocked").first()).toBeVisible();
});

test("totals are per currency and never added across currencies", async ({ page }) => {
  await open(page, api({ over: checked([flag(1), flag(2, { currencyCode: "USD", expected: 2, charged: 5, difference: 3 })], { totals: { flags: 2, byType: {}, byCurrency: [{ currencyCode: "EGP", flags: 1, overcharged: 15 }, { currencyCode: "USD", flags: 1, overcharged: 3 }] } }) }));
  const totals = over(page).getByTestId("overcharge-totals");
  await expect(totals.locator('[data-currency="EGP"]')).toContainText("EGP 15.00 over on 1 parcel");
  await expect(totals.locator('[data-currency="USD"]')).toContainText("USD 3.00 over on 1 parcel");
  await expect(totals).not.toContainText("18");
});

test("with no courier connected it says it needs one, shows no form and no flags", async ({ page }) => {
  await open(page, api({ card: noCourier, over: { ...checked([]), state: "NO_COURIER", note: "No courier is connected." } }));
  await expect(fees(page).getByTestId("rate-card-no-courier")).toContainText("Connect a courier to check its fees");
  await expect(fees(page).getByLabel("Default fees: delivery fee")).toHaveCount(0);
  await expect(over(page).getByTestId("overcharges-no-courier")).toBeVisible();
  await expect(over(page).getByTestId("overcharge-flags")).toHaveCount(0);
});

test("with a courier but no fees yet, the check asks for them and flags nothing, and says that is not a clean bill", async ({ page }) => {
  await open(page, api({ card: noCard, over: { ...checked([]), state: "NO_RATE_CARD", needsRateCard: true } }));
  await expect(fees(page).getByTestId("rate-card-missing")).toContainText("No expected fees yet");
  await expect(over(page).getByTestId("overcharges-no-card")).toContainText("Add your expected fees above");
  await expect(over(page).getByTestId("overcharges-no-card")).toContainText("does not mean nothing was overcharged");
  await expect(over(page).getByTestId("overcharge-flags")).toHaveCount(0);
});

test("a clean list says so, and what could not be checked is named", async ({ page }) => {
  await open(page, api({ over: checked([], { coverage: { shipmentsRead: 100, checked: 80, notChecked: { noRateCard: 12, currencyUnknown: 3, currencyMismatch: 5 }, truncated: true } }) }));
  await expect(over(page).getByTestId("overcharges-none")).toContainText("No parcel was charged above your fees");
  const cov = over(page).getByTestId("overcharge-coverage");
  await expect(cov).toContainText("80 of 100 parcels were checked");
  await expect(cov).toContainText("12 could not be checked because no fee is set");
  await expect(cov).toContainText("another currency");
  await expect(cov).toContainText("shorter period");
});

test("saving sends only what was typed, with the COD fee as flat or percent, never both, and an empty box is not sent as 0", async ({ page }) => {
  const a = await open(page, api({ card: noCard, over: { ...checked([]), state: "NO_RATE_CARD", needsRateCard: true } }));
  await fees(page).getByLabel("Default fees: delivery fee").fill("60");
  await fees(page).getByLabel("Default fees: COD fee type").selectOption("flat");
  await fees(page).getByLabel("Default fees: COD amount").fill("12");
  await fees(page).getByLabel("Add a governorate").selectOption("EG-ASN");
  await fees(page).getByLabel("Aswan: delivery fee").fill("95");
  await fees(page).getByLabel("Aswan: COD fee type").selectOption("percent");
  await fees(page).getByLabel("Aswan: COD amount").fill("3");
  await fees(page).getByLabel("Expected fees effective date").fill("2030-01-01");
  await fees(page).getByRole("button", { name: "Save expected fees" }).click();
  await expect(fees(page).getByTestId("rate-card-message")).toContainText("Expected fees saved");
  expect(a.puts).toHaveLength(1);
  expect(a.puts[0]).toMatchObject({ currencyCode: "USD", deliveryFee: 60, codFlat: 12, regions: [{ regionKey: "EG-ASN", deliveryFee: 95, codPercent: 3 }] });
  expect(a.puts[0]).not.toHaveProperty("returnFee");
  expect(a.puts[0]).not.toHaveProperty("codPercent");
  expect((a.puts[0]!.regions as Record<string, unknown>[])[0]).not.toHaveProperty("codFlat");
  expect(String(a.puts[0]!.effectiveFrom)).toMatch(/^2029-12-31T|^2030-01-01T/);
});

test("a form with nothing typed, a negative fee or a percent above 100 is refused before anything is sent", async ({ page }) => {
  const a = await open(page, api({ card: noCard, over: { ...checked([]), state: "NO_RATE_CARD", needsRateCard: true } }));
  await fees(page).getByRole("button", { name: "Save expected fees" }).click();
  await expect(fees(page)).toContainText("at least one fee");
  await fees(page).getByLabel("Default fees: delivery fee").fill("-4");
  await fees(page).getByRole("button", { name: "Save expected fees" }).click();
  await expect(fees(page)).toContainText("delivery fee must be a plain number");
  await fees(page).getByLabel("Default fees: delivery fee").fill("50");
  await fees(page).getByLabel("Default fees: COD fee type").selectOption("percent");
  await fees(page).getByLabel("Default fees: COD amount").fill("120");
  await fees(page).getByRole("button", { name: "Save expected fees" }).click();
  await expect(fees(page)).toContainText("cannot be more than 100");
  expect(a.puts).toEqual([]);
});

test("a new set of fees that does not start after the current one is explained, not shown as a raw error", async ({ page }) => {
  await open(page, api({ failPut: { status: 409, code: "RATE_CARD_VERSION_ORDER", message: "RATE_CARD_VERSION_ORDER" } }));
  await fees(page).getByLabel("Default fees: delivery fee").fill("58");
  await fees(page).getByRole("button", { name: "Save expected fees" }).click();
  await expect(fees(page)).toContainText("has to start after the current one");
  await expect(fees(page)).not.toContainText("RATE_CARD_VERSION_ORDER");
});

test("a member who is not an owner or admin can read the fees but not change them", async ({ page }) => {
  await open(page, api({ role: "MEMBER" }));
  await expect(fees(page)).toContainText("Only owners and admins can change the expected fees");
  await expect(fees(page).getByLabel("Default fees: delivery fee")).toBeDisabled();
  await expect(fees(page).getByRole("button", { name: "Save expected fees" })).toHaveCount(0);
});

test("a Viewer sees no fees and no flags, and neither is asked for", async ({ page }) => {
  const a = api({ role: "VIEWER" });
  await setupApproved(page, a.routes as never);
  await page.goto("/app/settings?tab=shipping");
  await goLive(page);
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(page.getByTestId("courier-fee-check")).toHaveCount(0);
  expect(a.asked).toEqual([]);
});

test("a failed read of the check says so in plain words and Try again loads it", async ({ page }) => {
  let fail = true;
  const a = api();
  const routes = { ...a.routes, [`GET ${scope}/costs/shipping/overcharges`]: () => (fail ? { status: 500, json: { message: "ECONNRESET /v1/x", code: "INTERNAL" } } : { json: checked([flag(1)]) }) };
  await setupApproved(page, routes as never);
  await page.goto("/app/settings?tab=shipping");
  await goLive(page);
  await expect(page.getByText("Could not check the courier's fees")).toBeVisible();
  await expect(page.getByText("ECONNRESET")).toHaveCount(0);
  fail = false;
  await over(page).getByRole("button", { name: "Try again" }).click();
  await expect(over(page).getByTestId("overcharge-flags")).toBeVisible();
});

for (const scenario of ["no-courier", "bosta"] as const) {
  test(`demo ${scenario}: the same cards on demo data, read only and labelled`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/settings?tab=shipping");
    await page.getByLabel("Data shown").selectOption(scenario);
    const root = page.getByTestId("courier-fee-check");
    await expect(root).toBeVisible();
    await expect(page.getByTestId("preview-data-badge")).toHaveCount(1);
    await expect(root.getByText("Built, mocked").first()).toBeVisible();
    if (scenario === "no-courier") {
      await expect(root.getByTestId("rate-card-no-courier")).toBeVisible();
      await expect(root.getByTestId("overcharges-no-courier")).toBeVisible();
      await expect(root.getByTestId("overcharge-flags")).toHaveCount(0);
    } else {
      await expect(root.getByLabel("Default fees: delivery fee")).toBeDisabled();
      await expect(root.getByText("This is demo data, so the fees cannot be changed here")).toBeVisible();
      const rows = root.getByTestId("overcharge-flags").locator("tbody tr");
      expect(await rows.count()).toBeGreaterThanOrEqual(2);
      expect(await rows.count()).toBeLessThanOrEqual(3);
      await expect(root.getByTestId("overcharge-totals")).toContainText("EGP");
      await expect(root.getByRole("button", { name: "Save expected fees" })).toHaveCount(0);
    }
  });
}
