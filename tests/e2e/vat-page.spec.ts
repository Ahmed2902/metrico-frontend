import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Finance > Cost settings > VAT: the answers that change profit, each asked once. A rate is never guessed. */
const URL_ = "/app/finance?tab=expenses&view=settings&part=vat", at = "/v1/stores/store_test_1", base = `${at}/business-performance/vat`;
const flags = { [`GET ${at}/feature-flags`]: { json: { flags: { "vat-report": true, expenses: true } } } };
const invoice = { id: "i1", source: "INVOICE", name: "Customs", date: "2026-04-05", vat: 100, covers: null };
const month = (label: Record<string, unknown> = {}) => ({ month: "2026-04", currency: "EGP", firstMonth: "2026-01", currentMonth: "2026-04", range: { from: "2026-04-01", to: "2026-04-15" }, paid: { invoices: { items: [] as unknown[] } }, getsVatBack: null as boolean | null, ...label });
function server({ label = {} as Record<string, unknown> } = {}) {
  const sent: { method: string; path: string; body: unknown }[] = [], asked: string[] = [];
  const note = (r: Request) => { sent.push({ method: r.method(), path: new URL(r.url()).pathname.replace(/^.*\/stores\/[^/]+/, ""), body: r.postDataJSON() }); return { json: {} }; };
  const routes: Record<string, unknown> = { ...flags, [`GET ${base}`]: () => { asked.push("vat"); return { json: month(label) }; }, [`PUT ${base}/gets-vat-back`]: note };
  return { routes, sent, asked };
}
async function open(page: Page, s: { routes: Record<string, unknown> } = server(), { role = "OWNER", live = true } = {}) {
  await setupApproved(page, { ...s.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "EGP", ianaTimezone: "Africa/Cairo" }] } } } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(URL_);
}
const row = (page: Page, id: string) => page.locator(`[data-item="${id}"]`);

test("whether the business gets VAT back is asked once, and an older server is not asked", async ({ page }) => {
  const s = server();
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), getsVatBack: null } }) });
  await open(page, s);
  const box = page.getByTestId("vat-back");
  await expect(box.getByRole("button", { name: "Not sure" })).toHaveAttribute("aria-pressed", "true");
  await box.getByRole("button", { name: "Yes" }).click();
  await expect.poll(() => s.sent).toEqual([{ method: "PUT", path: "/business-performance/vat/gets-vat-back", body: { getsVatBack: true } }]);
  await expect(page.getByTestId("vat-back")).toContainText("expenses, product costs and the fees of couriers and payment companies count in profit without their VAT. If no, with it, and the VAT on your ad bills is a cost too.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, server({ label: { getsVatBack: undefined } }));
  await expect(page.getByTestId("vat-invoices")).toBeVisible();
  await expect(page.getByTestId("vat-back")).toHaveCount(0);
});

test("the VAT of an ad bill is said per platform, is never guessed, and holds without spend too", async ({ page }) => {
  const s = server();
  const adBills = [{ provider: "META", name: "Meta ads", vatPercent: 14 }, { provider: "TIKTOK", name: "TikTok ads", vatPercent: null }, { provider: "GOOGLE_ADS", name: "Google Ads", vatPercent: null }];
  s.routes[`PUT ${base}/ad-bills`] = (r: Request) => { s.sent.push({ method: r.method(), path: new URL(r.url()).pathname.replace(/^.*\/vat/, ""), body: r.postDataJSON() }); return { json: {} }; };
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), adBills } }) });
  await open(page, s);
  await expect(row(page, "META")).toContainText("14% on top");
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
  await row(page, "GOOGLE_ADS").getByRole("button", { name: "No VAT on Google Ads" }).click();
  await expect.poll(() => s.sent).toEqual([{ method: "PUT", path: "/ad-bills", body: { provider: "TIKTOK", vatPercent: 14 } }, { method: "PUT", path: "/ad-bills", body: { provider: "GOOGLE_ADS", vatPercent: 0 } }]);
});

test("the VAT in product costs is asked once, with where it is, and says that figures follow later", async ({ page }) => {
  const s = server();
  let said: { vatPercent: number | null; vatOnTop: boolean } = { vatPercent: null, vatOnTop: false };
  s.routes[`PUT ${base}/product-costs`] = (r: Request) => { said = r.postDataJSON(); s.sent.push({ method: r.method(), path: "/product-costs", body: said }); return { json: said }; };
  Object.assign(s.routes, { [`GET ${base}`]: () => ({ json: { ...month(), getsVatBack: null, productCostVat: said } }) });
  await open(page, s);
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

const bills = { paid: { invoices: { items: [invoice] } }, adBills: [{ provider: "META", name: "Meta ads", vatPercent: 14 }], productCostVat: { vatPercent: null, vatOnTop: false } };
test("an analyst reads and cannot answer; a viewer sees no money and asks for none", async ({ page }) => {
  await open(page, server({ label: bills }), { role: "ANALYST" });
  await expect(page.getByTestId("vat-back").getByRole("button", { name: "Yes" })).toBeDisabled();
  await expect(row(page, "META").getByRole("button")).toHaveCount(0);
  await expect(page.getByTestId("vat-questions")).toContainText("Only owners and admins can change this.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const s = server({ label: bills });
  await open(page, s, { role: "VIEWER" });
  await expect(page.getByTestId("finance-expenses")).toContainText("Not available for your role");
  await expect(page.getByTestId("vat-questions")).toHaveCount(0);
  expect(s.asked).toEqual([]);
});

test("sample data shows everything and changes nothing", async ({ page }) => {
  const s = server({ label: { ...bills, dataMode: demoMode } });
  await open(page, s, { live: false });
  await expect(page.getByTestId("vat-questions")).toContainText("Demo data cannot be changed.");
  await expect(row(page, "META").getByRole("button")).toHaveCount(0);
  await expect(row(page, "i1")).toContainText("Customs");
  await expect(page.getByRole("button", { name: /Add a VAT invoice|Remove the invoice/ })).toHaveCount(0);
  expect(s.sent).toEqual([]);
});

test("an invoice that is on no payment is added once and can be removed, in its own month", async ({ page }) => {
  const s = server(), asked: (string | null)[] = [];
  let items: unknown[] = [invoice];
  Object.assign(s.routes, {
    [`GET ${base}`]: (r: Request) => { const m = new URL(r.url()).searchParams.get("month"); asked.push(m); return { json: month({ month: m ?? "2026-04", paid: { fees: {}, invoices: { items: m ? [] : items } } }) }; },
    [`POST ${base}/invoices`]: (r: Request) => { s.sent.push({ method: "POST", path: "/invoices", body: r.postDataJSON() }); return { status: 201, json: {} }; },
    [`DELETE ${base}/invoices/i1`]: () => { s.sent.push({ method: "DELETE", path: "/invoices/i1", body: null }); items = []; return { json: {} }; },
  });
  await open(page, s);
  const box = page.getByTestId("vat-invoices");
  await expect(row(page, "i1")).toContainText("EGP 100 VAT");
  await page.getByRole("button", { name: "Add a VAT invoice" }).click();
  const form = page.getByRole("form", { name: "Add a VAT invoice" });
  await form.getByRole("button", { name: "Add invoice" }).click();
  await expect(form.getByRole("alert")).toContainText("Enter the date, who it is from and the VAT on it.");
  await form.getByLabel("Invoice date").fill("2026-04-09");
  await form.getByRole("textbox", { name: "From", exact: true }).fill("Statement");
  await form.getByLabel("VAT on it (EGP)").fill("75.5");
  await form.getByLabel("It replaces the fees of").selectOption("PAYMOB");
  await form.getByRole("button", { name: "Add invoice" }).click();
  await expect(box.getByRole("status")).toHaveText("Added. It counts in April 2026.");
  expect(s.sent).toHaveLength(1);
  expect(s.sent[0]!.body).toMatchObject({ date: "2026-04-09", name: "Statement", vatAmount: 75.5, covers: "PAYMOB" });
  await box.getByRole("button", { name: "Remove the invoice of Customs" }).click();
  await expect(box.getByRole("status")).toHaveText("Removed. It no longer counts.");
  await expect(row(page, "i1")).toHaveCount(0);
  await box.getByRole("button", { name: "Show March 2026" }).click();
  await expect(box).toContainText("No invoice added in March 2026.");
  expect(asked.at(-1)).toBe("2026-03");
});

test("the old address lands on the VAT answers, and there is no VAT page any more", async ({ page }) => {
  await open(page);
  await page.goto("/app/finance?tab=vat");
  await expect(page).toHaveURL(/tab=expenses&view=settings&part=vat/);
  await expect(page.getByTestId("vat-back")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Finance sections" }).getByRole("link", { name: "VAT" })).toHaveCount(0);
});

test("the expense form asks for the VAT inside the amount", async ({ page }) => {
  const e = expensesServer();
  await setupApproved(page, { ...e.routes, ...flags } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto("/app/finance?tab=expenses&view=settings&part=all");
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
  await expect(note.getByRole("link")).toHaveAttribute("href", "/app/finance?tab=expenses&view=settings&part=vat");
  await form.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect.poll(() => created().map((b) => [b.vatPercent, b.vatOnTop])).toEqual([[14, false]]);
});

test("on a phone nothing scrolls sideways and the controls are big enough", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page, server({ label: { adBills: [{ provider: "META", name: "Meta ads", vatPercent: null }], productCostVat: { vatPercent: null, vatOnTop: false } } }));
  await expect(row(page, "META").getByRole("textbox")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  for (const control of [row(page, "META").getByRole("button", { name: "No VAT on Meta ads" }), row(page, "META").getByRole("textbox"), page.getByTestId("vat-back").getByRole("button", { name: "Yes" }), page.getByRole("button", { name: "Add a VAT invoice" })])
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
