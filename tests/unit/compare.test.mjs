import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync('src/shared/filters/compare.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const { compareQuery, comparesWith, comparisonNoteOf } = m.exports;
const lastYear = { from: '2025-11-06', to: '2025-12-05' }, before = { from: '2026-10-07', to: '2026-11-05' };

test('what each choice asks the server for', () => {
  assert.deepEqual(compareQuery('previous'), { compare: true });
  assert.deepEqual(compareQuery('year'), { compare: true, compareWith: 'year' });
  assert.deepEqual(compareQuery('none'), { compare: false });
});

test('last year shows only when the server compared with exactly those dates', () => {
  assert.equal(comparesWith('year', lastYear, lastYear), true);
  assert.equal(comparesWith('year', lastYear, before), false);
  assert.equal(comparesWith('year', lastYear, null), false);
  assert.equal(comparesWith('year', null, lastYear), false);
  assert.equal(comparesWith('none', null, lastYear), false);
  assert.equal(comparesWith('previous', before, null), true);
});

test('the reason comes from the server, or there is none', () => {
  assert.equal(comparisonNoteOf([{ code: 'OTHER', message: 'a' }, { code: 'COMPARISON_NOT_COVERED', message: 'Not all orders.' }]), 'Not all orders.');
  assert.equal(comparisonNoteOf([]), null);
  assert.equal(comparisonNoteOf(undefined), null);
});
