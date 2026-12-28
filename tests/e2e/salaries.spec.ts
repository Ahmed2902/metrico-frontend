import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { expense, expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";

/* Finance > Expenses: a salary typed once. The pay and the totals are the server's. */
const at = "/v1/stores/store_test_1", base = `${at}/costs/salaries`;
const part = (expenseId: string, amount: number) => ({ expenseId, amount, payDay: 28, nextPayment: null, nextChange: null });
const salary = (over: Record<string, unknown> = {}) => ({ id: "s1", name: "Packing team", departmentName: "Packing", currencyCode: "EGP", state: "ACTIVE", fromMonth: "2026-01", lastMonth: null, pay: part("e-pay", 8900), incomeTax: null, employeeInsurance: part("e-emp", 1100), companyInsurance: part("e-com", 1875), gross: 10_000, total: 11_875, canRemove: true, ...over });
const rows = [expense("e-emp", "Packing team, insurance (employee)", { salaryId: "s1", salaryPart: "EMPLOYEE_INSURANCE", groupId: "g-sal", amount: 1100 }), expense("e-pay", "Packing team", { salaryId: "s1", salaryPart: "PAY", groupId: "g-sal", amount: 8900 })];

function server({ label = {} as Record<string, unknown> } = {}) {
  const e = expensesServer({ rows: rows as never, label }), sent: { method: string; path: string; body: unknown }[] = [], asked: string[] = [];
  const note = (r: Request) => { const body = r.postDataJSON(); sent.push({ method: r.method(), path: new URL(r.url()).pathname.replace(/^.*\/costs/, ""), body }); return body as Record<string, unknown>; };
  Object.assign(e.routes, {
    [`GET ${base}`]: { json: { currency: "EGP", today: "2026-12-23", items: [salary()], ...label } },
    [`GET ${base}/s1`]: { json: { ...salary(), ...label } },
    [`GET ${base}/insurance`]: (r: Request) => { const q = new URL(r.url()).searchParams; asked.push(`insurance?${q}`); return { json: { available: true, employeePercent: Number(q.get("employeePercent") ?? 11), companyPercent: Number(q.get("companyPercent") ?? 18.75), employeeInsurance: 1100, companyInsurance: 1875, insuredWage: 10_000, rates: { year: 2026, outOfDate: true, lowestWage: 2700, highestWage: 16_700 } } }; },
    [`POST ${base}/preview`]: (r: Request) => { const b = r.postDataJSON() as { incomeTax: number | null }; return { json: { ...label, currency: "EGP", gross: 10_000, pay: 8900, total: 11_875, notEntered: b.incomeTax === null ? ["INCOME_TAX"] : [], parts: [{ part: "PAY", amount: 8900, payments: [], pastMonths: null, lastPayment: null, hints: [] }] } }; },
    [`POST ${base}`]: (r: Request) => ({ status: 201, json: { ...salary(), name: String(note(r).name) } }),
    [`POST ${base}/s1/changes`]: (r: Request) => { note(r); return { json: salary() }; },
    [`POST ${base}/s1/end`]: (r: Request) => { note(r); return { json: salary() }; },
    [`DELETE ${base}/s1`]: (r: Request) => { sent.push({ method: r.method(), path: "/salaries/s1", body: null }); return { json: { id: "s1", removed: true } }; },
  });
  return { routes: e.routes, sent, asked };
}
async function open(page: Page, s: { routes: Record<string, unknown> } = server(), live = true) {
  await setupApproved(page, s.routes as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto("/app/finance?tab=expenses&view=settings&part=all");
}

test("a salary is typed once: insurance suggested, the pay shown by the server, unknown tax left unknown", async ({ page }) => {
  const s = server();
  await open(page, s);
  await page.getByRole("button", { name: "Add salary" }).click();
  const form = page.getByRole("form", { name: "Add a salary" });
  await form.getByRole("button", { name: "Add salary" }).click();
  await expect(form.getByRole("alert")).toContainText("Enter a name.");
  await expect(form.getByRole("alert")).toContainText("Enter the income tax, or choose None or I don't know yet.");
  await form.getByLabel("Name", { exact: true }).fill("Sales");
  await form.getByLabel("Gross salary a month (EGP)").fill("10000");
  await form.getByLabel("Details (optional)").fill("Works on Fridays too");
  await form.getByLabel("Income tax: what is known").selectOption("unknown");
  await form.getByRole("button", { name: "Suggest insurance" }).click();
  await expect(form.getByLabel("Employee's insurance a month")).toHaveValue("1100");
  await expect(form.getByLabel("Company's insurance a month")).toHaveValue("1875");
  await expect(form.getByTestId("salary-insurance")).toContainText("These limits are of 2026 and may have changed.");
  const preview = form.getByTestId("salary-preview");
  await expect(preview).toContainText("The employee is paid EGP 8,900 a month. It costs you EGP 11,875 a month.");
  await expect(preview).toContainText("Not in these figures: income tax.");
  await form.getByRole("button", { name: "Add salary" }).click();
  await expect.poll(() => s.sent.length).toBe(1);
  expect(s.sent[0]!.body).toMatchObject({ name: "Sales", notes: "Works on Fridays too", gross: 10_000, incomeTax: null, employeeInsurance: 1100, companyInsurance: 1875, lastMonth: null, pay: { payDay: 28, coversMonth: "SAME" }, tax: { payDay: 15, coversMonth: "BEFORE" }, insurance: { payDay: 15, coversMonth: "BEFORE" }, trackPayments: false });
});

test("the parts stand together; the salary opens, changes, ends and is removed", async ({ page }) => {
  const s = server();
  await open(page, s);
  const group = page.locator('[data-salary="s1"]');
  await expect(group.locator("[data-expense]")).toHaveCount(2);
  await expect(group.locator("[data-expense]").first()).toHaveAttribute("data-expense", "e-pay");
  await group.getByRole("button", { name: "Open the salary of Packing team" }).click();
  const detail = page.getByTestId("salary-detail");
  await expect(detail.locator('[data-part="INCOME_TAX"]')).toContainText("Not entered");
  await expect(detail.locator('[data-part="PAY"]')).toContainText("EGP 8,900");
  const change = detail.getByRole("form", { name: "Change the salary" });
  await expect(change.getByLabel("Income tax: what is known")).toHaveValue("unknown");
  await change.getByLabel("Income tax: what is known").selectOption("none");
  await change.getByRole("button", { name: "Save the change" }).click();
  await expect.poll(() => s.sent.length).toBe(1);
  await detail.getByRole("button", { name: "End with this month" }).click();
  await expect.poll(() => s.sent.length).toBe(2);
  await detail.getByRole("button", { name: "Remove salary" }).click();
  await detail.getByRole("button", { name: "Yes, remove it" }).click();
  await expect.poll(() => s.sent.length).toBe(3);
  expect(s.sent.map((x) => `${x.method} ${x.path}`)).toEqual(["POST /salaries/s1/changes", "POST /salaries/s1/end", "DELETE /salaries/s1"]);
  expect(s.sent[0]!.body).toMatchObject({ gross: 10_000, incomeTax: 0, employeeInsurance: 1100, companyInsurance: 1875 });
});

test("the details of a salary are kept on its pay and can change; an older server is not asked", async ({ page }) => {
  const s = server(), sent: unknown[] = [];
  let notes: string | null = "Two people";
  await open(page, { routes: { ...s.routes, [`GET ${base}/s1`]: () => ({ json: { ...salary(), notes } }), [`PATCH ${at}/costs/expenses/e-pay`]: (r: Request) => { sent.push(r.postDataJSON()); notes = (r.postDataJSON() as { notes: string }).notes; return { json: {} }; } } });
  await page.getByRole("button", { name: "Open the salary of Packing team" }).click();
  const detail = page.getByTestId("salary-detail");
  await expect(detail.getByTestId("salary-details")).toHaveText("Two people");
  await detail.getByRole("button", { name: "Change the details" }).click();
  await detail.getByRole("textbox", { name: "Details" }).fill("Three people from May");
  await detail.getByRole("button", { name: "Save details" }).click();
  await expect(detail.getByTestId("salary-details")).toHaveText("Three people from May");
  expect(sent).toEqual([{ notes: "Three people from May" }]);
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, server());
  await page.getByRole("button", { name: "Open the salary of Packing team" }).click();
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("button", { name: /details/ })).toHaveCount(0);
});

test("a name with a comma stays whole, and an ended salary can only be removed", async ({ page }) => {
  const s = server();
  const ended = { ...salary(), name: "Adel, Sara", state: "ENDED", lastMonth: "2026-11" };
  const list = expensesServer({ rows: [expense("e-pay", "Adel, Sara", { salaryId: "s1", salaryPart: "PAY" })] as never }).routes;
  await open(page, { routes: { ...s.routes, [`GET ${at}/costs/expenses`]: list[`GET ${at}/costs/expenses`], [`GET ${base}/s1`]: { json: ended } } });
  await page.getByRole("button", { name: "Open the salary of Adel, Sara" }).click();
  const detail = page.getByTestId("salary-detail");
  await expect(detail).toContainText("This salary has ended.");
  await expect(detail.getByRole("form")).toHaveCount(0);
  await expect(detail.getByRole("button", { name: "Remove salary" })).toBeVisible();
});

test("a part said to be none reads None, and the change starts there", async ({ page }) => {
  const s = server();
  await open(page, { routes: { ...s.routes, [`GET ${base}/s1`]: { json: { ...salary(), none: ["INCOME_TAX"] } } } });
  await page.getByRole("button", { name: "Open the salary of Packing team" }).click();
  await expect(page.locator('[data-part="INCOME_TAX"]')).toContainText("None");
  await expect(page.getByLabel("Income tax: what is known")).toHaveValue("none");
});

test("when the salaries cannot be read it says so, and trying again brings Add salary back", async ({ page }) => {
  let fail = true;
  const s = server();
  await open(page, { routes: { ...s.routes, [`GET ${base}`]: () => (fail ? { status: 500, json: { message: "The server is busy." } } : { json: { currency: "EGP", today: "2026-12-23", items: [salary()] } }) } });
  await expect(page.getByText("Could not load your salaries")).toBeVisible();
  await expect(page.getByTestId("all-expenses")).toContainText("Packing team");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("button", { name: "Add salary" })).toBeVisible();
});

test("an older server has no Add salary and lists expenses as before", async ({ page }) => {
  const e = expensesServer();
  await open(page, { routes: { ...e.routes, [`GET ${base}`]: { status: 404, json: { error: { code: "NOT_FOUND", message: "Not found" } } } } });
  await expect(page.getByRole("button", { name: "Add an expense" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add salary" })).toHaveCount(0);
  await expect(page.locator("[data-salary]")).toHaveCount(0);
});

test("sample data shows a salary, lets the form be tried, and changes nothing", async ({ page }) => {
  const s = server({ label: { dataMode: demoMode } });
  await open(page, s, false);
  await expect(page.getByText("Demo data cannot be changed.")).toBeVisible();
  await page.getByRole("button", { name: "Try adding a salary" }).click();
  const form = page.getByRole("form", { name: "Add a salary" });
  await form.getByLabel("Name", { exact: true }).fill("Sales");
  await form.getByLabel("Gross salary a month (EGP)").fill("10000");
  for (const label of ["Income tax", "Employee's insurance", "Company's insurance"]) await form.getByLabel(`${label}: what is known`).selectOption("none");
  await expect(form.getByTestId("salary-preview")).toContainText("The employee is paid EGP 8,900 a month.");
  await expect(form.getByRole("button", { name: "Add salary" })).toBeDisabled();
  expect(s.sent).toEqual([]);
  await page.keyboard.press("Escape");
  await page.locator('[data-salary="s1"]').getByRole("button", { name: "Open the salary of Packing team" }).click();
  await expect(page.getByTestId("salary-detail")).toContainText("Demo data cannot be changed.");
  await expect(page.getByTestId("salary-detail").getByRole("form")).toHaveCount(0);
});
