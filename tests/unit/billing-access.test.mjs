import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';
const require = createRequire(import.meta.url);
let path = '/app/ads/campaigns';
let plan = 'ESSENTIALS';
let error = null;
let loading = false;
function load(pathname, mocks = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(pathname, 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => id in mocks ? mocks[id] : require(id), m, m.exports);
  return m.exports;
}
const billing = load('src/modules/billing/BillingAccess.tsx', {
  'next/navigation': { usePathname: () => path },
  'next/link': { __esModule: true, default: ({ children, ...props }) => React.createElement('a', props, children) },
  './billing.api': { getBillingState() {} },
  '@/modules/session/SessionProvider': { useSession: () => ({ store: { id: 'store' } }) },
  '@/shared/hooks/useApiResource': { useApiResource: () => ({ data: { accessActive: true, effectivePlan: plan, entitlements: { productAds: plan === 'PRO', readOnlyMcp: plan === 'PRO' } }, loading, error, reload() {} }) },
  '@/shared/components/ui/StatePanel': { StatePanel: ({ title, description, action }) => React.createElement('section', {}, title, description, action) },
});
function render() {
  return renderToStaticMarkup(React.createElement(billing.BillingAccessProvider, {}, React.createElement(billing.PlanRouteGate, {}, React.createElement('p', {}, 'Protected report'))));
}
test('Essentials direct links require Pro while commerce and TikTok setup remain accessible', () => {
  plan = 'ESSENTIALS';
  for (path of ['/app/ads/campaigns', '/app/ads/ads', '/app/mappings', '/app/developer/mcp']) {
    const html = render(); assert.ok(!html.includes('Protected report')); assert.ok(html.includes('included in Pro'));
  }
  for (path of ['/app/overview', '/app/products', '/app/inventory', '/app/integrations', '/app/testing']) assert.ok(render().includes('Protected report'));
});
test('Pro opens campaign and AI routes; billing failures cannot use stale Pro access', () => {
  plan = 'PRO'; path = '/app/ads/campaigns'; assert.ok(render().includes('Protected report'));
  path = '/app/developer/mcp'; assert.ok(render().includes('Protected report'));
  error = 'Verification unavailable'; assert.ok(!render().includes('Protected report')); error = null;
  loading = true; assert.ok(!render().includes('Protected report')); loading = false;
});
test('every plan surface shares the same TikTok-only feature copy', () => {
  const { PLAN_FEATURES } = load('src/modules/billing/plan-content.ts');
  assert.ok(PLAN_FEATURES.ESSENTIALS.includes('TikTok Purchase tracking'));
  assert.ok(!PLAN_FEATURES.ESSENTIALS.some(s => /campaign|ROAS|AI assistant/.test(s)));
  assert.ok(PLAN_FEATURES.PRO.some(s => /campaign/.test(s)));
  assert.ok(!JSON.stringify(PLAN_FEATURES).match(/Meta|Google|all supported ad channels/i));
});

test('Essentials can select TikTok tracking after downgrading from a store with an older channel selection', () => {
  const { PLAN_FEATURES } = load('src/modules/billing/plan-content.ts');
  const { SettingsScreen } = load('src/modules/settings/components/SettingsScreen.tsx', {
    '@/modules/billing/billing.api': {},
    '@/modules/shopify/shopify-app': {},
    '@/modules/session/SessionProvider': { useSession: () => ({ user: {}, store: { id: 'store', name: 'Test', role: 'OWNER', tiktokConnection: { status: 'ACTIVE' } } }) },
    '@/modules/shell/workspace-theme': { useWorkspaceTheme: () => ({ preference: 'light', setTheme() {} }) },
    '@/shared/hooks/useApiResource': { useApiResource: () => ({ data: { status: 'ACTIVE', accessActive: true, effectivePlan: 'ESSENTIALS', essentialsAdProvider: 'META', trial: { active: false }, plans: [{ code: 'ESSENTIALS', name: 'Essentials', monthlyUsd: 49.99 }, { code: 'PRO', name: 'Pro', monthlyUsd: 84.99 }] }, loading: false, error: null, reload() {} }) },
    '@/shared/components/merchant/Workspace': Object.fromEntries(['WorkspacePage', 'ReportPanel', 'ReportGrid'].map(key => [key, ({ children, title }) => React.createElement('section', {}, title, children)])),
    '@/shared/components/ui/StatusBadge': { StatusBadge: () => null },
    '@/shared/components/ui/StatePanel': { StatePanel: () => null },
    '@/shared/lib/format': { formatDateTime: String, formatMoney: String },
    '@/modules/billing/plan-content': { PLAN_FEATURES },
    './DemoDataCard': { DemoDataCard: () => null },
  });
  const html = renderToStaticMarkup(React.createElement(SettingsScreen));
  assert.ok(html.includes('Use TikTok for Purchase tracking'));
  assert.ok(html.includes('Campaign analytics remain a Pro feature'));
  assert.ok(!html.includes('1 ad channel'));
  assert.ok(!html.includes('All supported ad channels'));
});

test('failed verification offers billing recovery without opening cached Pro routes', () => {
  plan = 'PRO';
  path = '/app/ads/campaigns';
  error = 'Shopify plan verification unavailable';
  const html = render();
  assert.ok(!html.includes('Protected report'));
  assert.ok(html.includes('Plan access could not be checked.'));
  assert.ok(html.includes('Review billing options'));
  assert.ok(html.includes('href="/app/billing"'));
  error = null;
});

test('feature gate fails closed on a failed refresh even when cached Pro entitlement exists', () => {
  const featureGate = load('src/modules/billing/components/BillingFeatureGate.tsx', {
    '@/shared/config/pricing': { STRIDE_PRICING: { essentials: '$49.99', pro: '$84.99' } },
    'next/link': { __esModule: true, default: ({ children, ...props }) => React.createElement('a', props, children) },
    '@/modules/billing/billing.api': {},
    '@/modules/session/SessionProvider': { useSession: () => ({ store: { id: 'store' } }) },
    '@/shared/components/ui/StatePanel': { StatePanel: ({ title, description, action }) => React.createElement('section', {}, title, description, action) },
    '@/shared/hooks/useApiResource': { useApiResource: () => ({
      data: { accessActive: true, entitlements: { visitorJourneys: true, advancedAttribution: true } },
      loading: false, error: 'Shopify billing verification failed', reload() {},
    }) },
  });
  const html = renderToStaticMarkup(React.createElement(featureGate.BillingFeatureGate, {
    feature: 'VISITOR_JOURNEYS',
  }, React.createElement('p', {}, 'Protected feature')));
  assert.ok(!html.includes('Protected feature'));
  assert.ok(html.includes('Metrico could not verify plan access.'));
  assert.ok(html.includes('Review billing options'));
  assert.ok(html.includes('href="/app/billing"'));
});
