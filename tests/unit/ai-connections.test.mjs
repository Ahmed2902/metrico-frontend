import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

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
const calls = [];
const a = load('src/modules/mcp/ai-connections.api.ts', { '@/shared/lib/api': { api: (path, init) => { calls.push({ path, init }); return Promise.resolve({}); } } });
const m = load('src/modules/mcp/ai-connections.model.ts', {});

test('listing and revoking use the documented routes', async () => {
  await a.getAiConnections('s1'); await a.revokeAiConnection('s1', 'c/1');
  assert.deepEqual(calls.map((c) => [c.init?.method ?? 'GET', c.path]), [['GET', '/v1/stores/s1/ai-connections'], ['DELETE', '/v1/stores/s1/ai-connections/c%2F1']]);
});

test('people, access and dates are never guessed', () => {
  assert.equal(m.personText({ isYou: true, user: { name: 'Ann', email: 'a@x.co' } }), 'Ann (a@x.co) · you');
  assert.equal(m.personText({ isYou: false, user: { name: null, email: 'o@x.co' } }), 'o@x.co');
  assert.equal(m.personText({ isYou: false, user: { name: null, email: null } }), 'Unknown person');
  assert.equal(m.scopeText(['mcp:read']), 'Read-only');
  assert.equal(m.scopeText([]), 'Unknown');
});

test('revoke words name the other person and carry the server note', () => {
  assert.match(m.revokeConfirm({ clientName: 'Cursor', isYou: false, user: { name: 'Omar', email: null } }), /Revoke Cursor for Omar\?/);
  assert.doesNotMatch(m.revokeConfirm({ clientName: 'Claude', isYou: true, user: { name: 'Ann', email: null } }), / for /);
  assert.equal(m.revokedText(15, 'Note.'), 'Revoked. Note.');
  assert.equal(m.revokedText(15, null), 'Revoked. Access it already holds stops within 15 minutes.');
});
