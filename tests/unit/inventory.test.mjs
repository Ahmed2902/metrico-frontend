import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const fakeApi = async (path, init) => { calls.push({ path, init }); return {}; };
function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const api = load('src/modules/products/inventory.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/products/inventory.model.ts', { './inventory.api': api });

test('requests use the inventory routes, filters and the location setting', async () => {
  await api.getInventory('s1', { page: 2, limit: 25, search: ' tote ', state: 'UNTRACKED', sort: 'available_asc' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory?page=2&limit=25&search=tote&state=UNTRACKED&sort=available_asc');
  await api.getInventory('s1', { state: '' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory');
  await api.getInventoryItem('s1', 'v/1', 30);
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/v%2F1?days=30');
  await api.setLocationCounts('s1', 'l1', null);
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/locations/l1');
  assert.equal(calls.at(-1).init.method, 'PATCH');
  assert.equal(calls.at(-1).init.body, '{"countsTowardStock":null}');
});

test('unknown stock reads Unknown, a real zero reads 0', () => {
  assert.equal(model.quantity({ counted: null }, 'available'), 'Unknown');
  assert.equal(model.quantity({ counted: { onHand: 0, available: 0, committed: 0, incoming: 0 } }, 'available'), '0');
  assert.equal(model.units(-3), '-3');
});

test('oversold and not-counted units are said in words', () => {
  assert.equal(model.oversoldText({ oversold: false, counted: { available: 2 } }), null);
  assert.match(model.oversoldText({ oversold: true, counted: { available: -3 } }), /Oversold by 3/);
  assert.equal(model.excludedText({ excluded: null }), null);
  assert.match(model.excludedText({ excluded: { onHand: 4, available: 4 } }), /^Also 4 on hand at locations that are not counted/);
  assert.match(model.excludedText({ excluded: { onHand: 4, available: 2 } }), /2 available/);
});

test('a location choice maps to true, false or follow-Shopify', () => {
  assert.equal(model.choiceValue({ source: 'MERCHANT', counts: true }), 'yes');
  assert.equal(model.choiceValue({ source: 'MERCHANT', counts: false }), 'no');
  assert.equal(model.choiceValue({ source: 'SHOPIFY', counts: true }), 'auto');
  assert.equal(model.choiceValue({ source: 'UNDECIDED', counts: false }), 'auto');
  assert.equal(model.choiceToSetting('yes'), true);
  assert.equal(model.choiceToSetting('no'), false);
  assert.equal(model.choiceToSetting('auto'), null);
});

test('history counts only days with a figure and flags stock-out days', () => {
  const days = [{ date: 'a', available: null }, { date: 'b', available: 4 }, { date: 'c', available: 0 }, { date: 'd', available: -2 }];
  assert.equal(model.knownDays(days), 3);
  assert.equal(model.stockOutDays(days), 2);
});

test('a variant name avoids repeating the product title', () => {
  assert.equal(model.variantName({ product: { title: 'Shirt' }, variant: { displayName: 'Shirt', title: 'Default Title' } }), 'Shirt');
  assert.equal(model.variantName({ product: { title: 'Shirt' }, variant: { displayName: 'Shirt - Large', title: 'Large' } }), 'Shirt - Large');
  assert.equal(model.variantName({ product: { title: 'Shirt' }, variant: { displayName: null, title: 'Large' } }), 'Shirt · Large');
});

const demandApi = load('src/modules/products/demand.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const demandModel = load('src/modules/products/demand.model.ts', { './demand.api': demandApi });

test('demand requests use the demand routes and only send includeNoDemand when asked', async () => {
  await demandApi.getDemand('s1', { page: 2, limit: 25, search: ' shirt ', sort: 'units90_desc', includeNoDemand: true });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/demand?page=2&limit=25&search=shirt&sort=units90_desc&includeNoDemand=true');
  await demandApi.getDemand('s1', { includeNoDemand: false });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/demand');
  await demandApi.getDemandItem('s1', 'v/1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/demand/v%2F1');
});

test('a null rate is Unknown, a real 0 is 0, partial and stock-unknown carry a caveat', () => {
  assert.equal(demandModel.velocityText({ unitsPerDay: null }), 'Unknown');
  assert.equal(demandModel.velocityText({ unitsPerDay: 0 }), '0/day');
  assert.equal(demandModel.velocityText({ unitsPerDay: 2.5 }), '2.5/day');
  assert.equal(demandModel.velocityText({ unitsPerDay: 12.34 }), '12.3/day');
  assert.equal(demandModel.hasCaveat({ state: 'PARTIAL' }), true);
  assert.equal(demandModel.hasCaveat({ state: 'STOCK_UNKNOWN' }), true);
  assert.equal(demandModel.hasCaveat({ state: 'KNOWN' }), false);
  assert.equal(demandModel.hasCaveat({ state: 'NO_DAYS_IN_STOCK' }), false);
});

test('refused units are Needs a courier when null, never 0', () => {
  assert.equal(demandModel.refusedText({ refusedUnits: null }), 'Needs a courier');
  assert.equal(demandModel.refusedText({ refusedUnits: 0 }), '0');
  assert.equal(demandModel.refusedText({ refusedUnits: 3 }), '3');
});

test('out-of-stock days are counted from the daily series', () => {
  assert.equal(demandModel.outOfStockDays([{ stock: 'IN_STOCK' }, { stock: 'OUT_OF_STOCK' }, { stock: 'OUT_OF_STOCK' }, { stock: 'UNKNOWN' }]), 2);
});
