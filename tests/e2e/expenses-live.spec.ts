import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { expensesServer, payments } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Finance > Expenses: what has to be paid, what the month costs, and every expense in the merchant's groups. */
const TAB = "/app/finance?tab=entries", at = "/v1/stores/store_test_1/costs";
const role = (r: string) => ({ "GET /v1/stores": { json: { stores: [{ ...testStore, role: r }] } } });
async function open(page: Page, routes: Record<string, unknown> = {}, path = TAB, live = true, pays = payments()) {
  const server = expensesServer(live ? { pays } : { label: { dataMode: demoMode } });
  await setupApproved(page, { ...server.routes, ...routes } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(path);
  return server.sent;
}
const row = (page: Page, key: string) => page.getByTestId("to-pay").locator(`[data-payment="${key}"]`);
const said = (page: Page) => page.getByTestId("expenses-said");
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

test("the month says what has to be paid and what it costs, apart; an amount without a rate is left out and said", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("expense-month")).toHaveText("January 2027");
  await expect(page.getByTestId("to-pay-total")).toContainText("To pay in January");
  await expect(page.getByTestId("to-pay-total")).toContainText("At least EGP 14,200");
  await expect(page.getByTestId("to-pay-total")).toContainText("1 amount in another currency left out");
  await expect(page.getByTestId("cost-total")).toContainText("Cost of January");
  await expect(page.getByTestId("cost-total")).toContainText("At least EGP 18,400");
  await expect(page.getByTestId("cash-only-total")).toContainText("EGP 3,000");
  await expect(page.getByTestId("cash-only-total")).toContainText("Not in profit");
  // It has its own month, so the page's date control is not here.
  await expect(page.locator(".mx-daterange-pill")).toHaveCount(0);
  await expect(page.getByText("NO_FX_RATE")).toHaveCount(0);
  await noSideScroll(page);
});

test("late payments come first, also from an earlier month, then the next 7 days, then the rest", async ({ page }) => {
  await open(page);
  const list = page.getByTestId("to-pay");
  await expect(list.locator("section[data-section]")).toHaveCount(4);
  await expect(list.locator("section h3")).toHaveText(["Late", "In the next 7 days", "Later", "Paid"]);
  await expect(row(page, "e-rent/2026-12-01")).toContainText("Dec 28, 2026 for December 2026");
  await expect(row(page, "e-mail/2027-01-01")).toContainText("USD 100 (no exchange rate yet)");
  await expect(row(page, "e-loan/2027-01-01")).toContainText("not in profit");
  await expect(row(page, "e-pay/2027-01-01")).toContainText("planned EGP 5,000, paid on Jan 2");
  await expect(row(page, "e-pay/2027-01-01")).toContainText("EGP 5,200");
});

test("marking a payment paid sends the day and the real amount, and Undo takes it back", async ({ page }) => {
  const sent = await open(page);
  const rent = row(page, "e-rent/2026-12-01");
  await rent.getByRole("button", { name: "Mark as paid" }).click();
  await expect(rent).toContainText("Profit then uses this amount");
  await rent.getByLabel("What you paid (EGP)").fill("0");
  await rent.getByRole("button", { name: "Save as paid" }).click();
  await expect(rent.getByRole("alert")).toContainText("Enter an amount above 0");
  expect(sent).toHaveLength(0);
  await rent.getByLabel("What you paid (EGP)").fill("9,200");
  await rent.getByLabel("Paid on").fill("2027-01-03");
  await rent.getByRole("button", { name: "Save as paid" }).click();
  await expect(said(page)).toContainText("Shop rent, Dec 28, 2026: marked as paid.");
  expect(sent).toEqual([{ method: "POST", path: "/expenses/e-rent/payments/2026-12-01/paid", body: { paidDate: "2027-01-03", amount: 9200 } }]);
  // It belongs to December, so January no longer lists it. December does, and Undo is there.
  await expect(rent).toHaveCount(0);
  await page.getByRole("button", { name: "Show December 2026" }).click();
  await expect(page).toHaveURL(/month=2026-12/);
  await expect(rent).toContainText("paid on Jan 3");
  await rent.getByRole("button", { name: /Undo paid/ }).click();
  await expect(rent.getByRole("button", { name: "Mark as paid" })).toBeVisible();
  expect(sent[1]!.body).toEqual({ paidDate: null });
});

test("a payment with VAT on top shows what leaves the bank, and the amount is typed without that VAT", async ({ page }) => {
  const plan = { ...payments().find((p) => p.expenseId === "e-rent")!, expenseId: "e-rent", name: "Store app plan" };
  const egp = (amount: number) => ({ amount, currency: "EGP", storeAmount: amount, reason: null });
  const pays = [{ ...plan, planned: egp(1000), toPay: egp(1140) }, { ...payments().find((p) => p.expenseId === "e-pay")!, planned: egp(1000), paid: { ...egp(900), date: "2027-01-02" }, toPay: egp(1026) }];
  const sent = await open(page, {}, TAB, true, pays as never);
  const late = row(page, "e-rent/2026-12-01"), paid = row(page, "e-pay/2027-01-01");
  await expect(late.locator(".mx-exp-amount strong")).toHaveText("EGP 1,140");
  await expect(late.getByTestId("vat-on-top")).toHaveText("EGP 1,000 and the VAT on top");
  await expect(paid.locator(".mx-exp-amount strong")).toHaveText("EGP 1,026");
  await expect(paid).toContainText("planned EGP 1,000, without the VAT on top, paid on Jan 2");
  await late.getByRole("button", { name: "Mark as paid" }).click();
  const field = late.getByLabel("What you paid, without the VAT on top (EGP)");
  await expect(field).toHaveValue("1000");
  await noSideScroll(page);
  await late.getByRole("button", { name: "Save as paid" }).click();
  await expect.poll(() => sent.map((s) => s.body.amount)).toEqual([1000]);
});

test("one payment can have its own amount or be skipped, and go back to the plan", async ({ page }) => {
  const sent = await open(page);
  const loan = row(page, "e-loan/2027-01-01");
  await loan.getByRole("button", { name: "Change this payment" }).click();
  await loan.getByLabel(/Amount of this payment only/).fill("2500");
  await loan.getByRole("button", { name: "Save amount" }).click();
  await expect(loan).toContainText("EGP 2,500");
  await expect(loan).toContainText("changed for this payment");
  await loan.getByRole("button", { name: "Change this payment" }).click();
  await loan.getByRole("button", { name: "Skip this payment" }).click();
  await expect(loan).toHaveAttribute("data-status", "SKIPPED");
  await loan.getByRole("button", { name: /Back to the plan/ }).click();
  await expect(loan).toContainText("EGP 3,000");
  expect(sent.map((s) => s.body)).toEqual([{ amount: 2500 }, { skipped: true }, { reset: true }]);
});

test("adding a salary paid for the month before: the form names both months, shows the dates and sends one expense", async ({ page }) => {
  const sent = await open(page);
  await page.getByRole("button", { name: "Add an expense" }).click();
  const form = page.getByRole("form", { name: "Add an expense" });
  await form.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(form.getByRole("alert")).toContainText("Enter a name.");
  await expect(form.getByRole("alert")).toContainText("Choose a group.");
  await form.getByLabel("Name", { exact: true }).fill("Sales team");
  await form.getByLabel("Amount", { exact: false }).first().fill("5000");
  await expect(form).toContainText("If you get VAT back, enter the amount without VAT.");
  await form.getByLabel("Group").selectOption({ label: "Salaries" });
  await form.getByLabel("First payment date").fill("2027-02-01");
  await expect(form.getByTestId("covers-sentence")).toHaveText("The payment on Feb 1 is for February.");
  await form.getByLabel(/The month before/).check();
  await expect(form.getByTestId("covers-sentence")).toHaveText("The payment on Feb 1 is for January.");
  await form.getByRole("button", { name: "New department" }).click();
  await form.getByLabel("Name of the new department").fill("Sales");
  await form.getByRole("button", { name: "Add department" }).click();
  await expect(form.getByLabel("Department (optional)")).toHaveValue("d-1");
  await expect(form.getByTestId("expense-preview")).toContainText("Every month on day 1, for the month before.");
  await expect(form.getByTestId("expense-preview")).toContainText("Mar 1 for February EGP 5,000");
  await form.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(said(page)).toHaveText('"Sales team" added.');
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const { clientRequestId, ...body } = sent[1]!.body;
  expect(String(clientRequestId)).toMatch(/^[0-9a-f-]{36}$/);
  expect(body).toEqual({ name: "Sales team", kind: "EXPENSE", amount: 5000, currencyCode: "EGP", groupId: "g-sal", departmentId: "d-1", paidTo: null, notes: null, repeat: "MONTHLY", payDay: 1, coversMonth: "BEFORE", startDate: "2027-02-01", endDate: null, trackPayments: false });
  await expect(page.getByTestId("all-expenses")).toContainText("Sales team");
});

test("the form warns about a cost that is already counted, and a loan is kept out of profit", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Add an expense" }).click();
  const form = page.getByRole("form", { name: "Add an expense" });
  await form.getByLabel("Name", { exact: true }).fill("Meta ads");
  await form.getByLabel("Amount", { exact: false }).first().fill("900");
  await form.getByLabel("Group").selectOption({ label: "Software" });
  await expect(form.getByTestId("expense-preview")).toContainText("would count it twice");
  await expect(form.getByText("ADS_ALREADY_COUNTED")).toHaveCount(0);
  await form.getByLabel(/Not an expense/).check();
  await expect(form.getByLabel("Group")).toHaveCount(0);
  await expect(form.getByText("This payment is for")).toHaveCount(0);
  await form.getByLabel("First payment date").fill("2027-02-28");
  await expect(form.getByLabel("Always on the last day of the month")).toBeChecked();
  await expect(form.getByTestId("expense-preview")).toContainText("Every month on the last day of the month.");
});

test("all expenses are in the merchant's groups with the month's figure, or by department, and ended ones have their own list", async ({ page }) => {
  await open(page);
  const all = page.getByTestId("all-expenses");
  await expect(all.locator("section[data-group]")).toHaveCount(4);
  await expect(all.locator('[data-group="g-rent"] [data-testid="group-total"]')).toHaveText("January: EGP 9,000");
  await expect(all.locator('[data-group="g-soft"] [data-testid="group-total"]')).toHaveText("January: Unknown");
  await expect(all.locator('[data-group="cash-only"]')).toContainText("never lower your profit");
  await expect(all.locator('[data-expense="e-rent"]')).toContainText("Late payment: Dec 28, 2026.");
  await expect(all.locator('[data-expense="e-pay"]')).toContainText("Every month on day 1, for the month before");
  await expect(all.locator('[data-expense="e-pay"]')).toContainText("EGP 6,000 from Jan 1");
  await all.getByRole("button", { name: "By department" }).click();
  await expect(all.locator('[data-group="d-pack"]')).toContainText("Packing team salaries");
  await expect(all.locator('[data-group="none"]')).toContainText("Shop rent");
  await all.getByRole("button", { name: "Ended" }).click();
  await expect(all).toContainText("No expense has ended.");
});

test("a change starts from a month; ending says the last payment and refuses a month that is over", async ({ page }) => {
  const sent = await open(page);
  await page.locator('[data-expense="e-pay"]').getByRole("button").click();
  const panel = page.getByRole("dialog");
  await expect(panel).toContainText("One by one", { ignoreCase: true });
  await panel.getByRole("button", { name: "Change from a date" }).click();
  await expect(panel).toContainText("The month the payment is for, not the month it is paid in.");
  await panel.getByLabel("Starting with").selectOption({ label: "February" });
  await panel.getByLabel(/New amount/).fill("6500");
  await panel.getByRole("button", { name: "Save change" }).click();
  await expect(said(page)).toContainText("changes from February");
  expect(sent[0]!.body).toEqual({ fromDate: "2027-02-01", amount: 6500 });
  await panel.getByRole("button", { name: "End it" }).click();
  // For the month before: January is paid on 1 February, so it ends in February.
  await expect(panel.getByTestId("end-check")).toHaveText("Last payment: Feb 1, for January.");
  await panel.getByRole("button", { name: "End this expense" }).click();
  await expect(panel).toContainText("Last payment: Feb 1, for January.");
  expect(sent[1]).toEqual({ method: "POST", path: "/expenses/e-pay/end", body: { endDate: "2027-02-28" } });
});

test("an end that is too early offers the earliest one", async ({ page }) => {
  const sent = await open(page);
  await page.locator('[data-expense="e-rent"]').getByRole("button").click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "End it" }).click();
  await panel.getByLabel("Last month it is for").selectOption({ label: "December 2026" });
  await expect(panel.getByTestId("end-check")).toContainText("The earliest end is Jan 1.");
  await expect(panel.getByRole("button", { name: "End this expense" })).toBeDisabled();
  await panel.getByRole("button", { name: "End it then" }).click();
  await panel.getByRole("button", { name: "End this expense" }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]!.body).toEqual({ endDate: "2027-01-01" });
});

test("removing says which past months change and offers to end it instead; a paid payment stops it", async ({ page }) => {
  const sent = await open(page);
  await page.locator('[data-expense="e-rent"]').getByRole("button").click();
  const panel = page.getByRole("dialog");
  await panel.getByRole("button", { name: "Remove it" }).click();
  const box = panel.getByTestId("removal");
  await expect(box).toContainText("October 2026EGP 1,000 more cost");
  await expect(box).toContainText("November 2026EGP 9,000 less cost");
  await expect(box).toContainText("December 2026amount not known");
  await expect(box).toContainText("Removing brings that cost back, and it goes on every month.");
  await expect(box.getByRole("button", { name: "End it instead" })).toBeVisible();
  await box.getByRole("button", { name: "Remove it" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator('[data-expense="e-rent"]')).toHaveCount(0);
  expect(sent[0]!.method).toBe("DELETE");
  await page.locator('[data-expense="e-pay"]').getByRole("button").click();
  await panel.getByRole("button", { name: "Remove it" }).click();
  await expect(box).toContainText("Undo that first");
  await expect(box.getByRole("button", { name: "Remove it" })).toHaveCount(0);
});

test("an older cost can get a payment day, and the older one-off expenses are still there", async ({ page }) => {
  const sent = await open(page);
  const old = page.getByTestId("older-costs");
  await expect(old).toContainText("Storage unit");
  await expect(page.getByTestId("older-once")).toContainText("Photo shoot");
  await old.getByRole("button", { name: "Add a payment day to Storage unit" }).click();
  await old.getByRole("textbox", { name: /^Payment day/ }).fill("5");
  await old.getByLabel("Group").selectOption({ label: "Rent" });
  await old.getByRole("button", { name: "Save payment day" }).click();
  await expect(said(page)).toContainText("Next payment: Feb 5.");
  await expect(old).toHaveCount(0);
  expect(sent[0]!.body).toEqual({ payDay: 5, groupId: "g-rent", departmentId: null, trackPayments: false });
});

test("an analyst reads everything and changes nothing; a viewer sees no money and asks for none", async ({ page }) => {
  await open(page, role("ANALYST"));
  await expect(page.getByTestId("to-pay")).toContainText("Shop rent");
  await expect(page.getByText("Only owners and admins can change this.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Mark as paid|Add an expense|Add a payment day/ })).toHaveCount(0);
  await page.locator('[data-expense="e-rent"]').getByRole("button").click();
  await expect(page.getByTestId("expense-detail")).toContainText("Building owner");
  await expect(page.getByRole("dialog").getByRole("button", { name: /Remove it|End it/ })).toHaveCount(0);
});
test("a viewer sees Not available for your role and no expense is asked for", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/costs/expense")) asked.push(r.url()); });
  await open(page, role("VIEWER"));
  await expect(page.getByTestId("finance-entries")).toContainText("Not available for your role");
  expect(asked).toEqual([]);
});

test("demo data is read-only", async ({ page }) => {
  await open(page, {}, TAB, false);
  await expect(page.getByTestId("to-pay")).toContainText("Shop rent");
  await expect(page.getByText("Demo data cannot be changed.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Mark as paid|Add an expense/ })).toHaveCount(0);
});

test("a store without it keeps its monthly and one-off lists; a failed read says so and tries again", async ({ page }) => {
  await open(page, { [`GET ${at}/expenses`]: { status: 404, json: { error: { code: "EXPENSES_NOT_ENABLED", message: "Expenses are not on for this store." } } } });
  await expect(page.getByTestId("finance-entries-live")).toContainText("Photo shoot");
  await expect(page.getByText("EXPENSES_NOT_ENABLED")).toHaveCount(0);
});
test("a failed read says so and tries again", async ({ page }) => {
  let fail = true;
  const ok = expensesServer().routes[`GET ${at}/expenses`] as (r: unknown) => unknown;
  await open(page, { [`GET ${at}/expenses`]: (r: unknown) => (fail ? { status: 500, json: { message: "The server is busy." } } : ok(r)) });
  await expect(page.getByText("Could not load your expenses")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("to-pay")).toContainText("Shop rent");
});

test("on the Costs tab a server fault says so and does not bring the old lists back", async ({ page }) => {
  let fail = true;
  const ok = expensesServer().routes[`GET ${at}/expenses`] as (r: unknown) => unknown;
  await open(page, { [`GET ${at}/expenses`]: (r: unknown) => (fail ? { status: 500, json: { message: "The server is busy." } } : ok(r)) }, "/app/finance?tab=costs");
  await expect(page.getByText("The server is busy.")).toBeVisible();
  await expect(page.getByTestId("fixed-costs")).toHaveCount(0);
  fail = false;
  await page.getByRole("button", { name: "Try again" }).last().click();
  await expect(page.getByTestId("expenses-link")).toBeVisible();
});

test("the Costs tab points here instead of keeping a second list", async ({ page }) => {
  await open(page, {}, "/app/finance?tab=costs");
  await page.getByTestId("expenses-link").getByRole("link", { name: "Open Expenses" }).click();
  await expect(page.getByTestId("to-pay")).toBeVisible();
});

test("what is to pay is drawn by group and by department, as the server added it up", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("region", { name: "January" }).locator(".mx-metric")).toHaveCount(3);
  const groups = page.getByRole("list", { name: "To pay in January, by group" });
  await expect(groups.getByRole("listitem").filter({ hasText: "Rent" })).toContainText("EGP 9,000");
  await expect(groups.getByRole("listitem").filter({ hasText: "Software" })).toContainText("Unknown");
  await expect(page.getByRole("list", { name: "To pay in January, by department" }).getByRole("listitem").filter({ hasText: "Packing" })).toContainText("EGP 5,200");
});
