import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function load(pathname) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(pathname, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('module', 'exports', code)(m, m.exports);
  return m.exports;
}
const features = load('src/shared/config/features.ts');
const ch = (() => {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync('src/shared/config/ad-channels.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)(() => features, m, m.exports);
  return m.exports;
})();
const policy = load('src/modules/analytics/launch-advertising-policy.ts');
const on = { status: 'ACTIVE' };

test('Meta and Google Ads are enabled only while connected; TikTok stays available', () => {
  assert.deepEqual(ch.adChannelsFromStore({ metaConnection: on, tiktokConnection: null, googleAdsConnection: on }), { meta: true, tiktok: true, googleAds: true });
  assert.deepEqual(ch.adChannelsFromStore({ metaConnection: null, tiktokConnection: on }), { meta: false, tiktok: true, googleAds: false });
});

test('a connection that needs reauthorization still counts; a disconnected one does not', () => {
  const f = ch.adChannelsFromStore({ metaConnection: { status: 'REAUTH_REQUIRED' }, googleAdsConnection: { status: 'DISCONNECTED' } });
  assert.equal(f.meta, true);
  assert.equal(f.googleAds, false);
});

test('with nothing connected, or an older backend without Google, only TikTok is offered', () => {
  assert.deepEqual(ch.adChannelsFromStore({}), ch.DEFAULT_AD_CHANNELS);
  assert.deepEqual(ch.adChannelsFromStore(null), ch.DEFAULT_AD_CHANNELS);
  assert.deepEqual(ch.DEFAULT_AD_CHANNELS, { meta: false, tiktok: true, googleAds: false });
});

test('the active channels follow the selected store at read time', () => {
  ch.setActiveAdChannels(ch.adChannelsFromStore({ metaConnection: on, tiktokConnection: on, googleAdsConnection: on }));
  assert.equal(ch.activeAdChannels.meta, true);
  assert.equal(ch.activeAdChannels.googleAds, true);
  assert.equal(ch.countAdChannels(ch.activeAdChannels), 3);
  ch.setActiveAdChannels(ch.adChannelsFromStore({ tiktokConnection: on }));
  assert.equal(ch.activeAdChannels.meta, false);
  assert.equal(ch.countAdChannels(ch.activeAdChannels), 1);
});

test('the launch policy shows a provider only while its channel is connected', () => {
  ch.setActiveAdChannels(ch.adChannelsFromStore({ metaConnection: on, tiktokConnection: on }));
  assert.equal(policy.isLaunchProviderVisible('META', ch.activeAdChannels), true);
  assert.equal(policy.isLaunchProviderVisible('TIKTOK', ch.activeAdChannels), true);
  assert.equal(policy.isLaunchProviderVisible('GOOGLE_ADS', ch.activeAdChannels), false);
  assert.throws(() => policy.assertLaunchProviderQuery('GOOGLE_ADS', ch.activeAdChannels), /Meta or TikTok/);
});
