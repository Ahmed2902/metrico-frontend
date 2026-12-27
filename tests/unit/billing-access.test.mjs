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
  '@/shared/hooks/useApiResource': { useApiResource: () => ({ data: { accessActive: true, effectivePlan: plan, entitlements: { productAds: plan === 'PRO', crossChannelIntelligence: plan === 'PRO', readOnlyMcp: true } }, loading, error, reload() {} }) },
  '@/shared/components/ui/StatePanel': { StatePanel: ({ title, description, action }) => React.createElement('section', {}, title, description, action) },
});
function render() {
  return renderToStaticMarkup(React.createElement(billing.BillingAccessProvider, {}, React.createElement(billing.PlanRouteGate, {}, React.createElement('p', {}, 'Protected report'))));
}
test('Essentials opens campaign-level ads and AI; only Product × Ads, mappings and cross-channel pages need Pro', () => {
  plan = 'ESSENTIALS';
  for (path of ['/app/mappings', '/app/product-ads', '/app/intelligence/advertising']) {
    const html = render(); assert.ok(!html.includes('Protected report'), path); assert.ok(html.includes('included in Pro'), path);
  }
  for (path of ['/app/ads', '/app/ads/campaigns', '/app/ads/ads', '/app/developer/mcp', '/app/overview', '/app/products', '/app/inventory', '/app/integrations', '/app/testing']) assert.ok(render().includes('Protected report'), path);
});
test('Pro opens every route; billing failures cannot use stale Pro access', () => {
  plan = 'PRO';
  for (path of ['/app/ads/campaigns', '/app/mappings', '/app/intelligence/advertising', '/app/developer/mcp']) assert.ok(render().includes('Protected report'), path);
  path = '/app/mappings';
  error = 'Verification unavailable'; assert.ok(!render().includes('Protected report')); error = null;
  loading = true; assert.ok(!render().includes('Protected report')); loading = false;
});
test('the plan copy is the same on every surface and has no prices or channel limits in it', () => {
  const { PLAN_FEATURES } = load('src/modules/billing/plan-content.ts');
  assert.ok(PLAN_FEATURES.ESSENTIALS.some(s => /Ad spend, ROAS and decisions for every connected channel/.test(s)));
  assert.ok(PLAN_FEATURES.ESSENTIALS.some(s => /Read-only AI assistant/.test(s)));
  assert.ok(PLAN_FEATURES.PRO.some(s => /Ad-level reads/.test(s)));
  assert.ok(PLAN_FEATURES.PRO.some(s => /Cross-channel/.test(s)));
  assert.ok(!JSON.stringify(PLAN_FEATURES).match(/\$\d|choose which|one ad channel|1 ad channel/i));
});

test('no plan asks the merchant to choose which ad channel stays active', () => {
  const { PLAN_FEATURES } = load('src/modules/billing/plan-content.ts');
  const { SettingsScreen } = load('src/modules/settings/components/SettingsScreen.tsx', {
    '@/modules/billing/billing.api': {},
    '@/modules/shopify/shopify-app': {},
    '@/modules/session/SessionProvider': { useSession: () => ({ user: {}, store: { id: 'store', name: 'Test', role: 'OWNER', tiktokConnection: { status: 'ACTIVE' } } }) },
    '@/modules/shell/workspace-theme': { useWorkspaceTheme: () => ({ preference: 'light', setTheme() {} }) },
    '@/shared/hooks/useApiResource': { useApiResource: () => ({ data: { status: 'ACTIVE', accessActive: true, effectivePlan: 'ESSENTIALS', essentialsAdProvider: null, trial: { active: false }, plans: [{ code: 'ESSENTIALS', name: 'Essentials', monthlyUsd: 34.99 }, { code: 'PRO', name: 'Pro', monthlyUsd: 49.99 }] }, loading: false, error: null, reload() {} }) },
    '@/shared/components/merchant/Workspace': Object.fromEntries(['WorkspacePage', 'ReportPanel', 'ReportGrid'].map(key => [key, ({ children, title }) => React.createElement('section', {}, title, children)])),
    '@/shared/components/ui/StatusBadge': { StatusBadge: () => null },
    '@/shared/components/ui/StatePanel': { StatePanel: () => null },
    '@/shared/components/MoneyGate': { useCanViewMoney: () => true },
    '@/shared/lib/format': { formatDateTime: String, formatMoney: (n) => `$${n}` },
    '@/modules/billing/plan-content': { PLAN_FEATURES },
    './DemoDataCard': { DemoDataCard: () => null }, './NotificationsCard': { NotificationsCard: () => null },  './ReportEmailsCard': { ReportEmailsCard: () => null },
  });
  const html = renderToStaticMarkup(React.createElement(SettingsScreen));
  assert.ok(!html.includes('Use TikTok for Purchase tracking'));
  assert.ok(!html.includes('Campaign analytics remain a Pro feature'));
  assert.ok(html.includes('$34.99') && html.includes('$49.99'));
});

test('a role that cannot see money gets no prices on the plan list', () => {
  const { PLAN_FEATURES } = load('src/modules/billing/plan-content.ts');
  const { SettingsScreen } = load('src/modules/settings/components/SettingsScreen.tsx', {
    '@/modules/billing/billing.api': {}, '@/modules/shopify/shopify-app': {},
    '@/modules/session/SessionProvider': { useSession: () => ({ user: {}, store: { id: 'store', name: 'Test', role: 'VIEWER' } }) },
    '@/modules/shell/workspace-theme': { useWorkspaceTheme: () => ({ preference: 'light', setTheme() {} }) },
    '@/shared/hooks/useApiResource': { useApiResource: () => ({ data: { status: 'ACTIVE', accessActive: true, effectivePlan: 'ESSENTIALS', trial: { active: false }, plans: [{ code: 'ESSENTIALS', name: 'Essentials', monthlyUsd: 34.99 }, { code: 'PRO', name: 'Pro', monthlyUsd: 49.99 }] }, loading: false, error: null, reload() {} }) },
    '@/shared/components/merchant/Workspace': Object.fromEntries(['WorkspacePage', 'ReportPanel', 'ReportGrid'].map(key => [key, ({ children, title }) => React.createElement('section', {}, title, children)])),
    '@/shared/components/ui/StatusBadge': { StatusBadge: () => null }, '@/shared/components/ui/StatePanel': { StatePanel: () => null },
    '@/shared/components/MoneyGate': { useCanViewMoney: () => false },
    '@/shared/lib/format': { formatDateTime: String, formatMoney: (n) => `$${n}` },
    '@/modules/billing/plan-content': { PLAN_FEATURES }, './DemoDataCard': { DemoDataCard: () => null }, './NotificationsCard': { NotificationsCard: () => null },  './ReportEmailsCard': { ReportEmailsCard: () => null }, './NotificationsCard': { NotificationsCard: () => null },
  });
  const html = renderToStaticMarkup(React.createElement(SettingsScreen));
  assert.ok(!html.includes('34.99') && !html.includes('49.99'));
  assert.ok(html.includes('Not available for your role'));
});

test('failed verification offers billing recovery without opening cached Pro routes', () => {
  plan = 'PRO';
  path = '/app/mappings';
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

test('the Billing tab: price from the plans the server sent, status in words, and what Pro adds', () => {
  const m = load('src/modules/billing/billing-tab.model.ts', {});
  const plans = [{ code: 'ESSENTIALS', name: 'Essentials', monthlyUsd: 34.99, recommendationLimit: 10, productAds: false, crossChannelIntelligence: false }, { code: 'PRO', name: 'Pro', monthlyUsd: 49.99, recommendationLimit: 50, productAds: true, crossChannelIntelligence: true }];
  assert.deepEqual(m.currentPlan({ effectivePlan: 'ESSENTIALS', plans }), { code: 'ESSENTIALS', name: 'Essentials', price: '$34.99 USD every 30 days' });
  assert.equal(m.currentPlan({ effectivePlan: 'PRO', plans: [] }).price, null);
  assert.equal(m.currentPlan({ effectivePlan: 'PRO', plans: [] }).name, 'Pro');
  const base = { status: 'ACTIVE', accessActive: true, trial: { active: false, endsAt: '2026-12-20T00:00:00.000Z' }, currentPeriodEndsAt: '2026-12-30T00:00:00.000Z', cancelAtEndOfCycle: false };
  assert.equal(m.statusLine(base).text, 'Current period ends Dec 30, 2026.');
  assert.equal(m.statusLine({ ...base, trial: { active: true, endsAt: '2026-12-20T00:00:00.000Z' } }).label, 'Trial');
  assert.match(m.statusLine({ ...base, cancelAtEndOfCycle: true }).text, /ends Dec 30, 2026/);
  assert.equal(m.statusLine({ ...base, status: 'PAST_DUE' }).tone, 'warning');
  assert.equal(m.statusLine({ ...base, accessActive: false, status: 'EXPIRED' }).label, 'Expired');
  const ent = { productAds: false, crossChannelIntelligence: false, recommendationLimit: 10 };
  assert.equal(m.whatProAdds({ effectivePlan: 'ESSENTIALS', plans, entitlements: ent }).length, 3);
  assert.deepEqual(m.whatProAdds({ effectivePlan: 'PRO', plans, entitlements: { productAds: true, crossChannelIntelligence: true, recommendationLimit: 50 } }), []);
  assert.deepEqual(m.whatProAdds({ effectivePlan: 'ESSENTIALS', plans: [plans[0]], entitlements: ent }), []);
});

test('the workspace billing notice: quiet when all is well, loud when access is lost, and a trial is mentioned only in its last 3 days', () => {
  const m = load('src/modules/billing/billing-tab.model.ts', {});
  const NOW = Date.parse('2026-12-10T12:00:00Z');
  const day = (n) => new Date(NOW + n * 86_400_000).toISOString();
  const base = { status: 'ACTIVE', accessActive: true, trial: { active: false, endsAt: day(-30) }, currentPeriodEndsAt: day(10), cancelAtEndOfCycle: false };
  assert.equal(m.billingNotice(base, NOW), null);
  assert.equal(m.billingNotice({ ...base, trial: { active: true, endsAt: day(10) } }, NOW), null);
  assert.equal(m.billingNotice({ ...base, trial: { active: true, endsAt: day(2) } }, NOW).tone, 'info');
  assert.equal(m.billingNotice({ ...base, trial: { active: true, endsAt: 'not a date' } }, NOW), null);
  const due = m.billingNotice({ ...base, status: 'PAST_DUE' }, NOW);
  assert.equal(due.tone, 'warning');
  assert.match(due.text, /could not collect/);
  const ending = m.billingNotice({ ...base, cancelAtEndOfCycle: true }, NOW);
  assert.equal(ending.label, 'Ending');
  const lost = m.billingNotice({ ...base, accessActive: false, status: 'CANCELED' }, NOW);
  assert.equal(lost.tone, 'danger');
  assert.match(lost.text, /not active/);
  assert.equal(m.billingNotice({ ...base, accessActive: false, status: 'EXPIRED' }, NOW).label, 'Expired');
});
