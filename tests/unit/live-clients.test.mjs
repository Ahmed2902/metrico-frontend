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
