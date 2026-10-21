import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  compactEvidenceGuidance,
  evidenceGuidance,
  summarizeMarketingEvidence,
} from "../../src/modules/analytics/evidence-guidance.ts";

const missing = (status, accountId) => ({
  code: "MISSING_PAID_MEDIA_EVIDENCE",
  surface: "PAID_MEDIA",
  status,
  provider: "META",
  accountId,
  message: "current-period advertising evidence is unavailable for the selected account; missing is not treated as zero.",
});

test("read-only advertising gaps are explained without inventing spend", () => {
  const result = evidenceGuidance(missing("BLOCKED", "act_one"));
  assert.match(result.title, /Current-period/);
  assert.match(result.explanation, /cannot assume spend was zero/i);
});

test("period reach warning explains distinct people, not failed sync", () => {
  const result = evidenceGuidance({
    code: "UNAVAILABLE_REACH",
    surface: "PAID_MEDIA",
    status: "WARNING",
    message: "Reach unavailable",
  });
  assert.match(result.explanation, /people more than once/i);
});

test("multiple accounts with equivalent gaps are grouped without losing raw count", () => {
  const findings = [missing("BLOCKED", "act_one"), missing("BLOCKED", "act_two"), missing("WARNING", "act_three")];
  const groups = compactEvidenceGuidance(findings);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].count, 2);
  assert.equal(groups[1].count, 1);
});

test("summary separates missing reports, different currencies, and unique reach", () => {
  const evidence = [
    missing("BLOCKED", "act_one"),
    { code: "CURRENCY_MISMATCH", surface: "BLENDED_ECONOMICS", status: "WARNING", message: "Different currencies" },
    { code: "UNAVAILABLE_REACH", surface: "PAID_MEDIA", status: "WARNING", message: "Unique reach" },
  ];
  const result = summarizeMarketingEvidence(evidence);
  assert.equal(result.length, 3);
  assert.ok(result.some((reason) => reason.includes("Shopify revenue")));
  assert.ok(result.some((reason) => reason.includes("Unique reach")));
});
