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
const api = load('src/modules/orders/order-detail.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/orders/order-detail.model.ts', { './order-detail.api': api });

test('requests use the one-call order detail and the shipment routes', async () => {
  await api.getOrderDetail('s1', 'o/1');
  assert.equal(calls.at(-1), '/v1/stores/s1/orders/o%2F1/detail');
  await api.getShipmentDetail('s1', 'sh 1');
  assert.equal(calls.at(-1), '/v1/stores/s1/shipments/sh%201');
});

test('cost, shipping and fee sections sent as null (a role that may not see money) say so instead of failing', () => {
  const d = api.orderShape({ order: {}, costs: null, shipping: null, paymentFees: null, courier: { state: 'AVAILABLE', data: {} } });
  for (const k of ['costs', 'shipping', 'paymentFees']) assert.deepEqual([d[k].state, d[k].reason], ['UNAVAILABLE', 'Not available for your role']);
  assert.equal(d.courier.state, 'AVAILABLE');
});

test('decimal strings become numbers and a missing amount is Unknown, not 0', () => {
  assert.equal(model.num('12.50'), 12.5);
  assert.equal(model.num(0), 0);
  assert.equal(model.num(null), null);
  assert.equal(model.num(''), null);
  assert.equal(model.num('abc'), null);
  assert.equal(model.money(null, 'EGP'), 'Unknown');
  assert.equal(model.money('0.00', 'EGP'), 'EGP 0');
  assert.equal(model.money('540.00', 'EGP'), 'EGP 540');
  assert.equal(model.money(25.5, 'EGP'), 'EGP 25.50');
  assert.equal(model.money(-12, 'EGP'), '−EGP 12');
});

test('line margin is revenue minus cost, and Unknown unless both are known', () => {
  const known = { cogs: { status: 'KNOWN', total: 200, unitCost: 100, source: 'SHOPIFY' } };
  assert.deepEqual(model.lineMargin({ discountedTotal: '540.00' }, known), { amount: 340, reason: null });
  assert.deepEqual(model.lineMargin({ discountedTotal: '100.00' }, known), { amount: -100, reason: null });
  const noCost = { cogs: { status: 'UNKNOWN', total: null, reason: 'NO_COST' } };
  assert.equal(model.lineMargin({ discountedTotal: '540.00' }, noCost).amount, null);
  assert.match(model.lineMargin({ discountedTotal: '540.00' }, noCost).reason, /No cost is set/);
  assert.equal(model.lineMargin({ discountedTotal: null }, known).amount, null);
  assert.equal(model.lineMargin({ discountedTotal: '1.00' }, null).amount, null);
  assert.equal(model.lineMargin({ discountedTotal: '540.00', netTotal: '486.00' }, known).amount, 286);
  // Null is not "use the old number".
  assert.deepEqual(model.lineMargin({ discountedTotal: '540.00', netTotal: null }, known), { amount: null, reason: 'What this line sold for after discounts could not be read.' });
});

test('a cost row is matched on the line id, and coverage is said in words', () => {
  const costs = { lines: [{ lineId: 'a' }, { lineId: 'b' }] };
  assert.equal(model.costFor(costs, { id: 'b' }).lineId, 'b');
  assert.equal(model.costFor(costs, { id: 'z' }), null);
  assert.equal(model.costFor(null, { id: 'a' }), null);
  assert.equal(model.coverageText({ coverage: { known: 2, total: 3 } }), '2 of 3 units have a cost');
});

test('discount codes and allocations read in whatever shape they arrive', () => {
  assert.deepEqual(model.discountCodeList(['A', { code: 'B' }, { title: 'C' }, null]), ['A', 'B', 'C']);
  assert.deepEqual(model.discountCodeList(null), []);
  assert.deepEqual(model.allocationText([{ code: 'SPRING10', allocatedAmount: { amount: '60.00' } }, { title: 'Auto', amount: 5 }], 'EGP'), ['SPRING10: EGP 60', 'Auto: EGP 5']);
  assert.deepEqual(model.allocationText(undefined, 'EGP'), []);
  // What Shopify really stores: the shop amount one level deeper, and no name.
  const stored = (amount) => ({ allocatedAmountSet: { shopMoney: { amount, currencyCode: 'EGP' }, presentmentMoney: { amount: '1.00', currencyCode: 'USD' } } });
  assert.deepEqual(model.allocationText([stored('35.00'), stored('12.5')], 'EGP'), ['EGP 35', 'EGP 12.50']);
  assert.deepEqual(model.allocationText([{ ...stored('35.00'), discountApplication: { code: 'ALL10' } }], 'EGP'), ['ALL10: EGP 35']);
});

test('refunded units add up across refunds, and fee and outcome words are readable', () => {
  assert.equal(model.refundedUnits([{ lineItems: [{ quantity: 1 }, { quantity: 2 }] }, { lineItems: [{ quantity: 4 }] }]), 7);
  assert.equal(model.label('PARTIALLY_REFUNDED'), 'Partially refunded');
  assert.equal(model.label(null), 'Unknown');
  assert.equal(model.feeReason('NO_RULE'), 'No fee rule is set for this gateway.');
  assert.equal(model.feeReason(null), null);
  assert.equal(model.OUTCOME_LABEL.NO_SHIPMENT.text, 'No shipment linked');
});
