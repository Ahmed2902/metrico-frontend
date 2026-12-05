import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync('src/modules/settings/settings-tools.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const t = m.exports;
const TODAY = '2026-12-04';

test('every effective-date form says what applies from when', () => {
  assert.match(t.effectiveDateNote('2026-12-10', TODAY), /Applies from 2026-12-10\. Today's numbers and past reports keep their old values until then/);
  assert.match(t.effectiveDateNote('2026-11-01', TODAY), /Past reports before that date keep their old values/);
  assert.match(t.effectiveDateNote('', TODAY), /Choose the date/);
});

test('custom cost validation', () => {
  const ok = { name: 'Gift wrap', category: 'COGS', basis: 'per order', amount: '8', scope: 'all products', scopeValue: '', effective: '2026-12-04' };
  assert.deepEqual(t.validateCostItem(ok, TODAY), []);
  assert.ok(t.validateCostItem({ ...ok, name: ' ' }, TODAY).length);
  assert.ok(t.validateCostItem({ ...ok, amount: '-1' }, TODAY).length);
  assert.ok(t.validateCostItem({ ...ok, amount: 'abc' }, TODAY).length);
  assert.ok(t.validateCostItem({ ...ok, basis: '% of revenue', amount: '120' }, TODAY).some((e) => /100/.test(e)));
  assert.ok(t.validateCostItem({ ...ok, scope: 'product', scopeValue: '' }, TODAY).some((e) => /product/.test(e)));
  assert.ok(t.validateCostItem({ ...ok, category: 'Nope' }, TODAY).length);
  assert.ok(t.validateCostItem({ ...ok, effective: '2026-02-31' }, TODAY).length);
  assert.ok(t.validateCostItem({ ...ok, effective: '2028-01-01' }, TODAY).some((e) => /year ahead/.test(e)));
});

test('override, fee rule, shipping, invite and brain validation', () => {
  assert.deepEqual(t.validateOverride({ product: 'p', cost: '0', effective: TODAY }, TODAY), []);
  assert.ok(t.validateOverride({ product: '', cost: '5', effective: TODAY }, TODAY).length);
  assert.ok(t.validateFeeRule({ gateway: 'COD', percent: '101', fixed: '0', effective: TODAY }, TODAY).length);
  assert.deepEqual(t.validateFeeRule({ gateway: 'COD', percent: '1.5', fixed: '3', effective: TODAY }, TODAY), []);
  const base = { source: 'merchant-rule', courierConnected: false, flat: '40', perRegion: { Cairo: '30', Giza: '35' }, mode: 'flat', effective: TODAY };
  assert.deepEqual(t.validateShipping(base, TODAY), []);
  assert.ok(t.validateShipping({ ...base, source: 'courier' }, TODAY).some((e) => /Connect Bosta/.test(e)));
  assert.deepEqual(t.validateShipping({ ...base, source: 'courier', courierConnected: true }, TODAY), []);
  assert.ok(t.validateShipping({ ...base, flat: '' }, TODAY).length);
  assert.ok(t.validateShipping({ ...base, mode: 'region', perRegion: { Cairo: 'x' } }, TODAY).some((e) => /Cairo/.test(e)));
  assert.deepEqual(t.validateInvite({ email: 'new@example.test', role: 'Analyst' }, ['owner@example.test']), []);
  assert.ok(t.validateInvite({ email: 'owner@example.test', role: 'Viewer' }, ['owner@example.test']).some((e) => /already/.test(e)));
  assert.ok(t.validateInvite({ email: 'x@example.test', role: 'Owner' }, []).length);
  assert.ok(t.validateInvite({ email: 'nope', role: 'Viewer' }, []).length);
  assert.deepEqual(t.validateBrain({ targetMargin: '30', targetCostPerOrder: '180', targetRoas: '3' }), []);
  assert.equal(t.validateBrain({ targetMargin: '130', targetCostPerOrder: '-1', targetRoas: '' }).length, 3);
});
