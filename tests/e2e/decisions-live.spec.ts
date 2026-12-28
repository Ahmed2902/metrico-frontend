import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";
import { ads, channel, creative, creatives, delivery, feed, finding, money } from "./helpers/home-live-fixture";
import { openAdsMore } from "./helpers/ads-more";

/* Decisions on real data: the Advisor and Home show what to do, how much money is at stake (or that it cannot be priced) and what it rests on;
   the ad lists show Metrico's own ROAS beside the platform's and whether it clears break-even. */
const scope = "/v1/stores/store_test_1";
const setupDone = { complete: true, outstanding: [], steps: [] };
const ID = (n: number) => `fnd_${String(n).padStart(32, "0")}`;

const decision = (over: Record<string, unknown> = {}) => ({
  action: "CUT", target: { type: "CAMPAIGN", id: "c1", name: "Winter sale" },
  change: { metric: "Daily budget", from: 500, to: 350, percent: -0.3, unit: "CURRENCY", currency: "USD" },
  moneyAtStake: { low: 900, expected: 1200, high: 1500, currency: "USD", state: "KNOWN", horizonDays: 7, basis: "Spend that earned less than it cost over the last 7 days." },
  because: [{ domain: "ADS", summary: "It returned 1.1x against a break-even of 1.8x.", evidenceKeys: ["current.roas"] }],
  blockedBy: [], reviewAfterDays: 7, alsoConsidered: [{ action: "HOLD", ruleId: "ads_hold", summary: "Waiting a week would cost about USD 300 more." }], ...over,
});
const unpriced = decision({ action: "SCALE", target: { type: "CAMPAIGN", id: "c2", name: "Spring drop" }, change: null, moneyAtStake: { low: null, expected: null, high: null, currency: null, state: "UNKNOWN", horizonDays: null, basis: null }, because: [], alsoConsidered: [] });
const needsCosts = decision({ action: "FILL_COSTS", target: { type: "PRODUCT", id: "p1", name: "Linen shirt" }, change: null, moneyAtStake: { low: null, expected: null, high: null, currency: null, state: "UNKNOWN", horizonDays: null, basis: null }, blockedBy: [{ code: "NO_PRODUCT_COST", message: "Add the cost of Linen shirt in Settings → Costs." }], because: [], alsoConsidered: [] });

const withDecision = (n: number, d: unknown, over: Record<string, unknown> = {}) => finding(n, { status: "SEEN", decision: d, title: `Finding ${n}`, ...over });
const top = (items: { f: Record<string, unknown>; pricing: string; reason: string }[]) => ({ limit: 5, totalWithDecision: items.length, items: items.map((x, i) => ({ rank: i + 1, pricing: x.pricing, rankReason: x.reason, finding: x.f })), generation: { status: "SUCCEEDED", lastSucceededAt: "2026-12-06T02:00:00Z" } });

async function open(page: Page, path: string, routes: Record<string, unknown> = {}, role = "OWNER") {
  await setupApproved(page, {
    "GET /v1/stores": { json: { stores: [{ ...testStore, role, currencyCode: "USD" }] } },
    [`GET ${scope}/business-performance/money`]: { json: money() }, [`GET ${scope}/delivery/overview`]: { json: delivery(false) },
    [`GET ${scope}/ads/overview`]: { json: ads([channel("META", "Meta")]) }, [`GET ${scope}/creatives/top`]: { json: creatives([creative(1)]) }, [`GET ${scope}/setup`]: { json: setupDone },
    ...routes,
  } as never);
  await page.goto(path);
  await goLive(page);
}

const f1 = withDecision(1, decision()), f2 = withDecision(2, unpriced, { area: "ADS" }), f3 = withDecision(3, needsCosts, { area: "PRODUCTS" });
const detail = (f: Record<string, unknown>) => ({ ...f, evidence: [], history: [], context: { goals: null, rules: [], seasons: [] } });
const advisorRoutes = (items: Record<string, unknown>[]) => ({
  [`GET ${scope}/findings`]: { json: feed(items) },
  ...Object.fromEntries(items.map((f) => [`GET ${scope}/findings/${f.id as string}`, { json: detail(f) }])),
});

test.beforeEach(({ page }) => openAdsMore(page));

test("Advisor rows say what to do; an amount nobody can price reads 'Can't price this yet', never 0", async ({ page }) => {
  await open(page, "/app/advisor", advisorRoutes([f1, f2, f3]));
  const row = page.getByTestId(`decision-${ID(1)}`);
  await expect(row.getByTestId("decision-headline")).toHaveText("Cut: Winter sale");
  await expect(row.getByTestId("decision-change")).toHaveText("Daily budget: USD 500 to USD 350 (-30%)");
  await expect(row.getByTestId("decision-stake")).toContainText("USD 1,200 over 7 days");
  await expect(row.getByTestId("decision-range")).toContainText("USD 900 to USD 1,500");
  const open2 = page.getByTestId(`decision-${ID(2)}`);
  await expect(open2.getByTestId("decision-stake")).toContainText("Can't price this yet");
  await expect(open2.getByTestId("decision-stake")).toHaveAttribute("data-known", "false");
  await expect(open2.getByTestId("decision-stake")).not.toContainText(/\b0\b/);
  // Fill in costs says what is needed first.
  await expect(page.getByTestId(`decision-${ID(3)}`).getByTestId("decision-blocked")).toContainText("Add the cost of Linen shirt in Settings → Costs.");
});

test("the evidence drawer adds why, when to check again and what else was considered", async ({ page }) => {
  await open(page, "/app/advisor", advisorRoutes([f1]));
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const d = page.getByTestId("evidence-decision");
  await expect(d.getByTestId("decision-because")).toContainText("It returned 1.1x against a break-even of 1.8x.");
  await expect(d.getByTestId("decision-review")).toHaveText("Check again in 7 days.");
  await expect(d.getByTestId("decision-also")).toContainText("Waiting a week would cost about USD 300 more.");
  await expect(d.getByTestId("decision-basis")).toContainText("earned less than it cost");
});

test("a finding without a decision shows none, and a viewer sees no money in a decision", async ({ page }) => {
  await open(page, "/app/advisor", advisorRoutes([f1, finding(9, { status: "SEEN" })]), "VIEWER");
  await expect(page.getByTestId(`finding-${ID(9)}`)).toBeVisible();
  await expect(page.getByTestId(`decision-${ID(9)}`)).toHaveCount(0);
  const row = page.getByTestId(`decision-${ID(1)}`);
  await expect(row.getByTestId("decision-headline")).toHaveText("Cut: Winter sale");
  await expect(row.getByTestId("decision-stake")).toHaveCount(0);
  await expect(row.getByTestId("decision-change")).toHaveCount(0);
  await expect(row).not.toContainText("USD");
});

test("Home shows Top recommendations in the server's order with why each is where it is", async ({ page }) => {
  await open(page, "/app", {
    [`GET ${scope}/findings`]: { json: feed([f1, f2]) },
    [`GET ${scope}/findings/top`]: { json: top([{ f: f1, pricing: "PRICED", reason: "Biggest known loss this week." }, { f: f2, pricing: "UNPRICED", reason: "Cannot be priced yet, so it ranks below priced ones." }]) },
  });
  const list = page.getByTestId("home-top-recs");
  await expect(page.getByRole("heading", { name: "Top recommendations" })).toBeVisible();
  await expect(page.getByText("Do this week")).toHaveCount(0);
  await expect(page.getByTestId("top-rec-reason-1")).toHaveText("Biggest known loss this week.");
  await expect(page.getByTestId("top-rec-1")).toHaveAttribute("data-pricing", "PRICED");
  await expect(page.getByTestId("top-rec-decision-1")).toContainText("USD 1,200 over 7 days");
  await expect(page.getByTestId("top-rec-2")).toHaveAttribute("data-pricing", "UNPRICED");
  await expect(page.getByTestId("top-rec-decision-2")).toContainText("Can't price this yet");
  await expect(list.locator("li")).toHaveCount(2);
  await expect(page.getByRole("link", { name: "Finding 1" })).toHaveAttribute("href", new RegExp(`finding=${ID(1)}`));
});

test("a server without the top endpoint keeps the plain findings list under the same Top recommendations title", async ({ page }) => {
  await open(page, "/app", { [`GET ${scope}/findings`]: { json: feed([finding(1)]) }, [`GET ${scope}/findings/top`]: { status: 404, json: { message: "Not found" } } });
  await expect(page.getByRole("heading", { name: "Top recommendations" })).toBeVisible();
  await expect(page.getByTestId("home-top-recs")).toHaveCount(0);
});

test("Top recommendations failing says so instead of reading all clear", async ({ page }) => {
  await open(page, "/app", { [`GET ${scope}/findings`]: { json: feed([]) }, [`GET ${scope}/findings/top`]: { status: 500, json: { message: "Boom", code: "INTERNAL" } } });
  await expect(page.getByTestId("home-top-error")).toContainText("not an all-clear");
});

test("on Top recommendations a viewer sees the advice but no money", async ({ page }) => {
  const viewerRec = withDecision(1, decision({ change: { metric: "Daily budget", from: null, to: null, percent: null, unit: "CURRENCY", currency: null }, moneyAtStake: { low: null, expected: null, high: null, currency: null, state: "UNKNOWN", horizonDays: null, basis: null } }), { area: "ADS" });
  await open(page, "/app", { [`GET ${scope}/findings`]: { json: feed([viewerRec]) }, [`GET ${scope}/findings/top`]: { json: top([{ f: viewerRec, pricing: "UNPRICED", reason: "Ranked by confidence." }]) } }, "VIEWER");
  await expect(page.getByTestId("top-rec-1")).toContainText("Cut: Winter sale");
  await expect(page.getByTestId("top-rec-decision-1").getByTestId("decision-stake")).toHaveCount(0);
  await expect(page.getByTestId("top-rec-decision-1")).not.toContainText("Can't price");
});

test("did the advice work shows a small line on the card; inconclusive is not called a failure", async ({ page }) => {
  const outcome = (verdict: string, over: Record<string, unknown> = {}) => ({ verdict, summary: null, doneOn: "2026-12-01", reviewOn: "2026-12-15", windowDays: 14, action: "CUT", ...over });
  await open(page, "/app/advisor", advisorRoutes([withDecision(1, decision(), { outcome: outcome("PENDING") }), withDecision(2, unpriced, { outcome: outcome("WORKED", { summary: "Spend fell 30% and sales held." }) }), withDecision(3, needsCosts, { outcome: outcome("INCONCLUSIVE") })]));
  await expect(page.getByTestId(`decision-${ID(1)}`).getByTestId("decision-outcome")).toContainText("Checking");
  await expect(page.getByTestId(`decision-${ID(1)}`).getByTestId("decision-outcome")).toContainText("Dec 15");
  await expect(page.getByTestId(`decision-${ID(2)}`).getByTestId("decision-outcome")).toContainText("It worked");
  await expect(page.getByTestId(`decision-${ID(2)}`).getByTestId("decision-outcome")).toContainText("Spend fell 30% and sales held.");
  const inc = page.getByTestId(`decision-${ID(3)}`).getByTestId("decision-outcome");
  await expect(inc).toContainText("Not enough data to tell");
  await expect(inc).not.toContainText("did not work");
});

test("a tracking decision reads 'Fix tracking first' with the platform, and the drawer says how many decisions are held back", async ({ page }) => {
  const tracking = withDecision(4, decision({ action: "FIX_TRACKING", target: { type: "AD_ACCOUNT", id: "AD_ACCOUNT:META", name: "Main account" }, change: null, moneyAtStake: { low: null, expected: null, high: null, currency: null, state: "UNKNOWN", horizonDays: null, basis: null }, because: [], alsoConsidered: [] }), { ruleId: "ads_tracking_untrusted", title: "Meta tracking cannot be trusted yet" });
  await open(page, "/app/advisor", {
    ...advisorRoutes([tracking]),
    [`GET ${scope}/findings/${ID(4)}`]: { json: { ...detail(tracking), evidence: [{ key: "heldDecisions", label: "Decisions held back", value: 3, unit: "COUNT", state: "KNOWN", source: "Metrico" }] } },
  });
  await expect(page.getByTestId(`decision-${ID(4)}`).getByTestId("decision-headline")).toHaveText("Fix tracking first: Meta");
  await page.getByTestId(`finding-${ID(4)}`).getByRole("button", { name: "View evidence" }).click();
  await expect(page.getByTestId("evidence-decision").getByTestId("decision-held")).toHaveText("3 decisions are held back until tracking can be trusted.");
});

/* ---- Break-even on the ads lists ---- */
const be = (over: Record<string, unknown> = {}, attributed: Record<string, unknown> = {}) => ({
  breakEven: { roas: 1.8, cpa: 22, marginRatio: 0.55, state: "KNOWN", coveredSpendShare: 1, neverBreaksEven: false, missing: [], basis: "Product margin 55%", ...over },
  attributed: { state: "KNOWN", orders: 14, roas: 1.1, orderValueRoas: 1.2, providerRoas: 2.6, roasGap: 0.58, note: null, ...attributed },
  roasVsBreakEven: 0.61,
});
const CAMPAIGN = "11111111-1111-4111-8111-111111111111";
const adItem = (id: string, name: string, breakEven: unknown) => ({
  entity: { id, providerEntityId: `p-${id}`, kind: "CAMPAIGN", name, status: "ACTIVE", effectiveStatus: "ACTIVE", account: { id: "a1", provider: "META", providerEntityId: "act_1", name: "Main", currency: "USD" }, campaign: null, group: null, metadata: {} },
  channel: { provider: "META", label: "Meta", displayLabel: "Meta", beta: false }, currency: "USD",
  current: { evidenceAvailable: true, sourceRows: 10, spend: 420, impressions: 9000, clicks: 130, ctr: 0.014, cpc: 3.2, cpm: 46.7, providerConversions: 11, providerConversionValue: 1100, providerRoas: 2.6 },
  comparison: { spend: 300, impressions: 9000, clicks: 100, ctr: 0.011, cpc: 3, cpm: 33, providerConversions: 10, providerConversionValue: 1000, providerRoas: 3.3 }, change: {},
  intelligence: { confidence: "HIGH", signals: [], limitations: [] }, breakEven,
});
const list = (items: unknown[]) => ({ contractVersion: "1", schemaVersion: "1", items, pagination: { page: 1, limit: 25, total: items.length, totalPages: 1 } });

test("a campaign shows Metrico's ROAS beside the platform's, whether it clears break-even, and warns when they disagree by over 30%", async ({ page }) => {
  await open(page, "/app/ads?tab=campaigns", {
    [`GET ${scope}/ads/campaigns`]: { json: list([adItem(CAMPAIGN, "Winter sale", be()), adItem("c2", "Spring drop", be({ roas: 1.5 }, { roas: 2.4, providerRoas: 2.6, roasGap: 0.08 })), adItem("c3", "Needs costs", be({ roas: null, state: "UNKNOWN", missing: [{ code: "NO_COST", message: "Add product costs in Settings → Costs." }] }, { roas: null, state: "UNKNOWN", orders: null, providerRoas: 2.0, roasGap: null }))]) },
  });
  await expect(page.getByTestId("metrico-roas-" + CAMPAIGN)).toHaveText("1.1x");
  await expect(page.getByTestId("break-even-" + CAMPAIGN)).toHaveAttribute("data-verdict", "below");
  await expect(page.getByTestId("break-even-" + CAMPAIGN)).toContainText("needs 1.8x");
  await expect(page.getByTestId("break-even-c2")).toHaveAttribute("data-verdict", "above");
  await expect(page.getByTestId("break-even-c3")).toHaveAttribute("data-verdict", "unknown");
  await expect(page.getByTestId("metrico-roas-c3")).toHaveCount(0);
  await page.getByRole("button", { name: "Open Winter sale" }).click();
  const card = page.getByTestId("break-even");
  await expect(card).toHaveAttribute("data-verdict", "below");
  await expect(card.getByTestId("break-even-metrico")).toContainText("1.1x");
  await expect(card.getByTestId("break-even-platform")).toContainText("2.6x");
  await expect(card.getByTestId("break-even-roas")).toContainText("1.8x");
  await expect(card.getByTestId("break-even-gap")).toContainText("58%");
});

test("a campaign says how many credited orders came back and how many are still with the courier", async ({ page }) => {
  await open(page, "/app/ads?tab=campaigns", { [`GET ${scope}/ads/campaigns`]: { json: list([adItem(CAMPAIGN, "Winter sale", be({}, { returnedOrders: 3, stillMovingShare: 0.25 }))]) } });
  await page.getByRole("button", { name: "Open Winter sale" }).click();
  await expect(page.getByTestId("break-even-returned")).toContainText("3 orders came back");
  await expect(page.getByTestId("break-even-moving")).toContainText("25% of the counted orders are still with the courier");
});

test("a campaign with no cost data says what to fill in and never shows a verdict", async ({ page }) => {
  await open(page, "/app/ads?tab=campaigns", { [`GET ${scope}/ads/campaigns`]: { json: list([adItem("c3", "Needs costs", be({ roas: null, state: "UNKNOWN", missing: [{ code: "NO_COST", message: "Add product costs in Settings → Costs." }] }, { roas: null, state: "UNKNOWN", orders: null, providerRoas: 2.0, roasGap: null }))]) } });
  await page.getByRole("button", { name: "Open Needs costs" }).click();
  const card = page.getByTestId("break-even");
  await expect(card).toHaveAttribute("data-verdict", "unknown");
  await expect(card.getByTestId("break-even-missing")).toContainText("Add product costs in Settings → Costs.");
  await expect(card.getByTestId("break-even-metrico")).toContainText("Unknown");
  await expect(card.getByTestId("break-even-gap")).toHaveCount(0);
});

test("a server that sends no break-even adds no columns and no card", async ({ page }) => {
  await open(page, "/app/ads?tab=campaigns", { [`GET ${scope}/ads/campaigns`]: { json: list([(({ breakEven: _b, ...rest }) => rest)(adItem(CAMPAIGN, "Winter sale", null) as Record<string, unknown>)]) } });
  await expect(page.getByRole("button", { name: "Open Winter sale" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Metrico ROAS" })).toHaveCount(0);
  await page.getByRole("button", { name: "Open Winter sale" }).click();
  await expect(page.getByTestId("ad-entity-panel")).toBeVisible();
  await expect(page.getByTestId("break-even")).toHaveCount(0);
});
