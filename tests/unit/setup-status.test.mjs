import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(p, stubs = {}) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => { if (id in stubs) return stubs[id]; throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
}
const calls = [];
const api = load('src/modules/home/setup-status.api.ts', { '@/shared/lib/api': { api: (path, init) => { calls.push({ path, init }); return Promise.resolve({}); } } });
const view = load('src/modules/home/setup-checklist.model.ts');
const model = load('src/modules/home/setup-status.model.ts', { './setup-status.api': {}, './setup-checklist.model': view });

test('setup calls use the documented routes', async () => {
  await api.getSetup('s1'); await api.skipSetupStep('s1', 'payment_fees'); await api.unskipSetupStep('s1', 'payment_fees');
  assert.deepEqual(calls.map((c) => [c.init?.method ?? 'GET', c.path]), [['GET', '/v1/stores/s1/setup'], ['POST', '/v1/stores/s1/setup/steps/payment_fees/skip'], ['DELETE', '/v1/stores/s1/setup/steps/payment_fees/skip']]);
});

const s = (id, status, over = {}) => ({ id, title: id, description: 'D.', required: true, skippable: true, target: 'brain', status, reason: null, progress: null, ...over });

test('a waiting step is shown with its reason and is never done', () => {
  const v = model.stepView(s('payment_fees', 'WAITING', { reason: 'No orders yet.' }), true);
  assert.equal(v.status, 'waiting');
  assert.equal(v.detail, 'D. No orders yet.');
  assert.equal(v.canSkip, true);
});

test('skip is offered only to roles that may, only for steps that can be skipped', () => {
  assert.equal(model.stepView(s('first_sync', 'TODO', { skippable: false }), true).canSkip, false);
  assert.equal(model.stepView(s('x', 'TODO'), false).canSkip, false);
  assert.equal(model.stepView(s('x', 'DONE'), true).canSkip, false);
  assert.equal(model.stepView(s('x', 'SKIPPED'), true).canSkip, true);
});

test('targets map to screens, an unknown target falls back, optional means not required, progress reads 1 of 2', () => {
  assert.equal(model.stepView(s('x', 'TODO', { target: 'connections.courier' }), true).href, '/app/integrations#bosta');
  assert.equal(model.stepView(s('x', 'TODO', { target: 'settings.payment-fees' }), true).href, '/app/settings?tab=costs');
  assert.equal(model.stepView(s('x', 'TODO', { target: 'brand-new' }), true).href, '/app/integrations');
  assert.equal(model.stepView(s('courier', 'TODO', { required: false }), true).optional, true);
  assert.equal(model.progressText({ have: 1, total: 2 }), '1 of 2');
  assert.equal(model.progressText(null), undefined);
  assert.equal(model.progressText({ have: 0, total: 0 }), undefined);
});

test('progress ignores skipped steps, waiting is not done, and complete means nothing is left to do or wait for', () => {
  const steps = [{ status: 'done' }, { status: 'skipped' }, { status: 'waiting' }, { status: 'todo' }];
  const p = view.summarize(steps);
  assert.deepEqual([p.done, p.skipped, p.total, p.complete], [1, 1, 4, false]);
  assert.equal(Math.round(p.fraction * 100), 33);
  assert.equal(view.summarize([{ status: 'done' }, { status: 'skipped' }]).complete, true);
});
