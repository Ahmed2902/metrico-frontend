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
const health = load('src/modules/orders/courier-health.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const hmodel = load('src/modules/orders/courier-health.model.ts', { './courier-health.api': health });
const ship = load('src/modules/settings/shipping-cost.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const smodel = load('src/modules/settings/shipping-cost.model.ts', { './shipping-cost.api': ship });

test('requests use the courier health and shipping cost routes', async () => {
  await health.getCourierHealth('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/shipments/health');
  await ship.getShippingSetting('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/costs/shipping/setting');
  await ship.getShippingSummary('s1', 28);
  assert.equal(calls.at(-1).path, '/v1/stores/s1/costs/shipping/summary?days=28');
});

test('a health item uses the server title and message, and falls back to the older wording', () => {
  assert.equal(hmodel.itemTitle({ code: 'SHIPMENT_STUCK', title: 'Stuck' }), 'Stuck');
  assert.equal(hmodel.itemTitle({ code: 'SHIPMENT_STUCK' }), 'Shipments stuck in one status');
  assert.equal(hmodel.itemMessage({ message: 'm', summary: 's' }), 'm');
  assert.equal(hmodel.itemMessage({ summary: 's' }), 's');
  assert.equal(hmodel.itemMessage({}), '');
});

test('a cut list says how many were found and how many are shown', () => {
  assert.equal(hmodel.countText({ count: 12, links: new Array(10).fill(0), truncated: true }), '12 found, 10 shown');
  assert.equal(hmodel.countText({ count: 3, links: [0, 0, 0], truncated: false }), '3 found');
  assert.equal(hmodel.countText({ count: 3, links: [0], truncated: false }), '3 found, 1 shown');
  assert.equal(hmodel.isOrderLink({ type: 'ORDER' }), true);
  assert.equal(hmodel.statusWords('IN_TRANSIT for 14 days'), 'In transit for 14 days');
  assert.equal(hmodel.statusWords('EXCEPTION for 6 days'), 'Problem with the courier for 6 days');
  assert.equal(hmodel.statusWords('Lost'), 'Lost');
  assert.equal(hmodel.statusWords('COD 120 EGP'), 'COD 120 EGP');
  assert.equal(hmodel.isOrderLink({ type: 'SHIPMENT' }), false);
});

test('shipping cost is Unknown when no order has a known cost, and at least when only some do', () => {
  const base = { currencyCode: 'EGP' };
  assert.equal(smodel.costText({ ...base, knownOrders: 0, unknownOrders: 5, totalCost: null, knownCost: 0 }), 'Unknown');
  assert.equal(smodel.costText({ ...base, knownOrders: 3, unknownOrders: 2, totalCost: null, knownCost: 3600 }), 'At least EGP 3,600');
  assert.equal(smodel.costText({ ...base, knownOrders: 5, unknownOrders: 0, totalCost: 4000, knownCost: 4000 }), 'EGP 4,000');
  assert.equal(smodel.costText({ ...base, knownOrders: 0, unknownOrders: 0, totalCost: 0, knownCost: 0 }), 'EGP 0');
});

test('the source reads as a label, and "default, not confirmed" until one is saved', () => {
  assert.equal(smodel.currentSourceText({ confirmed: true, current: { source: 'COURIER' } }), 'Courier fees (Bosta)');
  assert.equal(smodel.currentSourceText({ confirmed: false, current: { source: 'SHOPIFY_SHIPPING_CHARGE' } }), 'Shopify shipping charge (default, not confirmed)');
});

test('unknown reasons are listed biggest first in plain words, and an unseen code is still readable', () => {
  const r = smodel.unknownReasons({ unknownByReason: { COURIER_FEE_MISSING: 15, NO_LINKED_SHIPMENT: 25, NO_CHARGE_DATA: 0 } });
  assert.deepEqual(r.map((x) => [x.code, x.orders]), [['NO_LINKED_SHIPMENT', 25], ['COURIER_FEE_MISSING', 15]]);
  assert.equal(r[0].label, 'No courier shipment is linked to the order');
  assert.equal(smodel.reasonLabel('SOMETHING_NEW'), 'Something new');
  assert.equal(smodel.qualityText({ code: 'x', orders: 1, message: 'm.' }), '1 order: m.');
  assert.equal(smodel.qualityText({ code: 'x', orders: 25, message: 'm.' }), '25 orders: m.');
});
