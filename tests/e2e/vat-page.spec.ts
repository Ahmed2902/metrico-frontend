import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Finance > VAT: every figure is the server's; one that is not known is never 0. */
const URL_ = "/app/finance?tab=vat", at = "/v1/stores/store_test_1", base = `${at}/business-performance/vat`;
const flags = { [`GET ${at}/feature-flags`]: { json: { flags: { "vat-report": true, expenses: true } } } };
const item = (source: string, id: string, over: Record<string, unknown> = {}) => ({ source, id, name: id, group: null, usuallyNoVat: false, date: "2026-03-05", bills: 1, amount: 1140, vatPercent: null, vat: null, missing: "NOT_SAID", canSay: true, ...over });
function month(over: { said?: boolean; label?: Record<string, unknown>; month?: string } = {}) {
  const done = Boolean(over.said), m = over.month ?? "2026-03";
  return {
    month: m, currency: "EGP", timezone: "Africa/Cairo", firstMonth: "2026-01", currentMonth: "2026-04", range: { from: `${m}-01`, to: m === "2026-04" ? "2026-04-15" : `${m}-31` }, complete: m !== "2026-04",
    collected: { amount: done ? 1400 : null, knownAmount: 1400, orders: 12, unreadOrders: done ? 0 : 2, otherCurrencyOrders: 1,
      byRate: { rates: [{ title: "VAT", rate: 14, sales: 8000, vat: 1120 }], shipping: { sales: 1000, vat: 140 }, withoutVat: { sales: 500 }, notSplit: { orders: 3, sales: null, vat: 140 } } },
    paid: { amount: done ? 1600 : null, knownAmount: done ? 1600 : 100, missing: done ? [] : ["NOT_SAID"], notSaid: done ? 0 : 3,
      expenses: { knownAmount: 0, items: [done ? item("EXPENSE", "Salaries", { missing: null, vatPercent: 0, vat: 0, usuallyNoVat: true }) : item("EXPENSE", "Salaries", { usuallyNoVat: true, group: "Team", bills: 2 }), item("EXPENSE", "Software"), item("OLD_MONTHLY_COST", "Old rent", { canSay: false, date: m, missing: "NOT_SAID" })] },
      purchases: { knownAmount: 0, items: [item("PURCHASE", "p1", { name: null })] },
      invoices: { knownAmount: 100, items: [item("INVOICE", "i1", { name: "Meta", amount: null, vat: 100, missing: null, canSay: false })] },
      notIncluded: ["AD_PLATFORMS", "COURIER", "PAYMENT_COMPANIES", "CUSTOMS"] },
    difference: done ? -200 : null, closing: m === "2026-03" ? { closedAt: "2026-04-01T09:00:00.000Z", collected: 1300, changed: done } : null,
    ...over.label,
  };
}
const months = { currency: "EGP", firstMonth: "2026-01", currentMonth: "2026-04",
  months: [{ month: "2026-02", complete: true, collected: { amount: 900, knownAmount: 900 }, paid: { amount: 400, knownAmount: 400 }, difference: 500 }, { month: "2026-03", complete: true, collected: { amount: null, knownAmount: 1400 }, paid: { amount: null, knownAmount: 0 }, difference: null }],
  total: { collected: { amount: null, knownAmount: 2300 }, paid: { amount: null, knownAmount: 400 }, difference: null } };
function server({ said = false, label = {} as Record<string, unknown> } = {}) {
  const sent: { method: string; path: string; body: unknown }[] = [], asked: string[] = [];
  const note = (r: Request) => { sent.push({ method: r.method(), path: new URL(r.url()).pathname.replace(/^.*\/stores\/[^/]+/, ""), body: r.postDataJSON() }); return { json: {} }; };
  const routes: Record<string, unknown> = {
    ...flags,
    [`GET ${base}`]: (r: Request) => { const m = new URL(r.url()).searchParams.get("month") ?? "2026-04"; asked.push(m); return { json: month({ said, label, month: m }) }; },
    [`GET ${base}/months`]: (r: Request) => { asked.push(`months${new URL(r.url()).search}`); return { json: { ...months, ...label } }; },
    [`PUT ${base}/gets-vat-back`]: note,
    [`PATCH ${at}/costs/expenses/Salaries`]: note, [`PATCH ${at}/costs/expenses/Software`]: note, [`PUT ${at}/inventory/purchases/p1/vat`]: note,
    [`POST ${base}/invoices`]: (r: Request) => ({ ...note(r), status: 201 }), [`DELETE ${base}/invoices/i1`]: note,
  };
  return { routes, sent, asked };
}
async function open(page: Page, s: { routes: Record<string, unknown> } = server(), { role = "OWNER", live = true, pick = true } = {}) {
  await setupApproved(page, { ...s.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "EGP", ianaTimezone: "Africa/Cairo" }] } } } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(URL_);
  if (pick) await page.getByRole("button", { name: "Show March 2026" }).click();
}
const row = (page: Page, id: string) => page.locator(`[data-item="${id}"]`);

test("what is not known is at least or Unknown, with the reason, and the rates are the server's", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("vat-collected")).toContainText("At least EGP 1,400");
  await expect(page.getByTestId("vat-collected")).toContainText("The tax of 2 orders is not read yet.");
  await expect(page.getByTestId("vat-paid")).toContainText("At least EGP 100");
  await expect(page.getByTestId("vat-paid")).toContainText("3 items do not say their VAT.");
  await expect(page.getByTestId("vat-difference")).toContainText("Unknown");
  await expect(page.getByTestId("vat-difference")).toContainText("Not known until the VAT collected and the VAT paid are known.");
  const rates = page.getByTestId("vat-rates");
  await expect(rates.locator('[data-rate="14-VAT"] td')).toHaveText(["EGP 8,000", "EGP 1,120"]);
  await expect(rates.locator('[data-rate="notSplit"]')).toContainText("Not split by rate (3 orders)");
  await expect(rates.locator('[data-rate="notSplit"] td').first()).toHaveText("Unknown");
  await expect(rates.locator('[data-rate="total"]')).toContainText("At least EGP 1,400");
  await expect(page.getByTestId("vat-page")).toContainText("1 order in another currency is left out.");
  await expect(page.getByTestId("vat-page")).not.toContainText("VAT you owe");
});

test("a complete month says so, a negative difference is put in words, and a closed month that changed is named", async ({ page }) => {
  await open(page, server({ said: true }));
  await expect(page.getByTestId("vat-collected")).toHaveText("VAT collectedEGP 1,400");
  await expect(page.getByTestId("vat-difference")).toContainText("EGP -200");
  await expect(page.getByTestId("vat-difference")).toContainText("You paid more VAT than you collected.");
  await expect(page.getByTestId("vat-closed")).toContainText("with EGP 1,300 of VAT collected; it is EGP 1,400 now.");
  await expect(row(page, "Salaries")).toContainText("No VAT");
});

test("a row says whether the VAT is inside the amount or on top", async ({ page }) => {
  const s = server();
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), paid: { ...month().paid, expenses: { knownAmount: 280, items: [item("EXPENSE", "Rent", { missing: null, vatPercent: 14, vat: 140 }), item("EXPENSE", "Tool", { missing: null, vatPercent: 14, vat: 140, vatOnTop: true, amount: 1000 })] } } } }) });
  await open(page, s, { pick: false });
  await expect(row(page, "Rent")).toContainText("EGP 140 VAT (14% inside)");
  await expect(row(page, "Tool")).toContainText("EGP 140 VAT (14% on top)");
});

test("VAT is said in place: no VAT, a percent, the amount on a purchase invoice", async ({ page }) => {
  const s = server();
  await open(page, s);
  await expect(row(page, "Salaries")).toContainText("Mar 5 · Team · 2 bills · EGP 1,140");
  await row(page, "Salaries").getByRole("button", { name: "No VAT on Salaries" }).click();
  await expect.poll(() => s.sent.length).toBe(1);
  await row(page, "Software").getByLabel("VAT percent inside Software").fill("14");
  // A percent is not saved until it is said whether the amount already holds it.
  await row(page, "Software").getByRole("button", { name: "Save the VAT of Software" }).click();
  await expect(row(page, "Software").getByRole("alert")).toHaveText("Choose whether the VAT is in the amount.");
  expect(s.sent).toHaveLength(1);
  await row(page, "Software").getByLabel("No, on top").check();
  await row(page, "Software").getByRole("button", { name: "Save the VAT of Software" }).click();
  await expect.poll(() => s.sent.length).toBe(2);
  await row(page, "p1").getByRole("textbox").fill("140");
  await row(page, "p1").getByRole("button", { name: /Save the VAT of/ }).click();
  await expect.poll(() => s.sent.length).toBe(3);
  await row(page, "i1").getByRole("button", { name: "Remove the invoice of Meta" }).click();
  await expect.poll(() => s.sent.length).toBe(4);
  expect(s.sent).toEqual([
    { method: "PATCH", path: "/costs/expenses/Salaries", body: { vatPercent: 0 } }, { method: "PATCH", path: "/costs/expenses/Software", body: { vatPercent: 14, vatOnTop: true } },
    { method: "PUT", path: "/inventory/purchases/p1/vat", body: { vatAmount: 140 } }, { method: "DELETE", path: "/business-performance/vat/invoices/i1", body: null },
  ]);
  await expect(row(page, "Old rent").getByRole("link", { name: "Enter it again in Expenses" })).toHaveAttribute("href", "/app/finance?tab=entries");
});

test("VAT from another invoice is added once, with its date, name and amount", async ({ page }) => {
  const s = server();
  await open(page, s);
  const form = page.getByRole("form", { name: "Add VAT from another invoice" });
  await form.getByRole("button", { name: "Add invoice" }).click();
  await expect(form.getByRole("alert")).toContainText("Enter the date, who it is from and the VAT on it.");
  await form.getByLabel("Invoice date").fill("2026-03-09");
  await form.getByLabel("From").fill("Customs");
  await form.getByLabel("VAT on it, in EGP").fill("75.5");
  await form.getByRole("button", { name: "Add invoice" }).click();
  await expect(form.getByRole("status")).toHaveText("Added. It counts in March 2026.");
  expect(s.sent).toHaveLength(1);
  expect(s.sent[0]!.body).toMatchObject({ date: "2026-03-09", name: "Customs", vatAmount: 75.5 });
  await expect(page.getByTestId("vat-page")).toContainText("Metrico does not see the bills of ad platforms, the courier, payment companies and customs.");
});

test("several months side by side, with the server's total", async ({ page }) => {
  const s = server();
  await open(page, s, { pick: false });
  await page.getByRole("button", { name: "Several months" }).click();
  const table = page.getByTestId("vat-months");
  await expect(table.locator('[data-month="2026-02"] td')).toHaveText(["EGP 900", "EGP 400", "EGP 500"]);
  await expect(table.locator('[data-month="total"] td')).toHaveText(["At least EGP 2,300", "At least EGP 400", "Unknown"]);
  await table.getByLabel("From").fill("2026-01");
  await expect.poll(() => s.asked.at(-1)).toBe("months?from=2026-01");
  await table.getByRole("button", { name: "March 2026" }).click();
  await expect(page.getByTestId("vat-rates")).toBeVisible();
});

test("whether the business gets VAT back is asked once, and an older server is not asked", async ({ page }) => {
  const s = server();
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), getsVatBack: null } }) });
  await open(page, s, { pick: false });
  const box = page.getByTestId("vat-back");
  await expect(box.getByRole("button", { name: "Not sure" })).toHaveAttribute("aria-pressed", "true");
  await box.getByRole("button", { name: "Yes" }).click();
  await expect.poll(() => s.sent).toEqual([{ method: "PUT", path: "/business-performance/vat/gets-vat-back", body: { getsVatBack: true } }]);
  await expect(page.getByTestId("vat-back")).toContainText("expenses, product costs and the fees of couriers and payment companies count in profit without their VAT. If no, with it, and the VAT on your ad bills is a cost too.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, server(), { pick: false });
  await expect(page.getByTestId("vat-rates")).toBeVisible();
  await expect(page.getByTestId("vat-back")).toHaveCount(0);
});

test("courier and payment company fees are listed with what is not known, and an invoice can take their place", async ({ page }) => {
  const s = server();
  const fees = { knownAmount: 140, items: [
    item("COURIER", "BOSTA", { name: "Bosta", bills: 120, unknownBills: 3, amount: 6000, vatPercent: 14, vat: 140, missing: "FEE_NOT_KNOWN", canSay: true }),
    item("PAYMENT_COMPANY", "PAYMOB", { name: "Paymob", bills: 40, unknownBills: 40, amount: 800, missing: "NOT_SAID", canSay: false }),
  ] };
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), paid: { ...month().paid, missing: ["FEE_NOT_KNOWN"], fees, notIncluded: ["AD_PLATFORMS", "CUSTOMS"] } } }) });
  await open(page, s, { pick: false });
  await expect(row(page, "BOSTA")).toContainText("120 parcels");
  await expect(row(page, "BOSTA")).toContainText("3 of 120 not known");
  await expect(row(page, "BOSTA")).toContainText("The company has not reported the fee yet");
  await expect(row(page, "PAYMOB")).toContainText("Paymob did not report the VAT.");
  await expect(row(page, "PAYMOB").getByRole("textbox")).toHaveCount(0);
  await expect(page.getByTestId("vat-paid")).toContainText("Some fees or ad bills are not reported by the company yet.");
  await expect(page.getByTestId("vat-page")).toContainText("Metrico does not see the bills of ad platforms and customs.");
  await row(page, "PAYMOB").getByRole("button", { name: "Add its invoice" }).click();
  const form = page.getByRole("form", { name: "Add VAT from another invoice" });
  await expect(form.getByLabel("This invoice is from")).toHaveValue("PAYMOB");
  await form.getByLabel("Invoice date").fill("2026-03-09");
  await form.getByLabel("From", { exact: true }).fill("March statement");
  await form.getByLabel("VAT on it, in EGP").fill("90");
  await form.getByRole("button", { name: "Add invoice" }).click();
  await expect.poll(() => s.sent.length).toBe(1);
  expect(s.sent[0]!.body).toMatchObject({ covers: "PAYMOB", vatAmount: 90 });
});

test("the VAT of an ad bill is said per platform, is never guessed, and holds without spend too", async ({ page }) => {
  const s = server();
  const ads = { knownAmount: 420, items: [item("AD_PLATFORM", "META", { name: "Meta ads", amount: 3000, vatPercent: 14, vatOnTop: true, vat: 420, missing: null }), item("AD_PLATFORM", "TIKTOK", { name: "TikTok ads", amount: 5000 })] };
  const adBills = [{ provider: "META", name: "Meta ads", vatPercent: 14 }, { provider: "TIKTOK", name: "TikTok ads", vatPercent: null }, { provider: "GOOGLE_ADS", name: "Google Ads", vatPercent: null }];
  s.routes[`PUT ${base}/ad-bills`] = (r: Request) => { s.sent.push({ method: r.method(), path: new URL(r.url()).pathname.replace(/^.*\/vat/, ""), body: r.postDataJSON() }); return { json: {} }; };
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), adBills, paid: { ...month().paid, ads } } }) });
  await open(page, s, { pick: false });
  await expect(row(page, "META")).toContainText("EGP 3,000 of ad spend");
  await expect(row(page, "META")).toContainText("EGP 420 VAT (14% on top)");
  await expect(row(page, "TIKTOK")).toContainText("VAT not said");
  const box = row(page, "TIKTOK").getByLabel("VAT percent TikTok ads adds to its bill");
  await expect(box).toHaveValue("");
  await expect(row(page, "TIKTOK").getByRole("radio")).toHaveCount(0);
  await box.fill("140");
  await row(page, "TIKTOK").getByRole("button", { name: "Save the VAT of TikTok ads" }).click();
  await expect(row(page, "TIKTOK").getByRole("alert")).toHaveText("Enter a percent from 0 to 100.");
  expect(s.sent).toEqual([]);
  await box.fill("14");
  await row(page, "TIKTOK").getByRole("button", { name: "Save the VAT of TikTok ads" }).click();
  await expect.poll(() => s.sent.length).toBe(1);
  await expect(row(page, "GOOGLE_ADS")).toContainText("no spend this month");
  await row(page, "GOOGLE_ADS").getByRole("button", { name: "No VAT on Google Ads" }).click();
  await expect.poll(() => s.sent).toEqual([{ method: "PUT", path: "/ad-bills", body: { provider: "TIKTOK", vatPercent: 14 } }, { method: "PUT", path: "/ad-bills", body: { provider: "GOOGLE_ADS", vatPercent: 0 } }]);
  // Without the companies' own fees the server cannot tell what an invoice replaces, so it is not asked.
  await expect(page.getByLabel("This invoice is from")).toHaveCount(0);
});

test("the VAT in product costs is asked once, with where it is, and says that figures follow later", async ({ page }) => {
  const s = server();
  let said: { vatPercent: number | null; vatOnTop: boolean } = { vatPercent: null, vatOnTop: false };
  s.routes[`PUT ${base}/product-costs`] = (r: Request) => { said = r.postDataJSON(); s.sent.push({ method: r.method(), path: "/product-costs", body: said }); return { json: said }; };
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), getsVatBack: null, productCostVat: said } }) });
  await open(page, s, { pick: false });
  const box = page.getByTestId("vat-product-costs");
  await expect(box).toContainText("You have not said it yet, so product costs count as you entered them.");
  await box.getByLabel("VAT percent of your product costs").fill("14");
  await box.getByRole("button", { name: "Save the VAT of your product costs" }).click();
  await expect(box.getByRole("alert")).toHaveText("Choose whether the VAT is in the amount.");
  await box.getByLabel("is inside my costs").check();
  await box.getByRole("button", { name: "Save the VAT of your product costs" }).click();
  await expect.poll(() => s.sent).toEqual([{ method: "PUT", path: "/product-costs", body: { vatPercent: 14, vatOnTop: false } }]);
  await expect(box).toContainText("You said 14% VAT is inside your product costs.");
  await expect(box.getByRole("status")).toContainText("your figures follow in a while");
  await box.getByRole("button", { name: "Change the VAT of your product costs" }).click();
  await expect(box.getByLabel("is inside my costs")).toBeChecked();
  await box.getByRole("button", { name: "Mark the VAT of your product costs as not said" }).click();
  await expect.poll(() => s.sent.at(-1)?.body).toEqual({ vatPercent: null, vatOnTop: false });
});

test("an analyst reads and has no buttons; a viewer sees no money and asks for none", async ({ page }) => {
  await open(page, server(), { role: "ANALYST" });
  await expect(row(page, "Salaries").getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add invoice" })).toBeDisabled();
  await expect(page.getByTestId("vat-page")).toContainText("Only owners and admins can change this.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const s = server();
  await open(page, s, { role: "VIEWER", pick: false });
  await expect(page.getByTestId("finance-vat")).toBeVisible();
  await expect(page.getByTestId("vat-page")).toHaveCount(0);
  expect(s.asked).toEqual([]);
});

test("sample data shows everything and changes nothing", async ({ page }) => {
  const s = server({ label: { dataMode: demoMode } });
  await open(page, s, { live: false });
  await expect(page.getByTestId("vat-rates")).toBeVisible();
  await expect(row(page, "Salaries").getByRole("button")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Add invoice" })).toBeDisabled();
  await expect(page.getByTestId("vat-page")).toContainText("Demo data cannot be changed.");
  expect(s.sent).toEqual([]);
});

test("the page is there only while the store has it", async ({ page }) => {
  await open(page, { routes: { ...server().routes, [`GET ${at}/feature-flags`]: { json: { flags: {} } } } }, { pick: false });
  await expect(page.getByTestId("finance-money")).toBeVisible();
  await expect(page.getByRole("link", { name: "VAT", exact: true })).toHaveCount(0);
});

test("the expense form asks for the VAT inside the amount", async ({ page }) => {
  const e = expensesServer();
  await setupApproved(page, { ...e.routes, ...flags } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto("/app/finance?tab=entries");
  await page.getByRole("button", { name: "Add an expense" }).click();
  const form = page.getByRole("form", { name: "Add an expense" });
  await form.getByLabel("Name", { exact: true }).fill("Software");
  await form.getByLabel("Amount", { exact: false }).first().fill("114");
  await form.getByLabel("Group").selectOption({ label: "Salaries" });
  await form.getByLabel("First payment date").fill("2027-02-01");
  // The amount can be typed as it is on the bill: what is inside it is said below.
  await expect(form).toContainText("If this has VAT in it, say so below.");
  await expect(form).not.toContainText("enter the amount without VAT");
  await form.getByRole("combobox", { name: /^VAT/ }).selectOption("percent");
  await form.getByLabel("VAT percent").fill("14");
  await form.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(form.getByRole("alert").filter({ hasText: "Choose one." })).toBeVisible();
  const created = () => e.sent.filter((s) => s.path === "/expenses").map((s) => s.body as { vatPercent?: number; vatOnTop?: boolean });
  expect(created()).toEqual([]);
  const note = form.getByTestId("vat-in-profit");
  await expect(note).toHaveCount(0);
  await form.getByLabel("No, it comes on top").check();
  await expect(note).toContainText("does not get back the VAT it pays, the VAT is added to this cost");
  await form.getByLabel("Yes, it is inside").check();
  await expect(note).toContainText("this counts in profit without its VAT");
  await expect(note.getByRole("link")).toHaveAttribute("href", "/app/finance?tab=vat");
  await form.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect.poll(() => created().map((b) => [b.vatPercent, b.vatOnTop])).toEqual([[14, false]]);
});

test("on a phone nothing scrolls sideways and the controls are big enough", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page);
  await expect(page.getByTestId("vat-rates")).toBeVisible();
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await sideways()).toBeLessThanOrEqual(0);
  for (const control of [row(page, "Salaries").getByRole("button", { name: "No VAT on Salaries" }), row(page, "Software").getByRole("textbox"), page.getByRole("button", { name: "Add invoice" })])
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("button", { name: "Several months" }).click();
  await expect(page.getByTestId("vat-months")).toContainText("Total");
  expect(await sideways()).toBeLessThanOrEqual(0);
});

test("the page starts with key numbers and a picture; each sale is in one row; the questions come after the figures", async ({ page }) => {
  await open(page);
  const kpis = page.getByRole("region", { name: "Key numbers" });
  await expect(kpis.locator(".mx-metric")).toHaveCount(3);
  await expect(kpis.locator(".mx-metric-icon")).toHaveCount(3);
  // March is known in part only: the known part is drawn, and it says so.
  const chart = page.getByTestId("vat-chart");
  await expect(chart).toContainText("Only the known part is drawn.");
  await expect(chart.locator("tbody tr").nth(1)).toContainText("At least EGP 1,400");
  const rates = page.getByTestId("vat-rates");
  await expect(rates.getByRole("rowheader", { name: "Sold with no VAT" })).toHaveCount(1);
  await expect(rates).toContainText("Each sale is in one row only.");
  await expect(rates).not.toContainText("Sales without VAT");
  const top = async (l: ReturnType<Page["getByTestId"]>) => (await l.boundingBox())!.y;
  expect(await top(kpis)).toBeLessThan(await top(chart));
  expect(await top(chart)).toBeLessThan(await top(rates));
  expect(await top(rates)).toBeLessThan(await top(page.getByRole("form", { name: "Add VAT from another invoice" })));
});

test("when the months cannot be read, the month itself is still there, with no error for the picture", async ({ page }) => {
  const s = server();
  await open(page, { routes: { ...s.routes, [`GET ${base}/months`]: { status: 500, json: { message: "The server is busy." } } } });
  await expect(page.getByTestId("vat-collected")).toContainText("At least EGP 1,400");
  await expect(page.getByTestId("vat-chart")).toHaveCount(0);
  await expect(page.getByText("The server is busy.")).toHaveCount(0);
});
