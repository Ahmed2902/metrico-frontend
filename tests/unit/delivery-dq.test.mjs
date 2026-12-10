import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const fakeApi = async (path) => { calls.push(path); return {}; };
let moneyAccessModule;
function moneyAccess() {
  if (!moneyAccessModule) {
    const mm = { exports: {} };
    new Function('module', 'exports', ts.transpileModule(readFileSync('src/shared/lib/money-access.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mm, mm.exports);
    moneyAccessModule = mm.exports;
  }
  return moneyAccessModule;
}
function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; if (id === '@/shared/lib/money-access') return moneyAccess(); throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const dApi = load('src/modules/orders/delivery.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const dModel = load('src/modules/orders/delivery.model.ts', { './delivery.api': dApi });
const qApi = load('src/modules/reports/data-quality.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const qModel = load('src/modules/reports/data-quality.model.ts', { './data-quality.api': qApi });

test('requests use the delivery overview and data quality routes', async () => {
  await dApi.getDeliveryOverview('s1', { from: '2026-11-06', to: '2026-12-05' });
  assert.equal(calls.at(-1), '/v1/stores/s1/delivery/overview?from=2026-11-06&to=2026-12-05');
  await dApi.getDeliveryOverview('s1', { days: 7 });
  assert.equal(calls.at(-1), '/v1/stores/s1/delivery/overview?days=7');
  await dApi.getDeliveryOverview('s1');
  assert.equal(calls.at(-1), '/v1/stores/s1/delivery/overview');
  await qApi.getDataQuality('s1', 90);
  assert.equal(calls.at(-1), '/v1/stores/s1/data-quality?days=90');
});

test('a rate says what it is out of, and a rate with no final orders is Unknown, not 0%', () => {
  assert.deepEqual(dModel.rateText({ state: 'AVAILABLE', value: 0.8, of: 75 }), { text: '80%', known: true, of: 'of 75 orders with a final outcome' });
  assert.equal(dModel.rateText({ state: 'AVAILABLE', value: 0, of: 5 }).text, '0%');
  assert.equal(dModel.rateText({ state: 'NO_FINAL_ORDERS', value: null, of: 0 }).text, 'Unknown');
  assert.equal(dModel.rateText({ state: 'NO_FINAL_ORDERS', value: null, of: 0 }).known, false);
  assert.match(dModel.rateText({ state: 'AVAILABLE', value: 1, of: 1 }).of, /of 1 order with/);
});

test('a metric is its value with its sample, or why there is none', () => {
  assert.deepEqual(dModel.metricText({ state: 'AVAILABLE', value: 3.4, sample: 52 }, dModel.days), { text: '3.4 days', known: true, note: 'from 52 orders' });
  assert.equal(dModel.metricText({ state: 'DATA_NOT_SYNCED', message: 'not collected' }, String).note, 'not collected');
  assert.equal(dModel.metricText({ state: 'NEEDS_COURIER', message: 'Connect a courier to see this' }, String).text, 'Unknown');
  assert.equal(dModel.days(1), '1 day');
});

test('the unknown region and few-orders rows are labelled, and the funnel adds up', () => {
  assert.equal(dModel.groupLabel({ key: 'UNKNOWN', label: 'Unknown' }), 'Unknown region');
  assert.equal(dModel.groupLabel({ key: 'EG-C', label: 'Cairo' }), 'Cairo');
  assert.equal(dModel.LOW_SAMPLE_NOTE, 'few orders, not a signal');
  assert.equal(dModel.funnelTotal({ NO_SHIPMENT: 1, IN_PROGRESS: 2, DELIVERED: 3, PARTIALLY_DELIVERED: 0, RETURNED: 4, FAILED: 0, CANCELLED: 0, UNKNOWN: 1 }), 11);
});

test('fix paths map to the real app routes', () => {
  assert.equal(qModel.fixHref('/app/delivery?tab=health'), '/app/orders?tab=delivery');
  assert.equal(qModel.fixHref('/app/delivery?tab=unmatched'), '/app/orders?tab=delivery');
  assert.equal(qModel.fixHref('/app/settings?tab=integrations'), '/app/integrations');
  assert.equal(qModel.fixHref('/app/settings?tab=costs'), '/app/settings?tab=costs');
});

test('counts and money: Unknown unless known, plural units, score tone', () => {
  assert.equal(qModel.countText({ count: 25, unit: 'orders' }), '25 orders');
  assert.equal(qModel.countText({ count: 1, unit: 'shipments' }), '1 shipment');
  assert.equal(qModel.countText({ count: 3, unit: null }), '3');
  assert.equal(qModel.countText({ count: null, unit: 'orders' }), null);
  assert.equal(qModel.moneyText(null), 'Unknown');
  assert.equal(qModel.moneyText({ amount: 4200.5, currencyCode: 'EGP' }), 'EGP 4,201');
  assert.equal(qModel.moneyText({ amount: 0, currencyCode: 'EGP' }), 'EGP 0');
  assert.equal(qModel.scoreText(null), 'Unknown');
  assert.equal(qModel.scoreTone(90), 'success');
  assert.equal(qModel.scoreTone(60), 'warning');
  assert.equal(qModel.scoreTone(20), 'danger');
});

test('refusal fees: amounts per currency are never added, a parcel with no fee makes it "At least", nothing known is Unknown (never 0)', () => {
  assert.deepEqual(dModel.refusalFeeText(null), { text: 'Unknown', known: false });
  assert.deepEqual(dModel.refusalFeeText(undefined), { text: 'Unknown', known: false });
  assert.deepEqual(dModel.refusalFeeText({ byCurrency: [], parcelsWithoutFee: 0 }), { text: 'No refused parcels', known: true });
  assert.deepEqual(dModel.refusalFeeText({ byCurrency: [], parcelsWithoutFee: 2 }), { text: 'Unknown: 2 refused parcels have no fee from the courier', known: false });
  assert.equal(dModel.refusalFeeText({ byCurrency: [{ currencyCode: 'EGP', amount: 540 }], parcelsWithoutFee: 0 }).text, 'EGP 540');
  assert.equal(dModel.refusalFeeText({ byCurrency: [{ currencyCode: 'EGP', amount: 540 }, { currencyCode: 'USD', amount: 12 }], parcelsWithoutFee: 0 }).text, 'EGP 540 + USD 12');
  assert.equal(dModel.refusalFeeText({ byCurrency: [{ currencyCode: 'EGP', amount: 540 }], parcelsWithoutFee: 1 }).text, 'At least EGP 540');
});
