import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(p) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id === '@/shared/lib/money-access') return { guardMoney: (f) => f }; if (id.startsWith('@/modules/') && /known-days|profit-and-loss|expenses\.model|cash-forecast/.test(id)) return load(`src/${id.slice(2)}.ts`); if (id === './ad-freshness.model') return load('src/modules/business-performance/ad-freshness.model.ts'); if (id === '@/modules/business-performance/ad-freshness.model') return load('src/modules/business-performance/ad-freshness.model.ts'); if (id === '@/shared/filters/compare') return load('src/shared/filters/compare.ts'); throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const liveMoney = load('src/modules/demo-data/live-money.ts');
const L = (amount, over = {}) => ({ amount, knownAmount: amount ?? 0, state: amount === null ? 'UNKNOWN' : 'KNOWN', coverage: { known: amount === null ? 0 : 2, total: 2 }, sources: [], notes: [], ...over });
const statement = () => ({
  orders: 10,
  revenue: { grossSales: L(1000), discounts: L(100), refunds: L(50), netRevenue: L(850), shippingCharged: L(60) },
  costs: {
    cogs: L(null, { knownAmount: 300, state: 'PARTIAL', coverage: { known: 8, total: 10 }, notes: ['COST_MISSING'] }),
    shippingCost: L(70, { sources: ['MERCHANT_RULE'] }), paymentFees: L(null), returnLoss: L(0), otherCosts: L(12, { byCategory: { PACKAGING: 12 } }),
  },
  shippingProfitLoss: L(-10), contributionBeforeAds: L(null, { knownAmount: 400, state: 'PARTIAL' }),
  adSpend: { ...L(120), byChannel: { META: L(80), TIKTOK: L(40), GOOGLE_ADS: L(0) } },
  contributionAfterAds: L(null, { knownAmount: 280, state: 'PARTIAL' }), fixedCosts: L(50), oneOffExpenses: L(0), netProfit: L(null, { knownAmount: 230, state: 'PARTIAL' }),
});
const response = () => ({ range: { from: '2026-11-01', to: '2026-11-07', timezone: 'Africa/Cairo' }, groupBy: 'week', currency: 'EGP', courier: { connected: false, mode: 'NO_COURIER', refusedOrderLosses: { state: 'UNKNOWN', message: 'Connect a courier to see this.' } }, orders: { total: 12, cancelled: 2, otherCurrency: 0, counted: 10 }, buckets: [{ from: '2026-11-02', to: '2026-11-08', statement: statement() }], total: statement(), comparison: null, dataQuality: [{ code: 'ORDERS_CANCELLED_EXCLUDED', severity: 'INFO', message: 'Cancelled orders are left out of every line.', count: 2 }] });

test('live Money statement: Unknown stays Unknown with the known part kept, coverage carried, nothing invented', () => {
  const d = liveMoney.moneyDataFromResponse(response());
  const step = (id) => d.waterfall.find((s) => s.id === id);
  assert.deepEqual(step('gross').amount, { kind: 'number', value: 1000 });
  assert.deepEqual(step('cogs').amount, { kind: 'unknown' });
  assert.equal(step('cogs').atLeast, 300);
  assert.deepEqual(step('cogs').coverage, { known: 8, total: 10 });
  assert.deepEqual(step('fees').amount, { kind: 'unknown' });
  assert.equal(step('fees').atLeast, 0);
  assert.deepEqual(step('profit').amount, { kind: 'unknown' });
  assert.equal(step('profit').atLeast, 230);
  assert.equal(step('shipping').sourceLabel, 'Merchant rule');
  assert.deepEqual(d.netProfit, { kind: 'unknown' });
  assert.deepEqual(d.revenue, { kind: 'number', value: 850 });
  assert.deepEqual(d.costCoverage, { kind: 'number', value: 0.8 });
  assert.equal(d.refusedOrdersMessage, 'Connect a courier to see this.');
  assert.equal(d.dataQuality[0].code, 'ORDERS_CANCELLED_EXCLUDED');
  assert.equal(d.live, true);
  assert.deepEqual(d.waterfall.map((s) => s.id), ['gross', 'discounts', 'refunds', 'net', 'shipping-charged', 'cogs', 'ads', 'shipping', 'fees', 'return-loss', 'other', 'fixed', 'one-offs', 'profit']);
  assert.deepEqual(step('ads').children.map((c) => c.name), ['Meta', 'TikTok', 'Google Ads']);
});

test('live Money table rows keep the known part and list which values are partial', () => {
  const rows = liveMoney.moneyRowsFromResponse(response());
  assert.equal(rows.length, 1);
  assert.equal(rows[0].label, 'Week of 2026-11-02');
  assert.equal(rows[0].gross, 1000);
  assert.equal(rows[0].cogs, 300);
  assert.equal(rows[0].profit, 230);
  assert.ok(rows[0].partial.includes('cogs') && rows[0].partial.includes('profit'));
  assert.ok(!rows[0].partial.includes('gross'));
});

test('a period shows the total costs the server sent, and none when it sent none: the browser never adds them up', () => {
  const known = { ...statement(), costs: { ...statement().costs, cogs: L(300), paymentFees: L(20) } };
  const costs = (bucket) => liveMoney.moneyRowsFromResponse({ ...response(), buckets: [{ from: '2026-11-02', to: '2026-11-08', ...bucket }] })[0].costs;
  assert.equal(costs({ statement: known, totalCosts: 571.5 }), 571.5);
  assert.equal(costs({ statement: known, totalCosts: null }), null);
  assert.equal(costs({ statement: known }), null);
});

test('a store that counts sales without VAT gets its own step, so the lines still add up; others get nothing', () => {
  const plain = liveMoney.moneyDataFromResponse(response());
  assert.equal(plain.waterfall.some((s) => s.id === 'vat'), false);
  assert.equal(plain.vatCollected, undefined);
  const res = response();
  res.total.revenue.taxInPrices = L(114);
  res.total.taxCollected = L(null, { knownAmount: 100, state: 'PARTIAL' });
  res.buckets[0].statement.revenue.taxInPrices = L(114);
  const d = liveMoney.moneyDataFromResponse(res);
  assert.deepEqual(d.waterfall.map((s) => s.id).slice(0, 5), ['gross', 'discounts', 'refunds', 'vat', 'net']);
  assert.deepEqual(d.waterfall[3], { ...d.waterfall[3], label: 'VAT collected from customers', kind: 'minus', amount: { kind: 'number', value: 114 } });
  assert.deepEqual(d.vatCollected, { amount: { kind: 'unknown' }, atLeast: 100 });
  assert.equal(liveMoney.moneyRowsFromResponse(res)[0].vat, 114);
});

test('VAT on ad bills is its own step after ad spend and its own column, and is left out when it is known and 0', () => {
  const res = response();
  res.total.adVat = L(17); res.buckets[0].statement.adVat = L(17);
  const ids = liveMoney.moneyDataFromResponse(res).waterfall.map((s) => s.id);
  assert.equal(ids[ids.indexOf('ads') + 1], 'ad-vat');
  assert.equal(liveMoney.moneyRowsFromResponse(res)[0].adVat, 17);
  // Not known stays, as at least; known and 0 says nothing; a store it does not apply to never sends it.
  res.total.adVat = L(null, { knownAmount: 9, state: 'PARTIAL' });
  assert.equal(liveMoney.moneyDataFromResponse(res).waterfall.find((s) => s.id === 'ad-vat').atLeast, 9);
  for (const adVat of [L(0), undefined]) {
    const none = { ...response(), total: { ...statement(), adVat } };
    assert.equal(liveMoney.moneyDataFromResponse(none).waterfall.some((s) => s.id === 'ad-vat'), false);
    assert.equal('adVat' in liveMoney.moneyRowsFromResponse(none)[0], false);
  }
});

test('the period table keeps one-off expenses apart from other costs', () => {
  const res = response();
  res.buckets[0].statement.oneOffExpenses = L(494);
  const [row] = liveMoney.moneyRowsFromResponse(res);
  assert.deepEqual([row.other, row.oneOff], [12, 494]);
});
