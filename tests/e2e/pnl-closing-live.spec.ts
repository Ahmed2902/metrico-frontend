import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { demoMode } from "./helpers/cash-fixture";
import { expensesServer } from "./helpers/expenses-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { pnlServer, statement } from "./helpers/pnl-fixture";

/* Finance > Profit and loss: closing a month, seeing what changed since, and opening it again. */
const URL_ = "/app/finance?tab=profit-and-loss", at = "/v1/stores/store_test_1", base = `${at}/business-performance/profit-and-loss`;
const figure = (amount: number | null) => ({ amount, state: amount === null ? "PARTIAL" : "KNOWN" });
const checklist = [
  { code: "PRODUCT_COST", count: 3, fixPath: "/app/finance?tab=costs", needsAccept: true },
  { code: "SHOPIFY_NOT_READ", count: null, fixPath: "/app/integrations#shopify-integration", date: "2026-03-30", needsAccept: true },
  { code: "RETURNS_BY_SETTING", count: 2, fixPath: "/app/finance?tab=returns&month=2026-03", needsAccept: false },
  { code: "NO_EXPENSES", count: null, fixPath: "/app/finance?tab=entries&month=2026-03", needsAccept: false },
];
const changes = [{ key: "expense:util", label: "Utilities", section: "EXPENSES", kind: "LINE", sign: -1, closed: 500, closedState: "KNOWN", now: 1200, nowState: "KNOWN", difference: 700 },
  { key: "netProfit", label: "Net profit", section: "EXPENSES", kind: "TOTAL", sign: 0, closed: null, closedState: "PARTIAL", now: 11_300, nowState: "KNOWN", difference: null }];
const version = (n: number, over: { closedBy?: string | null; acceptedMissing?: boolean; reopenedAt?: string; reopenedBy?: string; reopenReason?: string } = {}) => ({ version: n, currency: "EGP", closedAt: `2026-04-0${n}T09:00:00.000Z`, closedBy: "Mona" as string | null, acceptedMissing: false, netSales: figure(86_000), netProfit: figure(12_000), reopenedAt: null as string | null, reopenedBy: null as string | null, reopenReason: null as string | null, ...over });

function server({ closed = false, stale = false, raced = false, label = {} as Record<string, unknown> } = {}) {
  let history = closed ? [version(2), version(1, { closedBy: null, reopenedAt: "2026-04-01T12:00:00.000Z", reopenedBy: "Omar", reopenReason: "A bill came late" })] : [];
  const posts: unknown[] = [], asked: string[] = [];
  const isClosed = () => history.some((v) => v.reopenedAt === null);
  const state = (month: string) => month !== "2026-03" ? { month, status: "NOT_OVER", checklist: null, needsAccept: false, fingerprint: null, netSales: null, netProfit: null, history: [] }
    : isClosed() ? { month, status: "CLOSED", checklist: null, needsAccept: false, fingerprint: null, netSales: null, netProfit: null, history }
    : { month, status: "OPEN", checklist, needsAccept: true, fingerprint: (posts.length ? "b" : "a").repeat(32), netSales: figure(86_000), netProfit: figure(null), history };
  const s = pnlServer({ label });
  Object.assign(s.routes, {
    [`GET ${base}`]: (r: Request) => {
      const q = new URL(r.url()).searchParams, month = q.get("month") ?? "2026-04", now = q.get("figures") === "now";
      asked.push(`${month}${now ? " now" : ""}`);
      const closing = month === "2026-03" && isClosed() && !now ? { version: history[0]!.version, closedAt: history[0]!.closedAt, acceptedMissing: false, rulesChanged: false, changes } : null;
      return { json: { ...statement({ month, scale: now ? 2 : 1 }), closing, previousClosed: false, comparison: "SAME_RULES", ...label } };
    },
    [`GET ${base}/closing`]: (r: Request) => ({ json: { ...state(new URL(r.url()).searchParams.get("month")!), ...label } }),
    [`POST ${base}/closing`]: (r: Request) => {
      posts.push(r.postDataJSON());
      if (raced) { history = [version(1, { closedBy: "Omar" })]; return { status: 409, json: { error: { code: "MONTH_ALREADY_CLOSED", message: "Closed already." } } }; }
      if (stale && posts.length === 1) return { status: 409, json: { error: { code: "MONTH_FIGURES_CHANGED", message: "Changed." } } };
      history = [version(history.length + 1, { acceptedMissing: true }), ...history];
      return { status: 201, json: state("2026-03") };
    },
    [`POST ${base}/closing/reopen`]: (r: Request) => {
      posts.push(r.postDataJSON());
      const opened = raced;
      history = history.map((v) => (v.reopenedAt ? v : { ...v, reopenedAt: "2026-04-05T10:00:00.000Z", reopenedBy: "Mona", reopenReason: (r.postDataJSON() as { reason: string }).reason }));
      return opened ? { status: 409, json: { error: { code: "MONTH_NOT_CLOSED", message: "Not closed." } } } : { json: state("2026-03") };
    },
  });
  return { ...s, posts, asked };
}
async function open(page: Page, s: { routes: Record<string, unknown> } = server(), { role = "OWNER", live = true, month = "2026-03" } = {}) {
  await setupApproved(page, { ...expensesServer().routes, ...s.routes, "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "EGP", ianaTimezone: "Africa/Cairo" }] } } } as never);
  await page.goto("/app/tracking");
  if (live) await goLive(page);
  await page.goto(`${URL_}&month=${month}`);
}
const card = (page: Page) => page.getByTestId("pnl-close");

test("an open month shows what is missing, and is closed only once that is accepted", async ({ page }) => {
  const s = server();
  await open(page, s);
  await expect(card(page)).toContainText("3 sold units have no product cost.");
  await expect(card(page)).toContainText("Shopify has not been read since the month ended. The last day read is Mar 30.");
  await expect(card(page)).toContainText("2 returned orders count as back in stock because of your setting");
  await expect(card(page)).toContainText("No expenses are recorded for this month.");
  await expect(card(page).getByRole("link", { name: "Add product costs" })).toHaveAttribute("href", "/app/finance?tab=costs");
  await expect(card(page)).toContainText("Net sales, as it will be closedEGP 86,000");
  await expect(card(page)).toContainText("Net profit, as it will be closedUnknown");
  const button = card(page).getByRole("button", { name: "Close this month" });
  await expect(button).toBeDisabled();
  await card(page).getByLabel("Close it anyway. What is missing stays Unknown.").check();
  await button.click();
  await expect(page.getByTestId("pnl-closed")).toContainText("by Mona, version 1. It was closed with something missing.");
  expect(s.posts).toEqual([{ month: "2026-03", fingerprint: "a".repeat(32), acceptMissing: true }]);
});

test("figures that changed while looking are read again and said", async ({ page }) => {
  const s = server({ stale: true });
  await open(page, s);
  const accept = card(page).getByLabel("Close it anyway. What is missing stays Unknown.");
  await accept.check();
  const reads = s.asked.filter((m) => m === "2026-03").length;
  await card(page).getByRole("button", { name: "Close this month" }).click();
  // The statement above is read again too, so it cannot show other figures than the list.
  await expect.poll(() => s.asked.filter((m) => m === "2026-03").length).toBeGreaterThan(reads);
  await expect(page.getByTestId("pnl-close-error")).toHaveText("The figures changed while you were looking. Check them and close the month again.");
  await expect(accept).not.toBeChecked();
  await accept.check();
  await card(page).getByRole("button", { name: "Close this month" }).click();
  await expect(page.getByTestId("pnl-closed")).toBeVisible();
  expect((s.posts[1] as { fingerprint: string }).fingerprint).toBe("b".repeat(32));
});

test("when someone else closed it first, everything is read again and said", async ({ page }) => {
  const s = server({ raced: true });
  await open(page, s);
  await card(page).getByLabel("Close it anyway. What is missing stays Unknown.").check();
  const reads = s.asked.filter((m) => m === "2026-03").length;
  await card(page).getByRole("button", { name: "Close this month" }).click();
  await expect(page.getByTestId("pnl-closed")).toContainText("by Omar, version 1.");
  await expect(page.getByTestId("pnl-closing-notice")).toHaveText("Someone else closed this month a moment ago.");
  // The statement was asked for again, and the closed card has the changes that come with it.
  expect(s.asked.filter((m) => m === "2026-03").length).toBeGreaterThan(reads);
  await expect(page.locator('[data-change="expense:util"]')).toBeVisible();
});

test("when someone else opened it again first, everything is read again and said", async ({ page }) => {
  const s = server({ closed: true, raced: true });
  await open(page, s);
  const closed = page.getByTestId("pnl-closed");
  await closed.getByRole("button", { name: "Open again" }).click();
  await closed.getByLabel("Why is it opened again?").fill("A refund");
  const reads = s.asked.filter((m) => m === "2026-03").length;
  await closed.getByRole("button", { name: "Open the month" }).click();
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId("pnl-closing-notice")).toHaveText("Someone else opened this month again a moment ago.");
  expect(s.asked.filter((m) => m === "2026-03").length).toBeGreaterThan(reads);
  await expect(closed).toHaveCount(0);
});

test("a closed month shows who closed it, what changed, the figures of now, and opens again with a reason", async ({ page }) => {
  const s = server({ closed: true });
  await open(page, s);
  const closed = page.getByTestId("pnl-closed");
  await expect(closed).toContainText("Closed on Apr 2, 2026 by Mona, version 2.");
  await expect(closed.locator('[data-change="expense:util"] td')).toHaveText(["500", "1,200", "+700"]);
  await expect(closed.locator('[data-change="netProfit"] td')).toHaveText(["Unknown", "11,300", "Unknown"]);
  await expect(page.getByTestId("pnl-history")).toContainText("Opened again on Apr 1, 2026 by Omar: A bill came late");
  await expect(page.locator('[data-line="grossSales"] td').first()).toHaveText("100,000");
  await closed.getByRole("button", { name: "As they are now" }).click();
  await expect(page.locator('[data-line="grossSales"] td').first()).toHaveText("200,000");
  expect(s.asked).toContain("2026-03 now");
  await closed.getByRole("button", { name: "Open again" }).click();
  await expect(closed.getByRole("button", { name: "Open the month" })).toBeDisabled();
  await closed.getByLabel("Why is it opened again?").fill("A refund was entered");
  await closed.getByRole("button", { name: "Open the month" }).click();
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId("pnl-history")).toContainText("A refund was entered");
  expect(s.posts).toEqual([{ month: "2026-03", reason: "A refund was entered" }]);
});

test("an analyst reads and has no working buttons; a month that is not over says so; a server without closing shows nothing", async ({ page }) => {
  await open(page, server({ closed: true }), { role: "ANALYST" });
  await expect(page.getByTestId("pnl-closed").getByRole("button", { name: "Open again" })).toBeDisabled();
  await expect(page.getByTestId("pnl-closed")).toContainText("Only owners and admins can open a month again.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, server(), { role: "ANALYST" });
  await expect(card(page).getByRole("button", { name: "Close this month" })).toBeDisabled();
  await expect(card(page)).toContainText("Only owners and admins can close a month.");
  await page.goto(`${URL_}&month=2026-04`);
  await expect(page.getByTestId("pnl-not-over")).toContainText("April 2026 can be closed once it is over.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, pnlServer());
  await expect(page.getByTestId("pnl-table")).toBeVisible();
  await expect(page.getByTestId("pnl-close")).toHaveCount(0);
  await expect(page.getByTestId("pnl-closed")).toHaveCount(0);
});

test("sample data shows the checklist, the changes and the history, and changes nothing", async ({ page }) => {
  await open(page, server({ closed: true, label: { dataMode: demoMode } }), { live: false });
  const closed = page.getByTestId("pnl-closed");
  await expect(closed.locator('[data-change="expense:util"]')).toBeVisible();
  await expect(page.getByTestId("pnl-history")).toBeVisible();
  await expect(closed.getByRole("button", { name: "Open again" })).toBeDisabled();
  await expect(closed).toContainText("Demo data cannot be changed.");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, server({ label: { dataMode: demoMode } }), { live: false });
  await expect(card(page)).toContainText("3 sold units have no product cost.");
  await expect(card(page).getByRole("button", { name: "Close this month" })).toBeDisabled();
  await expect(card(page)).toContainText("Demo data cannot be changed.");
});

test("on a phone the closing cards do not push the page sideways", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const closed of [false, true]) {
    await open(page, server({ closed }));
    await expect(page.getByTestId(closed ? "pnl-closed" : "pnl-close")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // Every figure of a change is on screen: the table does not scroll off to the side.
    if (closed) expect(await page.locator("[data-testid=pnl-changes] .mx-table-wrap").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
});
