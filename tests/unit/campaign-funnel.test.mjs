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
const fake = { api: async (path) => { calls.push(path); return {}; } };
const funnelApi = load('src/modules/ads/campaign-funnel.api.ts', { '@/shared/lib/api': fake });
const retApi = load('src/modules/ads/campaign-retention.api.ts', { '@/shared/lib/api': fake });
const m = load('src/modules/ads/campaign-funnel.model.ts', {});

test('the endpoints are the backend paths', async () => {
  await funnelApi.getCampaignFunnel('s1');
  assert.equal(calls.at(-1), '/v1/stores/s1/tracking/campaign-funnel');
  await retApi.getCampaignRetention('s1');
  assert.equal(calls.at(-1), '/v1/stores/s1/customers/campaigns');
});

test('when there is no chain the reason is plain words, never a chain', () => {
  assert.equal(m.funnelReason({ state: 'READY', linkedShare: 0.9, paidSessions: 10 }), null);
  assert.match(m.funnelReason({ state: 'NO_PAID_SESSIONS', linkedShare: null, paidSessions: 0 }), /No visit from a paid ad/);
  assert.match(m.funnelReason({ state: 'TOO_FEW_LINKED', linkedShare: 0.31, paidSessions: 100 }), /31% do/);
  assert.match(m.funnelReason({ state: 'TOO_FEW_LINKED', linkedShare: null, paidSessions: 100 }), /Too few paid visits carry a campaign id,/);
  assert.match(m.funnelReason({ state: 'NOT_ENOUGH_SESSIONS', linkedShare: 0.9, paidSessions: 100 }), /enough visits/);
});

const step = (stage, status, over = {}) => ({ stage, label: stage, status, entered: 1000, moved: 120, rate: 0.12, reference: 0.3, why: null, ...over });
const chain = (steps, firstBroken, adHealthy = true) => ({ campaignId: 'c1', name: 'Winter', provider: 'META', sessions: 900, firstBroken, adHealthy, steps });

test('the first broken step is highlighted, an unknown step shows no rate and says why, and nothing unknown is 0', () => {
  const c = chain([step('AD', 'OK', { rate: 0.02, reference: 0.018 }), step('LANDING', 'OK'), step('CART', 'BROKEN'), step('CHECKOUT', 'UNKNOWN', { rate: null, reference: null, entered: null, moved: null, why: 'Only 12 carts.' }), step('PURCHASE', 'UNKNOWN', { rate: 0, why: 'Too few.' })], 'CART');
  const v = m.stepViews(c);
  assert.equal(v.find((s) => s.stage === 'CART').broken, true);
  assert.equal(v.filter((s) => s.broken).length, 1);
  assert.equal(v[0].rate, '2%');
  assert.equal(v[0].flow, '120 of 1,000 impressions clicked');
  assert.equal(v[2].flow, '120 of 1,000 moved on');
  const unknown = v.find((s) => s.stage === 'CHECKOUT');
  assert.deepEqual([unknown.rate, unknown.reference, unknown.flow, unknown.statusLabel, unknown.why], [null, null, null, 'Not enough data', 'Only 12 carts.']);
  assert.equal(v.find((s) => s.stage === 'PURCHASE').rate, null);
});

test('the headline says where it breaks, and that a healthy ad should not be cut', () => {
  assert.match(m.chainHeadline({ firstBroken: 'CHECKOUT', adHealthy: true }), /first broken step is the checkout\. The ad is fine, so cutting it would not fix this/);
  assert.match(m.chainHeadline({ firstBroken: 'LANDING', adHealthy: false }), /first broken step is the landing page\.$/);
  assert.match(m.chainHeadline({ firstBroken: 'AD', adHealthy: false }), /ad itself is the weak step/);
  assert.match(m.chainHeadline({ firstBroken: null, adHealthy: true }), /No broken step/);
  assert.equal(m.chainFor({ chains: [chain([], null)] }, 'c1').name, 'Winter');
  assert.equal(m.chainFor({ chains: [chain([], null)] }, 'zzz'), null);
});

const pt = (days, customers, repeatRate, over = {}) => ({ days, customers, repeatRate, firstOrderContributionPerCustomer: 10, repeatContributionPerCustomer: 4, contributionState: 'KNOWN', ...over });

test('retention: a campaign is found by PROVIDER:platformCampaignId; horizons under 30 matured customers show nothing', () => {
  const read = { campaigns: [{ campaign: 'META:123', customers: 80, newCustomersLast30Days: 20, newCustomersLast7Days: 5, points: [pt(30, 80, 0.12), pt(60, 29, 0.2), pt(90, 10, null)] }] };
  assert.equal(m.retentionFor(read, 'META', '123').customers, 80);
  assert.equal(m.retentionFor(read, 'TIKTOK', '123'), null);
  const rows = m.horizonRows(read.campaigns[0].points);
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].days, rows[0].customers, rows[0].repeat, rows[0].partial], [30, '80', '12%', false]);
  assert.deepEqual(m.horizonRows([pt(30, 5, 0.5)]), []);
  assert.equal(m.horizonRows([pt(30, 100, 0.1, { contributionState: 'PARTIAL' })])[0].partial, true);
  assert.equal(m.horizonRows([pt(30, 100, 0.1, { firstOrderContributionPerCustomer: null })])[0].firstOrder, null);
});
