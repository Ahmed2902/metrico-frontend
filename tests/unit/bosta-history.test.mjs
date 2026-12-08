import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
new Function('require', 'module', 'exports', ts.transpileModule(readFileSync('src/modules/couriers/bosta-history.model.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(() => { throw new Error('no imports'); }, m, m.exports);
const { describeImport } = m.exports;
const when = (iso, t) => (t ? `T(${iso})` : `D(${iso})`);
const h = (over = {}) => ({ kind: 'HISTORY', status: 'RUNNING', from: '2025-12-01', to: '2026-12-01', imported: 1200, skipped: 0, pages: 3, startedAt: 's', completedAt: null, pausedUntil: null, pauseReason: null, ...over });

test('nothing started is no view', () => {
  assert.equal(describeImport(null, when), null);
  assert.equal(describeImport(undefined, when), null);
});

test('running says how many so far, keeps polling, offers no button', () => {
  const v = describeImport(h(), when);
  assert.equal(v.title, 'Importing past shipments… 1,200 so far');
  assert.equal(v.live, true); assert.equal(v.canContinue, false);
  assert.match(describeImport(h({ kind: 'GAP' }), when).title, /Catching up on shipments since you reconnected… 1,200 so far/);
});

test('paused: the budget and the provider read differently, both with the time when known', () => {
  const b = describeImport(h({ status: 'PAUSED', pauseReason: 'BUDGET', pausedUntil: '2026-12-09T00:00:00Z' }), when);
  assert.equal(b.title, "Waiting for today's Bosta limit to reset");
  assert.match(b.detail, /continues after T\(2026-12-09T00:00:00Z\)/);
  const p = describeImport(h({ status: 'PAUSED', pauseReason: 'PROVIDER' }), when);
  assert.equal(p.title, 'Bosta is busy, retrying shortly');
  assert.equal(p.detail, '1,200 shipments imported so far.');
  assert.equal(b.live && p.live, true);
});

test('completed says what was imported and what was left out, and stops polling', () => {
  const v = describeImport(h({ status: 'COMPLETED', imported: 1, skipped: 3 }), when);
  assert.equal(v.title, 'Past shipments imported: 1 shipment');
  assert.match(v.detail, /3 shipments had no readable status and were left out, not guessed/);
  assert.equal(v.live, false); assert.equal(v.canContinue, false);
});

test('unsupported is never shown as complete and has no continue button', () => {
  const v = describeImport(h({ status: 'UNSUPPORTED', imported: 0 }), when);
  assert.equal(v.title, 'Past shipments could not be imported');
  assert.equal(v.detail, 'Bosta did not allow listing past shipments with this key. New shipments still arrive by webhook.');
  assert.doesNotMatch(v.title + v.detail, /complete|imported:/i);
  assert.equal(v.canContinue, false);
});

test('failed and stopped offer Continue and keep what was imported', () => {
  for (const status of ['FAILED', 'STOPPED']) {
    const v = describeImport(h({ status, imported: 40 }), when);
    assert.equal(v.canContinue, true);
    assert.match(v.title, /after 40 shipments/);
    assert.match(v.detail, /already imported is kept/);
    assert.equal(v.live, false);
  }
});
