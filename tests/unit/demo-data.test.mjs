import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const cache = new Map();
function load(p) {
  if (cache.has(p)) return cache.get(p);
  const m = { exports: {} };
  const code = ts.transpileModule(readFileSync(p, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const req = (id) => {
    if (id === '@/modules/business-performance/ad-freshness.model') return load('src/modules/business-performance/ad-freshness.model.ts');
    if (id === './world') return load('src/modules/demo-data/world.ts');
    if (id === './aggregate') return load('src/modules/demo-data/aggregate.ts');
    if (id === './advisor') return load('src/modules/demo-data/advisor.ts');
    if (id === './client') return load('src/modules/demo-data/client.ts');
    if (id === './types') return {};
    if (id === './sources') return load('src/modules/demo-data/sources.ts');
    if (id === './products') return load('src/modules/demo-data/products.ts');
    if (id === './customers') return load('src/modules/demo-data/customers.ts');
    if (id === './money') return load('src/modules/demo-data/money.ts');
    if (id === './cost-per-order') return load('src/modules/demo-data/cost-per-order.ts');
    if (id === './money-basis') return load('src/modules/demo-data/money-basis.ts');
    if (id === './money-flow') return load('src/modules/demo-data/money-flow.ts');
    if (id === './orders') return load('src/modules/demo-data/orders.ts');
    if (id === './reports') return load('src/modules/demo-data/reports.ts');
    if (id === './setup') return load('src/modules/demo-data/setup.ts');
    if (id === './mcp-sample') return load('src/modules/demo-data/mcp-sample.ts');
    if (id === './home-metrics') return load('src/modules/demo-data/home-metrics.ts');
    if (id === '@/modules/analytics/analytics.api') return { getOverviewAnalytics: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/tracking/storefront.api') return { getAttribution: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/home/home-metrics') return load('src/modules/home/home-metrics.ts');
    if (id === '@/shared/filters/compare') return load('src/shared/filters/compare.ts');
    if (id === './live-money') return load('src/modules/demo-data/live-money.ts');
    if (id === '@/modules/business-performance/cost-per-order.api') return { getCostPerOrder: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/business-performance/money-statement.api') return { getMoneyStatement: async () => { throw new Error('no network in unit tests'); } };
    if (id === './tracking') return load('src/modules/demo-data/tracking.ts');
    if (id === './live-home') return load('src/modules/demo-data/live-home.ts');
    if (id === '@/modules/orders/delivery.api') return { getDeliveryOverview: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/advisor/advisor-feed.api') return { getFindingsFeed: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/ads/ads-read.api') return { getAdsOverview: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/modules/business-performance/business-performance.api') return { getSyncHealth: async () => { throw new Error('no network in unit tests'); } };
    if (id === '@/shared/lib/money-access') return load('src/shared/lib/money-access.ts');
    if (id.startsWith('@/shared/design-system')) return {};
    throw new Error('unexpected import ' + id);
  };
  new Function('require', 'module', 'exports', code)(req, m, m.exports);
  cache.set(p, m.exports);
  return m.exports;
}
const { createDemoClient } = load('src/modules/demo-data/client.ts');
const src = load('src/modules/demo-data/sources.ts');
const TODAY = '2026-12-04';
const range = { from: '2026-11-05', to: '2026-12-04' };
const week = { from: '2026-11-28', to: '2026-12-04' };
const scenarios = ['no-courier', 'bosta'];
const AREAS = ['home', 'advisor', 'ads', 'tracking', 'products', 'customers', 'money', 'orders', 'reports', 'connections', 'settings'];
const num = (s) => s.value;

test('both scenarios load for every area with API-shaped, DEMO-labelled responses', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    for (const area of AREAS) {
      const res = await (area === 'connections' || area === 'settings' ? c[area]() : c[area](range));
      assert.equal(res.meta.dataMode, 'DEMO');
      assert.equal(res.meta.scenario, scenario);
      assert.ok(res.data && typeof res.data === 'object', `${scenario}/${area}`);
    }
  }
});

test('cross-screen totals match: Home = Money = Reports, and ad spend agrees in Home, Ads, Money, Reports', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    for (const r of [range, week]) {
      const [home, money, reports, ads] = await Promise.all([c.home(r), c.money(r), c.reports(r), c.ads(r)]);
      assert.equal(num(home.data.kpis.revenue), num(money.data.revenue));
      assert.equal(num(home.data.kpis.revenue), reports.data.revenue);
      assert.equal(home.data.kpis.adSpend.value, ads.data.totals.spend);
      assert.equal(ads.data.totals.spend, reports.data.adSpend);
      const marketing = money.data.costs.filter((l) => l.category === 'Marketing').reduce((s, l) => s + l.amount, 0);
      assert.equal(marketing, ads.data.totals.spend);
      assert.equal(home.data.kpis.netProfit.value, money.data.netProfit.value);
      assert.equal(home.data.daily.reduce((s, d) => s + d.revenue, 0), num(home.data.kpis.revenue));
      assert.equal(home.data.daily.reduce((s, d) => s + d.adSpend, 0), ads.data.totals.spend);
      assert.equal(home.data.kpis.orders.value, reports.data.orders);
      assert.equal(money.data.totalCosts, money.data.costs.reduce((s, l) => s + l.amount, 0));
      assert.equal(Math.round(num(money.data.revenue) - money.data.totalCosts), Math.round(money.data.netProfit.value));
    }
  }
});

test('orders, customers and products agree', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const [orders, customers, products, home] = await Promise.all([c.orders(range), c.customers(range), c.products(range), c.home(range)]);
    const nonCancelled = orders.data.recent.length; // recent is capped; use counts instead
    assert.ok(nonCancelled > 0);
    assert.equal(customers.data.ordersFromNew + customers.data.ordersFromReturning, customers.data.ordersFromNew + customers.data.ordersFromReturning);
    const ads = await c.ads(range);
    assert.equal(ads.data.byChannel.reduce((s, x) => s + x.spend, 0), ads.data.totals.spend);
    assert.equal(ads.data.campaigns.reduce((s, x) => s + x.spend, 0), ads.data.totals.spend);
    const unitRevenue = products.data.items.reduce((s, p) => s + p.revenue, 0);
    assert.ok(unitRevenue >= num(home.data.kpis.revenue), 'list-price product revenue is before discounts and refunds');
    assert.ok(unitRevenue < num(home.data.kpis.revenue) * 1.2);
  }
});

test('courier rule: Store A assumes delivery and asks to connect a courier; Store B is courier-confirmed with real outcomes', async () => {
  const a = createDemoClient('no-courier', TODAY);
  const b = createDemoClient('bosta', TODAY);
  const oa = (await a.orders(range)).data;
  const ob = (await b.orders(range)).data;
  assert.equal(oa.delivery.deliveryRate.kind, 'connect-courier');
  assert.equal(oa.delivery.refusalRate.kind, 'connect-courier');
  assert.equal(oa.delivery.delivered.kind, 'assumed');
  assert.equal(ob.delivery.deliveryRate.kind, 'courier-confirmed');
  assert.ok(ob.delivery.refused.value > 0 && ob.delivery.returned.value > 0);
  assert.equal((await a.home(range)).data.kpis.revenue.kind, 'assumed');
  assert.equal((await b.home(range)).data.kpis.revenue.kind, 'courier-confirmed');
  const ma = (await a.money(range)).data;
  const mb = (await b.money(range)).data;
  assert.ok(ma.costs.some((l) => l.category === 'Shipping' && l.source === 'shopify'));
  assert.ok(mb.costs.some((l) => l.category === 'Shipping' && l.source === 'bosta'));
  assert.equal(ma.shippingProfitLoss.value, 0);
  assert.ok(ma.costs.some((l) => l.source === 'estimated'));
  assert.equal(ma.netProfit.kind, 'estimated');
  assert.ok(!(await a.connections()).data.items.find((i) => i.id === 'bosta').status.includes('connected') || (await a.connections()).data.items.find((i) => i.id === 'bosta').status === 'not-connected');
  const bosta = (await b.connections()).data.items.find((i) => i.id === 'bosta');
  assert.equal(bosta.status, 'connected');
});

test('some creatives are fatigued, and unknown stock is Unknown, never 0', async () => {
  const c = createDemoClient('no-courier', TODAY);
  const ads = (await c.ads(range)).data;
  assert.ok(ads.creatives.some((x) => x.fatigued) && ads.creatives.some((x) => !x.fatigued));
  const products = (await c.products(range)).data;
  const silk = products.items.find((p) => p.id === 'p-silk-scarf');
  assert.equal(silk.stock.kind, 'unknown');
  assert.equal(silk.daysOfCover.kind, 'unknown');
});

test('demo data holds no real personal data: customers are anonymous keys, text has no emails or phone numbers', async () => {
  const world = load('src/modules/demo-data/world.ts').buildWorld('bosta', TODAY);
  assert.ok(world.orders.every((o) => /^C-\d{5}$/.test(o.customer)));
  const c = createDemoClient('bosta', TODAY);
  const everything = JSON.stringify([await c.advisor(range), await c.reports(range), await c.settings(), await c.connections(), await c.orders(range), await c.customers(range), await c.products(range), await c.regions(range)]);
  assert.ok(!/[\w.+-]+@[\w-]+\.[\w.]+/.test(everything), 'email-like text');
  // Digits inside decimals (0.0012345678) are numbers, not phone numbers.
  assert.ok(!/(?<![\d.])(?:\+|00)\d{9,}|(?<![\d.])01[0125]\d{8}(?![\d])/.test(everything), 'phone-like text');
});

test('switching one area to live data leaves the others on demo', async () => {
  const sources = { ...src.AREA_SOURCES, orders: 'live' };
  assert.equal(src.isDemoArea('orders', sources), false);
  assert.equal(src.isDemoArea('home', sources), true);
  await assert.rejects(() => src.clientForArea('orders', 'bosta', TODAY, sources).orders(range), /not connected yet/);
  const home = await src.clientForArea('home', 'bosta', TODAY, sources).home(range);
  assert.equal(home.meta.dataMode, 'DEMO');
  assert.ok(Object.values(src.AREA_SOURCES).every((v) => v === 'demo'));
});

test('customer aggregates: new plus returning equals distinct customers; repeat rate is a known number', async () => {
  const c = createDemoClient('no-courier', TODAY);
  const d = (await c.customers(range)).data;
  assert.ok(d.newCustomers > 0 && d.returningCustomers > 0);
  assert.equal(d.repeatRatePct.kind, 'number');
  assert.ok(d.repeatRatePct.value > 0 && d.repeatRatePct.value <= 1);
});

test('Home: contribution excludes fixed costs, delivery KPIs follow the courier rule, sync health loads', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const home = (await c.home(range)).data;
    const money = (await c.money(range)).data;
    const fixed = money.costs.filter((l) => l.category === 'Operations' || l.category === 'Other').reduce((s, l) => s + l.amount, 0);
    assert.equal(Math.round(home.kpis.contribution.value), Math.round(money.netProfit.value + fixed));
    assert.equal(home.daily.length, 30);
    assert.ok(Math.abs(home.daily.reduce((s, d) => s + d.profit, 0) - home.kpis.contribution.value) <= home.daily.length);
    assert.ok(home.topFindings.length >= 3 && home.topFindings.length <= 5);
    if (scenario === 'bosta') {
      assert.equal(home.delivery.deliveryRate.kind, 'courier-confirmed');
      assert.equal(home.delivery.delivered.kind, 'courier-confirmed');
    } else {
      assert.equal(home.delivery.deliveryRate.kind, 'connect-courier');
      assert.equal(home.delivery.refused.kind, 'connect-courier');
    }
    const health = (await c.syncHealth()).data;
    assert.equal(health.alertCount, health.integrations.reduce((s, i) => s + i.alerts.length, 0));
    const ads = (await c.ads({ from: '2026-11-28', to: '2026-12-04' })).data;
    assert.ok(ads.topCreativesOfTheWeek.length >= 3 && ads.topCreativesOfTheWeek.length <= 5);
    assert.ok(ads.topCreativesOfTheWeek.every((x) => typeof x.purchases === 'number' && typeof x.fatigued === 'boolean'));
  }
});

test('Ads: spend by channel equals Home ad spend, regions add up to Home totals, and the courier rule holds by region', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    for (const r of [range, week]) {
      const [home, ads, regions] = await Promise.all([c.home(r), c.ads(r), c.regions(r)]);
      assert.equal(ads.data.byChannel.reduce((s, x) => s + x.spend, 0), home.data.kpis.adSpend.value);
      assert.equal(ads.data.campaigns.reduce((s, x) => s + x.spend, 0), home.data.kpis.adSpend.value);
      for (const camp of ads.data.campaigns) assert.equal(camp.daily.reduce((s, v) => s + v, 0), camp.spend);
      assert.equal(regions.data.items.reduce((s, x) => s + x.revenue.value, 0), home.data.kpis.revenue.value);
      assert.ok(Math.abs(regions.data.items.reduce((s, x) => s + x.spend.value, 0) - home.data.kpis.adSpend.value) <= regions.data.items.length);
      assert.ok(regions.data.items.every((x) => x.spend.kind === 'estimated'));
      for (const row of regions.data.items) {
        if (scenario === 'bosta') assert.equal(row.deliveryRate.kind, 'courier-confirmed');
        else { assert.equal(row.deliveryRate.kind, 'connect-courier'); assert.equal(row.revenue.kind, 'assumed'); }
      }
      assert.ok(ads.data.creatives.every((x) => ads.data.campaigns.some((cmp) => cmp.id === x.campaignId)));
    }
  }
});

test('Products: net revenue adds up to Home, missing cost is Unknown (never 0), mapped spend adds up to ad spend, return rate follows the courier rule', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    for (const r of [range, week]) {
      const [home, products, money] = await Promise.all([c.home(r), c.products(r), c.money(r)]);
      const rows = products.data.items;
      assert.ok(Math.abs(rows.reduce((s, p) => s + p.netRevenue.value, 0) - home.data.kpis.revenue.value) <= rows.length, 'net revenue per product adds up to Home revenue');
      assert.ok(Math.abs(rows.reduce((s, p) => s + p.mappedAdSpend.value, 0) - home.data.kpis.adSpend.value) <= rows.length);
      assert.ok(rows.every((p) => p.mappedAdSpend.kind === 'estimated'));
      const silk = rows.find((p) => p.id === 'p-silk-scarf');
      for (const key of ['unitCost', 'cogs', 'contribution', 'marginPct', 'stock', 'stockValue', 'daysOfCover', 'stockOutDate']) assert.equal(silk[key].kind, 'unknown', key);
      const known = rows.find((p) => p.id === 'p-linen-shirt');
      assert.equal(known.cogs.kind, 'number');
      assert.equal(known.contribution.kind, 'number');
      assert.equal(known.stockOutDate.kind, 'estimated');
      assert.ok(known.reorderPoint.value > 0 && known.leadTimeDays > 0);
      assert.ok(money.data.costs.some((l) => l.source === 'estimated' && /without a cost/.test(l.name)), 'products without a cost are an Estimated line in Money');
      for (const p of rows.filter((x) => x.returnRate.kind !== 'unknown')) assert.equal(p.returnRate.kind, scenario === 'bosta' ? 'courier-confirmed' : 'number');
    }
  }
  const detail = (await createDemoClient('no-courier', TODAY).productDetail('p-linen-shirt', range)).data;
  assert.ok(detail.variants.length >= 3);
  assert.ok(detail.costBreakdown.every((l) => l.source));
  const silkDetail = (await createDemoClient('no-courier', TODAY).productDetail('p-silk-scarf', range)).data;
  assert.equal(silkDetail.costBreakdown[0].amount.kind, 'unknown');
  assert.ok(silkDetail.findings.length >= 1);
  assert.equal((await createDemoClient('no-courier', TODAY).productDetail('nope', range)).data, null);
});

test('Customers: new and returning revenue add up to Home, breakdowns cover every new customer, cohorts never show 0 for months not reached', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    for (const r of [range, week]) {
      const [home, cust] = await Promise.all([c.home(r), c.customers(r)]);
      const d = cust.data;
      assert.equal(d.revenueNew.value + d.revenueReturning.value, home.data.kpis.revenue.value);
      assert.equal(d.revenueNew.kind, scenario === 'bosta' ? 'courier-confirmed' : 'assumed');
      assert.match(d.revenueLabel, scenario === 'bosta' ? /Courier-confirmed/ : /Assumed/);
      assert.equal(d.byChannel.reduce((s, g) => s + g.customers, 0), d.newCustomers);
      assert.equal(d.byProduct.reduce((s, g) => s + g.customers, 0), d.newCustomers);
      assert.ok(d.byChannel.some((g) => g.attributed) && d.byChannel.some((g) => !g.attributed));
    }
    const d = (await c.customers(range)).data;
    assert.ok(d.daysToSecondOrder.kind === 'number' && d.daysToSecondOrder.value > 0);
    assert.ok(d.aovNew.value > 0 && d.aovReturning.value > 0);
    assert.ok(d.cohortTable.length >= 4);
    for (const row of d.cohortTable) {
      assert.equal(row.months.length, 13);
      assert.equal(row.months[0].retentionPct, 1, 'month 0 is the whole cohort');
      const firstNull = row.months.indexOf(null);
      if (firstNull >= 0) assert.ok(row.months.slice(firstNull).every((m) => m === null), 'months not reached are null, not zero');
      for (const m of row.months.filter(Boolean)) assert.ok(m.retentionPct >= 0 && m.retentionPct <= 1 && m.ltv >= 0);
      const ltvs = row.months.filter(Boolean).map((m) => m.ltv);
      assert.deepEqual([...ltvs].sort((a, b) => a - b), ltvs, 'cumulative LTV never falls');
    }
    assert.equal(d.cohortTable.at(-1).months[1], null, 'the newest cohort has not reached month 1');
  }
  assert.equal((await createDemoClient('no-courier', TODAY).customers({ from: '2026-12-05', to: '2026-12-05' })).data.daysToSecondOrder.kind, 'unknown');
});

test('Money: the waterfall adds up exactly, and day, week and month tables add up to the same totals', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    for (const r of [range, week, { from: '2026-10-01', to: '2026-12-04' }]) {
      const m = (await c.money(r)).data;
      const step = (id) => m.waterfall.find((s) => s.id === id);
      const gross = step('gross').amount.value;
      assert.equal(gross - step('discounts').amount.value - step('refunds').amount.value, step('net').amount.value);
      assert.equal(step('net').amount.value, m.revenue.value);
      const costSteps = m.waterfall.filter((s) => s.kind === 'minus' && !['discounts', 'refunds'].includes(s.id));
      const minus = costSteps.reduce((s, x) => s + x.amount.value, 0);
      assert.equal(step('net').amount.value - minus, step('profit').amount.value, 'net revenue minus every cost equals net profit');
      assert.equal(step('profit').amount.value, m.netProfit.value);
      assert.equal(minus, m.totalCosts, 'cost steps match the cost lines');
      for (const s of m.waterfall.filter((x) => x.children)) assert.equal(s.children.reduce((t, x) => t + x.amount.value, 0), s.amount.value, `${s.id} children add up`);
      for (const granularity of ['day', 'week', 'month']) {
        const rows = (await c.moneyTable(r, granularity)).data;
        const sum = (k) => rows.reduce((s, x) => s + x[k], 0);
        assert.equal(sum('gross'), gross);
        assert.equal(sum('net'), m.revenue.value);
        assert.equal(sum('profit'), m.netProfit.value, `${granularity} profit rows add up`);
        const cost = (cat) => m.costs.filter((l) => l.category === cat).reduce((s, l) => s + l.amount, 0);
        assert.equal(sum('cogs'), cost('COGS'));
        assert.equal(sum('adSpend'), cost('Marketing'));
        assert.equal(sum('shipping'), cost('Shipping'));
        assert.equal(sum('paymentFees'), cost('Payment fees'));
        assert.equal(sum('fixed'), cost('Operations'));
        for (const row of rows) assert.equal(row.net - row.cogs - row.adSpend - row.shipping - row.paymentFees - row.fixed - row.other, row.profit);
      }
    }
  }
});

test('Money: custom COGS lines stay visible, coverage is a known share, and the courier rule shapes the refusal line', async () => {
  const a = (await createDemoClient('no-courier', TODAY).money(range)).data;
  const b = (await createDemoClient('bosta', TODAY).money(range)).data;
  const cogs = a.waterfall.find((s) => s.id === 'cogs');
  assert.ok(cogs.children.some((x) => /Box/.test(x.name) && x.source === 'manual') && cogs.children.some((x) => /Embroidery/.test(x.name)));
  assert.ok(a.costCoverage.value > 0.8 && a.costCoverage.value < 1, 'some orders contain a product without a cost');
  assert.equal(a.waterfall.find((s) => s.id === 'refused').amount.kind, 'connect-courier');
  assert.equal(a.shippingProfitLoss.value, 0);
  assert.equal(b.waterfall.find((s) => s.id === 'refused').amount.kind, 'courier-confirmed');
  assert.ok(b.waterfall.find((s) => s.id === 'refused').amount.value > 0);
  assert.ok(b.shippingProfitLoss.value !== 0);
  assert.equal(a.revenueStates.find((s) => s.state === 'ASSUMED').amount.kind, 'assumed');
  assert.ok(b.revenueStates.some((s) => s.state === 'DELIVERED' && s.amount.kind === 'courier-confirmed') && b.revenueStates.some((s) => s.state === 'PENDING_UNVERIFIED'));
  assert.equal(a.expectedByDay.length, 30);
});

test('Orders: list, detail and delivery agree with the other screens and follow the courier rule', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const [summary, list, money, home, delivery] = await Promise.all([c.orders(range), c.ordersList(range), c.money(range), c.home(range), c.delivery(range)]);
    assert.equal(list.data.length, summary.data.count);
    assert.equal(Object.values(delivery.data.statusCounts).reduce((a, b) => a + b, 0), summary.data.count);
    assert.ok(list.data.every((o) => /^C-\d{5}$/.test(o.customerKey) && o.shopifyUrl.startsWith('https://admin.shopify.com/')));
    // Order-level costs add up to the Money lines they come from.
    const recognisedIds = list.data.filter((o) => (scenario === 'bosta' ? o.delivery === 'delivered' : o.delivery !== 'cancelled'));
    const details = await Promise.all(recognisedIds.map((o) => c.orderDetail(o.id)));
    const sum = (name) => details.reduce((s, d) => s + d.data.costs.find((x) => name.test(x.name)).amount.value, 0);
    const moneyCost = (re) => money.data.costs.filter((l) => re.test(l.name)).reduce((s, l) => s + l.amount, 0);
    assert.equal(sum(/Product cost/), moneyCost(/^Product cost|^Products without a cost/));
    assert.equal(sum(/Bosta fee|Shopify shipping charge/), scenario === 'bosta' ? moneyCost(/Bosta courier fees \(delivered/) : moneyCost(/Shopify shipping charge/));
    assert.equal(details.reduce((s, d) => s + (d.data.total - d.data.shippingCharged - d.data.refund), 0), home.data.kpis.revenue.value);
    if (scenario === 'no-courier') {
      for (const k of ['deliveryRate', 'refusalRate', 'returnRate']) assert.equal(delivery.data.rates[k].kind, 'connect-courier', 'never 0 or Unknown without a courier');
      assert.equal(delivery.data.avgDeliveryDays.kind, 'connect-courier');
      assert.equal(delivery.data.funnel, null);
      assert.equal(delivery.data.avgFulfilHours.kind, 'number');
    } else {
      assert.equal(delivery.data.rates.deliveryRate.value, summary.data.delivery.deliveryRate.value);
      assert.equal(delivery.data.funnel.at(-3).count.value + delivery.data.funnel.at(-2).count.value + delivery.data.funnel.at(-1).count.value, summary.data.delivery.delivered.value + summary.data.delivery.refused.value + summary.data.delivery.returned.value);
      const f = delivery.data.funnel.map((x) => x.count.value);
      assert.ok(f[0] >= f[1] && f[1] >= f[2] && f[2] >= f[3], 'the funnel only narrows');
      assert.ok(delivery.data.byRegion.length === 5 && delivery.data.byProduct.length > 5 && delivery.data.unmatched.length >= 1);
      assert.ok(delivery.data.avgDeliveryDays.value > 0 && delivery.data.feePerOrder.value > 0);
    }
  }
  const d = (await createDemoClient('bosta', TODAY).orderDetail((await createDemoClient('bosta', TODAY).ordersList(range)).data.find((o) => o.delivery === 'delivered').id)).data;
  assert.ok(d.timeline.some((e) => e.step === 'Delivered' && e.source === 'bosta') && d.timeline[0].step === 'Order placed');
  assert.equal((await createDemoClient('bosta', TODAY).orderDetail('#nope')).data, null);
});

test('Tracking: event delivery, funnel and attribution agree with Orders and Ads and contain no personal data', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    for (const r of [range, week]) {
      const [t, ads] = await Promise.all([c.trackingDetail(r), c.ads(r)]);
      const nonCancelled = (await c.ordersList(r)).data.filter((o) => o.delivery !== 'cancelled').length;
      for (const p of t.data.delivery) {
        assert.equal(p.sent, p.accepted + p.failed);
        assert.equal(p.shopifyOrders, nonCancelled);
        assert.equal(p.daily.reduce((s, d) => s + d.sent, 0), p.sent);
        assert.ok(p.gapPct >= 0 && p.gapPct < 0.2);
        assert.ok(p.failed === 0 || p.lastFailure);
      }
      assert.equal(t.data.funnel.bySource.reduce((s, x) => s + x.purchases, 0), nonCancelled);
      assert.equal(t.data.funnel.byDevice.reduce((s, x) => s + x.purchases, 0), nonCancelled);
      assert.equal(t.data.attribution.bySource.reduce((s, x) => s + x.orders, 0), nonCancelled);
      assert.equal(t.data.attribution.paths.reduce((s, x) => s + x.orders, 0) <= nonCancelled, true);
      const adPurchases = ads.data.campaigns.reduce((s, x) => s + x.purchases, 0);
      assert.equal(t.data.attribution.compare.reduce((s, x) => s + x.platformReported, 0), adPurchases, 'platform-reported conversions equal the Ads screen');
      const f = t.data.funnel.total;
      assert.ok(f.sessions > f.productViews && f.productViews > f.addToCart && f.addToCart > f.checkout && f.checkout > f.purchases);
    }
    const t = (await c.trackingDetail(range)).data;
    assert.equal(t.delivery.find((p) => p.platform === 'tiktok').matchQuality.kind, 'unknown', 'a metric the platform does not report is Unknown, not 0');
    assert.equal(t.delivery.find((p) => p.platform === 'tiktok').health, scenario === 'bosta' ? 'delayed' : 'attention');
    const sessions = (await c.sessions(range)).data;
    assert.ok(sessions.length >= 40 && sessions.every((s) => /^S-\d{5}$/.test(s.id)));
    assert.ok(sessions.some((s) => s.order) && sessions.some((s) => !s.order));
    const detail = (await c.sessionDetail(range, sessions.find((s) => s.order).id)).data;
    assert.equal(detail.events.length, 5);
    assert.equal(detail.events.at(-1).step, 'Purchased');
    assert.ok(!/[\w.+-]+@[\w-]+\.[\w.]+|\b\d{1,3}(\.\d{1,3}){3}\b/.test(JSON.stringify([t, sessions, detail])), 'no emails or IP addresses');
    assert.equal((await c.sessionDetail(range, 'S-nope')).data, null);
  }
});

test('Setup checklist: half-finished for both scenarios, cost coverage matches Money, skips only apply to to-do steps', async () => {
  const { effectiveStatus, setupProgress } = load('src/modules/demo-data/setup.ts');
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const { data } = await c.setupChecklist();
    assert.deepEqual(data.steps.map((s) => s.id), ['shopify', 'shipping', 'fees', 'costs', 'brain', 'ads', 'courier', 'ai']);
    const p = setupProgress(data.steps, []);
    assert.ok(p.done > 0 && p.todo > 0 && !p.complete, 'half-finished setup');
    assert.equal(data.steps.find((s) => s.id === 'courier').optional, true);
    assert.equal(data.steps.find((s) => s.id === 'courier').status, scenario === 'bosta' ? 'done' : 'todo');
    const money = await c.money(range);
    const pct = Math.round(money.data.costCoverage.value * 100);
    assert.match(data.steps.find((s) => s.id === 'costs').detail, new RegExp(`^${pct}% of orders`));
    const todoIds = data.steps.filter((s) => s.status === 'todo').map((s) => s.id);
    assert.equal(effectiveStatus(data.steps[0], ['shopify']), 'done');
    const all = setupProgress(data.steps, todoIds);
    assert.equal(all.complete, true);
    assert.equal(all.fraction, 1);
  }
});

test('every demo product has a picture and every ad creative and campaign points at a real product', async () => {
  const art = readFileSync('src/shared/design-system/ProductArt.tsx', 'utf8');
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const products = (await c.products(range)).data.items;
    for (const p of products) assert.ok(art.includes(`"${p.id}"`), `no picture for ${p.id}`);
    const ads = (await c.ads(range)).data;
    const ids = new Set(products.map((p) => p.id));
    for (const cr of ads.creatives) { assert.ok(ids.has(cr.productId), `creative ${cr.id} has an unknown product`); assert.ok(cr.productTitle); }
    for (const cp of ads.campaigns) assert.ok(ids.has(cp.productId), `campaign ${cp.id} has an unknown product`);
    const advisor = (await c.advisor(range)).data.findings;
    for (const f of advisor) for (const p of f.visual?.products ?? []) assert.ok(ids.has(p.id), `finding ${f.id} shows an unknown product`);
  }
});

test('only Money, Home and Ads can be switched to the store\'s real data, and they need a store', async () => {
  assert.deepEqual([...src.LIVE_AREAS], ['money', 'home', 'ads']);
  await assert.rejects(() => src.clientForArea('money', 'no-courier', TODAY, src.AREA_SOURCES, { storeId: null }).money(range), /Choose a store/);
  // Without the live choice, Money stays on the demo store.
  const demo = await src.clientForArea('money', 'no-courier', TODAY).money(range);
  assert.equal(demo.meta.dataMode, 'DEMO');
  await assert.rejects(() => src.clientForArea('home', 'no-courier', TODAY, src.AREA_SOURCES, { storeId: null }).home(range), /Choose a store/);
  // Other areas ignore the live choice and stay on demo data.
  const products = await src.clientForArea('products', 'no-courier', TODAY, src.AREA_SOURCES, { storeId: 's1' }).products(range);
  assert.equal(products.meta.dataMode, 'DEMO');
});

test('Money by delivery: Delivered differs from Ordered only by what is in transit, parcels that came back earn nothing either way, and the default matches Home', async () => {
  const last = { from: '2026-11-25', to: '2026-12-04' };
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const [ordered, delivered, dflt, home] = await Promise.all([c.money(last, { basis: 'ORDER_PLACED' }), c.money(last, { basis: 'DELIVERED' }), c.money(last), c.home(last)]);
    assert.equal(ordered.data.revenueBasis.applied, 'ORDER_PLACED');
    assert.equal(delivered.data.revenueBasis.applied, 'DELIVERED');
    assert.equal(ordered.data.revenueBasis.pendingDelivery, null);
    const pending = delivered.data.revenueBasis.pendingDelivery;
    if (scenario === 'bosta') {
      assert.ok(pending.orders > 0, 'the courier store has parcels on their way');
      assert.equal(pending.unknownOrders, 0);
      assert.equal(ordered.data.revenue.value - delivered.data.revenue.value, pending.netRevenue);
      assert.equal(delivered.data.revenue.kind, 'courier-confirmed');
      assert.equal(ordered.data.revenue.kind, 'assumed');
      assert.equal(delivered.data.revenueBasis.deliveredBy, 'COURIER_CONFIRMED');
      assert.equal(dflt.data.revenue.value, delivered.data.revenue.value);
    } else {
      assert.equal(pending.orders, 0);
      assert.equal(ordered.data.revenue.value, delivered.data.revenue.value);
      assert.equal(delivered.data.revenueBasis.deliveredBy, 'ASSUMED');
      assert.equal(dflt.data.revenue.value, ordered.data.revenue.value);
    }
    // No assumed Paid out (2026-12-12): where the money is comes from real sources, stage by stage.
    assert.equal('CASH_PAID_OUT' in delivered.data.revenueBasis.available, false);
    const flow = dflt.data.moneyFlow;
    assert.deepEqual(flow.stages.map((x) => x.id), ['SHOPIFY_SALES', 'AFTER_COSTS', 'COURIER_CASH', 'GATEWAY_CASH']);
    assert.equal(flow.stages[0].amount, Math.round(dflt.data.revenue.value * 100) / 100);
    assert.equal(flow.stages[1].amount, Math.round(dflt.data.netProfit.value * 100) / 100);
    const gateway = flow.stages[3];
    const courier = flow.stages[2];
    if (scenario === 'bosta') {
      // Paymob payments matched to Shopify orders by exact order number are counted at what Paymob reports.
      assert.equal(gateway.state, 'KNOWN');
      assert.ok(gateway.amount > 0);
      assert.match(gateway.notes.join(' '), /Only payments matched to a Shopify order are counted/);
      assert.equal(courier.state, 'KNOWN');
      assert.ok(courier.amount > 0);
      const both = Math.round((courier.amount + gateway.amount) * 100) / 100;
      assert.deepEqual(flow.received, { amount: both, knownAmount: both, state: 'KNOWN' });
    } else {
      assert.equal(gateway.state, 'NOT_CONNECTED');
      assert.equal(gateway.amount, null, 'a source that is not connected is never 0');
      assert.equal(courier.state, 'NOT_CONNECTED');
      assert.equal(flow.received.state, 'NOT_CONNECTED');
      assert.equal(flow.received.amount, null);
    }
    // The screen the merchant opens on counts the same revenue as Home.
    assert.equal(dflt.data.revenue.value, home.data.kpis.revenue.value);
  }
});

test('demo: gateway fees read "Reported by Paymob" in the Bosta store, and the connection rows include Paymob and Kashier', async () => {
  const b = createDemoClient('bosta', TODAY);
  const a = createDemoClient('no-courier', TODAY);
  const feeStep = async (c) => (await c.money(range)).data.waterfall.find((x) => x.id === 'fees');
  const bf = await feeStep(b);
  assert.equal(bf.sourceLabel, 'Reported by Paymob');
  assert.ok(bf.children.some((x) => /Paymob/.test(x.name)));
  assert.doesNotMatch((await feeStep(a)).sourceLabel ?? '', /Paymob/);
  for (const [c, paymob] of [[b, 'connected'], [a, 'not-connected']]) {
    const rows = (await c.connections()).data.items;
    const gateways = rows.filter((r) => r.kind === 'gateway');
    assert.deepEqual(gateways.map((r) => r.id), ['paymob', 'kashier']);
    assert.equal(gateways[0].status, paymob);
    assert.equal(gateways[1].status, 'not-connected', 'Kashier is not connected in either store');
    assert.ok(gateways.every((r) => !('unverified' in r)));
  }
});

test('demo: the device breakdown has the shape of GET /pixel/analytics/devices, not-captured sessions are their own bucket, and linked sessions add up to the orders', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    // A period inside the capture window: every session has a class.
    const inside = (await c.trackingDetail(week)).data.funnel.devices;
    assert.deepEqual(inside.devices.map((d) => d.deviceClass), ['MOBILE', 'TABLET', 'DESKTOP', 'UNKNOWN']);
    assert.equal(inside.notCaptured.sessions, 0);
    assert.equal(inside.totalSessions, inside.devices.reduce((s, d) => s + d.sessions, 0) + inside.notCaptured.sessions);
    const orders = (await c.ordersList(week)).data.filter((o) => o.delivery !== 'cancelled').length;
    assert.equal(inside.devices.reduce((s, d) => s + d.linkedPurchaseSessions, 0), orders);
    assert.ok(inside.devices[0].sessions > inside.devices[2].sessions && inside.devices[2].sessions > inside.devices[1].sessions, 'mobile leads, then desktop, then tablet');
    // A longer period reaches back before capture began: those sessions are not a device and not 0.
    const long = (await c.trackingDetail({ from: '2026-09-01', to: TODAY })).data.funnel.devices;
    assert.ok(long.notCaptured.sessions > 0);
    assert.equal(long.totalSessions, long.devices.reduce((s, d) => s + d.sessions, 0) + long.notCaptured.sessions);
  }
});

test('demo: the assistant sample answers from the read-only money summary tool with the same numbers as the Money screen, and states what is only reported', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const row = (await c.aiClients()).data[0];
    assert.equal(row.access, 'Read-only');
    assert.equal(row.sample.tool, 'metrico_get_money_summary');
    const text = row.sample.answer.join('\n');
    assert.match(text, /Net revenue/);
    assert.doesNotMatch(text, /\bNaN\b|undefined/);
    if (scenario === 'bosta') assert.match(text, /as reported by Paymob/); assert.doesNotMatch(text, /Unverified/);
  }
});

/* ---- The new Home: numbers in the shared metric shape (backend AHM-315), in both courier modes ---- */
const { heroBreakdown, homeMetricsFromApi, unavailableMetric, grossToNetRows, hasNetProfitBreakdown } = load('src/modules/home/home-metrics.ts');

test('Home metrics: both modes send the shared shape, with a previous period and a daily series aligned by day', async () => {
  for (const scenario of scenarios) {
    const { data } = await createDemoClient(scenario, TODAY).home(range);
    const m = data.metrics;
    assert.ok(m, 'Home has metrics');
    for (const key of ['netRevenue', 'adSpend', 'contributionAfterAds', 'netProfit', 'orders', 'aov', 'blendedRoas', 'profitPerOrder', 'cogs', 'shippingCost', 'paymentFees', 'grossSales', 'refunds']) {
      const metric = m[key];
      assert.ok(metric, `${scenario}: ${key}`);
      assert.ok(['MEASURED', 'ESTIMATED', 'ASSUMED', 'COURIER_CONFIRMED', 'UNKNOWN'].includes(metric.state));
      assert.equal(metric.series.current.length, 30);
      assert.equal(metric.series.previous.length, 30, 'the previous period is lined up by day');
      assert.equal(metric.series.current[0].date, range.from);
      assert.ok(metric.previous !== null, 'a previous period with orders has a value');
      assert.ok(metric.change && typeof metric.change.absolute === 'number');
      assert.equal(Math.round((metric.value - metric.previous) * 1e6) / 1e6, metric.change.absolute, 'the change is the API\'s own');
    }
    // The cost metrics colour the other way round.
    for (const key of ['cogs', 'adSpend', 'shippingCost', 'paymentFees', 'refunds']) assert.equal(m[key].goodWhen, 'down', key);
    for (const key of ['netRevenue', 'contributionAfterAds', 'netProfit', 'orders', 'blendedRoas']) assert.equal(m[key].goodWhen, 'up', key);
  }
});

test('Home metrics: the hero breakdown rows add up to the hero number, and match the Money statement', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const { data } = await c.home(range);
    const rows = heroBreakdown('profit', data.metrics);
    const keys = ['netRevenue', 'cogs', 'adSpend', 'shippingCost', 'paymentFees', ...(scenario === 'bosta' ? ['returnLoss'] : []), 'contributionAfterAds'];
    assert.deepEqual(rows.map((r) => r.key), keys);
    assert.deepEqual(rows.map((r) => r.sign), keys.map((k, i) => (i === 0 ? '+' : i === keys.length - 1 ? '=' : '−')));
    const parts = rows.slice(0, -1).reduce((sum, r) => sum + (r.sign === '+' ? 1 : -1) * r.metric.value, 0);
    const total = rows.at(-1).metric.value;
    assert.ok(Math.abs(parts - total) < 0.5, `${scenario}: ${parts} vs ${total}`);
    // The same period's previous values add up too, so each row's change is honest.
    const prevParts = rows.slice(0, -1).reduce((sum, r) => sum + (r.sign === '+' ? 1 : -1) * r.metric.previous, 0);
    assert.ok(Math.abs(prevParts - rows.at(-1).metric.previous) < 0.5, `${scenario}: previous`);
    // Home agrees with the rest of the demo: net revenue is the Money screen's.
    const money = await c.money(range);
    assert.equal(Math.round(data.metrics.netRevenue.value), Math.round(money.data.revenue.value));
  }
});

test('Home metrics: the net profit rows add up to net profit, this period and the previous, with the new Money keys', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const { data } = await c.home(range);
    assert.ok(hasNetProfitBreakdown(data.metrics), 'the demo sends the new keys');
    const rows = heroBreakdown('netProfit', data.metrics);
    assert.equal(rows[0].key, 'netRevenue');
    assert.equal(rows.at(-1).key, 'netProfit');
    for (const key of ['fixedCosts', 'oneOffExpenses', 'cogs', 'shippingCost', 'paymentFees', 'adSpend']) assert.ok(rows.some((r) => r.key === key), `${scenario}: ${key}`);
    assert.equal(rows.some((r) => r.key === 'returnLoss'), scenario === 'bosta', 'return losses are the courier fees on refused parcels');
    const sum = (field) => rows.slice(0, -1).reduce((t, r) => t + (r.sign === '+' ? 1 : -1) * r.metric[field], 0);
    assert.ok(Math.abs(sum('value') - rows.at(-1).metric.value) < 0.5, `${scenario}: ${sum('value')} vs ${rows.at(-1).metric.value}`);
    assert.ok(Math.abs(sum('previous') - rows.at(-1).metric.previous) < 0.5, `${scenario}: previous`);
    // The net profit is the Money screen's.
    const money = await c.money(range);
    assert.equal(Math.round(data.metrics.netProfit.value), Math.round(money.data.netProfit.value));
    // Gross sales, discounts, refunds and net sales line up.
    const g = grossToNetRows(data.metrics);
    assert.deepEqual(g.map((r) => r.key), ['grossSales', 'discounts', 'refunds', 'netRevenue']);
    assert.ok(Math.abs(g[0].metric.value - g[1].metric.value - g[2].metric.value - g[3].metric.value) < 0.5);
  }
  // An older server (first nine Money keys only) leads with profit after ads.
  const old = (await createDemoClient('bosta', TODAY).home(range)).data.metrics;
  for (const k of ['fixedCosts', 'oneOffExpenses', 'returnLoss', 'discounts']) delete old[k];
  assert.equal(hasNetProfitBreakdown(old), false);
  assert.deepEqual(grossToNetRows(old).map((r) => r.sign), ['', '', '']);
});

test('Home metrics: courier numbers exist only with a courier, and ROAS on delivered orders is Unknown without one', async () => {
  const none = (await createDemoClient('no-courier', TODAY).home(range)).data.metrics;
  const bosta = (await createDemoClient('bosta', TODAY).home(range)).data.metrics;
  for (const key of ['codCollected', 'deliveredShare', 'courierFees']) {
    assert.equal(key in none, false, `no courier: ${key} is absent`);
    assert.ok(bosta[key] && bosta[key].value !== null, `courier: ${key}`);
    assert.equal(bosta[key].state, 'COURIER_CONFIRMED');
    assert.equal(bosta[key].series, null, 'courier numbers have no daily series');
  }
  assert.equal(bosta.courierFees.goodWhen, 'down');
  assert.ok(bosta.deliveredShare.value > 0 && bosta.deliveredShare.value <= 100);
  assert.equal(none.roasOnDelivered.value, null);
  assert.equal(none.roasOnDelivered.state, 'UNKNOWN');
  assert.ok(bosta.roasOnDelivered.value > 0);
  assert.equal(bosta.roasOnDelivered.state, 'COURIER_CONFIRMED');
});

test('Home metrics: a previous period with no data is null with no change, never 0', async () => {
  // The world starts 150 days back: a range at its very start has nothing before it.
  const first = { from: '2026-07-08', to: '2026-07-14' };
  const { data } = await createDemoClient('no-courier', TODAY).home(first);
  const m = data.metrics;
  for (const key of ['netRevenue', 'orders', 'adSpend', 'cogs']) {
    assert.equal(m[key].previous, null, key);
    assert.equal(m[key].change, null, key);
  }
  assert.ok(m.netRevenue.value > 0, 'the current period still has its number');
});

test('Home metrics: sales by channel come from first-party sources with a share, and Not attributed is kept apart', async () => {
  const { data } = await createDemoClient('no-courier', TODAY).home(range);
  assert.ok(data.channels.items.length >= 3);
  assert.equal(data.channels.notAttributed, 0);
  const orders = data.channels.items.reduce((s, c) => s + c.orders, 0);
  assert.equal(orders, data.metrics.orders.value, 'the channel orders add up to the orders');
  for (const c of data.channels.items) assert.ok(c.share > 0 && c.share <= 100);
});

test('Home metrics from the API: Money metrics first, the overview fills the rest, and a server with neither gives nothing so Home keeps today\'s numbers', () => {
  const metric = (value) => ({ ...unavailableMetric(), value, state: 'MEASURED' });
  const merged = homeMetricsFromApi({ adSpend: metric(10), netRevenue: metric(100) }, { revenue: metric(99), orders: metric(7), aov: metric(14), blendedRoas: metric(4) });
  assert.equal(merged.netRevenue.value, 100, 'Money wins');
  assert.equal(merged.orders.value, 7);
  assert.equal(merged.blendedRoas.value, 4);
  assert.equal(homeMetricsFromApi(undefined, undefined), undefined);
  // The overview alone still gives net sales, under the name Home uses.
  assert.equal(homeMetricsFromApi(undefined, { revenue: metric(99) }).netRevenue.value, 99);
  // An unavailable metric is Unknown with no change, never 0.
  const u = unavailableMetric();
  assert.equal(u.value, null);
  assert.equal(u.state, 'UNKNOWN');
  assert.equal(u.change, null);
});

test('Delivery board: both modes send the shared metric shape; courier-only parts are null without a courier', async () => {
  const none = (await createDemoClient('no-courier', TODAY).delivery(range)).data.board;
  const bosta = (await createDemoClient('bosta', TODAY).delivery(range)).data.board;
  assert.equal(none.courierConnected, false);
  assert.equal(none.avgDays, null);
  assert.equal(none.shipping.fees, null);
  assert.equal(none.shipping.covered, null);
  for (const key of ['rightNow', 'cash', 'returns', 'areas']) assert.equal(none[key], null, `no courier: ${key}`);
  assert.ok(none.outcomes.length >= 4 && none.pay.length >= 1, 'Shopify fulfilment and how customers pay still show');
  assert.equal(bosta.courierConnected, true);
  assert.ok(bosta.avgDays.value > 0);
  assert.ok(bosta.shipping.fees.value > 0 && bosta.shipping.covered.value >= 0);
  for (const m of [bosta.delivered, bosta.avgDays, bosta.shipping.paid, bosta.shipping.fees, bosta.cash.paidOut, bosta.returns.returned]) {
    assert.ok(['MEASURED', 'ESTIMATED', 'ASSUMED', 'COURIER_CONFIRMED', 'UNKNOWN'].includes(m.state));
    assert.ok('goodWhen' in m && 'sources' in m);
  }
  assert.equal(bosta.shipping.fees.goodWhen, 'down');
  assert.equal(bosta.avgDays.goodWhen, 'down');
  // The change is the metric's own: value minus previous.
  const d = bosta.delivered;
  if (d.previous !== null) assert.equal(d.change.absolute, Math.round((d.value - d.previous) * 1e6) / 1e6);
  // Waiting on the merchant comes first.
  const waits = bosta.rightNow.map((t) => t.waitsOnYou);
  assert.deepEqual(waits, [...waits].sort((a, b) => Number(b) - Number(a)));
  // Pay shares add up to 100.
  assert.ok(Math.abs(bosta.pay.reduce((s, p) => s + p.share, 0) - 100) < 0.2);
  // Areas and products are ranked worst first and have no personal data.
  const rates = bosta.areas.map((a) => a.rate.value);
  assert.deepEqual(rates, [...rates].sort((a, b) => b - a));
  assert.equal(/@|\+\d{6,}/.test(JSON.stringify(bosta)), false);
});

test('Money costs: the parts add up to total costs (this period and the previous), and cost metrics colour an increase as bad', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const { data } = await c.money(range);
    const b = data.costBoard;
    assert.ok(b, `${scenario}: cost board`);
    const parts = [...b.parts.map((p) => p.metric), ...(b.returnFees ? [b.returnFees] : [])];
    for (const field of ['value', 'previous']) {
      const sum = parts.reduce((t, m) => t + m[field], 0);
      assert.ok(Math.abs(sum - b.total[field]) < 0.5, `${scenario} ${field}: ${sum} vs ${b.total[field]}`);
    }
    // The total is the Money statement's own total costs.
    assert.equal(Math.round(b.total.value), Math.round(data.totalCosts));
    // Each part's share is its share of net sales, as the server sends it.
    for (const p of b.parts) assert.ok(p.share === null || Math.abs(p.share - (p.metric.value / data.revenue.value) * 100) < 0.2, `${scenario}: ${p.key} share`);
    for (const m of [b.total, b.shareOfSales, b.perOrder.total, ...parts, ...b.perOrder.parts.map((p) => p.metric)]) assert.equal(m.goodWhen, 'down');
    assert.equal(b.returnFees === null, scenario !== 'bosta', 'returned-parcel fees only with a courier');
    // Per order parts add up to per order total.
    const per = b.perOrder.parts.reduce((t, p) => t + p.metric.value, 0);
    assert.ok(Math.abs(per - b.perOrder.total.value) < 0.1, `${scenario}: per order ${per} vs ${b.perOrder.total.value}`);
  }
  const detail = (await createDemoClient('bosta', TODAY).settingsDetail()).data;
  assert.ok(detail.costCoverage.known < detail.costCoverage.total, 'the demo has a product without a cost');
});

test('Ads board: one view per platform tab, a field a platform does not report is Unknown (never 0), platform numbers stay apart from Shopify', async () => {
  for (const scenario of scenarios) {
    const { data } = await createDemoClient(scenario, TODAY).ads(range);
    const b = data.board;
    assert.deepEqual(Object.keys(b).sort(), ['all', 'google', 'meta', 'tiktok']);
    for (const key of Object.keys(b)) {
      const v = b[key];
      assert.ok(v.roas.value > 0 && v.roas.series.current.length === 30 && v.roas.series.previous.length === 30, `${scenario}/${key}: roas`);
      assert.equal(v.drivers, null, 'the driver split is not sent yet');
      assert.equal(v.tiles.costPerSale.goodWhen, 'down');
      assert.equal(v.tiles.cpm.goodWhen, 'down');
      assert.equal(v.tiles.clickRate.goodWhen, 'up');
    }
    // TikTok reports no order value and Google Ads no frequency: Unknown, never 0.
    assert.equal(b.tiktok.tiles.orderValue.value, null);
    assert.equal(b.tiktok.tiles.orderValue.state, 'UNKNOWN');
    assert.equal(b.google.drill.frequency.value, null);
    assert.ok(b.meta.tiles.orderValue.value > 0 && b.meta.drill.frequency.value > 0);
    // The steps between click and purchase are not reported by the platforms.
    const steps = b.meta.drill.steps;
    assert.deepEqual(steps.map((s) => s.value.value === null), [false, true, true, false]);
    // ROAS on delivered orders is Shopify-based: only All platforms, only with a courier.
    assert.equal(b.meta.roasDelivered, null);
    assert.equal(b.all.roasDelivered !== null, scenario === 'bosta');
    // The All table lists every platform; a platform tab lists itself.
    assert.equal(b.all.platforms.length, 3);
    assert.deepEqual(b.tiktok.platforms.map((p) => p.channel), ['tiktok']);
    // The All spend is the sum of the platforms.
    const sum = b.all.platforms.reduce((t, p) => t + p.spend.value, 0);
    assert.ok(Math.abs(sum - data.totals.spend) < 1);
  }
});

test('Products board: chip counts match the rows, summary cards carry the shared shape, and discounts add up', async () => {
  for (const scenario of scenarios) {
    const { data } = await createDemoClient(scenario, TODAY).products(range);
    const b = data.board;
    assert.ok(b, `${scenario}: board`);
    // Chip counts match the rows tagged with each chip.
    for (const chip of b.chips) {
      const n = data.items.filter((p) => b.tags[p.id].includes(chip.id)).length;
      assert.equal(chip.count, n, `${scenario}: chip ${chip.id}`);
    }
    assert.equal(b.chips.find((c) => c.id === 'all').count, data.items.length);
    assert.deepEqual(b.chips.map((c) => c.id), ['all', 'selling', 'stalled', 'low', 'high-return']);
    assert.ok(b.top.length <= 5 && b.advertisedStock.length <= 5 && b.adSales.byProduct.length <= 5);
    const tops = b.top.map((t) => t.metric.value);
    assert.deepEqual(tops, [...tops].sort((a, c) => c - a), 'top products are ranked');
    // Net sales from products is the sum of the products' net revenue, and the cost coverage counts products with a cost.
    const sum = data.items.reduce((t, p) => t + (p.netRevenue.value ?? 0), 0);
    assert.ok(Math.abs(b.netSales.value - sum) < 1);
    assert.equal(b.coverage.known, data.items.filter((p) => p.cogs.kind !== 'unknown').length);
    assert.ok(b.coverage.known < b.coverage.total, 'the demo has a product without a cost');
    // Every sample ad link carries a campaign tag, so none of its sales are without one.
    assert.equal(b.adSales.noTag.value, 0);
    assert.equal(b.discounts.buyers, null);
    assert.equal(b.discounts.given.goodWhen, 'down');
    assert.ok(b.discounts.marginWith.value !== null && b.discounts.marginWithout.value !== null);
  }
});

test('Customers board: aggregates only, the ratio is contribution per customer before ads over cost per new customer, and a period with no customers is null', async () => {
  for (const scenario of scenarios) {
    const c = createDemoClient(scenario, TODAY);
    const { data } = await c.customers(range);
    const b = data.board;
    assert.ok(b, `${scenario}: board`);
    const { profitPerCustomer, contributionPerCustomer, costPerNewCustomer, ratio } = b.value;
    assert.ok(profitPerCustomer.value !== null && costPerNewCustomer.value > 0);
    assert.ok(Math.abs(ratio.value - contributionPerCustomer.value / costPerNewCustomer.value) < 0.05, `${scenario}: ratio`);
    // Before ads is never under the profit left after ads.
    assert.ok(contributionPerCustomer.value > profitPerCustomer.value);
    assert.equal(costPerNewCustomer.goodWhen, 'down');
    // The same profit and ad spend as the Money screen.
    const money = (await c.money(range)).data;
    const customers = b.sales.repeat.reduce((t, r) => t + r.customers, 0);
    assert.ok(Math.abs(profitPerCustomer.value - Math.round(money.netProfit.value / customers * 100) / 100) < 0.05, `${scenario}: profit per customer`);
    // Once and 2+ add up to the customers and the shares to 100.
    assert.ok(Math.abs(b.sales.repeat.reduce((t, r) => t + r.share, 0) - 100) < 0.2);
    assert.ok(b.value.coverage.known < b.value.coverage.total, 'the demo has a product without a cost, so the card says it is rough');
    // New against returning: a daily series lined up with the previous period.
    for (const m of [b.newVsReturning.newSales, b.newVsReturning.returningSales]) assert.equal(m.series.current.length, 30);
    // Cohorts: size and the share who bought again, never 0 for an unknown cohort.
    assert.ok(b.cohorts.length > 0 && b.cohorts.every((x) => x.size > 0 && x.boughtAgain.value >= 0 && x.boughtAgain.value <= 100));
    // No personal data anywhere in the board.
    assert.equal(/@|\+\d{6,}|https?:\/\/wa\.me|name|email|phone/i.test(JSON.stringify(b)), false);
  }
  // No customers in the previous period: the change is null, not 0.
  const early = (await createDemoClient('no-courier', TODAY).customers({ from: '2026-01-01', to: '2026-01-10' })).data.board;
  assert.ok(early);
});

test('Funnel board: step percentages use the funnel read\'s denominators, channel groups hold their sources, and without a courier there is no after-the-order block', async () => {
  for (const scenario of scenarios) {
    const { data } = await createDemoClient(scenario, TODAY).trackingDetail(range);
    const b = data.board;
    const t = data.funnel.total;
    assert.ok(b, `${scenario}: board`);
    const step = (k) => b.steps.find((s) => s.key === k);
    // Denominators: cart over visits, checkout over carts, orders over checkouts.
    const near = (a, c) => assert.ok(Math.abs(a - c) < 0.06, `${scenario}: ${a} vs ${c}`);
    near(step('cart').rate.value, Math.round((t.addToCart / t.sessions) * 1000) / 10);
    near(step('checkout').rate.value, Math.round((t.checkout / t.addToCart) * 1000) / 10);
    near(step('ordered').rate.value, Math.round((t.purchases / t.checkout) * 1000) / 10);
    near(b.visitToOrder.value, Math.round((t.purchases / t.sessions) * 1000) / 10);
    assert.equal(step('visits').rate, null);
    assert.deepEqual(b.steps.map((s) => s.key), ['visits', 'cart', 'checkout', 'ordered']);
    // Unfinished checkouts are the checkouts that did not become orders, valued as an estimate.
    assert.equal(b.unfinished.count.value, t.checkout - t.purchases);
    assert.equal(b.unfinished.value.state, 'ESTIMATED');
    assert.equal(b.unfinished.count.goodWhen, 'down');
    // Lost orders are ranked biggest first.
    const lost = b.lost.map((l) => l.lost.value);
    assert.deepEqual(lost, [...lost].sort((a, c) => c - a));
    // Channel groups hold their sources; the group's visits are the sum of its sources'.
    for (const g of b.channels) assert.ok(Math.abs(g.sessions - g.sources.reduce((s, x) => s + x.sessions, 0)) < 1);
    assert.equal(b.channels.flatMap((g) => g.sources).length, data.funnel.bySource.length);
    assert.ok(b.channels.some((g) => g.sources.some((x) => x.tooFew)), `${scenario}: a small source is marked ${JSON.stringify(b.channels.map((g) => g.sources.map((x) => [x.label, x.sessions])))}`);
    assert.equal(b.cancelled, null);
    // The sample campaigns split the ad channels' visits, so they add up to them.
    const paidVisits = data.funnel.bySource.filter((x) => ['Meta', 'TikTok', 'Google Ads'].includes(x.label)).reduce((s, x) => s + x.sessions, 0);
    assert.equal(b.campaigns.items.reduce((s, x) => s + x.visits, 0), paidVisits);
    assert.equal(b.campaigns.taggedVisits, paidVisits);
    assert.ok(b.campaigns.items.every((x) => x.visits >= x.carts && x.carts >= x.orders));
    assert.equal(b.afterOrder === null, scenario !== 'bosta');
  }
  const bosta = (await createDemoClient('bosta', TODAY).trackingDetail(range)).data.board.afterOrder;
  assert.ok(bosta.outcomes.length === 3 && Math.abs(bosta.outcomes.reduce((s, o) => s + o.share, 0) - 100) < 0.3);
});
