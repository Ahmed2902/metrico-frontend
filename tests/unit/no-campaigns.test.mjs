import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/* A connected ad channel with no campaigns is said in one sentence; what is not read, or not connected, is not called empty. */
const m = { exports: {} };
new Function('require', 'module', 'exports', ts.transpileModule(readFileSync('src/modules/ads/no-campaigns.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)(() => ({}), m, m.exports);
const { noCampaigns } = m.exports;
const ch = (provider, displayLabel, connected = true) => ({ provider, displayLabel, connected });
const meta = ch('META', 'Meta'), tiktok = ch('TIKTOK', 'TikTok'), google = ch('GOOGLE_ADS', 'Google Ads'), off = ch('GOOGLE_ADS', 'Google Ads', false);

test('one, two and three empty channels', () => {
  assert.deepEqual(noCampaigns([meta, tiktok, off], { TIKTOK: 3 }), { text: 'Meta is connected. It has no campaigns yet.', all: false });
  assert.deepEqual(noCampaigns([meta, tiktok, off], {}), { text: 'Meta and TikTok are connected. They have no campaigns yet.', all: true });
  assert.equal(noCampaigns([meta, tiktok, google], {}).text, 'Meta, TikTok and Google Ads are connected. They have no campaigns yet.');
});
test('nothing is said when each has a campaign, none is connected, or the campaigns could not be read', () => {
  assert.equal(noCampaigns([meta, tiktok], { META: 1, TIKTOK: 2 }), null);
  assert.equal(noCampaigns([off], {}), null);
  assert.equal(noCampaigns([meta], null), null);
});
