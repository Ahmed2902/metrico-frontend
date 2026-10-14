import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const base = { manualConfiguration: { urlParameters: "metrico_tiktok_creative_id=__CID__", smartPlusUrlParameters: "metrico_tiktok_ad_id=__ADID_V2__" }, coverage: { total: 1, exact: 0, partial: 0, missing: 1, truncated: false }, ads: [{ tiktokAdId: "44", automaticSupported: true, trackingStatus: "MISSING" }] };
function harness({ role = "OWNER", previewResult, auditData = base } = {}) {
  const source = readFileSync(new URL("../../src/modules/integrations/components/TikTokTrackingPanel.tsx", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const states = [false, null, null, null, false, false, false]; let position = 0;
  const calls = []; const jsx = (type, props) => ({ type, props });
  const common = { useState: initial => { const i = position++; if (!(i in states)) states[i] = initial; return [states[i], v => { states[i] = v; }]; }, useSession: () => ({ store: { id: "store-a", role } }), useApiResource: () => ({ data: auditData, reload: async () => {} }), errorMessage: e => e.message, StatePanel: () => {}, applyTikTokTracking: async (storeId, input) => { calls.push({ storeId, input }); return previewResult; } };
  const fixtureModule = { exports: {} }; const require = id => id === "react/jsx-runtime" ? { jsx, jsxs: jsx } : common;
  new Function("require", "module", "exports", compiled)(require, fixtureModule, fixtureModule.exports);
  return { calls, render: () => { position = 0; return fixtureModule.exports.TikTokTrackingPanel(); } };
}
function nodes(node) { if (!node || typeof node !== "object") return []; return [node, ...Object.values(node).flatMap(nodes)]; }
function text(node) { if (typeof node === "string") return node; if (!node || typeof node !== "object") return ""; return Object.values(node).map(text).join(" "); }
function button(node, label) { return nodes(node).find(n => n.type === "button" && n.props && text(n.props.children).includes(label)); }

test("TikTok manual setup renders and switches to Smart+ identifiers", () => {
  const h = harness(); const initial = h.render(); assert.match(text(initial), /metrico_tiktok_creative_id=__CID__/);
  nodes(initial).find(n => n.type === "select").props.onChange({ target: { value: "smart" } });
  assert.match(text(h.render()), /metrico_tiktok_ad_id=__ADID_V2__/);
});
test("members cannot render tracking mutation controls", () => { assert.equal(harness({ role: "MEMBER" }).render(), null); });
test("installation requires review and sends exactly the preview token and IDs", async () => {
  const h = harness({ previewResult: { previewToken: "signed-receipt", results: [{ tiktokAdId: "44", status: "PLANNED", currentUrls: ["https://shop.example"], nextUrls: ["https://shop.example?metrico_tiktok_ad_id=44"] }] } });
  await button(h.render(), "Preview").props.onClick();
  // Event handlers return void while the awaited API settles on the microtask queue.
  await Promise.resolve();
  let view = h.render(); assert.equal(button(view, "Install previewed").props.disabled, true);
  nodes(view).find(n => n.type === "input" && n.props && !n.props.disabled && !n.props.onChange.toString().includes("setSelectedIds")).props.onChange({ target: { checked: true } });
  view = h.render(); assert.equal(button(view, "Install previewed").props.disabled, false);
  button(view, "Install previewed").props.onClick(); await Promise.resolve();
  assert.deepEqual(h.calls[1], { storeId: "store-a", input: { adIds: ["44"], dryRun: false, previewToken: "signed-receipt" } });
});
test("failed preview cannot enable installation", async () => {
  const h = harness({ previewResult: { previewToken: null, results: [{ tiktokAdId: "44", status: "FAILED", message: "Permission missing" }] } });
  button(h.render(), "Preview").props.onClick(); await Promise.resolve(); await Promise.resolve();
  const view = h.render(); assert.equal(button(view, "Install previewed").props.disabled, true); assert.match(text(view), /could not be safely previewed/);
});


test("the 50-ad limit matches checked state and allows replacing an ad", () => {
  const ads = Array.from({ length: 51 }, (_, i) => ({ tiktokAdId: String(i + 1), name: `Ad ${i + 1}`, automaticSupported: true, trackingStatus: "MISSING" }));
  const h = harness({ auditData: { ...base, ads } });
  const boxes = node => nodes(node).filter(n => n.type === "input" && n.props);
  let view = h.render(); let inputs = boxes(view);
  assert.equal(inputs.filter(n => n.props.checked).length, 50);
  assert.equal(inputs[50].props.checked, false); assert.equal(inputs[50].props.disabled, true);
  inputs[0].props.onChange({ target: { checked: false } });
  view = h.render(); inputs = boxes(view); assert.equal(inputs[50].props.disabled, false);
  inputs[50].props.onChange({ target: { checked: true } });
  view = h.render(); inputs = boxes(view); assert.equal(inputs.filter(n => n.props.checked).length, 50); assert.equal(inputs[0].props.checked, false); assert.equal(inputs[50].props.checked, true);
});
