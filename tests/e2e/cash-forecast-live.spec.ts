import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { MESSAGE, TODAY, balances, cashOn, demoMode, empty, forecast } from "./helpers/cash-fixture";
import { delivery, money } from "./helpers/home-live-fixture";
import { goDemo, goLive } from "./helpers/live";
import { openWorkspaceNavigation, testStore } from "./helpers/mock-api";

/* Finance > Cash forecast, and the line about it on Home. */
const at = "/v1/stores/store_test_1/business-performance";
const FORECAST = `GET ${at}/cash-forecast`, BALANCES = `GET ${at}/cash-balances`;
const TAB = "/app/finance?tab=cash";
const role = (r: string) => ({ "GET /v1/stores": { json: { stores: [{ ...testStore, role: r }] } } });
/** Answers like the server: the two choices change the figures. */
const answer = (start?: number) => (r: Request) => { const q = new URL(r.url()).searchParams; return { json: forecast({ start, suggested: q.get("includeSuggested") === "true", ads: Number(q.get("adSpendChangePercent")) }) }; };
async function open(page: Page, routes: Record<string, unknown> = {}, path = TAB) {
  await setupApproved(page, { ...cashOn, [FORECAST]: answer(), [BALANCES]: { json: balances() }, ...routes } as never);
  await page.goto("/app/tracking");
  await goLive(page);
  await page.goto(path);
}
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
const weekly = (page: Page) => page.getByTestId("cash-weeks").locator('[data-week]:visible, [data-testid="cash-blocks"] > li:visible');

test("the page answers in a sentence, then the cash now, the lowest week and what it is built from", async ({ page }) => {
  await open(page);
  const s = page.getByTestId("cash-summary");
  await expect(s).toHaveAttribute("data-state", "BELOW_LEVEL");
  await expect(s).toContainText("Runs low");
  await expect(s).toContainText(MESSAGE.BELOW_LEVEL);
  const f = forecast();
  await expect(page.getByTestId("cash-now")).toContainText("EGP 62,000");
  await expect(page.getByTestId("cash-now")).toContainText("as of Dec 21, 2026");
  await expect(page.getByTestId("cash-lowest")).toContainText(`EGP ${f.lowest.closing.toLocaleString("en-US")}`);
  await expect(page.getByTestId("cash-short")).toContainText("to stay above your lowest comfortable cash");
  await expect(page.getByTestId("cash-short")).toContainText(`EGP ${f.warning.shortBy!.toLocaleString("en-US")}`);
  await expect(page.getByTestId("cash-old")).toHaveCount(0);
  await expect(page.getByTestId("cash-assumptions")).toContainText("follow your last 28 days");
  await expect(page.getByTestId("cash-missing").getByRole("link", { name: "Fill this in" })).toHaveAttribute("href", "/app/business?tab=products");
  // It looks forward from today: no date control here, and it is back on the next tab.
  await expect(page.locator(".mx-daterange-pill")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "Cash forecast" })).toBeVisible();
  await page.getByRole("navigation", { name: "Finance sections" }).getByRole("link", { name: "Costs" }).click();
  await expect(page.locator(".mx-daterange-pill")).toBeVisible();
});

test("every week shows its parts and its stock payments, and the first low week is marked", async ({ page }) => {
  await open(page, {}, `${TAB}&suggested=1`);
  await expect(weekly(page)).toHaveCount(13);
  await expect(weekly(page).nth(1)).toContainText("Nile Textiles");
  await expect(weekly(page).nth(1)).toContainText("Deposit, due Dec 29");
  const low = weekly(page).nth(3);
  await expect(low).toContainText("First low week");
  await expect(low).toContainText("No supplier set");
  await expect(low.getByText("Suggested", { exact: true })).toHaveCount(1);
  await expect(weekly(page).nth(1)).not.toContainText("Suggested");
  await expect(page.getByTestId("cash-weeks").getByText("All amounts in EGP.")).toBeVisible();
  await noSideScroll(page);
});

test("payments from Expenses are in their week, late ones marked, and loans have their own column", async ({ page }) => {
  const f = forecast();
  const due = { expenseId: "e1", name: "Shop rent", kind: "EXPENSE", dueDate: "2026-12-20", amount: 9000, status: "LATE" };
  const weeks = f.weeks.map((w, i) => ({ ...w, out: { ...w.out, cashOnly: i === 1 ? 3000 : 0 }, expensePayments: i === 0 ? [due] : i === 1 ? [{ ...due, expenseId: "e2", name: "Bank loan", kind: "CASH_ONLY", dueDate: "2026-12-29", amount: null, status: "UPCOMING" }] : [] }));
  await open(page, { [FORECAST]: { json: { ...f, weeks } } });
  await expect(weekly(page).nth(0)).toContainText("Expense: Shop rent, due Dec 20EGP 9,000Late");
  await expect(weekly(page).nth(1)).toContainText("Loan or owner: Bank loan, due Dec 29Unknown");
  await expect(page.getByTestId("cash-weeks").getByText("Loans and owner", { exact: true }).locator("visible=true").first()).toBeVisible();
  await noSideScroll(page);
});

test("the two choices ask the server again, stay in the address and are read out", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/cash-forecast")) asked.push(new URL(r.url()).search); });
  await open(page);
  await expect(page.getByTestId("cash-summary")).toBeVisible();
  expect(asked).toEqual(["?weeks=13&includeSuggested=false&adSpendChangePercent=0"]);
  await expect(page.getByTestId("cash-controls")).toContainText("Sales stay the same when you change ad spend here.");
  await page.getByRole("switch", { name: "Include suggested stock orders" }).click();
  await expect(page.getByTestId("cash-scenario")).toHaveText("With suggested stock orders, ad spend as it is now.");
  await expect(page).toHaveURL(/suggested=1/);
  // Several quick changes make one request.
  await page.getByRole("button", { name: "+20% ad spend" }).click();
  await page.getByRole("button", { name: "-50% ad spend" }).click();
  await expect(page.getByTestId("cash-said")).toContainText("With suggested stock orders, ad spend down 50%");
  await expect(page).toHaveURL(/adSpend=-50/);
  await expect(page.getByTestId("cash-controls")).toContainText("Changing ad spend here does not change sales");
  expect(asked.slice(1)).toEqual(["?weeks=13&includeSuggested=true&adSpendChangePercent=0", "?weeks=13&includeSuggested=true&adSpendChangePercent=-50"]);
  const box = page.getByLabel("Change ad spend, percent");
  await box.fill("500");
  await expect(page.getByTestId("cash-controls")).toContainText("Enter a whole number from -100 to 200.");
  await box.fill("35");
  await expect(page).toHaveURL(/adSpend=35/);
  await page.reload();
  await expect(page.getByLabel("Change ad spend, percent")).toHaveValue("35");
  await expect(page.getByRole("switch", { name: "Include suggested stock orders" })).toHaveAttribute("aria-checked", "true");
});

test("while a new answer is on its way the old picture stays, and a late answer is ignored", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((r) => { release = r; });
  await open(page, { [FORECAST]: async (r: Request) => { const ads = Number(new URL(r.url()).searchParams.get("adSpendChangePercent")); if (ads === 20) await held; return { json: forecast({ ads }) }; } });
  await expect(page.getByTestId("cash-summary")).toBeVisible();
  const asked = page.waitForRequest((r) => r.url().includes("adSpendChangePercent=20"));
  await page.getByRole("button", { name: "+20% ad spend" }).click();
  await asked;
  await expect(page.getByTestId("cash-forecast")).toHaveAttribute("aria-busy", "true");
  await expect(page.getByTestId("cash-chart")).toBeVisible();
  await page.getByRole("button", { name: "+50% ad spend" }).click();
  await expect(page.getByTestId("cash-scenario")).toContainText("up 50%");
  const late = page.waitForResponse((r) => r.url().includes("adSpendChangePercent=20"));
  release(); await late;
  await expect(page.getByTestId("cash-scenario")).toContainText("up 50%");
});

test("a failed update keeps the old figures and says what they are for", async ({ page }) => {
  let broken = true;
  await open(page, { [FORECAST]: (r: Request) => (r.url().includes("includeSuggested=true") && broken ? { status: 500, json: { code: "INTERNAL_ERROR", message: "INTERNAL_ERROR" } } : { json: forecast({ suggested: r.url().includes("includeSuggested=true") }) }) });
  await page.getByRole("switch", { name: "Include suggested stock orders" }).click();
  const stale = page.getByTestId("cash-stale");
  await expect(stale).toContainText("The figures below are still for: without suggested stock orders");
  await expect(stale).not.toContainText("INTERNAL");
  broken = false;
  await stale.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("cash-scenario")).toContainText("With suggested stock orders");
  await expect(stale).toHaveCount(0);
});

test("a week with no known balance is a gap and a dash, never 0, and the arrow keys read each week", async ({ page }) => {
  const f = forecast();
  await open(page, { [FORECAST]: { json: { ...f, weeks: f.weeks.map((w, i) => (i === 4 ? { ...w, closing: null, net: null, in: { ...w.in, cod: null, total: null } } : w)) } } });
  // Two moves of the pen: the line stops and starts again.
  expect((await page.getByTestId("cash-balance-line").getAttribute("d"))!.match(/M/g)).toHaveLength(2);
  await expect(page.getByTestId("cash-needs")).toContainText("gaps");
  await expect(weekly(page).nth(4).locator('[data-value-state="unknown"]')).toHaveCount(4);
  await expect(page.getByTestId("cash-weeks")).toContainText("A dash means not known yet");
  const plot = page.getByRole("group", { name: /Cash by week/ });
  await plot.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowRight");
  await expect(plot.getByRole("status")).toContainText("Jan 17 to Jan 23");
  await expect(plot.getByRole("status")).toContainText("Cash at the end Unknown");
  await page.keyboard.press("Escape");
  await expect(plot.getByRole("status")).toBeEmpty();
});

test("a week known to be short warns even when later weeks are not known", async ({ page }) => {
  const f = forecast({ start: 5000 }), at0 = f.weeks.findIndex((w) => w.from === f.warning.week);
  const later = (w: (typeof f.weeks)[number]) => ({ ...w, opening: null, closing: null, net: null, out: { ...w.out, shippingAndFees: null, total: null } });
  const weeks = f.weeks.map((w, i) => (i > at0 ? later(w) : w)), short = weeks[at0]!;
  const partial = { ...f, weeks, lowest: { week: short.from, closing: short.closing }, warning: { ...f.warning, shortBy: -short.closing! }, missing: [
    { key: "courier_fee", text: "Enter what your courier charges for each order.", fixPath: "/app/finance?tab=costs" },
    { key: "payment_date", text: "One purchase has no arrival date.", fixPath: null }, { key: "something_new", text: "Something else is missing.", fixPath: null },
  ] };
  await open(page, { [FORECAST]: { json: partial }, [`GET ${at}/money`]: { json: money() }, "GET /v1/stores/store_test_1/delivery/overview": { json: delivery(false) } });
  const summary = page.getByTestId("cash-summary"), rows = weekly(page), missing = page.getByTestId("cash-missing").getByRole("listitem");
  await expect(summary).toHaveAttribute("data-state", "BELOW_ZERO");
  await expect(summary).toContainText(MESSAGE.BELOW_ZERO);
  await expect(page.getByTestId("cash-short")).toBeVisible();
  await expect(page.getByTestId("cash-lowest")).toContainText("of the weeks that are known");
  await expect(page.getByTestId("cash-needs")).toContainText("gaps");
  await expect(rows.nth(at0).locator('[data-value-state="unknown"]')).toHaveCount(0);
  for (const i of [at0 + 1, 12]) expect(await rows.nth(i).locator('[data-value-state="unknown"]').count()).toBeGreaterThan(0);
  await expect(missing.nth(0).getByRole("link")).toHaveAttribute("href", /\/app\/finance\?tab=costs/);
  await expect(missing.nth(1).getByRole("link")).toHaveAttribute("href", /\/app\/business\?tab=products&view=buying-plan/);
  await expect(missing.nth(2)).toContainText("Something else is missing.");
  await expect(missing.nth(2).getByRole("link")).toHaveCount(0);
  await noSideScroll(page);
  await page.goto("/app/overview");
  await expect(page.getByTestId("cash-alert")).toContainText(MESSAGE.BELOW_ZERO);
});

test("known weeks that may miss a supplier payment are not certain, never good news", async ({ page }) => {
  const f = forecast({ start: 400_000 }), message = "Every week is worked out, but one purchase has no payments yet, so this is not certain.";
  await open(page, { [FORECAST]: { json: { ...f, warning: { state: "UNKNOWN", week: null, shortBy: null, message }, missing: [
    { key: "low_cash_level", text: "Enter the lowest balance you are comfortable with.", fixPath: null },
    { key: "purchase_total", text: "One open purchase has no payments.", fixPath: null },
    { key: "payment_method", text: "Shopify does not say how 40 recent orders were paid.", fixPath: "/app/settings?tab=integrations" },
  ] } } });
  const summary = page.getByTestId("cash-summary");
  await expect(summary).toContainText("Not certain");
  await expect(summary).toContainText(message);
  await expect(summary).toContainText("First thing to fill in: One open purchase has no payments.");
  // The figures stay: lowest week, the line and every row.
  await expect(page.getByTestId("cash-lowest")).toContainText("EGP");
  await expect(page.getByTestId("cash-balance-line")).toBeVisible();
  await expect(weekly(page).nth(0).locator('[data-value-state="unknown"]')).toHaveCount(0);
  await noSideScroll(page);
  // The import of past orders is one press away on Connections, also from the old Settings address.
  await page.getByTestId("cash-missing").getByRole("listitem").nth(2).getByRole("link").click();
  await expect(page).toHaveURL(/\/app\/integrations/);
  await expect(page.getByRole("button", { name: "Sync all Shopify data" })).toBeVisible();
});

test("an overdrawn, old balance shows as a real negative amount with a nudge to the form", async ({ page }) => {
  await open(page, { [FORECAST]: { json: forecast({ start: -4200 }, { balance: { amount: -4200, asOfDate: "2026-12-11", ageDays: 12 } }) } });
  await expect(page.getByTestId("cash-now")).toContainText("-EGP 4,200");
  await expect(page.getByTestId("cash-summary")).toContainText("Runs out");
  await expect(page.getByTestId("cash-short")).toContainText("to stay above zero");
  await expect(page.getByTestId("cash-old")).toContainText("12 days old");
  await page.getByRole("button", { name: "Enter today's balance" }).click();
  await expect(page.getByLabel(/^Cash balance/)).toBeFocused();
});

test("nothing entered yet: the balance comes first with its form, and nothing reads 0", async ({ page }) => {
  const sent: unknown[] = [];
  let has = false;
  await open(page, { [FORECAST]: () => ({ json: has ? forecast() : empty() }), [BALANCES]: () => ({ json: balances(has ? undefined : []) }), [`POST ${at}/cash-balances`]: (r: Request) => { sent.push(r.postDataJSON()); has = true; return { json: { id: "b9", amount: -1250.5, asOfDate: TODAY, note: null, createdAt: "2026-12-23T09:00:00Z" } }; } });
  const start = page.getByTestId("cash-start");
  await expect(start).toContainText("Enter the cash you have today. Everything else starts from it.");
  await expect(page.getByTestId("cash-now")).toContainText("Not entered yet");
  await expect(page.getByTestId("cash-needs")).toContainText("Enter your cash balance");
  await expect(page.getByTestId("cash-chart")).toBeVisible();
  await expect(page.getByTestId("cash-balance-line")).toHaveCount(0);
  await expect(page.getByTestId("cash-assumptions")).toContainText("No courier is connected");
  await expect(page.getByTestId("cash-balances")).toContainText("None entered yet.");
  await expect(page.getByTestId("cash-settings").getByText(/^Not set\./)).toHaveCount(3);
  // Each missing item leads to its own box, and the balance box is the one at the top.
  const missing = page.getByTestId("cash-missing");
  await missing.locator('[data-key="balance"]').getByRole("button", { name: "Fill this in" }).click();
  await expect(start.getByLabel(/^Cash balance/)).toBeFocused();
  await expect(start.getByLabel(/^Cash balance/)).toBeInViewport();
  await missing.locator('[data-key="cod_payout_delay"]').getByRole("button", { name: "Fill this in" }).click();
  await expect(page.getByLabel(/cash on delivery is paid out/)).toBeFocused();
  await start.getByRole("button", { name: "Save balance" }).click();
  await expect(start.getByRole("alert")).toContainText("Enter the amount as a number");
  expect(sent).toEqual([]);
  await start.getByLabel(/^Cash balance/).fill("-1,250.50");
  await start.getByRole("button", { name: "Save balance" }).click();
  await expect(start).toHaveCount(0);
  await expect(page.getByText("Balance saved.").first()).toBeVisible();
  await expect(page.getByTestId("cash-summary")).toHaveAttribute("data-state", "BELOW_LEVEL");
  expect(sent).toEqual([{ amount: -1250.5, asOfDate: TODAY, note: null }]);
});

test("past balances say which one is used; the date stops at the store's today; a refusal is shown in the server's words", async ({ page }) => {
  const sent: unknown[] = [];
  await open(page, { [`POST ${at}/cash-balances`]: (r: Request) => { sent.push(r.postDataJSON()); return { status: 400, json: { code: "FUTURE_DATE", message: "This date has not come yet in your store." } }; } });
  const list = page.getByTestId("cash-balances"), form = page.getByRole("form", { name: "Enter your cash balance" });
  await expect(list).toContainText("The forecast uses the balance with the latest date. If two have the same date, it uses the one saved last.");
  await expect(list).toContainText("-EGP 3,250.50");
  await expect(list).toContainText("Bank and cash box");
  // 09:00 UTC in the store's own time zone (New York), whatever the browser's is.
  await expect(list).toContainText("Saved Dec 21, 2026, 4:00 AM");
  const date = form.getByLabel("Date of this balance");
  await expect(date).toHaveAttribute("max", TODAY);
  await form.getByLabel(/^Cash balance/).fill("1250,50");
  await form.getByRole("button", { name: "Save balance" }).click();
  await expect(form.getByRole("alert")).toContainText("Enter the amount as a number, like 1250.50.");
  await form.getByLabel(/^Cash balance/).fill("5000");
  await date.fill("2026-12-24");
  await form.getByRole("button", { name: "Save balance" }).click();
  await expect(form.getByRole("alert")).toContainText("The date cannot be after today.");
  expect(sent).toEqual([]);
  await date.fill(TODAY);
  await form.getByLabel("Note (optional)").fill("Bank");
  await form.getByRole("button", { name: "Save balance" }).click();
  await expect(form.getByRole("alert")).toContainText("This date has not come yet in your store.");
  await expect(form.getByLabel(/^Cash balance/)).toHaveValue("5000");
  expect(sent).toEqual([{ amount: 5000, asOfDate: TODAY, note: "Bank" }]);
});

test("settings send only what changed, and an emptied one is cleared", async ({ page }) => {
  const sent: unknown[] = [];
  let settings: Record<string, unknown> = { codPayoutDelayDays: 7, cardPayoutDelayDays: 3, lowCashLevel: 20000 }, refuse = false;
  await open(page, { [FORECAST]: () => ({ json: forecast({}, { settings }) }), [`PUT ${at}/cash-settings`]: (r: Request) => { sent.push(r.postDataJSON()); if (refuse) return { status: 403, json: { code: "FORBIDDEN", message: "Forbidden" } }; settings = { ...settings, ...(r.postDataJSON() as object) }; return { json: settings }; } });
  const card = page.getByTestId("cash-settings"), save = card.getByRole("button", { name: "Save settings" });
  await card.getByLabel(/cash on delivery is paid out/).fill("5");
  await save.click();
  await expect(card.getByText("Saved.", { exact: true })).toBeVisible();
  await card.getByLabel(/^Lowest cash/).fill("");
  await save.click();
  await expect(card.getByText(/^Not set\./)).toHaveCount(1);
  await expect(card.getByLabel(/^Lowest cash/)).toHaveValue("");
  expect(sent).toEqual([{ codPayoutDelayDays: 5 }, { lowCashLevel: null }]);
  refuse = true;
  await card.getByLabel(/card payments are paid out/).fill("0");
  await save.click();
  await expect(card.getByRole("alert")).toContainText("Not saved. Only owners and admins can change this.");
});

test("an analyst reads everything and gets no form", async ({ page }) => {
  await open(page, role("ANALYST"));
  await expect(page.getByTestId("cash-now")).toContainText("EGP 62,000");
  const setup = page.getByTestId("cash-setup");
  await expect(setup).toContainText("Only owners and admins can change this.");
  await expect(setup).toContainText("7 days");
  await expect(setup.locator("input")).toHaveCount(0);
  await expect(page.getByRole("switch", { name: "Include suggested stock orders" })).toBeEnabled();
});

test("a viewer sees no money and nothing is asked", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => { if (/cash-(forecast|balances|settings)/.test(r.url())) asked.push(r.url()); });
  await open(page, role("VIEWER"));
  await expect(page.getByTestId("restricted-state")).toBeVisible();
  await expect(page.getByTestId("finance-screen")).not.toContainText("EGP");
  await page.goto("/app/overview");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("cash-alert")).toHaveCount(0);
  expect(asked).toEqual([]);
});

test("an older server: the tab says it is not available yet", async ({ page }) => {
  await open(page, { [FORECAST]: { status: 404, json: { code: "NOT_FOUND", message: "Route not found" } } });
  await expect(page.getByTestId("finance-cash")).toContainText("The cash forecast is not available yet");
  await expect(page.getByTestId("finance-cash").getByRole("button")).toHaveCount(0);
  await expect(page.getByTestId("finance-cash")).not.toContainText("Route");
});

test("a failed first read can be tried again", async ({ page }) => {
  let broken = true;
  await open(page, { [FORECAST]: () => (broken ? { status: 500, json: { code: "INTERNAL_ERROR", message: "INTERNAL_ERROR" } } : { json: forecast() }) });
  const tab = page.getByTestId("finance-cash");
  await expect(tab).toContainText("Could not load the cash forecast");
  await expect(tab).not.toContainText("INTERNAL_ERROR");
  broken = false;
  await tab.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("cash-summary")).toBeVisible();
});

test("demo data: read with the demo flag, and nothing can be saved", async ({ page }) => {
  const flags: (string | undefined)[] = [], writes: string[] = [];
  page.on("request", (r) => { if (/cash-(forecast|balances)/.test(r.url())) { flags.push(r.headers()["x-metrico-data-mode"]); if (r.method() !== "GET") writes.push(r.method()); } });
  await open(page, { [FORECAST]: { json: { ...forecast(), dataMode: demoMode } }, [BALANCES]: { json: { ...balances(), dataMode: demoMode } } }, "/app/tracking");
  await goDemo(page);
  await page.goto(TAB);
  await expect(page.getByTestId("cash-now")).toContainText("EGP 62,000");
  await expect(page.getByTestId("cash-setup")).toContainText("Demo data cannot be changed.");
  await expect(page.getByRole("button", { name: "Save balance" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Save settings" })).toBeDisabled();
  await expect(page.getByTestId("cash-balances")).toContainText("Bank and cash box");
  await page.goto("/app/overview");
  await expect(page.getByTestId("cash-alert")).toContainText(MESSAGE.BELOW_LEVEL);
  expect(new Set(flags)).toEqual(new Set(["demo"]));
  expect(writes).toEqual([]);
});

test("Home has one line when cash runs low or out, and nothing otherwise", async ({ page }) => {
  let reply: Record<string, unknown> = { json: forecast({ start: 5000 }) };
  await open(page, { [`GET ${at}/money`]: { json: money() }, "GET /v1/stores/store_test_1/delivery/overview": { json: delivery(false) }, [FORECAST]: () => reply }, "/app/overview");
  const alert = page.getByTestId("cash-alert");
  await expect(alert.getByRole("alert")).toHaveCount(1);
  await expect(alert).toContainText(MESSAGE.BELOW_ZERO);
  await expect(alert.getByRole("link", { name: "Open Cash forecast" })).toHaveAttribute("href", /\/app\/finance\?tab=cash/);
  await noSideScroll(page);
  for (const next of [{ json: forecast({ start: 400_000 }) }, { json: empty() }, { status: 500, json: { message: "x" } }, { status: 404, json: { code: "NOT_FOUND", message: "x" } }]) {
    reply = next;
    const read = page.waitForResponse((r) => r.url().includes("/cash-forecast"));
    await page.reload(); await read;
    await expect(page.getByTestId("home-screen").locator(".mx-kpi, .mx-metric").first()).toBeVisible();
    await expect(alert).toHaveCount(0);
  }
});

test("the sidebar and the search lead to it", async ({ page }) => {
  await open(page, {}, "/app/finance");
  await openWorkspaceNavigation(page);
  const link = page.getByRole("navigation", { name: "Finance views" }).getByRole("link", { name: "Cash forecast" });
  await expect(link).toHaveAttribute("href", /tab=cash/);
  await link.click();
  await expect(page.getByTestId("cash-summary")).toBeVisible();
  await page.goto("/app/finance");
  await expect(page.getByTestId("finance-money")).toBeVisible();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog");
  await search.locator("input").fill("cash forecast");
  await search.getByText("Cash forecast", { exact: true }).click();
  await expect(page.getByTestId("cash-summary")).toBeVisible();
});

test("on a phone each week is a block, nothing scrolls sideways and controls are big enough to touch", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await open(page, {}, `${TAB}&suggested=1`);
  await expect(page.getByTestId("cash-blocks").locator("> li")).toHaveCount(13);
  await expect(page.getByTestId("cash-blocks")).toBeVisible();
  await expect(page.getByTestId("cash-weeks").locator("table")).toBeHidden();
  await noSideScroll(page);
  for (const el of [page.getByRole("button", { name: "+20% ad spend" }), page.getByRole("button", { name: "Save balance" }), page.getByLabel("Change ad spend, slider"), page.getByLabel(/^Cash balance/)]) expect((await el.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("a link clicked right after a change is followed", async ({ page }) => {
  await open(page);
  await expect(page.getByTestId("cash-summary")).toBeVisible();
  // Both in one go, and the next page held back past the pause, so a late address change would land in between.
  await page.route((u) => u.searchParams.has("_rsc"), async (r) => { await new Promise((ok) => setTimeout(ok, 900)); await r.continue(); });
  await page.evaluate(() => { (document.querySelector('[aria-label="+20% ad spend"]') as HTMLElement).click(); (document.querySelector('.mx-pillnav a[data-tab="costs"]') as HTMLElement).click(); });
  await expect(page).toHaveURL(/tab=costs/);
  await expect(page.getByRole("heading", { level: 1, name: "Costs", exact: true })).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page).toHaveURL(/tab=costs/);
  await expect(page).not.toHaveURL(/adSpend/);
});

test("on a phone the chart's tip stays inside the card, and setup comes before the long list", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  // Seven figures, so the widest amounts are tried too.
  const f = forecast(), big = (n: number) => n * 100;
  await open(page, { [FORECAST]: { json: { ...f, weeks: f.weeks.map((w) => ({ ...w, closing: big(w.closing), in: { ...w.in, total: big(w.in.total) }, out: { ...w.out, total: big(w.out.total) } })) } } });
  const plot = page.getByRole("group", { name: /Cash by week/ }), tip = plot.locator(".mx-cash-tip");
  await plot.focus();
  const card = (await page.locator(".mx-card", { has: plot }).boundingBox())!;
  for (let i = 0; i < 13; i++) {
    await page.keyboard.press("ArrowRight");
    const box = (await tip.boundingBox())!;
    expect(box.x, `week ${i + 1}`).toBeGreaterThanOrEqual(card.x);
    expect(box.x + box.width, `week ${i + 1}`).toBeLessThanOrEqual(card.x + card.width);
    expect(await tip.evaluate((el) => el.scrollWidth - el.clientWidth), `week ${i + 1}`).toBeLessThanOrEqual(0);
  }
  const top = async (id: string) => (await page.getByTestId(id).boundingBox())!.y;
  const order = [await top("cash-chart"), await top("cash-setup"), await top("cash-missing"), await top("cash-weeks"), await top("cash-assumptions")];
  expect(order).toEqual([...order].sort((a, b) => a - b));
});
