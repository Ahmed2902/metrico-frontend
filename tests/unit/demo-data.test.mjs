import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const cache = new Map();
function load(p) {
  if (cache.has(p)) return cache.get(p);
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const req = (id) => {
    if (id === '@/modules/business-performance/ad-freshness.model') return load('src/modules/business-performance/ad-freshness.model.ts');
    if (id === './world') return load('src/modules/demo-data/world.ts');
    if (id === './aggregate') return load('src/modules/demo-data/aggregate.ts');
    if (id === './client') return load('src/modules/demo-data/client.ts');
    if (id === './types') return {};
    if (id === './sources') return load('src/modules/demo-data/sources.ts');
    if (id === './reports') return load('src/modules/demo-data/reports.ts');
    if (id === '@/modules/analytics/analytics.api') return { getOverviewAnalytics: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/tracking/storefront.api') return { getAttribution: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/home/home-metrics') return load('src/modules/home/home-metrics.ts');
    if (id === '@/shared/filters/compare') return load('src/shared/filters/compare.ts');
    if (id === './live-money') return load('src/modules/demo-data/live-money.ts');
    if (id === '@/modules/business-performance/cost-per-order.api') return { getCostPerOrder: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/business-performance/money-statement.api') return { getMoneyStatement: async () => { throw new Error('no network in unit tests'); } };
    if (id === './live-home') return load('src/modules/demo-data/live-home.ts');
    if (id === '@/modules/orders/delivery.api') return { getDeliveryOverview: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/advisor/advisor-feed.api') return { getFindingsFeed: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/ads/ads-read.api') return { getAdsOverview: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/business-performance/business-performance.api') return { getSyncHealth: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/shared/lib/money-access') return load('src/shared/lib/money-access.ts');
    if (id.startsWith('@/shared/design-system')) return {};
    throw new Error('unexpected import ' + id);
  };
  new Function('require', 'module', 'exports', code)(req, m, m.exports);
  cache.set(p, m.exports);
  return m.exports;
}
const { createDemoClient } = load('src/modules/demo-data/client.ts');
const TODAY = '2026-12-04';
const scenarios = ['no-courier', 'bosta'];

test('the examples left in the browser are only for the pages the server has no demo for, and load for both stores', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    assert.deepEqual(Object.keys(c).sort(), ['aiClients', 'settingsDetail']);
    for (const read of Object.values(c)) {
      const { data, meta } = await read();
      assert.ok(data);
      assert.equal(meta.dataMode, 'DEMO');
      assert.equal(meta.scenario, scenario);
    }
  }
});

test('the examples hold no real personal data: no emails but the example ones, no phone numbers', async () => {
  const c = createDemoClient('bosta', TODAY);
  const everything = JSON.stringify(await Promise.all(Object.values(c).map((read) => read())));
  assert.deepEqual((everything.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? []).filter((e) => !/@(example\.(com|test|org)|[\w-]+\.(example|test))$/.test(e)), []);
  assert.ok(!/(?<![\d.])(?:\+|00)\d{9,}|(?<![\d.])01[0125]\d{8}(?![\d])/.test(everything), 'phone-like text');
});

test('demo: the assistant answers with the lines of the demo store\'s own money statement, and what is missing is Unknown', () => {
  const { moneySummaryAnswer, MONEY_QUESTION } = load('src/modules/demo-data/mcp-sample.ts');
  assert.equal(MONEY_QUESTION.tool, 'metrico_get_money_summary');
  for (const [file, courier] of [['courier', true], ['no-courier', false]]) {
    const res = JSON.parse(readFileSync(`tests/e2e/fixtures/demo-server/${file}.json`, 'utf8'))['/business-performance/money'], t = res.total;
    const lines = moneySummaryAnswer(res), text = lines.join('\n'), said = (n) => Math.round(n).toLocaleString('en-US');
    assert.match(lines[0], courier ? /confirmed by Bosta/ : /assumed delivered/);
    for (const n of [t.revenue.netRevenue, t.costs.cogs, t.adSpend, t.costs.shippingCost, t.costs.paymentFees, t.fixedCosts, t.netProfit]) assert.ok(text.includes(said(n.amount)), said(n.amount));
    // The lines shown add up to what was kept, give or take the rounding of each one.
    const n = (l) => Number(l.replace(/[^0-9]/g, ''));
    const sum = lines.slice(1, -1).reduce((s, l) => s + (l.includes('−') ? -n(l) : n(l)), 0);
    assert.ok(Math.abs(sum - n(lines.at(-1))) <= 6, `${sum} against ${lines.at(-1)}`);
    assert.doesNotMatch(text, /NaN|undefined|EGP 0\b/);
    const missing = moneySummaryAnswer({ ...res, total: { ...t, costs: { ...t.costs, cogs: { ...t.costs.cogs, amount: null } }, netProfit: { ...t.netProfit, amount: null } } }).join('\n');
    assert.match(missing, /Cost of goods\s+Unknown/);
    assert.match(missing, /kept is Unknown/);
  }
});

/* ---- Home: numbers in the shared metric shape (backend AHM-315) ---- */
const { heroBreakdown, homeMetricsFromApi, withoutPrevious, unavailableMetric, grossToNetRows, hasNetProfitBreakdown } = load('src/modules/home/home-metrics.ts');

test('Home metrics from the API: Money metrics first, the overview fills the rest, and a server with neither gives nothing so Home keeps today\'s numbers', () => {
  const metric = (value) => ({ ...unavailableMetric(), value, state: 'MEASURED' });
  const merged = homeMetricsFromApi({ adSpend: metric(10), netRevenue: metric(100) }, { revenue: metric(99), orders: metric(7), aov: metric(14), blendedRoas: metric(4) });
  assert.equal(merged.netRevenue.value, 100, 'Money wins');
  assert.equal(merged.orders.value, 7);
  assert.equal(merged.blendedRoas.value, 4);
  assert.equal(homeMetricsFromApi(undefined, undefined), undefined);
  // The overview alone still gives net sales, under the name Home uses.
  assert.equal(homeMetricsFromApi(undefined, { revenue: metric(99) }).netRevenue.value, 99);
  // An unavailable metric is Unknown with no change, never 0.
  const u = unavailableMetric();
  assert.equal(u.value, null);
  assert.equal(u.state, 'UNKNOWN');
  assert.equal(u.change, null);
});

test('Home metrics: net profit is broken down in order with its signs, and a cost the server does not send is left out', () => {
  const metric = (value) => ({ ...unavailableMetric(), value, state: 'MEASURED' });
  const m = { netRevenue: metric(1000), shippingCharged: metric(50), cogs: metric(400), shippingCost: metric(80), paymentFees: metric(20), adSpend: metric(150), fixedCosts: metric(60), netProfit: metric(340) };
  const rows = heroBreakdown('netProfit', m);
  assert.deepEqual(rows.map((r) => `${r.sign} ${r.label}`), ['+ Net sales', '+ Shipping charged', '− Cost of goods', '− Shipping', '− Payment fees', '− Ad spend', '− Fixed costs', '= Net profit']);
  const sum = rows.slice(0, -1).reduce((t, r) => t + (r.sign === '+' ? 1 : -1) * r.metric.value, 0);
  assert.equal(sum, rows.at(-1).metric.value);
  assert.equal(hasNetProfitBreakdown(m), true);
  assert.equal(hasNetProfitBreakdown({ netRevenue: metric(1), netProfit: metric(1) }), false);
  // A ratio is not a sum: its inputs carry no sign.
  assert.deepEqual(heroBreakdown('roas', m).map((r) => r.sign), ['', '']);
});

test('Home metrics: VAT on ad bills stands after ad spend, and a known 0 is left out', () => {
  const metric = (value) => ({ ...unavailableMetric(), value, state: 'MEASURED' });
  const of = (adVat) => heroBreakdown('netProfit', homeMetricsFromApi({ netRevenue: metric(1000), adSpend: metric(100), adVat: metric(adVat), netProfit: metric(886) }, undefined)).map((r) => r.label);
  assert.deepEqual(of(14), ['Net sales', 'Ad spend', 'VAT on ad bills', 'Net profit']);
  assert.deepEqual(of(0), ['Net sales', 'Ad spend', 'Net profit']);
});

test('Home metrics: gross to net carries signs only when the lines add up', () => {
  const metric = (value) => ({ ...unavailableMetric(), value, state: 'MEASURED' });
  const m = { grossSales: metric(1200), discounts: metric(100), refunds: metric(50), taxInPrices: metric(50), netRevenue: metric(1000) };
  assert.deepEqual(grossToNetRows(m).map((r) => r.sign), ['+', '−', '−', '−', '=']);
  assert.deepEqual(grossToNetRows(m, true).map((r) => r.sign), ['', '', '', '', '']);
});

test('Home metrics: with nothing to compare, the earlier values go and the days keep their place', () => {
  const m = { netRevenue: { ...unavailableMetric(), value: 5, state: 'MEASURED', previous: 4, change: { absolute: 1, percent: 25 }, series: { current: [{ date: 'b', value: 5 }], previous: [{ date: 'a', value: 4 }] } } };
  const out = withoutPrevious(m).netRevenue;
  assert.deepEqual([out.value, out.previous, out.change, out.series.previous], [5, null, null, [{ date: 'a', value: null }]]);
});
