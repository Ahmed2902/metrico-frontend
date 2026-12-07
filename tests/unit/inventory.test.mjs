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

const planApi = load('src/modules/products/planning.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const planModel = load('src/modules/products/planning.model.ts', { './planning.api': planApi });

test('planning requests: defaults go to the intelligence route, overrides to inventory/planning', async () => {
  await planApi.saveStoreDefaults('s1', { restockLeadTimeDays: 10, lowStockThreshold: 5, safetyBufferDays: 3, supplierName: null });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/intelligence/settings/inventory-planning');
  assert.equal(calls.at(-1).init.method, 'PATCH');
  assert.equal(calls.at(-1).init.body, '{"restockLeadTimeDays":10,"lowStockThreshold":5,"safetyBufferDays":3,"supplierName":null}');
  await planApi.saveOverride('s1', { variantId: 'v1', leadTimeDays: null });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/planning/overrides');
  assert.equal(calls.at(-1).init.method, 'PUT');
  assert.equal(calls.at(-1).init.body, '{"variantId":"v1","leadTimeDays":null}');
  await planApi.removeOverride('s1', 'o/1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/planning/overrides/o%2F1');
  assert.equal(calls.at(-1).init.method, 'DELETE');
  await planApi.getPlanningHistory('s1', 2, 10);
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/planning/history?limit=10&page=2');
  await planApi.getVariantPlanning('s1', 'v1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/planning/variants/v1');
});

test('days are whole numbers 0 to 365, a blank override box follows the level above', () => {
  assert.deepEqual(planModel.parseDays('0', 'Lead time'), { ok: true, value: 0 });
  assert.deepEqual(planModel.parseDays(' 365 ', 'Lead time'), { ok: true, value: 365 });
  assert.equal(planModel.parseDays('366', 'Lead time').ok, false);
  assert.equal(planModel.parseDays('1.5', 'Lead time').ok, false);
  assert.equal(planModel.parseDays('-1', 'Lead time').ok, false);
  assert.equal(planModel.parseDays('', 'Lead time').ok, false);
  assert.deepEqual(planModel.parseOptionalDays('  ', 'Lead time'), { ok: true, value: null });
  assert.deepEqual(planModel.parseOptionalDays('9', 'Lead time'), { ok: true, value: 9 });
  assert.deepEqual(planModel.parseSupplier('  '), { ok: true, value: null });
  assert.deepEqual(planModel.parseSupplier(' Acme '), { ok: true, value: 'Acme' });
  assert.equal(planModel.parseSupplier('x'.repeat(121)).ok, false);
});

test('an override says only what it sets, history shows null as following the level above', () => {
  assert.deepEqual(planModel.overrideSummary({ leadTimeDays: 21, safetyBufferDays: null, supplierName: 'Acme' }), ['Lead time 21 days', 'Supplier Acme']);
  assert.deepEqual(planModel.overrideSummary({ leadTimeDays: null, safetyBufferDays: 1, supplierName: null }), ['Safety buffer 1 day']);
  assert.equal(planModel.describeValues(null), 'nothing set');
  assert.equal(planModel.describeValues({ leadTimeDays: 14, supplierName: null }), 'Lead time: 14 days · Supplier: follows the level above');
  assert.equal(planModel.SOURCE_LABEL.NONE, 'Not set');
});

const fcApi = load('src/modules/products/forecast.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const fcModel = load('src/modules/products/forecast.model.ts', { './forecast.api': fcApi });

test('forecast requests omit the default status and only send includeNoDemand when asked', async () => {
  await fcApi.getForecast('s1', { page: 2, limit: 25, search: ' shirt ', status: 'REORDER_NOW', sort: 'days_of_cover_asc', includeNoDemand: true });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/forecast?page=2&limit=25&search=shirt&status=REORDER_NOW&sort=days_of_cover_asc&includeNoDemand=true');
  await fcApi.getForecast('s1', { status: 'ALL', includeNoDemand: false });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/forecast');
  await fcApi.getForecastItem('s1', 'v/1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/forecast/v%2F1');
});

test('a row shows the reorder status, or why there is no forecast', () => {
  assert.equal(fcModel.rowBadge({ state: 'FORECAST', status: 'REORDER_NOW' }).label, 'Reorder now');
  assert.equal(fcModel.rowBadge({ state: 'NO_DEMAND', status: null }).label, 'No sales');
  assert.equal(fcModel.rowBadge({ state: 'NO_FORECAST', status: null }).label, 'No forecast');
});

test('unknown numbers read Unknown and no sales is never infinite cover', () => {
  assert.equal(fcModel.days(null), 'Unknown');
  assert.equal(fcModel.days(0), '0 days');
  assert.equal(fcModel.days(1), '1 day');
  assert.equal(fcModel.days(4.5), '4.5 days');
  assert.equal(fcModel.units(null), 'Unknown');
  assert.equal(fcModel.perDay(0), '0/day');
  assert.equal(fcModel.noDateText({ state: 'NO_DEMAND' }), 'No sales, so no stock-out date');
  assert.equal(fcModel.noDateText({ state: 'OUT_OF_STOCK' }), 'Out of stock now');
  assert.equal(fcModel.noDateText({ state: 'NO_FORECAST' }), 'Unknown');
});

test('status chips count from the server counts by status first, then by state', () => {
  const counts = { total: 9, byStatus: { REORDER_NOW: 2, OK: 3 }, byState: { NO_DEMAND: 4, OUT_OF_STOCK: 1 } };
  assert.equal(fcModel.filterCount(counts, 'ALL'), 9);
  assert.equal(fcModel.filterCount(counts, 'REORDER_NOW'), 2);
  assert.equal(fcModel.filterCount(counts, 'NO_DEMAND'), 4);
  assert.equal(fcModel.filterCount(counts, 'REORDER_SOON'), 0);
});

const valApi = load('src/modules/products/valuation.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const valModel = load('src/modules/products/valuation.model.ts', { './valuation.api': valApi });

test('valuation requests omit the default group and only send onlySlowMoving when on', async () => {
  await valApi.getValuation('s1', { groupBy: 'collection', page: 2, limit: 25, search: ' tote ', sort: 'units_desc', onlySlowMoving: true });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/valuation?groupBy=collection&page=2&limit=25&search=tote&sort=units_desc&onlySlowMoving=true');
  await valApi.getValuation('s1', { groupBy: 'variant', onlySlowMoving: false });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/inventory/valuation');
});

test('a partial value is at least, an unknown value is Unknown, a real zero is 0', () => {
  assert.equal(valModel.valueText({ amount: 6000, state: 'PARTIAL' }, 'USD'), 'At least USD 6,000');
  assert.equal(valModel.valueText({ amount: 6000, state: 'KNOWN' }, 'USD'), 'USD 6,000');
  assert.equal(valModel.valueText({ amount: null, state: 'UNKNOWN' }, 'USD'), 'Unknown');
  assert.equal(valModel.valueText({ amount: 0, state: 'KNOWN' }, 'USD'), 'USD 0');
  assert.equal(valModel.money(12.5, 'USD'), 'USD 12.50');
});

test('coverage text says what share of units has a cost', () => {
  assert.equal(valModel.coverageText({ state: 'KNOWN' }, { unitCoverage: 1, unitsUnknownCost: 0 }), null);
  assert.match(valModel.coverageText({ state: 'PARTIAL' }, { unitCoverage: 0.75, unitsUnknownCost: 50 }), /Partial: 75% of units have a cost\. 50 units are not in this number\./);
  assert.match(valModel.coverageText({ state: 'UNKNOWN' }, { unitCoverage: 0, unitsUnknownCost: 20 }), /Unknown, not 0/);
  assert.equal(valModel.percent(null), 'Unknown');
});

test('the slow-moving rule and the cost breakdown are said in words', () => {
  assert.equal(valModel.slowRule(90), 'More than 90 days of cover, or no sales in 28 days.');
  const rows = valModel.costBreakdown({ baseCost: 35, source: 'MANUAL', currency: 'USD', customItems: [{ name: 'Packaging', amount: 5 }] }, 'USD');
  assert.deepEqual(rows, [{ label: 'Cost you set in Metrico', text: 'USD 35' }, { label: 'Packaging', text: 'USD 5' }]);
  assert.deepEqual(valModel.costBreakdown({ baseCost: null, source: null, currency: null, customItems: [] }, 'USD'), []);
});

test('the slow-moving threshold is 1 to 730 whole days', () => {
  assert.equal(planModel.parseSlowDays('90').ok, true);
  assert.equal(planModel.parseSlowDays('730').ok, true);
  assert.equal(planModel.parseSlowDays('0').ok, false);
  assert.equal(planModel.parseSlowDays('731').ok, false);
  assert.equal(planModel.parseSlowDays('1.5').ok, false);
});
