import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const calls = [];
const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in stubs) return stubs[id]; throw new Error('unexpected import ' + id); }, m, m.exports);
  return m.exports;
};
const api = load('src/modules/ads/creative-reads.api.ts', { '@/shared/lib/api': { api: async (path) => { calls.push(path); return {}; } } });
const model = load('src/modules/ads/creative-reads.model.ts', {});

test('the creative reads path asks for 1 to 60 creatives', async () => {
  await api.getCreativeReads('s1');
  assert.equal(calls.at(-1), '/v1/stores/s1/creatives/reads?limit=25');
  await api.getCreativeReads('s1', 500);
  assert.equal(calls.at(-1), '/v1/stores/s1/creatives/reads?limit=60');
  await api.getCreativeReads('s1', 0);
  assert.equal(calls.at(-1), '/v1/stores/s1/creatives/reads?limit=1');
});

test('the retention curve is in seconds when the length is known and shares of the video when it is not', () => {
  const withLen = model.curveRows([{ at: 0.25, reachedRate: 0.6, atSeconds: 7.5 }, { at: 1, reachedRate: 0.1, atSeconds: 30 }]);
  assert.equal(withLen[0].where, '7.5s (25%)');
  assert.equal(withLen[0].reached, '60%');
  const noLen = model.curveRows([{ at: 0.5, reachedRate: 0.4, atSeconds: null }, { at: 1, reachedRate: null, atSeconds: null }]);
  assert.equal(noLen[0].where, '50% of the video');
  assert.equal(noLen[1].where, 'The end');
  assert.equal(noLen[1].reached, null);
});

test('the biggest drop names the seconds when known, otherwise the shares of the video', () => {
  assert.equal(model.largestDropText({ largestDrop: null }), null);
  assert.equal(model.largestDropText({ largestDrop: { stage: 'P25_TO_50', rate: 0.38, fromSeconds: 7.5, toSeconds: 15 } }), 'The biggest drop is between 7.5s and 15s: down 38%.');
  assert.equal(model.largestDropText({ largestDrop: { stage: 'P25_TO_50', rate: 0.38, fromSeconds: null, toSeconds: null } }), 'The biggest drop is between 25% to 50% of the video: down 38%.');
});

test('video: too few views shows no rates and says why; no video data says so', () => {
  assert.deepEqual(model.videoSummary(null), { kind: 'none', text: null });
  assert.equal(model.videoSummary({ state: 'INSUFFICIENT_SAMPLE', reason: 'Only 40 plays.' }).kind, 'not-enough');
  assert.equal(model.videoSummary({ state: 'INSUFFICIENT_SAMPLE', reason: null }).text, 'Not enough views to read this video yet.');
  assert.equal(model.videoSummary({ state: 'NO_VIDEO_DATA', reason: null }).kind, 'no-data');
  assert.equal(model.videoSummary({ state: 'KNOWN' }).kind, 'known');
});

test('unknown stays unknown: credited orders, age and rates are null, never 0', () => {
  assert.equal(model.creditedText(null), null);
  assert.equal(model.creditedText(0), '0 orders');
  assert.equal(model.creditedText(1), '1 order');
  assert.equal(model.ageText(null), null);
  assert.equal(model.ageText(12), '12 days old');
  assert.equal(model.rateText(null), null);
  assert.equal(model.rateText(0.123), '12.3%');
  assert.equal(model.creativeName({ name: null, title: 'Summer', media: 'IMAGE' }), 'Summer');
  assert.equal(model.creativeName({ name: null, title: null, media: 'VIDEO' }), 'Untitled video');
});

test('the fatigue hint needs frequency up and click rate down by a fifth over weeks with enough impressions; otherwise nothing', () => {
  const w = (frequency, ctr, impressions = 5000, hookRate = null) => ({ weekStart: 'x', spend: 1, impressions, plays: null, ctr, cpm: 1, frequency, hookRate, holdRate: null });
  assert.match(model.fatigueHint([w(1.5, 0.02), w(2.0, 0.017), w(2.5, 0.014), w(3, 0.012)]), /frequency up 100%.*click rate fell 40%/);
  assert.equal(model.fatigueHint([w(1.5, 0.02), w(1.6, 0.02), w(1.7, 0.019), w(1.8, 0.019)]), null);
  assert.equal(model.fatigueHint([w(1.5, 0.02, 100), w(3, 0.01, 100), w(4, 0.005, 100), w(5, 0.002, 100)]), null);
  assert.equal(model.fatigueHint([w(null, 0.02), w(2, 0.01), w(3, 0.01)]), null);
});

test('weekly rows keep unknown as null, never 0', () => {
  const rows = model.weekRows([{ weekStart: '2026-11-09', spend: 10, impressions: 100, plays: null, ctr: null, cpm: null, frequency: null, hookRate: null, holdRate: 0.5 }]);
  assert.deepEqual(rows[0], { weekStart: '2026-11-09', spend: 10, ctr: null, cpm: null, frequency: null, hook: null, hold: '50%' });
});
