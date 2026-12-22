import { expect, test, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { feed, finding } from "./helpers/home-live-fixture";

/* Demo data for the decision cards comes from the server's demo dataset (real rules on simulated data): Home's Top recommendations and the Advisor, for both demo stores. Read only. */
const scope = "/v1/stores/store_test_1";
const envelope = (scenario: string) => ({ dataMode: { mode: "DEMO", simulated: true, readOnly: true, scenario } });
const scenarioOf = (r: Request) => r.headers()["x-metrico-demo-scenario"] ?? "none";
const decision = (action: string, name: string, over: Record<string, unknown> = {}) => ({
  action, target: { type: "CAMPAIGN", id: `c-${name}`, name }, change: null,
  moneyAtStake: { low: null, expected: null, high: null, currency: null, state: "UNKNOWN", horizonDays: null, basis: "" }, because: [], blockedBy: [], reviewAfterDays: 7, alsoConsidered: [], ...over,
});
const cut = finding(1, { status: "SEEN", ruleId: "ads_below_break_even", title: "Retargeting loses money", decision: decision("CUT", "Demo · Retargeting · Creative fatigue", { change: { metric: "Daily budget", from: 200, to: 140, percent: -0.3, unit: "CURRENCY", currency: "USD" }, moneyAtStake: { low: 400, expected: 600, high: 800, currency: "USD", state: "KNOWN", horizonDays: 7, basis: "Spend that earned less than it cost." } }) });
const scale = finding(2, { status: "SEEN", ruleId: "ads_headroom_above_break_even", title: "Best sellers can take more budget", decision: decision("SCALE", "Demo · Prospecting · Best sellers") });
const fill = finding(3, { status: "SEEN", ruleId: "ads_fill_costs_to_unlock", area: "PRODUCTS", title: "Costs missing on Product 4", decision: decision("FILL_COSTS", "Demo · Catalog · Costs missing", { blockedBy: [{ code: "NO_PRODUCT_COST", message: "Add the cost of Product 4 in Settings → Costs." }] }) });
const items = [cut, scale, fill];

for (const scenario of ["no-courier", "courier"] as const) {
  test(`demo ${scenario}: Home shows the server's Top recommendations, an unpriced one reads Can't price this yet`, async ({ page }) => {
    const seen: { mode: string | undefined; scenario: string }[] = [];
    await setupApproved(page, {
      [`GET ${scope}/findings/top`]: (r: Request) => { seen.push({ mode: r.headers()["x-metrico-data-mode"], scenario: scenarioOf(r) }); return { json: { ...envelope(scenarioOf(r)), limit: 5, totalWithDecision: 3, items: items.map((f, i) => ({ rank: i + 1, pricing: i === 0 ? "PRICED" : "UNPRICED", rankReason: i === 0 ? "Biggest known loss." : "Cannot be priced yet.", finding: f })) } }; },
    } as never);
    await page.goto("/app");
    await page.getByLabel("Data shown").selectOption(scenario === "courier" ? "bosta" : "no-courier");
    const recs = page.getByTestId("demo-top-recs");
    await expect(recs).toBeVisible();
    await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
    await expect(recs.getByTestId("top-rec-decision-1").getByTestId("decision-headline")).toHaveText("Cut: Demo · Retargeting · Creative fatigue");
    await expect(recs.getByTestId("top-rec-decision-1")).toContainText("USD 600 over 7 days");
    await expect(recs.getByTestId("top-rec-decision-2").getByTestId("decision-stake")).toContainText("Can't price this yet");
    await expect(recs.getByTestId("top-rec-decision-3").getByTestId("decision-headline")).toHaveText("Fill in costs: Demo · Catalog · Costs missing");
    await expect(recs.getByTestId("top-rec-decision-3").getByTestId("decision-blocked")).toContainText("Add the cost of Product 4");
    expect(seen.length).toBeGreaterThan(0);
    for (const s of seen) expect(s.mode).toBe("demo");
    // The page may already have read the default demo store before the other one was picked: what counts is the read after the pick.
    expect(seen.at(-1)!.scenario).toBe(scenario);
  });

  test(`demo ${scenario}: the Advisor shows the server's decisions, labelled preview and read only`, async ({ page }) => {
    const seen: { mode: string | undefined; scenario: string }[] = [];
    const track = (make: (s: string) => unknown) => (r: Request) => { seen.push({ mode: r.headers()["x-metrico-data-mode"], scenario: scenarioOf(r) }); return { json: make(scenarioOf(r)) }; };
    await setupApproved(page, {
      [`GET ${scope}/findings`]: track((s) => ({ ...envelope(s), ...feed(items) })),
      [`GET ${scope}/findings/${cut.id}`]: track((s) => ({ ...envelope(s), ...cut, evidence: [], history: [], context: { goals: null, rules: [], seasons: [] } })),
    } as never);
    await page.goto("/app/advisor");
    await page.getByLabel("Data shown").selectOption(scenario === "courier" ? "bosta" : "no-courier");
    await expect(page.getByTestId("advisor-live")).toBeVisible();
    await expect(page.getByTestId("preview-data-badge").first()).toBeVisible();
    await expect(page.getByTestId(`decision-${cut.id}`).getByTestId("decision-headline")).toHaveText("Cut: Demo · Retargeting · Creative fatigue");
    await expect(page.getByTestId(`decision-${cut.id}`).getByTestId("decision-change")).toHaveText("Daily budget: USD 200 to USD 140 (-30%)");
    await expect(page.getByTestId(`decision-${scale.id}`).getByTestId("decision-stake")).toContainText("Can't price this yet");
    await page.getByTestId(`finding-${cut.id}`).getByRole("button", { name: "View evidence" }).click();
    const drawer = page.getByTestId("evidence-drawer");
    await expect(drawer.getByTestId("finding-resolved")).toContainText("Demo data is read only");
    await expect(drawer.getByRole("button", { name: "Mark done" })).toHaveCount(0);
    await expect(drawer.getByRole("button", { name: "Dismiss" })).toHaveCount(0);
    for (const s of seen) expect(s.mode).toBe("demo");
    // The page may already have read the default demo store before the other one was picked: what counts is the read after the pick.
    expect(seen.at(-1)!.scenario).toBe(scenario);
  });
}
