import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const fakeApi = async (path, init) => { calls.push({ path, init }); return {}; };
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
const apiMod = load('src/modules/ads/creatives.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/ads/creatives.model.ts', { './creatives.api': apiMod });
const fatigue = (state, reason = null, changes = {}) => ({ fatigue: { state, reason, changes: { frequency: null, ctr: null, cpa: null, roas: null, ...changes }, magnitude: 0 } });

test('the request uses the backend path and query', async () => {
  await apiMod.getTopCreatives('s1');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/creatives/top');
  await apiMod.getTopCreatives('s1', { weeksAgo: 1, provider: 'TIKTOK', limit: 10 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/creatives/top?weeksAgo=1&provider=TIKTOK&limit=10');
  await apiMod.getTopCreatives('s1', { weeksAgo: 0 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/creatives/top?weeksAgo=0');
});

test('a fatigue tag shows only for SIGNALS; UNKNOWN keeps its reason on demand; NONE shows nothing', () => {
  assert.equal(model.showFatigueTag(fatigue('SIGNALS')), true);
  assert.equal(model.showFatigueTag(fatigue('NONE')), false);
  assert.equal(model.showFatigueTag(fatigue('UNKNOWN', 'NO_FREQUENCY')), false);
  assert.equal(model.fatigueReason(fatigue('UNKNOWN', 'NO_FREQUENCY')), 'This platform does not report frequency.');
  assert.equal(model.fatigueReason(fatigue('NONE')), null);
  assert.equal(model.fatigueReason(fatigue('SIGNALS')), null);
});

test('fatigue changes list only the symptoms the server sent', () => {
  assert.deepEqual(model.fatigueChanges(fatigue('SIGNALS', null, { frequency: 0.25, ctr: -0.3, cpa: 0.18 })), ['Frequency up 25%', 'Click-through down 30%', 'Cost per purchase up 18%']);
  assert.deepEqual(model.fatigueChanges(fatigue('UNKNOWN', 'LOW_SPEND')), []);
});

test('unknown frequency, click-through and cost per purchase read Unknown, never 0', () => {
  assert.equal(model.frequencyText(null), 'Unknown');
  assert.equal(model.ctrText(null), 'Unknown');
  assert.equal(model.costPerPurchaseText(null, 'EGP', 'EGP'), 'Unknown');
  assert.equal(model.ctrText(0.0123), '1.23%');
  assert.equal(model.frequencyText(2.5), '2.5');
  assert.equal(model.money(1234.5, 'USD', 'EGP'), 'USD 1,235');
  assert.equal(model.money(12.5, null, 'EGP'), 'EGP 12.50');
});

test('the basis decides the label and the picture falls back from thumbnail to image to nothing', () => {
  assert.equal(model.isShopifyBacked({ result: { basis: 'SHOPIFY_LAST_TOUCH_PURCHASES' } }), true);
  assert.equal(model.isShopifyBacked({ result: { basis: 'PROVIDER_REPORTED_PURCHASES' } }), false);
  assert.equal(model.picture({ creative: { thumbnailUrl: 't', imageUrl: 'i' } }), 't');
  assert.equal(model.picture({ creative: { thumbnailUrl: null, imageUrl: 'i' } }), 'i');
  assert.equal(model.picture({ creative: { thumbnailUrl: null, imageUrl: null } }), null);
  assert.equal(model.picture({ creative: null }), null);
});
