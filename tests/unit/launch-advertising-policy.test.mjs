import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertLaunchProviderQuery, isLaunchProviderVisible, launchAdvertisingResponse, readLaunchScopedReport } from '../../src/modules/analytics/launch-advertising-policy.ts';

const launch = { googleAds: false, tiktok: true };
const enabled = { googleAds: true, tiktok: true };
const cleanScope = () => ({ accounts: [{ id: 'meta', provider: 'META' }, { id: 'tiktok', provider: 'TIKTOK' }], filters: { provider: 'ALL' } });

test('explicit Meta/TikTok reads remain available and withheld Google queries are rejected', () => {
  for (const provider of ['ALL', 'META', 'TIKTOK', undefined]) assert.doesNotThrow(() => assertLaunchProviderQuery(provider, launch));
  assert.throws(() => assertLaunchProviderQuery('GOOGLE_ADS', launch), /Choose Meta or TikTok/);
  assert.doesNotThrow(() => assertLaunchProviderQuery('GOOGLE_ADS', enabled));
});

test('clean ALL evidence and its totals are returned without recomputing accounting', () => {
  const report = { ...cleanScope(), blendedEconomics: { current: { compatiblePaidSpend: 120, contributionAfterAdvertising: 180 } } };
  assert.equal(launchAdvertisingResponse(report, launch), report);
});

for (const field of ['accounts', 'providerEvidence', 'accountEvidence', 'recommendations', 'items']) {
  test(`hidden Google evidence in ${field} withholds the entire mixed report`, () => {
    const google = { provider: 'GOOGLE_ADS', current: { spend: 80 } };
    const row = field === 'accountEvidence' ? { account: google } : field === 'recommendations' ? { evidence: { byProvider: [google] } } : field === 'items' ? { entity: { account: google } } : google;
    const report = { ...cleanScope(), [field]: [row], blendedEconomics: { current: { compatiblePaidSpend: 200 } } };
    assert.throws(() => launchAdvertisingResponse(report, launch), /combined scope includes a channel/);
    assert.equal(report.blendedEconomics.current.compatiblePaidSpend, 200);
    assert.equal(launchAdvertisingResponse(report, enabled), report);
  });
}

test('diagnostic-only hidden provider warnings are removed without mutating the source', () => {
  const report = { ...cleanScope(), dataQuality: { confidence: 'LOW', items: [{ provider: 'GOOGLE_ADS', code: 'STALE' }, { provider: 'META', code: 'MISSING' }, { code: 'SHOPIFY_STALE' }] } };
  const visible = launchAdvertisingResponse(report, launch);
  assert.deepEqual(visible.dataQuality.items.map(item => item.code), ['MISSING', 'SHOPIFY_STALE']);
  assert.equal(report.dataQuality.items.length, 3);
  assert.equal(visible.dataQuality.confidence, 'LOW');
});

test('untagged product decisions and paginated reports are not loaded from a contaminated ALL scope', async () => {
  let reportCalls = 0;
  await assert.rejects(readLaunchScopedReport(
    async () => ({ accounts: [{ provider: 'META' }, { provider: 'GOOGLE_ADS' }] }),
    async () => { reportCalls += 1; return { recommendations: [{ evidence: { mappedPaidSpend: 200 } }], pagination: { total: 30 } }; },
    launch,
  ), /Choose Meta or TikTok/);
  assert.equal(reportCalls, 0);
});

test('enabled-only scopes preserve untagged decisions, totals, pagination and missing evidence', async () => {
  const report = { recommendations: [{ evidence: { mappedPaidSpend: null } }], summary: { compatiblePaidSpend: null }, pagination: { total: 30 } };
  const result = await readLaunchScopedReport(async () => cleanScope(), async () => report, launch);
  assert.equal(result, report);
});

test('a missing scope response fails closed before loading decisions', async () => {
  let reportCalls = 0;
  await assert.rejects(readLaunchScopedReport(async () => ({}), async () => { reportCalls += 1; return {}; }, launch), /could not be verified/);
  assert.equal(reportCalls, 0);
});

test('disabled TikTok is protected by the same policy and Shopify remains visible', () => {
  const metaOnly = { googleAds: false, tiktok: false };
  assert.equal(isLaunchProviderVisible('SHOPIFY', metaOnly), true);
  assert.equal(isLaunchProviderVisible('META', metaOnly), true);
  assert.equal(isLaunchProviderVisible('TIKTOK', metaOnly), false);
  assert.throws(() => launchAdvertisingResponse(cleanScope(), metaOnly), /Choose Meta in the provider selector/);
});

test('merchant text containing a platform name is not mistaken for provider evidence', () => {
  const report = { ...cleanScope(), product: { title: 'Google Blue Tee' } };
  assert.equal(launchAdvertisingResponse(report, launch), report);
});
