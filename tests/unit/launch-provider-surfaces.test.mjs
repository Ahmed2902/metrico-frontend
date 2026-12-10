import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { isLaunchProviderVisible } from "../../src/modules/analytics/launch-advertising-policy.ts";

function renderSurface(file, exportName, googleAds) {
  let googleCalls = 0;
  const requests = [];
  const flags = { googleAds, tiktok: true };
  const jsx = (type, props) => ({ type, props });
  const noop = () => {};
  const resource = () => ({
    data: null,
    loading: false,
    error: null,
    reload: noop,
  });
  const common = {
    __esModule: true,
    default: noop,
    openShopifyPlan: noop,
    useCanViewMoney: () => true,
    PageHeader: noop,
    SourceBadge: noop,
    StatePanel: noop,
    StatusBadge: noop,
    getBillingPortal: noop,
    getBillingState: async () => ({}),
    useSession: () => ({
      user: { name: "Owner" },
      store: {
        id: "store",
        name: "Store",
        role: "OWNER",
        shopifyConnection: { status: "ACTIVE" },
      },
    }),
    useStoreResource: resource,
    useShopifyResource: resource,
    errorMessage: String,
    formatNumber: (value) => String(value ?? 0),
    relativeTime: () => "Recently",
    formatMoney: String,
    useWorkspaceTheme: () => ({
      theme: "light",
      preference: "light",
      setTheme: noop,
    }),
    useState: (initial) => [
      typeof initial === "function" ? initial() : initial,
      noop,
    ],
    launchFeatures: flags,
    activeAdChannels: flags,
    isLaunchProviderVisible,
    getGoogleAdsStatus: async () => {
      googleCalls += 1;
      return {};
    },
    useApiResource: (key, loader) => {
      requests.push(key);
      if (key) void loader({ fresh: false });
      return {
        ...resource(),
        reload: () => (key ? loader({ fresh: true }) : Promise.resolve()),
      };
    },
  };
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const fixtureModule = { exports: {} };
  const require = (id) =>
    id === "react/jsx-runtime" ? { jsx, jsxs: jsx } : common;
  new Function("require", "module", "exports", compiled)(
    require,
    fixtureModule,
    fixtureModule.exports,
  );
  const tree = fixtureModule.exports[exportName]();
  return {
    tree,
    requests,
    get googleCalls() {
      return googleCalls;
    },
  };
}

function text(value) {
  if (typeof value === "string") return value;
  if (!value || typeof value !== "object") return "";
  return Object.values(value).map(text).join(" ");
}

function findRefresh(value) {
  if (!value || typeof value !== "object") return null;
  if (
    value.type === "button" &&
    text(value.props?.children) === "Refresh activity"
  )
    return value;
  for (const child of Object.values(value)) {
    const found = findRefresh(child);
    if (found) return found;
  }
  return null;
}

for (const [file, name] of [
  [
    "../../src/modules/settings/components/SettingsScreen.tsx",
    "SettingsScreen",
  ],
  [
    "../../src/modules/activity/components/ActivityScreen.tsx",
    "ActivityScreen",
  ],
]) {
  test(`${name} hides Google UI and makes no Google status request when withheld`, () => {
    const surface = renderSurface(file, name, false);
    assert.doesNotMatch(text(surface.tree), /\bGoogle\b/);
    assert.equal(surface.googleCalls, 0);
    assert.ok(surface.requests.every((key) => !key?.includes("google-ads")));
    const refresh = findRefresh(surface.tree);
    if (refresh) refresh.props.onClick();
    assert.equal(surface.googleCalls, 0);
  });
  test(`${name} keeps provider operations scoped to their owning screen when enabled`, () => {
    const surface = renderSurface(file, name, true);
    if (name === "SettingsScreen") {
      assert.equal(surface.googleCalls, 0);
      assert.doesNotMatch(text(surface.tree), /\bGoogle\b/);
      return;
    }
    assert.match(text(surface.tree), /Google/);
    assert.equal(surface.googleCalls, 1);
    assert.ok(surface.requests.some((key) => key?.includes("google-ads")));
    const refresh = findRefresh(surface.tree);
    if (refresh) {
      refresh.props.onClick();
      assert.equal(surface.googleCalls, 2);
    }
  });
}
