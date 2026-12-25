import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const mod = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync('src/modules/products/unknown-reason.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(mod, mod.exports);
const r = mod.exports;

test('each reason is a sentence, and an unknown code is never shown', () => {
  assert.equal(r.reasonText('MISSING_COST'), 'Some units sold have no cost.');
  assert.equal(r.reasonText('TAX_NOT_READ'), 'The VAT of some orders is not read from Shopify yet, so this is not known.');
  assert.equal(r.reasonText('UNREADABLE_LINES', 1), '1 order line could not be read, so this is not known.');
  assert.equal(r.reasonText('UNREADABLE_LINES', 1200), '1,200 order lines could not be read, so this is not known.');
  assert.match(r.reasonText('UNREADABLE_LINES'), /^Some order lines/);
  assert.equal(r.knownPartText(2), '2 order lines could not be read, so this is only the known part.');
  assert.match(r.reasonText('RECALCULATING'), /^Being recalculated/);
  for (const x of ['SOMETHING_NEW', null, undefined]) assert.equal(r.reasonText(x), null);
  assert.deepEqual(['MISSING_COST', 'UNREADABLE_LINES', 'RECALCULATING', null].map(r.fixedByCost), [true, false, false, false]);
});

test('break-even says why in words for old and new codes', () => {
  assert.match(r.breakEvenWhy('COST_OR_REVENUE_UNKNOWN'), /known cost and known sales/);
  assert.match(r.breakEvenWhy('RECALCULATING'), /recalculated/);
  for (const x of ['SOMETHING_NEW', null]) assert.equal(r.breakEvenWhy(x), undefined);
});
