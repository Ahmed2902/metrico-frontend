import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

function client(api) {
  let invalidations = 0;
  const source = readFileSync(new URL('../../src/modules/shopify/shopify.api.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const fixture = { exports: {} };
  new Function('require', 'module', 'exports', compiled)(() => ({ api, clearApiClientReadState: () => invalidations++, plainMessage: (message, fallback) => message || fallback }), fixture, fixture.exports);
  return { sync: fixture.exports.syncAllShopifyData, invalidations: () => invalidations };
}

test('main sync imports catalog and orders and waits for order ingestion before finishing', async () => {
  const calls = [];
  let polls = 0;
  const api = async path => {
    calls.push(path);
    if (path.endsWith('/sync')) return { syncRunId: 'catalog', status: 'SUCCEEDED' };
    if (path.endsWith('/orders/backfill')) return { syncRunId: 'orders', status: 'RUNNING' };
    if (path.endsWith('/orders/backfill/orders')) return { syncRunId: 'orders', status: ++polls > 1 ? 'SUCCEEDED' : 'RUNNING' };
    throw new Error(`Unexpected request ${path}`);
  };
  const instance = client(api);
  await instance.sync('store', undefined, { pollIntervalMs: 0 });
  assert.equal(polls, 2);
  assert.ok(calls.some(path => path.endsWith('/sync')));
  assert.equal(instance.invalidations(), 1);
});

test('catalog failure still allows order import to finish and reports the failed stage', async () => {
  let ordersFinished = false;
  const instance = client(async path => {
    if (path.endsWith('/sync')) throw new Error('Catalog unavailable');
    if (path.endsWith('/orders/backfill')) return { syncRunId: 'orders', status: 'RUNNING' };
    ordersFinished = true;
    return { syncRunId: 'orders', status: 'SUCCEEDED' };
  });
  await assert.rejects(instance.sync('store', undefined, { pollIntervalMs: 0 }), /Products and inventory: Catalog unavailable/);
  assert.equal(ordersFinished, true);
  assert.equal(instance.invalidations(), 1);
});

test('failed or partial order imports never report a successful complete sync', async () => {
  for (const status of ['FAILED', 'PARTIAL']) {
    const instance = client(async path => path.endsWith('/sync')
      ? { syncRunId: 'catalog', status: 'SUCCEEDED' }
      : { syncRunId: 'orders', status, lastError: 'Order permission required' });
    await assert.rejects(instance.sync('store'), /Orders and refunds: Order permission required/);
  }
});
