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
const api = load('src/modules/audit/audit.api.ts', { '@/shared/lib/api': { api: (path) => { calls.push(path); return Promise.resolve({}); } } });
const model = load('src/modules/audit/audit.model.ts', { './audit.api': {} });

test('the history asks the server with only the filters that are set', async () => {
  await api.listAudit('s1'); await api.listAudit('s1', { category: 'TEAM', actor: 'u1', limit: 50, cursor: 'c1', action: '' });
  await api.getAuditCatalogue('s1');
  assert.deepEqual(calls, ['/v1/stores/s1/audit', '/v1/stores/s1/audit?category=TEAM&actor=u1&limit=50&cursor=c1', '/v1/stores/s1/audit/catalogue']);
});

test('who did it: a system entry is Metrico or Shopify, a user without a name is a team member', () => {
  assert.equal(model.actorLabel({ kind: 'SYSTEM', userId: null, label: null }), 'Metrico');
  assert.equal(model.actorLabel({ kind: 'SYSTEM', userId: null, label: null }, 'connections.shopify_uninstalled'), 'Shopify');
  assert.equal(model.actorLabel({ kind: 'USER', userId: 'u', label: 'Ann' }), 'Ann');
  assert.equal(model.actorLabel({ kind: 'USER', userId: 'u', label: null }), 'A team member');
});

test('metadata becomes short facts, nested values are left out, and categories read as words', () => {
  assert.deepEqual(model.metadataFacts({ role: 'VIEWER', source: 'COURIER', nested: { a: 1 }, none: null }).map((f) => f.text), ['Role: viewer', 'Source: courier']);
  assert.deepEqual(model.metadataFacts(null), []);
  assert.equal(model.categoryLabel('AI'), 'AI connections');
  assert.equal(model.categoryLabel('SOMETHING_NEW'), 'Something new');
  const actions = [{ action: 'a', category: 'TEAM', label: 'A' }, { action: 'b', category: 'COSTS', label: 'B' }];
  assert.deepEqual(model.actionsFor(actions, 'TEAM').map((a) => a.action), ['a']);
  assert.equal(model.actionsFor(actions, '').length, 2);
});

test('the people in the demo history come from its own entries, each once, and never from a system entry', () => {
  const by = (kind, userId, label) => ({ actor: { kind, userId, label } });
  const first = model.peopleIn([by('USER', 'u1', 'owner@example.test'), by('SYSTEM', null, 'Metrico'), by('USER', 'u1', 'owner@example.test'), by('USER', 'u2', null)]);
  assert.deepEqual(first, [{ id: 'u1', name: 'owner@example.test' }, { id: 'u2', name: 'Unknown person' }]);
  assert.equal(model.peopleIn([by('USER', 'u1', 'owner@example.test')], first), first);
});
