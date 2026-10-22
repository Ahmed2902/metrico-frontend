import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

function harness(role = "OWNER", mode = "SHADOW", { alerts = [], deliveryError = null } = {}) {
  const source = readFileSync(new URL("../../src/modules/conversions/SignalQualityPanel.tsx", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const calls = []; const resourceKeys = []; const states = []; let position = 0;
  const destination = { id: "destination-a", active: true, enhancedMatching: false, funnelEvents: true, deliveryMode: mode };
  const health = { commercePurchases: 1, enhancedMatchingApproved: false, providers: [{ provider: "TIKTOK", destinations: [destination], facts: [] }] };
  const jsx = (type, props) => ({ type, props });
  const common = {
    launchFeatures: { googleAds: false }, providerNames: { META: "Meta", TIKTOK: "TikTok" },
    useState: initial => { const i = position++; if (!(i in states)) states[i] = initial; return [states[i], v => { states[i] = v; }]; },
    useSession: () => ({ store: { id: "store-a", role } }), getBillingState: () => {},
    useApiResource: key => { resourceKeys.push(key); return { error: key?.startsWith("delivery-health:") ? deliveryError : null, data: key?.startsWith("billing:") ? { accessActive: true } : key?.startsWith("signals:") ? health : key?.startsWith("delivery-health:") ? { items: [{ provider: "TIKTOK", eligible: 10, acknowledged: 4, shadow: 6, pending: 0, retrying: 0, terminal: 0, alerts }] } : undefined, reload: async () => {} }; },
    storeApi: async (storeId, path, input) => { calls.push({ storeId, path, input }); }, StatePanel: () => {}, StatusBadge: () => {},
  };
  const fixtureModule = { exports: {} }; const require = id => id === "react/jsx-runtime" ? { jsx, jsxs: jsx } : id.endsWith('.css') ? { default: {} } : common;
  new Function("require", "module", "exports", compiled)(require, fixtureModule, fixtureModule.exports);
  return { calls, resourceKeys, render: () => { position = 0; return fixtureModule.exports.SignalQualityPanel(); } };
}
function nodes(node) { if (!node || typeof node !== "object") return []; return [node, ...Object.values(node).flatMap(nodes)]; }
function text(node) { if (typeof node === "string" || typeof node === "number") return String(node); if (!node || typeof node !== "object") return ""; return Object.values(node).map(text).join(" "); }
test("preview is explicitly unsent and COD policy is visible", () => {
  const view = harness().render(); assert.match(text(view), /Preview only/); assert.match(text(view), /preview events were not sent/); assert.match(text(view), /cash on delivery/);
});
test("owners can activate live delivery using the scoped signals endpoint", async () => {
  const h = harness(); const select = nodes(h.render()).find(n => n.type === "select" && n.props.value === "SHADOW");
  select.props.onChange({ target: { value: "LIVE" } }); await new Promise(setImmediate);
  assert.equal(h.calls.length, 1); assert.equal(h.calls[0].storeId, "store-a");
  assert.equal(h.calls[0].path, "/conversion-delivery/destinations/destination-a/signals");
  assert.deepEqual(JSON.parse(h.calls[0].input.body), { enhancedMatching: false, funnelEvents: true, deliveryMode: "LIVE" });
});
test("members see mode but cannot change it or request operational admin data", () => {
  const h = harness("MEMBER", "PAUSED"); const view = h.render();
  assert.match(text(view), /Paused/); assert.equal(nodes(view).filter(n => n.type === "select").length, 0);
  assert.equal(h.resourceKeys.some(k => k?.startsWith("delivery-health:")), false);
});

test("operational alerts cannot appear alongside a green sharing badge", () => {
  const h = harness("OWNER", "LIVE", { alerts: ["DELIVERY_QUEUE_STALE"] });
  const view = h.render(); const badges = nodes(view).filter(n => n.props?.status);
  assert.ok(badges.some(n => n.props.status === "Needs attention" && n.props.tone === "warn"));
  assert.equal(badges.some(n => n.props.status === "Sharing active"), false);
});
test("delivery-health errors remain visible and can be retried", () => {
  const view = harness("OWNER", "LIVE", { deliveryError: "Connection timed out" }).render();
  assert.match(text(view), /Delivery monitoring is unavailable/);
  const retry = nodes(view).find(n => n.type === "button" && text(n.props.children) === "Retry delivery check");
  assert.ok(retry); retry.props.onClick();
  assert.ok(nodes(view).some(n => n.props?.status === "Delivery check unavailable"));
});
