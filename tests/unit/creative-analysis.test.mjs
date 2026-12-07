import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const fakeApi = async (path) => { calls.push(path); return {}; };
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
const api = load('src/modules/ads/creative-analysis.api.ts', { '@/shared/lib/api': { api: fakeApi }, './creatives.api': {} });
const model = load('src/modules/ads/creative-analysis.model.ts', { './creative-analysis.api': api });

test('requests use the analysis routes with days or a range, provider, media type and limit', async () => {
  await api.getCreativeAnalysis('s1', { days: 14, provider: 'META', mediaType: 'VIDEO', limit: 25 });
  assert.equal(calls.at(-1), '/v1/stores/s1/creatives/analysis?days=14&provider=META&mediaType=VIDEO&limit=25');
  await api.getCreativeAnalysis('s1', { from: '2026-11-01', to: '2026-11-14', days: 30 });
  assert.equal(calls.at(-1), '/v1/stores/s1/creatives/analysis?from=2026-11-01&to=2026-11-14');
  await api.getCreativeAnalysisItem('s1', 'ad/1', { days: 7 });
  assert.equal(calls.at(-1), '/v1/stores/s1/creatives/analysis/ad%2F1?days=7');
});

test('a missing number reads Unknown and a real zero reads 0', () => {
  assert.equal(model.rate(null), 'Unknown');
  assert.equal(model.rate(0), '0%');
  assert.equal(model.rate(0.2345), '23.5%');
  assert.equal(model.count(null), 'Unknown');
  assert.equal(model.count(0), '0');
  assert.equal(model.amount(null, 'EGP'), 'Unknown');
  assert.equal(model.amount(12.5, 'EGP'), 'EGP 12.50');
  assert.equal(model.amount(1500, 'EGP'), 'EGP 1,500');
  assert.equal(model.seconds(null), 'Unknown');
  assert.equal(model.seconds(7.25), '7.3 s');
});

test('a change is in points and absent when either period had no rate', () => {
  assert.equal(model.pointsChange(null), null);
  assert.equal(model.pointsChange(0.012), '+1.2 points');
  assert.equal(model.pointsChange(-0.03), '−3 points');
  assert.equal(model.pointsChange(0), '0 points');
});

test('comparison is only ever against the account median', () => {
  assert.equal(model.versusMedian(null, 0.2), null);
  assert.equal(model.versusMedian(0.2, null), null);
  assert.match(model.versusMedian(0.3, 0.2), /above/);
  assert.match(model.versusMedian(0.1, 0.2), /below/);
  const list = [{ provider: 'META', mediaType: 'VIDEO', peers: 4 }, { provider: 'TIKTOK', mediaType: 'VIDEO', peers: 3 }];
  assert.equal(model.benchmarkFor(list, { provider: 'TIKTOK', mediaType: 'VIDEO' }).peers, 3);
  assert.equal(model.benchmarkFor(list, { provider: 'META', mediaType: 'IMAGE' }), null);
});

test('retention keeps unreported points as null so each reads Unknown', () => {
  const pts = model.retentionPoints({ retention: { p25: 0.5, p50: 0.3, p75: 0.2, p95: null, p100: 0.1 } });
  assert.deepEqual(pts.map((p) => p[2]), [0.5, 0.3, 0.2, null, 0.1]);
});

test('evidence shows the value beside the median', () => {
  assert.equal(model.evidenceText({ value: 0.1, benchmark: 0.2, unit: 'RATE' }, 'EGP'), '10% (your median 20%)');
  assert.equal(model.evidenceText({ value: 40, benchmark: 55, unit: 'CURRENCY' }, 'EGP'), 'EGP 40.00 (your median EGP 55.00)');
});

test('Google video is measured against impressions, Meta and TikTok against plays', () => {
  assert.equal(model.isImpressionBased({ retentionBase: 'IMPRESSIONS' }), true);
  assert.equal(model.isImpressionBased({ retentionBase: 'PLAYS' }), false);
  assert.equal(model.isImpressionBased({}), false);
  assert.match(model.retentionTitle({ retentionBase: 'IMPRESSIONS' }), /impressions/);
  assert.match(model.retentionTitle({ retentionBase: 'PLAYS' }), /plays/);
});
