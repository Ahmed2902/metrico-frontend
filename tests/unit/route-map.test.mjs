import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

function load(p) {
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)((id) => (id.endsWith('store-time') ? load('src/shared/lib/store-time.ts') : id.endsWith('shared-filters') ? load('src/shared/filters/shared-filters.ts') : require_(id)), m, m.exports);
  return m.exports;
}
const require_ = () => { throw new Error('unexpected import'); };
const map = load('src/modules/shell/route-map.ts');
const filters = load('src/shared/filters/shared-filters.ts');
const time = load('src/shared/lib/store-time.ts');

function pages(dir, base = '/app') {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...pages(full, `${base}/${name}`));
    else if (name === 'page.tsx') out.push({ route: base, file: full });
  }
  return out;
}
const all = pages('src/app/app');

test('the menu has the eleven areas in the agreed order', () => {
  assert.deepEqual(map.AREAS.map((a) => a.label), ['Home', 'Advisor', 'Brain', 'Ads', 'Business', 'Finance', 'Tracking', 'Orders', 'Reports', 'Connections', 'Settings']);
});

test('every /app page is either a real route or a legacy redirect, and each lives in the map', () => {
  assert.ok(all.length > 60);
  for (const { route, file } of all) {
    const source = readFileSync(file, 'utf8');
    const redirect = /redirectWorkspace\(\s*(?:"([^"]+)"|`([^`]+)`)/.exec(source) ?? /redirect\("([^"]+)"\)/.exec(source);
    if (redirect) {
      const tab = /tab:\s*"(\w+)"/.exec(source)?.[1];
      const view = /view:\s*"(\w+)"/.exec(source)?.[1];
      const extras = source.slice(source.indexOf('redirectWorkspace('));
      const product = /\{[^}]*\bproductId\b[^}]*\}/.test(extras);
      const order = /\{[^}]*\borderId\b[^}]*\}/.test(extras);
      const session = /\{[^}]*\bsessionId\b[^}]*\}/.test(extras);
      const target = (redirect[1] ?? redirect[2]).replace(/\$\{(\w+)\}/g, (_, n) => `[${n}]`) + (tab ? `?tab=${tab}${view ? `&view=${view}` : ''}${product ? '&productId=[productId]' : ''}${session ? '&sessionId=[sessionId]' : ''}` : product ? '?productId=[productId]' : order ? '?orderId=[orderId]' : '');
      assert.ok(route in map.LEGACY_REDIRECTS, `${route} redirects but is missing from LEGACY_REDIRECTS`);
      assert.equal(map.LEGACY_REDIRECTS[route], target, `${route} redirect target differs from the route map`);
    } else {
      assert.ok(route in map.REAL_ROUTES, `${route} renders a page but is missing from REAL_ROUTES`);
    }
  }
});

test('the route map lists no route that has no page', () => {
  const routes = new Set(all.map((p) => p.route));
  for (const r of [...Object.keys(map.REAL_ROUTES), ...Object.keys(map.LEGACY_REDIRECTS)]) assert.ok(routes.has(r), `${r} has no page`);
});

test('every old route resolves to a route that renders a page in the right area', () => {
  for (const [from, to] of Object.entries(map.LEGACY_REDIRECTS)) {
    const toPath = to.split('?')[0];
    assert.ok(toPath in map.REAL_ROUTES, `${from} -> ${to} does not end on a real page`);
    const concreteFrom = from.replace(/\[[^\]]+\]/g, 'x1');
    const resolved = map.resolveLegacyRoute(concreteFrom);
    assert.equal(resolved, to.replace(/\[[^\]]+\]/g, 'x1'));
    assert.equal(map.areaForPath(resolved).id, map.REAL_ROUTES[toPath]);
  }
});

test('areas own their routes, including detail pages', () => {
  assert.equal(map.areaForPath('/app/orders/123').id, 'orders');
  assert.equal(map.areaForPath('/app/ads').id, 'ads');
  assert.equal(map.resolveLegacyRoute('/app/ads/campaigns'), '/app/ads?tab=campaigns');
  assert.equal(map.areaForPath('/app/behavior/sessions/s1').id, 'tracking');
  assert.equal(map.areaForPath('/app/developer/mcp').id, 'connections');
  assert.equal(map.areaForPath('/app/business-performance').id, 'finance');
  for (const [route, id] of Object.entries(map.REAL_ROUTES)) assert.equal(map.areaForPath(route.replace(/\[[^\]]+\]/g, 'x1')).id, id, route);
});

const now = new Date('2026-10-24T22:30:00Z'); // 25 Oct 00:30 in Cairo (UTC+3 in Oct 2026 is not guaranteed; use a fixed zone)
const p = (q) => new URLSearchParams(q);

test('filters default to the last 30 days in the store timezone with previous-period comparison', () => {
  const f = filters.parseSharedFilters(p(''), 'Pacific/Kiritimati', new Date('2026-10-24T12:00:00Z'));
  assert.equal(f.to, '2026-10-25'); // UTC+14 is already the next day
  assert.equal(f.from, '2026-09-26');
  assert.equal(f.days, 30);
  assert.equal(f.compare, 'previous');
  assert.deepEqual(f.comparison, { from: '2026-08-27', to: '2026-09-25' });
  assert.equal(f.currency, null);
});

test('filters round-trip through the URL and ignore bad values', () => {
  const f = filters.parseSharedFilters(p('days=7&compare=year&currency=usd'), 'UTC', now);
  assert.equal(f.preset, 7);
  assert.equal(f.compare, 'year');
  assert.equal(f.currency, 'USD');
  assert.deepEqual(f.comparison, { from: '2025-10-18', to: '2025-10-24' });
  const custom = filters.parseSharedFilters(p('from=2026-10-01&to=2026-10-14&days=14'), 'UTC', now);
  assert.equal(custom.preset, null);
  assert.equal(custom.days, 14);
  const bad = filters.parseSharedFilters(p('days=11&compare=x&currency=dollars&from=2026-02-31&to=2026-03-01'), 'UTC', now);
  assert.equal(bad.days, 30);
  assert.equal(bad.compare, 'previous');
  assert.equal(bad.currency, null);
  const next = filters.applySharedFilters(p('provider=meta&days=7'), { range: { from: '2026-10-01', to: '2026-10-14' }, compare: 'none', currency: 'egp' });
  assert.equal(next.get('provider'), 'meta');
  assert.equal(next.get('from'), '2026-10-01');
  assert.equal(next.get('compare'), 'none');
  assert.equal(next.get('currency'), 'EGP');
  assert.equal(filters.applySharedFilters(next, { preset: 30, compare: 'previous', currency: null }).toString(), 'provider=meta');
});

test('links carry filters between areas without overwriting', () => {
  const href = filters.carryFilters('/app/orders', p('days=7&compare=none&currency=EGP&other=1'));
  assert.equal(href, '/app/orders?days=7&compare=none&currency=EGP');
  assert.equal(filters.carryFilters('/app/orders?days=90', p('days=7')), '/app/orders?days=90');
  assert.equal(filters.pathReadsFilters('/app/settings'), false);
  assert.equal(filters.pathReadsFilters('/app/orders'), true);
});

test('dates are shown in the store timezone, never the viewer timezone', () => {
  assert.equal(time.formatStoreDate('2026-10-24T22:30:00Z', 'Africa/Cairo'), 'Oct 25, 2026');
  assert.equal(time.formatStoreDate('2026-10-24T22:30:00Z', 'America/Los_Angeles'), 'Oct 24, 2026');
  assert.equal(time.formatStoreDate('2026-10-24', 'Pacific/Kiritimati'), 'Oct 24, 2026');
  assert.equal(time.formatStoreDate('garbage', 'UTC'), 'Unknown');
  assert.match(time.timezoneLabel('Africa/Cairo', now), /^Africa\/Cairo \(UTC\+0[23]:00\)$/);
  assert.equal(time.validTimezone('Not/AZone'), 'UTC');
});

test('carryFilters keeps a #section at the end of the link', () => {
  assert.equal(filters.carryFilters('/app/products?tab=inventory#stock-value', p('days=7')), '/app/products?tab=inventory&days=7#stock-value');
  assert.equal(filters.carryFilters('/app/products#planning-settings', p('days=7')), '/app/products?days=7#planning-settings');
  assert.equal(filters.carryFilters('/app/products?tab=inventory#x', p('other=1')), '/app/products?tab=inventory#x');
});
