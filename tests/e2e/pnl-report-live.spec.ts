import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { statement } from "./helpers/pnl-fixture";

/* Reports: a saved "Profit and loss" is one finished month, shown with the page's own statement. */
const scope = "/v1/stores/store_test_1", ID = "p1111111-0000-0000-0000-000000000001";
const period = { from: "2026-03-01", to: "2026-03-31", timezone: "UTC" };
const item = { id: ID, type: "PROFIT_AND_LOSS", title: "Profit and loss", period, version: 1, supersedesId: null, correctionReason: null, completeness: "COMPLETE", courierMode: "none", createdByUserId: null, createdAt: "2026-04-01T09:00:00.000Z" };
const snapshot = (content: unknown) => ({ ...item, missing: [], sources: [{ source: "SHOPIFY", state: "READY", lastSuccessAt: "2026-04-01T07:00:00.000Z" }], versionsInForce: {}, contractVersion: 1, content: { profitAndLoss: content }, versions: [item], isLatest: true });
const gap = () => statement({ miss: { productCosts: { known: 33_400, missing: [{ code: "PRODUCT_COST", count: 3, fixPath: "/app/finance?tab=costs" }] } } });
const ready = { type: "PROFIT_AND_LOSS", period, sources: [], completeness: "COMPLETE", produce: ["profitAndLoss"], withheld: [], missing: [], contractVersion: 1 };
async function open(page: Page, routes: Record<string, unknown> = {}, { flag = true, role = "OWNER" } = {}) {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "EGP", ianaTimezone: "UTC" }] } }, [`GET ${scope}/feature-flags`]: { json: { flags: { "profit-and-loss": flag } } },
    [`GET ${scope}/reports`]: { json: { items: [item], nextCursor: null } }, [`GET ${scope}/reports/${ID}`]: { json: snapshot(gap()) }, ...routes,
  } as never);
  await page.goto("/app/reports");
  await goLive(page);
  await expect(page.getByTestId("report-library-live")).toBeVisible();
}

test("a saved profit and loss reads like the page: Unknown totals first, the lines, and where to fix them", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Profit and loss", exact: true }).click();
  const s = page.getByTestId("pnl-section");
  await expect(s.getByTestId("pnl-netProfit")).toContainText("Unknown");
  await expect(s.getByTestId("pnl-missing")).toContainText("3 sold units have no product cost.");
  await expect(s.locator('[data-line="productCosts"]')).toContainText("At least 33,400");
  await expect(s.locator('[data-line="netSales"]')).toContainText("86,000");
  await expect(s).toContainText("412 orders counted. Left out: 9 cancelled.");
  // Read only: a saved report has no detail to open.
  await expect(s.locator("button.mx-link-button")).toHaveCount(0);
  await expect(s.getByRole("link", { name: "Add product costs" }).first()).toHaveAttribute("href", "/app/finance?tab=costs");
});

test("it is made for one finished month, chosen by month", async ({ page }) => {
  const sent: unknown[] = [], asked: string[] = [];
  await open(page, {
    [`GET ${scope}/reports/readiness`]: (r: { url: () => string }) => { asked.push(new URL(r.url()).search); return { json: ready }; },
    [`POST ${scope}/reports`]: (r: { postDataJSON: () => unknown }) => { sent.push(r.postDataJSON()); return { status: 201, json: snapshot(statement()) }; },
  });
  await page.getByLabel("New report type").selectOption("PROFIT_AND_LOSS");
  await expect(page.getByLabel("Report from")).toHaveCount(0);
  await page.getByLabel("Report month").fill("2026-02");
  await expect.poll(() => asked.at(-1)).toContain("from=2026-02-01&to=2026-02-28");
  await page.getByRole("button", { name: "Make the report" }).click();
  await expect.poll(() => sent.length).toBe(1);
  expect(sent[0]).toEqual({ type: "PROFIT_AND_LOSS", from: "2026-02-01", to: "2026-02-28" });
});

test("its schedule is monthly only", async ({ page }) => {
  await open(page, { [`GET ${scope}/report-schedules`]: { json: { schedules: [] } }, [`GET ${scope}/report-schedules/templates`]: { json: { courierConnected: false, templates: [] } } });
  await page.goto("/app/reports?tab=scheduled");
  await page.getByRole("button", { name: /New schedule/ }).click();
  const form = page.getByTestId("schedule-form");
  await form.getByLabel("Schedule report").selectOption("PROFIT_AND_LOSS");
  await expect(form.getByLabel("Frequency")).toHaveValue("MONTHLY");
  await expect(form.getByLabel("Frequency").locator("option")).toHaveText(["Every month"]);
});

test("with the switch off it cannot be chosen, and a role without money sees none of its figures", async ({ page }) => {
  await open(page, {}, { flag: false, role: "VIEWER" });
  await expect(page.getByLabel("New report type").locator("option[value='PROFIT_AND_LOSS']")).toHaveCount(0);
  // Opened by its address: the first test covers the click.
  await page.goto(`/app/reports?reportId=${ID}`);
  await expect(page.getByTestId("report-panel")).toBeVisible();
  await expect(page.getByTestId("pnl-section")).toHaveCount(0);
  await expect(page.getByRole("dialog")).not.toContainText("86,000");
});

test("a public link shows the statement with no path into the app, and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await setupApproved(page, { "GET /v1/public/reports/tok": { json: { report: { title: "Profit and loss", type: "PROFIT_AND_LOSS", period, version: 1, isLatest: true, completeness: "COMPLETE", courierMode: "none", createdAt: item.createdAt }, sources: [], missing: [], content: { profitAndLoss: gap() }, link: { expiresAt: null } } } } as never);
  await page.goto("/shared/reports/tok");
  const s = page.getByTestId("pnl-section");
  await expect(s.getByTestId("pnl-netProfit")).toContainText("Unknown");
  await expect(s.getByRole("link")).toHaveCount(0);
  // Every month's amount is inside the screen: the table does not scroll off to the side.
  expect(await s.locator(".mx-pl-wrap").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("inside the app on a phone the saved statement fits too", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await open(page);
  await page.goto(`/app/reports?reportId=${ID}`);
  const wrap = page.getByTestId("pnl-section").locator(".mx-pl-wrap");
  await expect(wrap).toContainText("86,000");
  expect(await wrap.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
});
