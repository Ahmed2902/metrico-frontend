import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function load(path, imports = {}) {
  const text = readFileSync(new URL(path, import.meta.url), "utf8");
  const compiled = ts.transpileModule(text, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const fixtureModule = { exports: {} };
  new Function("require", "module", "exports", compiled)(
    (id) => {
      assert.ok(id in imports, `Unexpected import: ${id}`);
      return imports[id];
    },
    fixtureModule,
    fixtureModule.exports,
  );
  return fixtureModule.exports;
}
const dates = load("../../src/shared/lib/calendar-range.ts");
const format = load("../../src/shared/lib/format.ts");
const { recommendationPresentation } = load(
  "../../src/modules/intelligence/recommendation-presentation.ts",
  { "@/shared/lib/format": format },
);

test("session requests use complete store-local days and preserve filters and ISO callers", async () => {
  const calls = [];
  const api = load("../../src/modules/pixel/pixel-journey.api.ts", {
    "@/shared/lib/store-api": {
      storeApi: async (...args) => {
        calls.push(args);
        return { items: [] };
      },
    },
    "@/shared/lib/calendar-range": dates,
  });
  await api.getPixelSessions("store", {
    from: "2026-10-24",
    to: "2026-10-24",
    timeZone: "Africa/Cairo",
    source: "TIKTOK",
    checkoutCompleted: false,
    page: 2,
    limit: 25,
  });
  const query = new URL(calls[0][1], "https://fixture.test").searchParams;
  assert.equal(query.get("from"), "2026-10-23T21:00:00.000Z");
  assert.equal(query.get("to"), "2026-10-24T20:59:59.999Z");
  assert.equal(query.get("source"), "TIKTOK");
  assert.equal(query.get("checkoutCompleted"), "false");
  assert.equal(query.get("page"), "2");
  await api.getPixelSessions("store", {
    from: "2026-10-24T07:00:00.000Z",
    to: "2026-10-24T12:00:00.000Z",
  });
  assert.equal(
    new URL(calls[1][1], "https://fixture.test").searchParams.get("from"),
    "2026-10-24T07:00:00.000Z",
  );
});
test("store calendar conversion respects 23-hour and 25-hour daylight-saving days", () => {
  const spring = dates.calendarRangeInstants(
    "2026-03-08",
    "2026-03-08",
    "America/New_York",
  );
  const autumn = dates.calendarRangeInstants(
    "2026-11-01",
    "2026-11-01",
    "America/New_York",
  );
  assert.equal(
    Date.parse(spring.to) - Date.parse(spring.from) + 1,
    23 * 3600000,
  );
  assert.equal(
    Date.parse(autumn.to) - Date.parse(autumn.from) + 1,
    25 * 3600000,
  );
});
test("stock recommendations name the item and show real quantities without internal codes", () => {
  const result = recommendationPresentation(
    {
      ruleId: "unified_inventory_paid_spend_conflict",
      category: "INVENTORY_SPEND_CONFLICT",
      entityType: "PRODUCT",
      entityName: "Everyday shirt",
      title: "Paid demand conflicts with inventory",
      summary: "Inventory is STOCKOUT_RISK",
      severity: "HIGH",
      evidence: {
        mappedPaidSpend: 120.5,
        inventory: { state: "STOCKOUT_RISK", available: 3, daysCover: 1.5 },
        campaignNames: ["Winter launch"],
      },
      suggestedAction: "Review remaining stock.",
    },
    "USD",
  );
  assert.equal(result.entityName, "Everyday shirt");
  assert.equal(result.status, "Running low");
  assert.equal(result.tone, "warning");
  assert.deepEqual(result.campaigns, ["Winter launch"]);
  assert.ok(
    result.facts.some((f) => f.label === "Units available" && f.value === "3"),
  );
  assert.ok(!JSON.stringify(result).includes("STOCKOUT_RISK"));
});
test("ad reasoning uses account currency and compares observed values without inventing missing metrics", () => {
  const result = recommendationPresentation(
    {
      ruleId: "unified_campaign_spend_up_efficiency_down",
      category: "PAID_MEDIA_EFFICIENCY",
      entityType: "CAMPAIGN",
      entityName: "Winter launch",
      title: "SPEND UP EFFICIENCY DOWN",
      severity: "HIGH",
      evidence: {
        currency: "EUR",
        current: { spend: 150, providerRoas: 2 },
        comparison: { spend: 100, providerRoas: 3 },
      },
    },
    "USD",
  );
  assert.equal(result.title, "Spending more for a lower return");
  assert.equal(result.facts[0].value, format.formatMoney(150, "EUR"));
  assert.equal(result.facts[0].previous, format.formatMoney(100, "EUR"));
  assert.equal(result.facts[1].value, "2.00×");
  const unavailable = recommendationPresentation(
    {
      ruleId: "unified_ad_cpc_deterioration",
      entityType: "AD",
      evidence: { current: { cpc: null, clicks: 0 } },
    },
    "USD",
  );
  assert.equal(unavailable.facts.length, 1);
  assert.equal(unavailable.facts[0].value, "0");
  assert.ok(!unavailable.entityName.includes("undefined"));
});
