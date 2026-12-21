import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const mm = { exports: {} };
new Function("module", "exports", ts.transpileModule(readFileSync("src/modules/home/verdicts.model.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mm, mm.exports);
const { readVerdicts } = mm.exports;

// The exact shape the backend sends (GET /advisor/verdicts), including the tool's old parts which must never throw.
test("reads the backend's flat items", () => {
  const out = readVerdicts({ scope: "campaigns", days: 30, targets: null, items: [{ provider: "META", name: "Spring", verdict: "SCALE", rule: "r", numbers: { spend: 1 } }], products: [], unavailableReason: null, note: "n" });
  assert.equal(out.items.length, 1);
  assert.equal(out.unavailableReason, null);
});
test("keeps the server's reason when nothing could be read", () => {
  assert.equal(readVerdicts({ items: [], unavailableReason: "Ad data is not available yet" }).unavailableReason, "Ad data is not available yet");
});
test("never throws on a missing, null or old-shaped answer", () => {
  for (const raw of [undefined, null, {}, { items: null }, { products: null, campaigns: { available: true, data: [] } }, "x", 3]) assert.deepEqual(readVerdicts(raw).items, []);
});
