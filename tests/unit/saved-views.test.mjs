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
const api = load('src/modules/saved-views/saved-views.api.ts', { '@/shared/lib/api': { api: fakeApi } });
const model = load('src/modules/saved-views/saved-views.model.ts', { './saved-views.api': api });
const p = (s) => new URLSearchParams(s);

test('requests use the saved views routes', async () => {
  await api.listSavedViews('s1', 'ADS');
  assert.equal(calls.at(-1).path, '/v1/stores/s1/saved-views?area=ADS');
  await api.createSavedView('s1', { name: 'A', area: 'ADS', visibility: 'TEAM', params: { days: '7' } });
  assert.equal(calls.at(-1).init.method, 'POST');
  assert.equal(calls.at(-1).init.body, '{"name":"A","area":"ADS","visibility":"TEAM","params":{"days":"7"}}');
  await api.updateSavedView('s1', 'v/1', { name: 'B' });
  assert.equal(calls.at(-1).path, '/v1/stores/s1/saved-views/v%2F1');
  assert.equal(calls.at(-1).init.method, 'PATCH');
  await api.deleteSavedView('s1', 'v1');
  assert.equal(calls.at(-1).init.method, 'DELETE');
});

test('a page maps to its saved-view area, with tabs choosing the area', () => {
  assert.equal(model.savedViewArea('/app', p('')), 'BUSINESS_PERFORMANCE');
  assert.equal(model.savedViewArea('/app/overview', p('')), 'BUSINESS_PERFORMANCE');
  assert.equal(model.savedViewArea('/app/money', p('')), 'MONEY');
  assert.equal(model.savedViewArea('/app/ads', p('')), 'ADS');
  assert.equal(model.savedViewArea('/app/ads', p('tab=creatives')), 'CREATIVES');
  assert.equal(model.savedViewArea('/app/products', p('tab=inventory')), 'INVENTORY');
  assert.equal(model.savedViewArea('/app/products', p('tab=ads')), 'PRODUCTS');
  assert.equal(model.savedViewArea('/app/orders', p('tab=delivery')), 'DELIVERY');
  assert.equal(model.savedViewArea('/app/orders/', p('')), 'ORDERS');
  assert.equal(model.savedViewArea('/app/reports', p('tab=quality')), 'DATA_QUALITY');
  assert.equal(model.savedViewArea('/app/reports', p('')), 'REPORTS');
  assert.equal(model.savedViewArea('/app/customers', p('')), 'CUSTOMERS');
  assert.equal(model.savedViewArea('/app/advisor', p('')), 'ADVISOR');
  assert.equal(model.savedViewArea('/app/tracking', p('')), 'TRACKING');
  assert.equal(model.savedViewArea('/app/settings', p('')), null);
  assert.equal(model.savedViewArea('/app/integrations', p('')), null);
});

test('a saved view keeps the filters: repeated keys are a list, open panels are left out', () => {
  assert.deepEqual(model.paramsFromSearch('days=14&compare=none&orderId=abc&shipmentId=s1&forecast=v'), { days: '14', compare: 'none' });
  assert.deepEqual(model.paramsFromSearch('channel=meta&channel=tiktok&days=7'), { channel: ['meta', 'tiktok'], days: '7' });
  assert.deepEqual(model.paramsFromSearch(''), {});
  assert.equal(model.paramsFromSearch('q=' + 'x'.repeat(300)).q.length, 200);
  assert.equal(model.paramsFromSearch(new URLSearchParams('days=7')).days, '7');
  const many = Array.from({ length: 60 }, (_, i) => `k${i}=1`).join('&');
  assert.equal(Object.keys(model.paramsFromSearch(many)).length, 40);
  assert.equal(model.paramsFromSearch(Array.from({ length: 40 }, () => 'a=1').join('&')).a.length, 25);
});

test('a view href adds the query, and current means the same filters', () => {
  assert.equal(model.viewHref('/app/ads', { query: 'days=7' }), '/app/ads?days=7');
  assert.equal(model.viewHref('/app/ads', { query: '' }), '/app/ads');
  assert.equal(model.isCurrent({ params: { days: '7', compare: 'none' } }, 'compare=none&days=7'), true);
  assert.equal(model.isCurrent({ params: { days: '7' } }, 'days=14'), false);
  assert.equal(model.isCurrent({ params: { days: 7 } }, 'days=7'), true);
  assert.equal(model.isCurrent({ params: { c: ['a', 'b'] } }, 'c=a&c=b'), true);
});

test('a name is 1 to 80 characters after trimming', () => {
  assert.deepEqual(model.validateName('  Last week  '), { ok: true, name: 'Last week' });
  assert.equal(model.validateName('   ').ok, false);
  assert.equal(model.validateName('x'.repeat(81)).ok, false);
  assert.equal(model.validateName('x'.repeat(80)).ok, true);
});

test('error codes are recognised', () => {
  assert.equal(api.isNameTaken({ code: 'SAVED_VIEW_NAME_TAKEN' }), true);
  assert.equal(api.isLimit({ code: 'SAVED_VIEW_LIMIT' }), true);
  assert.equal(api.isForbidden({ code: 'SAVED_VIEW_FORBIDDEN' }), true);
  assert.equal(api.isForbidden({ status: 403 }), true);
  assert.equal(api.isGone({ status: 404 }), true);
  assert.equal(api.isNameTaken(new Error('x')), false);
});
