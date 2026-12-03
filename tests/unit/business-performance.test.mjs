import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const require = createRequire(import.meta.url);
function load(pathname, mocks = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(pathname, 'utf8'), { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => (id in mocks ? mocks[id] : require(id)), m, m.exports);
  return m.exports;
}

const model = load('src/modules/business-performance/business-performance.model.ts', { './business-performance.api': {} });
const money = (n) => `$${n}`;

const base = () => ({
  contractVersion: 1,
  range: { from: '2026-11-01', to: '2026-11-30', timezone: 'Africa/Cairo' },
  currency: 'USD',
  orders: { total: 3, demandEligible: 2, demandUnknown: 0, excludedTest: 0, otherCurrency: 0 },
  revenue: { byState: { ASSUMED: { orders: 2, amount: 150, unknownAmountOrders: 0 } }, expected: { amount: 150, unknownAmountOrders: 0 } },
  series: { event: [], cohort: [{ date: '2026-11-02', byState: { ASSUMED: { orders: 2, amount: 150, unknownAmountOrders: 0 } }, expectedAmount: 150, expectedUnknownAmountOrders: 0 }] },
});

test('a state whose amounts are all missing reads Unknown, not zero', () => {
  const reading = model.readMoney({ orders: 2, amount: 0, unknownAmountOrders: 2 }, money);
  assert.equal(reading.text, 'Unknown');
  assert.equal(reading.known, false);
  assert.equal(model.readMoney(undefined, money).text, 'No orders');
});

test('partly missing amounts keep the known total and report the unknown count', () => {
  const reading = model.readMoney({ orders: 3, amount: 100, unknownAmountOrders: 1 }, money);
  assert.equal(reading.text, '$100');
  assert.equal(reading.unknownOrders, 1);
  assert.match(model.unknownCaveat(1), /1 order has no amount/);
  assert.equal(model.unknownCaveat(0), null);
});

test('expected revenue of 0 with unknown-amount orders is Unknown', () => {
  assert.equal(model.readExpected({ amount: 0, unknownAmountOrders: 2 }, money).text, 'Unknown');
  assert.equal(model.readExpected({ amount: 0, unknownAmountOrders: 0 }, money).text, '$0');
});

test('only states that occurred are listed', () => {
  const rows = model.stateRows(base(), money);
  assert.deepEqual(rows.map((r) => r.state), ['ASSUMED']);
});

test('data quality notes cover other currency, unknown demand, test orders and assumed basis', () => {
  const data = base();
  data.orders = { ...data.orders, otherCurrency: 2, demandUnknown: 1, excludedTest: 1 };
  const ids = model.dataQualityNotes(data).map((n) => n.id);
  assert.deepEqual(ids, ['other-currency', 'demand-unknown', 'test-orders', 'assumed-basis']);
});

test('trend points are sorted by date and exclude excluded/unknown orders from the order count', () => {
  const points = model.trendPoints([
    { date: '2026-11-03', byState: { ASSUMED: { orders: 1, amount: 10, unknownAmountOrders: 0 }, EXCLUDED: { orders: 5, amount: 0, unknownAmountOrders: 0 } }, expectedAmount: 10, expectedUnknownAmountOrders: 0 },
    { date: '2026-11-01', byState: {}, expectedAmount: 0, expectedUnknownAmountOrders: 0 },
  ]);
  assert.deepEqual(points.map((p) => p.date), ['2026-11-01', '2026-11-03']);
  assert.equal(points[1].orders, 1);
});

test('formatBytes uses 1024-based units', () => {
  assert.equal(model.formatBytes(512), '512 B');
  assert.equal(model.formatBytes(1024 * 1024), '1.0 MB');
  assert.equal(model.formatBytes(-1), 'Unknown');
});

const health = (over = {}) => ({
  day: '2026-12-03',
  integrations: [{ provider: 'SHOPIFY', connectionStatus: 'ACTIVE', freshness: 'STALE', lastSuccessAt: null, suppressRecommendations: true, bytesToday: 2048, alerts: ['STALE', 'BUDGET_PAUSED'] }],
  supabase: { status: 'UNKNOWN', databaseBytes: null, storageBytes: null, egressBytes: null, reason: 'NO_OFFICIAL_TELEMETRY' },
  alertCount: 2,
  ...over,
});

test('sync summary and Supabase line never turn Unknown into zero', () => {
  assert.equal(model.syncSummary(health()).tone, 'warn');
  assert.equal(model.syncSummary(health({ alertCount: 0 })).tone, 'good');
  assert.equal(model.syncSummary(health({ integrations: [] })).headline, 'No integrations are connected yet.');
  assert.match(model.supabaseLine(health()), /^Unknown/);
});

const { SyncHealthView } = load('src/modules/business-performance/components/SyncHealthPanel.tsx', {
  '@/modules/session/SessionProvider': { useSession: () => ({}) },
  '@/shared/components/ui/StatePanel': { StatePanel: () => null },
  '@/shared/components/ui/StatusBadge': { StatusBadge: ({ status }) => React.createElement('span', {}, status) },
  '@/shared/hooks/useApiResource': { useApiResource: () => ({}) },
  '@/shared/lib/format': { relativeTime: () => '1 hour ago' },
  '../business-performance.api': {},
  '../business-performance.model': model,
  '../business-performance.module.css': new Proxy({}, { get: (_t, k) => String(k) }),
});

test('sync health view lists alerts and shows Supabase usage as Unknown', () => {
  const html = renderToStaticMarkup(React.createElement(SyncHealthView, { health: health() }));
  assert.match(html, /Shopify/);
  assert.match(html, /Paused until the daily read budget resets/);
  assert.match(html, /Needs attention/);
  assert.match(html, /Database and storage usage: Unknown/);
});

const { BusinessPerformanceView } = load('src/modules/business-performance/components/BusinessPerformanceScreen.tsx', {
  react: React,
  '@/modules/session/SessionProvider': { useSession: () => ({}) },
  '@/shared/components/ui/PageHeader': { PageHeader: () => null },
  '@/shared/components/ui/StatePanel': { StatePanel: ({ title }) => React.createElement('section', {}, title) },
  '@/shared/hooks/useApiResource': { useApiResource: () => ({}) },
  '@/shared/lib/format': { formatDate: (v) => String(v), formatMoney: (a, c) => `${c} ${a}`, formatNumber: (n) => String(n) },
  '../business-performance.api': {},
  '../business-performance.model': model,
  '../business-performance.module.css': new Proxy({}, { get: (_t, k) => String(k) }),
  './SyncHealthPanel': { SyncHealthPanel: () => null },
});

test('view shows Assumed revenue and the assumed-basis note', () => {
  const html = renderToStaticMarkup(React.createElement(BusinessPerformanceView, { data: base() }));
  assert.match(html, /Expected revenue/);
  assert.match(html, /USD 150/);
  assert.match(html, /Assumed from Shopify order dates/);
  assert.match(html, /View as table/);
});

test('view shows Unknown when every amount is missing', () => {
  const data = base();
  data.revenue = { byState: { ASSUMED: { orders: 2, amount: 0, unknownAmountOrders: 2 } }, expected: { amount: 0, unknownAmountOrders: 2 } };
  const html = renderToStaticMarkup(React.createElement(BusinessPerformanceView, { data }));
  assert.match(html, /Unknown/);
  assert.doesNotMatch(html, /USD 0/);
});

test('view shows an empty state with no orders instead of zeros', () => {
  const data = base();
  data.orders = { total: 0, demandEligible: 0, demandUnknown: 0, excludedTest: 0, otherCurrency: 0 };
  const html = renderToStaticMarkup(React.createElement(BusinessPerformanceView, { data }));
  assert.match(html, /No orders in this period/);
});

test('a day with only missing amounts reads Unknown, not zero', () => {
  assert.equal(model.readDay({ date: 'd', amount: 0, unknownOrders: 2, orders: 2 }, money).text, 'Unknown');
  assert.equal(model.readDay({ date: 'd', amount: 0, unknownOrders: 0, orders: 0 }, money).text, '$0');
  assert.equal(model.readDay({ date: 'd', amount: 50, unknownOrders: 1, orders: 2 }, money).text, '$50');
});

test('daily table shows Unknown for a day whose amounts are all missing', () => {
  const data = base();
  data.series.cohort = [{ date: '2026-11-02', byState: { ASSUMED: { orders: 1, amount: 0, unknownAmountOrders: 1 } }, expectedAmount: 0, expectedUnknownAmountOrders: 1 }];
  const html = renderToStaticMarkup(React.createElement(BusinessPerformanceView, { data }));
  assert.match(html, /<td>Unknown<\/td>/);
});
