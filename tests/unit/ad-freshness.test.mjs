import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const m = { exports: {} };
new Function('module', 'exports', ts.transpileModule(readFileSync('src/modules/business-performance/ad-freshness.model.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(m, m.exports);
const { adFreshness, itemText, dayText } = m.exports;
const range = { from: '2026-12-01', to: '2026-12-25', timezone: 'UTC' };
const item = (code, provider, date, message = `x ${date}.`) => ({ code, severity: 'INFO', message, provider, date });

test('a store that does not check it gets nothing, whatever else it sends', () => {
  const dataQuality = [item('AD_SPEND_NOT_READ_YET', 'META', '2026-12-23')];
  assert.equal(adFreshness({ range, dataQuality }), undefined);
  assert.equal(adFreshness({ range, dataQuality, adChannels: null }), undefined);
  assert.deepEqual(adFreshness({ range, dataQuality: [], adChannels: [] }), { note: null, warnings: [], stopped: false, knownThrough: null });
});

test('one day for every channel is said once; different days name the channel, and the earliest one counts', () => {
  const read = (...dates) => adFreshness({ range, adChannels: [], dataQuality: dates.map((d, i) => item('AD_SPEND_NOT_READ_YET', ['META', 'TIKTOK'][i], d)) });
  assert.equal(read('2026-12-23', '2026-12-23').note, 'Ad spend known up to Dec 23');
  const two = read('2026-12-24', '2026-12-22');
  assert.equal(two.note, 'Ad spend known up to Dec 24 for Meta, Dec 22 for TikTok');
  assert.equal(two.knownThrough, '2026-12-22');
});

test('a stopped channel makes days unknown, a disconnected one does not; both keep the server sentence with a readable date', () => {
  const f = adFreshness({ range, adChannels: [], dataQuality: [item('AD_CHANNEL_DISCONNECTED', 'TIKTOK', '2025-12-30', 'TikTok is disconnected, up to 2025-12-30.'), item('AD_SPEND_STOPPED', 'META', '2026-12-14', 'Meta spend was last read for 2026-12-14.')] });
  assert.deepEqual(f.warnings, ['Meta spend was last read for Dec 14.', 'TikTok is disconnected, up to Dec 30, 2025.']);
  assert.equal(f.stopped, true);
  assert.equal(f.knownThrough, null);
  assert.equal(adFreshness({ range, adChannels: [], dataQuality: [item('AD_CHANNEL_DISCONNECTED', 'TIKTOK', '2026-12-13')] }).stopped, false);
  assert.equal(itemText({ code: 'AD_SPEND_STOPPED', message: 'Never read.', provider: 'META', date: null }, '2026-12-25'), 'Never read.');
  assert.equal(dayText('soon', '2026-12-25'), 'an unknown day');
});

test('a server sentence does not call a missing figure Unknown: the page shows a dash', () => {
  assert.equal(itemText({ message: 'Meta is connected, but its spend was never read, so it is Unknown, not zero.' }, '2026-12-25'), 'Meta is connected, but its spend was never read.');
  assert.equal(itemText({ message: 'Spend is Unknown for one day, so check it.' }, '2026-12-25'), 'Spend is Unknown for one day, so check it.');
});
