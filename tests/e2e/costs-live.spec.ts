import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Settings > Costs on real data: COGS overrides, custom costs, payment-fee rules, fixed costs and one-off expenses, saved through the cost endpoints. */
const scope = "/v1/stores/store_test_1";
const costs = `${scope}/costs`;
const P1 = "11111111-1111-4111-8111-111111111111";
const P2 = "22222222-2222-4222-8222-222222222222";
const V1 = "33333333-3333-4333-8333-333333333333";
const V2 = "44444444-4444-4444-8444-444444444444";
const OV1 = "55555555-5555-4555-8555-555555555555";
const IK1 = "66666666-6666-4666-8666-666666666666";
const FK1 = "77777777-7777-4777-8777-777777777777";
const EX1 = "88888888-8888-4888-8888-888888888888";

type Call = { method: string; path: string; body: unknown };
function costsApi(opts: { role?: string; failPut?: { status: number; message: string }; failList?: boolean } = {}) {
  const calls: Call[] = [];
  const state = {
    overrides: [{ id: OV1, scopeType: "PRODUCT", scopeId: P1, amount: 40, currencyCode: "USD", effectiveFrom: "2026-11-01T05:00:00.000Z", effectiveUntil: null, note: "New supplier" }] as Record<string, unknown>[],
    items: [{ id: "i1", itemKey: IK1, version: 2, name: "Packaging", category: "COGS", basis: "PER_ORDER", amount: 8, currencyCode: "USD", scopeType: "ALL_PRODUCTS", scopeId: null, effectiveFrom: "2026-10-01T04:00:00.000Z", effectiveUntil: null }] as Record<string, unknown>[],
    rules: [{ gatewayKey: "paymob", displayName: "Paymob", percent: 2.5, fixedAmount: 3, currencyCode: "USD", effectiveFrom: "2026-10-01T04:00:00.000Z", effectiveUntil: null }] as Record<string, unknown>[],
    fixed: [{ costKey: FK1, name: "Rent", category: "OPERATIONS", amount: 9000, currencyCode: "USD", startMonth: "2026-01", endMonth: null }] as Record<string, unknown>[],
    oneOffs: [{ id: EX1, name: "Camera", category: "OTHER", amount: 1500, currencyCode: "USD", expenseDate: "2026-11-20" }] as Record<string, unknown>[],
  };
  const record = (request: Request) => { const url = new URL(request.url()); const body = request.postData() ? request.postDataJSON() : undefined; const c = { method: request.method(), path: url.pathname.replace(/^.*?\/v1\/stores\/[^/]+/, ""), body }; calls.push(c); return c; };
  const write = (request: Request, make: (body: Record<string, unknown>) => { status?: number; json: unknown }) => {
    const c = record(request);
    if (opts.failPut) return { status: opts.failPut.status, json: { message: opts.failPut.message, code: "X" } };
    return make((c.body ?? {}) as Record<string, unknown>);
  };
  const read = (rows: () => unknown) => (request: Request) => { record(request); return opts.failList ? { status: 500, json: { message: "Could not read costs", code: "INTERNAL" } } : { json: rows() }; };
  const routes: Record<string, (r: Request) => { status?: number; json: unknown }> = {
    "GET /v1/stores": () => ({ json: { stores: [{ ...testStore, ...(opts.role ? { role: opts.role } : {}) }] } }),
    [`GET ${scope}/integrations/shopify/products`]: () => ({ json: { items: [{ id: P1, title: "Linen Shirt", variantCount: 2, status: "ACTIVE" }, { id: P2, title: "Canvas Tote", variantCount: 1, status: "ACTIVE" }], page: 1, limit: 50, total: 2 } }),
    [`GET ${scope}/integrations/shopify/products/${P1}`]: () => ({ json: { id: P1, title: "Linen Shirt", variants: [{ id: V1, title: "Small", displayName: "Linen Shirt - Small", sku: "LS-S" }, { id: V2, title: "Large", displayName: "Linen Shirt - Large", sku: "LS-L" }] } }),
    [`GET ${scope}/integrations/shopify/products/${P2}`]: () => ({ json: { id: P2, title: "Canvas Tote", variants: [{ id: "99999999-9999-4999-8999-999999999999", title: "Default Title", sku: "CT" }] } }),
    [`GET ${costs}/cogs-overrides`]: read(() => ({ overrides: state.overrides })),
    [`PUT ${costs}/cogs-overrides`]: (r) => write(r, (b) => { const o = { id: "new-ov", effectiveUntil: null, ...b }; state.overrides.push(o); return { json: o }; }),
    [`POST ${costs}/cogs-overrides/${OV1}/end`]: (r) => write(r, () => { state.overrides[0] = { ...state.overrides[0], effectiveUntil: "2026-12-08T05:00:00.000Z" }; return { json: state.overrides[0] }; }),
    [`GET ${costs}/items`]: read(() => ({ items: state.items })),
    [`POST ${costs}/items`]: (r) => write(r, (b) => { const i = { id: "i2", itemKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", version: 1, effectiveUntil: null, scopeId: null, ...b }; state.items.push(i); return { status: 201, json: i }; }),
    [`PUT ${costs}/items/${IK1}`]: (r) => write(r, (b) => { state.items[0] = { ...state.items[0], ...b, version: 3 }; return { json: state.items[0] }; }),
    [`POST ${costs}/items/${IK1}/end`]: (r) => write(r, () => { state.items[0] = { ...state.items[0], effectiveUntil: "2026-12-08T05:00:00.000Z" }; return { json: state.items[0] }; }),
    [`GET ${costs}/payment-fees/rules`]: read(() => ({ rules: state.rules })),
    [`PUT ${costs}/payment-fees/rules`]: (r) => write(r, (b) => { const rule = { gatewayKey: String(b.gatewayName).toLowerCase().replace(/\W+/g, "_"), effectiveUntil: null, ...b }; state.rules = [...state.rules.filter((x) => x.gatewayKey !== rule.gatewayKey), rule]; return { json: rule }; }),
    [`POST ${costs}/payment-fees/rules/paymob/end`]: (r) => write(r, () => { state.rules[0] = { ...state.rules[0], effectiveUntil: "2026-12-08T05:00:00.000Z" }; return { json: state.rules[0] }; }),
    [`GET ${costs}/payment-fees/gateways`]: read(() => {
      const has = (key: string) => state.rules.some((r) => r.gatewayKey === key && !r.effectiveUntil);
      return { range: { from: "2026-11-10", to: "2026-12-07" }, gateways: [{ gatewayKey: "cash_on_delivery", gatewayName: "Cash on delivery", orders: 120, hasRule: has("cash_on_delivery"), actualFeesApply: false }, { gatewayKey: "shopify_payments", gatewayName: "Shopify Payments", orders: 80, hasRule: false, actualFeesApply: true }, { gatewayKey: "paymob", gatewayName: "Paymob", orders: 30, hasRule: has("paymob"), actualFeesApply: false }] };
    }),
    [`GET ${costs}/fixed`]: read(() => ({ costs: state.fixed })),
    [`POST ${costs}/fixed`]: (r) => write(r, (b) => { const c = { costKey: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", endMonth: null, ...b }; state.fixed.push(c); return { status: 201, json: c }; }),
    [`PUT ${costs}/fixed/${FK1}`]: (r) => write(r, (b) => { state.fixed[0] = { ...state.fixed[0], amount: b.amount }; return { json: state.fixed[0] }; }),
    [`POST ${costs}/fixed/${FK1}/end`]: (r) => write(r, (b) => { state.fixed[0] = { ...state.fixed[0], endMonth: b.lastMonth }; return { json: state.fixed[0] }; }),
    [`GET ${costs}/one-offs`]: read(() => ({ expenses: state.oneOffs })),
    [`POST ${costs}/one-offs`]: (r) => write(r, (b) => { const x = { id: "ex2", ...b }; state.oneOffs.push(x); return { status: 201, json: x }; }),
    [`DELETE ${costs}/one-offs/${EX1}`]: (r) => write(r, () => { state.oneOffs = []; return { json: { ok: true } }; }),
  };
  return { routes, calls, state, puts: (m: string, p: string) => calls.filter((c) => c.method === m && c.path === p) };
}

async function open(page: Page, api = costsApi()) {
  await setupApproved(page, api.routes as never);
  await page.goto("/app/settings?tab=costs");
  await goLive(page);
  await expect(page.getByTestId("costs-live")).toBeVisible();
  await expect(page.getByTestId("cogs-overrides")).toBeVisible();
  return api;
}

test("real costs are listed, with product names; no preview-data badge", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  const ov = page.locator(`[data-override="${OV1}"]`);
  await expect(ov).toContainText("Linen Shirt");
  await expect(ov).toContainText("USD 40 per unit");
  await expect(ov).toContainText("New supplier");
  const item = page.locator(`[data-item="${IK1}"]`);
  await expect(item).toContainText("Packaging");
  await expect(item).toContainText("Cost of goods · USD 8 per order · All products");
  await expect(item).toContainText("version 2");
  const fee = page.locator('[data-gateway="paymob"]');
  await expect(fee).toContainText("2.5% + USD 3 per order");
  await expect(fee).toContainText("Estimated");
  await expect(page.locator(`[data-fixed="${FK1}"]`)).toContainText("USD 9,000 a month · from 2026-01");
  await expect(page.locator(`[data-expense="${EX1}"]`)).toContainText("USD 1,500");
});

test("a payment method with no rule is offered; Shopify Payments (actual fees) and a method with a rule are not", async ({ page }) => {
  await open(page);
  const missing = page.getByTestId("fee-gateways-missing");
  await expect(missing).toContainText("Cash on delivery");
  await expect(missing).toContainText("120 orders");
  await expect(missing).not.toContainText("Shopify Payments");
  await expect(missing).not.toContainText("Paymob");
});

test("saving an override for one variant sends the variant, the cost, the store currency and the day in the store timezone", async ({ page }) => {
  const api = await open(page);
  const form = page.getByRole("form", { name: "Add a cost override" });
  await page.getByRole("button", { name: "New override", exact: true }).click();
  await form.getByLabel("Override product", { exact: true }).selectOption(P1);
  await form.getByLabel("Override variant", { exact: true }).selectOption(V2);
  await form.getByLabel("Override cost").fill("55.5");
  await form.getByLabel("Override effective date").fill("2026-12-15");
  await form.getByLabel("Override note").fill("Price rise");
  await form.getByRole("button", { name: "Save override" }).click();
  await expect(page.getByTestId("costs-message")).toContainText("Cost override saved. Applies from 2026-12-15");
  const [put] = api.puts("PUT", "/costs/cogs-overrides");
  expect(put!.body).toEqual({ scopeType: "VARIANT", scopeId: V2, amount: 55.5, currencyCode: "USD", effectiveFrom: "2026-12-15T05:00:00.000Z", note: "Price rise" });
  await expect(page.locator('[data-override="new-ov"]')).toContainText("one variant · USD 55.5 per unit");
});

test("an override with no cost is refused before anything is sent: an empty box is not 0", async ({ page }) => {
  const api = await open(page);
  const form = page.getByRole("form", { name: "Add a cost override" });
  await page.getByRole("button", { name: "New override", exact: true }).click();
  await form.getByRole("button", { name: "Save override" }).click();
  await expect(form.getByRole("alert")).toContainText("Choose a product.");
  await expect(form.getByRole("alert")).toContainText("An empty box is not a cost of 0");
  expect(api.puts("PUT", "/costs/cogs-overrides")).toHaveLength(0);
});

test("ending an override goes back to the Shopify cost", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "End override for Linen Shirt" }).click();
  await expect(page.getByTestId("costs-message")).toContainText("goes back to its Shopify cost");
  expect(api.puts("POST", `/costs/cogs-overrides/${OV1}/end`)).toHaveLength(1);
  await expect(page.locator(`[data-override="${OV1}"]`)).toContainText("ended");
  await expect(page.getByRole("button", { name: "End override for Linen Shirt" })).toHaveCount(0);
});

test("a custom cost: a percentage has no currency; a variant scope names the variant", async ({ page }) => {
  const api = await open(page);
  const form = page.getByRole("form", { name: "Add a custom cost" });
  await page.getByRole("button", { name: "New custom cost", exact: true }).click();
  await form.getByLabel("Cost name").fill("Marketplace fee");
  await form.getByLabel("Cost category").selectOption("PAYMENT_FEES");
  await form.getByLabel("Charge basis").selectOption("PERCENT_OF_REVENUE");
  await form.getByLabel("Cost amount").fill("120");
  await form.getByRole("button", { name: "Add cost" }).click();
  await expect(form.getByRole("alert")).toContainText("cannot be more than 100");
  await form.getByLabel("Cost amount").fill("3");
  await form.getByRole("button", { name: "Add cost" }).click();
  await expect(page.getByTestId("costs-message")).toContainText('"Marketplace fee" added under Payment fees');
  const [post] = api.puts("POST", "/costs/items");
  expect(post!.body).toMatchObject({ name: "Marketplace fee", category: "PAYMENT_FEES", basis: "PERCENT_OF_REVENUE", amount: 3, scopeType: "ALL_PRODUCTS" });
  expect(post!.body).not.toHaveProperty("currencyCode");
  expect(post!.body).not.toHaveProperty("scopeId");

  await page.getByRole("button", { name: "New custom cost", exact: true }).click();
  await form.getByLabel("Cost name").fill("Gift wrap");
  await form.getByLabel("Cost amount").fill("2");
  await form.getByLabel("Cost scope").selectOption("VARIANT");
  await form.getByRole("button", { name: "Add cost" }).click();
  await expect(form.getByRole("alert")).toContainText("Choose the product and variant");
  await form.getByLabel("Cost product", { exact: true }).selectOption(P1);
  await form.getByLabel("Cost variant", { exact: true }).selectOption(V1);
  await form.getByRole("button", { name: "Add cost" }).click();
  await expect(page.getByTestId("costs-message")).toContainText('"Gift wrap" added');
  expect(api.puts("POST", "/costs/items")[1]!.body).toMatchObject({ scopeType: "VARIANT", scopeId: V1, basis: "PER_ORDER", currencyCode: "USD" });
});

test("changing a custom cost makes a new version from the chosen date; ending it ends it", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Change Packaging" }).click();
  await page.getByLabel("New amount for Packaging").fill("");
  await page.getByRole("button", { name: "Save change to Packaging" }).click();
  await expect(page.getByTestId("cost-items").getByRole("alert")).toContainText("Enter an amount of 0 or more");
  expect(api.puts("PUT", `/costs/items/${IK1}`)).toHaveLength(0);
  await page.getByLabel("New amount for Packaging").fill("9.5");
  await page.getByLabel("Change date for Packaging").fill("2027-01-01");
  await page.getByRole("button", { name: "Save change to Packaging" }).click();
  await expect(page.getByTestId("costs-message")).toContainText('"Packaging" changed. Applies from 2027-01-01');
  expect(api.puts("PUT", `/costs/items/${IK1}`)[0]!.body).toEqual({ amount: 9.5, effectiveFrom: "2027-01-01T05:00:00.000Z" });
  await expect(page.locator(`[data-item="${IK1}"]`)).toContainText("version 3");
  await page.getByRole("button", { name: "End Packaging" }).click();
  await expect(page.getByTestId("costs-message")).toContainText('"Packaging" ended');
  expect(api.puts("POST", `/costs/items/${IK1}/end`)).toHaveLength(1);
});

test("a fee rule can be started from a payment method with none, and ended", async ({ page }) => {
  const api = await open(page);
  await page.getByRole("button", { name: "Set a rule for Cash on delivery" }).click();
  const form = page.getByRole("form", { name: "Set a payment fee rule" });
  await expect(form.getByLabel("Gateway")).toHaveValue("Cash on delivery");
  await form.getByLabel("Fee percent").fill("101");
  await form.getByRole("button", { name: "Save fee rule" }).click();
  await expect(form.getByRole("alert")).toContainText("0 to 100");
  expect(api.puts("PUT", "/costs/payment-fees/rules")).toHaveLength(0);
  await form.getByLabel("Fee percent").fill("1.5");
  await form.getByRole("button", { name: "Save fee rule" }).click();
  await expect(page.getByTestId("costs-message")).toContainText("Fee rule for Cash on delivery saved");
  expect(api.puts("PUT", "/costs/payment-fees/rules")[0]!.body).toMatchObject({ gatewayName: "Cash on delivery", percent: 1.5, fixedAmount: 0, currencyCode: "USD" });
  await expect(page.getByTestId("fee-gateways-missing")).toHaveCount(0);
  await page.getByRole("button", { name: "End rule for Paymob" }).click();
  await expect(page.getByTestId("costs-message")).toContainText("Rule for Paymob ended");
  expect(api.puts("POST", "/costs/payment-fees/rules/paymob/end")).toHaveLength(1);
});

test("fixed costs: add, change from a month, end; one-off expenses: add and remove", async ({ page }) => {
  const api = await open(page);
  const fixed = page.getByRole("form", { name: "Add a monthly fixed cost" });
  await page.getByRole("button", { name: "New monthly cost", exact: true }).click();
  await fixed.getByLabel("Fixed cost name").fill("Software");
  await fixed.getByLabel("Fixed cost amount").fill("300");
  await fixed.getByLabel("Fixed cost start month").fill("2026-13");
  await fixed.getByRole("button", { name: "Add monthly cost" }).click();
  await expect(fixed.getByRole("alert")).toContainText("start month");
  await fixed.getByLabel("Fixed cost start month").fill("2026-12");
  await fixed.getByRole("button", { name: "Add monthly cost" }).click();
  await expect(page.getByTestId("costs-message")).toContainText('Monthly cost "Software" saved from 2026-12');
  expect(api.puts("POST", "/costs/fixed")[0]!.body).toEqual({ name: "Software", amount: 300, currencyCode: "USD", startMonth: "2026-12" });

  await page.getByRole("button", { name: "Change Rent" }).click();
  await page.getByLabel("New amount for Rent").fill("9500");
  await page.getByLabel("Change month for Rent").fill("2027-02");
  await page.getByRole("button", { name: "Save change to Rent" }).click();
  expect(api.puts("PUT", `/costs/fixed/${FK1}`)[0]!.body).toEqual({ fromMonth: "2027-02", amount: 9500 });
  await page.getByRole("button", { name: "End Rent" }).click();
  expect(api.puts("POST", `/costs/fixed/${FK1}/end`)[0]!.body).toEqual({ lastMonth: new Date().toISOString().slice(0, 7) });

  const oneOff = page.getByRole("form", { name: "Add a one-off expense" });
  await page.getByRole("button", { name: "New expense", exact: true }).click();
  await oneOff.getByLabel("One-off name").fill("Photo shoot");
  await oneOff.getByLabel("One-off amount").fill("2500");
  await oneOff.getByRole("button", { name: "Add expense" }).click();
  await expect(page.getByTestId("costs-message")).toContainText('One-off expense "Photo shoot" saved');
  expect(api.puts("POST", "/costs/one-offs")[0]!.body).toMatchObject({ name: "Photo shoot", amount: 2500, currencyCode: "USD" });
  await page.getByRole("button", { name: "Remove Camera" }).click();
  expect(api.puts("DELETE", `/costs/one-offs/${EX1}`)).toHaveLength(1);
});

test("a refusal from the server is shown in its own words, and a 403 says who can change costs", async ({ page }) => {
  await open(page, costsApi({ failPut: { status: 400, message: "The end must be after the start" } }));
  const form = page.getByRole("form", { name: "Add a cost override" });
  await page.getByRole("button", { name: "New override", exact: true }).click();
  await form.getByLabel("Override product", { exact: true }).selectOption(P1);
  await form.getByLabel("Override cost").fill("10");
  await form.getByRole("button", { name: "Save override" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "The end must be after the start" })).toBeVisible();
  await expect(page.getByTestId("costs-message")).toHaveCount(0);
});

test("a failed 403 on save is not shown as a server error", async ({ page }) => {
  await open(page, costsApi({ failPut: { status: 403, message: "Forbidden" } }));
  const form = page.getByRole("form", { name: "Set a payment fee rule" });
  await page.getByRole("button", { name: "New fee rule", exact: true }).click();
  await form.getByLabel("Gateway").fill("Fawry");
  await form.getByLabel("Fee percent").fill("2");
  await form.getByRole("button", { name: "Save fee rule" }).click();
  await expect(form.getByRole("alert")).toContainText("Only owners and admins can change costs.");
});

test("an analyst reads the costs but is offered no forms and no buttons to change them", async ({ page }) => {
  await open(page, costsApi({ role: "ANALYST" }));
  await expect(page.getByTestId("costs-live")).toContainText("Only owners and admins can change costs.");
  await expect(page.locator(`[data-override="${OV1}"]`)).toContainText("Linen Shirt");
  await expect(page.getByRole("form")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^(End|Change|Remove)/ })).toHaveCount(0);
});

test("a failed read shows the server's message with a retry, for that block only", async ({ page }) => {
  const api = costsApi({ failList: true });
  await setupApproved(page, api.routes as never);
  await page.goto("/app/settings?tab=costs");
  await goLive(page);
  await expect(page.getByText("Could not load cost of goods per product")).toBeVisible();
  await expect(page.getByText("Could not read costs").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" }).first()).toBeVisible();
});

test("a viewer gets the restricted state, and no cost endpoint is requested", async ({ page }) => {
  const api = costsApi({ role: "VIEWER" });
  await setupApproved(page, api.routes as never);
  await page.goto("/app/settings?tab=costs");
  await goLive(page);
  await expect(page.getByText("Not available for your role").first()).toBeVisible();
  await expect(page.getByTestId("costs-live")).toHaveCount(0);
  expect(api.calls.filter((c) => c.path.startsWith("/costs"))).toHaveLength(0);
});
