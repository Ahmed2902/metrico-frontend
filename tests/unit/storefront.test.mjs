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
const api = load('src/modules/tracking/storefront.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/tracking/storefront.model.ts', { './storefront.api': api });

test('requests use the tracking routes with range, paging and filters', async () => {
  await api.getFunnel('s1', { from: '2026-11-29', to: '2026-12-05', excludeToday: true });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/tracking/funnel?from=2026-11-29&to=2026-12-05&excludeToday=true');
  await api.getFunnel('s1', { days: 7 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/tracking/funnel?days=7');
  await api.getSessions('s1', { from: '2026-11-29', to: '2026-12-05', page: 2, limit: 20, channel: 'meta', purchased: true });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/tracking/sessions?from=2026-11-29&to=2026-12-05&page=2&limit=20&channel=meta&purchased=true');
  await api.getSessions('s1', { checkoutCompleted: false });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/tracking/sessions?checkoutCompleted=false');
  await api.getSession('s1', 'a/b');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/tracking/sessions/a%2Fb');
  await api.getAttribution('s1', { days: 30, pathLimit: 20 });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/tracking/attribution?days=30&pathLimit=20');
});

test('a missing rate is Unknown, a real zero is 0%', () => {
  assert.equal(model.rateText(null), 'Unknown');
  assert.equal(model.rateText(0), '0%');
  assert.equal(model.rateText(0.0345), '3.5%');
  assert.equal(model.orUnknown(null, String), 'Unknown');
  assert.equal(model.orUnknown(0, String), '0');
});

test('funnel steps carry the share of the step before and Unknown when it is empty', () => {
  const stages = { sessions: 200, productViewSessions: 100, addToCartSessions: 20, cartViewSessions: 10, checkoutStartedSessions: 0, checkoutCompletedSessions: 0, purchaseSessions: 0 };
  const rates = { viewToCart: 0.2, cartToCheckout: 0, checkoutToPurchase: null, sessionToPurchase: 0, checkoutDropOff: null };
  const steps = model.funnelSteps(stages, rates);
  assert.deepEqual(steps.map((s) => s.value), [200, 100, 20, 0, 0]);
  assert.equal(steps[1].rate, 0.5);
  assert.equal(steps[3].rate, 0);
  assert.equal(steps[4].rate, null);
  assert.equal(model.funnelSteps({ ...stages, sessions: 0 }, rates)[1].rate, null);
});

test('how far a session got reads as one word', () => {
  const s = (stages, linked = false) => ({ stages: { productView: false, addToCart: false, checkoutStarted: false, checkoutCompleted: false, ...stages }, purchase: { linked, orderId: null } });
  assert.equal(model.reached(s({})), 'Landed');
  assert.equal(model.reached(s({ productView: true })), 'Product');
  assert.equal(model.reached(s({ addToCart: true })), 'Cart');
  assert.equal(model.reached(s({ checkoutStarted: true })), 'Checkout');
  assert.equal(model.reached(s({ checkoutCompleted: true })), 'Checkout completed');
  assert.equal(model.reached(s({}, true)), 'Purchase');
});

test('only paid Meta, TikTok and Google sources get an ad channel', () => {
  assert.equal(model.adChannel({ paid: true, provider: 'META' }), 'meta');
  assert.equal(model.adChannel({ paid: true, provider: 'INSTAGRAM' }), 'meta');
  assert.equal(model.adChannel({ paid: true, provider: 'GOOGLE' }), 'google');
  assert.equal(model.adChannel({ paid: true, provider: 'TIKTOK' }), 'tiktok');
  assert.equal(model.adChannel({ paid: false, provider: 'META' }), null);
  assert.equal(model.adChannel({ paid: null, provider: null }), null);
});

test('durations, flags and paths read as words', () => {
  assert.equal(model.duration(42), '42 s');
  assert.equal(model.duration(125), '2 min');
  assert.equal(model.flagText('MISSING_LANDING_PAGE'), 'Missing landing page');
  assert.equal(model.pathText(['Meta ads', 'Direct']), 'Meta ads → Direct');
  assert.equal(model.money(1234.5, 'EGP'), 'EGP 1,235');
});
