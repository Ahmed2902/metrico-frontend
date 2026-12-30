import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const m = { exports: {} };
new Function('module', 'exports', 'require', ts.transpileModule(readFileSync('src/modules/connections/demo-sources.model.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports, () => ({}));
const { demoSourceState } = m.exports;
const row = (over) => ({ provider: 'META', connectionStatus: 'ACTIVE', freshness: 'FRESH', lastSuccessAt: '2026-12-30T08:00:00.000Z', suppressRecommendations: false, bytesToday: 0, alerts: [], ...over });

test('a demo source says what the demo store sync health says, and one that is not listed is not connected', () => {
  const fresh = demoSourceState({ integrations: [row()] }, 'META');
  assert.deepEqual([fresh.connected, fresh.badges.map((b) => b.label), fresh.lastSync, fresh.problem], [true, ['Connected'], '2026-12-30T08:00:00.000Z', null]);
  const stale = demoSourceState({ integrations: [row({ freshness: 'STALE' })] }, 'META');
  assert.deepEqual(stale.badges.map((b) => b.label), ['Needs attention']);
  assert.match(stale.problem, /more than a day old/);
  assert.equal(demoSourceState({ integrations: [row({ connectionStatus: 'REAUTH_REQUIRED' })] }, 'META').badges[0].label, 'Reconnect needed');
  assert.equal(demoSourceState({ integrations: [row({ freshness: 'NEVER_SYNCED', lastSuccessAt: null })] }, 'META').lastSync, null);
  const none = demoSourceState({ integrations: [row()] }, 'TIKTOK');
  assert.deepEqual([none.connected, none.badges.map((b) => b.label), none.lastSync], [false, ['Not connected'], null]);
});
