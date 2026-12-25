import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const load = (p, deps = {}) => { const m = { exports: {} }; new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText)((id) => { if (id in deps) return deps[id]; throw new Error('unexpected import ' + id); }, m, m.exports); return m.exports; };
const { platformStatus, channelAmount, channelRows, totalAmount, amountText } = load('src/modules/money/ad-channels.model.ts', { '@/modules/business-performance/ad-freshness.model': load('src/modules/business-performance/ad-freshness.model.ts') });

const line = (amount, over = {}) => ({ amount, knownAmount: amount ?? 0, state: amount === null ? 'UNKNOWN' : 'KNOWN', coverage: null, sources: [], notes: [], ...over });
const integ = (provider, over = {}) => ({ provider, connectionStatus: 'ACTIVE', freshness: 'FRESH', lastSuccessAt: 'x', suppressRecommendations: false, bytesToday: 0, alerts: [], ...over });
const health = (...i) => ({ day: 'd', integrations: i, supabase: {}, alertCount: 0 });
const st = (health_, l = line(10), q = []) => platformStatus('META', health_, l, q).state;

test('a platform with no integration is Not connected; unreadable health is Unknown, never Connected', () => {
  assert.equal(st(health(integ('SHOPIFY'))), 'NOT_CONNECTED');
  assert.equal(st(null), 'UNKNOWN');
  assert.equal(st(health(integ('META'))), 'CONNECTED');
});

test('connection problems: renewal and removal are Not connected, with different words', () => {
  const a = platformStatus('META', health(integ('META', { connectionStatus: 'REAUTH_REQUIRED' })), line(1), []);
  const b = platformStatus('META', health(integ('META', { connectionStatus: 'UNINSTALLED' })), line(1), []);
  assert.equal(a.state, 'NOT_CONNECTED'); assert.equal(b.state, 'NOT_CONNECTED');
  assert.match(a.detail, /renewed/); assert.match(b.detail, /removed/);
});

test('freshness: never synced is Unknown, stale is Stale', () => {
  assert.equal(st(health(integ('META', { freshness: 'NEVER_SYNCED' }))), 'UNKNOWN');
  assert.equal(st(health(integ('META', { freshness: 'STALE' }))), 'STALE');
});

test('partial: a paused budget or a partly known line', () => {
  assert.equal(st(health(integ('META', { alerts: ['BUDGET_PAUSED'] }))), 'PARTIAL');
  assert.equal(st(health(integ('META')), line(null, { state: 'PARTIAL', knownAmount: 5, notes: ['1 account left out'] })), 'PARTIAL');
  assert.equal(platformStatus('META', health(integ('META')), line(null, { state: 'PARTIAL', knownAmount: 5, notes: ['1 account left out'] }), []).detail, '1 account left out');
});

test('unsupported: the plan reads one channel and this one is unknown; unknown otherwise', () => {
  const q = [{ code: 'AD_SPEND_UNAVAILABLE', severity: 'WARNING', message: 'm' }];
  assert.equal(st(health(integ('META')), line(null), q), 'UNSUPPORTED');
  assert.equal(st(health(integ('META')), line(10), q), 'CONNECTED');
  assert.equal(st(health(integ('META')), line(null), []), 'UNKNOWN');
});

test('amounts: Not connected is never 0, a known part is At least, Unknown stays Unknown', () => {
  assert.deepEqual(channelAmount('NOT_CONNECTED', line(0)), { kind: 'not-connected' });
  assert.deepEqual(channelAmount('UNSUPPORTED', line(5)), { kind: 'unknown' });
  assert.deepEqual(channelAmount('CONNECTED', line(0)), { kind: 'number', value: 0, atLeast: false });
  assert.deepEqual(channelAmount('PARTIAL', line(null, { state: 'PARTIAL', knownAmount: 7 })), { kind: 'number', value: 7, atLeast: true });
  assert.deepEqual(channelAmount('UNKNOWN', line(null)), { kind: 'unknown' });
  assert.equal(amountText({ kind: 'number', value: 1234.5, atLeast: true }, 'EGP'), 'At least EGP 1,234.5');
  assert.equal(amountText({ kind: 'not-connected' }, 'EGP'), 'Not connected');
  assert.equal(amountText({ kind: 'unknown' }, 'EGP'), 'Unknown');
});

test('rows: every channel in a fixed order with its limit; the no-channel note is not repeated per row', () => {
  const s = { adSpend: { ...line(0, { notes: ['NO_AD_CHANNEL_CONNECTED'] }), byChannel: { META: line(0, { notes: ['NO_AD_CHANNEL_CONNECTED'] }), TIKTOK: line(0), GOOGLE_ADS: line(0) } } };
  const rows = channelRows(s, health(integ('SHOPIFY')), []);
  assert.deepEqual(rows.map((r) => r.name), ['Meta', 'TikTok', 'Google Ads']);
  assert.match(rows[0].limit, /Meta data can be limited/);
  assert.equal(rows[1].limit, undefined);
  assert.deepEqual(rows[0].notes, []);
  assert.deepEqual(totalAmount(s), { kind: 'number', value: 0, atLeast: false });
});

test('the statement says whether a channel has an account: Not connected holds even when sync health could not be read', () => {
  const l = (connection, over = {}) => ({ ...line(0), connection, ...over });
  assert.equal(platformStatus('META', null, l('NOT_CONNECTED'), []).state, 'NOT_CONNECTED');
  assert.equal(platformStatus('META', null, l('CONNECTED'), []).state, 'UNKNOWN');
  assert.equal(platformStatus('META', health(integ('META')), l('NOT_CONNECTED'), []).state, 'NOT_CONNECTED');
  assert.equal(platformStatus('META', health(integ('SHOPIFY')), l('CONNECTED'), []).state, 'UNKNOWN');
  assert.equal(platformStatus('META', health(integ('SHOPIFY')), l('UNKNOWN'), []).state, 'NOT_CONNECTED');
  assert.equal(platformStatus('META', health(integ('META', { connectionStatus: 'REAUTH_REQUIRED' })), l('NOT_CONNECTED'), []).detail, 'The connection needs to be renewed in Integrations.');
  // Connected with a real zero is "no spend", not "Not connected".
  const connectedZero = platformStatus('META', health(integ('META')), l('CONNECTED'), []);
  assert.equal(connectedZero.state, 'CONNECTED');
  assert.deepEqual(channelAmount(connectedZero.state, l('CONNECTED')), { kind: 'number', value: 0, atLeast: false });
});

test('a removed channel keeps the spend it had, and a stopped one says the last day read', () => {
  const gone = [{ code: 'AD_CHANNEL_DISCONNECTED', provider: 'META', date: '2026-12-13', message: 'Meta is disconnected, up to 2026-12-13.' }];
  const s = platformStatus('META', health(integ('SHOPIFY')), line(60, { connection: 'NOT_CONNECTED' }), gone);
  assert.deepEqual(s, { state: 'NOT_CONNECTED', detail: 'Meta is disconnected, up to Dec 13.' });
  assert.deepEqual(channelAmount('NOT_CONNECTED', line(60)), { kind: 'number', value: 60, atLeast: false });
  assert.deepEqual(channelAmount('NOT_CONNECTED', line(0)), { kind: 'not-connected' });
  // One of its accounts is in another currency: the known part still belongs in the rows.
  assert.deepEqual(channelAmount('NOT_CONNECTED', line(null, { knownAmount: 40, state: 'PARTIAL' })), { kind: 'number', value: 40, atLeast: true });
  const stopped = [{ code: 'AD_SPEND_STOPPED', provider: 'TIKTOK', date: '2026-12-14', message: 'x' }];
  assert.equal(platformStatus('TIKTOK', health(integ('TIKTOK')), line(null), stopped).state, 'STALE');
  assert.equal(platformStatus('META', health(integ('META')), line(10), stopped).state, 'CONNECTED');
});
