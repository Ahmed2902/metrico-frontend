import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const fakeApi = async (path, init) => { calls.push({ path, init }); return {}; };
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
const api = { api: fakeApi };
const costs = load('src/modules/costs/costs.api.ts', { '@/shared/lib/api': api });
const regions = load('src/modules/regions/regions.api.ts', { '@/shared/lib/api': api });
const shipments = load('src/modules/couriers/shipments.api.ts', { '@/shared/lib/api': api });
const model = load('src/modules/business-performance/business-performance.model.ts', { './business-performance.api': {} });

test('delivered revenue always reads Courier-confirmed, and the server label wins when it sends one', () => {
  assert.equal(model.STATE_LABEL.DELIVERED, 'Courier-confirmed');
  assert.equal(model.stateLabel('DELIVERED'), 'Courier-confirmed');
  assert.equal(model.stateLabel('DELIVERED', { DELIVERED: 'Courier-confirmed' }), 'Courier-confirmed');
  assert.equal(model.stateLabel('ASSUMED', { ASSUMED: 'Assumed (no courier)' }), 'Assumed (no courier)');
  assert.equal(model.stateLabel('EXCLUDED', null), 'Excluded');
});

test('order COGS is Unknown, never zero or a partial sum, unless every line has a cost', () => {
  assert.deepEqual(costs.readOrderCogs({ status: 'KNOWN', total: 120, knownSubtotal: 120, coverage: { known: 2, total: 2 } }), { kind: 'known', total: 120 });
  const partial = costs.readOrderCogs({ status: 'INCOMPLETE', total: null, knownSubtotal: 80, coverage: { known: 1, total: 2 } });
  assert.equal(partial.kind, 'unknown');
  assert.equal(partial.knownSubtotal, 80);
  assert.deepEqual(partial.coverage, { known: 1, total: 2 });
  assert.equal(costs.readOrderCogs(undefined).kind, 'unknown');
});

test('cost requests use the backend paths, methods and bodies', async () => {
  calls.length = 0;
  await costs.setCogsOverride('s1', { scopeType: 'VARIANT', scopeId: 'v1', amount: 55 });
  await costs.createCostItem('s1', { name: 'Box', category: 'COGS', basis: 'PER_ORDER', amount: 6 });
  await costs.newCostItemVersion('s1', 'k1', { amount: 7 });
  await costs.endCostItem('s1', 'k1');
  await costs.listCogsOverrides('s1', { scopeType: 'PRODUCT', scopeId: 'p1' });
  await costs.getCostCoverage('s1', { days: 30 });
  const [put, post, version, end, list, cov] = calls;
  assert.equal(put.path, '/v1/stores/s1/costs/cogs-overrides'); assert.equal(put.init.method, 'PUT'); assert.deepEqual(JSON.parse(put.init.body), { scopeType: 'VARIANT', scopeId: 'v1', amount: 55 });
  assert.equal(post.path, '/v1/stores/s1/costs/items'); assert.equal(post.init.method, 'POST');
  assert.equal(version.path, '/v1/stores/s1/costs/items/k1'); assert.equal(version.init.method, 'PUT');
  assert.equal(end.path, '/v1/stores/s1/costs/items/k1/end');
  assert.equal(list.path, '/v1/stores/s1/costs/cogs-overrides?scopeType=PRODUCT&scopeId=p1');
  assert.equal(cov.path, '/v1/stores/s1/costs/coverage?days=30');
});

test('regions: Unknown region comes last and the not-synced gap is spelled out', () => {
  const rows = regions.regionRows({
    range: { from: '2026-11-01', to: '2026-11-30', timezone: 'Africa/Cairo' }, orders: 100,
    regions: [{ key: 'EG-C', name: 'Cairo', nameAr: null, orders: 40 }, { key: 'EG-GZ', name: 'Giza', nameAr: null, orders: 20 }],
    unknownRegion: { name: 'Unknown region', orders: 40, notSynced: 35 },
  });
  assert.deepEqual(rows.map((r) => r.name), ['Cairo', 'Giza', 'Unknown region']);
  assert.equal(rows[2].unknown, true);
  assert.match(rows[2].note, /35 of these orders were never given a region/);
  const none = regions.regionRows({ range: { from: 'a', to: 'b', timezone: 'x' }, orders: 5, regions: [{ key: 'EG-C', name: 'Cairo', nameAr: null, orders: 5 }], unknownRegion: { name: 'Unknown region', orders: 0, notSynced: 0 } });
  assert.equal(none.length, 1);
});

test('shipment outcome wording: confirmed outcomes say Courier-confirmed, unknown is neutral', () => {
  assert.match(shipments.OUTCOME_LABEL.DELIVERED.label, /Courier-confirmed/);
  assert.match(shipments.OUTCOME_LABEL.RETURNED.label, /Courier-confirmed/);
  assert.equal(shipments.OUTCOME_LABEL.UNKNOWN.tone, 'neutral');
  assert.equal(shipments.OUTCOME_LABEL.NO_SHIPMENT.tone, 'neutral');
  assert.deepEqual(Object.keys(shipments.OUTCOME_LABEL).sort(), ['CANCELLED', 'DELIVERED', 'FAILED', 'IN_PROGRESS', 'NO_SHIPMENT', 'PARTIALLY_DELIVERED', 'RETURNED', 'UNKNOWN']);
});

const costHttp = load('src/modules/costs/cost-http.ts');
const stubs = { '@/shared/lib/api': api, './cost-http': costHttp };
const shipping = load('src/modules/costs/shipping-cost.api.ts', stubs);
const fees = load('src/modules/costs/payment-fees.api.ts', stubs);
const operating = load('src/modules/costs/operating-costs.api.ts', stubs);
const returnsApi = load('src/modules/costs/returns.api.ts', stubs);
const display = load('src/modules/costs/cost-display.ts');

test('shipping: the default source is shown as not confirmed, and requests use the backend paths', async () => {
  assert.equal(shipping.shippingSourceNotice({ source: 'SHOPIFY_SHIPPING_CHARGE', confirmed: false, needsSetup: true }), 'Shopify shipping charge (default, not confirmed)');
  assert.equal(shipping.shippingSourceNotice({ source: 'MERCHANT_RULE', confirmed: true, needsSetup: false }), 'Merchant rule');
  calls.length = 0;
  await shipping.putShippingSetting('s1', { source: 'MERCHANT_RULE', defaultAmount: 55, rates: [{ regionKey: 'EG-C', amount: 45 }] });
  await shipping.getShippingSummary('s1', { days: 28 });
  assert.equal(calls[0].path, '/v1/stores/s1/costs/shipping/setting'); assert.equal(calls[0].init.method, 'PUT');
  assert.deepEqual(JSON.parse(calls[0].init.body).rates, [{ regionKey: 'EG-C', amount: 45 }]);
  assert.equal(calls[1].path, '/v1/stores/s1/costs/shipping/summary?days=28');
});

test('payment fees: rule checks and paths', async () => {
  assert.deepEqual(fees.validateFeeRule({ gatewayName: 'Cash on delivery', percent: 1.5, fixedAmount: 0 }), []);
  assert.equal(fees.validateFeeRule({ gatewayName: ' ', percent: 120, fixedAmount: -1 }).length, 3);
  calls.length = 0;
  await fees.putFeeRule('s1', { gatewayName: 'Shopify Payments', percent: 2.9, fixedAmount: 3 });
  await fees.endFeeRule('s1', 'shopify_payments');
  assert.equal(calls[0].path, '/v1/stores/s1/costs/payment-fees/rules'); assert.equal(calls[0].init.method, 'PUT');
  assert.equal(calls[1].path, '/v1/stores/s1/costs/payment-fees/rules/shopify_payments/end');
});

test('fixed costs and one-offs: month checks and paths', async () => {
  assert.deepEqual(operating.validateFixedCost({ name: 'Rent', amount: 24000, startMonth: '2026-03' }), []);
  const errors = operating.validateFixedCost({ name: '', amount: -5, startMonth: '2026-13', endMonth: '2026-01' });
  assert.ok(errors.length >= 3);
  assert.ok(operating.validateFixedCost({ name: 'Rent', amount: 1, startMonth: '2026-05', endMonth: '2026-03' }).some((e) => /end month/i.test(e)));
  calls.length = 0;
  await operating.endFixedCost('s1', 'k1', '2026-08');
  await operating.deleteOneOff('s1', 'o1');
  await operating.getOperatingCosts('s1');
  assert.deepEqual(JSON.parse(calls[0].init.body), { lastMonth: '2026-08' });
  assert.equal(calls[1].init.method, 'DELETE');
  assert.equal(calls[2].path, '/v1/stores/s1/costs/operating?days=28');
});

test('returns: evidence rules and currency totals', async () => {
  assert.ok(returnsApi.validateReturnCost({ component: 'HANDLING', amount: 20, reference: '' }).some((e) => /reference/i.test(e)));
  assert.ok(returnsApi.validateReturnCost({ component: 'HANDLING', amount: -20, reference: 'INV-1' }).some((e) => /reverses/i.test(e)));
  assert.deepEqual(returnsApi.validateReturnCost({ component: 'HANDLING', amount: -20, reference: 'INV-1', reverses: 'evt-1' }), []);
  assert.deepEqual(returnsApi.readCurrencyTotals([{ currency: 'EGP', total: 500 }]), { kind: 'single', currency: 'EGP', total: 500 });
  assert.equal(returnsApi.readCurrencyTotals([{ currency: 'EGP', total: 500 }, { currency: 'USD', total: 10 }]).kind, 'many');
  assert.equal(returnsApi.readCurrencyTotals([]).kind, 'none');
  assert.equal(returnsApi.REVENUE_BASIS_LABEL.DISCOUNTED_TOTAL_EX_TAX, 'After discounts, before tax');
  calls.length = 0;
  await returnsApi.putReturnInspection('s1', 'o1', { condition: 'LOST' });
  assert.equal(calls[0].path, '/v1/stores/s1/costs/returns/orders/o1/inspection'); assert.equal(calls[0].init.method, 'PUT');
});

test('Unknown is never shown as 0 and a partial sum is never the total', () => {
  const egp = (n) => `EGP ${n}`;
  assert.deepEqual(display.readCostAmount(null), { kind: 'unknown' });
  assert.deepEqual(display.readCostAmount(undefined), { kind: 'unknown' });
  assert.deepEqual(display.readCostAmount({ status: 'KNOWN', total: 90 }), { kind: 'known', value: 90 });
  assert.equal(display.describeCostReading(display.readCostAmount({ status: 'KNOWN', total: null }), egp), 'Unknown');
  const partial = display.readCostAmount({ status: 'INCOMPLETE', total: null, knownSubtotal: 80, coverage: { known: 1, total: 2 } });
  assert.equal(display.describeCostReading(partial, egp), 'Unknown. Known part: EGP 80 (1 of 2 lines have a cost)');
  assert.equal(display.describeCostReading(display.readCostAmount(0), egp), 'EGP 0');
});
