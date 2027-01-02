import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { financeBody } from "./helpers/finance-live-fixture";

/* Finance > Money in and out in the new look: the flow of money, money in and out by period, and how complete the costs are. */
const scope = "/v1/stores/store_test_1";
const live = async (page: Page, kind: "known" | "partial" | "loss") => {
  await setupApproved(page, { [`GET ${scope}/business-performance/money`]: (r: { url: () => string }) => ({ json: financeBody(kind, new URL(r.url()).searchParams.get("groupBy") ?? "day") }) } as never);
  await page.goto("/app/finance?days=30");
  await goLive(page);
  await expect(page.getByTestId("gross-flow")).toBeVisible();
};
const amount = (s: string | null) => Number((s ?? "").replace(/[^\d.]/g, ""));
const parts = (page: Page) => page.getByTestId("gross-flow").locator("ul.mx-visually-hidden li").allTextContents();

for (const scenario of ["bosta", "no-courier"]) {
  test(`every pound of gross sales is on the flow, and the parts add up (${scenario})`, async ({ page }) => {
    await setupApproved(page, {});
    await page.goto("/app/finance?days=30");
    await page.getByLabel("Data shown").selectOption(scenario);
    await expect(page.getByTestId("gross-flow")).toBeVisible();
    await expect(page.getByTestId("money-kpis").locator("> *")).toHaveCount(4);
    // Assumed revenue is never shown as if a courier had confirmed it.
    await expect(page.getByTestId("money-kpis").getByTestId("metric-note").first()).toHaveText(scenario === "bosta" ? /Delivered orders only|Counted on the day the order was placed/ : "Delivery assumed: no courier connected");
    const list = (await parts(page)).map((t) => ({ name: t.split(":")[0]!, value: amount(t.split(":")[1]!.replace(/,\s[\d.]+%$/, "")) }));
    const inflow = list.filter((p) => ["Gross sales", "Customer shipping", "Loss"].includes(p.name)).reduce((s, p) => s + p.value, 0);
    const out = list.filter((p) => !["Gross sales", "Customer shipping", "Loss"].includes(p.name)).reduce((s, p) => s + p.value, 0);
    expect(Math.abs(inflow - out)).toBeLessThanOrEqual(list.length);
    await expect(page.getByTestId("money-in-out").locator("[data-layer]")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("labels on the flow never touch each other or leave the card", async ({ page }) => {
  await live(page, "known");
  const flow = page.getByTestId("gross-flow");
  const boxes = await flow.locator(".mx-flow-end").evaluateAll((els) => els.map((el) => { const t = [...el.querySelectorAll("text")].map((x) => x.getBoundingClientRect()); return { top: Math.min(...t.map((b) => b.top)), bottom: Math.max(...t.map((b) => b.bottom)), right: Math.max(...t.map((b) => b.right)) }; }));
  const card = (await flow.boundingBox())!;
  boxes.forEach((b, i) => { expect(b.right).toBeLessThanOrEqual(card.x + card.width + 1); if (i) expect(b.top).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom - 1); });
});

test("a cost that is only partly known is drawn at its known part, and the rest is named as not known", async ({ page }) => {
  await live(page, "partial");
  const all = (await parts(page)).join(" | ");
  expect(all).toContain("Product cost: At least");
  expect(all).toContain("Not known yet: —");
  expect(all).not.toMatch(/Net profit/);
  await expect(page.getByTestId("gross-flow-unknown")).toContainText("Payment fees");
  // Money out is not fully known for these periods: its known part is drawn and marked, and the card says what is missing. The total stays unknown.
  const inOut = page.getByTestId("money-in-out");
  await expect(inOut.locator("[data-layer='b'] circle[data-part='true']").first()).toBeVisible();
  await expect(inOut.locator("table")).toContainText("At least");
  await expect(inOut.getByTestId("incomplete-note")).toContainText("Payment fees");
  await expect(inOut.locator(".mx-tiles")).toContainText("Unknown");
});

test("real data without a courier says delivery is assumed, beside net revenue", async ({ page }) => {
  await live(page, "known");
  await expect(page.getByTestId("money-kpis").getByTestId("metric-note").first()).toHaveText("Delivery assumed: no courier connected");
});

test("a loss joins the side money comes from and is said in words", async ({ page }) => {
  await live(page, "loss");
  await expect(page.getByTestId("gross-flow").locator("[data-source='loss']")).toHaveCount(1);
  await expect(page.getByTestId("gross-flow")).toContainText("Costs are higher than sales");
});

test("money out on the chart is the total costs of the page, period by period", async ({ page }) => {
  await live(page, "known");
  const chart = page.getByTestId("money-in-out");
  const rows = await chart.locator("tbody tr td:last-child").allTextContents();
  const tile = amount(await chart.locator(".mx-tiles dd").last().textContent());
  expect(Math.abs(rows.reduce((s, r) => s + amount(r), 0) - tile)).toBeLessThanOrEqual(rows.length);
  await expect(chart).toContainText("Losses on returned parcels are not in money out");
  await expect(page.getByTestId("money-kpis").locator("> *")).toHaveCount(4);
});
