import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)((n) => stubs[n] ?? {}, m, m.exports);
  return m.exports;
};
const m = load('src/modules/business-performance/cost-per-order.model.ts');
const fmt = (n) => m.moneyText(n, 'EGP');

const comp = (over = {}) => ({ knownAmount: 0, unknownOrders: 0, perDeliveredOrder: 0, state: 'KNOWN', ...over });
const totals = (over = {}) => ({
  orders: 100, deliveredOrders: 80,
  components: { shipping: comp({ knownAmount: 4000, perDeliveredOrder: 50 }), codFee: comp({ knownAmount: 400, perDeliveredOrder: 5 }), packaging: comp({ knownAmount: 800, perDeliveredOrder: 10 }), returnLoss: comp({ knownAmount: 800, perDeliveredOrder: 10 }) },
  knownTotal: 6000, value: 75, knownValue: 75, state: 'KNOWN', missing: [], ...over,
});

test('a fully known total shows the value the server sent, with no caption', () => {
  const h = m.headline(totals(), fmt);
  assert.equal(h.kind, 'known');
  assert.equal(h.text, 'EGP 75.00');
  assert.equal(h.caption, null);
});

test('a partial total shows the known part as known so far and says what is missing, never the missing part as 0', () => {
  const t = totals({ state: 'PARTIAL', value: null, knownValue: 61.25, missing: ['codFee', 'returnLoss'] });
  const h = m.headline(t, fmt);
  assert.equal(h.kind, 'partial');
  assert.equal(h.text, 'EGP 61.25 known so far');
  assert.match(h.caption, /cod fees, return loss/);
});

test('nothing delivered says so, and shows no figure', () => {
  const h = m.headline(totals({ state: 'NO_DELIVERED_ORDERS', deliveredOrders: 0, value: null, knownValue: null }), fmt);
  assert.equal(h.kind, 'none');
  assert.equal(h.text, 'No delivered orders yet');
  assert.doesNotMatch(h.text, /EGP|0\.00/);
});

test('a partial cost shows only what is known in total and how many orders it is unknown for, with no per-order figure', () => {
  const t = totals({ state: 'PARTIAL', value: null, components: { ...totals().components, codFee: comp({ knownAmount: 120, unknownOrders: 1, perDeliveredOrder: null, state: 'PARTIAL' }), returnLoss: comp({ knownAmount: 0, unknownOrders: 12, perDeliveredOrder: null, state: 'PARTIAL' }) } });
  const rows = m.componentRows(t, fmt);
  const cod = rows.find((r) => r.key === 'codFee');
  assert.equal(cod.perOrder, null);
  assert.equal(cod.known, 'At least EGP 120.00');
  assert.match(cod.why, /Unknown for 1 order,/);
  assert.match(rows.find((r) => r.key === 'returnLoss').why, /Unknown for 12 orders/);
  assert.equal(rows.find((r) => r.key === 'returnLoss').known, 'Nothing known yet');
  assert.equal(rows.find((r) => r.key === 'shipping').known, 'EGP 4,000.00');
  assert.equal(rows.find((r) => r.key === 'shipping').perOrder, 'EGP 50.00');
  assert.equal(rows.find((r) => r.key === 'shipping').why, null);
});

test('delivered is Assumed, Partly courier-confirmed or Courier-confirmed from the basis', () => {
  assert.equal(m.basisLabel('ASSUMED').label, 'Assumed');
  assert.equal(m.basisLabel('MIXED').label, 'Partly courier-confirmed');
  assert.equal(m.basisLabel('COURIER_CONFIRMED').label, 'Courier-confirmed');
});

test('the change reads the server percent as a percent, calls a lower cost good, and says when there is nothing to compare', () => {
  const cmp = (change) => ({ range: { from: 'a', to: 'b' }, total: totals(), change });
  const down = m.changeLine(cmp({ absolute: -6.5, percent: -8.2 }), fmt);
  assert.equal(down.tone, 'success');
  assert.match(down.text, /Down EGP 6\.50 \(8\.2%\)/);
  const up = m.changeLine(cmp({ absolute: 3, percent: 12.34 }), fmt);
  assert.equal(up.tone, 'warning');
  assert.match(up.text, /Up EGP 3\.00 \(12\.3%\)/);
  assert.match(m.changeLine(cmp({ absolute: 0, percent: 0 }), fmt).text, /Unchanged/);
  assert.match(m.changeLine(cmp(null), fmt).text, /No change to show/);
  assert.equal(m.changeLine(null, fmt), null);
  assert.doesNotMatch(m.changeLine(cmp({ absolute: 3, percent: null }), fmt).text, /%/);
});

test('region and product rows flag few orders, keep a partial group partial and a group with nothing delivered as no figure', () => {
  const g = (key, over) => ({ ...totals(), key, label: key.toUpperCase(), lowSample: false, ...over });
  const rows = m.groupRows([
    g('cairo', {}),
    g('delta', { lowSample: true, deliveredOrders: 3, orders: 4, value: 90, knownValue: 90 }),
    g('upper', { state: 'PARTIAL', value: null, knownValue: 40, missing: ['returnLoss'] }),
    g('giza', { state: 'NO_DELIVERED_ORDERS', deliveredOrders: 0, value: null, knownValue: null }),
  ], fmt);
  assert.equal(rows[0].figure, 'EGP 75.00');
  assert.equal(rows[0].fewOrders, false);
  assert.equal(rows[0].delivered, '80 of 100');
  assert.equal(rows[1].fewOrders, true);
  assert.equal(rows[2].figure, 'EGP 40.00 known so far');
  assert.equal(rows[2].partial, true);
  assert.equal(rows[2].missing, 'return loss');
  assert.equal(rows[3].none, true);
  assert.equal(rows[3].figure, 'No delivered orders yet');
});
