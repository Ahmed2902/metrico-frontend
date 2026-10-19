import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { summarizeEventDelivery, eventActivity, deliveryCategories } from "../../src/modules/conversions/event-summary.ts";

const fact = (status, total, reasonCode = null, eventName = "PURCHASE") => ({ status, total, reasonCode, eventName });
test("delivery chart categories are disjoint and keep preview separate from acceptance", () => {
  const summary = summarizeEventDelivery([fact("DELIVERED", 5), fact("PENDING", 2), fact("PROCESSING", 1), fact("RETRY", 3), fact("SKIPPED", 4, "SHADOW_MODE"), fact("SKIPPED", 2, "ORDER_SOURCE_EXCLUDED"), fact("DEAD", 1)]);
  assert.deepEqual(summary, { received: 5, waiting: 6, preview: 4, unsent: 2, failed: 1, total: 18 });
  assert.equal(deliveryCategories.reduce((sum, c) => sum + summary[c.key], 0), summary.total);
  assert.equal(summarizeEventDelivery([]).total, 0);
});
test("purchase activity comes from Shopify rather than a browser purchase count", () => {
  const rows = eventActivity({ facts: [fact("DELIVERED", 1)], funnel: [{ eventName: "PURCHASE", collected: 999 }] }, 3);
  assert.deepEqual(rows.at(-1), { eventName: "PURCHASE", label: "Purchases", observed: 3, received: 1 });
});

function harness(file, exportName, options = {}) {
  const role = options.role ?? "OWNER";
  const states = [...(options.states ?? [])]; let cursor = 0;
  const calls = [], keys = [];
  const destination = { id: "dest-a", provider: "META", displayName: "Store pixel", status: "ACTIVE", configJson: { deliveryMode: "SHADOW", enhancedMatching: false } };
  const sessionStore = { id: "store-a", name: "Test store", myshopifyDomain: "test.myshopify.com", role, shopifyConnection: { status: "ACTIVE" }, metaConnection: { status: "ACTIVE" } };
  const named = Object.fromEntries(["MakeCapiWorkspace", "TrackingTestCard", "StorefrontTrackingCheck", "ConversionDeliveryPanel", "SignalQualityPanel", "IntegrationsScreen", "MetaIntegrationPanel", "TikTokIntegrationPanel", "ChannelSharingSetup", "StatePanel", "TrackingNavigation", "MerchantAction", "TrackingDisclosure", "PageHeader", "StatusBadge", "PixelIntegrationPanel"].map(name => [name, function Stub() {}]));
  const resources = {
    signals: options.signals,
    "delivery-health": { items: [] },
    billing: { accessActive: true, entitlements: { serverSideConversions: "ALL_CONFIGURED_PROVIDERS" } },
    "conversion-destinations": { items: options.destinations ?? [destination] },
    "conversion-setup": { automaticSetupAvailable: true, needsPermission: false, needsAdAccountSelection: false, options: [{ id: "option-a", name: "Store pixel", accountName: "Store ads" }] },
    "conversion-deliveries": { items: [] },
  };
  const jsx = (type, props) => ({ type, props });
  const common = { __esModule: true, default: () => null, ...named,
    useState: value => { const i = cursor++; if (!(i in states)) states[i] = typeof value === "function" ? value() : value; return [states[i], v => { states[i] = typeof v === "function" ? v(states[i]) : v; }]; },
    useEffect: () => {}, useRef: value => ({ current: value }), useMemo: compute => compute(),
    useSession: () => ({ store: sessionStore, reloadStores: async () => {} }),
    useRouter: () => ({ replace: () => {} }),
    useGoogleAdsChannelBlock: () => ({ checking: false }),
    launchFeatures: { tiktok: true, googleAds: false, reviewTesting: options.review ?? true },
    providerNames: { META: "Meta", TIKTOK: "TikTok", GOOGLE_ADS: "Google Ads" },
    summarizeEventDelivery, eventActivity, deliveryCategories,
    relativeTime: () => "Recently", trackingSetupKey: () => "test-setup",
    useStoreResource: () => ({ data: { connected: true, status: "ACTIVE", configured: true, adAccounts: [{ metaAccountId: "a", name: "Store ads" }], catalogs: [], connection: {} }, reload: async () => {} }),
    useShopifyResource: () => ({ data: null }),
    useApiResource: key => { keys.push(key); return { data: key ? resources[key.split(":")[0]] : null, loading: false, reload: async () => {} }; },
    storeApi: async (storeId, path, input) => { calls.push({ storeId, path, input }); },
    getBillingState: () => {},
    enableManagedConversionDestination: async (storeId, provider, optionId) => { calls.push({ storeId, provider, optionId }); return destination; },
    notFound: () => { throw new Error("NOT_FOUND"); },
  };
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText;
  const fixtureModule = { exports: {} };
  const require = id => id === "react/jsx-runtime" ? { jsx, jsxs: jsx } : id.endsWith(".css") ? { __esModule: true, default: {} } : common;
  new Function("require", "module", "exports", compiled)(require, fixtureModule, fixtureModule.exports);
  return { calls, keys, named, render: props => { cursor = 0; return fixtureModule.exports[exportName](props); } };
}
function nodes(node) { if (!node || typeof node !== "object") return []; return [node, ...Object.values(node).flatMap(nodes)]; }
function text(node) { if (typeof node === "string" || typeof node === "number") return String(node); if (!node || typeof node !== "object") return ""; return Object.values(node).map(text).join(" "); }
function button(view, label) { return nodes(view).find(n => n.type === "button" && text(n.props.children).includes(label)); }
const setup = "../../src/modules/conversions/ChannelSharingSetup.tsx";
test("preview requires ownership confirmation and activation remains scoped to the current store", async () => {
  const h = harness(setup, "ChannelSharingSetup");
  let view = h.render({ provider: "META" });
  assert.equal(button(view, "Enable live").props.disabled, true);
  await button(view, "Enable live").props.onClick(); assert.equal(h.calls.length, 0);
  nodes(view).find(n => n.type === "input" && n.props.type === "checkbox").props.onChange({ target: { checked: true } });
  view = h.render({ provider: "META" }); assert.equal(button(view, "Enable live").props.disabled, false);
  await button(view, "Enable live").props.onClick();
  assert.equal(h.calls[0].storeId, "store-a"); assert.equal(h.calls[0].path, "/conversion-delivery/destinations/dest-a/signals");
  assert.deepEqual(JSON.parse(h.calls[0].input.body), { enhancedMatching: false, funnelEvents: true, overlapPolicy: "STRIDE_EXCLUSIVE", deliveryMode: "LIVE" });
});
test("members do not request setup options or receive sharing controls", () => {
  const h = harness(setup, "ChannelSharingSetup", { role: "MEMBER" }); const view = h.render({ provider: "META" });
  assert.match(text(view), /owner or admin/); assert.equal(button(view, "Enable live"), undefined);
  assert.equal(h.keys.some(k => k?.startsWith("conversion-setup:")), false); assert.equal(h.calls.length, 0);
});
test("saving a discovered pixel leaves the new destination in preview without a LIVE request", async () => {
  const h = harness(setup, "ChannelSharingSetup", { destinations: [] });
  let view = h.render({ provider: "META" }); nodes(view).find(n => n.type === "select").props.onChange({ target: { value: "option-a" } });
  view = h.render({ provider: "META" }); await button(view, "Save pixel").props.onClick();
  assert.deepEqual(h.calls, [{ storeId: "store-a", provider: "META", optionId: "option-a" }]);
  assert.match(text(h.render({ provider: "META" })), /Preview is on/);
});
test("an unknown pixel choice cannot be submitted", async () => {
  const h = harness(setup, "ChannelSharingSetup", { destinations: [] });
  nodes(h.render({ provider: "META" })).find(n => n.type === "select").props.onChange({ target: { value: "unavailable-option" } });
  await button(h.render({ provider: "META" }), "Save pixel").props.onClick(); assert.equal(h.calls.length, 0);
});
test("connections no longer mount event diagnostics or testing", () => {
  const h = harness("../../src/modules/integrations/components/IntegrationsWorkspace.tsx", "IntegrationsWorkspace");
  const view = h.render({ oauthReturn: {} });
  assert.ok(nodes(view).some(n => n.type === h.named.IntegrationsScreen));
  for (const name of ["ConversionDeliveryPanel", "SignalQualityPanel", "TrackingTestCard"]) assert.equal(nodes(view).some(n => n.type === h.named[name]), false);
});
test("OAuth callbacks finish selecting the returned store before mounting connection controls", () => {
  const h = harness("../../src/modules/integrations/components/IntegrationsScreen.tsx", "IntegrationsScreen");
  const view = h.render({ oauthReturn: { meta: true, storeId: "returned-store" } });
  assert.match(text(view), /Finishing your connection/); assert.equal(nodes(view).some(n => n.type === h.named.MetaIntegrationPanel), false);
  assert.equal(h.keys.some(Boolean), false);
});
test("unsaved ad-account changes cannot expose pixel selection for the old saved account", () => {
  const assets = { businesses: [], catalogs: [], adAccounts: [{ id: "a", name: "Store ads" }, { id: "b", name: "Other ads" }] };
  const h = harness("../../src/modules/integrations/components/MetaIntegrationPanel.tsx", "MetaIntegrationPanel", { states: [assets, "", ["a"], [], null, null, null, true] });
  const props = {}; const before = h.render(props);
  assert.ok(nodes(before).some(n => n.type === h.named.ChannelSharingSetup));
  // The checkbox is a child component; invoke its supplied handler as the browser would.
  const row = nodes(before).find(n => n.props?.label === "Other ads"); row.props.onChange(true);
  const after = h.render(props); assert.equal(nodes(after).some(n => n.type === h.named.ChannelSharingSetup), false);
  assert.match(text(after), /After saving the ad account/);
});
test("Events activity cannot mount test controls or request setup options", () => {
  const h = harness("../../src/modules/conversions/ConversionDeliveryPanel.tsx", "ConversionDeliveryPanel");
  const view = h.render({ view: "activity" });
  assert.equal(nodes(view).some(n => n.type === h.named.TrackingTestCard), false);
  assert.equal(h.keys.some(k => k?.startsWith("conversion-setup:")), false);
  assert.match(text(view), /Recent event deliveries/);
});
test("Testing does not request live delivery history", () => {
  const h = harness("../../src/modules/conversions/ConversionDeliveryPanel.tsx", "ConversionDeliveryPanel");
  const view = h.render({ view: "testing" });
  assert.ok(nodes(view).some(n => n.type === h.named.TrackingTestCard));
  assert.equal(h.keys.some(k => k?.startsWith("conversion-deliveries:")), false);
  assert.equal(h.keys.some(k => k?.startsWith("conversion-setup:")), false);
});
test("legacy review controls reject members and the Make testing route stays available", () => {
  const h = harness("../../src/modules/conversions/ReviewTestingScreen.tsx", "ReviewTestingScreen", { role: "MEMBER" });
  const view = h.render(); assert.match(text(view), /owners and admins/);
  assert.equal(nodes(view).some(n => n.type === h.named.ConversionDeliveryPanel), false);
  const route = harness("../../src/app/app/testing/page.tsx", "default", { review: false });
  assert.throws(() => route.render(), /NOT_FOUND/);
  const makeRoute = harness("../../src/app/app/make-meta/testing/page.tsx", "default", { review: false });
  const makeView = makeRoute.render(); assert.equal(makeView.type, makeRoute.named.MakeCapiWorkspace); assert.equal(makeView.props.testing, true);
});

function eventStatusFixture(status, facts) {
  return { commercePurchases: 1, enhancedMatchingApproved: false, providers: [{
    provider: "META", connection: { status, permissionAvailable: true },
    destinations: [{ active: true, deliveryMode: "LIVE", funnelEvents: true }], facts, funnel: [],
  }] };
}
for (const status of ["DISCONNECTED", "UNINSTALLED", "REAUTH_REQUIRED"]) {
  test(`Events offers connection recovery for ${status}`, () => {
    const h = harness("../../src/modules/conversions/EventsScreen.tsx", "EventsScreen", {
      signals: eventStatusFixture(status, [fact("DELIVERED", 1)]),
    });
    const view = h.render();
    assert.match(text(view), /Event sharing needs your attention/);
    assert.ok(nodes(view).some(n => n.type === h.named.MerchantAction && /Restore your Meta connection/.test(n.props.title)));
    assert.doesNotMatch(text(view), /Events are reaching Meta/);
  });
}
for (const successful of [0, 1]) {
  test(`Events heading flags terminal failures with ${successful} successful deliveries`, () => {
    const h = harness("../../src/modules/conversions/EventsScreen.tsx", "EventsScreen", {
      signals: eventStatusFixture("ACTIVE", [fact("DEAD", 1), fact("DELIVERED", successful)]),
    });
    const view = h.render();
    assert.match(text(view), /Event sharing needs your attention/);
    assert.doesNotMatch(text(view), /Events are reaching Meta|Waiting for eligible customer activity/);
  });
}

