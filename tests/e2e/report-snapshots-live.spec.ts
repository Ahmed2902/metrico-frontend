import { expect, test, type Page } from "@playwright/test";
import { setupApproved } from "./helpers/approved-fixture";
import { goLive } from "./helpers/live";

const scope = "/v1/stores/store_test_1";
const R1 = "r1111111-0000-0000-0000-000000000001", R2 = "r2222222-0000-0000-0000-000000000002";
const item = (id: string, over: Record<string, unknown> = {}) => ({ id, type: "WEEKLY_BUSINESS_REVIEW", title: "Weekly business review", period: { from: "2026-11-23", to: "2026-11-29", timezone: "UTC" }, version: 1, supersedesId: null, correctionReason: null, completeness: "PARTIAL", courierMode: "none", createdByUserId: "u1", createdAt: "2026-11-30T08:00:00.000Z", ...over });
const commerce = { contractVersion: 1, range: { from: "2026-11-23", to: "2026-11-29", timezone: "UTC" }, currency: "EGP", orders: { total: 120, demandEligible: 110, demandUnknown: 2, excludedTest: 3, otherCurrency: 0 }, revenue: { byState: { ASSUMED: { orders: 110, amount: 55000, unknownAmountOrders: 0 } }, expected: { amount: 55000, unknownAmountOrders: 0 } }, series: { event: [], cohort: [] } };
const fulfilment = { orders: 130, unfulfilled: 12, partiallyFulfilled: 3, fulfilled: 100, other: 2, unknown: 1, cancelled: 12, refunded: 4, partiallyRefunded: 6, timeToFulfil: { state: "DATA_NOT_SYNCED", message: "Shopify fulfilment times are not collected yet" } };
const dq = { range: { from: "2026-11-23", to: "2026-11-29" }, courierMode: "none", overallScore: 80, areas: [{ area: "COSTS", state: "AVAILABLE", reason: null, score: 80, items: 1 }, { area: "SYNC", state: "UNAVAILABLE", reason: "Sync health could not be read", score: null, items: 0 }], items: [{ id: "COSTS:COGS_MISSING", area: "COSTS", code: "COGS_MISSING", severity: "WARNING", title: "Some products have no cost", message: "m", count: 12, unit: "units", moneyAffected: null, fix: null }], counts: { critical: 0, warning: 1, info: 0 } };
const missing = [{ section: "courierOutcomes", source: "COURIER", state: "NOT_CONNECTED", severity: "WITHHELD", reason: "Courier outcomes need a connected courier." }];
const sources = [{ source: "SHOPIFY", state: "READY", lastSuccessAt: "2026-11-30T07:00:00.000Z" }, { source: "COURIER", state: "NOT_CONNECTED", lastSuccessAt: null }];
const snapshot = (id: string, over: Record<string, unknown> = {}) => ({ ...item(id), missing, sources, versionsInForce: {}, contractVersion: 1, content: { commerce, fulfilment, dataQuality: dq }, versions: [item(id)], isLatest: true, ...over });

async function open(page: Page, routes: Record<string, unknown> = {}, role = "OWNER", path = "/app/reports") {
  await setupApproved(page, { [`GET ${scope}/reports`]: { json: { items: [item(R1)], nextCursor: null } }, "GET /v1/stores": { json: { stores: [{ id: "store_test_1", name: "Test store", currencyCode: "EGP", ianaTimezone: "UTC", role, shopifyConnection: { status: "ACTIVE" } }] } }, ...routes } as never);
  await page.goto("/app/reports");
  await goLive(page);
  await page.goto(path);
  await expect(page.getByTestId("report-library-live")).toBeVisible();
}

test("the library lists real reports with their period, version and completeness, and says they never change", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports`]: { json: { items: [item(R1), item(R2, { type: "MONEY_SUMMARY", completeness: "COMPLETE", version: 2, correctionReason: "costs added" })], nextCursor: null } } });
  await expect(page.getByTestId("preview-data-badge")).toHaveCount(0);
  await expect(page.getByTestId("report-library-live")).toContainText("A report never changes after it is made");
  await expect(page.getByTestId(`report-${R1}`)).toContainText("Weekly business review");
  await expect(page.getByTestId(`report-${R1}`)).toContainText("Partial");
  await expect(page.getByTestId(`report-${R2}`)).toContainText("Version 2");
  await expect(page.getByTestId(`report-${R2}`)).toContainText("corrected: costs added");
});

test("type and older versions go to the server, and Show more follows the cursor", async ({ page }) => {
  const urls: string[] = [];
  await open(page, { [`GET ${scope}/reports`]: (r: { url(): string }) => { urls.push(r.url()); const c = new URL(r.url()).searchParams.get("cursor"); return { json: { items: [item(c ? R2 : R1)], nextCursor: c ? null : "cur1" } }; } });
  await page.getByLabel("Report type", { exact: true }).selectOption("MONEY_SUMMARY");
  await expect.poll(() => urls.some((u) => u.includes("type=MONEY_SUMMARY"))).toBe(true);
  await page.getByLabel("Show older versions").check();
  await expect.poll(() => urls.some((u) => u.includes("includeSuperseded=true"))).toBe(true);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect.poll(() => urls.some((u) => u.includes("cursor=cur1"))).toBe(true);
  await expect(page.getByTestId("report-list").locator("li")).toHaveCount(2);
});

test("before making one it shows what the report would hold and what is missing, and a blocked report cannot be made", async ({ page }) => {
  const readiness = (completeness: string) => ({ type: "WEEKLY_BUSINESS_REVIEW", period: { from: "2026-11-23", to: "2026-11-29", timezone: "UTC" }, sources, completeness, produce: completeness === "BLOCKED" ? [] : ["commerce", "fulfilment"], withheld: ["courierOutcomes"], missing, contractVersion: 1 });
  let mode = "PARTIAL";
  await open(page, { [`GET ${scope}/reports/readiness`]: () => ({ json: readiness(mode) }) });
  const r = page.getByTestId("report-readiness");
  await expect(r).toContainText("Partial");
  await expect(r).toContainText("It will hold: Orders placed, Fulfilment in Shopify.");
  await expect(r).toContainText("Left out: Delivery by the courier.");
  await expect(r).toContainText("Courier outcomes need a connected courier.");
  await expect(page.getByRole("button", { name: "Make the report" })).toBeEnabled();
  mode = "BLOCKED";
  await page.getByLabel("New report type").selectOption("DELIVERY_SUMMARY");
  await expect(page.getByTestId("report-readiness")).toContainText("Cannot be made yet");
  await expect(page.getByRole("button", { name: "Make the report" })).toBeDisabled();
});

test("a period that is not finished is refused before anything is asked of the server", async ({ page }) => {
  let readinessCalls = 0;
  await open(page, { [`GET ${scope}/reports/readiness`]: () => { readinessCalls += 1; return { json: { type: "x", period: { from: "a", to: "b", timezone: "UTC" }, sources: [], completeness: "COMPLETE", produce: [], withheld: [], missing: [], contractVersion: 1 } }; } });
  await expect.poll(() => readinessCalls).toBeGreaterThan(0);
  const before = readinessCalls;
  await page.getByLabel("Report from").fill("2026-12-05");
  await page.getByLabel("Report to").evaluate((el: HTMLInputElement) => { el.removeAttribute("max"); });
  await page.getByLabel("Report to").fill("2099-01-01");
  await expect(page.getByTestId("report-period-error")).toContainText("completed days only");
  expect(readinessCalls).toBe(before + 1);
  await expect(page.getByRole("button", { name: "Make the report" })).toBeDisabled();
});

test("making a report opens it; an existing one offers to open it, and a blocked one says why", async ({ page }) => {
  const ready = { type: "WEEKLY_BUSINESS_REVIEW", period: { from: "2026-11-23", to: "2026-11-29", timezone: "UTC" }, sources, completeness: "COMPLETE", produce: ["commerce"], withheld: [], missing: [], contractVersion: 1 };
  const posts: unknown[] = [];
  let mode: "exists" | "blocked" | "ok" = "exists";
  await open(page, {
    [`GET ${scope}/reports/readiness`]: { json: ready },
    [`POST ${scope}/reports`]: (r: { postData(): string | null }) => { posts.push(JSON.parse(r.postData() ?? "{}")); return mode === "exists" ? { status: 409, json: { message: "A report for this period already exists.", code: "REPORT_ALREADY_EXISTS", details: { reportId: R2 } } } : mode === "blocked" ? { status: 409, json: { message: "blocked", code: "REPORT_BLOCKED", details: { missing } } } : { status: 201, json: snapshot("new1") }; },
    [`GET ${scope}/reports/${R2}`]: { json: snapshot(R2, { versions: [item(R2)] }) },
    [`GET ${scope}/reports/new1`]: { json: snapshot("new1") },
    [`GET ${scope}/report-links`]: { json: { links: [] } },
  });
  await page.getByRole("button", { name: "Make the report" }).click();
  expect(posts[0]).toMatchObject({ type: "WEEKLY_BUSINESS_REVIEW" });
  await expect(page.getByTestId("report-create-problem")).toContainText("A report for this period already exists.");
  await page.getByTestId("report-create-problem").getByRole("button", { name: "Open it" }).click();
  await expect(page.getByTestId("report-panel")).toBeVisible();
  await page.keyboard.press("Escape");
  mode = "blocked";
  await page.getByRole("button", { name: "Make the report" }).click();
  await expect(page.getByRole("list", { name: "Why it cannot be made" })).toContainText("Courier outcomes need a connected courier.");
  mode = "ok";
  await page.getByRole("button", { name: "Make the report" }).click();
  await expect(page).toHaveURL(/reportId=new1/);
});

test("a report shows its sections as stored, a left-out section as Not included with its reason (never 0), and where the numbers came from", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  const p = page.getByTestId("report-panel");
  await expect(p).toContainText("Partial");
  await expect(p.getByTestId("report-missing")).toContainText("Delivery by the courier: Courier outcomes need a connected courier.");
  await expect(p.getByTestId("commerce-section")).toContainText("EGP 55,000");
  await expect(p.getByTestId("commerce-section")).toContainText("120");
  await expect(p.getByTestId("fulfilment-section")).toContainText("Shopify fulfilment times are not collected yet");
  await expect(p.getByTestId("not-included-courierOutcomes")).toContainText("Courier outcomes need a connected courier.");
  await expect(p.getByTestId("not-included-courierOutcomes")).toContainText("It is not shown as 0.");
  await expect(p.getByTestId("quality-section")).toContainText("Trust score: 80");
  await expect(p.getByTestId("quality-section")).toContainText("Could not check");
  await expect(p.getByTestId("report-sources")).toContainText("Not connected");
});

test("versions can be switched, an older one says a newer exists, and a correction needs a reason and is for the latest only", async ({ page }) => {
  const v1 = item(R1), v2 = item(R2, { version: 2, supersedesId: R1, correctionReason: "costs added" });
  const corrections: unknown[] = [];
  await open(page, {
    [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1, { versions: [v1, v2], isLatest: false }) },
    [`GET ${scope}/reports/${R2}`]: { json: snapshot(R2, { ...v2, versions: [v1, v2], isLatest: true }) },
    [`POST ${scope}/reports/${R2}/corrections`]: (r: { postData(): string | null }) => { corrections.push(JSON.parse(r.postData() ?? "{}")); return { status: 201, json: snapshot("r3333333-0000-0000-0000-000000000003", { version: 3, versions: [v1, v2, item("r3333333-0000-0000-0000-000000000003", { version: 3 })] }) }; },
    [`GET ${scope}/reports/r3333333-0000-0000-0000-000000000003`]: { json: snapshot("r3333333-0000-0000-0000-000000000003", { version: 3 }) },
    [`GET ${scope}/report-links`]: { json: { links: [] } },
  }, "OWNER", `/app/reports?reportId=${R1}`);
  await expect(page.getByTestId("report-superseded")).toContainText("A newer version of this report exists.");
  await expect(page.getByTestId("report-correct")).toHaveCount(0);
  await page.getByTestId("report-versions").getByRole("button", { name: /Version 2/ }).click();
  await expect(page).toHaveURL(new RegExp(`reportId=${R2}`));
  await expect(page.getByTestId("report-superseded")).toHaveCount(0);
  await page.getByRole("button", { name: "Create correction" }).click();
  await expect(page.getByTestId("report-notice")).toContainText("Say why you are correcting it");
  expect(corrections).toHaveLength(0);
  await page.getByLabel("Correction reason").fill("added product costs");
  await page.getByRole("button", { name: "Create correction" }).click();
  await expect.poll(() => corrections.length).toBe(1);
  expect(corrections[0]).toEqual({ reason: "added product costs" });
  await expect(page).toHaveURL(/reportId=r3333333/);
});

test("Download PDF fetches the stored report's file", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  const seen: string[] = [];
  await page.route("**/exports/reports/**", async (route) => { seen.push(new URL(route.request().url()).pathname); await route.fulfill({ status: 200, headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="weekly-2026-11-29-v1.pdf"', "Access-Control-Expose-Headers": "Content-Disposition" }, body: "%PDF-1.4" }); });
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download PDF" }).click()]);
  expect(download.suggestedFilename()).toBe("weekly-2026-11-29-v1.pdf");
  expect(seen[0]).toContain(`/exports/reports/${R1}`);
  await expect(page.getByTestId("report-notice")).toContainText("matches what is shown here");
});

test("viewers can read a report but not make, correct or share", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1) }, [`GET ${scope}/report-links`]: { json: { links: [{ id: "l1", reportId: R1, status: "ACTIVE", expiresAt: "2027-01-01T00:00:00.000Z", revokedAt: null, viewCount: 2, lastViewedAt: null, createdAt: "2026-12-01T00:00:00.000Z" }] } } }, "VIEWER", `/app/reports?reportId=${R1}`);
  await expect(page.getByTestId("share-readonly")).toBeVisible();
  await expect(page.getByTestId("report-correct")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Create a link" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Revoke/ })).toHaveCount(0);
  await expect(page.getByTestId("views-l1")).toContainText("2 views");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("report-create-readonly")).toBeVisible();
});

test("analysts can make and correct a report but not share it", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "ANALYST", `/app/reports?reportId=${R1}`);
  await expect(page.getByTestId("report-correct")).toBeVisible();
  await expect(page.getByTestId("share-readonly")).toBeVisible();
  await expect(page.getByRole("button", { name: "Create a link" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Make the report" })).toBeVisible();
});

const link = (id: string, over: Record<string, unknown> = {}) => ({ id, reportId: R1, status: "ACTIVE", expiresAt: "2027-01-01T00:00:00.000Z", revokedAt: null, viewCount: 0, lastViewedAt: null, createdAt: "2026-12-01T00:00:00.000Z", ...over });
test("sharing: create with an expiry, copy the link once, list with views, who opened it, and revoke", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => undefined);
  const posts: Record<string, unknown>[] = [];
  const revoked: string[] = [];
  const links = [link("l0", { viewCount: 3, lastViewedAt: "2026-12-02T10:00:00.000Z" })];
  await open(page, {
    [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1) },
    [`GET ${scope}/report-links`]: () => ({ json: { links } }),
    [`POST ${scope}/report-links`]: (r: { postData(): string | null }) => { posts.push(JSON.parse(r.postData() ?? "{}")); const id = posts.length === 1 ? "l1" : "l2"; return { status: 201, json: { ...link(id), token: "tok_secret", url: "https://app.example.com/shared/reports/tok_secret" } }; },
    [`POST ${scope}/report-links/l2/revoke`]: () => { revoked.push("l2"); return { json: link("l2", { status: "REVOKED", revokedAt: "2026-12-06T00:00:00.000Z" }) }; },
    [`GET ${scope}/report-links/l0/access`]: { json: { link: link("l0"), accesses: [{ occurredAt: "2026-12-02T10:00:00.000Z", event: "VIEWED", country: "EG" }, { occurredAt: "2026-12-03T10:00:00.000Z", event: "REVOKED", country: null }], retentionDays: 90 } },
  }, "OWNER", `/app/reports?reportId=${R1}`);
  const s = page.getByTestId("share-panel");
  await expect(s.getByLabel("Link expiry")).toHaveValue("30");
  await expect(s.getByTestId("views-l0")).toContainText("3 views");
  await s.getByLabel("Link expiry").selectOption("never");
  await s.getByRole("button", { name: "Create a link" }).click();
  await expect.poll(() => posts.length).toBe(1);
  expect(posts[0]).toEqual({ reportId: R1, neverExpires: true });
  await expect(s.getByLabel("Shareable link")).toHaveValue("https://app.example.com/shared/reports/tok_secret");
  await expect(s.getByTestId("share-once")).toContainText("shown only once");
  await s.getByRole("button", { name: "Copy link" }).click();
  await expect(s.getByTestId("share-copied").or(s.getByText("Could not copy"))).toBeVisible();
  await s.getByLabel("Link expiry").selectOption("7");
  await s.getByRole("button", { name: "Create a link" }).click();
  await expect.poll(() => posts.length).toBe(2);
  expect(posts[1]).toEqual({ reportId: R1, expiresInDays: 7 });
  await s.locator("[data-link='l0']").getByRole("button", { name: "Who opened it" }).click();
  await expect(s.getByTestId("access-log")).toContainText("Opened · EG");
  await expect(s.getByTestId("access-log")).toContainText("No IP address");
  await s.locator("[data-link='l2']").getByRole("button", { name: /Revoke/ }).click();
  await expect.poll(() => revoked).toEqual(["l2"]);
  await expect(s.locator("[data-link='l2']")).toHaveAttribute("data-status", "REVOKED");
  await expect(s.getByTestId("share-fresh")).toHaveCount(0);
});

test("a failed library load shows the server's message with a retry", async ({ page }) => {
  let fail = true;
  await setupApproved(page, { [`GET ${scope}/reports`]: () => (fail ? { status: 500, json: { message: "Could not read reports", code: "INTERNAL" } } : { json: { items: [item(R1)], nextCursor: null } }) } as never);
  await page.goto("/app/reports");
  await goLive(page);
  await expect(page.getByText("Could not load reports")).toBeVisible();
  fail = false;
  await page.getByRole("button", { name: "Try again" }).first().click();
  await expect(page.getByTestId("report-list")).toBeVisible();
});

const publicReport = (over: Record<string, unknown> = {}) => ({
  report: { title: "Weekly business review", type: "WEEKLY_BUSINESS_REVIEW", period: { from: "2026-11-23", to: "2026-11-29" }, version: 1, isLatest: true, completeness: "COMPLETE", courierMode: "bosta", createdAt: "2026-11-30T08:00:00.000Z" },
  sources: [{ source: "SHOPIFY", state: "READY" }], missing: [], content: { commerce, courierOutcomes: { deliveryRate: { state: "AVAILABLE", value: 0.8, sample: 75 }, refusalRate: { state: "DATA_NOT_SYNCED", message: "Bosta does not report refusals" }, returnToOriginRate: { state: "COURIER_DATA_PENDING", message: "No final outcome yet" }, averageDeliveryDays: { state: "AVAILABLE", value: 3.4, sample: 52 }, outcomes: { funnel: { NO_SHIPMENT: 1, IN_PROGRESS: 2, DELIVERED: 60, PARTIALLY_DELIVERED: 0, RETURNED: 3, FAILED: 1, CANCELLED: 2, UNKNOWN: 1 }, cashAtRisk: { byCurrency: [{ currencyCode: "EGP", amount: 9000 }], shipmentsWithoutAmount: 2, shipmentsWithoutCurrency: 0 }, byRegion: [{ key: "EG-C", label: "Cairo", orders: 40, final: 30, delivered: 24, returnedToOrigin: 4, returnedAfterDelivery: 2, deliveryRate: { state: "AVAILABLE", value: 0.8, of: 30 }, returnToOriginRate: { state: "AVAILABLE", value: 0.13, of: 30 }, lowSample: false }], byRegionSuppressedRows: 3 } } },
  link: { expiresAt: "2027-01-01T00:00:00.000Z" }, notice: "These are totals only.", ...over,
});
const publicPage = async (page: Page, answer: () => { status?: number; json: unknown }, urls: string[] = []) => {
  await page.route("**/v1/public/reports/**", async (route) => { urls.push(route.request().url()); const a = answer(); await route.fulfill({ status: a.status ?? 200, contentType: "application/json", body: JSON.stringify(a.json) }); });
  await page.goto("/shared/reports/tok_abc");
};

test("the public page needs no sign-in, shows numbers only, hides small groups and carries no header of the signed-in app", async ({ page }) => {
  const urls: string[] = [];
  let auth: string | undefined;
  page.on("request", (r) => { if (r.url().includes("/v1/public/reports/")) auth = r.headers()["authorization"]; });
  await publicPage(page, () => ({ json: publicReport() }), urls);
  await expect(page.getByTestId("public-title")).toHaveText("Weekly business review");
  expect(urls[0]).toContain("/v1/public/reports/tok_abc");
  expect(auth).toBeUndefined();
  const p = page.getByTestId("public-report");
  await expect(p.getByTestId("commerce-section")).toContainText("EGP 55,000");
  await expect(p.getByTestId("courier-section")).toContainText("80%");
  await expect(p.getByTestId("courier-section")).toContainText("Bosta does not report refusals".slice(0, 0) + "Unknown");
  await expect(p.getByTestId("suppressed-rows")).toContainText("3 small groups are hidden for privacy.");
  await expect(p.getByTestId("cash-at-risk")).toContainText("EGP 9,000");
  await expect(p.getByTestId("public-notice")).toContainText("These are totals only.");
  await expect(p.getByTestId("public-superseded")).toHaveCount(0);
  const robots = await page.locator('meta[name="robots"]').getAttribute("content");
  expect(robots).toContain("noindex");
  expect(await page.locator('meta[name="referrer"]').getAttribute("content")).toBe("no-referrer");
});

test("a partial public report lists what is missing at the top, and an older version says a newer one exists", async ({ page }) => {
  await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, completeness: "PARTIAL", isLatest: false }, missing: [{ section: "dataQuality", severity: "WITHHELD", reason: "Data quality could not be read" }] }) }));
  const missingBlock = page.getByTestId("public-missing");
  await expect(missingBlock).toContainText("Data quality: Data quality could not be read");
  await expect(page.getByTestId("public-superseded")).toContainText("A newer version of this report exists.");
  await expect(page.getByTestId("not-included-dataQuality")).toContainText("It is not shown as 0.");
  const top = await missingBlock.boundingBox();
  const sections = await page.getByTestId("report-sections").boundingBox();
  expect(top!.y).toBeLessThan(sections!.y);
});

test("every failure of a link is the same neutral page", async ({ page }) => {
  await publicPage(page, () => ({ status: 404, json: { message: "Report link not found", code: "REPORT_LINK_NOT_FOUND" } }));
  await expect(page.getByTestId("public-unavailable")).toContainText("This link is not available");
  await expect(page.getByTestId("public-unavailable")).not.toContainText(/expired|revoked/i);
});

test("a network failure is not blamed on the link and can be retried", async ({ page }) => {
  let fail = true;
  await page.route("**/v1/public/reports/**", async (route) => { if (fail) await route.abort(); else await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(publicReport()) }); });
  await page.goto("/shared/reports/tok_abc");
  await expect(page.getByTestId("public-failed")).toContainText("could not be loaded");
  fail = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByTestId("public-title")).toBeVisible();
});

test("for a viewer the stored money section (null from the server) reads Not available for your role, not Not included", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1, { content: { commerce: null, fulfilment, dataQuality: dq }, missing: [] }) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "VIEWER", `/app/reports?reportId=${R1}`);
  const p = page.getByTestId("section-commerce");
  await expect(p).toContainText("Not available for your role");
  await expect(p).not.toContainText("Not included");
  await expect(page.getByTestId("fulfilment-section")).toBeVisible();
});

const metric = (key: string, label: string, over: Record<string, unknown> = {}) => ({ key, label, value: 1000, previous: 800, changePct: 25, goodWhen: "UP", state: "KNOWN", unit: "MONEY", ...over });
const reviewSnapshot = (review: Record<string, unknown>) => snapshot(R1, { type: "WEEKLY_REVIEW", title: "Weekly review", content: { review } });
const okReview = {
  why: ["Sales rose because orders rose 12%.", "Ad spend fell, so return on ad spend improved."],
  headline: [metric("revenue", "Sales"), metric("refunds", "Refunds", { goodWhen: "DOWN", changePct: 30 }), metric("adSpend", "Ad spend", { goodWhen: "DOWN", changePct: -10, value: null }), metric("orders", "Orders", { goodWhen: "NONE", unit: "COUNT", value: 40, changePct: 5 })],
  topProducts: [{ title: "Linen Shirt", unitsSold: 20, netRevenue: 5000, marginPct: 41.5, changePct: 12 }],
  watchlist: [{ title: "Wool Scarf", issue: "OUT_OF_STOCK", detail: "Out of stock while it was selling." }],
  goals: { targetRoas: null, roas: 2.5, roasMet: null, monthlyRevenueTarget: null, revenueShareOfMonthlyTargetPct: null, revenueTargetNote: "The revenue target is monthly; it is compared in the monthly review." },
  decisions: { recorded: [{ title: "Raise price", kind: "DECISION", on: "2026-11-24" }], followUpsDue: [{ title: "Raise price", decidedOn: "2026-11-24", followUpOn: "2026-11-28" }] },
  delivery: { state: "NEEDS_COURIER", reason: "Connect a courier to see delivery outcomes." },
};

test("a weekly review renders as a page: changes coloured by whether they are good, Unknown for a missing number, results due, and a courier note", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: reviewSnapshot(okReview) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  const p = page.getByTestId("review-page");
  await expect(p).toBeVisible();
  await expect(p.getByTestId("review-change-revenue")).toHaveAttribute("data-tone", "good");
  await expect(p.getByTestId("review-change-refunds")).toHaveAttribute("data-tone", "bad");
  await expect(p.getByTestId("review-change-adSpend")).toHaveAttribute("data-tone", "good");
  await expect(p.getByTestId("review-change-orders")).toHaveAttribute("data-tone", "flat");
  await expect(p.getByTestId("review-metric-adSpend")).toContainText("Unknown");
  await expect(p.getByTestId("review-top-products")).toContainText("Linen Shirt");
  await expect(p.getByTestId("review-watchlist")).toContainText("Out of stock");
  await expect(p.getByTestId("review-goals")).toContainText("Not set");
  await expect(p.getByTestId("review-followups")).toContainText("Result due");
  await expect(p.getByTestId("review-delivery-needs-courier")).toContainText("Connect a courier");
});

test("a review section that could not be made shows its reason", async ({ page }) => {
  const review = { ...okReview, headline: { unavailable: "The overview could not be read." }, topProducts: { unavailable: "The product list could not be read." }, delivery: { state: "UNAVAILABLE", reason: "Delivery could not be read." } };
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: reviewSnapshot(review) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  await expect(page.getByTestId("review-unavailable-headline")).toContainText("The overview could not be read.");
  await expect(page.getByTestId("review-unavailable-topProducts")).toContainText("The product list could not be read.");
  await expect(page.getByTestId("review-unavailable-delivery")).toContainText("Delivery could not be read.");
});

test("the public page draws a weekly review like the app: change colours, a top products table, and no decisions section when the link leaves it out", async ({ page }) => {
  const { decisions: _left, ...shared } = okReview;
  await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, title: "Weekly review", type: "WEEKLY_REVIEW" }, content: { review: shared } }) }));
  const p = page.getByTestId("public-report");
  await expect(p.getByTestId("review-page")).toBeVisible();
  await expect(p.getByTestId("review-change-revenue")).toHaveAttribute("data-tone", "good");
  await expect(p.getByTestId("review-change-refunds")).toHaveAttribute("data-tone", "bad");
  await expect(p.getByRole("table", { name: "Top products" })).toContainText("Linen Shirt");
  await expect(p.getByTestId("review-decisions")).toHaveCount(0);
  await expect(p.getByTestId("review-unavailable-decisions")).toHaveCount(0);
});

test("a stored report section is a card with stat tiles and a two-column table, the missing notice is a callout, sources are status chips and quality scores are bars", async ({ page }) => {
  await open(page, {
    [`GET ${scope}/reports/${R1}`]: { json: { ...snapshot(R1), sources: [{ source: "SHOPIFY", state: "READY", lastSuccessAt: "2026-11-30T07:00:00.000Z" }, { source: "META", state: "STALE", lastSuccessAt: null }, { source: "TIKTOK", state: "NEVER_SYNCED", lastSuccessAt: null }, { source: "COURIER", state: "NOT_CONNECTED", lastSuccessAt: null }] } },
    [`GET ${scope}/report-links`]: { json: { links: [] } },
  }, "OWNER", `/app/reports?reportId=${R1}`);
  const p = page.getByTestId("report-panel");
  await expect(p.getByTestId("report-missing")).toHaveAttribute("role", "note");
  await expect(p.getByTestId("section-fulfilment").locator(".mx-rep-tile")).toHaveCount(6);
  await expect(p.getByTestId("section-fulfilment").locator(".mx-rep-kv > div")).toHaveCount(2);
  await expect(p.getByTestId("quality-section").getByTestId("score-bar").first()).toBeVisible();
  const chips = p.getByRole("list", { name: "Sources" }).locator("li");
  await expect(chips).toHaveCount(4);
  await expect(chips.nth(1)).toContainText("Out of date");
  await expect(chips.nth(2)).toContainText("Never synced");
});

test("what moved the numbers shows under the headline cards in the app and on the public page", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: reviewSnapshot(okReview) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  await expect(page.getByTestId("review-why")).toContainText("Sales rose because orders rose 12%.");
  await expect(page.getByTestId("review-why").locator("li")).toHaveCount(2);
});

test("a review without why lines has no such block", async ({ page }) => {
  const { why: _w, ...bare } = okReview;
  await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, title: "Weekly review", type: "WEEKLY_REVIEW" }, content: { review: bare } }) }));
  await expect(page.getByTestId("review-page")).toBeVisible();
  await expect(page.getByTestId("review-why")).toHaveCount(0);
});

test("the public review page shows the why lines too", async ({ page }) => {
  await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, title: "Weekly review", type: "WEEKLY_REVIEW" }, content: { review: okReview } }) }));
  await expect(page.getByTestId("public-report").getByTestId("review-why")).toContainText("Ad spend fell");
});

test("the report panel covers the screen, not a box inside the page", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  await expect(page.getByTestId("report-panel")).toBeVisible();
  const size = page.viewportSize()!;
  await expect.poll(async () => { const b = (await page.getByRole("dialog").boundingBox())!; return { top: Math.round(b.y), bottom: Math.round(b.y + b.height), right: Math.round(b.x + b.width), inside: b.x >= 0 }; })
    .toEqual({ top: 0, bottom: size.height, right: size.width, inside: true });
});

/* ---- what you kept, and what to do next ---- */
const line = (key: string, label: string, value: number | null, changePct: number | null, goodWhen: "UP" | "DOWN") => ({ key, label, value, previous: value === null ? null : 100, changePct, goodWhen });
const reviewProfit = (over: Record<string, unknown> = {}) => ({ comparedWith: { from: "2026-11-16", to: "2026-11-22" }, lines: [line("netSales", "Net sales", 9000, 12, "UP"), line("adSpend", "Less ad spend", 2000, 8, "DOWN")], netProfit: line("netProfit", "Net profit", 3100, 20, "UP"), marginPct: 34.4, notes: ["Counts orders on the day they were delivered."], ...over });
const reviewActions = [{ findingId: "f-1", title: "Linen Shirt runs out in 6 days", subject: "Linen Shirt", action: "Order 120 units", why: "It sells 2 a day and takes 14 days to arrive.", atStake: { amount: 4500, currency: "USD", days: 30 } }, { findingId: "f-2", title: "Costs are missing", subject: null, action: "Add 3 product costs", why: "Profit is Unknown without them.", atStake: null }];

test("a review starts with what to do next and what was kept, and hides an empty product list", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: reviewSnapshot({ ...okReview, watchlist: [], profit: reviewProfit(), actions: reviewActions }) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  const p = page.getByTestId("review-page"), next = p.getByTestId("review-actions");
  await expect(next.getByRole("listitem")).toHaveCount(2);
  await expect(next.getByRole("listitem").first()).toContainText("4,500");
  await expect(next.getByRole("listitem").nth(1)).not.toContainText("at stake");
  await expect(next.getByRole("link", { name: "Open: Linen Shirt runs out in 6 days" })).toHaveAttribute("href", "/app/advisor?finding=f-1");
  const kept = p.getByTestId("review-profit");
  await expect(kept.getByTestId("review-profit-netProfit")).toContainText("3,100");
  await expect(kept.getByTestId("review-profit-adSpend").locator("[data-tone]")).toHaveAttribute("data-tone", "bad");
  await expect(kept).toContainText("You kept 34.4% of net sales.");
  await expect(p.getByTestId("review-watchlist")).toHaveCount(0);
});

test("net profit that is Unknown names the lines that are not complete, and is never 0", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: reviewSnapshot({ ...okReview, profit: reviewProfit({ lines: [line("netSales", "Net sales", 9000, 12, "UP"), line("productCosts", "Less product costs", null, null, "DOWN")], netProfit: line("netProfit", "Net profit", null, null, "UP"), marginPct: null }) }) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  const kept = page.getByTestId("review-profit");
  await expect(kept.getByTestId("review-profit-netProfit")).toContainText("Unknown");
  await expect(kept.getByTestId("review-profit-missing")).toContainText("product costs");
  await expect(kept).not.toContainText("of net sales");
  // An older report has no actions: nothing is drawn for them, and the product list stays.
  await expect(page.getByTestId("review-actions")).toHaveCount(0);
  await expect(page.getByTestId("review-watchlist")).toBeVisible();
});

test("on a public link the actions have no way into the app", async ({ page }) => {
  const shared: Record<string, unknown> = { ...okReview, actions: reviewActions, profit: { unavailable: "Costs could not be read." } };
  delete shared.decisions;
  await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, title: "Weekly review", type: "WEEKLY_REVIEW" }, content: { review: shared } }) }));
  await expect(page.getByTestId("review-actions")).toContainText("Order 120 units");
  await expect(page.getByTestId("review-actions").getByRole("link")).toHaveCount(0);
  await expect(page.getByTestId("review-unavailable-profit")).toContainText("Costs could not be read.");
});

test("a public review writes the currency the report carries, and never guesses one", async ({ page }) => {
  const shared: Record<string, unknown> = { ...okReview, profit: reviewProfit() };
  delete shared.decisions;
  let review = shared;
  await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, title: "Weekly review", type: "WEEKLY_REVIEW" }, content: { review } }) }));
  await expect(page.getByTestId("review-profit-netProfit")).toContainText("3,100");
  await expect(page.getByTestId("review-page")).not.toContainText("EGP");
  await expect(page.getByTestId("review-no-currency")).toHaveText("Amounts are in the store's own currency.");
  review = { ...shared, currency: "USD" };
  await page.reload();
  await expect(page.getByTestId("review-profit-netProfit")).toContainText("USD 3,100");
  await expect(page.getByTestId("review-no-currency")).toHaveCount(0);
});

/* ---- what the changes are against ---- */
const NOTE = "Nothing is compared with the week before. The first order Metrico has is from 2026-11-20, so that week is not whole.";
const summary = "4 in 5 parcels were delivered, better than the week before.";
const courier = { state: "AVAILABLE", summary, deliveryRate: { state: "AVAILABLE", value: 0.8 } };

test("a review names the dates its changes are against, and says delivery in one line", async ({ page }) => {
  const review = { ...okReview, comparison: { from: "2026-11-16", to: "2026-11-22", complete: true, note: null }, profit: reviewProfit(), delivery: courier };
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: reviewSnapshot(review) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  const p = page.getByTestId("review-page");
  await expect(p.getByTestId("review-change-revenue")).toHaveText("+25.0% vs Nov 16 to Nov 22");
  await expect(p.getByTestId("review-profit")).toContainText("Changes are against Nov 16 to Nov 22.");
  await expect(p.getByTestId("review-delivery-summary")).toHaveText(summary);
  await expect(p).not.toContainText(/\d{4}-\d{2}-\d{2} to/);
});

test("with no whole period to compare with, it is said once and no line repeats it", async ({ page }) => {
  const bare = (m: Record<string, unknown>) => ({ ...m, previous: null, changePct: null });
  const profit = reviewProfit();
  const review = {
    ...okReview, why: [NOTE], comparison: { from: "2026-11-16", to: "2026-11-22", complete: false, note: NOTE }, headline: okReview.headline.map(bare), topProducts: okReview.topProducts.map((t) => ({ ...t, changePct: null })),
    profit: { ...profit, lines: profit.lines.map(bare), netProfit: bare(profit.netProfit) }, delivery: { ...courier, summary: null },
  };
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: reviewSnapshot(review) }, [`GET ${scope}/report-links`]: { json: { links: [] } } }, "OWNER", `/app/reports?reportId=${R1}`);
  const p = page.getByTestId("review-page");
  // Its date is written like every other date on the page.
  await expect(p.getByText(NOTE.replace("2026-11-20", "Nov 20"))).toHaveCount(1);
  await expect(p).not.toContainText("No comparison");
  await expect(p).not.toContainText("Changes are against");
  await expect(p.locator("[data-testid^='review-change-']")).toHaveCount(0);
  await expect(p.getByRole("columnheader", { name: "Change" })).toHaveCount(0);
  await expect(p.getByTestId("review-delivery-summary")).toHaveCount(0);
  // The figures themselves are all still there.
  await expect(p.getByTestId("review-metric-revenue")).toContainText("1,000");
  await expect(p.getByTestId("review-profit-netProfit")).toContainText("3,100");
});

const kept = (over: Record<string, unknown> = {}) => ({ currency: "EGP", comparison: { from: "2026-11-16", to: "2026-11-22", complete: true, note: null }, lines: [line("netSales", "Net sales", 9000, 12, "UP"), line("productCosts", "Less product costs", null, null, "DOWN")], netProfit: line("netProfit", "Net profit", null, null, "UP"), marginPct: null, notes: ["Fees are what the gateway reported."], ...over });

test("a money report starts with what was kept: Unknown is never 0, changes only against a whole period, and an older report draws nothing for it", async ({ page }) => {
  let money: unknown = kept();
  await open(page, { [`GET ${scope}/reports/${R1}`]: () => ({ json: snapshot(R1, { content: { commerce, ...(money ? { money } : {}) } }) }) }, "OWNER", `/app/reports?reportId=${R1}`);
  const part = page.getByTestId("report-money");
  await expect(page.getByTestId("report-sections").locator("section").first()).toHaveAttribute("aria-label", "What you kept");
  await expect(part.getByTestId("review-profit-netSales")).toContainText("EGP 9,000");
  await expect(part.getByTestId("review-profit-netSales")).toContainText("+12.0%");
  await expect(part.getByTestId("review-profit-netProfit")).toContainText("Unknown");
  await expect(part).toContainText("not complete: product costs.");
  await expect(part).toContainText("Changes are against Nov 16 to Nov 22.");
  money = kept({ comparison: { from: "2026-11-16", to: "2026-11-22", complete: false, note: "The week before had only 3 orders, so nothing is compared." } });
  await page.reload();
  await expect(part).toContainText("The week before had only 3 orders, so nothing is compared.");
  await expect(part).not.toContainText("%");
  money = null;
  await page.reload();
  await expect(page.getByTestId("section-commerce")).toBeVisible();
  await expect(page.getByTestId("section-money")).toHaveCount(0);
});

test("a shared review without actions says nothing about them, and does not send its reader to Brain", async ({ page }) => {
  const shared: Record<string, unknown> = { ...okReview, currency: "EGP", goals: { targetRoas: null, roas: null, roasMet: null, monthlyRevenueTarget: null, revenueShareOfMonthlyTargetPct: null, revenueTargetNote: null } };
  delete shared.decisions; delete shared.actions;
  await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, title: "Weekly review", type: "WEEKLY_REVIEW" }, content: { review: shared } }) }));
  await expect(page.getByTestId("review-goals")).toContainText("Target ROAS: Not set.");
  await expect(page.getByTestId("review-page")).not.toContainText("Brain");
  await expect(page.getByText("What to do next")).toHaveCount(0);
  await expect(page.getByText("Nothing needs you right now.")).toHaveCount(0);
  await expect(page.getByTestId("review-no-currency")).toHaveCount(0);
});

test("orders placed says what customers pay, never calls it sales, and an amount that is not known is not written", async ({ page }) => {
  const byState = { DELIVERED: { orders: 79, amount: 53019, unknownAmountOrders: 0 }, PENDING_UNVERIFIED: { orders: 1, amount: 100, unknownAmountOrders: 1 }, EXCLUDED: { orders: 0, amount: 0, unknownAmountOrders: 0 } };
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: snapshot(R1, { content: { commerce: { ...commerce, orders: { ...commerce.orders, otherCurrency: 1 }, revenue: { ...commerce.revenue, byState } } } }) } }, "OWNER", `/app/reports?reportId=${R1}`);
  const part = page.getByTestId("commerce-section");
  await expect(part).toContainText("DeliveredEGP 53,01979 orders");
  await expect(part).toContainText("Still on the wayUnknown1 order");
  await expect(part).not.toContainText("Cancelled or came back");
  await expect(part).toContainText("Amounts are what customers pay, shipping and tax included.");
  await expect(part).toContainText("1 order in another currency is not in the amounts.");
  await expect(part).not.toContainText(/revenue|sales/i);
});

const sheet = (over: Record<string, unknown> = {}) => ({
  sheet: 1, title: "Ads", currency: "EGP", asOf: null, comparison: { from: "2026-11-16", to: "2026-11-22", complete: true, note: null },
  figures: [
    { key: "spend", label: "Ad spend", unit: "MONEY", value: 1234, atLeast: true, changePct: 8, goodWhen: "DOWN" }, { key: "roas", label: "Sales for each 1 spent", unit: "RATIO", value: 1.74, atLeast: false, changePct: null, goodWhen: "UP" },
    { key: "profit", label: "Profit after ads", unit: "MONEY", value: null, atLeast: false, changePct: null, goodWhen: "UP" },
  ],
  tables: [
    { key: "campaigns", title: "Campaigns", empty: "No campaign ran.", more: 4, columns: [{ label: "Spend", unit: "MONEY" }, { label: "Orders", unit: "COUNT" }, { label: "Share", unit: "PERCENT" }, { label: "Started", unit: "DATE" }, { label: "What to do", unit: "TEXT" }], rows: [{ label: "Winter drop", detail: "Meta", values: [900, 12, 12.3, "2026-11-01", "Keep it"] }, { label: "Old winners", detail: null, values: [334, null, "-", null, "Look at it"] }] },
    { key: "groups", title: "Ad groups", empty: "No ad group ran.", more: 0, columns: [{ label: "Spend", unit: "MONEY" }], rows: [] },
    { key: "look", title: "To look at", empty: "", more: 0, rowsSuppressedRows: 2, columns: [], rows: [{ label: "Old winners", detail: "At least EGP 151 without a sale.", values: [], lowSample: true }] },
  ],
  notes: ["Ad platforms count their own sales."], ...over,
});
const adsReport = (content: Record<string, unknown>) => snapshot(R1, { type: "ADS_REPORT", completeness: "COMPLETE", missing: [], content });

test("any newer report is a sheet: units, at least, what is not known, changes, what is left out and an empty table", async ({ page }) => {
  let content: Record<string, unknown> = { adsReport: sheet() };
  await open(page, { [`GET ${scope}/reports/${R1}`]: () => ({ json: adsReport(content) }) }, "OWNER", `/app/reports?reportId=${R1}`);
  const part = page.getByTestId("section-adsReport");
  await expect(page.getByTestId("report-panel")).toContainText("Ads report");
  await expect(part.getByRole("heading", { level: 3 })).toHaveText("Ads");
  await expect(part.getByTestId("sheet-spend")).toContainText("At least EGP 1,234");
  await expect(part.getByTestId("sheet-spend").locator("[data-tone]")).toHaveAttribute("data-tone", "bad");
  await expect(part.getByTestId("sheet-roas")).toContainText("1.74xNo comparison");
  await expect(part.getByTestId("sheet-profit")).toContainText("Unknown");
  await expect(part.getByTestId("sheet-comparison")).toHaveText("Changes are against Nov 16 to 22, 2026.");
  const table = part.getByRole("table", { name: "Campaigns" });
  await expect(table.getByRole("row").nth(1).getByRole("cell")).toContainText(["EGP 900", "12", "12.3%", "Nov 1, 2026", "Keep it"]);
  await expect(table.getByRole("row").nth(2).getByRole("cell")).toContainText(["EGP 334", "Unknown", "-", "Unknown", "Look at it"]);
  await expect(part.getByTestId("sheet-table-campaigns")).toContainText("4 more not shown.");
  await expect(part.getByTestId("sheet-table-groups")).toContainText("No ad group ran.");
  await expect(part.getByTestId("sheet-table-look")).toHaveText("To look atNameOld winnersAt least EGP 151 without a sale.2 small groups are hidden for privacy.");
  await expect(part).toContainText("Ad platforms count their own sales.");
  // The period before is not whole: one sentence, no change beside a figure.
  content = { adsReport: sheet({ comparison: { from: "2026-11-16", to: "2026-11-22", complete: false, note: "The week before is not complete." } }) };
  await page.reload();
  await expect(part.getByTestId("sheet-comparison")).toHaveText("The week before is not complete.");
  await expect(part.locator("[data-tone]")).toHaveCount(0);
  // The stock of a moment compares nothing.
  content = { stockReport: sheet({ title: "Stock and reorder", asOf: "2026-11-30", comparison: null }) };
  await page.reload();
  await expect(page.getByTestId("section-stockReport")).toContainText("As it was on Nov 30, 2026.");
  // Not twice, when a note of the server says it.
  content = { stockReport: sheet({ title: "Stock and reorder", asOf: "2026-11-30", comparison: null, notes: ["Stock is as it was on 2026-11-30."] }) };
  await page.reload();
  await expect(page.getByText("Stock is as it was on Nov 30, 2026.")).toBeVisible();
  await expect(page.getByText(/^As it was on/)).toHaveCount(0);
  await expect(page.getByTestId("sheet-comparison")).toHaveCount(0);
  await expect(page.getByText("No comparison")).toHaveCount(0);
});

test("a report opened from its link slides in from the edge and does not jump back", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: adsReport({ adsReport: sheet({}) }) } }, "OWNER", `/app/reports?reportId=${R1}`);
  await page.addInitScript(() => {
    const seen: number[] = [];
    Object.assign(window, { drawerSeen: seen });
    const look = () => { const el = document.querySelector(".mx-drawer"); if (el) seen.push(el.getBoundingClientRect().right); if (seen.length < 60) requestAnimationFrame(look); };
    requestAnimationFrame(look);
  });
  await page.reload();
  const seen = () => page.evaluate(() => (window as unknown as { drawerSeen: number[] }).drawerSeen);
  await expect.poll(async () => (await seen()).length).toBe(60);
  const rights = await seen();
  // Frame by frame it only moves towards its place, and it ends at the edge of the window.
  expect(rights.filter((right, i) => i > 0 && right > rights[i - 1]! + 0.5)).toEqual([]);
  expect(Math.round(rights.at(-1)!)).toBe(await page.evaluate(() => document.documentElement.clientWidth));
});

for (const [where, width] of [["the app on a computer", 1280], ["the app on a phone", 375], ["a shared link on a phone", 375]] as const) test(`every value of a sheet is on screen in ${where}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  const columns = ["Profit", "Net sales", "Units", "Margin", "Ad spend", "Returned"], wide = sheet({ tables: [{ key: "campaigns", title: "Products", empty: "", more: 0, columns: columns.map((label) => ({ label, unit: "MONEY" })), rows: [{ label: "Linen shirt, long sleeve", detail: "Losing money after ads", values: [-1320.5, 123400, 42000, 31200, 5200, 4100] }] }] });
  if (where.startsWith("a shared")) await publicPage(page, () => ({ json: publicReport({ report: { ...publicReport().report, title: "Ads report", type: "ADS_REPORT" }, content: { adsReport: wide } }) }));
  else await open(page, { [`GET ${scope}/reports/${R1}`]: { json: adsReport({ adsReport: wide }) } }, "OWNER", `/app/reports?reportId=${R1}`);
  const part = page.getByTestId("section-adsReport"), table = part.getByRole("table", { name: "Products" });
  await expect(table).toBeVisible();
  const box = (await part.boundingBox())!, cells = await table.getByRole("cell").all();
  expect(cells).toHaveLength(columns.length);
  for (const c of cells) { const b = (await c.boundingBox())!; expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 0.5); }
  if (width < 600) for (const name of columns) await expect(table.locator(".mx-sheet-label").getByText(name, { exact: true })).toBeVisible();
});

test("a viewer reads Not available for your role for a sheet, not that it is missing", async ({ page }) => {
  await open(page, { [`GET ${scope}/reports/${R1}`]: { json: adsReport({ adsReport: null }) } }, "VIEWER", `/app/reports?reportId=${R1}`);
  const part = page.getByTestId("section-adsReport");
  await expect(part).toContainText("Not available for your role");
  await expect(part).not.toContainText("Not included");
});

test("the types stand under headings, and the month-end pack asks for a whole month", async ({ page }) => {
  await open(page, { [`GET ${scope}/feature-flags`]: { json: { flags: { "profit-and-loss": true } } }, [`GET ${scope}/reports/readiness`]: { json: { type: "MONTH_END_PACK", period: { from: "2026-11-01", to: "2026-11-30", timezone: "UTC" }, sources, completeness: "COMPLETE", produce: ["profitAndLoss", "monthCosts", "owedMoney"], withheld: [], missing: [], contractVersion: 1 } } });
  const types = page.getByLabel("New report type");
  expect(await types.locator("optgroup").evaluateAll((all) => all.map((g) => (g as HTMLOptGroupElement).label))).toEqual(["Your business", "Money", "Ads", "Stock and products", "Customers", "Delivery"]);
  await types.selectOption("MONTH_END_PACK");
  await expect(page.getByLabel("Report month")).toBeVisible();
  await expect(page.getByTestId("report-readiness")).toContainText("It will hold: Profit and loss, Costs and expenses, Who owes what.");
});
