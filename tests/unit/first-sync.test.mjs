import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, stubs = {}) => {
  const m = { exports: {} };
  new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText)((n) => stubs[n] ?? {}, m, m.exports);
  return m.exports;
};
const sync = load('src/modules/sync/first-sync.model.ts');
const support = load('src/shared/lib/support.ts');

const NOW = Date.parse('2026-12-10T12:00:00Z');
const minutesAgo = (n) => new Date(NOW - n * 60_000).toISOString();
const status = (over = {}, conn = {}) => ({
  store: { id: 's', name: 'S', myshopifyDomain: 's.myshopify.com', currencyCode: 'USD', ianaTimezone: 'UTC' },
  connection: { status: 'ACTIVE', scopes: [], apiVersion: 'x', installedAt: minutesAgo(5), uninstalledAt: null, lastSyncedAt: null, lastReconciledAt: null, nextReconciliationAt: null, reconciliationIntervalMinutes: 60, ...conn },
  counts: { products: 0, variants: 0, inventoryLevels: 0, locations: 0, orders: 0 },
  orderHistory: null, reconciliation: null, ...over,
});
const run = (st, over = {}) => ({ id: 'r', status: 'RUNNING', recordsRead: 0, recordsWritten: 0, startedAt: minutesAgo(2), finishedAt: null, lastError: null, ...st, ...over });

test('nothing to say without an active connection, or once the history import has succeeded', () => {
  assert.equal(sync.firstSyncNotice(null, NOW), null);
  assert.equal(sync.firstSyncNotice(status({ connection: null }), NOW), null);
  assert.equal(sync.firstSyncNotice(status({}, { status: 'REAUTH_REQUIRED' }), NOW), null);
  assert.equal(sync.firstSyncNotice(status({ orderHistory: run({ status: 'SUCCEEDED', finishedAt: minutesAgo(1) }) }, { lastSyncedAt: minutesAgo(1) }), NOW), null);
});

test('a store that has not been read yet says it is starting, then slow after half an hour with a way to retry', () => {
  const a = sync.firstSyncNotice(status(), NOW);
  assert.equal(a.kind, 'starting');
  assert.equal(a.retry, null);
  assert.equal(a.working, true);
  const b = sync.firstSyncNotice(status({}, { installedAt: minutesAgo(45) }), NOW);
  assert.equal(b.kind, 'slow');
  assert.equal(b.retry, 'catalog');
});

test('a running history import shows the orders so far, and says it is slow only after half an hour', () => {
  const a = sync.firstSyncNotice(status({ orderHistory: run({}), counts: { products: 3, variants: 3, inventoryLevels: 3, locations: 1, orders: 1204 } }, { lastSyncedAt: minutesAgo(1) }), NOW);
  assert.equal(a.kind, 'importing');
  assert.match(a.detail, /1,204 orders so far/);
  assert.match(a.detail, /partial/);
  const none = sync.firstSyncNotice(status({ orderHistory: run({}) }, { lastSyncedAt: minutesAgo(1) }), NOW);
  assert.doesNotMatch(none.detail, /so far/);
  const slow = sync.firstSyncNotice(status({ orderHistory: run({ startedAt: minutesAgo(40) }) }, { lastSyncedAt: minutesAgo(1) }), NOW);
  assert.equal(slow.kind, 'slow');
  assert.equal(slow.retry, 'history');
  // No start time means the age is unknown, so it is never called slow.
  assert.equal(sync.firstSyncNotice(status({ orderHistory: run({ startedAt: null }) }, { lastSyncedAt: minutesAgo(1) }), NOW).kind, 'importing');
});

test('a failed or partial history import says so plainly, offers a retry, and never shows the raw error', () => {
  const failed = sync.firstSyncNotice(status({ orderHistory: run({ status: 'FAILED', finishedAt: minutesAgo(1), lastError: 'ECONNRESET at shopify.bulk.poll {"code":500}' }) }, { lastSyncedAt: minutesAgo(10) }), NOW);
  assert.equal(failed.kind, 'failed');
  assert.equal(failed.retry, 'history');
  assert.equal(failed.working, false);
  assert.doesNotMatch(JSON.stringify(failed), /ECONNRESET|500/);
  const partial = sync.firstSyncNotice(status({ orderHistory: run({ status: 'PARTIAL', finishedAt: minutesAgo(1) }) }, { lastSyncedAt: minutesAgo(10) }), NOW);
  assert.equal(partial.kind, 'partial');
});

test('a catalogue that is in with no orders and no history import offers to start it', () => {
  const n = sync.firstSyncNotice(status({}, { lastSyncedAt: minutesAgo(10) }), NOW);
  assert.equal(n.kind, 'history-missing');
  assert.equal(n.retry, 'history');
});

test('no history import recorded but orders already in Metrico is only said, with no button', () => {
  const n = sync.firstSyncNotice(status({ counts: { products: 3, variants: 3, inventoryLevels: 3, locations: 1, orders: 250 } }, { lastSyncedAt: minutesAgo(10) }), NOW);
  assert.equal(n.kind, 'history-unrecorded');
  assert.equal(n.retry, null);
  assert.equal(n.working, false);
  assert.match(n.detail, /250 orders are in Metrico/);
});

test('the support link is a mail to the configured address, or the Contact page when there is none', () => {
  assert.equal(support.supportHref('Help', ['a'], null), '/contact');
  const h = support.supportHref('Metrico import help', ['Store: s.myshopify.com', 'What I see: x'], 'help@example.com');
  assert.ok(h.startsWith('mailto:help@example.com?subject=Metrico%20import%20help&body='));
  assert.ok(h.includes('Store%3A%20s.myshopify.com'));
});
