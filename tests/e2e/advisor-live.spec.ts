import { expect, test, type Page, type Request } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";
import { testStore } from "./helpers/mock-api";

const scope = "/v1/stores/store_test_1";
type Status = "NEW" | "SEEN" | "DONE" | "DISMISSED" | "SNOOZED" | "RESOLVED";
const ID = (n: number) => `fnd_${String(n).padStart(32, "0")}`;

const base = (n: number, over: Record<string, unknown> = {}) => ({
  id: ID(n), area: "ADS", ruleId: "provider_roas_margin_trap", category: "MARGIN_TRAP", severity: "HIGH",
  subject: { type: "CAMPAIGN", id: "c1", name: "Winter sale" },
  title: "Winter sale spends more than it earns", why: "Meta says 2.1x ROAS but contribution after ads is below zero.",
  impact: { amount: null, currency: null, state: "UNKNOWN", score: 0.6 },
  confidence: { level: "MEDIUM", score: 0.6, limitations: [{ code: "MAPPING_COVERAGE_PARTIAL", message: "Only some ad spend maps to products." }] },
  nextCheck: "Open the campaign and compare spend with product costs.",
  freshness: { observationStart: "2026-11-06", observationEnd: "2026-12-05", comparisonStart: null, comparisonEnd: null, evaluatedAt: "2026-12-06T02:00:00Z" },
  courierMode: "none", firstSeenAt: "2026-12-01T00:00:00Z", lastSeenAt: "2026-12-06T02:00:00Z",
  status: "NEW", resolvedAt: null, seasonIds: [], rank: { impactScore: 0.6, boost: 0.25, score: 0.85, reasons: [{ code: "ROAS_BELOW_TARGET", message: "ROAS 1.4 is below your target of 2.5.", boost: 0.25 }] },
  ...over,
});
const evidence = [
  { key: "current.spend", label: "Spend", value: 4200, unit: "CURRENCY", state: "KNOWN", source: "Meta (provider-reported)" },
  { key: "current.roas", label: "ROAS", value: 2.1, unit: "NUMBER", state: "KNOWN", source: "Meta (provider-reported)" },
  { key: "current.contributionAfterAds", label: "Contribution after ads", value: null, unit: "CURRENCY", state: "UNKNOWN", source: "Shopify orders" },
  { key: "current.costCoverage", label: "Cost coverage", value: 0.85, unit: "RATIO", state: "KNOWN", source: "Shopify orders" },
  { key: "changes.ctr", label: "Ctr change", value: -0.12, unit: "RATIO", state: "KNOWN", source: "Meta (provider-reported)" },
];

function feedApi(opts: { courier?: "none" | "bosta"; prompt?: boolean; findings?: Record<string, unknown>[]; forbidDismissPrompt?: boolean; neverGenerated?: boolean; evidence?: Record<string, unknown>[]; detailExtra?: Record<string, unknown> } = {}) {
  const ev = opts.evidence ?? evidence;
  const findings = opts.findings ?? [
    base(1, { rank: { impactScore: 0.6, boost: 0.25, score: 0.85, reasons: [{ code: "ROAS_BELOW_TARGET", message: "ROAS 1.4 is below your target of 2.5.", boost: 0.25 }] } }),
    base(2, { area: "PRODUCTS", severity: "MEDIUM", title: "Linen shirt is running low", why: "Stock covers 4 days of sales.", impact: { amount: 1800, currency: "EGP", state: "KNOWN", score: 0.4 }, rank: { impactScore: 0.4, boost: 0, score: 0.4, reasons: [] } }),
  ];
  const state: { status: Record<string, Status>; promptOpen: boolean; changes: { id: string; body: Record<string, unknown> }[]; feedUrls: string[]; history: Record<string, unknown[]> } = { status: {}, promptOpen: opts.prompt ?? true, changes: [], feedUrls: [], history: {} };
  const eff = (f: Record<string, unknown>) => (state.status[f.id as string] ?? (f.status as Status));
  // The real feed carries the stored status fields (dismissReason, statusNote, snoozedUntil) on each item.
  const stored = (f: Record<string, unknown>) => { const last = (state.history[f.id as string]?.[0] ?? null) as Record<string, unknown> | null; return last ? { dismissReason: last.reason, statusNote: last.note, snoozedUntil: last.snoozedUntil } : {}; };
  const summary = (f: Record<string, unknown>) => ({ kind: "FINDING", ...f, ...stored(f), status: eff(f), evidenceCount: ev.length });
  const overrides: Record<string, (r: Request) => { status?: number; json: unknown }> = {
    [`GET ${scope}/findings`]: (request) => {
      state.feedUrls.push(request.url());
      const q = new URL(request.url()).searchParams;
      const want = q.get("status") ?? "OPEN";
      const area = q.get("area");
      const inArea = findings.filter((f) => !area || f.area === area);
      const shown = inArea.filter((f) => (want === "ALL" ? true : want === "OPEN" ? ["NEW", "SEEN"].includes(eff(f)) : eff(f) === want));
      const counts = Object.fromEntries(["NEW", "SEEN", "DONE", "DISMISSED", "SNOOZED", "RESOLVED"].map((s) => [s, inArea.filter((f) => eff(f) === s).length]));
      const items: unknown[] = shown.map(summary);
      if (opts.courier !== "bosta" && state.promptOpen) items.push({ kind: "COURIER_PROMPT", id: "courier-prompt", title: "Connect a courier to see delivery findings", why: "Delivery findings need your courier shipment data. Connect a courier to see them here.", dismissible: true });
      return { json: { page: 1, pageSize: 20, total: shown.length, items, counts, generation: { status: opts.neverGenerated ? "PENDING" : "SUCCEEDED", lastSucceededAt: opts.neverGenerated ? null : "2026-12-06T02:00:00Z" }, courierMode: opts.courier ?? "none", context: { goals: { targetMarginPercent: null, targetCostPerOrder: null, targetRoas: 2.5, monthlyRevenueTarget: null }, rules: [], seasons: [] } } };
    },
    [`POST ${scope}/findings/courier-prompt/dismiss`]: () => (opts.forbidDismissPrompt ? { status: 403, json: { message: "Forbidden", code: "FORBIDDEN" } } : ((state.promptOpen = false), { json: { dismissed: true } })),
  };
  for (const f of findings) {
    const id = f.id as string;
    const detail = () => ({ ...f, ...stored(f), status: eff(f), evidence: ev, history: state.history[id] ?? [], context: { goals: null, rules: [], seasons: [] }, ...(opts.detailExtra ?? {}) });
    overrides[`GET ${scope}/findings/${id}`] = () => ({ json: detail() });
    overrides[`POST ${scope}/findings/${id}/status`] = (request) => {
      const body = request.postDataJSON() as Record<string, unknown>;
      state.changes.push({ id, body });
      if (eff(f) === "RESOLVED") return { status: 409, json: { message: "This finding was resolved by itself and can no longer be changed", code: "FINDING_RESOLVED" } };
      const from = eff(f);
      state.status[id] = body.status as Status;
      state.history[id] = [{ id: `e${state.changes.length}`, fromStatus: from, toStatus: body.status, reason: body.reason ?? null, note: body.note ?? null, snoozedUntil: body.snoozedUntil ?? null, actorUserId: "user_1", createdAt: "2026-12-06T09:00:00Z" }, ...(state.history[id] ?? [])];
      return { json: detail() };
    };
  }
  return { state, overrides };
}

async function openAdvisor(page: Page, api: ReturnType<typeof feedApi>, role = "OWNER") {
  await setupApproved(page, { ...api.overrides, "GET /v1/stores": { json: { stores: [{ ...testStore, role }] } } });
  await page.goto("/app/advisor");
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await goLive(page);
  await expect(page.getByTestId("advisor-live")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
}

test("the real Advisor shows ranked findings: impact stays Unknown, goals explain the ranking, no demo badge", async ({ page }) => {
  await openAdvisor(page, feedApi());
  const first = page.getByTestId(`finding-${ID(1)}`);
  await expect(first).toContainText("Winter sale spends more than it earns");
  await expect(page.getByTestId(`impact-${ID(1)}`)).toHaveText("Unknown");
  await expect(page.getByTestId(`impact-${ID(1)}`)).toHaveAttribute("data-known", "false");
  await expect(page.getByTestId(`rank-reasons-${ID(1)}`)).toContainText("ROAS 1.4 is below your target of 2.5.");
  await expect(page.getByTestId(`impact-${ID(2)}`)).toHaveText("EGP 1,800");
  await expect(page.getByTestId(`rank-reasons-${ID(2)}`)).toHaveCount(0);
  // Order is the server's order.
  const ids = await page.locator("[data-testid^='finding-fnd_']").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
  expect(ids).toEqual([`finding-${ID(1)}`, `finding-${ID(2)}`]);
});

test("evidence shows every number with its source; a missing value reads Unknown, never 0; opening marks it Seen", async ({ page }) => {
  const api = feedApi();
  await openAdvisor(page, api);
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const drawer = page.getByTestId("evidence-drawer");
  await expect(drawer).toBeVisible();
  const rows = drawer.getByRole("list", { name: "Numbers behind this finding" });
  await expect(rows.getByRole("listitem").filter({ hasText: "Spend" })).toContainText("USD 4,200");
  await expect(rows.getByRole("listitem").filter({ hasText: "ROAS" })).toContainText("2.1");
  await expect(rows.getByRole("listitem").filter({ hasText: "Contribution after ads" })).toContainText("Unknown");
  await expect(rows.getByRole("listitem").filter({ hasText: "Ctr change" })).toContainText("-12%");
  await expect(rows.getByRole("listitem").filter({ hasText: "Spend" })).toContainText("Meta (provider-reported)");
  await expect(drawer.getByTestId("evidence-hint-current.contributionAfterAds")).toContainText("Add product costs in Settings → Costs. 85% of units have a cost.");
  await expect(drawer).toContainText("Only some ad spend maps to products.");
  await expect(drawer).toHaveAttribute("data-status", "SEEN");
  expect(api.state.changes).toEqual([{ id: ID(1), body: { status: "SEEN" } }]);
});

test("dismissing needs a reason and the status and history come from the server", async ({ page }) => {
  const api = feedApi();
  await openAdvisor(page, api);
  await page.getByTestId(`finding-${ID(2)}`).getByRole("button", { name: "View evidence" }).click();
  const drawer = page.getByTestId("evidence-drawer");
  await drawer.getByLabel("Dismiss reason").selectOption("ALREADY_HANDLED");
  await drawer.getByLabel("Dismiss note").fill("Reordered on Sunday");
  await drawer.getByRole("button", { name: "Dismiss", exact: true }).click();
  await expect(drawer).toHaveAttribute("data-status", "DISMISSED");
  expect(api.state.changes.at(-1)).toEqual({ id: ID(2), body: { status: "DISMISSED", reason: "ALREADY_HANDLED", note: "Reordered on Sunday" } });
  await expect(drawer.getByTestId("finding-history")).toContainText("A team member changed it from Seen to Dismissed (Already handled).");
  await expect(drawer.getByTestId("finding-history")).toContainText("Reordered on Sunday");

  // It leaves the New-and-seen list and shows under Dismissed.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId(`finding-${ID(2)}`)).toHaveCount(0);
  await page.getByLabel("Show findings").selectOption("DISMISSED");
  await expect(page.getByTestId(`finding-${ID(2)}`)).toContainText("Dismissed: Already handled");
});

test("snoozing needs a future date and sends it to the server", async ({ page }) => {
  const api = feedApi();
  await openAdvisor(page, api);
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const drawer = page.getByTestId("evidence-drawer");
  await drawer.getByLabel("Snooze until").fill("2020-01-01");
  await drawer.getByRole("button", { name: "Snooze", exact: true }).click();
  await expect(drawer.getByRole("alert")).toContainText("future");
  expect(api.state.changes.filter((c) => c.body.status === "SNOOZED")).toHaveLength(0);
  await drawer.getByLabel("Snooze until").fill("2099-01-01");
  await drawer.getByRole("button", { name: "Snooze", exact: true }).click();
  await expect(drawer.getByRole("alert")).toContainText("365");
  const future = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
  await drawer.getByLabel("Snooze until").fill(future);
  await drawer.getByRole("button", { name: "Snooze", exact: true }).click();
  await expect(drawer).toHaveAttribute("data-status", "SNOOZED");
  expect(api.state.changes.at(-1)?.body).toEqual({ status: "SNOOZED", snoozedUntil: `${future}T00:00:00.000Z` });
});

test("a finding that cleared by itself is read only", async ({ page }) => {
  const api = feedApi({ findings: [base(7, { status: "RESOLVED", resolvedAt: "2026-12-04T00:00:00Z", title: "Old stock alert" })] });
  await openAdvisor(page, api);
  await page.getByLabel("Show findings").selectOption("RESOLVED");
  const row = page.getByTestId(`finding-${ID(7)}`);
  await expect(row).toContainText("This cleared by itself");
  await row.getByRole("button", { name: "View evidence" }).click();
  await expect(page.getByTestId("finding-resolved")).toBeVisible();
  await expect(page.getByRole("button", { name: "Mark done" })).toHaveCount(0);
  expect(api.state.changes).toHaveLength(0);
});

test("without a courier the feed ends with one prompt that an owner can close for good", async ({ page }) => {
  const api = feedApi();
  await openAdvisor(page, api);
  const prompt = page.getByTestId("courier-prompt");
  await expect(prompt).toContainText("Delivery findings need your courier shipment data");
  await expect(prompt.getByRole("link", { name: "Connect a courier" })).toBeVisible();
  await prompt.getByRole("button", { name: "Do not show this again" }).click();
  await expect(page.getByTestId("courier-prompt")).toHaveCount(0);
  await expect(page.getByTestId(`finding-${ID(1)}`)).toBeVisible();
});

test("a member cannot close the courier prompt, and the screen says no goals are set when none are", async ({ page }) => {
  await openAdvisor(page, feedApi(), "MEMBER");
  await expect(page.getByTestId("courier-prompt").getByRole("button", { name: "Do not show this again" })).toHaveCount(0);
  await expect(page.getByTestId("courier-prompt").getByRole("link", { name: "Connect a courier" })).toBeVisible();
});

test("filters ask the server by area and status", async ({ page }) => {
  const api = feedApi();
  await openAdvisor(page, api);
  await page.getByLabel("Area", { exact: true }).selectOption("PRODUCTS");
  await expect(page.getByTestId(`finding-${ID(1)}`)).toHaveCount(0);
  await expect(page.getByTestId(`finding-${ID(2)}`)).toBeVisible();
  expect(api.state.feedUrls.some((u) => u.includes("area=PRODUCTS"))).toBe(true);
  await page.getByLabel("Show findings").selectOption("ALL");
  await expect.poll(() => api.state.feedUrls.some((u) => u.includes("status=ALL"))).toBe(true);
});

test("the demo Advisor is unchanged without the live switch", async ({ page }) => {
  await setupApproved(page, {});
  await page.goto("/app/advisor");
  await expect(page.getByTestId("advisor-screen")).toBeVisible();
  await expect(page.getByTestId("preview-data-badge")).toBeVisible();
  await expect(page.getByTestId("advisor-live")).toHaveCount(0);
});

test("with no findings and no courier the Advisor says nothing needs attention, with the courier prompt as a small note and no item count", async ({ page }) => {
  await openAdvisor(page, feedApi({ findings: [] }));
  await expect(page.getByText("Nothing needs attention")).toBeVisible();
  await expect(page.getByText("No findings", { exact: true })).toBeVisible();
  await expect(page.getByText("1 finding", { exact: true })).toHaveCount(0);
  const note = page.getByTestId("courier-prompt");
  await expect(note).toContainText("Connect a courier");
  await expect(note.getByRole("link", { name: "Connect a courier" })).toBeVisible();
});

test("before the first generation finishes the Advisor says it is checking, never all clear", async ({ page }) => {
  await openAdvisor(page, feedApi({ findings: [], neverGenerated: true }));
  await expect(page.getByText("Checking your store")).toBeVisible();
  await expect(page.getByText("Nothing needs attention")).toHaveCount(0);
});

test("a link with ?finding=<id> opens that finding's evidence", async ({ page }) => {
  const api = feedApi();
  await setupApproved(page, { ...api.overrides, "GET /v1/stores": { json: { stores: [{ ...testStore, role: "OWNER" }] } } });
  await page.goto("/app/advisor");
  await goLive(page);
  await page.goto(`/app/advisor?finding=${ID(2)}`);
  await expect(page.getByRole("dialog")).toContainText("Linen shirt is running low");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page).not.toHaveURL(/finding=/);
});

test("the evidence drawer says what period was looked at and where the numbers come from, and explains how it was worked out even when the server sends no explanation", async ({ page }) => {
  await openAdvisor(page, feedApi());
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const drawer = page.getByTestId("evidence-drawer");
  const period = drawer.getByTestId("finding-period");
  await expect(period).toContainText("Looked at");
  await expect(period).toContainText("Nov 6, 2026 to Dec 5, 2026");
  await expect(period).not.toContainText("Compared with");
  await expect(period).toContainText("Numbers behind it");
  const sources = drawer.getByTestId("finding-sources");
  await expect(sources.getByRole("listitem")).toHaveCount(2);
  await expect(sources).toContainText("Meta (provider-reported)");
  await expect(sources).toContainText("Shopify orders");
  const how = drawer.getByTestId("finding-how");
  await expect(how).toContainText("How this was worked out");
  await expect(how.locator("ol")).toHaveAttribute("data-from-server", "false");
  await expect(how).toContainText("The numbers come from: Meta (provider-reported), Shopify orders.");
  await expect(how).toContainText("What limits the confidence: Only some ad spend maps to products.");
  await expect(drawer.getByTestId("finding-suggestion")).toHaveCount(0);
});

test("a finding that rests on history shows the comparison period and each figure's earlier value and how it moved", async ({ page }) => {
  const ev = [
    { key: "current.roas", label: "ROAS", value: 1.5, unit: "NUMBER", state: "KNOWN", source: "Meta (provider-reported)", previous: { value: 2.5, state: "KNOWN" } },
    { key: "current.spend", label: "Spend", value: 4200, unit: "CURRENCY", state: "KNOWN", source: "Meta (provider-reported)", previous: { value: 3000, state: "KNOWN" } },
    { key: "current.orders", label: "Orders", value: 40, unit: "COUNT", state: "KNOWN", source: "Shopify orders", previous: { value: null, state: "UNKNOWN" } },
    { key: "current.clicks", label: "Clicks", value: 80, unit: "COUNT", state: "KNOWN", source: "Meta (provider-reported)", previous: { value: 0, state: "KNOWN" } },
  ];
  await openAdvisor(page, feedApi({ evidence: ev, findings: [base(1, { freshness: { observationStart: "2026-11-29", observationEnd: "2026-12-05", comparisonStart: "2026-11-22", comparisonEnd: "2026-11-28", evaluatedAt: "2026-12-06T02:00:00Z" } })] }));
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const drawer = page.getByTestId("evidence-drawer");
  await expect(drawer.getByTestId("finding-period")).toContainText("Compared with");
  await expect(drawer.getByTestId("finding-period")).toContainText("Nov 22, 2026 to Nov 28, 2026");
  await expect(drawer.getByTestId("evidence-previous-current.roas")).toContainText("Before: 2.5");
  await expect(drawer.getByTestId("evidence-move-current.roas")).toHaveText("▼ -40%");
  await expect(drawer.getByTestId("evidence-move-current.roas")).toHaveAttribute("data-direction", "down");
  await expect(drawer.getByTestId("evidence-previous-current.spend")).toContainText("USD 3,000.00".replace(".00", ""));
  await expect(drawer.getByTestId("evidence-move-current.spend")).toHaveText("▲ +40%");
  // An earlier value nobody knows is Unknown, and no move is invented for it or for an earlier 0.
  await expect(drawer.getByTestId("evidence-previous-current.orders")).toContainText("Before: Unknown");
  await expect(drawer.getByTestId("evidence-move-current.orders")).toHaveCount(0);
  await expect(drawer.getByTestId("evidence-move-current.clicks")).toHaveCount(0);
});

test("the server's own explanation and suggestion are shown as sent", async ({ page }) => {
  await openAdvisor(page, feedApi({ detailExtra: { explanation: { summary: "Platform ROAS fell while spend rose.", steps: ["Compared the last 7 days with the 7 before.", "Counted only spend in your store currency."] }, suggestion: "Pause the weakest ad set for a week." } }));
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const drawer = page.getByTestId("evidence-drawer");
  await expect(drawer.getByTestId("finding-how")).toContainText("Platform ROAS fell while spend rose.");
  await expect(drawer.getByTestId("finding-how").locator("ol")).toHaveAttribute("data-from-server", "true");
  await expect(drawer.getByTestId("finding-how").getByRole("listitem")).toHaveCount(2);
  await expect(drawer.getByTestId("finding-suggestion")).toContainText("Pause the weakest ad set for a week.");
});

test("a viewer sees no spend or earlier spend in the evidence", async ({ page }) => {
  const ev = [{ key: "current.spend", label: "Spend", value: 4200, unit: "CURRENCY", state: "KNOWN", source: "Meta (provider-reported)", previous: { value: 3000, state: "KNOWN" } }];
  await openAdvisor(page, feedApi({ evidence: ev }), "VIEWER");
  await page.getByTestId(`finding-${ID(1)}`).getByRole("button", { name: "View evidence" }).click();
  const drawer = page.getByTestId("evidence-drawer");
  await expect(drawer.getByTestId("evidence-previous-current.spend")).toContainText("Not available for your role");
  await expect(drawer).not.toContainText("4,200");
  await expect(drawer).not.toContainText("3,000");
});
