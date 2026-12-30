// Records the server's demo store for the browser tests: tests/e2e/fixtures/demo-server/<scenario>.json.
// Needs a local backend and `next dev` in front of it with a development session. Usage: node scripts/record-demo-server.mjs http://127.0.0.1:3000 <store id>
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const [, , app = 'http://127.0.0.1:3000', store] = process.argv;
if (!store) throw new Error('Give the id of the local store.');
const PAGES = ['/app', '/app/finance', '/app/finance?open=owes', '/app/finance?view=cash', '/app/finance?tab=profit-and-loss', '/app/finance?tab=expenses', '/app/finance?tab=expenses&view=order', '/app/finance?tab=expenses&view=settings', '/app/finance?tab=expenses&view=settings&part=all', '/app/finance?tab=expenses&view=settings&part=returns', '/app/finance?tab=expenses&view=settings&part=vat',
  '/app/business', '/app/business?tab=products', '/app/business?tab=customers', '/app/business?tab=funnel', '/app/business?tab=delivery', '/app/ads', '/app/ads?tab=creatives', '/app/ads?tab=regions', '/app/orders', '/app/orders?tab=delivery', '/app/reports', '/app/reports?tab=scheduled', '/app/reports?tab=quality', '/app/tracking', '/app/tracking?tab=attribution', '/app/advisor', '/app/brain', '/app/brain?tab=memory', '/app/integrations', '/app/settings', '/app/settings?tab=history'];
// CHROMIUM is the path of a browser when Playwright's own is not installed.
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
mkdirSync('tests/e2e/fixtures/demo-server', { recursive: true });
for (const [name, choice] of [['no-courier', 'no-courier'], ['courier', 'bosta']]) {
  const answers = {};
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(([id, s]) => { sessionStorage.setItem(`metrico:data-source:${id}`, 'demo'); sessionStorage.setItem(`metrico:demo-scenario:${id}`, s); for (const more of ['ads-more', 'ads-creatives-more']) localStorage.setItem(`metrico:section:${more}`, 'open'); }, [store, choice]);
  const page = await context.newPage();
  await page.route('**/integrations/shopify/development-store', (route) => route.fulfill({ json: { isDevelopmentStore: true } }));
  page.on('response', async (response) => {
    const request = response.request(), url = new URL(response.url());
    const at = url.pathname.indexOf(`/v1/stores/${store}`);
    if (at < 0 || request.method() !== 'GET' || request.headers()['x-metrico-data-mode'] !== 'demo' || !response.ok()) return;
    const path = url.pathname.slice(at + `/v1/stores/${store}`.length);
    const query = [...url.searchParams].filter(([k]) => !['from', 'to', 'days'].includes(k)).map(([k, v]) => `${k}=${v}`).sort().join('&');
    const json = JSON.parse((await response.text().catch(() => 'null')).replaceAll(store, 'store_test_1'));
    if (json === null) return;
    // The pages open on 30 days. A shorter read of the same thing (Home asks for the last week of ads) is kept apart, so a page never gets another page's dates.
    const [from, to] = ['from', 'to'].map((k) => Date.parse(url.searchParams.get(k) ?? '')), length = Number.isNaN(from) || Number.isNaN(to) ? 30 : Math.round((to - from) / 86_400_000) + 1;
    if (length !== 30) { answers[`${path}~${length}`] ??= json; return; }
    if (query) answers[`${path}?${query}`] ??= json;
    answers[path] ??= json;
  });
  const visit = async (to) => { await page.goto(app + to, { timeout: 90000 }); await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {}); await page.waitForTimeout(800); };
  for (const to of PAGES) await visit(to);
  // One product, one order and one session, as opened from their lists.
  const first = (key, pick) => { const body = Object.entries(answers).find(([k]) => k.split(/[?~]/)[0] === key)?.[1]; return body && pick(body); };
  const product = first('/analytics/products/leaderboard', (b) => b.items?.[0]?.product?.id);
  if (product) await visit(`/app/business/products/${encodeURIComponent(product)}`);
  // The demo store is built again after a while, with new ids: each list is read afresh just before its rows are opened. A row that does not answer would leave a hole
  // that only shows up later as a failing test, so the next one is tried, and with none the recording stops.
  const openOne = async (what, list, to, open, detail) => {
    for (const k of Object.keys(answers)) if (k.split(/[?~]/)[0] === list) delete answers[k];
    await visit(to);
    for (const { id } of first(list, (b) => b.items?.slice(0, 15)) ?? []) {
      await visit(open(encodeURIComponent(id)));
      if (Object.keys(answers).some((k) => k.split(/[?~]/)[0] === detail(id))) return id;
    }
    throw new Error(`The demo store (${name}) gave no ${what} to record.`);
  };
  const order = await openOne('order', '/integrations/shopify/orders', '/app/orders', (id) => `/app/orders?orderId=${id}`, (id) => `/orders/${id}/detail`);
  const report = await openOne('report', '/reports', '/app/reports', (id) => `/app/reports?reportId=${id}`, (id) => `/reports/${id}`);
  const session = await openOne('session', '/tracking/sessions', '/app/tracking?tab=funnel', (id) => `/app/tracking?tab=funnel&sessionId=${id}`, (id) => `/tracking/sessions/${id}`);
  // The same answer under its query and its path is kept once.
  const bySame = new Map(), kept = {};
  for (const [key, json] of Object.entries(answers).sort(([a], [b]) => a.localeCompare(b))) { const text = JSON.stringify(json); if (key.includes('?') && bySame.get(key.split('?')[0]) === text) continue; bySame.set(key, text); kept[key] = json; }
  writeFileSync(`tests/e2e/fixtures/demo-server/${name}.json`, `{\n${Object.entries(kept).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n}\n`);
  console.log(name, Object.keys(kept).length, 'answers', { product, order, report, session });
  await context.close();
}
await browser.close();
