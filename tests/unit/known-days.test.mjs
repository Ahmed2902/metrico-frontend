import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ts from 'typescript';

const load = (p) => {
  const m = { exports: {} };
  const req = (id) => (id.startsWith('@/shared/lib/money-access') ? { guardMoney: (f) => f } : id.startsWith('@/shared') ? {} : load(`${id.startsWith('@/') ? join('src', id.slice(2)) : join(dirname(p), id)}.ts`));
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(req, m, m.exports);
  return m.exports;
};
const { withKnownDays, gapsOf } = load('src/modules/business-performance/known-days.ts');
const line = (amount, knownAmount = amount ?? 0, state = amount === null ? 'PARTIAL' : 'KNOWN', over = {}) => ({ amount, knownAmount, state, coverage: null, sources: [], notes: [], ...over });
const statement = (over = {}) => ({
  orders: 10, revenue: { grossSales: line(100), discounts: line(0), refunds: line(0), netRevenue: line(100), shippingCharged: line(5) },
  costs: { cogs: line(30), shippingCost: line(5), paymentFees: line(1), returnLoss: line(0), otherCosts: line(0) },
  adSpend: { ...line(20), byChannel: { META: line(20), TIKTOK: line(0), GOOGLE_ADS: line(0) } }, contributionAfterAds: line(49), fixedCosts: line(2), oneOffExpenses: line(0), netProfit: line(47), ...over,
});
const metric = (values) => ({ value: null, knownValue: null, state: 'UNKNOWN', series: { current: values.map((value, i) => ({ date: `2026-12-0${i + 1}`, value })), previous: [] } });

test('a day gets its known part only when it has no value, and a day nothing is known of stays empty', () => {
  const buckets = [statement(), statement({ netProfit: line(null, 60) }), statement({ netProfit: line(null, 0, 'UNKNOWN') })].map((s, i) => ({ from: `2026-12-0${i + 1}`, to: `2026-12-0${i + 1}`, statement: s }));
  const { netProfit } = withKnownDays({ netProfit: metric([47, null, null]) }, { buckets, groupBy: 'day' });
  assert.deepEqual(netProfit.series.current, [{ date: '2026-12-01', value: 47 }, { date: '2026-12-02', value: null, knownValue: 60 }, { date: '2026-12-03', value: null, knownValue: null }]);
  assert.equal(netProfit.value, null, 'the total stays not known');
});

test("the server's own known part wins, and days after the last ad spend read are marked where ads count", () => {
  const point = metric([null, 5]); point.series.current[0].knownValue = 7;
  const out = withKnownDays({ profitPerOrder: point, cogs: metric([1, 2]) }, { buckets: [], groupBy: 'day' }, { knownThrough: '2026-12-01' });
  assert.deepEqual(out.profitPerOrder.series.current, [{ date: '2026-12-01', value: null, knownValue: 7 }, { date: '2026-12-02', value: 5, incomplete: true }]);
  assert.equal(out.cogs.series.current[1].incomplete, undefined);
});

test('what is missing is named line by line, and a channel that is not connected is not one of them', () => {
  const total = statement({
    costs: { cogs: line(null, 20, 'PARTIAL', { coverage: { known: 7, total: 10 } }), shippingCost: line(null, 0, 'UNKNOWN'), paymentFees: line(1), returnLoss: line(0), otherCosts: line(0) },
    adSpend: { ...line(null, 20), byChannel: { META: line(null, 20), TIKTOK: line(null, 0, 'UNKNOWN', { connection: 'NOT_CONNECTED' }), GOOGLE_ADS: line(0) } },
  });
  const gaps = gapsOf('netProfit', total);
  assert.deepEqual(gaps.items.map((i) => i.text), ['Product costs: missing on 3 of 10 products in your orders.', 'Shipping costs: not known.', 'Meta ad spend: some days are not known.']);
  assert.ok(gaps.items.every((i) => i.fix?.href.startsWith('/app/')));
  assert.equal(gaps.onlyCosts, true);
  assert.deepEqual(gapsOf('netRevenue', total).items, []);
  assert.deepEqual(gapsOf('netProfit', statement()).items, []);
  assert.equal(gapsOf('netProfit', statement({ revenue: { ...statement().revenue, netRevenue: line(null, 50) } })).onlyCosts, false);
});

test('a known part of 0 with no day behind it is no figure, and a real one is', () => {
  const { knownPart } = load('src/shared/design-system/kit/metric.ts');
  const m = (knownValue, values, value = null) => ({ value, knownValue, series: { current: values.map((v) => ({ date: 'd', value: null, ...(v === null ? {} : { knownValue: v }) })), previous: [] } });
  assert.deepEqual([knownPart(m(0, [null, null])), knownPart(m(0, [5, -5])), knownPart(m(12, [null])), knownPart(m(null, [3])), knownPart(m(3, [3], 9))], [null, 0, 12, null, null]);
});

test('a server that lists what is missing is believed, also for a code without a place to fix it', () => {
  const gaps = gapsOf('codCollected', undefined, [{ code: 'COURIER_AMOUNT', count: 1, fixPath: null }]);
  assert.deepEqual(gaps.items.map((i) => [i.text, i.fix]), [['The courier gave no cash amount for 1 parcel.', null]]);
});
