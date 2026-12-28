import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

/* Finance > Who owes what: every amount is the server's; one that is not known is never 0. */
const URL_ = "/app/finance?tab=who-owes-what", at = "/v1/stores/store_test_1", base = `${at}/business-performance/who-owes-what`;
const part = (amount: number | null, knownAmount: number, orders: number, unknownOrders = 0) => ({ amount, knownAmount, orders, unknownOrders });
type Days = { cod: number | null; card: number | null };
function answer(days: Days, paidUpTo: string | null, label: Record<string, unknown> = {}) {
  const cod = days.cod === null && !paidUpTo ? { ...part(null, 0, 0), basis: null, reason: "PAYOUT_DAYS_NOT_SET", late: null }
    : { ...part(12_500, 12_500, 9), basis: paidUpTo ? "PAID_UP_TO" : "PAYOUT_DAYS", reason: null, late: paidUpTo ? part(2000, 2000, 2) : null };
  return {
    currency: "EGP", today: "2026-04-15", courier: { connected: true },
    totals: { owedToYou: { amount: null, knownAmount: 13_300 }, youOwe: { amount: 7000, knownAmount: 7000 }, net: null },
    owedToYou: {
      payouts: [
        { key: "cod", kind: "COURIER", name: "Bosta", assumed: false, paidUpTo, payoutDays: days.cod, ...cod, notCollectedYet: part(900, 900, 1), expected: [{ date: "2026-04-18", amount: 12_500 }], fees: { amount: 300, knownAmount: 300, unknownOrders: 0 }, amountAfterFees: 12_200 },
        { key: "paymob", kind: "PAYMENT_COMPANY", name: "Paymob", assumed: false, paidUpTo: null, payoutDays: days.card, ...part(null, 0, 3, 3), basis: days.card === null ? null : "PAYOUT_DAYS", reason: days.card === null ? "PAYOUT_DAYS_NOT_SET" : "ORDER_AMOUNT_UNKNOWN", late: null, notCollectedYet: null, expected: [], fees: null, amountAfterFees: null },
      ],
      customers: { ...part(800, 800, 2), tooMany: false }, unclearOrders: 4,
    },
    youOwe: {
      suppliers: [{ name: "Nile Textiles", amount: null, knownAmount: 5000, lateAmount: 2000, purchasesWithoutPayments: 1, bills: [{ purchaseId: "p1", label: "DEPOSIT", dueDate: "2026-04-01", amount: 2000, late: true }, { purchaseId: "p1", label: "BALANCE", dueDate: null, amount: 3000, late: false }] }],
      expenses: { amount: 2000, knownAmount: 2000, payments: 1, items: [{ expenseId: "e1", periodStart: "2026-03-01", name: "Rent", date: "2026-03-05", amount: 2000 }] }, plannedPurchases: 2,
    },
    notIncluded: ["TAX", "AD_PLATFORM_BILLS", "REFUNDS_NOT_MADE_YET", "COURIER_FEES_FOR_RETURNS"], ...label,
  };
}
function server({ cod = null, card = null, label = {} }: Partial<Days> & { label?: Record<string, unknown> } = {}) {
  const days: Days = { cod, card }, saved: unknown[] = [], reads: string[] = [];
  let paidUpTo: string | null = null;
  const routes: Record<string, unknown> = {
    [`GET ${at}/feature-flags`]: { json: { flags: { "who-owes-what": true } } },
    [`GET ${base}`]: () => { reads.push("all"); return { json: answer(days, paidUpTo, label) }; },
    [`GET ${base}/orders`]: (r: Request) => ({ json: { currency: "EGP", party: { key: new URL(r.url()).searchParams.get("party"), name: "Bosta" }, items: [{ orderId: "o1", name: "#1001", orderDate: "2026-04-01", date: "2026-04-04", amount: 2000, state: "LATE", expectedOn: "2026-04-11" }, { orderId: "o2", name: "#1002", orderDate: "2026-04-10", date: null, amount: null, state: "NOT_COLLECTED_YET", expectedOn: null }], pagination: { page: 1, limit: 50, total: 2, pages: 1 }, ...label } }),
    [`PUT ${at}/business-performance/cash-settings`]: (r: Request) => {
      const body = r.postDataJSON() as { codPayoutDelayDays?: number | null; cardPayoutDelayDays?: number | null };
      saved.push(body);
      if ("codPayoutDelayDays" in body) days.cod = body.codPayoutDelayDays ?? null;
      if ("cardPayoutDelayDays" in body) days.card = body.cardPayoutDelayDays ?? null;
      return { json: { codPayoutDelayDays: days.cod, cardPayoutDelayDays: days.card, lowCashLevel: null } };
    },
    [`PUT ${base}/paid-up-to`]: (r: Request) => { const body = r.postDataJSON() as { paidUpTo: string | null }; saved.push(body); paidUpTo = body.paidUpTo; return { json: answer(days, paidUpTo) }; },
  };
  return { routes, saved, reads };
}
async function open(page: Page, s = server(), { role = "OWNER", live = true } = {}) {
  await setupApproved(page, { ...s.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "EGP", ianaTimezone: "Africa/Cairo" }] } } } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(URL_);
}
const party = (page: Page, key: string) => page.locator(`[data-party="${key}"]`);

test("before the payout days are entered it asks for them, and nothing unknown is shown as 0", async ({ page }) => {
  const s = server();
  await open(page, s);
  await expect(page.getByTestId("owe-to-you")).toContainText("At least EGP 13,300");
  await expect(page.getByTestId("owe-by-you")).toContainText("EGP 7,000");
  await expect(page.getByTestId("owe-net")).toContainText("Unknown");
  await expect(party(page, "cod").getByRole("button", { name: /Bosta/ })).toContainText("Unknown");
  await expect(page.getByTestId("owe-owed")).toContainText("4 recent orders do not say how they were paid, so the total is not complete.");
  await expect(party(page, "cod")).not.toContainText("Nothing is late");
  await party(page, "cod").getByLabel("Tell us how many days Bosta takes to pay you").fill("7");
  await party(page, "cod").getByRole("button", { name: "Save days" }).click();
  await expect(party(page, "cod")).toContainText("Counted as paid 7 days after delivery.");
  await expect(party(page, "cod").getByRole("button", { name: /Bosta/ })).toContainText("EGP 12,500");
  expect(s.saved).toEqual([{ codPayoutDelayDays: 7 }]);
});

test("a row opens: late, expected, fees, orders, and a paid up to day that can be saved and removed", async ({ page }) => {
  const s = server({ cod: 7, card: 3 });
  await open(page, s);
  const row = party(page, "cod");
  await expect(row).not.toContainText("Late:");
  await row.getByRole("button", { name: /Bosta/ }).click();
  await expect(row).toContainText("To see which money is late, enter the day Bosta has paid up to.");
  await expect(row).toContainText("Not collected yet: EGP 900, 1 order. It is in no total.");
  await expect(row).toContainText("Should arrive after feesEGP 12,200");
  await expect(row.locator('[data-order="o1"]')).toContainText("Late");
  await expect(row.locator('[data-order="o2"]')).toContainText("Unknown");
  await row.getByLabel("Bosta has paid everything up to").fill("2026-04-10");
  await row.getByRole("button", { name: "Save", exact: true }).click();
  await expect(row).toContainText("Everything after Apr 10.");
  await expect(row).toContainText("Late: EGP 2,000, 2 orders.");
  await row.getByRole("button", { name: "Remove" }).click();
  await expect(row).toContainText("Counted as paid 7 days after delivery.");
  expect(s.saved).toEqual([{ party: "cod", paidUpTo: "2026-04-10" }, { party: "cod", paidUpTo: null }]);
});

test("what is owed by the business, with the late ones and where to mark them", async ({ page }) => {
  await open(page);
  const you = page.getByTestId("owe-you");
  await expect(you.locator('[data-supplier="Nile Textiles"]')).toContainText("At least EGP 5,000");
  await expect(you.locator('[data-supplier="Nile Textiles"]')).toContainText("1 purchase has no payments entered");
  await expect(you.locator('[data-supplier="Nile Textiles"]')).toContainText("Deposit, due Apr 1, late");
  await expect(you.getByRole("link", { name: "Mark it paid under What to order" })).toHaveAttribute("href", "/app/finance?tab=expenses&view=order");
  await expect(you.getByRole("link", { name: "Rent" })).toHaveAttribute("href", "/app/finance?tab=expenses&month=2026-03");
  await expect(you).toContainText("2 planned purchases are not counted until ordered.");
  await expect(page.getByTestId("owe-outside")).toHaveText("Not in these figures: tax, ad platform bills, refunds not made yet and courier fees for returned parcels.");
});

test("two quick saves leave the newest answer on screen", async ({ page }) => {
  const s = server();
  await open(page, s);
  await party(page, "cod").getByLabel("Tell us how many days Bosta takes to pay you").fill("7");
  await party(page, "paymob").getByLabel("Tell us how many days Paymob takes to pay you").fill("3");
  await party(page, "cod").getByRole("button", { name: "Save days" }).click();
  await party(page, "paymob").getByRole("button", { name: "Save days" }).click();
  await expect(party(page, "cod")).toContainText("Counted as paid 7 days after delivery.");
  await expect(party(page, "paymob")).toContainText("Counted as paid 3 days after the order.");
  expect(s.saved).toEqual([{ codPayoutDelayDays: 7 }, { cardPayoutDelayDays: 3 }]);
});

test("an analyst reads and cannot save", async ({ page }) => {
  await open(page, server(), { role: "ANALYST" });
  await expect(party(page, "cod").getByRole("button", { name: "Save days" })).toBeDisabled();
  await expect(party(page, "cod")).toContainText("Only owners and admins can change this.");
});

test("a viewer sees no money and asks for none", async ({ page }) => {
  const s = server();
  await open(page, s, { role: "VIEWER" });
  await expect(page.getByTestId("finance-money")).toBeVisible();
  await expect(page.getByTestId("who-owes-what")).toHaveCount(0);
  expect(s.reads).toEqual([]);
});

test("sample data reads everything and saves nothing", async ({ page }) => {
  const s = server({ label: { dataMode: demoMode } });
  await open(page, s, { live: false });
  await expect(page.getByTestId("owe-to-you")).toContainText("At least EGP 13,300");
  await expect(party(page, "cod").getByRole("button", { name: "Save days" })).toBeDisabled();
  await expect(party(page, "cod")).toContainText("Demo data cannot be changed.");
  await party(page, "cod").getByRole("button", { name: /Bosta/ }).click();
  await expect(party(page, "cod").locator('[data-order="o1"]')).toContainText("#1001");
  await expect(party(page, "cod").getByRole("link", { name: "#1001" })).toHaveCount(0);
  expect(s.saved).toEqual([]);
});

test("Overview has one card with what is owed both ways and what is late; the full list opens beside it, only while the store has it", async ({ page }) => {
  await open(page, server({ cod: 7 }));
  // The old address opens the list on Overview.
  await expect(page).toHaveURL(/\/app\/finance\?open=owes$/);
  await expect(page.getByRole("dialog")).toContainText("Who owes what");
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL(/\/app\/finance$/);
  const card = page.getByTestId("owes-card");
  await expect(card).toContainText("At least EGP 13,300");
  await expect(card).toContainText("EGP 7,000");
  await expect(card.getByRole("list", { name: "Late" }).getByRole("listitem")).toHaveText(["Nile Textiles, late by youEGP 2,000", "1 bill, late by youEGP 2,000"]);
  await page.getByRole("button", { name: "See the full list" }).click();
  await expect(page.getByTestId("who-owes-what")).toBeVisible();
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, { ...server(), routes: { [`GET ${at}/feature-flags`]: { json: { flags: {} } } } });
  await expect(page.getByTestId("finance-money")).toBeVisible();
  await expect(page.getByTestId("owes-card")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("on a phone nothing scrolls sideways and the controls are big enough", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page, server({ cod: 7 }));
  await party(page, "cod").getByRole("button", { name: /Bosta/ }).click();
  await expect(party(page, "cod").locator('[data-order="o1"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  expect(await party(page, "cod").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  for (const control of [party(page, "cod").getByRole("button", { name: /Bosta/ }), party(page, "cod").getByRole("button", { name: "Save", exact: true }), party(page, "cod").getByLabel("Bosta has paid everything up to")])
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("both sides are drawn as bars, and a part that is not known says so", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("region", { name: "Key numbers" }).locator(".mx-metric")).toHaveCount(3);
  const you = page.getByRole("list", { name: "Owed to you, by who owes it" }), them = page.getByRole("list", { name: "What you owe, by who it is owed to" });
  await expect(you.getByRole("listitem").filter({ hasText: "Paymob" })).toContainText("Unknown");
  await expect(you.getByRole("listitem").filter({ hasText: "Customers" })).toContainText("EGP 800");
  await expect(them.getByRole("listitem").filter({ hasText: "Nile Textiles" })).toContainText("At least EGP 5,000");
  await expect(them.getByRole("listitem").filter({ hasText: "Late expenses" })).toContainText("EGP 2,000");
});
